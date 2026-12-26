import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { getSessionSecret, isSecureCookie } from "@/lib/config"
import {
  buildSessionCookieOptions,
  decryptSession,
  encryptSession,
  type PanelSession,
} from "@/lib/session"
import { verifySameOrigin } from "@/lib/csrf"
import {
  evictRefreshCache,
  withSingleFlightRefresh,
} from "@/lib/refresh-lock"

const SAMPLE: PanelSession = {
  accessToken: "jwt.payload.sig",
  accessExpiresAt: Date.now() + 60_000,
  refreshToken: "refresh-token-123",
  deviceId: "panel-dev-1",
  rememberMe: true,
  user: {
    id: 1,
    firstname: "Anna",
    lastname: "Nowak",
    email: "a@elektronik.zgora.pl",
    roles: [],
  },
}

describe("session, config, csrf, and refresh lock", () => {
  beforeEach(() => {
    process.env.PANEL_SESSION_SECRET = "a-very-long-test-secret-key-32-bytes!!"
    process.env.PANEL_PUBLIC_URL = "https://elektronik.zgora.pl"
  })
  afterEach(() => {
    delete process.env.PANEL_SESSION_SECRET
    delete process.env.PANEL_PUBLIC_URL
  })

  it("fails closed when PANEL_SESSION_SECRET is missing or shorter than 32 bytes", () => {
    delete process.env.PANEL_SESSION_SECRET
    expect(() => getSessionSecret()).toThrow()
    process.env.PANEL_SESSION_SECRET = "too-short"
    expect(() => getSessionSecret()).toThrow()
  })

  it("encrypts and decrypts PanelSession and rejects tampered cookies", () => {
    const sealed = encryptSession(SAMPLE)
    expect(decryptSession(sealed)).toEqual(SAMPLE)
    expect(decryptSession(sealed.slice(0, -2) + "XX")).toBeNull()
  })

  it("scopes cookie strictly to Path=/panel and sets Secure from PANEL_PUBLIC_URL", () => {
    expect(isSecureCookie()).toBe(true)
    const opts = buildSessionCookieOptions(true, isSecureCookie())
    expect(opts.path).toBe("/panel")
    expect(opts.httpOnly).toBe(true)
    expect(opts.sameSite).toBe("lax")
    expect(opts.secure).toBe(true)

    process.env.PANEL_PUBLIC_URL = "http://localhost:3002"
    expect(isSecureCookie()).toBe(false)
  })

  it("accepts same-origin requests and rejects cross-origin mutations", () => {
    const ok = new Request("http://127.0.0.1:3002/panel/api/cm/x", {
      method: "POST",
      headers: { origin: "https://elektronik.zgora.pl" },
    })
    const bad = new Request("http://127.0.0.1:3002/panel/api/cm/x", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    })
    const missing = new Request("http://127.0.0.1:3002/panel/api/cm/x", {
      method: "POST",
    })
    expect(verifySameOrigin(ok)).toBe(true)
    expect(verifySameOrigin(bad)).toBe(false)
    expect(verifySameOrigin(missing)).toBe(false)
  })

  it("deduplicates concurrent refreshes for the same refreshToken into one call", async () => {
    let calls = 0
    const runner = async () => {
      calls += 1
      await new Promise((r) => setTimeout(r, 20))
      return { accessToken: "new-access", refreshToken: "new-refresh" }
    }
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        withSingleFlightRefresh("same-refresh-tok", runner)
      )
    )
    expect(calls).toBe(1)
    for (const r of results) {
      expect(r).toEqual({
        accessToken: "new-access",
        refreshToken: "new-refresh",
      })
    }
  })

  it("reuses recently rotated refresh result within grace window and respects eviction", async () => {
    let calls = 0
    const runner = async () => {
      calls += 1
      return { accessToken: `acc-${calls}`, refreshToken: `ref-${calls}` }
    }
    const key = `grace-tok-${Date.now()}`
    const first = await withSingleFlightRefresh(key, runner)
    const second = await withSingleFlightRefresh(key, runner)
    expect(calls).toBe(1)
    expect(second).toEqual(first)

    evictRefreshCache(key)
    const third = await withSingleFlightRefresh(key, runner)
    expect(calls).toBe(2)
    expect(third).toEqual({ accessToken: "acc-2", refreshToken: "ref-2" })
  })
})
