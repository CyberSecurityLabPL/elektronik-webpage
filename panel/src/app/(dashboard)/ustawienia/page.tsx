import { SuperAdminSettingsEditor } from "@/components/editors/SuperAdminSettingsEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { getStrapiAdminUrl } from "@/lib/config"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"

export default async function SuperAdminSettingsPage() {
  const { perms } = await requireDashboardContext()
  if (!perms.isSuperAdmin) {
    return (
      <AlertBanner variant="error">
        Ta sekcja jest dostępna wyłącznie dla Super Admina.
      </AlertBanner>
    )
  }

  const settings = await readPanelSettings()
  return (
    <SuperAdminSettingsEditor
      initialSettings={settings}
      strapiAdminUrl={getStrapiAdminUrl()}
    />
  )
}
