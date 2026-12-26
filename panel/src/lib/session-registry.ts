import crypto from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { getSettingsFilePath } from "./panel-settings"
import type { PanelSession } from "./session"
import { sharedState } from "./shared-state"

export interface ActivePanelSession {
  deviceId: string
  userId: number
  email: string
  name: string
  roles: string[]
  userAgent: string
  deviceLabel: string
  ip: string | null
  rememberMe: boolean
  createdAt: number
  lastSeenAt: number
  expiresAt: number
}

interface SessionRegistryFile {
  sessions: Record<string, ActivePanelSession>
  revokedDevices: Record<string, number>
  revokedUsersBefore: Record<string, number>
}

const TOUCH_THROTTLE_MS = 60_000
const SHORT_SESSION_TTL_MS = 24 * 60 * 60 * 1000
const REMEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const REVOKED_RETENTION_MS = 31 * 24 * 60 * 60 * 1000

function emptyRegistry(): SessionRegistryFile {
  return {
    sessions: {},
    revokedDevices: {},
    revokedUsersBefore: {},
  }
}

export function getSessionsFilePath(): string {
  const custom = process.env.PANEL_SESSIONS_PATH?.trim()
  if (custom) return custom
  return path.join(path.dirname(getSettingsFilePath()), "panel-sessions.json")
}

