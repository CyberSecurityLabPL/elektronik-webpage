import { PanelAccessProvider } from "@/components/PanelAccess"
import { PanelShell } from "@/components/PanelShell"
import { getPublicSiteUrl, getStrapiAdminUrl } from "@/lib/config"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { analyzeContentTypeSchema } from "@/lib/dynamic-schema"
import type { ReactNode } from "react"

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode
}) {
  const ctx = await requireDashboardContext()
  const collectionUids = new Set(
    ctx.sidebarGroups
      .find((g) => g.id === "pozostale")
      ?.items.map((item) => item.key)
  )
  const collections = ctx.contentTypes
    .filter((ct) => collectionUids.has(ct.uid))
    .map(analyzeContentTypeSchema)

  return (
    <PanelShell
      user={ctx.session.user}
      isSuperAdmin={ctx.perms.isSuperAdmin}
      initialPermSignature={ctx.permissionSignature}
      sidebarGroups={ctx.sidebarGroups}
      publicSiteUrl={getPublicSiteUrl()}
      strapiAdminUrl={getStrapiAdminUrl()}
    >
      <PanelAccessProvider perms={ctx.perms} collections={collections}>
        {children}
      </PanelAccessProvider>
    </PanelShell>
  )
}
