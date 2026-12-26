import { handlePanelRequest } from "@/lib/api-helpers"
import { buildPermissionMap } from "@/lib/permissions"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function GET(req: Request) {
  return handlePanelRequest(req, {}, async (session) => {
    const permsRes = await strapiAdmin.getMyPermissions(session)
    const ctRes = await strapiAdmin.getContentTypes(permsRes.session)
    const compRes = await strapiAdmin.getComponents(ctRes.session)
    const perms = buildPermissionMap(permsRes.data, compRes.session.user)
    return {
      payload: {
        contentTypes: ctRes.data,
        components: compRes.data,
        permissions: perms,
      },
      session: compRes.session,
      rotated: permsRes.rotated || ctRes.rotated || compRes.rotated,
    }
  })
}
