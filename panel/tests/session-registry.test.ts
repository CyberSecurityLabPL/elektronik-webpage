import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { PanelSession } from "../src/lib/session"
import {
  isSessionRevoked,
  listActiveSessions,
  parseDeviceSummary,
  registerSession,
  removeSession,
  resetSessionRegistryCache,
  revokeAllOtherSessions,
  revokeSessionByDeviceId,
  revokeSessionsForUser,
} from "../src/lib/session-registry"

function makeSess(opts: {
  deviceId: string
  userId: number
  email: string
  name?: string
  issuedAt?: number
}): PanelSession {
  return {
    accessToken: "a",
    accessExpiresAt: Date.now() + 300_000,
    refreshToken: "r",
    deviceId: opts.deviceId,
    rememberMe: true,
    issuedAt: opts.issuedAt,
    user: {
      id: opts.userId,
      firstname: opts.name ?? "User",
      lastname: null,
      email: opts.email,
      roles: [{ id: 1, name: "Dyrekcja", code: "dyrekcja" }],
    },
  }
}

describe("session-registry", () => {
  let tmpDir = ""
  const prevEnv = process.env.PANEL_SESSIONS_PATH

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "panel-sessions-test-"))
    process.env.PANEL_SESSIONS_PATH = path.join(tmpDir, "sessions.json")
    resetSessionRegistryCache()
  })

  afterEach(async () => {
    resetSessionRegistryCache()
    if (prevEnv === undefined) {
      delete process.env.PANEL_SESSIONS_PATH
    } else {
      process.env.PANEL_SESSIONS_PATH = prevEnv
    }
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it("parses browser and OS summary from User-Agent", () => {
    expect(
      parseDeviceSummary(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
      )
    ).toBe("Chrome • Windows")
    expect(
      parseDeviceSummary(
        "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0"
      )
    ).toBe("Firefox • Linux")
    expect(parseDeviceSummary("")).toBe("Nieznana przeglądarka")
  })

  it("registers, lists, revokes a single session, and removes on logout", async () => {
    const s1 = makeSess({
      deviceId: "dev-1",
      userId: 1,
      email: "admin@zseis.zgora.pl",
      issuedAt: Date.now(),
    })
    const s2 = makeSess({
      deviceId: "dev-2",
      userId: 5,
      email: "staff@zseis.zgora.pl",
      issuedAt: Date.now(),
    })

    await registerSession(s1)
    await registerSession(s2)

    const listed = await listActiveSessions()
    expect(listed.map((s) => s.deviceId).sort()).toEqual(["dev-1", "dev-2"])

    const rev = await revokeSessionByDeviceId("dev-2")
    expect(rev.revokedCount).toBe(1)
    expect(await isSessionRevoked(s2)).toBe(true)
    expect(await isSessionRevoked(s1)).toBe(false)

    await removeSession("dev-1")
    expect(await listActiveSessions()).toEqual([])
  })

  it("revokes all sessions of a user (including legacy cookies without issuedAt) while allowing fresh logins after", async () => {
    const legacy = makeSess({
      deviceId: "legacy-dev",
      userId: 5,
      email: "staff@zseis.zgora.pl",
      issuedAt: undefined,
    })
    const current = makeSess({
      deviceId: "cur-dev",
      userId: 5,
      email: "staff@zseis.zgora.pl",
      issuedAt: Date.now() - 10_000,
    })
    await registerSession(current)

    await revokeSessionsForUser(5)
    expect(await isSessionRevoked(legacy)).toBe(true)
    expect(await isSessionRevoked(current)).toBe(true)

    const freshLogin = makeSess({
      deviceId: "new-dev",
      userId: 5,
      email: "staff@zseis.zgora.pl",
      issuedAt: Date.now() + 5_000,
    })
    await registerSession(freshLogin)
    expect(await isSessionRevoked(freshLogin)).toBe(false)
  })

  it("revokes all other sessions while keeping the current Super Admin session intact", async () => {
    const adminCur = makeSess({
      deviceId: "admin-1",
      userId: 1,
      email: "admin@zseis.zgora.pl",
      issuedAt: Date.now() - 5000,
    })
    const adminOther = makeSess({
      deviceId: "admin-2",
      userId: 1,
      email: "admin@zseis.zgora.pl",
      issuedAt: Date.now() - 5000,
    })
    const staff = makeSess({
      deviceId: "staff-1",
      userId: 5,
      email: "staff@zseis.zgora.pl",
      issuedAt: Date.now() - 5000,
    })

    await registerSession(adminCur)
    await registerSession(adminOther)
    await registerSession(staff)

    const res = await revokeAllOtherSessions("admin-1", 1, [1, 5, 9])
    expect(res.revokedCount).toBe(2)
    expect(await isSessionRevoked(adminCur)).toBe(false)
    expect(await isSessionRevoked(adminOther)).toBe(true)
    expect(await isSessionRevoked(staff)).toBe(true)
    expect(
      await isSessionRevoked(
        makeSess({
          deviceId: "untracked-9",
          userId: 9,
          email: "other@zseis.zgora.pl",
          issuedAt: Date.now() - 5000,
        })
      )
    ).toBe(true)
  })
})
