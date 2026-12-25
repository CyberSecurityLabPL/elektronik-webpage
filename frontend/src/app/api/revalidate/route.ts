import { safeEqual } from "@/lib/safe-equal"
import { revalidateTag } from "next/cache"
import type { NextRequest } from "next/server"

/**
 * Strapi webhook (Settings → Webhooks) that drops the cached CMS responses,
 * so edits show up immediately instead of after `REVALIDATE` seconds.
 *
 * URL:    https://<frontend>/api/revalidate
 * Header: Authorization: Bearer <STRAPI_WEBHOOK_SECRET>
 * Events: Entry create/update/delete/publish/unpublish, Media create/update/delete
 *
 * Everything is revalidated at once – pages populate each other's relations
 * (articles on the landing page, courses on the courses page, …) and the
 * whole site is only a few dozen requests to rebuild.
 */
const secret = process.env.STRAPI_WEBHOOK_SECRET ?? ""

export async function POST(req: NextRequest) {
  if (!secret) {
    console.error("STRAPI_WEBHOOK_SECRET is not set, webhook disabled")
    return Response.json({ error: "Webhook disabled" }, { status: 503 })
  }

  const header = req.headers.get("authorization") ?? ""
  const token = header.replace(/^Bearer\s+/i, "")
  if (!safeEqual(token, secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  revalidateTag("strapi", { expire: 0 })

  console.info(
    `Strapi webhook: ${body?.event ?? "unknown event"}${body?.model ? ` (${body.model})` : ""} – CMS cache cleared`
  )

  return Response.json({ revalidated: true })
}
