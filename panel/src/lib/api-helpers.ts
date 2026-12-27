import { NextResponse } from "next/server"
import * as authServer from "./auth-server"
import { verifySameOrigin } from "./csrf"
import * as revalidate from "./revalidate"
import type { PanelSession } from "./session"
import { StrapiAdminError } from "./strapi-admin"
import { describeValidationError } from "./strapi-errors"

const UID_REGEX = /^api::[a-z0-9-]+\.[a-z0-9-]+$/
const DOCUMENT_ID_REGEX = /^[a-zA-Z0-9_-]+$/

export function isValidApiUid(uid: string): boolean {
  return UID_REGEX.test(uid)
}

export function isValidDocumentId(id: string): boolean {
  return DOCUMENT_ID_REGEX.test(id)
}

export function mapStrapiErrorToPolish(err: StrapiAdminError): {
  status: number
  message: string
  details?: unknown
} {
  if (err.status === 401) {
    return {
      status: 401,
      message: "Sesja wygasła. Zaloguj się ponownie.",
    }
  }
  if (err.status === 403) {
    return {
      status: 403,
      message: "Brak uprawnień do wykonania tej operacji.",
    }
  }
  if (err.status === 404) {
    return {
      status: 404,
      message: "Nie znaleziono wskazanego elementu.",
    }
  }
  if (err.status === 400) {
    return {
      status: 400,
      message: `Nie zapisano. ${describeValidationError(err.message, err.details)}`,
      details: err.details,
    }
  }
  if (err.status === 503 || err.status === 504) {
    return {
      status: 503,
      message:
        "Serwer treści (Strapi) nie odpowiada. Zmiana mogła się nie zapisać, spróbuj ponownie za chwilę.",
    }
  }
  return {
    status: err.status >= 400 && err.status < 600 ? err.status : 502,
    message: `Błąd serwera Strapi: ${err.message}`,
    details: err.details,
  }
}

export async function handlePanelRequest(
  req: Request,
  opts: { mutate?: boolean; revalidateReason?: string },
  fn: (
    session: PanelSession
  ) => Promise<{
    payload: unknown
    session: PanelSession
    rotated: boolean
    status?: number
  }>
): Promise<NextResponse> {
  if (opts.mutate && !verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Niedozwolone źródło żądania." },
      { status: 403 }
    )
  }

  const session = await authServer.readSessionFromCookies()
  if (!session) {
    return NextResponse.json(
      { error: "Wymagane logowanie." },
      { status: 401 }
    )
  }

  try {
    const result = await fn(session)
    if (opts.mutate && opts.revalidateReason) {
      void revalidate.triggerFrontendRevalidate(opts.revalidateReason)
    }
    const res = NextResponse.json(result.payload, {
      status: result.status ?? 200,
    })
    if (result.rotated) {
      authServer.attachSessionCookie(res, result.session, req)
    }
    return res
  } catch (err) {
    if (err instanceof StrapiAdminError) {
      const mapped = mapStrapiErrorToPolish(err)
      const res = NextResponse.json(
        { error: mapped.message, details: mapped.details },
        { status: mapped.status }
      )
      if (mapped.status === 401) {
        authServer.clearSessionCookie(res, req)
      } else if (err.rotatedSession) {
        authServer.attachSessionCookie(res, err.rotatedSession, req)
      }
      return res
    }
    console.error("Panel API error:", err)
    return NextResponse.json(
      { error: "Wystąpił nieoczekiwany błąd podczas komunikacji ze Strapi." },
      { status: 500 }
    )
  }
}
