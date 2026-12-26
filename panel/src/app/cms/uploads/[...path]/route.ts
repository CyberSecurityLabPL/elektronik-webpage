import { NextResponse } from "next/server"
import { getStrapiInternalUrl } from "@/lib/config"

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/

function buildSafePath(segments: string[]): string | null {
  if (segments.length === 0) return null
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || !SAFE_SEGMENT.test(seg)) {
      return null
    }
  }
  return segments.map(encodeURIComponent).join("/")
}

async function proxyUpload(
  segments: string[],
  method: "GET" | "HEAD",
  signal: AbortSignal
): Promise<Response> {
  const safePath = buildSafePath(segments)
  if (!safePath) {
    return NextResponse.json(
      { error: "Nieprawidłowa ścieżka pliku." },
      { status: 400 }
    )
  }

  let upstream: Response
  try {
    upstream = await fetch(`${getStrapiInternalUrl()}/uploads/${safePath}`, {
      method,
      cache: "no-store",
      signal,
    })
  } catch {
    return NextResponse.json(
      { error: "Nie udało się pobrać pliku ze Strapi." },
      { status: 502 }
    )
  }

  if (!upstream.ok) {
    return new Response(null, { status: upstream.status })
  }

  const headers = new Headers()
  const contentType = upstream.headers.get("content-type")
  headers.set("Content-Type", contentType || "application/octet-stream")
  const contentLength = upstream.headers.get("content-length")
  if (contentLength) headers.set("Content-Length", contentLength)
  const etag = upstream.headers.get("etag")
  if (etag) headers.set("ETag", etag)
  headers.set(
    "Cache-Control",
    upstream.headers.get("cache-control") || "public, max-age=3600"
  )
  // Always override Strapi's CSP so uploaded SVG/HTML cannot execute scripts on panel origin.
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox")
  headers.set(
    "X-Robots-Tag",
    "noindex, nofollow, noarchive, nosnippet, noimageindex"
  )

  return new Response(method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers,
  })
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params
  return proxyUpload(path, "GET", req.signal)
}

export async function HEAD(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params
  return proxyUpload(path, "HEAD", req.signal)
}
