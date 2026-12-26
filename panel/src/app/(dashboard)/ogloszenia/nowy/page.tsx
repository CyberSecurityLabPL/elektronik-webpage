import { PostEditorForm } from "@/components/editors/PostEditorForm"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"

export default async function NewAnnouncementPage() {
  const [{ perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::announcement.announcement")
  if (!modelPerms.create) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do tworzenia ogłoszeń.
      </AlertBanner>
    )
  }
  return (
    <PostEditorForm
      kind="announcement"
      perms={modelPerms}
      autoSaveEnabled={settings.autoSaveEnabled}
      autoSaveIntervalMs={settings.autoSaveIntervalMs}
    />
  )
}
