import { handlePanelRequest } from "@/lib/api-helpers"
import { isSuperAdminUser } from "@/lib/panel-settings"
import { triggerFrontendRevalidate } from "@/lib/revalidate"
import { getMe, StrapiAdminError } from "@/lib/strapi-admin"

export async function POST(req: Request) {
  return handlePanelRequest(req, { mutate: true }, async (session) => {
    const me = await getMe(session)
    if (!isSuperAdminUser(me.data)) {
      throw new StrapiAdminError(
        "Brak uprawnień Super Admina.",
        403,
        undefined,
        me.rotated ? me.session : undefined
      )
    }
    const result = await triggerFrontendRevalidate("manual:superadmin")
    return {
      payload: result,
      session: me.session,
      rotated: me.rotated,
      status: result.ok ? 200 : 502,
    }
  })
}
