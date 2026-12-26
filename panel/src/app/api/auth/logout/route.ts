import { NextResponse } from "next/server"
import { clearSessionCookie, readSessionFromCookies } from "@/lib/auth-server"
import { verifySameOrigin } from "@/lib/csrf"
import { removeSession } from "@/lib/session-registry"
import { logoutAdmin } from "@/lib/strapi-admin"

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Niedozwolone źródło żądania." },
      { status: 403 }
    )
  }

  const session = await readSessionFromCookies()
  if (session) {
    await Promise.all([logoutAdmin(session), removeSession(session.deviceId)])
  }

  const res = NextResponse.json({ ok: true })
  return clearSessionCookie(res, req)
}
