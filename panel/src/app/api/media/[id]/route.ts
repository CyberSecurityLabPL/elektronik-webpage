import { NextResponse } from "next/server"
import { handlePanelRequest } from "@/lib/api-helpers"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params
  if (!/^\d+$/.test(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator pliku." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: "media:update" },
    async (session) => {
      const body = (await req.json().catch(() => ({}))) as {
        name?: string
        alternativeText?: string
        caption?: string
      }
      const res = await strapiAdmin.updateMediaFile(session, Number(id), {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.alternativeText !== undefined
          ? { alternativeText: body.alternativeText }
          : {}),
        ...(body.caption !== undefined ? { caption: body.caption } : {}),
      })
      return {
        payload: { file: res.data },
        session: res.session,
        rotated: res.rotated,
      }
    }
  )
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params
  if (!/^\d+$/.test(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator pliku." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: "media:delete" },
    async (session) => {
      const res = await strapiAdmin.deleteMediaFile(session, Number(id))
      return {
        payload: { ok: true },
        session: res.session,
        rotated: res.rotated,
      }
    }
  )
}
