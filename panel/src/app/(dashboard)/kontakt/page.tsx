import { ContactEditor } from "@/components/editors/ContactEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"
import { getSingleType } from "@/lib/strapi-admin"

export default async function KontaktPage() {
  const { session, perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::contact-page.contact-page")
  if (!modelPerms.read) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do danych kontaktowych.
      </AlertBanner>
    )
  }
  const res = await getSingleType<{
    phone?: string
    address?: string
    email?: string
  }>(session, "api::contact-page.contact-page")
  return <ContactEditor initial={res.data?.data ?? {}} perms={modelPerms} />
}
