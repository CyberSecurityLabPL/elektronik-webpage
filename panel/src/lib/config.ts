export function getStrapiInternalUrl(): string {
  return (
    process.env.STRAPI_INTERNAL_URL?.replace(/\/+$/, "") ||
    (process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:5000"
      : "http://strapi:5000")
  )
}

export function getFrontendInternalUrl(): string {
  return (
    process.env.FRONTEND_INTERNAL_URL?.replace(/\/+$/, "") ||
    (process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:3001"
      : "http://frontend:3001")
  )
}

export function getBasePath(): string {
  if (process.env.PANEL_BASE_PATH !== undefined) {
    return process.env.PANEL_BASE_PATH.replace(/\/+$/, "")
  }
  return "/panel"
}

export function getPanelPublicUrl(): string {
  return (
    process.env.PANEL_PUBLIC_URL?.replace(/\/+$/, "") ||
    "http://localhost:3002"
  )
}

export function getPublicSiteUrl(): string {
  const explicit = process.env.PUBLIC_SITE_URL?.trim()
  if (explicit) return explicit.replace(/\/+$/, "")
  const panelPub = getPanelPublicUrl()
  if (/^http:\/\/(localhost|127\.0\.0\.1):3002$/.test(panelPub)) {
    return "http://localhost:3001"
  }
  return panelPub
}

export function getStrapiAdminUrl(): string {
  return (
    process.env.STRAPI_ADMIN_URL?.replace(/\/+$/, "") ||
    "https://api.elektronik.zgora.pl/admin"
  )
}

export function getWebhookSecret(): string {
  return process.env.STRAPI_WEBHOOK_SECRET?.trim() || ""
}

export function getSessionSecret(): Buffer {
  const raw = process.env.PANEL_SESSION_SECRET ?? ""
  const buf = Buffer.from(raw, "utf8")
  if (buf.length < 32) {
    throw new Error(
      "PANEL_SESSION_SECRET musi być ustawiony i mieć co najmniej 32 bajty."
    )
  }
  return buf
}

export function isSecureCookie(req?: Request): boolean {
  const pub = process.env.PANEL_PUBLIC_URL?.trim()
  if (pub) {
    return pub.startsWith("https://")
  }
  if (req) {
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
    if (proto) return proto === "https"
    try {
      return new URL(req.url).protocol === "https:"
    } catch {
      return false
    }
  }
  return process.env.NODE_ENV === "production"
}
