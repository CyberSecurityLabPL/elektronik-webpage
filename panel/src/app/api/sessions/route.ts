import { handlePanelRequest } from "@/lib/api-helpers"
import { isSuperAdminUser } from "@/lib/panel-settings"
import {
  listActiveSessions,
  revokeAllOtherSessions,
  revokeSessionByDeviceId,
  revokeSessionsForUser,
  touchSession,
} from "@/lib/session-registry"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function GET(req: Request) {
  return handlePanelRequest(req, {}, async (session) => {
    const me = await strapiAdmin.getMe(session)
    let curSession = me.session
    let rotated = me.rotated

    if (!isSuperAdminUser(me.data)) {
      throw new strapiAdmin.StrapiAdminError(
        "Podgląd aktywnych sesji wymaga uprawnień Super Admina.",
        403,
        undefined,
        rotated ? curSession : undefined
      )
    }

    await touchSession(curSession, req)

    let users: strapiAdmin.StrapiAdminUserSummary[] = []
    try {
      const uRes = await strapiAdmin.listAdminUsers(curSession)
      curSession = uRes.session
      rotated = rotated || uRes.rotated
      users = uRes.data
    } catch {
      // Non-fatal: active sessions list still works even if /admin/users fails.
    }

    const sessions = await listActiveSessions()

    return {
      payload: {
        currentDeviceId: curSession.deviceId,
        currentUserId: curSession.user.id,
        sessions,
        users,
      },
      session: curSession,
      rotated,
    }
  })
}

export async function POST(req: Request) {
  return handlePanelRequest(req, { mutate: true }, async (session) => {
    const me = await strapiAdmin.getMe(session)
    let curSession = me.session
    let rotated = me.rotated

    if (!isSuperAdminUser(me.data)) {
      throw new strapiAdmin.StrapiAdminError(
        "Wymuszanie wylogowania wymaga uprawnień Super Admina.",
        403,
        undefined,
        rotated ? curSession : undefined
      )
    }

    const body = (await req.json().catch(() => null)) as {
      action?: string
      deviceId?: string
      userId?: number
    } | null

    if (body?.action === "session") {
      const deviceId =
        typeof body.deviceId === "string" ? body.deviceId.trim() : ""
      if (!deviceId) {
        throw new strapiAdmin.StrapiAdminError(
          "Brak identyfikatora sesji do wylogowania.",
          400,
          undefined,
          rotated ? curSession : undefined
        )
      }
      if (deviceId === curSession.deviceId) {
        throw new strapiAdmin.StrapiAdminError(
          "Użyj przycisku „Wyloguj” w menu bocznym, aby zakończyć własną bieżącą sesję.",
          400,
          undefined,
          rotated ? curSession : undefined
        )
      }
      const res = await revokeSessionByDeviceId(deviceId)
      return {
        payload: { ok: true, ...res },
        session: curSession,
        rotated,
      }
    }

    if (body?.action === "user") {
      const userId = Number(body.userId)
      if (!Number.isInteger(userId) || userId <= 0) {
        throw new strapiAdmin.StrapiAdminError(
          "Nieprawidłowy identyfikator użytkownika.",
          400,
          undefined,
          rotated ? curSession : undefined
        )
      }
      const res = await revokeSessionsForUser(
        userId,
        userId === curSession.user.id ? curSession.deviceId : undefined
      )
      return {
        payload: { ok: true, ...res },
        session: curSession,
        rotated,
      }
    }

    if (body?.action === "all-others") {
      let knownUserIds: number[] = []
      try {
        const uRes = await strapiAdmin.listAdminUsers(curSession)
        curSession = uRes.session
        rotated = rotated || uRes.rotated
        knownUserIds = uRes.data.map((u) => u.id)
      } catch {
        // Proceed with tracked sessions only.
      }
      const res = await revokeAllOtherSessions(
        curSession.deviceId,
        curSession.user.id,
        knownUserIds
      )
      return {
        payload: { ok: true, ...res },
        session: curSession,
        rotated,
      }
    }

    throw new strapiAdmin.StrapiAdminError(
      "Nieznana akcja zarządzania sesjami.",
      400,
      undefined,
      rotated ? curSession : undefined
    )
  })
}
