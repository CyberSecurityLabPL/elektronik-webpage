import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  getDocument,
  getRelations,
  getSingleType,
  listCollection,
  loginAdmin,
  logoutAdmin,
  publishDocument,
  StrapiAdminError,
  strapiAdminRequest,
  uploadMediaFiles,
} from "@/lib/strapi-admin"
import { triggerFrontendRevalidate } from "@/lib/revalidate"
import type { PanelSession } from "@/lib/session"

const fakeJwt = (expSec: number) =>
  `h.${Buffer.from(JSON.stringify({ exp: expSec })).toString("base64url")}.s`

describe("strapi-admin adapter", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    process.env.STRAPI_INTERNAL_URL = "http://strapi:5000"
    process.env.FRONTEND_INTERNAL_URL = "http://frontend:3001"
    process.env.STRAPI_WEBHOOK_SECRET = "local-webhook-secret"
  })
  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("loginAdmin sends deviceId and extracts strapi_admin_refresh cookie", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              token: fakeJwt(exp),
              user: {
                id: 2,
                firstname: "Jan",
                lastname: "K",
                email: "j@e.pl",
                roles: [],
              },
            },
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
              "set-cookie":
                "strapi_admin_refresh=ref-abc; Path=/admin; HttpOnly",
            },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              roles: [{ id: 1, name: "Super Admin", code: "strapi-super-admin" }],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
    globalThis.fetch = mockFetch as unknown as typeof fetch

    const session = await loginAdmin("j@e.pl", "secret", true)
    expect(session.refreshToken).toBe("ref-abc")
    expect(session.user.roles).toEqual([
      { id: 1, name: "Super Admin", code: "strapi-super-admin" },
    ])
    expect(session.deviceId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    )
    const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(sentBody.deviceId).toBe(session.deviceId)
    expect(sentBody.rememberMe).toBe(true)
  })

  it("refreshes once via /admin/access-token on 401 and retries with rotated token", async () => {
    const oldExp = Math.floor(Date.now() / 1000) + 600
    const newExp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(oldExp),
      accessExpiresAt: oldExp * 1000,
      refreshToken: "ref-1",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { token: fakeJwt(newExp) } }), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "set-cookie":
              "strapi_admin_refresh=ref-2; Path=/admin; HttpOnly",
          },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
    globalThis.fetch = mockFetch as unknown as typeof fetch

    const res = await strapiAdminRequest<{ results: unknown[] }>(
      session,
      "/content-manager/collection-types/api::article.article"
    )
    expect(res.rotated).toBe(true)
    expect(res.session.refreshToken).toBe("ref-2")
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(mockFetch.mock.calls[1][0]).toBe(
      "http://strapi:5000/admin/access-token"
    )
    expect(mockFetch.mock.calls[1][1].headers.Cookie).toBe(
      "strapi_admin_refresh=ref-1"
    )
  })

  it("logoutAdmin passes deviceId to /admin/logout", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const mockFetch = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 200 }))
    globalThis.fetch = mockFetch as unknown as typeof fetch
    await logoutAdmin({
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-xyz",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    })
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
      deviceId: "panel-xyz",
    })
  })

  it("publishDocument uses transactional create+publish or documentId publish routes", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: { documentId: "doc1" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
    )
    globalThis.fetch = mockFetch as unknown as typeof fetch

    await publishDocument(session, "api::article.article", null, {
      title: "Nowy",
    })
    expect(mockFetch.mock.calls[0][0]).toBe(
      "http://strapi:5000/content-manager/collection-types/api::article.article/actions/publish"
    )
    await publishDocument(session, "api::article.article", "doc1", {
      title: "Edycja",
    })
    expect(mockFetch.mock.calls[1][0]).toBe(
      "http://strapi:5000/content-manager/collection-types/api::article.article/doc1/actions/publish"
    )
  })

  it("triggerFrontendRevalidate is best-effort and does not throw on failure", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new Error("ECONNREFUSED")) as unknown as typeof fetch
    await expect(
      triggerFrontendRevalidate("article publish")
    ).resolves.toMatchObject({ ok: false })
    warnSpy.mockRestore()
  })

  it("uploadMediaFiles sends JSON array fileInfo when uploading multiple files to a folder", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    )
    globalThis.fetch = mockFetch as unknown as typeof fetch

    const fd = new FormData()
    fd.append("files", new File(["a"], "a.jpg", { type: "image/jpeg" }))
    fd.append("files", new File(["b"], "b.jpg", { type: "image/jpeg" }))

    await uploadMediaFiles(session, fd, 7)
    const sentBody = mockFetch.mock.calls[0][1].body as FormData
    expect(JSON.parse(String(sentBody.get("fileInfo")))).toEqual([
      { name: "a.jpg", folder: 7 },
      { name: "b.jpg", folder: 7 },
    ])
  })

  it("rejects path traversal documentIds before calling fetch", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi.fn()
    globalThis.fetch = mockFetch as unknown as typeof fetch

    await expect(
      getDocument(session, "api::article.article", "../admin")
    ).rejects.toMatchObject({ status: 400 })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it("preserves rotated session when getSingleType encounters 404 after proactive refresh", async () => {
    const expiredExp = Math.floor(Date.now() / 1000) - 10
    const freshExp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(expiredExp),
      accessExpiresAt: expiredExp * 1000,
      refreshToken: `ref-404-${Date.now()}`,
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { token: fakeJwt(freshExp) } }), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "set-cookie":
              "strapi_admin_refresh=ref-404-next; Path=/admin; HttpOnly",
          },
        })
      )
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
    globalThis.fetch = mockFetch as unknown as typeof fetch

    const res = await getSingleType(session, "api::hot-alert.hot-alert")
    expect(res.data).toEqual({ data: null })
    expect(res.rotated).toBe(true)
    expect(res.session.refreshToken).toBe("ref-404-next")
    expect(StrapiAdminError).toBeDefined()
  })

  it("getRelations reverses Strapi 5 descending order into live site ascending order", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            { id: 3, documentId: "last" },
            { id: 2, documentId: "middle" },
            { id: 1, documentId: "first" },
          ],
          pagination: { page: 1, pageCount: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    ) as unknown as typeof fetch

    const res = await getRelations(
      session,
      "api::teachers-page.teachers-page",
      "tp1",
      "teacher_groups"
    )
    expect(res.data.results.map((r) => r.documentId)).toEqual([
      "first",
      "middle",
      "last",
    ])
  })

  it("listCollection translates draft/published status filter to Strapi 5 __status filter", async () => {
    const exp = Math.floor(Date.now() / 1000) + 1800
    const session: PanelSession = {
      accessToken: fakeJwt(exp),
      accessExpiresAt: exp * 1000,
      refreshToken: "r",
      deviceId: "panel-1",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [],
          pagination: { page: 1, pageSize: 20, pageCount: 1, total: 0 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    )
    globalThis.fetch = mockFetch as unknown as typeof fetch

    await listCollection(session, "api::article.article", { status: "draft" })
    expect(mockFetch.mock.calls[0][0]).toContain(
      "filters%5B%24and%5D%5B0%5D%5B__status%5D%5B%24eq%5D=draft"
    )
  })
})
