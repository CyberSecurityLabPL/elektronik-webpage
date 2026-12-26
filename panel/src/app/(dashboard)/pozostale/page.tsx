import { Card } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import { Database } from "lucide-react"
import Link from "next/link"

export default async function RemainingModelsIndexPage() {
  const { sidebarGroups } = await requireDashboardContext()
  const dynamicGroup = sidebarGroups.find((g) => g.id === "pozostale")

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pozostałe kolekcje</h1>
        <p className="text-sm text-slate-500">
          Dodatkowe typy treści wykryte automatycznie w Strapi.
        </p>
      </div>
      {!dynamicGroup || dynamicGroup.items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Brak dodatkowych kolekcji dostępnych dla Twojej roli.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {dynamicGroup.items.map((item) => (
            <Link key={item.key} href={item.href}>
              <Card className="flex items-center gap-3 p-4 transition hover:border-brand">
                <Database className="h-5 w-5 text-brand" />
                <div>
                  <p className="font-medium text-slate-900">{item.label}</p>
                  <p className="text-xs text-slate-400">{item.key}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
