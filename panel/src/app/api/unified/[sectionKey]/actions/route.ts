import { NextResponse } from "next/server"
import { z } from "zod"
import { handlePanelRequest } from "@/lib/api-helpers"
import { buildPermissionMap, getModelPerms } from "@/lib/permissions"
import {
  UNIFIED_FLAT_SECTIONS,
  UNIFIED_GROUP_SECTIONS,
} from "@/lib/sections"
import * as strapiAdmin from "@/lib/strapi-admin"
import {
  attachItemToParent,
  createAndAttachGroup,
  createAndAttachToGroup,
  createAndAttachToPage,
  deleteGroupSafely,
  moveItemBetweenGroups,
  renameGroup,
  reorderRelation,
  unlinkItemFromParent,
} from "@/lib/unified-relations"

const DocumentIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+$/, "Nieprawidłowy identyfikator dokumentu.")

const RefSchema = z.object({
  id: z.number(),
  documentId: DocumentIdSchema,
})

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create-item"),
    groupDocumentId: DocumentIdSchema.optional(),
    data: z.record(z.string(), z.unknown()),
    publish: z.boolean().optional().default(true),
  }),
  z.object({
    action: z.literal("update-item"),
    documentId: DocumentIdSchema,
    data: z.record(z.string(), z.unknown()),
    publish: z.boolean().optional().default(true),
  }),
  z.object({
    action: z.literal("create-group"),
    title: z.string().min(1, "Podaj nazwę grupy."),
  }),
  z.object({
    action: z.literal("rename-group"),
    groupDocumentId: DocumentIdSchema,
    title: z.string().min(1, "Podaj nazwę grupy."),
  }),
  z.object({
    action: z.literal("publish-group"),
    groupDocumentId: DocumentIdSchema,
  }),
  z.object({
    action: z.literal("attach-group"),
    group: RefSchema,
  }),
  z.object({
    action: z.literal("reorder-groups"),
    ordered: z.array(RefSchema),
  }),
  z.object({
    action: z.literal("reorder-items"),
    groupDocumentId: DocumentIdSchema.optional(),
    ordered: z.array(RefSchema),
  }),
  z.object({
    action: z.literal("move-item"),
    item: RefSchema,
    fromGroupDocumentId: DocumentIdSchema,
    toGroupDocumentId: DocumentIdSchema,
  }),
  z.object({
    action: z.literal("unlink-item"),
    item: RefSchema,
    groupDocumentId: DocumentIdSchema.optional(),
  }),
  z.object({
    action: z.literal("delete-item"),
    documentId: DocumentIdSchema,
  }),
  z.object({
    action: z.literal("delete-group"),
    group: RefSchema,
  }),
  z.object({
    action: z.literal("attach-unassigned"),
    item: RefSchema,
    groupDocumentId: DocumentIdSchema.optional(),
  }),
  z.object({
    action: z.literal("update-page-settings"),
    data: z.record(z.string(), z.unknown()),
    publish: z.boolean().optional().default(true),
  }),
])

