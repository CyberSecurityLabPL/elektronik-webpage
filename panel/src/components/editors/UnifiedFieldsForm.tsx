"use client"

import { MediaField, type MediaValue } from "@/components/MediaField"
import { Button, Input, Label, Textarea } from "@/components/ui/primitives"
import { panelAssetUrl } from "@/lib/panel-client"
import type { UnifiedFieldDef } from "@/lib/sections"
import type { RelationOption } from "@/lib/unified-relations"
import { FileText, Trash2 } from "lucide-react"

function normalizeMediaItem(raw: unknown): MediaValue | null {
  if (!raw || typeof raw !== "object" || !("id" in raw)) return null
  const m = raw as MediaValue
  return {
    id: m.id,
    name: m.name ?? "Plik",
    url: m.url ?? "",
    mime: m.mime,
    size: m.size,
  }
}

export function extractInitialFormValues(
  fields: UnifiedFieldDef[],
  record?: Record<string, unknown> | null
): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const field of fields) {
    const raw = record?.[field.name]
    if (field.type === "boolean") {
      values[field.name] = Boolean(raw)
    } else if (field.type === "image" || field.type === "file") {
      if (field.multiple) {
        const list = Array.isArray(raw) ? raw : raw ? [raw] : []
        values[field.name] = list
          .map(normalizeMediaItem)
          .filter((item): item is MediaValue => item !== null)
      } else {
        values[field.name] = normalizeMediaItem(raw)
      }
    } else if (field.type === "relationMulti") {
      if (Array.isArray(raw)) {
        values[field.name] = raw
          .filter(
            (item): item is { id: number; documentId: string } =>
              Boolean(
                item &&
                  typeof item === "object" &&
                  "id" in item &&
                  "documentId" in item
              )
          )
          .map((item) => ({ id: item.id, documentId: item.documentId }))
      } else {
        values[field.name] = []
      }
    } else if (field.type === "stringList") {
      if (Array.isArray(raw)) {
        values[field.name] = raw
          .map((item) =>
            typeof item === "string"
              ? item
              : typeof item === "object" && item && "value" in item
                ? String((item as { value?: unknown }).value ?? "")
                : ""
          )
          .filter(Boolean)
          .join("\n")
      } else {
        values[field.name] = ""
      }
    } else if (field.type === "datetime" && typeof raw === "string") {
      const d = new Date(raw)
      if (!Number.isNaN(d.getTime())) {
        const p = (n: number) => String(n).padStart(2, "0")
        values[field.name] = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
      } else {
        values[field.name] = ""
      }
    } else if (field.type === "date" && typeof raw === "string") {
      values[field.name] = raw.slice(0, 10)
    } else {
      values[field.name] = raw !== undefined && raw !== null ? String(raw) : ""
    }
  }
  return values
}

export function serializeFormValues(
  fields: UnifiedFieldDef[],
  values: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    const v = values[field.name]
    if (field.type === "boolean") {
      out[field.name] = Boolean(v)
    } else if (field.type === "image" || field.type === "file") {
      if (field.multiple) {
        const list = Array.isArray(v) ? (v as MediaValue[]) : []
        out[field.name] = list.map((m) => m.id)
      } else {
        const media = v as MediaValue | null
        out[field.name] = media ? media.id : null
      }
    } else if (field.type === "number") {
      const s = String(v ?? "").trim()
      if (s === "") {
        out[field.name] = null
      } else {
        const n = Number(s)
        out[field.name] = Number.isFinite(n) ? n : null
      }
    } else if (field.type === "relationMulti") {
      const refs = Array.isArray(v)
        ? (v as Array<{ id: number; documentId: string }>)
        : []
      out[field.name] = {
        set: refs.map((r) => ({ id: r.id, documentId: r.documentId })),
      }
    } else if (field.type === "stringList") {
      const lines = String(v ?? "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
      out[field.name] = lines.map((value) => ({ value }))
    } else if (field.type === "datetime") {
      const s = String(v ?? "").trim()
      if (s) {
        const d = new Date(s)
        if (!Number.isNaN(d.getTime())) out[field.name] = d.toISOString()
      } else {
        out[field.name] = null
      }
    } else if (field.type === "date") {
      const s = String(v ?? "").trim()
      if (!s) {
        out[field.name] = null
      } else if (field.serializeAsIso) {
        out[field.name] = `${s}T12:00:00.000Z`
      } else {
        out[field.name] = s
      }
    } else {
      out[field.name] = String(v ?? "").trim()
    }
  }
  return out
}

