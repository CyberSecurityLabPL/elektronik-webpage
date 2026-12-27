import { PostEditorForm } from "@/components/editors/PostEditorForm"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"

export default async function NewArticlePage() {
  const [{ session, perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::article.article")
  if (!modelPerms.create) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do tworzenia aktualności.
      </AlertBanner>
    )
  }
  const authorName = [session.user.firstname, session.user.lastname]
    .filter(Boolean)
    .join(" ")
    .trim()
  return (
    <PostEditorForm
      kind="article"
      perms={modelPerms}
      authorName={authorName}
      isSuperAdmin={perms.isSuperAdmin}
      currentUserId={session.user.id}
      autoSignatureEnabled={settings.autoSignatureArticles}
      autoSaveEnabled={settings.autoSaveEnabled}
      autoSaveIntervalMs={settings.autoSaveIntervalMs}
    />
  )
}
