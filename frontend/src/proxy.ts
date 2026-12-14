import { safeEqual } from "@/lib/safe-equal"
import { NextResponse, type NextRequest } from "next/server"

/**
 * HTTP Basic Auth for routes that are not public yet (see `config.matcher`).
 * Credentials come from `HTTP_BASIC_AUTH` in the `user:password` format.
 */
const credentials = process.env.HTTP_BASIC_AUTH ?? ""

export function proxy(req: NextRequest) {
  if (isAuthenticated(req.headers.get("authorization"))) {
    return NextResponse.next()
  }

  // The browser shows its login prompt for any response with this header, even
  // for a background prefetch of a link to /plan. Ask only when the visitor
  // really opens the page; the Next.js router turns the bare 401 it gets on
  // a client-side navigation into a full page load, which ends up here too.
  const destination = req.headers.get("sec-fetch-dest")
  const isPageLoad = !destination || destination === "document"

  return new NextResponse("Authentication required", {
    status: 401,
    headers: isPageLoad
      ? { "WWW-Authenticate": 'Basic realm="Elektronik", charset="UTF-8"' }
      : undefined,
  })
}

function isAuthenticated(header: string | null) {
  // Fail closed: without configured credentials nobody gets in.
  if (!credentials.includes(":")) {
    console.error("HTTP_BASIC_AUTH is not set (expected user:password)")
    return false
  }

  const [scheme, encoded] = header?.split(" ") ?? []
  if (scheme?.toLowerCase() !== "basic" || !encoded) return false

  const provided = Buffer.from(encoded, "base64").toString("utf8")
  return safeEqual(provided, credentials)
}

export const config = {
  matcher: ["/plan", "/plan2"],
}
