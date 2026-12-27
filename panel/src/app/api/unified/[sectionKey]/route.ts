import { NextResponse } from "next/server"
import { handlePanelRequest } from "@/lib/api-helpers"
import { buildPermissionMap } from "@/lib/permissions"
import {
  UNIFIED_FLAT_SECTIONS,
  UNIFIED_GROUP_SECTIONS,
} from "@/lib/sections"
import * as strapiAdmin from "@/lib/strapi-admin"
import {
  loadUnifiedFlatState,
  loadUnifiedGroupState,
} from "@/lib/unified-relations"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ sectionKey: string }> }
) {
  const { sectionKey } = await ctx.params
  const groupCfg = UNIFIED_GROUP_SECTIONS[sectionKey]
  const flatCfg = UNIFIED_FLAT_SECTIONS[sectionKey]

  if (!groupCfg && !flatCfg) {
    return NextResponse.json(
      { error: "Nieznana sekcja panelu." },
      { status: 404 }
    )
  }

  return handlePanelRequest(req, {}, async (session) => {
    const permsRes = await strapiAdmin.getMyPermissions(session)
    const perms = buildPermissionMap(permsRes.data, permsRes.session.user)

    if (groupCfg) {
      const state = await loadUnifiedGroupState(
        permsRes.session,
        groupCfg,
        perms
      )
      return {
        payload: {
          mode: "group",
          page: state.page,
          groups: state.groups,
          unassigned: state.unassigned,
          capabilities: state.capabilities,
        },
        session: state.session,
        rotated: permsRes.rotated || state.rotated,
      }
    }

    const state = await loadUnifiedFlatState(permsRes.session, flatCfg, perms)
    return {
      payload: {
        mode: "flat",
        page: state.page,
        items: state.items,
        unassigned: state.unassigned,
        relationOptions: state.relationOptions,
        capabilities: state.capabilities,
      },
      session: state.session,
      rotated: permsRes.rotated || state.rotated,
    }
  })
}
