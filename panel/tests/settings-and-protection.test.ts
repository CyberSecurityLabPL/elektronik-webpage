import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_PANEL_SETTINGS,
  isProtectedPageSlug,
  readPanelSettings,
  resetSettingsCache,
  sanitizePanelSettings,
  writePanelSettings,
} from "../src/lib/panel-settings"
import { buildPermissionMap } from "../src/lib/permissions"
import {
  assertPageMutationAllowed,
  withPreservedRotation,
} from "../src/lib/protected-pages"
import { resolveVisibleSidebar } from "../src/lib/sections"
import type { PanelSession } from "../src/lib/session"
import * as strapiAdmin from "../src/lib/strapi-admin"

const makeSession = (roleCode: string, roleName: string): PanelSession => ({
  accessToken: "tok",
  accessExpiresAt: Date.now() + 300_000,
  refreshToken: "ref",
  deviceId: "00000000-0000-4000-8000-000000000001",
  rememberMe: false,
  user: {
    id: 2,
    firstname: "Jan",
    lastname: "Kowalski",
    email: "jan@elektronik.zgora.pl",
    roles: [{ id: 1, name: roleName, code: roleCode }],
  },
})

describe("panel-settings", () => {
  let tmpDir = ""
  const prevEnv = process.env.PANEL_SETTINGS_PATH

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "panel-settings-test-"))
    process.env.PANEL_SETTINGS_PATH = path.join(tmpDir, "settings.json")
    resetSettingsCache()
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    resetSettingsCache()
    if (prevEnv === undefined) {
      delete process.env.PANEL_SETTINGS_PATH
    } else {
      process.env.PANEL_SETTINGS_PATH = prevEnv
    }
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it("returns defaults when settings file does not exist", async () => {
    const settings = await readPanelSettings()
    expect(settings.protectedPageSlugs).toEqual(["autorzy"])
    expect(settings.autoSignatureArticles).toBe(true)
    expect(settings.autoSignatureSubstitutions).toBe(true)
    expect(settings.autoSaveEnabled).toBe(true)
    expect(settings.autoSaveIntervalMs).toBe(2500)
    expect(settings.defaultUploadFolderId).toBeNull()
  })

  it("sanitizes and persists custom settings atomically", async () => {
    const saved = await writePanelSettings({
      protectedPageSlugs: [" /Autorzy/ ", "rodo", "RODO", ""],
      autoSignatureArticles: false,
      autoSignatureSubstitutions: true,
      autoSaveEnabled: false,
      autoSaveIntervalMs: 5000,
      alertTemplates: [
        { id: "a", label: "Test", text: "Treść testowa" },
        { id: "b", label: "   ", text: "Ignoruj" },
      ],
      defaultUploadFolderId: 7,
    })

    expect(saved.protectedPageSlugs).toEqual(["autorzy", "rodo"])
    expect(saved.autoSignatureArticles).toBe(false)
    expect(saved.autoSaveEnabled).toBe(false)
    expect(saved.autoSaveIntervalMs).toBe(5000)
    expect(saved.alertTemplates).toEqual([
      { id: "a", label: "Test", text: "Treść testowa" },
    ])
    expect(saved.defaultUploadFolderId).toBe(7)

    resetSettingsCache()
    const reloaded = await readPanelSettings()
    expect(reloaded).toEqual(saved)
  })

  it("clamps invalid autoSaveIntervalMs and negative folderId, while preserving 0 for explicit root", () => {
    const s = sanitizePanelSettings({
      autoSaveIntervalMs: 50,
      defaultUploadFolderId: -3,
    })
    expect(s.autoSaveIntervalMs).toBe(DEFAULT_PANEL_SETTINGS.autoSaveIntervalMs)
    expect(s.defaultUploadFolderId).toBeNull()

    const root = sanitizePanelSettings({ defaultUploadFolderId: 0 })
    expect(root.defaultUploadFolderId).toBe(0)
  })

  it("matches protected page slugs case-insensitively, ignores slashes, and normalizes Polish/spaces", () => {
    expect(isProtectedPageSlug("autorzy", ["autorzy"])).toBe(true)
    expect(isProtectedPageSlug("/Autorzy/", ["autorzy"])).toBe(true)
    expect(isProtectedPageSlug("o-szkole", ["O szkole"])).toBe(true)
    expect(isProtectedPageSlug("historia", ["autorzy"])).toBe(false)
  })
})

