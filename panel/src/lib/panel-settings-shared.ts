import { slugifyPolish } from "./formatters"

export interface AlertTemplate {
  id: string
  label: string
  text: string
}

export interface PanelSettings {
  protectedPageSlugs: string[]
  autoSignatureArticles: boolean
  autoSignatureSubstitutions: boolean
  autoSaveEnabled: boolean
  autoSaveIntervalMs: number
  alertTemplates: AlertTemplate[]
  defaultUploadFolderId: number | null
}

export const DEFAULT_PANEL_SETTINGS: PanelSettings = {
  protectedPageSlugs: ["autorzy"],
  autoSignatureArticles: true,
  autoSignatureSubstitutions: true,
  autoSaveEnabled: true,
  autoSaveIntervalMs: 2500,
  alertTemplates: [
    {
      id: "short-lessons",
      label: "Lekcje skrócone (30 min)",
      text: "Uwaga! Jutro lekcje odbywają się według skróconego rozkładu dzwonków (30 minut).",
    },
    {
      id: "day-off",
      label: "Dzień wolny od zajęć",
      text: "Informujemy, że w najbliższy dzień roboczy nie odbywają się zajęcia dydaktyczne.",
    },
    {
      id: "substitutions-updated",
      label: "Zaktualizowano zastępstwa",
      text: "Zaktualizowano zastępstwa na dzisiejszy dzień — prosimy o sprawdzenie zakładki Zastępstwa.",
    },
  ],
  defaultUploadFolderId: null,
}

export function normalizeSlugKey(slug?: string | null): string {
  if (!slug) return ""
  return slug
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase()
}

export function isProtectedPageSlug(
  slug: string | null | undefined,
  protectedSlugs: string[] = DEFAULT_PANEL_SETTINGS.protectedPageSlugs
): boolean {
  const normalized = normalizeSlugKey(slug)
  if (!normalized) return false
  const slugified = slugifyPolish(normalized)
  return protectedSlugs.some((s) => {
    const key = normalizeSlugKey(s)
    if (!key) return false
    if (key === normalized) return true
    const keySlugified = slugifyPolish(key)
    return Boolean(slugified && keySlugified && slugified === keySlugified)
  })
}
