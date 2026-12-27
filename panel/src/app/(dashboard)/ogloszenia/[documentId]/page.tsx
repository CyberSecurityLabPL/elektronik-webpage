import {
  PostEditorForm,
  type PostInitialData,
} from "@/components/editors/PostEditorForm"
import { AlertBanner } from "@/components/ui/primitives"
import { mapStrapiErrorToPolish } from "@/lib/api-helpers"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { readPanelSettings } from "@/lib/panel-settings"
import { getModelPerms } from "@/lib/permissions"
import { getDocument, StrapiAdminError } from "@/lib/strapi-admin"

export default async function EditAnnouncementPage({
  params,
}: {
  params: Promise<{ documentId: string }>
}) {
  const { documentId } = await params
  const [{ session, perms }, settings] = await Promise.all([
    requireDashboardContext(),
    readPanelSettings(),
  ])
  const modelPerms = getModelPerms(perms, "api::announcement.announcement")
  if (!modelPerms.read) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do odczytu ogłoszeń.
      </AlertBanner>
    )
  }

  try {
    const res = await getDocument<PostInitialData>(
      session,
      "api::announcement.announcement",
      documentId
    )
    return (
      <PostEditorForm
        kind="announcement"
        perms={modelPerms}
        initial={res.data?.data}
        autoSaveEnabled={settings.autoSaveEnabled}
        autoSaveIntervalMs={settings.autoSaveIntervalMs}
      />
    )
  } catch (err) {
    const msg =
      err instanceof StrapiAdminError
        ? mapStrapiErrorToPolish(err).message
        : "Nie udało się pobrać ogłoszenia."
    return <AlertBanner variant="error">{msg}</AlertBanner>
  }
}
