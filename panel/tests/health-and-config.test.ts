import fs from "node:fs"
import path from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/health/route"
import { GET as uploadProxyGet } from "@/app/cms/uploads/[...path]/route"
import nextConfig from "../next.config.mjs"

describe("panel scaffold", () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("exposes health endpoint returning ok: true", async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  it("configures basePath /panel, standalone output, and sandbox headers", async () => {
    expect(nextConfig.basePath).toBe("/panel")
    expect(nextConfig.output).toBe("standalone")
    const headers = await nextConfig.headers!()
    expect(headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "/cms/uploads/:path*",
          headers: expect.arrayContaining([
            { key: "X-Content-Type-Options", value: "nosniff" },
            {
              key: "Content-Security-Policy",
              value: "default-src 'none'; sandbox",
            },
          ]),
        }),
      ])
    )
  })

  it("upload proxy overrides Strapi CSP with sandbox CSP and rejects traversal", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("<svg></svg>", {
        status: 200,
        headers: {
          "content-type": "image/svg+xml",
          "content-security-policy": "default-src 'self'; script-src 'self'",
        },
      })
    ) as unknown as typeof fetch

    const okRes = await uploadProxyGet(
      new Request("http://localhost:3002/panel/cms/uploads/logo.svg"),
      { params: Promise.resolve({ path: ["logo.svg"] }) }
    )
    expect(okRes.status).toBe(200)
    expect(okRes.headers.get("content-security-policy")).toBe(
      "default-src 'none'; sandbox"
    )
    expect(okRes.headers.get("x-content-type-options")).toBe("nosniff")

    const badRes = await uploadProxyGet(
      new Request("http://localhost:3002/panel/cms/uploads/../secret"),
      { params: Promise.resolve({ path: ["..", "secret"] }) }
    )
    expect(badRes.status).toBe(400)
  })

  it("disallows /panel in frontend robots.ts", () => {
    const robotsPath = path.resolve(
      __dirname,
      "../../frontend/src/app/robots.ts"
    )
    const content = fs.readFileSync(robotsPath, "utf8")
    expect(content).toContain('"/plan"')
    expect(content).toContain('"/panel"')
  })
})
