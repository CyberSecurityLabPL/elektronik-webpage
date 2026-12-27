import { describe, expect, it, vi } from "vitest"
import { buildPermissionMap, getModelPerms } from "@/lib/permissions"
import { resolveVisibleSidebar, UNIFIED_GROUP_SECTIONS } from "@/lib/sections"
import {
  createAndAttachToGroup,
  deleteGroupSafely,
  loadUnifiedGroupState,
  moveItemBetweenGroups,
  reorderRelation,
} from "@/lib/unified-relations"
import * as api from "@/lib/strapi-admin"

const baseSession = {
  accessToken: "t",
  accessExpiresAt: Date.now() + 9e5,
  refreshToken: "r",
  deviceId: "d",
  rememberMe: false,
  user: {
    id: 1,
    firstname: "A",
    email: "a@e.pl",
    roles: [{ id: 1, name: "Super Admin", code: "strapi-super-admin" }],
  },
}

describe("permissions, sidebar visibility, and unified relations", () => {
  it("shows only Ogłoszenia, Wydarzenia, and Galeria for Samorząd role", () => {
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::announcement.announcement",
          conditions: [],
        },
        {
          action: "plugin::content-manager.explorer.create",
          subject: "api::announcement.announcement",
          conditions: [],
        },
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::event.event",
          conditions: [],
        },
        { action: "plugin::upload.read", subject: null, conditions: [] },
      ],
      {
        id: 5,
        firstname: "SU",
        email: "su@e.pl",
        roles: [{ id: 5, name: "Samorzad", code: "samorzad" }],
      }
    )
    const groups = resolveVisibleSidebar(perms, [])
    const keys = groups.flatMap((g) => g.items.map((i) => i.key))
    expect(keys).toEqual(["ogloszenia", "wydarzenia", "galeria"])
  })

  it("marks Author as publish=false and isCreatorOnly=true", () => {
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::article.article",
          conditions: ["admin::is-creator"],
        },
        {
          action: "plugin::content-manager.explorer.create",
          subject: "api::article.article",
          conditions: ["admin::is-creator"],
        },
      ],
      {
        id: 3,
        firstname: "A",
        email: "a@e.pl",
        roles: [{ id: 3, name: "Author", code: "strapi-author" }],
      }
    )
    const art = getModelPerms(perms, "api::article.article")
    expect(art.read).toBe(true)
    expect(art.publish).toBe(false)
    expect(art.isCreatorOnly).toBe(true)
  })

  it("sets isCreatorOnly=false when user has both unconditional and creator-scoped grants", () => {
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::article.article",
          conditions: ["admin::is-creator"],
        },
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::article.article",
          conditions: [],
        },
      ],
      {
        id: 6,
        firstname: "Multi",
        email: "m@e.pl",
        roles: [
          { id: 3, name: "Author", code: "strapi-author" },
          { id: 2, name: "Editor", code: "strapi-editor" },
        ],
      }
    )
    expect(getModelPerms(perms, "api::article.article").isCreatorOnly).toBe(
      false
    )
  })

  it("places question and sponsor into Pozostałe (not main sidebar) and hides *-group/*-page wrappers", () => {
    const perms = buildPermissionMap([], baseSession.user)
    const groups = resolveVisibleSidebar(perms, [
      {
        uid: "api::question.question",
        kind: "collectionType",
        info: { displayName: "Question" },
        isDisplayed: true,
      },
      {
        uid: "api::sponsor.sponsor",
        kind: "collectionType",
        info: { displayName: "Sponsor" },
        isDisplayed: true,
      },
      {
        uid: "api::book-group.book-group",
        kind: "collectionType",
        info: { displayName: "Book Group" },
        isDisplayed: true,
      },
      {
        uid: "api::teachers-page.teachers-page",
        kind: "singleType",
        info: { displayName: "Teachers Page" },
        isDisplayed: true,
      },
    ])
    const mainKeys = groups
      .filter((g) => g.id !== "pozostale")
      .flatMap((g) => g.items.map((i) => i.key))
    const dynamicKeys =
      groups.find((g) => g.id === "pozostale")?.items.map((i) => i.key) ?? []
    expect(mainKeys).not.toContain("question")
    expect(mainKeys).not.toContain("sponsor")
    expect(dynamicKeys).toContain("api::question.question")
    expect(dynamicKeys).toContain("api::sponsor.sponsor")
    expect(dynamicKeys).not.toContain("api::book-group.book-group")
    expect(dynamicKeys).not.toContain("api::teachers-page.teachers-page")

    // Non-Super-Admin should not see static Sponsorzy even if granted read
    const editorPerms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::sponsor.sponsor",
          conditions: [],
        },
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::question.question",
          conditions: [],
        },
      ],
      {
        id: 2,
        firstname: "E",
        email: "e@e.pl",
        roles: [{ id: 2, name: "Editor", code: "strapi-editor" }],
      }
    )
    const editorGroups = resolveVisibleSidebar(editorPerms, [
      {
        uid: "api::question.question",
        kind: "collectionType",
        info: { displayName: "Question" },
        isDisplayed: true,
      },
      {
        uid: "api::sponsor.sponsor",
        kind: "collectionType",
        info: { displayName: "Sponsor" },
        isDisplayed: true,
      },
    ])
    const editorDynamic =
      editorGroups.find((g) => g.id === "pozostale")?.items.map((i) => i.key) ??
      []
    expect(editorDynamic).toContain("api::question.question")
    expect(editorDynamic).not.toContain("api::sponsor.sponsor")
  })

  it("degrades gracefully on partial permissions (Dyrekcja has books-page without book/book-group)", () => {
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::books-page.books-page",
          conditions: [],
        },
      ],
      {
        id: 4,
        firstname: "D",
        email: "d@e.pl",
        roles: [{ id: 4, name: "Dyrekcja", code: "sekretariat" }],
      }
    )
    expect(getModelPerms(perms, "api::books-page.books-page").read).toBe(true)
    expect(getModelPerms(perms, "api::book.book").create).toBe(false)
    expect(getModelPerms(perms, "api::book-group.book-group").update).toBe(false)
  })

  it("returns { savedItem, linkError } when create succeeds but attach to group fails", async () => {
    vi.spyOn(api, "publishDocument").mockResolvedValueOnce({
      data: { data: { id: 10, documentId: "doc-new" } },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "updateDocument").mockRejectedValueOnce(
      new api.StrapiAdminError("Forbidden", 403)
    )
    const perms = buildPermissionMap([], baseSession.user)

    const res = await createAndAttachToGroup(
      baseSession,
      UNIFIED_GROUP_SECTIONS.dokumenty,
      "grp-1",
      { name: "Statut" },
      true,
      perms
    )
    expect(res.savedItem.documentId).toBe("doc-new")
    expect(res.linkError).toBeTruthy()
    vi.restoreAllMocks()
  })

  it("deleteGroupSafely disconnects children and deletes only the group (never deletes child items)", async () => {
    const delSpy = vi.spyOn(api, "deleteDocument").mockResolvedValue({
      data: {},
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "getRelations").mockResolvedValue({
      data: { results: [{ id: 11, documentId: "child-1" }] },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "updateDocument").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "updateSingleType").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "getSingleType").mockResolvedValue({
      data: { data: { id: 1, documentId: "page-1", publishedAt: "2026-01-01" } },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "publishSingleType").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    const perms = buildPermissionMap([], baseSession.user)

    await deleteGroupSafely(
      baseSession,
      UNIFIED_GROUP_SECTIONS.dokumenty,
      { id: 5, documentId: "grp-1" },
      perms
    )
    expect(delSpy).toHaveBeenCalledTimes(1)
    expect(delSpy).toHaveBeenCalledWith(
      expect.anything(),
      "api::document-group.document-group",
      "grp-1"
    )
    vi.restoreAllMocks()
  })

  it("deleteGroupSafely refuses to delete non-empty group without group.update permission", async () => {
    vi.spyOn(api, "getRelations").mockResolvedValue({
      data: { results: [{ id: 11, documentId: "child-1" }] },
      session: baseSession,
      rotated: false,
    })
    const delSpy = vi.spyOn(api, "deleteDocument")
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.delete",
          subject: "api::document-group.document-group",
          conditions: [],
        },
      ],
      {
        id: 9,
        firstname: "Limited",
        email: "l@e.pl",
        roles: [{ id: 9, name: "Limited", code: "limited" }],
      }
    )

    await expect(
      deleteGroupSafely(
        baseSession,
        UNIFIED_GROUP_SECTIONS.dokumenty,
        { id: 5, documentId: "grp-1" },
        perms
      )
    ).rejects.toMatchObject({ status: 403 })
    expect(delSpy).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it("reorderRelation sends ordered set payload and republishes only if parent is already published", async () => {
    const upd = vi.spyOn(api, "updateDocument").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "getDocument").mockResolvedValueOnce({
      data: { data: { id: 1, documentId: "grp-1", publishedAt: "2026-01-01" } },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "getRelations").mockResolvedValue({
      data: { results: [] },
      session: baseSession,
      rotated: false,
    })
    const pub = vi.spyOn(api, "publishDocument").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    await reorderRelation(
      baseSession,
      "api::teacher-group.teacher-group",
      "grp-1",
      "teachers",
      [
        { id: 2, documentId: "t2" },
        { id: 1, documentId: "t1" },
      ],
      true
    )
    expect(upd).toHaveBeenCalledWith(
      expect.anything(),
      "api::teacher-group.teacher-group",
      "grp-1",
      {
        teachers: {
          set: [
            { id: 2, documentId: "t2" },
            { id: 1, documentId: "t1" },
          ],
        },
      }
    )
    expect(pub).toHaveBeenCalledTimes(1)

    // Draft parent (404 on status=published) must NOT be auto-published
    vi.spyOn(api, "getDocument").mockRejectedValueOnce(
      new api.StrapiAdminError("Not Found", 404)
    )
    await reorderRelation(
      baseSession,
      "api::teacher-group.teacher-group",
      "grp-draft",
      "teachers",
      [{ id: 1, documentId: "t1" }],
      true
    )
    expect(pub).toHaveBeenCalledTimes(1)
    vi.restoreAllMocks()
  })

  it("moveItemBetweenGroups connects destination before disconnecting source", async () => {
    const calls: string[] = []
    vi.spyOn(api, "updateDocument").mockImplementation(
      async (_s, _u, docId, data) => {
        const op =
          "connect" in (data.books as Record<string, unknown>)
            ? "connect"
            : "disconnect"
        calls.push(`${op}:${docId}`)
        return { data: { data: {} }, session: baseSession, rotated: false }
      }
    )
    vi.spyOn(api, "getDocument").mockResolvedValue({
      data: { data: { id: 1, documentId: "bg", publishedAt: "2026-01-01" } },
      session: baseSession,
      rotated: false,
    })
    vi.spyOn(api, "publishDocument").mockResolvedValue({
      data: { data: {} },
      session: baseSession,
      rotated: false,
    })
    const perms = buildPermissionMap([], baseSession.user)
    await moveItemBetweenGroups(
      baseSession,
      UNIFIED_GROUP_SECTIONS.podreczniki,
      { id: 9, documentId: "b9" },
      "bg-1",
      "bg-2",
      perms
    )
    expect(calls).toEqual(["connect:bg-2", "disconnect:bg-1"])
    vi.restoreAllMocks()
  })

  it("loadUnifiedGroupState skips pageToGroupField relations when user lacks group read permission", async () => {
    vi.spyOn(api, "getSingleType").mockResolvedValue({
      data: { data: { id: 1, documentId: "books-page-1" } },
      session: baseSession,
      rotated: false,
    })
    const relSpy = vi.spyOn(api, "getRelations")
    const perms = buildPermissionMap(
      [
        {
          action: "plugin::content-manager.explorer.read",
          subject: "api::books-page.books-page",
          conditions: [],
        },
      ],
      {
        id: 4,
        firstname: "D",
        email: "d@e.pl",
        roles: [{ id: 4, name: "Dyrekcja", code: "sekretariat" }],
      }
    )

    const state = await loadUnifiedGroupState(
      baseSession,
      UNIFIED_GROUP_SECTIONS.podreczniki,
      perms
    )
    expect(state.page?.documentId).toBe("books-page-1")
    expect(state.groups).toEqual([])
    expect(relSpy).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })
})
