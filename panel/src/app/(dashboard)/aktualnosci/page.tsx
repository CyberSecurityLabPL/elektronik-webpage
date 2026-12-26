import { PostListView } from "@/components/editors/PostListView"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"

export default async function ArticlesPage() {
  const { perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::article.article")
  if (!modelPerms.read && !modelPerms.create) {
    return <AlertBanner variant="error">Brak uprawnień do sekcji Aktualności.</AlertBanner>
  }
  return <PostListView kind="article" perms={modelPerms} />
}
