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

export async function POST(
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
    { mutate: true, revalidateReason: `${uid}:publish` },
    async (session) => {
      const body = (await req.json().catch(() => ({}))) as {
        data?: Record<string, unknown>
      }
      const data = body.data ?? {}
      const guard = await assertPageMutationAllowed(session, uid, {
        documentId,
        incomingData: data,
      })
      const res = await withPreservedRotation(guard, (activeSession) =>
        strapiAdmin.publishDocument(activeSession, uid, documentId, data)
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
    { mutate: true, revalidateReason: `${uid}:unpublish` },
    async (session) => {
      const guard = await assertPageMutationAllowed(session, uid, {
        documentId,
      })
      const res = await withPreservedRotation(guard, (activeSession) =>
        strapiAdmin.unpublishDocument(activeSession, uid, documentId)
      )
      return {
        payload: res.data,
        session: res.session,
        rotated: guard.rotated || res.rotated,
      }
    }
  )
}
