"use client"

import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
} from "@/components/ui/primitives"
import { fromStrapiTime, toStrapiTime } from "@/lib/formatters"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import {
  Bell,
  Clock,
  Copy,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react"
import { useCallback, useEffect, useState } from "react"

interface LessonRow {
  startDate: string
  endDate: string
}

interface BellDoc {
  documentId: string
  title?: string
  lessons?: LessonRow[]
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
}

/** Schemat Strapi wymaga dokładnie tylu lekcji w rozkładzie. */
const LESSON_COUNT = 10
const STANDARD_BREAKS = [10, 10, 10, 15, 10, 10, 5]
const SHORT_BREAKS = [5, 5, 5, 10, 5, 5, 5]

function validateLessons(lessons: LessonRow[]): string | null {
  if (lessons.length !== LESSON_COUNT) {
    return `Rozkład musi mieć dokładnie ${LESSON_COUNT} lekcji (teraz ${lessons.length}).`
  }
  let prevEnd = -1
  for (const [idx, lesson] of lessons.entries()) {
    const start = parseMinutes(lesson.startDate)
    const end = parseMinutes(lesson.endDate)
    if (start === null || end === null) {
      return `Lekcja ${idx + 1}: wpisz godzinę rozpoczęcia i zakończenia.`
    }
    if (end <= start) {
      return `Lekcja ${idx + 1}: koniec musi być później niż początek.`
    }
    if (start < prevEnd) {
      return `Lekcja ${idx + 1} zaczyna się przed końcem poprzedniej.`
    }
    prevEnd = end
  }
  return null
}

function parseMinutes(hhmm: string): number | null {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

function formatMinutes(total: number): string {
  const clamped = ((total % 1440) + 1440) % 1440
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function generateSchedule(
  startTime: string,
  lessonMin: number,
  breaks: number[],
  count: number
): LessonRow[] {
  let cursor = parseMinutes(startTime) ?? 480
  const rows: LessonRow[] = []
  for (let i = 0; i < count; i++) {
    const start = formatMinutes(cursor)
    const end = formatMinutes(cursor + lessonMin)
    rows.push({ startDate: start, endDate: end })
    const brk = breaks[i] ?? breaks[breaks.length - 1] ?? 10
    cursor += lessonMin + brk
  }
  return rows
}

export function BellsEditor({ perms }: { perms: CrudPerms }) {
  const [bells, setBells] = useState<BellDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [editing, setEditing] = useState<BellDoc | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [lessons, setLessons] = useState<LessonRow[]>([])
  const [defaultLessonMin, setDefaultLessonMin] = useState(45)
  const [defaultBreakMin, setDefaultBreakMin] = useState(10)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await panelFetch<{ results: BellDoc[] }>(
        "/cm/api::bell.bell?page=1&pageSize=50"
      )
      setBells(res.results ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania dzwonków.")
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
    setDefaultLessonMin(45)
    setDefaultBreakMin(10)
    setLessons(generateSchedule("08:00", 45, STANDARD_BREAKS, LESSON_COUNT))
    setError(null)
    setModalOpen(true)
  }

  const openDuplicate = (b: BellDoc) => {
    setEditing(null)
    setTitle(`${b.title ?? "Rozkład"} (kopia)`)
    setLessons(
      (b.lessons ?? []).map((l) => ({
        startDate: fromStrapiTime(l.startDate),
        endDate: fromStrapiTime(l.endDate),
      }))
    )
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (b: BellDoc) => {
    setEditing(b)
    setTitle(b.title ?? "")
    const mapped = (b.lessons ?? []).map((l) => ({
      startDate: fromStrapiTime(l.startDate),
      endDate: fromStrapiTime(l.endDate),
    }))
    if (mapped[0]) {
      const s = parseMinutes(mapped[0].startDate)
      const e = parseMinutes(mapped[0].endDate)
      if (s !== null && e !== null && e > s) {
        setDefaultLessonMin(e - s)
      }
    }
    setLessons(mapped)
    setError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setError(null)
  }

  const addNextLesson = () => {
    setLessons((prev) => {
      if (prev.length === 0) {
        return [
          {
            startDate: "08:00",
            endDate: formatMinutes(480 + defaultLessonMin),
          },
        ]
      }
      const last = prev[prev.length - 1]
      const lastEnd = parseMinutes(last.endDate) ?? 480
      const nextStart = lastEnd + defaultBreakMin
      const nextEnd = nextStart + defaultLessonMin
      return [
        ...prev,
        {
          startDate: formatMinutes(nextStart),
          endDate: formatMinutes(nextEnd),
        },
      ]
    })
  }

  const updateStartAutoEnd = (idx: number, newStart: string) => {
    setLessons((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row
        const oldStart = parseMinutes(row.startDate)
        const oldEnd = parseMinutes(row.endDate)
        const duration =
          oldStart !== null && oldEnd !== null && oldEnd > oldStart
            ? oldEnd - oldStart
            : defaultLessonMin
        const parsedNew = parseMinutes(newStart)
        return {
          startDate: newStart,
          endDate:
            parsedNew !== null
              ? formatMinutes(parsedNew + duration)
              : row.endDate,
        }
      })
    )
  }

  const setBreakAfter = (idx: number, breakMin: number) => {
    setLessons((prev) => {
      if (idx < 0 || idx >= prev.length - 1) return prev
      const copy = [...prev]
      const initialCursor = parseMinutes(copy[idx].endDate)
      if (initialCursor === null) return prev
      let cursor: number = initialCursor
      for (let i = idx + 1; i < copy.length; i++) {
        const prevStart = parseMinutes(copy[i].startDate)
        const prevEnd = parseMinutes(copy[i].endDate)
        const dur =
          prevStart !== null && prevEnd !== null && prevEnd > prevStart
            ? prevEnd - prevStart
            : defaultLessonMin
        const gap =
          i === idx + 1
            ? breakMin
            : (() => {
                const a = parseMinutes(prev[i - 1].endDate)
                const b = parseMinutes(prev[i].startDate)
                return a !== null && b !== null && b >= a
                  ? b - a
                  : defaultBreakMin
              })()
        const nextStart = cursor + gap
        const nextEnd = nextStart + dur
        copy[i] = {
          startDate: formatMinutes(nextStart),
          endDate: formatMinutes(nextEnd),
        }
        cursor = nextEnd
      }
      return copy
    })
  }

  const applyLessonDurationAll = (lessonMin: number) => {
    setDefaultLessonMin(lessonMin)
    setLessons((prev) => {
      if (prev.length === 0) return prev
      const breaks = prev.slice(0, -1).map((row, idx) => {
        const e = parseMinutes(row.endDate)
        const nextS = parseMinutes(prev[idx + 1].startDate)
        return e !== null && nextS !== null && nextS >= e
          ? nextS - e
          : defaultBreakMin
      })
      return generateSchedule(
        prev[0].startDate || "08:00",
        lessonMin,
        breaks,
        prev.length
      )
    })
  }

  const handleSave = async (publish: boolean) => {
    if (!title.trim()) {
      setError("Podaj nazwę rozkładu dzwonków.")
      return
    }
    const lessonsError = validateLessons(lessons)
    if (lessonsError) {
      setError(lessonsError)
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const data = {
        title: title.trim(),
        lessons: lessons.map((l) => ({
          startDate: toStrapiTime(l.startDate),
          endDate: toStrapiTime(l.endDate),
        })),
      }
      if (editing) {
        await panelFetch(`/cm/api::bell.bell/${editing.documentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: publish && perms.publish }),
        })
      } else {
        await panelFetch("/cm/api::bell.bell", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, publish: publish && perms.publish }),
        })
      }
      setModalOpen(false)
      await load()
      setNotice("Zapisano rozkład dzwonków.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu dzwonków.")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (b: BellDoc) => {
    if (!confirm(`Usunąć rozkład dzwonków „${b.title}”?`)) return
    try {
      await panelFetch(`/cm/api::bell.bell/${b.documentId}`, {
        method: "DELETE",
      })
      await load()
      setNotice("Usunięto rozkład dzwonków.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.")
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dzwonki</h1>
          <p className="text-sm text-slate-500">
            Rozkłady godzin lekcyjnych (np. podstawowe 45 min, skrócone 30 min).
          </p>
        </div>
        {perms.create && (
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nowy rozkład dzwonków
          </Button>
        )}
      </div>

      {error && !modalOpen && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Ładowanie...</p>
      ) : bells.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Brak zapisanych rozkładów dzwonków.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bells.map((b) => {
            const badge = getPublishBadgeInfo(b)
            const editor = formatUpdatedBy(b)
            const rows = b.lessons ?? []
            return (
              <Card key={b.documentId} className="overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Bell className="h-4 w-4 text-brand" />
                      <h2 className="font-semibold text-slate-900">{b.title}</h2>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    {(editor || b.updatedAt) && (
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {[
                          editor ? `Ostatnia zmiana: ${editor}` : "",
                          b.updatedAt ? formatPolishDate(b.updatedAt) : "",
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {perms.create && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Duplikuj rozkład"
                        onClick={() => openDuplicate(b)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                    {perms.update && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Edytuj"
                        onClick={() => openEdit(b)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {perms.delete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Usuń"
                        onClick={() => void handleDelete(b)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                </div>
                <ol className="divide-y divide-slate-100 px-5 py-2 text-sm text-slate-700">
                  {rows.map((l, idx) => {
                    const s = fromStrapiTime(l.startDate)
                    const e = fromStrapiTime(l.endDate)
                    const nextS = rows[idx + 1]
                      ? fromStrapiTime(rows[idx + 1].startDate)
                      : null
                    const eMin = parseMinutes(e)
                    const nextMin = nextS ? parseMinutes(nextS) : null
                    const brk =
                      eMin !== null && nextMin !== null ? nextMin - eMin : null

                    return (
                      <li
                        key={idx}
                        className="flex items-center justify-between py-2"
                      >
                        <span className="text-slate-500">Lekcja {idx + 1}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-slate-900">
                            {s} – {e}
                          </span>
                          {brk !== null && brk >= 0 && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">
                              +{brk}m
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        persistent
        title={editing ? "Edytuj rozkład dzwonków" : "Nowy rozkład dzwonków"}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nazwa rozkładu *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="np. Podstawowe (45 min) lub Skrócone (30 min)"
            />
          </div>

          {/* Quick generator & defaults toolbar */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-brand" />
                Szybkie generowanie i ustawienia
              </span>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDefaultLessonMin(45)
                    setDefaultBreakMin(10)
                    setLessons(
                      generateSchedule(
                        "08:00",
                        45,
                        STANDARD_BREAKS,
                        LESSON_COUNT
                      )
                    )
                  }}
                >
                  Standardowe 45 min
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDefaultLessonMin(30)
                    setDefaultBreakMin(5)
                    setLessons(
                      generateSchedule("08:00", 30, SHORT_BREAKS, LESSON_COUNT)
                    )
                  }}
                >
                  Skrócone 30 min
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>Długość lekcji:</span>
                {[30, 40, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => applyLessonDurationAll(m)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition ${
                      defaultLessonMin === m
                        ? "bg-brand text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span>Domyślna przerwa:</span>
                {[5, 10, 15].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDefaultBreakMin(m)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition ${
                      defaultBreakMin === m
                        ? "bg-slate-800 text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Lessons list with live duration + break adjusters */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>
                Godziny lekcji ({lessons.length} z {LESSON_COUNT})
              </Label>
              <Button
                size="sm"
                variant="outline"
                disabled={lessons.length >= LESSON_COUNT}
                onClick={addNextLesson}
              >
                <Plus className="h-3.5 w-3.5" /> Dodaj kolejną lekcję (auto)
              </Button>
            </div>

            <div className="max-h-[42vh] space-y-1 overflow-y-auto pr-1">
              {lessons.map((l, idx) => {
                const sMin = parseMinutes(l.startDate)
                const eMin = parseMinutes(l.endDate)
                const dur =
                  sMin !== null && eMin !== null ? eMin - sMin : null
                const nextS =
                  idx < lessons.length - 1
                    ? parseMinutes(lessons[idx + 1].startDate)
                    : null
                const breakMin =
                  eMin !== null && nextS !== null ? nextS - eMin : null

                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <span className="w-16 text-xs font-semibold text-slate-500">
                        Lekcja {idx + 1}
                      </span>
                      <Input
                        type="time"
                        value={l.startDate}
                        onChange={(e) =>
                          updateStartAutoEnd(idx, e.target.value)
                        }
                        className="h-8 w-32 font-mono text-sm"
                      />
                      <span className="text-slate-400">–</span>
                      <Input
                        type="time"
                        value={l.endDate}
                        onChange={(e) =>
                          setLessons((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, endDate: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 w-32 font-mono text-sm"
                      />
                      {dur !== null && (
                        <Badge variant={dur > 0 ? "default" : "danger"}>
                          {dur > 0 ? `${dur} min` : "Błąd godzin"}
                        </Badge>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="ml-auto"
                        title="Usuń lekcję"
                        onClick={() =>
                          setLessons((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>

                    {idx < lessons.length - 1 && (
                      <div className="flex items-center justify-between px-4 py-0.5 text-[11px] text-slate-500">
                        <span
                          className={
                            breakMin !== null && breakMin < 0
                              ? "font-semibold text-red-600"
                              : ""
                          }
                        >
                          {breakMin === null
                            ? "Przerwa"
                            : breakMin < 0
                              ? `Nakładają się o ${Math.abs(breakMin)} min!`
                              : `Przerwa: ${breakMin} min`}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">Ustaw przerwę:</span>
                          {[5, 10, 15, 20].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setBreakAfter(idx, m)}
                              className={`cursor-pointer rounded px-1.5 py-0.5 transition ${
                                breakMin === m
                                  ? "bg-brand-soft font-semibold text-brand"
                                  : "hover:bg-slate-200/70"
                              }`}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={closeModal}>
              Anuluj
            </Button>
            {perms.publish ? (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave(true)}
              >
                Zapisz rozkład
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave(false)}
              >
                Zapisz szkic
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
