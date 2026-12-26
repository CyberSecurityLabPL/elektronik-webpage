import { HotAlertEditor } from "@/components/editors/HotAlertEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"
import { getSingleType } from "@/lib/strapi-admin"

export default async function HotAlertPage() {
  const [{ session, perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::hot-alert.hot-alert")
  if (!modelPerms.read) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do Komunikatu globalnego.
      </AlertBanner>
    )
  }

  const [draftRes, pubRes] = await Promise.all([
    getSingleType<{ alert?: string }>(session, "api::hot-alert.hot-alert"),
    getSingleType<{ alert?: string; publishedAt?: string | null }>(
      session,
      "api::hot-alert.hot-alert",
      "published"
    ).catch(() => null),
  ])

  const alertText = draftRes.data?.data?.alert ?? pubRes?.data?.data?.alert ?? ""
  const isPublished = Boolean(pubRes?.data?.data?.publishedAt)

  return (
    <HotAlertEditor
      initialAlert={alertText}
      initialPublished={isPublished}
      perms={modelPerms}
      templates={settings.alertTemplates}
    />
  )
}
