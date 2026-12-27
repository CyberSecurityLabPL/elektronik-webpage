import { SubstitutionsEditor } from "@/components/editors/SubstitutionsEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"

export default async function SubstitutionsPage() {
  const [{ session, perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::substitution.substitution")
  if (!modelPerms.read && !modelPerms.create) {
    return (
      <AlertBanner variant="error">Brak uprawnień do Zastępstw.</AlertBanner>
    )
  }
  const authorName = [session.user.firstname, session.user.lastname]
    .filter(Boolean)
    .join(" ")
    .trim()
  return (
    <SubstitutionsEditor
      perms={modelPerms}
      authorName={authorName}
      isSuperAdmin={perms.isSuperAdmin}
      currentUserId={session.user.id}
      autoSignatureEnabled={settings.autoSignatureSubstitutions}
    />
  )
}
