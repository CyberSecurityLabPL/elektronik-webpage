"use client"

import { AlertBanner, Button, Card } from "@/components/ui/primitives"
import { RefreshCw } from "lucide-react"

export function PanelErrorCard() {
  return (
    <Card className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold text-slate-900">
        Nie udało się otworzyć tej strony
      </h1>
      <AlertBanner variant="error">
        Serwer treści (Strapi) nie odpowiada albo zwrócił błąd. Spróbuj ponownie
        za chwilę. Nie musisz logować się od nowa.
      </AlertBanner>
      <Button variant="primary" onClick={() => window.location.reload()}>
        <RefreshCw className="h-4 w-4" /> Spróbuj ponownie
      </Button>
    </Card>
  )
}
