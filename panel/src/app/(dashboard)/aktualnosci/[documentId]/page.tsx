import {
  PostEditorForm,
  type PostInitialData,
} from "@/components/editors/PostEditorForm"
import { AlertBanner } from "@/components/ui/primitives"
import { mapStrapiErrorToPolish } from "@/lib/api-helpers"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"
import { getDocument, StrapiAdminError } from "@/lib/strapi-admin"

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ documentId: string }>
}) {
  const { documentId } = await params
  const [{ session, perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::article.article")
  if (!modelPerms.read) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do odczytu aktualności.
      </AlertBanner>
    )
  }

  try {
    const res = await getDocument<PostInitialData>(
      session,
      "api::article.article",
      documentId
    )
    const authorName = [session.user.firstname, session.user.lastname]
      .filter(Boolean)
      .join(" ")
      .trim()
    return (
      <PostEditorForm
        kind="article"
        perms={modelPerms}
        initial={res.data?.data}
        authorName={authorName}
        isSuperAdmin={perms.isSuperAdmin}
        currentUserId={session.user.id}
        autoSignatureEnabled={settings.autoSignatureArticles}
        autoSaveEnabled={settings.autoSaveEnabled}
        autoSaveIntervalMs={settings.autoSaveIntervalMs}
      />
    )
  } catch (err) {
    const msg =
      err instanceof StrapiAdminError
        ? mapStrapiErrorToPolish(err).message
        : "Nie udało się pobrać aktualności."
    return <AlertBanner variant="error">{msg}</AlertBanner>
  }
}
