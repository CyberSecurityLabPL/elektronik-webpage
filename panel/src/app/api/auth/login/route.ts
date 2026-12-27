import { NextResponse } from "next/server"
import { z } from "zod"
import { attachSessionCookie } from "@/lib/auth-server"
import { verifySameOrigin } from "@/lib/csrf"
import { registerSession } from "@/lib/session-registry"
import { loginAdmin, StrapiAdminError } from "@/lib/strapi-admin"

const LoginSchema = z.object({
  email: z.string().email("Podaj poprawny adres e-mail."),
  password: z.string().min(1, "Podaj hasło."),
  rememberMe: z.boolean().optional().default(false),
})

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Niedozwolone źródło żądania." },
      { status: 403 }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = LoginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Wypełnij poprawnie pola logowania.",
      },
      { status: 400 }
    )
  }

  try {
    const session = await loginAdmin(
      parsed.data.email.trim(),
      parsed.data.password,
      parsed.data.rememberMe
    )
    await registerSession(session, req)
    const res = NextResponse.json({ user: session.user })
    return attachSessionCookie(res, session, req)
  } catch (err) {
    if (err instanceof StrapiAdminError) {
      if (err.status === 429) {
        return NextResponse.json(
          { error: "Zbyt wiele prób logowania. Spróbuj ponownie za chwilę." },
          { status: 429 }
        )
      }
      if (err.status === 400 || err.status === 401) {
        return NextResponse.json(
          { error: "Nieprawidłowy adres e-mail lub hasło." },
          { status: 401 }
        )
      }
    }
    console.error("Panel login error:", err)
    return NextResponse.json(
      { error: "Nie udało się połączyć z serwerem Strapi." },
      { status: 502 }
    )
  }
}
