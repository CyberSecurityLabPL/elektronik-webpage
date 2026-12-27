import { panelFetch } from "./panel-client"
import type { CrudPerms } from "./permissions"

/**
 * Cofa to, co autozapis zdążył zapisać w Strapi:
 * - wpis utworzony wyłącznie przez autozapis jest usuwany,
 * - szkic opublikowanego wpisu wraca do wersji ze strony,
 * - pozostałe szkice dostają treść sprzed zmian.
 */
export async function revertAutoSavedDraft(opts: {
  uid: string
  documentId: string
  createdByAutoSave: boolean
  /** Stan sprzed zmian był identyczny z wersją opublikowaną. */
  baselineIsLive: boolean
  baselineData: Record<string, unknown>
  perms: CrudPerms
}): Promise<{ deleted: boolean }> {
  const url = `/cm/${opts.uid}/${opts.documentId}`
  if (opts.createdByAutoSave) {
    if (!opts.perms.delete) {
      throw new Error(
        "Szkic zapisał się już automatycznie, a Twoje konto nie może usuwać wpisów. Szkic zostanie na liście, ale nie pojawi się na stronie."
      )
    }
    await panelFetch(url, { method: "DELETE" })
    return { deleted: true }
  }
  if (opts.baselineIsLive) {
    await panelFetch(`${url}/discard`, { method: "POST" })
  } else {
    await panelFetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: opts.baselineData, publish: false }),
    })
  }
  return { deleted: false }
}
