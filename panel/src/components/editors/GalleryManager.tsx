"use client"

import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
} from "@/components/ui/primitives"
import { PANEL_API_BASE, panelAssetUrl, panelFetch } from "@/lib/panel-client"
import type { MediaPerms } from "@/lib/permissions"
import type { StrapiMediaFile } from "@/lib/strapi-admin"
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Maximize2,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

type GallerySort = "site" | "newest" | "name-asc" | "name-desc"

function formatFileSize(kb?: number): string {
  if (!kb || !Number.isFinite(kb)) return ""
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`
  return `${Math.round(kb)} KB`
}

export function GalleryManager({ mediaPerms }: { mediaPerms: MediaPerms }) {
  const [files, setFiles] = useState<StrapiMediaFile[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [query, setQuery] = useState("")
  const [sortBy, setSortBy] = useState<GallerySort>("site")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [altDrafts, setAltDrafts] = useState<Record<number, string>>({})
  const [lightboxId, setLightboxId] = useState<number | null>(null)
  const [savingAlt, setSavingAlt] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await panelFetch<{ results: StrapiMediaFile[] }>(
        "/media?gallery=true&all=true"
      )
      const list = res.results ?? []
      setFiles(list)
      const drafts: Record<number, string> = {}
      for (const f of list) drafts[f.id] = f.alternativeText ?? ""
      setAltDrafts(drafts)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania galerii.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? files.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            (f.alternativeText ?? "").toLowerCase().includes(q)
        )
      : [...files]

    base.sort((a, b) => {
      if (sortBy === "site") return a.id - b.id
      if (sortBy === "newest") {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : a.id
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : b.id
        return tb - ta || b.id - a.id
      }
      if (sortBy === "name-asc") {
        return a.name.localeCompare(b.name, "pl", { numeric: true })
      }
      return b.name.localeCompare(a.name, "pl", { numeric: true })
    })
    return base
  }, [files, query, sortBy])

  const lightboxIdx = useMemo(
    () =>
      lightboxId === null
        ? -1
        : filtered.findIndex((f) => f.id === lightboxId),
    [filtered, lightboxId]
  )
  const activePhoto = lightboxIdx >= 0 ? filtered[lightboxIdx] : null

  useEffect(() => {
    if (lightboxId === null) return
    const onKey = (e: KeyboardEvent) => {
      // W polu opisu strzałki mają przesuwać kursor, a nie zmieniać zdjęcie.
      if (e.target instanceof HTMLInputElement && e.key !== "Escape") return
      if (e.key === "Escape") {
        setLightboxId(null)
      } else if (e.key === "ArrowLeft" && lightboxIdx > 0) {
        setLightboxId(filtered[lightboxIdx - 1].id)
      } else if (e.key === "ArrowRight" && lightboxIdx < filtered.length - 1) {
        setLightboxId(filtered[lightboxIdx + 1].id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [filtered, lightboxId, lightboxIdx])

  const handleUpload = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList)
    if (arr.length === 0) return
    setUploading(true)
    setError(null)
    setNotice(null)
    try {
      const fd = new FormData()
      for (const f of arr) fd.append("files", f)
      fd.append("gallery", "true")
      const res = await fetch(`${PANEL_API_BASE}/media`, {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(json.error || "Nie udało się wgrać zdjęć.")
      }
      await load()
      setNotice(`Wgrano ${arr.length} plik(ów) do galerii.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd wgrywania.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const handleSaveAlt = async (id: number) => {
    setError(null)
    setNotice(null)
    setSavingAlt(true)
    try {
      await panelFetch(`/media/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alternativeText: altDrafts[id] ?? "" }),
      })
      setFiles((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, alternativeText: altDrafts[id] ?? "" } : f
        )
      )
      setNotice("Zapisano opis zdjęcia (tekst alternatywny).")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu opisu.")
    } finally {
      setSavingAlt(false)
    }
  }

  const handleDelete = async (file: StrapiMediaFile) => {
    if (!confirm(`Usunąć zdjęcie „${file.name}” z galerii?`)) return
    setError(null)
    try {
      await panelFetch(`/media/${file.id}`, { method: "DELETE" })
      if (lightboxId === file.id) {
        const nextPhoto =
          filtered[lightboxIdx + 1] ?? filtered[lightboxIdx - 1] ?? null
        setLightboxId(nextPhoto ? nextPhoto.id : null)
      }
      await load()
      setNotice("Usunięto zdjęcie z galerii.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.")
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Galeria</h1>
            <Badge variant="info">{files.length} zdjęć</Badge>
          </div>
          <p className="text-sm text-slate-500">
            Zdjęcia z folderu{" "}
            <code className="rounded bg-slate-100 px-1">gallery</code>{" "}
            wyświetlane na stronie <code>/galeria</code>. Kliknij zdjęcie, aby
            otworzyć pełny podgląd.
          </p>
        </div>
        {mediaPerms.create && (
          <Button
            variant="primary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            {uploading ? "Wgrywanie..." : "Dodaj zdjęcia"}
          </Button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleUpload(e.target.files)
        }}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {mediaPerms.create && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragActive(false)
              if (e.dataTransfer.files?.length) {
                void handleUpload(e.dataTransfer.files)
              }
            }}
            onClick={() => inputRef.current?.click()}
            className={`flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 transition lg:col-span-2 ${
              dragActive
                ? "border-brand bg-brand-soft/40"
                : "border-slate-300 bg-white hover:border-brand/60 hover:bg-slate-50/70"
            }`}
          >
            <Images className="h-6 w-6 shrink-0 text-brand" />
            <div className="text-left">
              <p className="text-sm font-medium text-slate-800">
                {uploading
                  ? "Trwa wgrywanie zdjęć..."
                  : "Przeciągnij zdjęcia tutaj lub kliknij, aby wybrać z dysku"}
              </p>
              <p className="text-xs text-slate-500">
                Obsługuje wgrywanie wielu zdjęć naraz (JPG, PNG, WebP).
              </p>
            </div>
          </div>
        )}

        <Card className="flex flex-col justify-center gap-2 p-3">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtruj zdjęcia po nazwie lub opisie..."
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <select
              aria-label="Sortowanie galerii"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as GallerySort)}
              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="site">Kolejność na stronie (od najstarszych)</option>
              <option value="newest">Najnowsze najpierw</option>
              <option value="name-asc">Nazwa A–Z</option>
              <option value="name-desc">Nazwa Z–A</option>
            </select>
          </div>
        </Card>
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Ładowanie...</p>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          {files.length === 0
            ? "Folder galerii jest pusty."
            : "Brak zdjęć pasujących do wyszukiwania."}
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((file) => (
            <div
              key={file.id}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition hover:border-brand/50 hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setNotice(null)
                  setLightboxId(file.id)
                }}
                className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={panelAssetUrl(
                    file.formats?.medium?.url ||
                      file.formats?.small?.url ||
                      file.url
                  )}
                  alt={file.alternativeText || file.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/0 transition group-hover:bg-slate-900/35">
                  <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 opacity-0 shadow-sm transition group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" /> Podgląd
                  </span>
                </div>
              </button>

              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-800">
                    {file.alternativeText?.trim() || file.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {[
                      file.width && file.height
                        ? `${file.width}×${file.height}`
                        : "",
                      formatFileSize(file.size),
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                </div>
                {mediaPerms.update && (
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Usuń zdjęcie"
                    onClick={() => void handleDelete(file)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full-size Lightbox Modal */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Podgląd zdjęcia: ${activePhoto.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setLightboxId(null)}
        >
          <div
            className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top bar */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {activePhoto.name}
                </p>
                <p className="text-xs text-slate-500">
                  Zdjęcie {lightboxIdx + 1} z {filtered.length}
                  {activePhoto.width && activePhoto.height
                    ? ` • ${activePhoto.width} × ${activePhoto.height} px`
                    : ""}
                  {activePhoto.size
                    ? ` • ${formatFileSize(activePhoto.size)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={panelAssetUrl(activePhoto.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Oryginał
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxId(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Zamknij podgląd"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Image viewport */}
            <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden bg-slate-900 p-4">
              {lightboxIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxId(filtered[lightboxIdx - 1].id)}
                  className="absolute left-3 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2 text-slate-900 shadow-md transition hover:bg-white"
                  aria-label="Poprzednie zdjęcie"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={panelAssetUrl(activePhoto.url)}
                alt={activePhoto.alternativeText || activePhoto.name}
                className="max-h-[65vh] max-w-full rounded-md object-contain"
              />

              {lightboxIdx < filtered.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxId(filtered[lightboxIdx + 1].id)}
                  className="absolute right-3 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2 text-slate-900 shadow-md transition hover:bg-white"
                  aria-label="Następne zdjęcie"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {(error || notice) && (
              <AlertBanner
                variant={error ? "error" : "success"}
                className="rounded-none border-x-0 border-b-0"
              >
                {error || notice}
              </AlertBanner>
            )}

            {/* Footer controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex min-w-[240px] flex-1 items-center gap-2">
                <Input
                  value={altDrafts[activePhoto.id] ?? ""}
                  onChange={(e) =>
                    setAltDrafts((prev) => ({
                      ...prev,
                      [activePhoto.id]: e.target.value,
                    }))
                  }
                  placeholder="Opis alternatywny zdjęcia (alt)..."
                  className="bg-white"
                />
                {mediaPerms.update && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={savingAlt}
                    onClick={() => void handleSaveAlt(activePhoto.id)}
                  >
                    <Check className="h-4 w-4" /> Zapisz opis
                  </Button>
                )}
              </div>
              {mediaPerms.update && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete(activePhoto)}
                >
                  <Trash2 className="h-4 w-4" /> Usuń zdjęcie
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
