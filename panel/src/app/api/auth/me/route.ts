import { NextResponse } from "next/server"
import {
  attachSessionCookie,
  clearSessionCookie,
  readSessionFromCookies,
} from "@/lib/auth-server"
import { getMe, getMyPermissions, StrapiAdminError } from "@/lib/strapi-admin"

export async function GET(req: Request) {
  const session = await readSessionFromCookies()
  if (!session) {
    return NextResponse.json({ error: "Brak aktywnej sesji." }, { status: 401 })
  }

  try {
    const [meRes, perms] = await Promise.all([
      getMe(session),
      getMyPermissions(session),
    ])
    const baseSession = perms.rotated ? perms.session : meRes.session
    const freshSession = { ...baseSession, user: meRes.data }
    const userChanged =
      JSON.stringify(session.user) !== JSON.stringify(meRes.data)
    const res = NextResponse.json({
      user: freshSession.user,
      permissions: perms.data,
    })
    if (perms.rotated || meRes.rotated || userChanged) {
      attachSessionCookie(res, freshSession, req)
    }
    return res
  } catch (err) {
    if (err instanceof StrapiAdminError && err.status === 401) {
      const res = NextResponse.json(
        { error: "Sesja wygasła. Zaloguj się ponownie." },
        { status: 401 }
      )
      return clearSessionCookie(res, req)
    }
    return NextResponse.json(
      { error: "Nie udało się pobrać danych użytkownika." },
      { status: 502 }
    )
  }
}
