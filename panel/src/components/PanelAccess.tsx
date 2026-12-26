"use client"

import type { SchemaAnalysis } from "@/lib/dynamic-schema"
import type { PermissionMap } from "@/lib/permissions"
import { createContext, useContext, type ReactNode } from "react"

interface PanelContextValue {
  perms: PermissionMap
  /** Schematy stron z grupy „Pozostałe”. */
  collections: SchemaAnalysis[]
}

const PanelContext = createContext<PanelContextValue>({
  perms: { isSuperAdmin: false, models: {}, media: { read: false, create: false, update: false } },
  collections: [],
})

/** Dane dla szkieletów: rysują te przyciski i pola, które użytkownik naprawdę zobaczy. */
export function PanelAccessProvider({
  children,
  ...value
}: PanelContextValue & { children: ReactNode }) {
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>
}

export function usePanelContext(): PanelContextValue {
  return useContext(PanelContext)
}

export function usePanelAccess(): PermissionMap {
  return usePanelContext().perms
}
