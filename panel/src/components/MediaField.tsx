"use client"

import { MediaLibrarySkeleton } from "@/components/skeletons"
import { Stagger } from "@/components/ui/Stagger"
import { PANEL_API_BASE, panelAssetUrl, panelFetch } from "@/lib/panel-client"
import type { StrapiMediaFile } from "@/lib/strapi-admin"
import {
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button, Input, Label, Modal } from "./ui/primitives"

export interface MediaValue {
  id: number
  name: string
  url: string
  mime?: string
  size?: number
}

export function MediaField({
  label,
  value,
  onChange,
  accept = "image/*",
}: {
  label: string
  value: MediaValue | null
  onChange: (next: MediaValue | null) => void
  accept?: string
}) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [library, setLibrary] = useState<StrapiMediaFile[]>([])
  const [loadingLib, setLoadingLib] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Wgrywanie trwa, a formularz się zmienia: stary onChange nadpisałby inne pola.
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const isImage = (mime?: string, url?: string) =>
    Boolean(mime?.startsWith("image/")) ||
    Boolean(url && /\.(png|jpe?g|webp|gif|svg)$/i.test(url))

  const uploadFile = async (file: File) => {
    setError(null)
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("files", file)
      const res = await fetch(`${PANEL_API_BASE}/media`, {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      })
      const json = (await res.json()) as {
        files?: StrapiMediaFile[]
        error?: string
      }
      if (!res.ok || !json.files?.[0]) {
        throw new Error(json.error || "Nie udało się wgrać pliku.")
      }
      const f = json.files[0]
      setPickerOpen(false)
      onChangeRef.current({
        id: f.id,
        name: f.name,
        url: f.url,
        mime: f.mime,
        size: f.size,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd wgrywania pliku.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  useEffect(() => {
    if (!pickerOpen) return
    let active = true
    setLoadingLib(true)
    const params = new URLSearchParams({ page: "1", pageSize: "30" })
    if (query.trim()) params.set("q", query.trim())
    panelFetch<{ results: StrapiMediaFile[] }>(`/media?${params.toString()}`)
      .then((res) => {
        if (active) setLibrary(res.results ?? [])
      })
      .catch(() => {
        if (active) setLibrary([])
      })
      .finally(() => {
        if (active) setLoadingLib(false)
      })
    return () => {
      active = false
    }
  }, [pickerOpen, query])

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>

      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          {isImage(value.mime, value.url) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={panelAssetUrl(value.url)}
              alt={value.name}
              className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-slate-200 bg-white text-brand">
              <FileText className="h-7 w-7" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">
              {value.name}
            </p>
            <a
              href={panelAssetUrl(value.url)}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-brand hover:underline"
            >
              Podgląd pliku
            </a>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPickerOpen(true)}
            >
              Zmień
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Usuń powiązanie"
              onClick={() => onChange(null)}
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files?.[0]
            if (f) void uploadFile(f)
          }}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center"
        >
          <ImageIcon className="h-7 w-7 text-slate-400" />
          <p className="text-sm text-slate-600">
            Przeciągnij plik tutaj lub wybierz z dysku
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Wgrywanie..." : "Wgraj plik"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPickerOpen(true)}
            >
              <FolderOpen className="h-4 w-4" />
              Wybierz z biblioteki mediów
            </Button>
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void uploadFile(f)
        }}
      />

      {error && !pickerOpen && (
        <p className="text-xs text-red-600">{error}</p>
      )}

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Wybierz plik z biblioteki mediów"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj po nazwie pliku..."
                className="pl-9"
              />
            </div>
            <Button
              variant="primary"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Wgraj nowy
            </Button>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          {loadingLib && library.length === 0 ? (
            <MediaLibrarySkeleton />
          ) : library.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Nie znaleziono plików.
            </p>
          ) : (
            <Stagger
              aria-busy={loadingLib}
              className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 md:grid-cols-4 ${loadingLib ? "opacity-60" : ""}`}
            >
              {library.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => {
                    onChange({
                      id: file.id,
                      name: file.name,
                      url: file.url,
                      mime: file.mime,
                      size: file.size,
                    })
                    setPickerOpen(false)
                  }}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition hover:border-brand hover:ring-2 hover:ring-brand/20"
                >
                  <div className="flex h-24 w-full items-center justify-center bg-slate-100">
                    {isImage(file.mime, file.url) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={panelAssetUrl(
                          file.formats?.thumbnail?.url || file.url
                        )}
                        alt={file.alternativeText || file.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileText className="h-8 w-8 text-brand" />
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {file.name}
                    </p>
                  </div>
                </button>
              ))}
            </Stagger>
          )}
        </div>
      </Modal>
    </div>
  )
}
