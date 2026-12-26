import { NextResponse, type NextRequest } from "next/server"
import { getBasePath, getPanelPublicUrl, isSecureCookie } from "@/lib/config"
import {
  buildClearCookieOptions,
  buildSessionCookieOptions,
  decryptSession,
  encryptSession,
  PANEL_COOKIE_NAME,
} from "@/lib/session"
import { isSessionRevoked, touchSession } from "@/lib/session-registry"
import { isSessionRejected, refreshSession } from "@/lib/strapi-admin"

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/health", "/robots.txt"]
const PROACTIVE_REFRESH_MARGIN_MS = 120_000
const NOINDEX_HEADER = "noindex, nofollow, noarchive, nosnippet, noimageindex"

function withNoIndex(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", NOINDEX_HEADER)
  return res
}

function isPublicPath(pathname: string): boolean {
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/cms/uploads/") ||
    pathname === "/favicon.ico" ||
    pathname === "/logo.svg"
  ) {
    return true
  }
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  )
}

function buildLoginRedirectUrl(req: NextRequest, reason?: string): URL {
  const suffix = reason ? `?reason=${encodeURIComponent(reason)}` : ""
  const pub = process.env.PANEL_PUBLIC_URL?.trim()
  if (pub) {
    return new URL(`${getBasePath()}/login${suffix}`, getPanelPublicUrl())
  }
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host")?.trim()
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http"
  if (host) {
    return new URL(`${getBasePath()}/login${suffix}`, `${proto}://${host}`)
  }
  return new URL(`${getBasePath()}/login${suffix}`, req.url)
}

function replaceCookieInHeader(
  cookieHeader: string | null,
  name: string,
  value: string
): string {
  const parts = (cookieHeader ?? "")
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c && !c.startsWith(`${name}=`))
  parts.push(`${name}=${value}`)
  return parts.join("; ")
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (isPublicPath(pathname) || pathname.startsWith("/api/")) {
    return withNoIndex(NextResponse.next())
  }

  const rawCookie = req.cookies.get(PANEL_COOKIE_NAME)?.value
  const session = rawCookie ? decryptSession(rawCookie) : null

  if (!session) {
    return withNoIndex(NextResponse.redirect(buildLoginRedirectUrl(req)))
  }

  if (await isSessionRevoked(session)) {
    const res = withNoIndex(
      NextResponse.redirect(buildLoginRedirectUrl(req, "revoked"))
    )
    res.cookies.set(
      PANEL_COOKIE_NAME,
      "",
      buildClearCookieOptions(isSecureCookie(req))
    )
    return res
  }

  void touchSession(session, req)

  if (session.accessExpiresAt - Date.now() < PROACTIVE_REFRESH_MARGIN_MS) {
    try {
      const refreshed = await refreshSession(session)
      const sealed = encryptSession(refreshed)
      const requestHeaders = new Headers(req.headers)
      requestHeaders.set(
        "cookie",
        replaceCookieInHeader(
          req.headers.get("cookie"),
          PANEL_COOKIE_NAME,
          sealed
        )
      )
      const res = withNoIndex(
        NextResponse.next({
          request: { headers: requestHeaders },
        })
      )
      res.cookies.set(
        PANEL_COOKIE_NAME,
        sealed,
        buildSessionCookieOptions(refreshed.rememberMe, isSecureCookie(req))
      )
      return res
    } catch (err) {
      // Awaria Strapi to nie koniec sesji: zostawiamy ciasteczko, a strona pokaże błąd.
      if (!isSessionRejected(err)) return withNoIndex(NextResponse.next())
      const res = withNoIndex(NextResponse.redirect(buildLoginRedirectUrl(req)))
      res.cookies.set(
        PANEL_COOKIE_NAME,
        "",
        buildClearCookieOptions(isSecureCookie(req))
      )
      return res
    }
  }

  return withNoIndex(NextResponse.next())
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg).*)"],
}
