import { GalleryManager } from "@/components/editors/GalleryManager"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"

export default async function GaleriaPage() {
  const { perms } = await requireDashboardContext()
  if (!perms.media.read && !perms.media.create) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do biblioteki mediów (Galeria).
      </AlertBanner>
    )
  }
  return <GalleryManager mediaPerms={perms.media} />
}
