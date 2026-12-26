"use client"

import { MarkdownEditor } from "@/components/MarkdownEditor"
import { MediaField, type MediaValue } from "@/components/MediaField"
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Textarea,
} from "@/components/ui/primitives"
import type { DynamicFieldSpec, SchemaAnalysis } from "@/lib/dynamic-schema"
import { fromStrapiTime, toStrapiTime } from "@/lib/formatters"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import { ExternalLink, Pencil, Plus, Save, Trash2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

type RecordRow = Record<string, unknown> & {
  documentId: string
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
}

function initValues(
  fields: DynamicFieldSpec[],
  row?: Record<string, unknown> | null
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    const raw = row?.[f.name]
    if (f.kind === "boolean") out[f.name] = Boolean(raw)
    else if (f.kind === "media") {
      out[f.name] =
        raw && typeof raw === "object" && "id" in raw
          ? (raw as MediaValue)
          : null
    } else if (f.kind === "time") {
      out[f.name] = fromStrapiTime(typeof raw === "string" ? raw : "")
    } else if (f.kind === "date" && typeof raw === "string") {
      out[f.name] = raw.slice(0, 10)
    } else if (f.kind === "datetime" && typeof raw === "string") {
      const d = new Date(raw)
      if (!Number.isNaN(d.getTime())) {
        const p = (n: number) => String(n).padStart(2, "0")
        out[f.name] = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
      } else out[f.name] = ""
    } else if (f.kind === "json") {
      out[f.name] = raw ? JSON.stringify(raw, null, 2) : ""
    } else {
      out[f.name] = raw !== undefined && raw !== null ? String(raw) : ""
    }
  }
  return out
}

function serializeValues(
  fields: DynamicFieldSpec[],
  values: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    const val = values[f.name]
    if (f.kind === "boolean") out[f.name] = Boolean(val)
    else if (f.kind === "media") {
      if (f.multiple) continue
      const m = val as MediaValue | null
      out[f.name] = m ? m.id : null
    } else if (f.kind === "number") {
      const s = String(val ?? "").trim()
      if (s === "") {
        out[f.name] = null
      } else {
        const n = Number(s)
        out[f.name] = Number.isFinite(n) ? n : null
      }
    } else if (f.kind === "time") {
      const s = String(val ?? "").trim()
      out[f.name] = s ? toStrapiTime(s) : null
    } else if (f.kind === "datetime") {
      const s = String(val ?? "").trim()
      out[f.name] = s ? new Date(s).toISOString() : null
    } else if (f.kind === "date") {
      const s = String(val ?? "").trim()
      out[f.name] = s || null
    } else if (f.kind === "json") {
      const s = String(val ?? "").trim()
      if (!s) {
        out[f.name] = null
      } else {
        try {
          out[f.name] = JSON.parse(s)
        } catch {
          throw new Error(`Nieprawidłowy format JSON w polu „${f.label}”.`)
        }
      }
    } else if (["enumeration", "email", "uid"].includes(f.kind)) {
      // Pusty tekst nie przechodzi walidacji tych typów w Strapi.
      out[f.name] = String(val ?? "").trim() || null
    } else {
      out[f.name] = String(val ?? "").trim()
    }
  }
  return out
}

