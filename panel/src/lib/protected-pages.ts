import {
  isProtectedPageSlug,
  isSuperAdminUser,
  normalizeSlugKey,
  readPanelSettings,
} from "./panel-settings"
import type { PanelSession } from "./session"
import * as strapiAdmin from "./strapi-admin"

export interface PageGuardResult {
  session: PanelSession
  rotated: boolean
}

export async function assertPageMutationAllowed(
  session: PanelSession,
  uid: string,
  opts: {
    documentId?: string
    incomingData?: Record<string, unknown>
  }
): Promise<PageGuardResult> {
  if (uid !== "api::page.page") {
    return { session, rotated: false }
  }

  const settings = await readPanelSettings()
  if (settings.protectedPageSlugs.length === 0) {
    return { session, rotated: false }
  }

  const me = await strapiAdmin.getMe(session)
  let curSession = me.session
  let rotated = me.rotated

  if (isSuperAdminUser(me.data)) {
    return { session: curSession, rotated }
  }

  const incomingSlug =
    typeof opts.incomingData?.slug === "string" ? opts.incomingData.slug : null
  if (
    incomingSlug &&
    isProtectedPageSlug(incomingSlug, settings.protectedPageSlugs)
  ) {
    throw new strapiAdmin.StrapiAdminError(
      `Podstrona /${normalizeSlugKey(incomingSlug)} jest chroniona i może ją zmieniać wyłącznie Super Admin.`,
      403,
      undefined,
      rotated ? curSession : undefined
    )
  }

  if (opts.documentId) {
    // Check BOTH draft and published versions so editing a draft slug cannot bypass protection on the live /autorzy page
    const draft = await strapiAdmin
      .getDocument<{ slug?: string }>(curSession, uid, opts.documentId, "draft")
      .catch((err) => {
        if (err instanceof strapiAdmin.StrapiAdminError && err.status === 404) {
          if (err.rotatedSession) {
            curSession = err.rotatedSession
            rotated = true
          }
          return null
        }
        if (
          rotated &&
          err instanceof strapiAdmin.StrapiAdminError &&
          !err.rotatedSession
        ) {
          throw new strapiAdmin.StrapiAdminError(
            err.message,
            err.status,
            err.details,
            curSession
          )
        }
        throw err
      })

    if (draft) {
      curSession = draft.session
      rotated = rotated || draft.rotated
      const draftSlug = draft.data?.data?.slug
      if (
        draftSlug &&
        isProtectedPageSlug(draftSlug, settings.protectedPageSlugs)
      ) {
        throw new strapiAdmin.StrapiAdminError(
          `Podstrona /${normalizeSlugKey(draftSlug)} jest chroniona i może ją zmieniać wyłącznie Super Admin.`,
          403,
          undefined,
          rotated ? curSession : undefined
        )
      }
    }

    const published = await strapiAdmin
      .getDocument<{ slug?: string }>(
        curSession,
        uid,
        opts.documentId,
        "published"
      )
      .catch((err) => {
        if (err instanceof strapiAdmin.StrapiAdminError && err.status === 404) {
          if (err.rotatedSession) {
            curSession = err.rotatedSession
            rotated = true
          }
          return null
        }
        if (
          rotated &&
          err instanceof strapiAdmin.StrapiAdminError &&
          !err.rotatedSession
        ) {
          throw new strapiAdmin.StrapiAdminError(
            err.message,
            err.status,
            err.details,
            curSession
          )
        }
        throw err
      })

    if (published) {
      curSession = published.session
      rotated = rotated || published.rotated
      const publishedSlug = published.data?.data?.slug
      if (
        publishedSlug &&
        isProtectedPageSlug(publishedSlug, settings.protectedPageSlugs)
      ) {
        throw new strapiAdmin.StrapiAdminError(
          `Podstrona /${normalizeSlugKey(publishedSlug)} jest chroniona i może ją zmieniać wyłącznie Super Admin.`,
          403,
          undefined,
          rotated ? curSession : undefined
        )
      }
    }
  }

  return { session: curSession, rotated }
}

/**
 * Ensures a rotated Strapi session cookie from an earlier guard call is never dropped
 * if the subsequent Strapi request fails with a 4xx/5xx error.
 */
export async function withPreservedRotation<T>(
  guard: PageGuardResult,
  fn: (session: PanelSession) => Promise<T>
): Promise<T> {
  try {
    return await fn(guard.session)
  } catch (err) {
    if (
      guard.rotated &&
      err instanceof strapiAdmin.StrapiAdminError &&
      !err.rotatedSession
    ) {
      throw new strapiAdmin.StrapiAdminError(
        err.message,
        err.status,
        err.details,
        guard.session
      )
    }
    throw err
  }
}
