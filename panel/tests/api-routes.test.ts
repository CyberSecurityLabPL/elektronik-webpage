import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { POST as uploadPost } from "@/app/api/media/route"
import { POST as cmCreatePost } from "@/app/api/cm/[uid]/route"
import { GET as cmGetDoc } from "@/app/api/cm/[uid]/[documentId]/route"
import * as authServer from "@/lib/auth-server"
import * as strapiAdmin from "@/lib/strapi-admin"
import * as revalidate from "@/lib/revalidate"

describe("panel API route guards & upload", () => {
  beforeEach(() => {
    process.env.PANEL_PUBLIC_URL = "http://localhost:3002"
  })
  afterEach(() => vi.restoreAllMocks())

  it("rejects unauthenticated requests with 401", async () => {
    vi.spyOn(authServer, "readSessionFromCookies").mockResolvedValue(null)
    const req = new Request(
      "http://localhost:3002/panel/api/cm/api::article.article",
      {
        method: "POST",
        headers: {
          origin: "http://localhost:3002",
          "content-type": "application/json",
        },
        body: JSON.stringify({ data: { title: "Test" } }),
      }
    )
    const res = await cmCreatePost(req, {
      params: Promise.resolve({ uid: "api::article.article" }),
    })
    expect(res.status).toBe(401)
  })

  it("rejects cross-origin mutations with 403", async () => {
    const req = new Request(
      "http://localhost:3002/panel/api/cm/api::article.article",
      {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          "content-type": "application/json",
        },
        body: JSON.stringify({ data: { title: "Test" } }),
      }
    )
    const res = await cmCreatePost(req, {
      params: Promise.resolve({ uid: "api::article.article" }),
    })
    expect(res.status).toBe(403)
  })

  it("forwards gallery multipart upload with folder id and triggers revalidation", async () => {
    const session = {
      accessToken: "t",
      accessExpiresAt: Date.now() + 9e5,
      refreshToken: "r",
      deviceId: "d",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    vi.spyOn(authServer, "readSessionFromCookies").mockResolvedValue(session)
    vi.spyOn(strapiAdmin, "ensureGalleryFolderId").mockResolvedValue({
      data: 7,
      session,
      rotated: false,
    })
    const uploadSpy = vi
      .spyOn(strapiAdmin, "uploadMediaFiles")
      .mockResolvedValue({
        data: [
          {
            id: 99,
            name: "photo.jpg",
            mime: "image/jpeg",
            size: 10,
            url: "/uploads/photo.jpg",
          },
        ],
        session,
        rotated: false,
      })
    const revalSpy = vi
      .spyOn(revalidate, "triggerFrontendRevalidate")
      .mockResolvedValue({ ok: true, status: 200, message: "OK" })

    const fd = new FormData()
    fd.append("files", new File(["img"], "photo.jpg", { type: "image/jpeg" }))
    fd.append("gallery", "true")
    const req = new Request("http://localhost:3002/panel/api/media", {
      method: "POST",
      headers: { origin: "http://localhost:3002" },
      body: fd,
    })
    const res = await uploadPost(req)
    expect(res.status).toBe(200)
    expect(uploadSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(FormData),
      7
    )
    expect(revalSpy).toHaveBeenCalledTimes(1)
  })

  it("uploads non-gallery files to the default 'uploads' folder when no explicit folder is configured", async () => {
    const session = {
      accessToken: "t",
      accessExpiresAt: Date.now() + 9e5,
      refreshToken: "r",
      deviceId: "d",
      rememberMe: false,
      user: { id: 1, firstname: "A", email: "a@e.pl", roles: [] },
    }
    vi.spyOn(authServer, "readSessionFromCookies").mockResolvedValue(session)
    const ensureSpy = vi
      .spyOn(strapiAdmin, "ensureNamedFolderId")
      .mockResolvedValue({ data: 25, session, rotated: false })
    const uploadSpy = vi
      .spyOn(strapiAdmin, "uploadMediaFiles")
      .mockResolvedValue({
        data: [
          {
            id: 100,
            name: "doc.pdf",
            mime: "application/pdf",
            size: 12,
            url: "/uploads/doc.pdf",
          },
        ],
        session,
        rotated: false,
      })
    vi.spyOn(revalidate, "triggerFrontendRevalidate").mockResolvedValue({
      ok: true,
      status: 200,
      message: "OK",
    })

    const fd = new FormData()
    fd.append("files", new File(["pdf"], "doc.pdf", { type: "application/pdf" }))
    const req = new Request("http://localhost:3002/panel/api/media", {
      method: "POST",
      headers: { origin: "http://localhost:3002" },
      body: fd,
    })
    const res = await uploadPost(req)
    expect(res.status).toBe(200)
    expect(ensureSpy).toHaveBeenCalledWith(expect.anything(), "uploads")
    expect(uploadSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(FormData),
      25
    )
  })

  it("rejects invalid documentId with 400 on /api/cm/[uid]/[documentId]", async () => {
    const req = new Request(
      "http://localhost:3002/panel/api/cm/api::article.article/..%2Fadmin",
      { method: "GET" }
    )
    const res = await cmGetDoc(req, {
      params: Promise.resolve({
        uid: "api::article.article",
        documentId: "../admin",
      }),
    })
    expect(res.status).toBe(400)
  })
})
