"use client"

import { Badge } from "@/components/ui/primitives"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishStatus,
  panelAssetUrl,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { RelationOption, UnifiedRecord } from "@/lib/unified-relations"
import {
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Star,
  User,
} from "lucide-react"

interface MediaObj {
  id?: number
  name?: string
  url?: string
  mime?: string
  formats?: {
    thumbnail?: { url?: string }
    small?: { url?: string }
  } | null
}

function getMediaUrl(raw: unknown): { url: string; name: string; count: number } | null {
  if (!raw) return null
  if (Array.isArray(raw)) {
    const first = raw.find((x): x is MediaObj => Boolean(x && typeof x === "object" && "url" in x))
    if (!first?.url) return null
    return {
      url: first.formats?.thumbnail?.url || first.formats?.small?.url || first.url,
      name: first.name || "Plik",
      count: raw.length,
    }
  }
  if (typeof raw === "object" && "url" in raw) {
    const m = raw as MediaObj
    if (!m.url) return null
    return {
      url: m.formats?.thumbnail?.url || m.formats?.small?.url || m.url,
      name: m.name || "Plik",
      count: 1,
    }
  }
  return null
}

function getFullFileUrl(raw: unknown): { url: string; name: string } | null {
  if (!raw || typeof raw !== "object" || !("url" in raw)) return null
  const m = raw as MediaObj
  if (!m.url) return null
  return { url: m.url, name: m.name || "Plik" }
}

function formatShortDate(value?: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Warsaw",
  }).format(d)
}

function EditorStamp({ item }: { item: UnifiedRecord }) {
  const editor = formatUpdatedBy(
    item as {
      updatedBy?: StrapiEditorRef | null
      createdBy?: StrapiEditorRef | null
    }
  )
  const updatedAt =
    typeof item.updatedAt === "string" ? formatPolishDate(item.updatedAt) : null
  if (!editor && !updatedAt) return null
  return (
    <p className="mt-0.5 truncate text-[11px] text-slate-400">
      {[editor ? `Zmienił(a): ${editor}` : "", updatedAt ?? ""]
        .filter(Boolean)
        .join(" • ")}
    </p>
  )
}

function DraftStamp({ item }: { item: UnifiedRecord }) {
  const status = getPublishStatus(item)
  if (status === "published") return null
  return (
    <Badge variant={status === "draft" ? "warning" : "info"} className="mt-1">
      {status === "draft"
        ? "Szkic, niewidoczny na stronie"
        : "Ma nieopublikowane zmiany"}
    </Badge>
  )
}

export function UnifiedItemPreview({
  sectionKey,
  item,
  primaryField,
  secondaryField,
  relationOptions,
}: {
  sectionKey: string
  item: UnifiedRecord
  primaryField: string
  secondaryField?: string
  relationOptions?: Record<string, RelationOption[]>
}) {
  const inner = renderSectionPreview({
    sectionKey,
    item,
    primaryField,
    secondaryField,
    relationOptions,
  })
  return (
    <div className="min-w-0 flex-1">
      {inner}
      <DraftStamp item={item} />
      <EditorStamp item={item} />
    </div>
  )
}

