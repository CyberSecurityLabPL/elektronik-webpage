import { cookies } from "next/headers"
import type { NextResponse } from "next/server"
import { isSecureCookie } from "./config"
import {
  buildClearCookieOptions,
  buildSessionCookieOptions,
  decryptSession,
  encryptSession,
  PANEL_COOKIE_NAME,
  type PanelSession,
} from "./session"
import { isSessionRevoked } from "./session-registry"

export async function readSessionFromCookies(): Promise<PanelSession | null> {
  const store = await cookies()
  const raw = store.get(PANEL_COOKIE_NAME)?.value
  if (!raw) return null
  const session = decryptSession(raw)
  if (!session) return null
  if (await isSessionRevoked(session)) {
    return null
  }
  return session
}

export function attachSessionCookie(
  res: NextResponse,
  session: PanelSession,
  req?: Request
): NextResponse {
  const sealed = encryptSession(session)
  res.cookies.set(
    PANEL_COOKIE_NAME,
    sealed,
    buildSessionCookieOptions(session.rememberMe, isSecureCookie(req))
  )
  return res
}

export function clearSessionCookie(
  res: NextResponse,
  req?: Request
): NextResponse {
  res.cookies.set(
    PANEL_COOKIE_NAME,
    "",
    buildClearCookieOptions(isSecureCookie(req))
  )
  return res
}
