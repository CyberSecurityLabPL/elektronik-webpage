import { NextResponse } from "next/server"
import { handlePanelRequest, isValidApiUid } from "@/lib/api-helpers"
import {
  assertPageMutationAllowed,
  withPreservedRotation,
} from "@/lib/protected-pages"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator kolekcji." },
      { status: 400 }
    )
  }

  const url = new URL(req.url)
  const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1)
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("pageSize") || "25") || 25)
  )
  const sort = url.searchParams.get("sort") || undefined
  const q = url.searchParams.get("q") || undefined
  const rawStatus = url.searchParams.get("status")
  const status =
    rawStatus === "draft" || rawStatus === "published" ? rawStatus : undefined

  const filters: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    if (key.startsWith("filters[")) {
      filters[key] = value
    }
  })

  return handlePanelRequest(req, {}, async (session) => {
    const res = await strapiAdmin.listCollection(session, uid, {
      page,
      pageSize,
      sort,
      q,
      status,
      filters: Object.keys(filters).length ? filters : undefined,
    })
    return {
      payload: res.data,
      session: res.session,
      rotated: res.rotated,
    }
  })
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator kolekcji." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: uid },
    async (session) => {
      const body = (await req.json().catch(() => ({}))) as {
        data?: Record<string, unknown>
        publish?: boolean
      }
      const data = body.data ?? {}
      const guard = await assertPageMutationAllowed(session, uid, {
        incomingData: data,
      })
      const res = await withPreservedRotation(guard, (activeSession) =>
        body.publish
          ? strapiAdmin.publishDocument(activeSession, uid, null, data)
          : strapiAdmin.createDocument(activeSession, uid, data)
      )
      return {
        payload: res.data,
        session: res.session,
        rotated: guard.rotated || res.rotated,
        status: 201,
      }
    }
  )
}