export function UnifiedFieldsForm({
  fields,
  values,
  onChange,
  relationOptions = {},
}: {
  fields: UnifiedFieldDef[]
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
  relationOptions?: Record<string, RelationOption[]>
}) {
  const setField = (name: string, val: unknown) =>
    onChange({ ...values, [name]: val })

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const val = values[field.name]
        if (field.type === "image" || field.type === "file") {
          const accept =
            field.type === "image"
              ? "image/*"
              : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,image/*"

          if (field.multiple) {
            const list = Array.isArray(val) ? (val as MediaValue[]) : []
            return (
              <div key={field.name} className="space-y-2">
                <Label>{field.label}</Label>
                {list.length > 0 && (
                  <ul className="space-y-2">
                    {list.map((item) => {
                      const isImg =
                        Boolean(item.mime?.startsWith("image/")) ||
                        /\.(png|jpe?g|webp|gif|svg)$/i.test(item.url)
                      return (
                        <li
                          key={item.id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                        >
                          {isImg ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={panelAssetUrl(item.url)}
                              alt={item.name}
                              className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-brand">
                              <FileText className="h-5 w-5" />
                            </div>
                          )}
                          <span className="min-w-0 flex-1 truncate text-sm text-slate-800">
                            {item.name}
                          </span>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Usuń plik z listy"
                            onClick={() =>
                              setField(
                                field.name,
                                list.filter((m) => m.id !== item.id)
                              )
                            }
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <MediaField
                  label={
                    list.length > 0
                      ? `Dodaj kolejny plik (${field.label})`
                      : `Wybierz lub wgraj (${field.label})`
                  }
                  value={null}
                  onChange={(next) => {
                    if (!next) return
                    if (list.some((m) => m.id === next.id)) return
                    setField(field.name, [...list, next])
                  }}
                  accept={accept}
                />
              </div>
            )
          }

          return (
            <MediaField
              key={field.name}
              label={field.label}
              value={(val as MediaValue | null) ?? null}
              onChange={(next) => setField(field.name, next)}
              accept={accept}
            />
          )
        }
        if (field.type === "relationMulti") {
          const options = relationOptions[field.name] ?? []
          const selected = Array.isArray(val)
            ? (val as Array<{ id: number; documentId: string }>)
            : []
          const selectedIds = new Set(selected.map((s) => s.documentId))
          return (
            <div key={field.name} className="space-y-2">
              <Label>{field.label}</Label>
              {options.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Brak dostępnych opcji do wyboru.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {options.map((opt) => {
                    const checked = selectedIds.has(opt.documentId)
                    return (
                      <button
                        key={opt.documentId}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? selected.filter(
                                (s) => s.documentId !== opt.documentId
                              )
                            : [
                                ...selected,
                                { id: opt.id, documentId: opt.documentId },
                              ]
                          setField(field.name, next)
                        }}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                          checked
                            ? "border-brand bg-brand text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        }
        if (field.type === "boolean") {
          return (
            <label
              key={field.name}
              className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={Boolean(val)}
                onChange={(e) => setField(field.name, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-brand"
              />
              {field.label}
            </label>
          )
        }
        const fieldId = `unified-field-${field.name}`
        if (field.type === "text" || field.type === "stringList") {
          return (
            <div key={field.name} className="space-y-1.5">
              <Label htmlFor={fieldId}>
                {field.label}
                {field.required ? " *" : ""}
              </Label>
              <Textarea
                id={fieldId}
                rows={field.type === "stringList" ? 4 : 3}
                value={String(val ?? "")}
                onChange={(e) => setField(field.name, e.target.value)}
                placeholder={field.placeholder}
              />
            </div>
          )
        }
        return (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={fieldId}>
              {field.label}
              {field.required ? " *" : ""}
            </Label>
            <Input
              id={fieldId}
              type={
                field.type === "date"
                  ? "date"
                  : field.type === "datetime"
                    ? "datetime-local"
                    : field.type === "number"
                      ? "number"
                      : field.type === "url"
                        ? "url"
                        : "text"
              }
              value={String(val ?? "")}
              onChange={(e) => setField(field.name, e.target.value)}
              placeholder={field.placeholder}
            />
          </div>
        )
      })}
    </div>
  )
}
