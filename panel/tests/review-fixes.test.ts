import { afterEach, describe, expect, it, vi } from "vitest"
import { mapStrapiErrorToPolish } from "@/lib/api-helpers"
import { validateSeo } from "@/lib/daily-helpers"
import { revertAutoSavedDraft } from "@/lib/draft-revert"
import type { PermissionMap } from "@/lib/permissions"
import { UNIFIED_FLAT_SECTIONS, UNIFIED_GROUP_SECTIONS } from "@/lib/sections"
import type { PanelSession } from "@/lib/session"
import * as api from "@/lib/strapi-admin"
import {
  loadUnifiedFlatState,
  loadUnifiedGroupState,
  renameGroup,
  reorderRelation,
} from "@/lib/unified-relations"

const session: PanelSession = {
  accessToken: "t",
  accessExpiresAt: Date.now() + 9e5,
  refreshToken: "r",
  deviceId: "d",
  rememberMe: false,
  user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
}
const admin: PermissionMap = {
  isSuperAdmin: true,
  models: {},
  media: { read: true, create: true, update: true },
}
const ok = <T,>(data: T) => ({ data, session, rotated: false })
const kadra = UNIFIED_GROUP_SECTIONS.kadra
const originalFetch = globalThis.fetch

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
  globalThis.fetch = originalFetch
})

describe("szkice nie publikują się same", () => {
  it("pusty obiekt ze Strapi oznacza wpis nieopublikowany", async () => {
    vi.spyOn(api, "getRelations").mockResolvedValue(ok({ results: [] }))
    vi.spyOn(api, "updateDocument").mockResolvedValue(ok({ data: {} }))
    vi.spyOn(api, "getDocument").mockResolvedValue(ok({ data: {} }))
    const pub = vi
      .spyOn(api, "publishDocument")
      .mockResolvedValue(ok({ data: {} }))
    await reorderRelation(session, kadra.groupUid, "g", "teachers", [], true)
    expect(pub).not.toHaveBeenCalled()
  })

  it("zmiana kolejności na nieopublikowanej stronie jej nie publikuje", async () => {
    vi.spyOn(api, "getSingleType").mockImplementation(async (_s, _u, status) =>
      ok({ data: status === "published" ? {} : { id: 1, documentId: "p" } })
    )
    vi.spyOn(api, "getRelations").mockResolvedValue(ok({ results: [] }))
    vi.spyOn(api, "updateSingleType").mockResolvedValue(ok({ data: {} }))
    const pub = vi
      .spyOn(api, "publishSingleType")
      .mockResolvedValue(ok({ data: {} }))
    await reorderRelation(session, kadra.pageUid, null, "x", [], true)
    expect(pub).not.toHaveBeenCalled()
  })

  it("zmiana nazwy szkicu grupy zostawia szkic", async () => {
    vi.spyOn(api, "getDocument").mockResolvedValue(ok({ data: {} }))
    const upd = vi
      .spyOn(api, "updateDocument")
      .mockResolvedValue(ok({ data: {} }))
    const pub = vi
      .spyOn(api, "publishDocument")
      .mockResolvedValue(ok({ data: {} }))
    await renameGroup(session, kadra, "g", "Nowa", admin)
    expect(upd).toHaveBeenCalledTimes(1)
    expect(pub).not.toHaveBeenCalled()
  })
})

describe("zmiana kolejności niczego nie gubi i nie podpina", () => {
  const run = async (onlyAttached: boolean) => {
    vi.spyOn(api, "getRelations").mockResolvedValue(
      ok({
        results: [
          { id: 1, documentId: "a" },
          { id: 2, documentId: "b" },
          { id: 3, documentId: "ukryty" },
        ],
      })
    )
    const upd = vi
      .spyOn(api, "updateDocument")
      .mockResolvedValue(ok({ data: {} }))
    await reorderRelation(
      session,
      kadra.groupUid,
      "g",
      "teachers",
      [
        { id: 2, documentId: "b" },
        { id: 9, documentId: "obcy" },
        { id: 1, documentId: "a" },
      ],
      false,
      { onlyAttached }
    )
    const set = (upd.mock.calls[0][3].teachers as { set: { documentId: string }[] }).set
    return set.map((t) => t.documentId)
  }

  it("zostawia powiązania nieznane klientowi", async () => {
    expect(await run(false)).toEqual(["b", "obcy", "a", "ukryty"])
  })
  it("z onlyAttached pomija niepodpięte", async () => {
    expect(await run(true)).toEqual(["b", "a", "ukryty"])
  })
})

describe("rola bez dostępu do strony sekcji", () => {
  it("widzi sekcję, ale nie może zmieniać strony ani kolejności", async () => {
    vi.spyOn(api, "getSingleType").mockRejectedValue(
      new api.StrapiAdminError("Forbidden", 403)
    )
    vi.spyOn(api, "getRelations").mockResolvedValue(ok({ results: [] }))
    vi.spyOn(api, "listAllCollection").mockResolvedValue(
      ok([{ id: 1, documentId: "g" }]) as never
    )
    const group = await loadUnifiedGroupState(session, kadra, admin)
    expect(group.groups).toHaveLength(1)
    expect(group.groups[0].linked).toBe(true)
    expect(group.capabilities.canReorderGroups).toBe(false)
    expect(group.capabilities.canEditPage).toBe(false)
    const flat = await loadUnifiedFlatState(
      session,
      UNIFIED_FLAT_SECTIONS.praca,
      admin
    )
    expect(flat.capabilities.canReorderItems).toBe(false)
    expect(flat.capabilities.canAttachItems).toBe(false)
  })
})

