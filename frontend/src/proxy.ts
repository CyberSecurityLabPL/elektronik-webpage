import { createHash, timingSafeEqual } from "node:crypto"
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

  return new NextResponse("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Elektronik", charset="UTF-8"',
    },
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

/** Constant-time comparison (hashing first makes the lengths equal). */
function safeEqual(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(hash(a), hash(b))
}

export const config = {
  matcher: ["/plan"],
}
