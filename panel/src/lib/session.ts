import crypto from "node:crypto"
import { getBasePath, getSessionSecret } from "./config"

export const PANEL_COOKIE_NAME = "panel_session"

export interface PanelSessionRole {
  id: number
  name: string
  code: string
}

export interface PanelSessionUser {
  id: number
  firstname: string
  lastname?: string | null
  email: string
  roles: PanelSessionRole[]
}

export interface PanelSession {
  accessToken: string
  accessExpiresAt: number
  refreshToken: string
  deviceId: string
  rememberMe: boolean
  issuedAt?: number
  user: PanelSessionUser
}

const IV_BYTES = 12
const TAG_BYTES = 16
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30

function deriveKey(): Buffer {
  return crypto.createHash("sha256").update(getSessionSecret()).digest()
}

export function encryptSession(session: PanelSession): string {
  const key = deriveKey()
  const iv = crypto.randomBytes(IV_BYTES)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const plaintext = Buffer.from(JSON.stringify(session), "utf8")
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted]).toString("base64url")
}

export function decryptSession(cookieValue: string): PanelSession | null {
  if (!cookieValue) return null
  try {
    const raw = Buffer.from(cookieValue, "base64url")
    if (raw.length <= IV_BYTES + TAG_BYTES) return null
    const iv = raw.subarray(0, IV_BYTES)
    const tag = raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES)
    const ciphertext = raw.subarray(IV_BYTES + TAG_BYTES)
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(), iv)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ])
    const parsed = JSON.parse(decrypted.toString("utf8")) as PanelSession
    if (
      !parsed ||
      typeof parsed.accessToken !== "string" ||
      typeof parsed.refreshToken !== "string" ||
      typeof parsed.deviceId !== "string" ||
      typeof parsed.accessExpiresAt !== "number" ||
      !parsed.user
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function decodeJwtExpMs(token: string): number {
  try {
    const parts = token.split(".")
    if (parts.length < 2) return Date.now() + 25 * 60 * 1000
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    ) as { exp?: number }
    if (typeof payload.exp === "number") {
      return payload.exp * 1000
    }
  } catch {
    // Fallback to conservative 25m window if token payload is unreadable.
  }
  return Date.now() + 25 * 60 * 1000
}

export function buildSessionCookieOptions(
  rememberMe: boolean,
  secure: boolean
) {
  const path = getBasePath() || "/"
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path,
    secure,
    ...(rememberMe ? { maxAge: THIRTY_DAYS_SECONDS } : {}),
  }
}

export function buildClearCookieOptions(secure: boolean) {
  const path = getBasePath() || "/"
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path,
    secure,
    maxAge: 0,
  }
}
