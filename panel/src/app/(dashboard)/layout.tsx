import { PanelShell } from "@/components/PanelShell"
import { getPublicSiteUrl, getStrapiAdminUrl } from "@/lib/config"
import { requireDashboardContext } from "@/lib/dashboard-context"
import type { ReactNode } from "react"

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode
}) {
  const ctx = await requireDashboardContext()

  return (
    <PanelShell
      user={ctx.session.user}
      isSuperAdmin={ctx.perms.isSuperAdmin}
      initialPermSignature={ctx.permissionSignature}
      sidebarGroups={ctx.sidebarGroups}
      publicSiteUrl={getPublicSiteUrl()}
      strapiAdminUrl={getStrapiAdminUrl()}
    >
      {children}
    </PanelShell>
  )
}
