"use client"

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
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import { Calendar, Pencil, Plus, Trash2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

const EVENT_TYPES = ["Zawody Szkolne", "Święto", "Uroczystości"] as const

interface EventRow {
  documentId: string
  title?: string
  date?: string
  type?: string
  description?: string
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
}

function toLocal(iso?: string) {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function EventsEditor({ perms }: { perms: CrudPerms }) {
  const [rows, setRows] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<EventRow | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [date, setDate] = useState("")
  const [type, setType] = useState<string>(EVENT_TYPES[0])
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await panelFetch<{ results: EventRow[] }>(
        "/cm/api::event.event?page=1&pageSize=100&sort=date:DESC"
      )
      setRows(res.results ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania wydarzeń.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setTitle("")
    setDate("")
    setType(EVENT_TYPES[0])
    setDescription("")
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (row: EventRow) => {
    setEditing(row)
    setTitle(row.title ?? "")
    setDate(toLocal(row.date))
    setType(row.type || EVENT_TYPES[0])
    setDescription(row.description ?? "")
    setError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setError(null)
  }

  const handleSave = async (publish: boolean) => {
    if (!title.trim()) {
      setError("Nazwa wydarzenia jest wymagana.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const data: Record<string, unknown> = {
        title: title.trim(),
        type,
        description: description.trim(),
        date: date ? new Date(date).toISOString() : null,
      }

      if (editing) {
        await panelFetch(`/cm/api::event.event/${editing.documentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: publish && perms.publish }),
        })
      } else {
        await panelFetch("/cm/api::event.event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: publish && perms.publish }),
        })
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu wydarzenia.")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (row: EventRow) => {
    if (!confirm(`Usunąć wydarzenie „${row.title}”?`)) return
    try {
      await panelFetch(`/cm/api::event.event/${row.documentId}`, {
        method: "DELETE",
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.")
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Wydarzenia</h1>
            <Badge variant="info">Kalendarz / Aplikacja</Badge>
          </div>
          <p className="text-sm text-slate-500">
            Zawody szkolne, święta i uroczystości.
          </p>
        </div>
        {perms.create && (
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Dodaj wydarzenie
          </Button>
        )}
      </div>

      {error && !modalOpen && <AlertBanner variant="error">{error}</AlertBanner>}

      <Card className="overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Ładowanie...</p>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Brak zapisanych wydarzeń.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => {
              const badge = getPublishBadgeInfo(row, "n")
              const editor = formatUpdatedBy(row)
              return (
                <li
                  key={row.documentId}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{row.title}</p>
                      {row.type && <Badge variant="info">{row.type}</Badge>}
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatPolishDate(row.date)}
                    </span>
                    {editor && (
                      <span className="text-slate-400">
                        • Zmienił(a): {editor}
                      </span>
                    )}
                  </p>
                  {row.description && (
                    <p className="mt-1 text-sm text-slate-600">
                      {row.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {perms.update && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(row)}
                      title="Edytuj"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {perms.delete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void handleDelete(row)}
                      title="Usuń"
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

      <Modal
        open={modalOpen}
        onClose={closeModal}
        persistent
        title={editing ? "Edytuj wydarzenie" : "Nowe wydarzenie"}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nazwa wydarzenia *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="np. Dzień Otwarty Szkoły"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Data i godzina</Label>
              <Input
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kategoria</Label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Opis (opcjonalne)</Label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={closeModal}>
              Anuluj
            </Button>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void handleSave(false)}
            >
              Zapisz szkic
            </Button>
            {perms.publish && (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave(true)}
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
