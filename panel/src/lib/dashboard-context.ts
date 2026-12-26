import { cache } from "react"
import { redirect } from "next/navigation"
import { readSessionFromCookies } from "./auth-server"
import { buildPermissionMap, type PermissionMap } from "./permissions"
import { resolveVisibleSidebar, type SidebarGroup } from "./sections"
import type { PanelSession } from "./session"
import { touchSession } from "./session-registry"
import {
  getContentTypes,
  getMe,
  getMyPermissions,
  StrapiAdminError,
  type StrapiContentTypeMeta,
} from "./strapi-admin"

export interface DashboardContext {
  session: PanelSession
  perms: PermissionMap
  permissionSignature: string
  contentTypes: StrapiContentTypeMeta[]
  sidebarGroups: SidebarGroup[]
}

function buildPermissionSignature(
  rawPermissions: Array<{ action: string; subject: string | null }>
): string {
  return rawPermissions
    .map((p) => `${p.subject ?? ""}:${p.action}`)
    .sort()
    .join("|")
}

const CONTENT_TYPES_CACHE_TTL_MS = 60_000
let cachedContentTypes: {
  data: StrapiContentTypeMeta[]
  expiresAt: number
} | null = null

export const requireDashboardContext = cache(
  async (): Promise<DashboardContext> => {
    const session = await readSessionFromCookies()
    if (!session) {
      redirect("/login")
    }

    try {
      const now = Date.now()
      const hasFreshSchemas =
        cachedContentTypes !== null && cachedContentTypes.expiresAt > now

      if (hasFreshSchemas) {
        const [meRes, permsRes] = await Promise.all([
          getMe(session),
          getMyPermissions(session),
        ])
        const contentTypes = cachedContentTypes!.data
        const baseSession = permsRes.rotated ? permsRes.session : meRes.session
        const freshSession: PanelSession = {
          ...baseSession,
          user: meRes.data,
        }
        void touchSession(freshSession)
        const perms = buildPermissionMap(permsRes.data, freshSession.user)
        const sidebarGroups = resolveVisibleSidebar(perms, contentTypes)
        return {
          session: freshSession,
          perms,
          permissionSignature: buildPermissionSignature(permsRes.data),
          contentTypes,
          sidebarGroups,
        }
      }

      const [meRes, permsRes, ctRes] = await Promise.all([
        getMe(session),
        getMyPermissions(session),
        getContentTypes(session),
      ])
      cachedContentTypes = {
        data: ctRes.data,
        expiresAt: Date.now() + CONTENT_TYPES_CACHE_TTL_MS,
      }
      const baseSession = ctRes.rotated
        ? ctRes.session
        : permsRes.rotated
          ? permsRes.session
          : meRes.session
      const freshSession: PanelSession = {
        ...baseSession,
        user: meRes.data,
      }
      void touchSession(freshSession)
      const perms = buildPermissionMap(permsRes.data, freshSession.user)
      const sidebarGroups = resolveVisibleSidebar(perms, ctRes.data)
      return {
        session: freshSession,
        perms,
        permissionSignature: buildPermissionSignature(permsRes.data),
        contentTypes: ctRes.data,
        sidebarGroups,
      }
    } catch (err) {
      if (err instanceof StrapiAdminError && err.status === 401) {
        redirect("/login")
      }
      throw err
    }
  }
)