function DynamicFields({
  fields,
  values,
  onChange,
}: {
  fields: DynamicFieldSpec[]
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
}) {
  const set = (name: string, val: unknown) =>
    onChange({ ...values, [name]: val })

  return (
    <div className="space-y-4">
      {fields.map((f) => {
        const val = values[f.name]
        if (f.kind === "richtext") {
          return (
            <MarkdownEditor
              key={f.name}
              label={f.label}
              value={String(val ?? "")}
              onChange={(next) => set(f.name, next)}
              minHeight={200}
            />
          )
        }
        if (f.kind === "media") {
          return (
            <MediaField
              key={f.name}
              label={f.label}
              value={(val as MediaValue | null) ?? null}
              onChange={(next) => set(f.name, next)}
              accept="image/*,.pdf,.doc,.docx"
            />
          )
        }
        if (f.kind === "boolean") {
          return (
            <label
              key={f.name}
              className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={Boolean(val)}
                onChange={(e) => set(f.name, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-brand"
              />
              {f.label}
            </label>
          )
        }
        if (f.kind === "enumeration" && f.enumValues) {
          return (
            <div key={f.name} className="space-y-1.5">
              <Label>{f.label}</Label>
              <select
                value={String(val ?? "")}
                onChange={(e) => set(f.name, e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Wybierz...</option>
                {f.enumValues.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )
        }
        if (f.kind === "text" || f.kind === "json") {
          return (
            <div key={f.name} className="space-y-1.5">
              <Label>
                {f.label}
                {f.required ? " *" : ""}
              </Label>
              <Textarea
                rows={4}
                value={String(val ?? "")}
                onChange={(e) => set(f.name, e.target.value)}
              />
            </div>
          )
        }
        return (
          <div key={f.name} className="space-y-1.5">
            <Label>
              {f.label}
              {f.required ? " *" : ""}
            </Label>
            <Input
              type={
                f.kind === "number"
                  ? "number"
                  : f.kind === "email"
                    ? "email"
                    : f.kind === "date"
                      ? "date"
                      : f.kind === "datetime"
                        ? "datetime-local"
                        : f.kind === "time"
                          ? "time"
                          : "text"
              }
              value={String(val ?? "")}
              onChange={(e) => set(f.name, e.target.value)}
            />
          </div>
        )
      })}
    </div>
  )
}

export function DynamicSchemaEditor({
  schema,
  perms,
  strapiAdminUrl,
}: {
  schema: SchemaAnalysis
  perms: CrudPerms
  strapiAdminUrl: string
}) {
  const [rows, setRows] = useState<RecordRow[]>([])
  const [singleValues, setSingleValues] = useState<Record<string, unknown>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [editing, setEditing] = useState<RecordRow | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [formValues, setFormValues] = useState<Record<string, unknown>>({})

  const load = useCallback(async () => {
    if (schema.hasDynamicZone) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (schema.kind === "singleType") {
        const res = await panelFetch<{ data: Record<string, unknown> | null }>(
          `/single/${schema.uid}`
        )
        setSingleValues(initValues(schema.fields, res.data))
      } else {
        const res = await panelFetch<{ results: RecordRow[] }>(
          `/cm/${schema.uid}?page=1&pageSize=100`
        )
        setRows(res.results ?? [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania danych.")
    } finally {
      setLoading(false)
    }
  }, [schema])

  useEffect(() => {
    void load()
  }, [load])

  if (schema.hasDynamicZone) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-slate-900">
          {schema.displayName}
        </h1>
        <Card className="space-y-4 p-6">
          <AlertBanner variant="info">
            Ten typ treści wykorzystuje złożony układ bloków (Dynamic Zone).
            Edycja jego sekcji odbywa się bezpośrednio w panelu Strapi.
          </AlertBanner>
          <a
            href={`${strapiAdminUrl}/content-manager/${schema.kind === "singleType" ? "single-types" : "collection-types"}/${schema.uid}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Otwórz w Strapi Admin <ExternalLink className="h-4 w-4" />
          </a>
        </Card>
      </div>
    )
  }

  const handleSaveSingle = async (publish: boolean) => {
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const data = serializeValues(schema.fields, singleValues)
      await panelFetch(`/single/${schema.uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data,
          publish: publish && schema.draftAndPublish && perms.publish,
        }),
      })
      setNotice("Zapisano zmiany.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu.")
    } finally {
      setSaving(false)
    }
  }

  const openCreate = () => {
    setEditing(null)
    setFormValues(initValues(schema.fields, null))
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (row: RecordRow) => {
    setEditing(row)
    setFormValues(initValues(schema.fields, row))
    setError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setError(null)
  }

  const handleSaveRow = async (publish: boolean) => {
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const data = serializeValues(schema.fields, formValues)
      const pub = publish && schema.draftAndPublish && perms.publish
      if (editing) {
        await panelFetch(`/cm/${schema.uid}/${editing.documentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: pub }),
        })
      } else {
        await panelFetch(`/cm/${schema.uid}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: pub }),
        })
      }
      setModalOpen(false)
      setNotice("Zapisano wpis.")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu.")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRow = async (row: RecordRow) => {
    const lbl = String(row[schema.primaryField] ?? row.documentId)
    if (!confirm(`Usunąć wpis „${lbl}”?`)) return
    try {
      await panelFetch(`/cm/${schema.uid}/${row.documentId}`, {
        method: "DELETE",
      })
      setNotice("Usunięto wpis.")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.")
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {schema.displayName}
          </h1>
          <p className="text-xs text-slate-400">{schema.uid}</p>
        </div>
        {schema.kind === "collectionType" && perms.create && (
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Dodaj wpis
          </Button>
        )}
      </div>

      {schema.uid === "api::question.question" && (
        <AlertBanner variant="info">
          Pytania (FAQ) pojawiają się na stronie głównej po podpięciu ich w
          bloku FAQ strony głównej w Strapi.
        </AlertBanner>
      )}
      {schema.uid === "api::sponsor.sponsor" && (
        <AlertBanner variant="info">
          Lista sponsorów na obecnej stronie jest statyczna — ta kolekcja nie
          zmienia automatycznie karuzeli na stronie głównej.
        </AlertBanner>
      )}

      {error && !modalOpen && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Ładowanie...</p>
      ) : schema.kind === "singleType" ? (
        <Card className="space-y-5 p-6">
          <DynamicFields
            fields={schema.fields}
            values={singleValues}
            onChange={setSingleValues}
          />
          <div className="flex gap-2">
            {(perms.update || perms.create) && (
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => void handleSaveSingle(false)}
              >
                <Save className="h-4 w-4" /> Zapisz
              </Button>
            )}
            {schema.draftAndPublish && perms.publish && (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSaveSingle(true)}
              >
                Zapisz i opublikuj
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Brak wpisów.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((row) => {
                const editor = formatUpdatedBy(row)
                return (
                  <li
                    key={row.documentId}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {String(row[schema.primaryField] ?? row.documentId)}
                      </p>
                      {(editor || row.updatedAt) && (
                        <p className="text-[11px] text-slate-400">
                          {[
                            editor ? `Zmienił(a): ${editor}` : "",
                            row.updatedAt ? formatPolishDate(row.updatedAt) : "",
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      )}
                    </div>
                  <div className="flex items-center gap-2">
                    {schema.draftAndPublish && (() => {
                      const b = getPublishBadgeInfo(row)
                      return <Badge variant={b.variant}>{b.label}</Badge>
                    })()}
                    {perms.update && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(row)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {perms.delete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDeleteRow(row)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        persistent
        title={editing ? "Edycja wpisu" : "Nowy wpis"}
      >
        <div className="space-y-5">
          <DynamicFields
            fields={schema.fields}
            values={formValues}
            onChange={setFormValues}
          />
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={closeModal}>
              Anuluj
            </Button>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void handleSaveRow(false)}
            >
              {schema.draftAndPublish ? "Zapisz szkic" : "Zapisz"}
            </Button>
            {schema.draftAndPublish && perms.publish && (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSaveRow(true)}
              >
                Zapisz i opublikuj
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