describe("odświeżanie tokenu", () => {
  it("proxy i API współdzielą odświeżanie mimo osobnych kopii modułu", async () => {
    const calls = vi.fn(async () => "nowy")
    const a = await import("@/lib/refresh-lock")
    vi.resetModules()
    const b = await import("@/lib/refresh-lock")
    expect(a.withSingleFlightRefresh).not.toBe(b.withSingleFlightRefresh)
    const token = `tok-${Math.random()}`
    await Promise.all([
      a.withSingleFlightRefresh(token, calls),
      b.withSingleFlightRefresh(token, calls),
    ])
    await b.withSingleFlightRefresh(token, calls)
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it("rozpoznaje błąd z drugiej kopii modułu", async () => {
    vi.resetModules()
    const copy = await import("@/lib/strapi-admin")
    expect(copy.StrapiAdminError).not.toBe(api.StrapiAdminError)
    const err = new copy.StrapiAdminError("Odrzucono", 401)
    expect(err instanceof api.StrapiAdminError).toBe(true)
    expect(api.isSessionRejected(err)).toBe(true)
    expect(new Error("x") instanceof api.StrapiAdminError).toBe(false)
  })

  it("awaria Strapi to nie koniec sesji, odrzucony token tak", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError("fetch failed"))
    const down = await api
      .refreshSession({ ...session, refreshToken: "down" })
      .catch((e) => e)
    expect(down.status).toBe(503)
    expect(api.isSessionRejected(down)).toBe(false)

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 401 }))
    const rejected = await api
      .refreshSession({ ...session, refreshToken: "bad" })
      .catch((e) => e)
    expect(api.isSessionRejected(rejected)).toBe(true)
  })
})

describe("cofanie autozapisu", () => {
  const perms = {
    read: true,
    create: true,
    update: true,
    delete: true,
    publish: true,
    isCreatorOnly: false,
  }
  const base = {
    uid: "api::article.article",
    documentId: "x",
    baselineData: { title: "Stary" },
    perms,
  }
  const mock = () => {
    const f = vi.fn(async () => new Response("{}", { status: 200 }))
    globalThis.fetch = f as unknown as typeof fetch
    return () => {
      const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
      return [init.method, url.replace("/panel/api/cm/api::article.article/x", ""), init.body]
    }
  }

  it("usuwa wpis utworzony tylko przez autozapis", async () => {
    const call = mock()
    const res = await revertAutoSavedDraft({ ...base, createdByAutoSave: true, baselineIsLive: false })
    expect(res.deleted).toBe(true)
    expect(call().slice(0, 2)).toEqual(["DELETE", ""])
  })
  it("wraca do wersji ze strony", async () => {
    const call = mock()
    await revertAutoSavedDraft({ ...base, createdByAutoSave: false, baselineIsLive: true })
    expect(call().slice(0, 2)).toEqual(["POST", "/discard"])
  })
  it("zapisuje poprzednią treść szkicu bez publikowania", async () => {
    const call = mock()
    await revertAutoSavedDraft({ ...base, createdByAutoSave: false, baselineIsLive: false })
    const [method, , body] = call()
    expect(method).toBe("PUT")
    expect(JSON.parse(String(body))).toEqual({ data: { title: "Stary" }, publish: false })
  })
  it("mówi wprost, gdy konto nie może usunąć szkicu", async () => {
    await expect(
      revertAutoSavedDraft({
        ...base,
        perms: { ...perms, delete: false },
        createdByAutoSave: true,
        baselineIsLive: false,
      })
    ).rejects.toThrow("Szkic zostanie na liście")
  })
})

describe("komunikaty po polsku", () => {
  it("tłumaczy błędy walidacji i nazwy pól", () => {
    const res = mapStrapiErrorToPolish(
      new api.StrapiAdminError("2 errors occurred", 400, {
        errors: [
          { path: ["seo", "metaDescription"], message: "seo.metaDescription must be at least 150 characters" },
          { path: ["title"], message: "This attribute must be unique" },
        ],
      })
    )
    expect(res.message).toBe(
      "Nie zapisano. SEO: opis: wpisz co najmniej 150 znaków; Tytuł: taka wartość już istnieje, wpisz inną."
    )
  })
  it("sprawdza limity SEO", () => {
    expect(validateSeo("", "")).toBeNull()
    expect(validateSeo("Tytuł", "")).toContain("wypełnij zarówno")
    expect(validateSeo("Tytuł", "krótko")).toContain("od 150 do 220")
    expect(validateSeo("T".repeat(61), "o".repeat(160))).toContain("60 znaków")
    expect(validateSeo("Tytuł", "o".repeat(160))).toBeNull()
  })
})