function renderSectionPreview({
  sectionKey,
  item,
  primaryField,
  secondaryField,
  relationOptions,
}: {
  sectionKey: string
  item: UnifiedRecord
  primaryField: string
  secondaryField?: string
  relationOptions?: Record<string, RelationOption[]>
}) {
  if (sectionKey === "dokumenty") {
    const file = getFullFileUrl(item.file)
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-brand">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {String(item.name ?? "Bez nazwy")}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {Boolean(item.date) && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatPolishDate(String(item.date))}
              </span>
            )}
            {file ? (
              <a
                href={panelAssetUrl(file.url)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                <span className="max-w-[260px] truncate">{file.name}</span>
              </a>
            ) : (
              <span className="text-amber-600">Brak załączonego pliku</span>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (sectionKey === "podreczniki") {
    const img = getMediaUrl(item.image)
    const distributor = String(item.distributor ?? "").trim()
    const subject = String(item.subject ?? "").trim()
    const url = String(item.url ?? "").trim()
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={panelAssetUrl(img.url)}
            alt={String(item.title ?? "")}
            loading="lazy"
            decoding="async"
            className="h-14 w-11 shrink-0 rounded-md border border-slate-200 bg-white object-cover"
          />
        ) : (
          <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400">
            <BookOpen className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">
              {String(item.title ?? "Bez tytułu")}
            </p>
            {subject && <Badge variant="info">{subject}</Badge>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
            {distributor && (
              <span>
                Wydawnictwo: <strong className="font-medium text-slate-700">{distributor}</strong>
              </span>
            )}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-brand hover:underline"
              >
                Link <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (sectionKey === "programy") {
    const file = getFullFileUrl(item.file)
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-brand">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">
              {String(item.name ?? "Bez nazwy")}
            </p>
            {Boolean(item.year) && <Badge>{String(item.year)}</Badge>}
          </div>
          {file && (
            <a
              href={panelAssetUrl(file.url)}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              <span className="max-w-[260px] truncate">{file.name}</span>
            </a>
          )}
        </div>
      </div>
    )
  }

  if (sectionKey === "kadra" || sectionKey === "rada-rodzicow") {
    const img = getMediaUrl(item.image)
    const titles = String(item.titles ?? "").trim()
    const fullname = String(item.fullname ?? "Bez nazwiska")
    const position = String(item.position ?? "").trim()
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={panelAssetUrl(img.url)}
            alt={fullname}
            loading="lazy"
            decoding="async"
            className="h-12 w-12 shrink-0 rounded-full border border-slate-200 bg-slate-100 object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-400">
            <User className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {titles ? (
              <>
                <span className="font-normal text-slate-500">{titles} </span>
                {fullname}
              </>
            ) : (
              fullname
            )}
          </p>
          {position && (
            <p className="truncate text-xs text-slate-600">{position}</p>
          )}
        </div>
      </div>
    )
  }

  if (sectionKey === "rekrutacja") {
    const spaces = item.spaces
    const groups = item.groups
    const link = String(item.link ?? "").trim()
    return (
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">
          {String(item.profession ?? "Bez nazwy")}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {spaces !== undefined && spaces !== null && spaces !== "" && (
            <Badge variant="info">Miejsc: {String(spaces)}</Badge>
          )}
          {groups !== undefined && groups !== null && groups !== "" && (
            <Badge>Oddziałów: {String(groups)}</Badge>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-brand hover:underline"
            >
              Opis kierunku <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    )
  }

  if (sectionKey === "linki") {
    const href = String(item.href ?? "").trim()
    const desc = String(item.description ?? "").trim()
    const isExternal = Boolean(item.isExternal)
    const isFeatured = Boolean(item.isFeatured)
    return (
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900">
            {String(item.name ?? "Bez nazwy")}
          </p>
          {isFeatured && (
            <Badge variant="warning">
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 fill-current" /> Wyróżniony
              </span>
            </Badge>
          )}
          {isExternal && (
            <Badge variant="info">
              <span className="inline-flex items-center gap-1">
                <ExternalLink className="h-3 w-3" /> Zewnętrzny
              </span>
            </Badge>
          )}
        </div>
        {href && (
          <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
            {href}
          </p>
        )}
        {desc && (
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{desc}</p>
        )}
      </div>
    )
  }

  if (sectionKey === "absolwenci") {
    const img = getMediaUrl(item.image)
    const fullname = String(item.fullname ?? "Bez nazwiska")
    const year = String(item.graduateYear ?? "").trim()
    const achievements = String(item.achievements ?? "").trim()
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="relative shrink-0">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={panelAssetUrl(img.url)}
              alt={fullname}
              loading="lazy"
              decoding="async"
              className="h-12 w-12 rounded-lg border border-slate-200 bg-slate-100 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
              <User className="h-5 w-5" />
            </div>
          )}
          {img && img.count > 1 && (
            <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 text-[10px] font-semibold text-white">
              +{img.count - 1}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">
              {fullname}
            </p>
            {year && <Badge>{year}</Badge>}
          </div>
          {achievements && (
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
              {achievements}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (sectionKey === "osiagniecia") {
    const img = getMediaUrl(item.image)
    const desc = String(item.description ?? "").trim()
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={panelAssetUrl(img.url)}
            alt={String(item.title ?? "")}
            loading="lazy"
            decoding="async"
            className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 bg-slate-100 object-cover"
          />
        ) : (
          <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
            <ImageIcon className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {String(item.title ?? "Bez tytułu")}
          </p>
          {desc && (
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{desc}</p>
          )}
        </div>
      </div>
    )
  }

  if (sectionKey === "praktyki") {
    const cls = String(item.class ?? "—")
    const spec = String(item.specialization ?? "")
    const start = formatShortDate(item.dateStart)
    const end = formatShortDate(item.dateEnd)
    return (
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">Klasa {cls}</Badge>
          <p className="truncate text-sm font-semibold text-slate-900">
            {spec || "Bez specjalizacji"}
          </p>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <span>
            Od: <strong>{start}</strong>
          </span>
          <span className="text-slate-400">–</span>
          <span>
            Do: <strong>{end}</strong>
          </span>
        </p>
      </div>
    )
  }

  if (sectionKey === "praca") {
    const img = getMediaUrl(item.image)
    const company = String(item.company ?? "").trim()
    const location = String(item.location ?? "").trim()
    const attached = Array.isArray(item.badges)
      ? (item.badges as Array<{ documentId: string }>)
      : []
    const badgeOpts = relationOptions?.badges ?? []
    const badgeLabels = attached
      .map(
        (b) => badgeOpts.find((o) => o.documentId === b.documentId)?.label
      )
      .filter(Boolean)

    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={panelAssetUrl(img.url)}
            alt={String(item.name ?? "")}
            loading="lazy"
            decoding="async"
            className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
            <ImageIcon className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-slate-900">
              {String(item.name ?? "Bez nazwy")}
            </p>
            {badgeLabels.map((lbl) => (
              <Badge key={lbl} variant="info">
                {lbl}
              </Badge>
            ))}
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {[company, location].filter(Boolean).join(" • ")}
            {Boolean(item.date) ? ` • ${formatShortDate(item.date)}` : ""}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium text-slate-900">
        {String(item[primaryField] ?? "Bez nazwy")}
      </p>
      {secondaryField && Boolean(item[secondaryField]) && (
        <p className="truncate text-xs text-slate-500">
          {String(item[secondaryField])}
        </p>
      )}
    </div>
  )
}
