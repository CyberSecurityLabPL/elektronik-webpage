import { PagesEditor } from "@/components/editors/PagesEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { getPublicSiteUrl } from "@/lib/config"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"

export default async function PodstronyPage() {
  const [{ perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::page.page")
  if (!modelPerms.read && !modelPerms.create) {
    return (
      <AlertBanner variant="error">Brak uprawnień do Podstron.</AlertBanner>
    )
  }
  return (
    <PagesEditor
      perms={modelPerms}
      publicSiteUrl={getPublicSiteUrl()}
      isSuperAdmin={perms.isSuperAdmin}
      protectedSlugs={settings.protectedPageSlugs}
      autoSaveEnabled={settings.autoSaveEnabled}
      autoSaveIntervalMs={settings.autoSaveIntervalMs}
    />
  )
}
