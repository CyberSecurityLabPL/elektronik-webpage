"use client"

import { PanelErrorCard } from "@/components/PanelErrorCard"

/** Łapie błędy układu panelu, np. gdy Strapi nie odpowiada przy sprawdzaniu sesji. */
export default function RootError() {
  return (
    <main className="px-4 py-16">
      <PanelErrorCard />
    </main>
  )
}
