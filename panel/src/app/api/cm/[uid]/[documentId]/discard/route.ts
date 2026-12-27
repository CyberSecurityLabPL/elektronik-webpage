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

/** Odrzuca zmiany w szkicu i wraca do wersji opublikowanej na stronie. */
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

  return handlePanelRequest(req, { mutate: true }, async (session) => {
    const guard = await assertPageMutationAllowed(session, uid, { documentId })
    const res = await withPreservedRotation(guard, (activeSession) =>
      strapiAdmin.discardDraft(activeSession, uid, documentId)
    )
    return {
      payload: res.data,
      session: res.session,
      rotated: guard.rotated || res.rotated,
    }
  })
}
