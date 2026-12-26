import { LuckyNumberEditor } from "@/components/editors/LuckyNumberEditor"
import { AlertBanner } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { getModelPerms } from "@/lib/permissions"
import { getSingleType } from "@/lib/strapi-admin"

export default async function LuckyNumberPage() {
  const { session, perms } = await requireDashboardContext()
  const modelPerms = getModelPerms(perms, "api::lucky-number.lucky-number")
  if (!modelPerms.read) {
    return <AlertBanner variant="error">Brak uprawnień do Szczęśliwego numerka.</AlertBanner>
  }
  const res = await getSingleType<{ value?: number }>(
    session,
    "api::lucky-number.lucky-number"
  )
  return (
    <LuckyNumberEditor
      initialValue={res.data?.data?.value ?? null}
      perms={modelPerms}
    />
  )
}
