import { NextResponse } from "next/server"
import { handlePanelRequest, isValidApiUid } from "@/lib/api-helpers"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator typu." },
      { status: 400 }
    )
  }

  return handlePanelRequest(req, {}, async (session) => {
    const res = await strapiAdmin.getSingleType(session, uid)
    return {
      payload: res.data,
      session: res.session,
      rotated: res.rotated,
    }
  })
}

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator typu." },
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
      const res = body.publish
        ? await strapiAdmin.publishSingleType(session, uid, data)
        : await strapiAdmin.updateSingleType(session, uid, data)
      return {
        payload: res.data,
        session: res.session,
        rotated: res.rotated,
      }
    }
  )
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator typu." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: `${uid}:publish` },
    async (session) => {
      const body = (await req.json().catch(() => ({}))) as {
        data?: Record<string, unknown>
      }
      const res = await strapiAdmin.publishSingleType(
        session,
        uid,
        body.data ?? {}
      )
      return {
        payload: res.data,
        session: res.session,
        rotated: res.rotated,
      }
    }
  )
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ uid: string }> }
) {
  const { uid } = await ctx.params
  if (!isValidApiUid(uid)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator typu." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: `${uid}:unpublish` },
    async (session) => {
      const res = await strapiAdmin.unpublishSingleType(session, uid)
      return {
        payload: res.data,
        session: res.session,
        rotated: res.rotated,
      }
    }
  )
}
