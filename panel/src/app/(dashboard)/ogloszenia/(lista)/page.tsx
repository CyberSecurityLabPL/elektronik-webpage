import { PostListView } from "@/components/editors/PostListView"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"

export default async function AnnouncementsPage() {
  const { perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::announcement.announcement")
  if (!modelPerms.read && !modelPerms.create) {
    return <AlertBanner variant="error">Brak uprawnień do sekcji Ogłoszenia.</AlertBanner>
  }
  return <PostListView kind="announcement" perms={modelPerms} />
}
