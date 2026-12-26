import { handlePanelRequest } from "@/lib/api-helpers"
import {
  isSuperAdminUser,
  readPanelSettings,
  writePanelSettings,
} from "@/lib/panel-settings"
import { getMe, StrapiAdminError } from "@/lib/strapi-admin"

export async function GET(req: Request) {
  return handlePanelRequest(req, {}, async (session) => {
    const settings = await readPanelSettings()
    return {
      payload: { settings },
      session,
      rotated: false,
    }
  })
}

export async function PUT(req: Request) {
  return handlePanelRequest(req, { mutate: true }, async (session) => {
    const me = await getMe(session)
    if (!isSuperAdminUser(me.data)) {
      throw new StrapiAdminError(
        "Ustawienia panelu może zmieniać wyłącznie Super Admin.",
        403,
        undefined,
        me.rotated ? me.session : undefined
      )
    }
    const body = (await req.json().catch(() => null)) as {
      settings?: unknown
    } | null
    const next = await writePanelSettings(body?.settings ?? body)
    return {
      payload: { settings: next },
      session: me.session,
      rotated: me.rotated,
    }
  })
}
