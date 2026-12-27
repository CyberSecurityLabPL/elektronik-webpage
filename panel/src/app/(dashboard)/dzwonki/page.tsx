import { BellsEditor } from "@/components/editors/BellsEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"

export default async function DzwonkiPage() {
  const { perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::bell.bell")
  if (!modelPerms.read && !modelPerms.create) {
    return (
      <AlertBanner variant="error">Brak uprawnień do Dzwonków.</AlertBanner>
    )
  }
  return <BellsEditor perms={modelPerms} />
}
