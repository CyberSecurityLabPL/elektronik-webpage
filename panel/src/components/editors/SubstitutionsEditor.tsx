"use client"

import { MarkdownEditor } from "@/components/MarkdownEditor"
import { PAGE_INTRO } from "@/components/PageHeader"
import { RecentDatesSkeleton, SubstitutionBodySkeleton } from "@/components/skeletons"
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Label,
} from "@/components/ui/primitives"
import { Stagger } from "@/components/ui/Stagger"
import {
  useConfirmNavigation,
  useUnsavedChangesGuard,
} from "@/components/UnsavedChangesProvider"
import {
  appendAuthorSignature,
  getDefaultSchoolDate,
  resolveInitialSignatureState,
  shiftSchoolDate,
  stripAuthorSignature,
} from "@/lib/daily-helpers"
import {
  formatPolishDate,
  formatUpdatedBy,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileText,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

interface SubstitutionRow {
  documentId: string
  date: string
  substitutions?: string | null
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
}

interface SubFormState {
  content: string
  sigEnabled: boolean
  sigValue: string
}

const DEFAULT_SUBSTITUTION_BODY = "Nieobecni nauczyciele\n\n"

export function SubstitutionsEditor({
  perms,
  authorName = "",
  isSuperAdmin = false,
  currentUserId = null,
  autoSignatureEnabled = true,
}: {
  perms: CrudPerms
  authorName?: string
  isSuperAdmin?: boolean
  currentUserId?: number | null
  autoSignatureEnabled?: boolean
}) {
  const { confirmNavigation } = useConfirmNavigation()
  const [selectedDate, setSelectedDate] = useState(() => getDefaultSchoolDate())
  const [recentDates, setRecentDates] = useState<SubstitutionRow[] | null>(
    null
  )
  const [currentDoc, setCurrentDoc] = useState<SubstitutionRow | null>(null)
  const [content, setContent] = useState(DEFAULT_SUBSTITUTION_BODY)
  const [sigEnabled, setSigEnabled] = useState(
    autoSignatureEnabled && !isSuperAdmin
  )
  const [sigValue, setSigValue] = useState(authorName)
  const [baseline, setBaseline] = useState<SubFormState>({
    content: DEFAULT_SUBSTITUTION_BODY,
    sigEnabled: autoSignatureEnabled && !isSuperAdmin,
    sigValue: authorName,
  })
  const [deletedUndo, setDeletedUndo] = useState<{
    date: string
    payload: string
    editableBody: string
    sigEnabled: boolean
    sigValue: string
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{
    type: "success" | "error" | "info"
    text: string
  } | null>(null)

  const [loadFailed, setLoadFailed] = useState(false)

  const loadSeqRef = useRef(0)

  const loadRecent = useCallback(async () => {
    const res = await panelFetch<{ results: SubstitutionRow[] }>(
      "/cm/api::substitution.substitution?page=1&pageSize=30&sort=date:DESC"
    )
    setRecentDates(res.results ?? [])
  }, [])

  const loadForDate = useCallback(
    async (date: string) => {
      const reqId = ++loadSeqRef.current
      setLoading(true)
      setMsg(null)
      setDeletedUndo(null)
      setLoadFailed(false)
      // Wpis poprzedniego dnia nie może zostać: zapis przeniósłby go na nową datę.
      setCurrentDoc(null)
      try {
        const sp = new URLSearchParams({
          page: "1",
          pageSize: "1",
          "filters[date][$eq]": date,
        })
        const res = await panelFetch<{ results: SubstitutionRow[] }>(
          `/cm/api::substitution.substitution?${sp.toString()}`
        )
        if (reqId !== loadSeqRef.current) return
        const hit = res.results?.[0] ?? null
        setCurrentDoc(hit)
        const saved = hit?.substitutions ?? ""
        const editableBody = stripAuthorSignature(saved)
        const nextContent = editableBody.trim()
          ? editableBody
          : DEFAULT_SUBSTITUTION_BODY
        const sigState = resolveInitialSignatureState({
          isNew: !hit || !saved.trim(),
          isSuperAdmin,
          existingContent: saved,
          createdById: hit?.createdBy?.id ?? null,
          currentUserId,
          currentUserName: authorName,
        })
        const nextSigEnabled =
          autoSignatureEnabled || isSuperAdmin ? sigState.enabled : false
        setContent(nextContent)
        setSigEnabled(nextSigEnabled)
        setSigValue(sigState.value)
        setBaseline({
          content: nextContent,
          sigEnabled: nextSigEnabled,
          sigValue: sigState.value,
        })
      } catch (err) {
        if (reqId !== loadSeqRef.current) return
        setLoadFailed(true)
        setMsg({
          type: "error",
          text:
            err instanceof Error ? err.message : "Błąd ładowania zastępstw.",
        })
      } finally {
        if (reqId === loadSeqRef.current) {
          setLoading(false)
        }
      }
    },
    [authorName, autoSignatureEnabled, currentUserId, isSuperAdmin]
  )

  useEffect(() => {
    loadRecent().catch(() => setRecentDates([]))
  }, [loadRecent])

  useEffect(() => {
    void loadForDate(selectedDate)
  }, [selectedDate, loadForDate])

  const canSave =
    !loading &&
    !loadFailed &&
    (currentDoc?.documentId ? perms.update : perms.create)
  const isDirty =
    !loading &&
    canSave &&
    (content !== baseline.content ||
      sigEnabled !== baseline.sigEnabled ||
      sigValue !== baseline.sigValue)

  const handleSave = useCallback(async (): Promise<boolean> => {
    setSaving(true)
    setMsg(null)
    setDeletedUndo(null)
    try {
      const fullPayload = sigEnabled
        ? appendAuthorSignature(content, isSuperAdmin ? sigValue : authorName)
        : stripAuthorSignature(content)
      if (currentDoc?.documentId) {
        const res = await panelFetch<{ data?: SubstitutionRow }>(
          `/cm/api::substitution.substitution/${currentDoc.documentId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: { date: selectedDate, substitutions: fullPayload },
              publish: false,
            }),
          }
        )
        if (res.data) setCurrentDoc(res.data)
      } else {
        const res = await panelFetch<{ data?: SubstitutionRow }>(
          "/cm/api::substitution.substitution",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: { date: selectedDate, substitutions: fullPayload },
              publish: false,
            }),
          }
        )
        setCurrentDoc(res.data ?? null)
      }
      setBaseline({ content, sigEnabled, sigValue })
      await loadRecent()
      setMsg({
        type: "success",
        text: `Zapisano zastępstwa na dzień ${selectedDate}.`,
      })
      return true
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Błąd zapisu zastępstw.",
      })
      return false
    } finally {
      setSaving(false)
    }
  }, [
    authorName,
    content,
    currentDoc?.documentId,
    isSuperAdmin,
    loadRecent,
    selectedDate,
    sigEnabled,
    sigValue,
  ])

  const handleReset = useCallback(() => {
    setContent(baseline.content)
    setSigEnabled(baseline.sigEnabled)
    setSigValue(baseline.sigValue)
    setMsg(null)
  }, [baseline])

  useUnsavedChangesGuard({
    isDirty,
    label: `Zastępstwa (${selectedDate})`,
    onSave: handleSave,
    onDiscard: handleReset,
  })

  const switchDate = (nextDate: string) => {
    if (!nextDate || nextDate === selectedDate) return
    confirmNavigation(() => setSelectedDate(nextDate))
  }

  const handleDelete = async () => {
    if (!currentDoc?.documentId) return
    if (!confirm(`Usunąć zastępstwa dla dnia ${selectedDate}?`)) return
    setSaving(true)
    const prevPayload =
      currentDoc.substitutions ??
      (sigEnabled
        ? appendAuthorSignature(content, isSuperAdmin ? sigValue : authorName)
        : stripAuthorSignature(content))
    const prevBody = content
    const prevSigEnabled = sigEnabled
    const prevSigValue = sigValue
    try {
      await panelFetch(
        `/cm/api::substitution.substitution/${currentDoc.documentId}`,
        {
          method: "DELETE",
        }
      )
      setCurrentDoc(null)
      const resetSig = autoSignatureEnabled && !isSuperAdmin
      setContent(DEFAULT_SUBSTITUTION_BODY)
      setSigEnabled(resetSig)
      setSigValue(authorName)
      setBaseline({
        content: DEFAULT_SUBSTITUTION_BODY,
        sigEnabled: resetSig,
        sigValue: authorName,
      })
      setDeletedUndo({
        date: selectedDate,
        payload: prevPayload,
        editableBody: prevBody,
        sigEnabled: prevSigEnabled,
        sigValue: prevSigValue,
      })
      await loadRecent()
      setMsg({ type: "success", text: `Usunięto wpis za ${selectedDate}.` })
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Błąd usuwania.",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUndoDelete = async () => {
    if (!deletedUndo) return
    setSaving(true)
    setMsg(null)
    try {
      const res = await panelFetch<{ data?: SubstitutionRow }>(
        "/cm/api::substitution.substitution",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: {
              date: deletedUndo.date,
              substitutions: deletedUndo.payload,
            },
            publish: false,
          }),
        }
      )
      setCurrentDoc(res.data ?? null)
      setContent(deletedUndo.editableBody)
      setSigEnabled(deletedUndo.sigEnabled)
      setSigValue(deletedUndo.sigValue)
      setBaseline({
        content: deletedUndo.editableBody,
        sigEnabled: deletedUndo.sigEnabled,
        sigValue: deletedUndo.sigValue,
      })
      setDeletedUndo(null)
      await loadRecent()
      setMsg({
        type: "success",
        text: `Przywrócono zastępstwa na dzień ${deletedUndo.date}.`,
      })
    } catch (err) {
      setMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się cofnąć usunięcia.",
      })
    } finally {
      setSaving(false)
    }
  }

  const lastEditor = formatUpdatedBy(currentDoc)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              {PAGE_INTRO.zastepstwa.title}
            </h1>
            <span
              className={
                isDirty ? "inline-flex" : "pointer-events-none invisible inline-flex"
              }
              aria-hidden={!isDirty}
            >
              <Badge variant="warning">Niezapisane zmiany</Badge>
            </span>
          </div>
          <p className="text-sm text-slate-500">
            {PAGE_INTRO.zastepstwa.description}
          </p>
          <p className="mt-0.5 h-4 truncate text-xs text-slate-400">
            {(lastEditor || currentDoc?.updatedAt) &&
              [
                lastEditor ? `Ostatnia zmiana: ${lastEditor}` : "",
                currentDoc?.updatedAt
                  ? formatPolishDate(currentDoc.updatedAt)
                  : "",
              ]
                .filter(Boolean)
                .join(" • ")}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* W trakcie ładowania przyciski zostają (nieaktywne), żeby układ nie skakał. */}
          {(canSave || (loading && (perms.create || perms.update))) && (
            <>
              <Button
                variant="ghost"
                disabled={saving || loading || !isDirty}
                onClick={handleReset}
                title="Przywróć zapisaną treść"
              >
                <RotateCcw className="h-4 w-4" /> Cofnij zmiany
              </Button>
              <Button
                variant="outline"
                disabled={saving || loading}
                onClick={() => setContent(DEFAULT_SUBSTITUTION_BODY)}
                title="Wstaw domyślny nagłówek zastępstw"
              >
                <FileText className="h-4 w-4" /> Szablon
              </Button>
              <Button
                variant="primary"
                disabled={saving || loading}
                onClick={() => void handleSave()}
              >
                <Save className="h-4 w-4" />
                {saving ? "Zapisywanie..." : "Zapisz zastępstwa"}
              </Button>
            </>
          )}
          {currentDoc?.documentId && perms.delete && (
            <Button
              variant="danger"
              disabled={saving}
              onClick={() => void handleDelete()}
            >
              <Trash2 className="h-4 w-4" /> Usuń dzień
            </Button>
          )}
        </div>
      </div>

      {msg && (
        <AlertBanner variant={msg.type}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{msg.text}</span>
            {deletedUndo && (
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => void handleUndoDelete()}
              >
                <Undo2 className="h-3.5 w-3.5" /> Cofnij usunięcie
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <Card className="space-y-4 p-4 lg:col-span-1">
          <div className="space-y-2">
            <Label htmlFor="sub-date">Wybierz datę</Label>
            <Input
              id="sub-date"
              type="date"
              value={selectedDate}
              onChange={(e) => switchDate(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-1.5">
              <Button
                size="sm"
                variant="outline"
                title="Poprzedni dzień szkolny"
                onClick={() => switchDate(shiftSchoolDate(selectedDate, -1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Poprz.
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => switchDate(getDefaultSchoolDate())}
              >
                Dziś
              </Button>
              <Button
                size="sm"
                variant="outline"
                title="Następny dzień szkolny"
                onClick={() => switchDate(shiftSchoolDate(selectedDate, 1))}
              >
                Nast. <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Ostatnie dni z wpisem
            </p>
            {recentDates === null ? (
              <RecentDatesSkeleton />
            ) : (
              <Stagger className="max-h-72 space-y-1 overflow-y-auto">
                {recentDates.map((r) => (
                  <button
                    key={r.documentId}
                    type="button"
                    onClick={() => switchDate(r.date)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm ${
                      r.date === selectedDate
                        ? "bg-brand-soft font-semibold text-brand"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {r.date}
                    </span>
                    <Badge
                      variant={r.substitutions?.trim() ? "success" : "default"}
                    >
                      {r.substitutions?.trim() ? "OK" : "Puste"}
                    </Badge>
                  </button>
                ))}
              </Stagger>
            )}
          </div>
        </Card>

        <Card className="space-y-4 p-5 lg:col-span-3">
          {loading ? (
            <SubstitutionBodySkeleton isSuperAdmin={isSuperAdmin} />
          ) : (
            <Stagger key={selectedDate} className="space-y-4">
              <MarkdownEditor
                key={selectedDate}
                label={`Treść zastępstw na ${selectedDate}`}
                value={content}
                onChange={setContent}
                placeholder="Wpisz nieobecnych nauczycieli i tabelę zastępstw..."
                minHeight={340}
              />

              {isSuperAdmin && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={sigEnabled}
                      onChange={(e) => setSigEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-brand"
                    />
                    Podpis osoby publikującej (prawy dolny róg)
                  </label>
                  {sigEnabled && (
                    <Input
                      value={sigValue}
                      onChange={(e) => setSigValue(e.target.value)}
                      placeholder="Imię i nazwisko podpisu..."
                      className="h-9 bg-white text-sm"
                    />
                  )}
                </div>
              )}
            </Stagger>
          )}
        </Card>
      </div>
    </div>
  )
}
