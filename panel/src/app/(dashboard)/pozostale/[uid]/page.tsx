import { DynamicSchemaEditor } from "@/components/editors/DynamicSchemaEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { getStrapiAdminUrl } from "@/lib/config"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { analyzeContentTypeSchema } from "@/lib/dynamic-schema"
import { getModelPerms } from "@/lib/permissions"
import { redirect } from "next/navigation"

export default async function DynamicModelPage({
  params,
}: {
  params: Promise<{ uid: string }>
}) {
  const { uid: rawUid } = await params
  let uid: string
  try {
    uid = decodeURIComponent(rawUid)
  } catch {
    return (
      <AlertBanner variant="error">
        Nieprawidłowy identyfikator kolekcji w adresie URL.
      </AlertBanner>
    )
  }

  if (uid === "api::page.page") {
    redirect("/podstrony")
  }

  const { perms, contentTypes } = await requireDashboardContext()
  if (uid === "api::sponsor.sponsor" && !perms.isSuperAdmin) {
    return (
      <AlertBanner variant="error">
        Sekcja Sponsorzy jest dostępna wyłącznie dla Super Admina.
      </AlertBanner>
    )
  }
  const modelPerms = getModelPerms(perms, uid)

  if (!modelPerms.read && !modelPerms.create) {
    return (
      <AlertBanner variant="error">
        Brak uprawnień do wybranej kolekcji ({uid}).
      </AlertBanner>
    )
  }

  const ct = contentTypes.find((c) => c.uid === uid)
  if (!ct) {
    return (
      <AlertBanner variant="error">
        Nie znaleziono schematu kolekcji {uid} w Strapi.
      </AlertBanner>
    )
  }

  const schema = analyzeContentTypeSchema(ct)
  return (
    <DynamicSchemaEditor
      schema={schema}
      perms={modelPerms}
      strapiAdminUrl={getStrapiAdminUrl()}
    />
  )
}
