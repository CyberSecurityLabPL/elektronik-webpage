export const PANEL_API_BASE = "/panel/api"

export function panelAssetUrl(url?: string | null): string {
  if (!url) return ""
  const trimmed = url.trim()
  if (!trimmed) return ""
  if (trimmed.includes("..") || /%2e|%5c|\\/i.test(trimmed)) return ""
  if (trimmed.startsWith("/panel/cms/uploads/")) return trimmed
  if (trimmed.startsWith("/uploads/")) return `/panel/cms${trimmed}`
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    const idx = trimmed.indexOf("/uploads/")
    if (idx !== -1) return `/panel/cms${trimmed.slice(idx)}`
    return trimmed
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed
  return ""
}

export async function panelFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${PANEL_API_BASE}${path}`, {
    ...init,
    credentials: "same-origin",
  })

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/panel/login"
    }
    throw new Error("Sesja wygasła. Zaloguj się ponownie.")
  }

  const json = (await res.json().catch(() => ({}))) as {
    error?: string
  } & T

  if (!res.ok) {
    throw new Error(json.error || `Błąd serwera (${res.status}).`)
  }

  return json
}

export function formatPolishDate(value?: string | null): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: value.includes("T") ? "short" : undefined,
    timeZone: "Europe/Warsaw",
  }).format(d)
}

export interface StrapiEditorRef {
  id?: number
  firstname?: string | null
  lastname?: string | null
  username?: string | null
  email?: string | null
}

export function formatUpdatedBy(
  record?: {
    updatedBy?: StrapiEditorRef | null
    createdBy?: StrapiEditorRef | null
  } | null
): string | null {
  const actor = record?.updatedBy ?? record?.createdBy
  if (!actor || typeof actor !== "object") return null
  const full = [actor.firstname, actor.lastname]
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter(Boolean)
    .join(" ")
  if (full) return full
  if (typeof actor.username === "string" && actor.username.trim()) {
    return actor.username.trim()
  }
  if (typeof actor.email === "string" && actor.email.trim()) {
    return actor.email.trim()
  }
  return null
}

export type PublishState = "published" | "modified" | "draft"

export function getPublishStatus(
  record?: { status?: string | null; publishedAt?: string | null } | null
): PublishState {
  if (!record) return "draft"
  if (record.status === "published") return "published"
  if (record.status === "modified") return "modified"
  if (record.status === "draft") return "draft"
  return record.publishedAt ? "published" : "draft"
}

export function getPublishBadgeInfo(
  record?: { status?: string | null; publishedAt?: string | null } | null,
  gender: "m" | "f" | "n" = "m"
): {
  state: PublishState
  variant: "success" | "info" | "warning"
  label: string
  isPublished: boolean
} {
  const state = getPublishStatus(record)
  const pubWord =
    gender === "f"
      ? "Opublikowana"
      : gender === "n"
        ? "Opublikowane"
        : "Opublikowany"
  if (state === "published") {
    return { state, variant: "success", label: pubWord, isPublished: true }
  }
  if (state === "modified") {
    return {
      state,
      variant: "info",
      label: `${pubWord} (zmiany)`,
      isPublished: true,
    }
  }
  return { state, variant: "warning", label: "Szkic", isPublished: false }
}