export async function POST(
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

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: `unified:${sectionKey}` },
    async (session) => {
      const rawBody = await req.json().catch(() => null)
      const parsed = ActionSchema.safeParse(rawBody)
      if (!parsed.success) {
        return {
          payload: {
            error:
              parsed.error.issues[0]?.message ||
              "Nieprawidłowe dane operacji.",
          },
          session,
          rotated: false,
          status: 400,
        }
      }

      const permsRes = await strapiAdmin.getMyPermissions(session)
      let curSession = permsRes.session
      let rotated = permsRes.rotated
      const perms = buildPermissionMap(permsRes.data, curSession.user)
      const act = parsed.data

      const childUid = groupCfg ? groupCfg.childUid : flatCfg!.childUid
      const pageUid = groupCfg ? groupCfg.pageUid : flatCfg!.pageUid
      const childPerms = getModelPerms(perms, childUid)
      const pagePerms = getModelPerms(perms, pageUid)

      switch (act.action) {
        case "create-item": {
          if (groupCfg) {
            if (!act.groupDocumentId) {
              return {
                payload: { error: "Wybierz grupę dla nowego wpisu." },
                session: curSession,
                rotated,
                status: 400,
              }
            }
            const res = await createAndAttachToGroup(
              curSession,
              groupCfg,
              act.groupDocumentId,
              act.data,
              act.publish,
              perms
            )
            return {
              payload: {
                ok: true,
                savedItem: res.savedItem,
                linkError: res.linkError,
              },
              session: res.session,
              rotated: rotated || res.rotated,
            }
          }
          const res = await createAndAttachToPage(
            curSession,
            flatCfg!,
            act.data,
            act.publish,
            perms
          )
          return {
            payload: {
              ok: true,
              savedItem: res.savedItem,
              linkError: res.linkError,
            },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "update-item": {
          const shouldPub = act.publish && childPerms.publish
          const res = shouldPub
            ? await strapiAdmin.publishDocument(
                curSession,
                childUid,
                act.documentId,
                act.data
              )
            : await strapiAdmin.updateDocument(
                curSession,
                childUid,
                act.documentId,
                act.data
              )
          return {
            payload: { ok: true, data: res.data },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "create-group": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await createAndAttachGroup(
            curSession,
            groupCfg,
            act.title.trim(),
            perms
          )
          return {
            payload: {
              ok: true,
              savedGroup: res.savedGroup,
              linkError: res.linkError,
            },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "rename-group": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await renameGroup(
            curSession,
            groupCfg,
            act.groupDocumentId,
            act.title.trim(),
            perms
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "publish-group": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await strapiAdmin.publishDocument(
            curSession,
            groupCfg.groupUid,
            act.groupDocumentId,
            {}
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "attach-group": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await attachItemToParent(
            curSession,
            groupCfg.pageUid,
            null,
            groupCfg.pageToGroupField,
            act.group,
            pagePerms.publish
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "reorder-groups": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await reorderRelation(
            curSession,
            groupCfg.pageUid,
            null,
            groupCfg.pageToGroupField,
            act.ordered,
            pagePerms.publish,
            { onlyAttached: true }
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "reorder-items": {
          if (groupCfg) {
            if (!act.groupDocumentId) {
              return {
                payload: { error: "Brak identyfikatora grupy." },
                session: curSession,
                rotated,
                status: 400,
              }
            }
            const groupPerms = getModelPerms(perms, groupCfg.groupUid)
            const res = await reorderRelation(
              curSession,
              groupCfg.groupUid,
              act.groupDocumentId,
              groupCfg.groupToChildField,
              act.ordered,
              groupPerms.publish
            )
            return {
              payload: { ok: true },
              session: res.session,
              rotated: rotated || res.rotated,
            }
          }
          const res = await reorderRelation(
            curSession,
            flatCfg!.pageUid,
            null,
            flatCfg!.pageToChildField,
            act.ordered,
            pagePerms.publish
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "move-item": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje przenoszenia między grupami." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await moveItemBetweenGroups(
            curSession,
            groupCfg,
            act.item,
            act.fromGroupDocumentId,
            act.toGroupDocumentId,
            perms
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "unlink-item": {
          if (groupCfg) {
            if (!act.groupDocumentId) {
              return {
                payload: { error: "Brak identyfikatora grupy." },
                session: curSession,
                rotated,
                status: 400,
              }
            }
            const groupPerms = getModelPerms(perms, groupCfg.groupUid)
            const res = await unlinkItemFromParent(
              curSession,
              groupCfg.groupUid,
              act.groupDocumentId,
              groupCfg.groupToChildField,
              act.item,
              groupPerms.publish
            )
            return {
              payload: { ok: true },
              session: res.session,
              rotated: rotated || res.rotated,
            }
          }
          const res = await unlinkItemFromParent(
            curSession,
            flatCfg!.pageUid,
            null,
            flatCfg!.pageToChildField,
            act.item,
            pagePerms.publish
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "delete-item": {
          const res = await strapiAdmin.deleteDocument(
            curSession,
            childUid,
            act.documentId
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "delete-group": {
          if (!groupCfg) {
            return {
              payload: { error: "Ta sekcja nie obsługuje grup." },
              session: curSession,
              rotated,
              status: 400,
            }
          }
          const res = await deleteGroupSafely(
            curSession,
            groupCfg,
            act.group,
            perms
          )
          return {
            payload: { ok: true, disconnectedCount: res.disconnectedCount },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "attach-unassigned": {
          if (groupCfg) {
            if (!act.groupDocumentId) {
              return {
                payload: { error: "Wybierz grupę docelową." },
                session: curSession,
                rotated,
                status: 400,
              }
            }
            const groupPerms = getModelPerms(perms, groupCfg.groupUid)
            const res = await attachItemToParent(
              curSession,
              groupCfg.groupUid,
              act.groupDocumentId,
              groupCfg.groupToChildField,
              act.item,
              groupPerms.publish
            )
            return {
              payload: { ok: true },
              session: res.session,
              rotated: rotated || res.rotated,
            }
          }
          const res = await attachItemToParent(
            curSession,
            flatCfg!.pageUid,
            null,
            flatCfg!.pageToChildField,
            act.item,
            pagePerms.publish
          )
          return {
            payload: { ok: true },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }

        case "update-page-settings": {
          const shouldPub = act.publish && pagePerms.publish
          const res = shouldPub
            ? await strapiAdmin.publishSingleType(curSession, pageUid, act.data)
            : await strapiAdmin.updateSingleType(curSession, pageUid, act.data)
          return {
            payload: { ok: true, data: res.data },
            session: res.session,
            rotated: rotated || res.rotated,
          }
        }
      }
    }
  )
}