export function parseDeviceSummary(uaRaw?: string | null): string {
  const ua = (uaRaw ?? "").trim()
  if (!ua) return "Nieznana przeglądarka"

  let browser = "Przeglądarka"
  if (/Edg\//i.test(ua)) browser = "Edge"
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera"
  else if (/Firefox\//i.test(ua)) browser = "Firefox"
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome"
  else if (/Chromium\//i.test(ua)) browser = "Chromium"
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari"
  else if (/curl\//i.test(ua)) browser = "curl"

  let os = ""
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS"
  else if (/Android/i.test(ua)) os = "Android"
  else if (/Windows/i.test(ua)) os = "Windows"
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS"
  else if (/Linux/i.test(ua)) os = "Linux"

  return os ? `${browser} • ${os}` : browser
}

export function extractClientIp(req?: Request): string | null {
  if (!req) return null
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  if (xff) return xff.slice(0, 64)
  const realIp = req.headers.get("x-real-ip")?.trim()
  if (realIp) return realIp.slice(0, 64)
  return null
}

// Wspólne dla proxy i API: dwie osobne kolejki mogłyby nadpisać sobie unieważnienia.
const shared = sharedState("session-registry", () => ({
  cached: null as {
    path: string
    mtimeMs: number
    data: SessionRegistryFile
  } | null,
  writeChain: Promise.resolve() as Promise<void>,
}))

export function resetSessionRegistryCache(): void {
  shared.cached = null
}

function sanitizeRegistry(raw: unknown): SessionRegistryFile {
  if (!raw || typeof raw !== "object") return emptyRegistry()
  const obj = raw as Partial<SessionRegistryFile>
  return {
    sessions:
      obj.sessions && typeof obj.sessions === "object" ? { ...obj.sessions } : {},
    revokedDevices:
      obj.revokedDevices && typeof obj.revokedDevices === "object"
        ? { ...obj.revokedDevices }
        : {},
    revokedUsersBefore:
      obj.revokedUsersBefore && typeof obj.revokedUsersBefore === "object"
        ? { ...obj.revokedUsersBefore }
        : {},
  }
}

async function readRegistry(): Promise<SessionRegistryFile> {
  const filePath = getSessionsFilePath()
  try {
    const stat = await fs.stat(filePath)
    if (
      shared.cached &&
      shared.cached.path === filePath &&
      shared.cached.mtimeMs === stat.mtimeMs
    ) {
      return shared.cached.data
    }
    const raw = await fs.readFile(filePath, "utf8")
    const parsed = sanitizeRegistry(JSON.parse(raw))
    shared.cached = { path: filePath, mtimeMs: stat.mtimeMs, data: parsed }
    return parsed
  } catch {
    return emptyRegistry()
  }
}

function pruneRegistry(reg: SessionRegistryFile, now: number): void {
  for (const [deviceId, sess] of Object.entries(reg.sessions)) {
    if (!sess || sess.expiresAt <= now) {
      delete reg.sessions[deviceId]
    }
  }
  for (const [deviceId, revokedAt] of Object.entries(reg.revokedDevices)) {
    if (now - revokedAt > REVOKED_RETENTION_MS) {
      delete reg.revokedDevices[deviceId]
    }
  }
  for (const [uid, revokedAt] of Object.entries(reg.revokedUsersBefore)) {
    if (now - revokedAt > REVOKED_RETENTION_MS) {
      delete reg.revokedUsersBefore[uid]
    }
  }
}

async function mutateRegistry<T>(
  mutator: (reg: SessionRegistryFile, now: number) => T | Promise<T>
): Promise<T> {
  let result!: T
  const run = async () => {
    const filePath = getSessionsFilePath()
    const reg = await readRegistry()
    const copy: SessionRegistryFile = {
      sessions: { ...reg.sessions },
      revokedDevices: { ...reg.revokedDevices },
      revokedUsersBefore: { ...reg.revokedUsersBefore },
    }
    const now = Date.now()
    result = await mutator(copy, now)
    pruneRegistry(copy, now)
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      const tmpPath = `${filePath}.tmp-${process.pid}-${crypto.randomUUID()}`
      await fs.writeFile(tmpPath, JSON.stringify(copy, null, 2), "utf8")
      await fs.rename(tmpPath, filePath)
      try {
        const stat = await fs.stat(filePath)
        shared.cached = { path: filePath, mtimeMs: stat.mtimeMs, data: copy }
      } catch {
        shared.cached = null
      }
    } catch {
      // Best-effort persistence: never break auth if disk is read-only in tests.
      shared.cached = { path: filePath, mtimeMs: -1, data: copy }
    }
  }

  const next = shared.writeChain.then(run, run)
  shared.writeChain = next.catch(() => {})
  await next
  return result
}

function formatUserName(session: PanelSession): string {
  return (
    [session.user.firstname, session.user.lastname].filter(Boolean).join(" ") ||
    session.user.email
  )
}

export async function isSessionRevoked(
  session: PanelSession
): Promise<boolean> {
  const reg = await readRegistry()
  if (reg.revokedDevices[session.deviceId] !== undefined) {
    return true
  }
  const userRevokedBefore = reg.revokedUsersBefore[String(session.user.id)]
  if (userRevokedBefore !== undefined) {
    const issuedAt = session.issuedAt ?? 0
    if (issuedAt <= userRevokedBefore) {
      return true
    }
  }
  return false
}

export async function registerSession(
  session: PanelSession,
  req?: Request
): Promise<void> {
  const ua = req?.headers.get("user-agent") ?? ""
  const ip = extractClientIp(req)
  const ttl = session.rememberMe ? REMEMBER_SESSION_TTL_MS : SHORT_SESSION_TTL_MS

  await mutateRegistry((reg, now) => {
    delete reg.revokedDevices[session.deviceId]
    reg.sessions[session.deviceId] = {
      deviceId: session.deviceId,
      userId: session.user.id,
      email: session.user.email,
      name: formatUserName(session),
      roles: session.user.roles.map((r) => r.name),
      userAgent: ua.slice(0, 300),
      deviceLabel: parseDeviceSummary(ua),
      ip,
      rememberMe: session.rememberMe,
      createdAt: session.issuedAt ?? now,
      lastSeenAt: now,
      expiresAt: now + ttl,
    }
  })
}

export async function touchSession(
  session: PanelSession,
  req?: Request
): Promise<void> {
  const reg = await readRegistry()
  const existing = reg.sessions[session.deviceId]
  const now = Date.now()
  const roles = session.user.roles.map((r) => r.name)
  const name = formatUserName(session)

  if (
    existing &&
    now - existing.lastSeenAt < TOUCH_THROTTLE_MS &&
    existing.name === name &&
    existing.email === session.user.email &&
    existing.roles.join("|") === roles.join("|")
  ) {
    return
  }

  const ua = req?.headers.get("user-agent") ?? existing?.userAgent ?? ""
  const ip = extractClientIp(req) ?? existing?.ip ?? null
  const ttl = session.rememberMe ? REMEMBER_SESSION_TTL_MS : SHORT_SESSION_TTL_MS

  await mutateRegistry((draft, ts) => {
    if (draft.revokedDevices[session.deviceId] !== undefined) return
    const prev = draft.sessions[session.deviceId]
    draft.sessions[session.deviceId] = {
      deviceId: session.deviceId,
      userId: session.user.id,
      email: session.user.email,
      name,
      roles,
      userAgent: ua.slice(0, 300),
      deviceLabel: parseDeviceSummary(ua),
      ip,
      rememberMe: session.rememberMe,
      createdAt: prev?.createdAt ?? session.issuedAt ?? ts,
      lastSeenAt: ts,
      expiresAt: ts + ttl,
    }
  })
}

export async function removeSession(deviceId: string): Promise<void> {
  await mutateRegistry((reg) => {
    delete reg.sessions[deviceId]
  })
}

export async function listActiveSessions(): Promise<ActivePanelSession[]> {
  const reg = await readRegistry()
  const now = Date.now()
  return Object.values(reg.sessions)
    .filter((s) => {
      if (!s || s.expiresAt <= now) return false
      if (reg.revokedDevices[s.deviceId] !== undefined) return false
      const userRevoked = reg.revokedUsersBefore[String(s.userId)]
      if (userRevoked !== undefined && s.createdAt <= userRevoked) return false
      return true
    })
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
}

export async function revokeSessionByDeviceId(
  deviceId: string
): Promise<{ revokedCount: number; sessions: ActivePanelSession[] }> {
  return mutateRegistry((reg, now) => {
    const existed = Boolean(reg.sessions[deviceId])
    delete reg.sessions[deviceId]
    reg.revokedDevices[deviceId] = now
    const sessions = Object.values(reg.sessions)
      .filter((s) => s.expiresAt > now)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    return { revokedCount: existed ? 1 : 0, sessions }
  })
}

export async function revokeSessionsForUser(
  userId: number,
  exceptDeviceId?: string
): Promise<{ revokedCount: number; sessions: ActivePanelSession[] }> {
  return mutateRegistry((reg, now) => {
    let count = 0
    if (exceptDeviceId) {
      for (const [devId, sess] of Object.entries(reg.sessions)) {
        if (sess.userId === userId && devId !== exceptDeviceId) {
          delete reg.sessions[devId]
          reg.revokedDevices[devId] = now
          count += 1
        }
      }
    } else {
      reg.revokedUsersBefore[String(userId)] = now
      for (const [devId, sess] of Object.entries(reg.sessions)) {
        if (sess.userId === userId) {
          delete reg.sessions[devId]
          reg.revokedDevices[devId] = now
          count += 1
        }
      }
    }
    const sessions = Object.values(reg.sessions)
      .filter((s) => s.expiresAt > now)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    return { revokedCount: count, sessions }
  })
}

export async function revokeAllOtherSessions(
  keepDeviceId: string,
  keepUserId: number,
  knownUserIds: number[] = []
): Promise<{ revokedCount: number; sessions: ActivePanelSession[] }> {
  return mutateRegistry((reg, now) => {
    let count = 0
    const otherUserIds = new Set<number>(
      knownUserIds.filter((id) => id !== keepUserId)
    )
    for (const [devId, sess] of Object.entries(reg.sessions)) {
      if (devId === keepDeviceId) continue
      delete reg.sessions[devId]
      reg.revokedDevices[devId] = now
      if (sess.userId !== keepUserId) {
        otherUserIds.add(sess.userId)
      }
      count += 1
    }
    for (const uid of otherUserIds) {
      reg.revokedUsersBefore[String(uid)] = now
    }
    const sessions = Object.values(reg.sessions)
      .filter((s) => s.expiresAt > now)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    return { revokedCount: count, sessions }
  })
}
