import { EventsEditor } from "@/components/editors/EventsEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"

export default async function EventsPage() {
  const { perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::event.event")
  if (!modelPerms.read && !modelPerms.create) {
    return <AlertBanner variant="error">Brak uprawnień do Wydarzeń.</AlertBanner>
  }
  return <EventsEditor perms={modelPerms} />
}