describe("assertPageMutationAllowed (/autorzy guard)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resetSettingsCache()
  })

  it("allows Super Admin to edit /autorzy", async () => {
    const session = makeSession("strapi-super-admin", "Super Admin")
    vi.spyOn(strapiAdmin, "getMe").mockResolvedValue({
      data: session.user,
      session,
      rotated: false,
    })
    const getDocSpy = vi.spyOn(strapiAdmin, "getDocument")

    const res = await assertPageMutationAllowed(session, "api::page.page", {
      documentId: "doc-autorzy",
      incomingData: { slug: "autorzy" },
    })
    expect(res.session.user.id).toBe(2)
    expect(getDocSpy).not.toHaveBeenCalled()
  })

  it("blocks Dyrekcja from creating or renaming a page to /autorzy", async () => {
    const session = makeSession("sekretariat-mbxlxjkm", "Dyrekcja")
    vi.spyOn(strapiAdmin, "getMe").mockResolvedValue({
      data: session.user,
      session,
      rotated: false,
    })

    await expect(
      assertPageMutationAllowed(session, "api::page.page", {
        incomingData: { slug: "/Autorzy" },
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("blocks Dyrekcja from editing or deleting existing /autorzy page even if changing slug", async () => {
    const session = makeSession("sekretariat-mbxlxjkm", "Dyrekcja")
    vi.spyOn(strapiAdmin, "getMe").mockResolvedValue({
      data: session.user,
      session,
      rotated: false,
    })
    vi.spyOn(strapiAdmin, "getDocument").mockResolvedValue({
      data: { data: { slug: "autorzy" } },
      session,
      rotated: false,
    })

    await expect(
      assertPageMutationAllowed(session, "api::page.page", {
        documentId: "zqscruksagnfboz4o2ijc75j",
        incomingData: { slug: "inne" },
      })
    ).rejects.toMatchObject({ status: 403 })

    await expect(
      assertPageMutationAllowed(session, "api::page.page", {
        documentId: "zqscruksagnfboz4o2ijc75j",
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("allows Dyrekcja to edit non-protected subpages", async () => {
    const session = makeSession("sekretariat-mbxlxjkm", "Dyrekcja")
    vi.spyOn(strapiAdmin, "getMe").mockResolvedValue({
      data: session.user,
      session,
      rotated: false,
    })
    vi.spyOn(strapiAdmin, "getDocument").mockResolvedValue({
      data: { data: { slug: "biblioteka" } },
      session,
      rotated: false,
    })

    const res = await assertPageMutationAllowed(session, "api::page.page", {
      documentId: "doc-bib",
      incomingData: { slug: "biblioteka" },
    })
    expect(res.rotated).toBe(false)
  })

  it("blocks non-Super-Admin when draft slug changed but published version is still /autorzy", async () => {
    const session = makeSession("sekretariat-mbxlxjkm", "Dyrekcja")
    vi.spyOn(strapiAdmin, "getMe").mockResolvedValue({
      data: session.user,
      session,
      rotated: false,
    })
    vi.spyOn(strapiAdmin, "getDocument").mockImplementation(
      async (_s, _uid, _docId, status) => ({
        data: { data: { slug: status === "published" ? "autorzy" : "temp" } },
        session,
        rotated: false,
      })
    )

    await expect(
      assertPageMutationAllowed(session, "api::page.page", {
        documentId: "zqscruksagnfboz4o2ijc75j",
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("preserves rotated session cookie if post-guard Strapi request fails", async () => {
    const rotatedSession = {
      ...makeSession("sekretariat-mbxlxjkm", "Dyrekcja"),
      accessToken: "fresh-token",
    }
    const err = await withPreservedRotation(
      { session: rotatedSession, rotated: true },
      async () => {
        throw new strapiAdmin.StrapiAdminError("Validation failed", 400)
      }
    ).catch((e) => e as strapiAdmin.StrapiAdminError)

    expect(err).toBeInstanceOf(strapiAdmin.StrapiAdminError)
    expect(err.status).toBe(400)
    expect(err.rotatedSession?.accessToken).toBe("fresh-token")
  })
})

describe("Author isCreatorOnly detection", () => {
  it("marks Author as isCreatorOnly=true even when create is unconditional", () => {
    const authorUser = makeSession("strapi-author", "Author").user
    const perms = buildPermissionMap(
      [
        {
          id: 1,
          action: "plugin::content-manager.explorer.create",
          subject: "api::article.article",
          conditions: [],
        },
        {
          id: 2,
          action: "plugin::content-manager.explorer.read",
          subject: "api::article.article",
          conditions: ["admin::is-creator"],
        },
        {
          id: 3,
          action: "plugin::content-manager.explorer.update",
          subject: "api::article.article",
          conditions: ["admin::is-creator"],
        },
      ],
      authorUser
    )
    expect(perms.models["api::article.article"].isCreatorOnly).toBe(true)
  })
})

describe("Super Admin sidebar settings visibility", () => {
  it("shows Ustawienia panelu only to Super Admin", () => {
    const superUser = makeSession("strapi-super-admin", "Super Admin").user
    const dyrekcjaUser = makeSession("sekretariat-mbxlxjkm", "Dyrekcja").user

    const superPerms = buildPermissionMap([], superUser)
    const dyrekcjaPerms = buildPermissionMap(
      [
        {
          id: 1,
          action: "plugin::content-manager.explorer.read",
          subject: "api::article.article",
          conditions: [],
        },
      ],
      dyrekcjaUser
    )

    const superSidebar = resolveVisibleSidebar(superPerms, [])
    const dyrekcjaSidebar = resolveVisibleSidebar(dyrekcjaPerms, [])

    expect(
      superSidebar.some((g) => g.items.some((i) => i.href === "/ustawienia"))
    ).toBe(true)
    expect(
      dyrekcjaSidebar.some((g) => g.items.some((i) => i.href === "/ustawienia"))
    ).toBe(false)
  })
})
