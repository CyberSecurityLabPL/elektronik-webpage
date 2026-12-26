import { NextResponse } from "next/server"
import {
  handlePanelRequest,
  isValidApiUid,
  isValidDocumentId,
} from "@/lib/api-helpers"
import {
  assertPageMutationAllowed,
  withPreservedRotation,
} from "@/lib/protected-pages"
import * as strapiAdmin from "@/lib/strapi-admin"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ uid: string; documentId: string }> }
) {
  const { uid, documentId } = await ctx.params
  if (!isValidApiUid(uid) || !isValidDocumentId(documentId)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator kolekcji lub dokumentu." },
      { status: 400 }
    )
  }
  const url = new URL(req.url)
  const rawStatus = url.searchParams.get("status")
  const status =
    rawStatus === "draft" || rawStatus === "published" ? rawStatus : undefined

  return handlePanelRequest(req, {}, async (session) => {
    const res = await strapiAdmin.getDocument(session, uid, documentId, status)
    return {
      payload: res.data,
      session: res.session,
      rotated: res.rotated,
    }
  })
}

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ uid: string; documentId: string }> }
) {
  const { uid, documentId } = await ctx.params
  if (!isValidApiUid(uid) || !isValidDocumentId(documentId)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator kolekcji lub dokumentu." },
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
        documentId,
        incomingData: data,
      })
      const res = await withPreservedRotation(guard, (activeSession) =>
        body.publish
          ? strapiAdmin.publishDocument(activeSession, uid, documentId, data)
          : strapiAdmin.updateDocument(activeSession, uid, documentId, data)
      )
      return {
        payload: res.data,
        session: res.session,
        rotated: guard.rotated || res.rotated,
      }
    }
  )
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ uid: string; documentId: string }> }
) {
  const { uid, documentId } = await ctx.params
  if (!isValidApiUid(uid) || !isValidDocumentId(documentId)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator kolekcji lub dokumentu." },
      { status: 400 }
    )
  }

  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: uid },
    async (session) => {
      const guard = await assertPageMutationAllowed(session, uid, {
        documentId,
      })
      const res = await withPreservedRotation(guard, (activeSession) =>
        strapiAdmin.deleteDocument(activeSession, uid, documentId)
      )
      return {
        payload: { ok: true },
        session: res.session,
        rotated: guard.rotated || res.rotated,
      }
    }
  )
}
