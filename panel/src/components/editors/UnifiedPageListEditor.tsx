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
import { getPublishStatus, panelFetch } from "@/lib/panel-client"
import type { UnifiedFlatSectionConfig } from "@/lib/sections"
import type {
  RelationOption,
  UnifiedCapabilities,
  UnifiedRecord,
} from "@/lib/unified-relations"
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Unlink,
} from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import {
  extractInitialFormValues,
  serializeFormValues,
  UnifiedFieldsForm,
} from "./UnifiedFieldsForm"
import { UnifiedItemPreview } from "./UnifiedItemPreview"

interface FlatStatePayload {
  page: UnifiedRecord | null
  items: UnifiedRecord[]
  unassigned: UnifiedRecord[]
  relationOptions?: Record<string, RelationOption[]>
  capabilities: UnifiedCapabilities
}

function reorderArray<T>(arr: T[], fromIdx: number, toIdx: number): T[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= arr.length || toIdx >= arr.length) {
    return arr
  }
  const copy = [...arr]
  const [moved] = copy.splice(fromIdx, 1)
  copy.splice(toIdx, 0, moved)
  return copy
}

export function UnifiedPageListEditor({
  config,
}: {
  config: UnifiedFlatSectionConfig
}) {
  const [state, setState] = useState<FlatStatePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [partialRetry, setPartialRetry] = useState<{
    message: string
    item: { id: number; documentId: string }
  } | null>(null)
  const [undoUnlink, setUndoUnlink] = useState<{
    item: { id: number; documentId: string }
    itemLabel: string
    prevOrder: Array<{ id: number; documentId: string }>
  } | null>(null)

  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)

  const [itemModal, setItemModal] = useState<{
    mode: "create" | "edit"
    item?: UnifiedRecord
  } | null>(null)
  const [formValues, setFormValues] = useState<Record<string, unknown>>({})

  const [showUnassigned, setShowUnassigned] = useState(false)
  const [showPageSettings, setShowPageSettings] = useState(false)
  const [pageHeading, setPageHeading] = useState("")
  const [pageDesc, setPageDesc] = useState("")
  const [extraPageVals, setExtraPageVals] = useState<Record<string, string>>({})

  const load = useCallback(async (keepError = false) => {
    setLoading(true)
    if (!keepError) setError(null)
    try {
      const data = await panelFetch<FlatStatePayload>(`/unified/${config.key}`)
      setState(data)
      if (data.page) {
        setPageHeading(String(data.page.heading ?? ""))
        setPageDesc(String(data.page.description ?? ""))
        const extras: Record<string, string> = {}
        for (const f of config.extraPageFields ?? []) {
          extras[f.name] = String(data.page[f.name] ?? "")
        }
        setExtraPageVals(extras)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania sekcji.")
    } finally {
      setLoading(false)
    }
  }, [config.extraPageFields, config.key])

  useEffect(() => {
    void load()
  }, [load])

  const runAction = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    setUndoUnlink(null)
    try {
      return await panelFetch<{
        ok?: boolean
        savedItem?: UnifiedRecord
        linkError?: string
      }>(`/unified/${config.key}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operacja nie powiodła się.")
      return null
    } finally {
      setBusy(false)
    }
  }

  const pageIsDraft = Boolean(
    state?.page?.documentId && getPublishStatus(state.page) === "draft"
  )

  const closeItemModal = () => {
    setItemModal(null)
    setError(null)
  }

  const openCreate = () => {
    setError(null)
    setFormValues(extractInitialFormValues(config.fields, null))
    setItemModal({ mode: "create" })
  }

  const openEdit = (item: UnifiedRecord) => {
    setError(null)
    setFormValues(extractInitialFormValues(config.fields, item))
    setItemModal({ mode: "edit", item })
  }

  const handleSaveItem = async (publish: boolean) => {
    if (!itemModal) return
    for (const f of config.fields) {
      if (f.required && !String(formValues[f.name] ?? "").trim()) {
        setError(`Pole „${f.label}” jest wymagane.`)
        return
      }
    }
    const serialized = serializeFormValues(config.fields, formValues)

    if (itemModal.mode === "create") {
      const res = await runAction({
        action: "create-item",
        data: serialized,
        publish,
      })
      if (res) {
        setItemModal(null)
        await load()
        if (res.linkError && res.savedItem) {
          setPartialRetry({
            message: res.linkError,
            item: {
              id: res.savedItem.id,
              documentId: res.savedItem.documentId,
            },
          })
        } else {
          setNotice("Dodano wpis na stronę.")
        }
      }
    } else if (itemModal.item) {
      const res = await runAction({
        action: "update-item",
        documentId: itemModal.item.documentId,
        data: serialized,
        publish,
      })
      if (res) {
        setItemModal(null)
        await load()
        setNotice("Zapisano zmiany.")
      }
    }
  }

  const handleReorder = async (fromIdx: number, toIdx: number) => {
    if (!state || fromIdx === toIdx) return
    const next = reorderArray(state.items, fromIdx, toIdx)
    if (next === state.items) return
    const prevItems = state.items
    setState({ ...state, items: next })
    const res = await runAction({
      action: "reorder-items",
      ordered: next.map((i) => ({ id: i.id, documentId: i.documentId })),
    })
    if (res) {
      setNotice("Zmieniono kolejność wpisów.")
    } else {
      setState((cur) => (cur ? { ...cur, items: prevItems } : cur))
      await load(true)
    }
  }

  const handleUnlink = async (item: UnifiedRecord) => {
    const itemLabel = String(item[config.itemPrimaryField] ?? "Wpis")
    const prevOrder = (state?.items ?? []).map((i) => ({
      id: i.id,
      documentId: i.documentId,
    }))
    const res = await runAction({
      action: "unlink-item",
      item: { id: item.id, documentId: item.documentId },
    })
    if (res) {
      await load()
      setUndoUnlink({
        item: { id: item.id, documentId: item.documentId },
        itemLabel,
        prevOrder,
      })
    }
  }

  const handleUndoUnlink = async () => {
    if (!undoUnlink) return
    const res = await runAction({
      action: "reorder-items",
      ordered: undoUnlink.prevOrder,
    })
    if (res) {
      setUndoUnlink(null)
      await load()
      setNotice("Przywrócono wpis na poprzednie miejsce.")
    }
  }

  const handleDelete = async (item: UnifiedRecord) => {
    const lbl = String(item[config.itemPrimaryField] ?? "ten wpis")
    if (!confirm(`Czy na pewno trwale usunąć „${lbl}”?`)) return
    const res = await runAction({
      action: "delete-item",
      documentId: item.documentId,
    })
    if (res) {
      await load()
      setNotice("Trwale usunięto wpis.")
    }
  }

  const handleAttach = async (item: { id: number; documentId: string }) => {
    const res = await runAction({ action: "attach-unassigned", item })
    if (res) {
      setPartialRetry(null)
      setUndoUnlink(null)
      await load()
      setNotice("Przypięto wpis na stronę.")
    }
  }

  const handleSavePageSettings = async (publish = false) => {
    const data: Record<string, unknown> = {
      heading: pageHeading.trim(),
      description: pageDesc.trim(),
      ...extraPageVals,
    }
    const res = await runAction({
      action: "update-page-settings",
      data,
      publish: publish || !pageIsDraft,
    })
    if (res) {
      await load()
      setNotice(
        publish
          ? "Opublikowano stronę."
          : pageIsDraft
            ? "Zapisano ustawienia. Strona nadal nie jest opublikowana."
            : "Zapisano ustawienia strony."
      )
    }
  }

  if (loading && !state) {
    return <p className="py-12 text-center text-sm text-slate-500">Ładowanie...</p>
  }

  const caps = state?.capabilities

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{config.label}</h1>
          <p className="text-sm text-slate-500">
            Przeciągaj za uchwyt (sześć kropek) po lewej stronie, aby zmieniać
            kolejność wpisów na stronie.
          </p>
        </div>
        {caps?.canCreateItem && (
          <Button variant="primary" disabled={busy} onClick={openCreate}>
            <Plus className="h-4 w-4" /> Dodaj {config.itemLabelSingular}
          </Button>
        )}
      </div>

      {caps && !caps.canCreateItem && caps.canEditPage && (
        <AlertBanner variant="info">
          Twoja rola pozwala edytować ustawienia strony, ale nie ma uprawnień do
          tworzenia pojedynczych wpisów w Strapi.
        </AlertBanner>
      )}

      {caps?.canEditPage && (
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowPageSettings((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-left text-sm font-semibold text-slate-700"
          >
            <span className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-brand" />
              Ustawienia strony (nagłówek, opis
              {config.extraPageFields?.length ? ", dane dodatkowe" : ""})
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showPageSettings ? "rotate-180" : ""}`}
            />
          </button>

          {showPageSettings && (
            <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
              <div className="space-y-1">
                <Label>Nagłówek strony</Label>
                <Input
                  value={pageHeading}
                  onChange={(e) => setPageHeading(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Opis pod nagłówkiem (opcjonalne)</Label>
                <Textarea
                  rows={3}
                  value={pageDesc}
                  onChange={(e) => setPageDesc(e.target.value)}
                />
              </div>
              {(config.extraPageFields ?? []).map((f) => (
                <div key={f.name} className="space-y-1">
                  <Label>{f.label}</Label>
                  <Input
                    value={extraPageVals[f.name] ?? ""}
                    onChange={(e) =>
                      setExtraPageVals((prev) => ({
                        ...prev,
                        [f.name]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void handleSavePageSettings(false)}
              >
                <Save className="h-4 w-4" /> Zapisz ustawienia
              </Button>
            </div>
          )}
        </Card>
      )}

      {pageIsDraft && (
        <AlertBanner variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Ta strona nie jest opublikowana, więc zmiany nie są widoczne dla
              odwiedzających.
            </span>
            {caps?.canEditPage && caps.canPublishPage && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void handleSavePageSettings(true)}
              >
                <Send className="h-3.5 w-3.5" /> Opublikuj stronę
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      {error && !itemModal && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {undoUnlink && (
        <AlertBanner variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Odpięto <strong>„{undoUnlink.itemLabel}”</strong> ze strony
              (trafił do „Nieprzypisane”).
            </span>
            <div className="flex items-center gap-2">
              {caps?.canAttachItems && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleUndoUnlink()}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Cofnij odpięcie
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setUndoUnlink(null)}
              >
                Zamknij
              </Button>
            </div>
          </div>
        </AlertBanner>
      )}

      {partialRetry && (
        <AlertBanner variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{partialRetry.message}</span>
            {caps?.canAttachItems && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void handleAttach(partialRetry.item)}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Spróbuj ponownie połączyć
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      <Card className="overflow-hidden">
        {(state?.items ?? []).length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Brak przypiętych wpisów na tej stronie.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {state!.items.map((item, idx) => (
              <li
                key={item.documentId}
                draggable={Boolean(caps?.canReorderItems && !busy)}
                onDragStart={(e) => {
                  setDragIdx(idx)
                  e.dataTransfer.effectAllowed = "move"
                  e.dataTransfer.setData("text/plain", String(idx))
                }}
                onDragOver={(e) => {
                  if (dragIdx !== null && caps?.canReorderItems) {
                    e.preventDefault()
                    if (overIdx !== idx) setOverIdx(idx)
                  }
                }}
                onDrop={(e) => {
                  if (dragIdx !== null && caps?.canReorderItems) {
                    e.preventDefault()
                    const from = dragIdx
                    setDragIdx(null)
                    setOverIdx(null)
                    if (from !== idx) void handleReorder(from, idx)
                  }
                }}
                onDragEnd={() => {
                  setDragIdx(null)
                  setOverIdx(null)
                }}
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50/70 ${
                  dragIdx === idx ? "bg-slate-100 opacity-50" : ""
                } ${overIdx === idx && dragIdx !== null && dragIdx !== idx ? "border-t-2 border-t-brand bg-brand-soft/30" : ""}`}
              >
                <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-0">
                  {caps?.canReorderItems && (
                    <span
                      tabIndex={0}
                      role="button"
                      aria-label={`Zmień kolejność: ${String(item[config.itemPrimaryField] ?? "wpis")} (Alt + strzałka w górę lub w dół)`}
                      title="Przeciągnij lub użyj Alt + ↑ / ↓, aby zmienić kolejność"
                      onKeyDown={(e) => {
                        if (e.altKey && e.key === "ArrowUp" && idx > 0) {
                          e.preventDefault()
                          void handleReorder(idx, idx - 1)
                        } else if (
                          e.altKey &&
                          e.key === "ArrowDown" &&
                          idx < state!.items.length - 1
                        ) {
                          e.preventDefault()
                          void handleReorder(idx, idx + 1)
                        }
                      }}
                      className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:cursor-grabbing"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                  )}
                  <UnifiedItemPreview
                    sectionKey={config.key}
                    item={item}
                    primaryField={config.itemPrimaryField}
                    secondaryField={config.itemSecondaryField}
                    relationOptions={state?.relationOptions}
                  />
                </div>

                <div className="ml-auto flex items-center gap-1">
                  {caps?.canReorderItems && (
                    <div className="flex items-center sm:hidden">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Przesuń w górę"
                        disabled={busy || idx === 0}
                        onClick={() => void handleReorder(idx, idx - 1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Przesuń w dół"
                        disabled={busy || idx === state!.items.length - 1}
                        onClick={() => void handleReorder(idx, idx + 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                  {caps?.canEditItem && (
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Edytuj"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {caps?.canAttachItems && (
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Odepnij ze strony"
                      disabled={busy}
                      onClick={() => void handleUnlink(item)}
                    >
                      <Unlink className="h-3.5 w-3.5" /> Odepnij
                    </Button>
                  )}
                  {caps?.canDeleteItem && (
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Usuń trwale"
                      disabled={busy}
                      onClick={() => void handleDelete(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(state?.unassigned?.length ?? 0) > 0 && (
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowUnassigned((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-left text-sm font-semibold text-slate-700"
          >
            <span className="flex items-center gap-2">
              Nieprzypisane wpisy (niewidoczne na stronie)
              <Badge variant="warning">{state!.unassigned.length}</Badge>
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showUnassigned ? "rotate-180" : ""}`}
            />
          </button>

          {showUnassigned && (
            <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
              {state!.unassigned.map((item) => (
                <li
                  key={item.documentId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <UnifiedItemPreview
                    sectionKey={config.key}
                    item={item}
                    primaryField={config.itemPrimaryField}
                    secondaryField={config.itemSecondaryField}
                    relationOptions={state?.relationOptions}
                  />
                  <div className="flex items-center gap-1.5">
                    {caps?.canAttachItems && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void handleAttach({
                            id: item.id,
                            documentId: item.documentId,
                          })
                        }
                      >
                        Przypnij na stronę
                      </Button>
                    )}
                    {caps?.canDeleteItem && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Usuń trwale"
                        disabled={busy}
                        onClick={() => void handleDelete(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(itemModal)}
        onClose={closeItemModal}
        persistent
        title={
          itemModal?.mode === "edit"
            ? `Edytuj ${config.itemLabelSingular}`
            : `Dodaj ${config.itemLabelSingular}`
        }
      >
        <div className="space-y-5">
          <UnifiedFieldsForm
            fields={config.fields}
            values={formValues}
            onChange={setFormValues}
            relationOptions={state?.relationOptions}
          />
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={closeItemModal}>
              Anuluj
            </Button>
            {caps?.canPublishItem ? (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void handleSaveItem(true)}
              >
                <Save className="h-4 w-4" /> Zapisz
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void handleSaveItem(false)}
              >
                <Save className="h-4 w-4" /> Zapisz szkic
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
