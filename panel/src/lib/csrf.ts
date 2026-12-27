export function verifySameOrigin(req: Request): boolean {
  const expectedOrigins = new Set<string>()

  const pub = process.env.PANEL_PUBLIC_URL?.trim()
  if (pub) {
    try {
      expectedOrigins.add(new URL(pub).origin)
    } catch {
      // Ignore malformed env value
    }
  }

  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
  const host = forwardedHost || req.headers.get("host")?.trim()
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (() => {
      try {
        return new URL(req.url).protocol.replace(":", "")
      } catch {
        return "http"
      }
    })()

  if (host && expectedOrigins.size === 0) {
    expectedOrigins.add(`${proto}://${host}`)
  }

  if (expectedOrigins.size === 0) return false

  const originHeader = req.headers.get("origin")?.trim()
  if (originHeader) {
    return expectedOrigins.has(originHeader)
  }

  const refererHeader = req.headers.get("referer")?.trim()
  if (refererHeader) {
    try {
      return expectedOrigins.has(new URL(refererHeader).origin)
    } catch {
      return false
    }
  }

  return false
}
