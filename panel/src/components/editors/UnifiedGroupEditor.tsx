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
import type { UnifiedGroupSectionConfig } from "@/lib/sections"
import type {
  UnifiedCapabilities,
  UnifiedGroupEntry,
  UnifiedRecord,
} from "@/lib/unified-relations"
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  FolderPlus,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Search,
  Trash2,
  Unlink,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  extractInitialFormValues,
  serializeFormValues,
  UnifiedFieldsForm,
} from "./UnifiedFieldsForm"
import { UnifiedItemPreview } from "./UnifiedItemPreview"

interface GroupStatePayload {
  page: UnifiedRecord | null
  groups: UnifiedGroupEntry[]
  unassigned: UnifiedRecord[]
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

export function UnifiedGroupEditor({
  config,
}: {
  config: UnifiedGroupSectionConfig
}) {
  const [state, setState] = useState<GroupStatePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [partialRetry, setPartialRetry] = useState<{
    message: string
    item: { id: number; documentId: string }
    groupDocumentId: string
  } | null>(null)
  const [undoUnlink, setUndoUnlink] = useState<{
    item: { id: number; documentId: string }
    itemLabel: string
    groupDocumentId: string
    groupTitle: string
    prevOrder: Array<{ id: number; documentId: string }>
  } | null>(null)

  // Drag & Drop + Search/Collapse state
  const [searchQuery, setSearchQuery] = useState("")
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [dragGroupIdx, setDragGroupIdx] = useState<number | null>(null)
  const [overGroupIdx, setOverGroupIdx] = useState<number | null>(null)
  const [dragPreviewIdx, setDragPreviewIdx] = useState<number | null>(null)
  const [overPreviewIdx, setOverPreviewIdx] = useState<number | null>(null)
  const [dragItem, setDragItem] = useState<{
    groupDocId: string
    idx: number
    item: UnifiedRecord
  } | null>(null)
  const [overItemKey, setOverItemKey] = useState<string | null>(null)

  // Modals
  const [newGroupOpen, setNewGroupOpen] = useState(false)
  const [newGroupTitle, setNewGroupTitle] = useState("")
  const [renameGroupTarget, setRenameGroupTarget] = useState<{
    documentId: string
    title: string
  } | null>(null)

  const [itemModal, setItemModal] = useState<{
    mode: "create" | "edit"
    groupDocumentId: string
    item?: UnifiedRecord
  } | null>(null)
  const [editTargetGroupId, setEditTargetGroupId] = useState("")
  const [formValues, setFormValues] = useState<Record<string, unknown>>({})

  // Unassigned & page settings collapsibles
  const [showUnassigned, setShowUnassigned] = useState(false)
  const [showPageSettings, setShowPageSettings] = useState(false)
  const [pageHeading, setPageHeading] = useState("")
  const [pageDesc, setPageDesc] = useState("")
  const [navTimetableTitle, setNavTimetableTitle] = useState("")
  const [navTimetableLink, setNavTimetableLink] = useState("")
  const [navTimetableType, setNavTimetableType] = useState<
    "default" | "secondary" | "outline"
  >("default")
  const [navGradebookTitle, setNavGradebookTitle] = useState("")
  const [navGradebookLink, setNavGradebookLink] = useState("")
  const [navGradebookType, setNavGradebookType] = useState<
    "default" | "secondary" | "outline"
  >("secondary")

  const load = useCallback(async (keepError = false) => {
    setLoading(true)
    if (!keepError) setError(null)
    try {
      const data = await panelFetch<GroupStatePayload>(
        `/unified/${config.key}`
      )
      setState(data)
      if (data.page) {
        setPageHeading(String(data.page.heading ?? ""))
        setPageDesc(String(data.page.description ?? ""))
        if (config.isNavigation) {
          const tt = data.page.timetable as
            | {
                title?: string
                link?: string
                type?: "default" | "secondary" | "outline"
              }
            | undefined
          const gb = data.page.gradebook as
            | {
                title?: string
                link?: string
                type?: "default" | "secondary" | "outline"
              }
            | undefined
          setNavTimetableTitle(tt?.title ?? "")
          setNavTimetableLink(tt?.link ?? "")
          setNavTimetableType(
            tt?.type === "secondary" || tt?.type === "outline"
              ? tt.type
              : "default"
          )
          setNavGradebookTitle(gb?.title ?? "")
          setNavGradebookLink(gb?.link ?? "")
          setNavGradebookType(
            gb?.type === "default" || gb?.type === "outline"
              ? gb.type
              : "secondary"
          )
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania sekcji.")
    } finally {
      setLoading(false)
    }
  }, [config.isNavigation, config.key])

  useEffect(() => {
    void load()
  }, [load])

  const runAction = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    setUndoUnlink(null)
    try {
      const res = await panelFetch<{
        ok?: boolean
        savedItem?: UnifiedRecord
        linkError?: string
        disconnectedCount?: number
      }>(`/unified/${config.key}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      return res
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
  const anyModalOpen = Boolean(itemModal || newGroupOpen || renameGroupTarget)

  const closeModals = () => {
    setItemModal(null)
    setNewGroupOpen(false)
    setRenameGroupTarget(null)
    setError(null)
  }

  const handlePublishGroup = async (groupDocumentId: string) => {
    const res = await runAction({ action: "publish-group", groupDocumentId })
    if (res) {
      await load()
      setNotice("Opublikowano grupę.")
    }
  }

  const handleAttachGroup = async (group: UnifiedRecord) => {
    const res = await runAction({
      action: "attach-group",
      group: { id: group.id, documentId: group.documentId },
    })
    if (res) {
      await load()
      setNotice("Podpięto grupę do strony.")
    }
  }

  const handleCreateGroup = async () => {
    if (!newGroupTitle.trim()) {
      setError("Wpisz nazwę grupy.")
      return
    }
    const res = await runAction({
      action: "create-group",
      title: newGroupTitle.trim(),
    })
    if (res) {
      setNewGroupOpen(false)
      setNewGroupTitle("")
      await load()
      if (res.linkError) setError(res.linkError)
      else setNotice("Utworzono nową grupę.")
    }
  }

  const handleRenameGroup = async () => {
    if (!renameGroupTarget) return
    if (!renameGroupTarget.title.trim()) {
      setError("Wpisz nazwę grupy.")
      return
    }
    const res = await runAction({
      action: "rename-group",
      groupDocumentId: renameGroupTarget.documentId,
      title: renameGroupTarget.title.trim(),
    })
    if (res) {
      setRenameGroupTarget(null)
      await load()
      setNotice("Zmieniono nazwę grupy.")
    }
  }

  const handleReorderGroups = async (fromIdx: number, toIdx: number) => {
    if (!state) return
    // Grupy niepodpięte do strony są na końcu listy i nie mają kolejności.
    const lastLinked = state.groups.filter((g) => g.linked).length - 1
    toIdx = Math.min(toIdx, lastLinked)
    if (fromIdx > lastLinked || fromIdx === toIdx) return
    const next = reorderArray(state.groups, fromIdx, toIdx)
    if (next === state.groups) return
    const prevGroups = state.groups
    setState({ ...state, groups: next })
    const res = await runAction({
      action: "reorder-groups",
      ordered: next
        .filter((g) => g.linked)
        .map((g) => ({
          id: g.group.id,
          documentId: g.group.documentId,
        })),
    })
    if (res) {
      setNotice("Zaktualizowano kolejność grup.")
    } else {
      setState((cur) => (cur ? { ...cur, groups: prevGroups } : cur))
      await load(true)
    }
  }

  const fullItems = (entry: UnifiedGroupEntry): UnifiedRecord[] =>
    state?.groups.find((g) => g.group.documentId === entry.group.documentId)
      ?.items ?? entry.items

  const handleDeleteGroup = async (entry: UnifiedGroupEntry) => {
    const title = String(entry.group[config.groupTitleField] ?? "Bez nazwy")
    // Przy włączonym wyszukiwaniu entry.items to tylko pasujące wpisy.
    const count = fullItems(entry).length
    const confirmMsg =
      count > 0
        ? `Usunąć grupę „${title}”? Znajduje się w niej ${count} wpis(ów) — NIE zostaną usunięte, tylko przeniesione do sekcji „Nieprzypisane”.`
        : `Usunąć pustą grupę „${title}”?`
    if (!confirm(confirmMsg)) return
    const res = await runAction({
      action: "delete-group",
      group: { id: entry.group.id, documentId: entry.group.documentId },
    })
    if (res) {
      await load()
      setNotice(
        count > 0
          ? `Usunięto grupę. ${count} wpis(ów) przeniesiono do „Nieprzypisane”.`
          : "Usunięto grupę."
      )
    }
  }

  const openCreateItem = (groupDocumentId: string) => {
    setError(null)
    setFormValues(extractInitialFormValues(config.fields, null))
    setEditTargetGroupId(groupDocumentId)
    setItemModal({ mode: "create", groupDocumentId })
  }

  const openEditItem = (groupDocumentId: string, item: UnifiedRecord) => {
    setError(null)
    setFormValues(extractInitialFormValues(config.fields, item))
    setEditTargetGroupId(groupDocumentId)
    setItemModal({ mode: "edit", groupDocumentId, item })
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
        groupDocumentId: itemModal.groupDocumentId,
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
            groupDocumentId: itemModal.groupDocumentId,
          })
        } else {
          setNotice("Dodano wpis do grupy.")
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
        let moved = false
        const wantsMove = Boolean(
          caps?.canMoveItems &&
            editTargetGroupId &&
            editTargetGroupId !== itemModal.groupDocumentId
        )
        if (wantsMove) {
          const moveRes = await runAction({
            action: "move-item",
            item: {
              id: itemModal.item.id,
              documentId: itemModal.item.documentId,
            },
            fromGroupDocumentId: itemModal.groupDocumentId,
            toGroupDocumentId: editTargetGroupId,
          })
          moved = Boolean(moveRes)
        }
        setItemModal(null)
        await load()
        if (wantsMove && !moved) {
          setError(
            "Zapisano zmiany, ale nie udało się przenieść wpisu do wybranej grupy."
          )
          return
        }
        setNotice(
          moved
            ? "Zapisano zmiany i przeniesiono wpis do wybranej grupy."
            : "Zapisano zmiany."
        )
      }
    }
  }

  const handleReorderItems = async (
    entry: UnifiedGroupEntry,
    fromIdx: number,
    toIdx: number
  ) => {
    if (!state || fromIdx === toIdx) return
    const nextItems = reorderArray(entry.items, fromIdx, toIdx)
    if (nextItems === entry.items) return
    const prevGroups = state.groups
    setState({
      ...state,
      groups: state.groups.map((g) =>
        g.group.documentId === entry.group.documentId
          ? { ...g, items: nextItems }
          : g
      ),
    })
    const res = await runAction({
      action: "reorder-items",
      groupDocumentId: entry.group.documentId,
      ordered: nextItems.map((i) => ({ id: i.id, documentId: i.documentId })),
    })
    if (res) {
      setNotice("Zmieniono kolejność wpisów.")
    } else {
      setState((cur) => (cur ? { ...cur, groups: prevGroups } : cur))
      await load(true)
    }
  }

  const handleMoveItem = async (
    item: UnifiedRecord,
    fromGroupDocId: string,
    toGroupDocId: string
  ) => {
    if (!toGroupDocId || toGroupDocId === fromGroupDocId) return
    const res = await runAction({
      action: "move-item",
      item: { id: item.id, documentId: item.documentId },
      fromGroupDocumentId: fromGroupDocId,
      toGroupDocumentId: toGroupDocId,
    })
    if (res) {
      await load()
      setNotice("Przeniesiono wpis do wybranej grupy.")
    }
  }

  const handleUnlinkItem = async (
    entry: UnifiedGroupEntry,
    groupTitle: string,
    item: UnifiedRecord
  ) => {
    const itemLabel = String(item[config.itemPrimaryField] ?? "Wpis")
    const prevOrder = fullItems(entry).map((i) => ({
      id: i.id,
      documentId: i.documentId,
    }))
    const res = await runAction({
      action: "unlink-item",
      groupDocumentId: entry.group.documentId,
      item: { id: item.id, documentId: item.documentId },
    })
    if (res) {
      await load()
      setUndoUnlink({
        item: { id: item.id, documentId: item.documentId },
        itemLabel,
        groupDocumentId: entry.group.documentId,
        groupTitle,
        prevOrder,
      })
    }
  }

  const handleUndoUnlink = async () => {
    if (!undoUnlink) return
    const res = await runAction({
      action: "reorder-items",
      groupDocumentId: undoUnlink.groupDocumentId,
      ordered: undoUnlink.prevOrder,
    })
    if (res) {
      setUndoUnlink(null)
      await load()
      setNotice("Przywrócono wpis na poprzednie miejsce.")
    }
  }

  const handleDeleteItem = async (item: UnifiedRecord) => {
    const label = String(item[config.itemPrimaryField] ?? "ten wpis")
    if (!confirm(`Czy na pewno trwale usunąć „${label}” ze Strapi?`)) return
    const res = await runAction({
      action: "delete-item",
      documentId: item.documentId,
    })
    if (res) {
      await load()
      setNotice("Trwale usunięto wpis.")
    }
  }

  const handleAttachUnassigned = async (
    item: { id: number; documentId: string },
    groupDocumentId: string
  ) => {
    if (!groupDocumentId) return
    const res = await runAction({
      action: "attach-unassigned",
      item,
      groupDocumentId,
    })
    if (res) {
      setPartialRetry(null)
      setUndoUnlink(null)
      await load()
      setNotice("Przypięto wpis do grupy.")
    }
  }

  const handleSavePageSettings = async (publish = false) => {
    const data: Record<string, unknown> = config.isNavigation
      ? {
          timetable:
            navTimetableTitle || navTimetableLink
              ? {
                  title: navTimetableTitle,
                  link: navTimetableLink,
                  isExternal: navTimetableLink.startsWith("http"),
                  type: navTimetableType,
                }
              : null,
          gradebook:
            navGradebookTitle || navGradebookLink
              ? {
                  title: navGradebookTitle,
                  link: navGradebookLink,
                  isExternal: navGradebookLink.startsWith("http"),
                  type: navGradebookType,
                }
              : null,
        }
      : {
          heading: pageHeading.trim(),
          description: pageDesc.trim(),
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

  const resetDrag = () => {
    setDragGroupIdx(null)
    setOverGroupIdx(null)
    setDragItem(null)
    setOverItemKey(null)
  }

  const caps = state?.capabilities
  const groups = useMemo(() => state?.groups ?? [], [state?.groups])
  const trimmedSearch = searchQuery.trim().toLowerCase()
  const isFiltering = trimmedSearch.length > 0

  const visibleGroups = useMemo(() => {
    if (!isFiltering) return groups
    return groups
      .map((entry) => {
        const gTitle = String(
          entry.group[config.groupTitleField] ?? ""
        ).toLowerCase()
        if (gTitle.includes(trimmedSearch)) return entry
        const matchingItems = entry.items.filter((item) =>
          Object.values(item).some(
            (v) =>
              typeof v === "string" && v.toLowerCase().includes(trimmedSearch)
          )
        )
        return { ...entry, items: matchingItems }
      })
      .filter(
        (entry) =>
          entry.items.length > 0 ||
          String(entry.group[config.groupTitleField] ?? "")
            .toLowerCase()
            .includes(trimmedSearch)
      )
  }, [config.groupTitleField, groups, isFiltering, trimmedSearch])

  if (loading && !state) {
    return <p className="py-12 text-center text-sm text-slate-500">Ładowanie...</p>
  }

  const allCollapsed =
    groups.length > 0 &&
    groups.every((g) => Boolean(collapsedGroups[g.group.documentId]))

  const toggleAllCollapsed = () => {
    if (allCollapsed) {
      setCollapsedGroups({})
    } else {
      const next: Record<string, boolean> = {}
      for (const g of groups) next[g.group.documentId] = true
      setCollapsedGroups(next)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{config.label}</h1>
          <p className="text-sm text-slate-500">
            Przeciągaj za uchwyt (sześć kropek), aby zmieniać kolejność grup i
            wpisów lub przenosić wpisy między grupami.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {caps?.canCreateGroup && (
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => {
                setError(null)
                setNewGroupOpen(true)
              }}
            >
              <FolderPlus className="h-4 w-4" /> Dodaj {config.groupLabelSingular}
            </Button>
          )}
        </div>
      </div>

      {/* Navigation bar live preview (draggable!) */}
      {config.isNavigation && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Podgląd paska nawigacji na stronie
              </span>
              <p className="text-xs text-slate-400">
                Przeciągaj pozycje menu w podglądzie poniżej, aby ustawić ich
                kolejność w pasku głównym i w menu „Więcej”.
              </p>
            </div>
            {caps?.canEditPage && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowPageSettings((v) => !v)}
              >
                <Link2 className="h-3.5 w-3.5" />
                {showPageSettings
                  ? "Ukryj przyciski paska"
                  : "Przyciski paska (Plan lekcji / Dziennik)"}
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/panel/logo.svg"
                alt="CKZiU Elektronik"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {groups.filter((g) => g.linked).map((g, idx) => {
                  const isMore = idx >= 5
                  const isDrop =
                    overPreviewIdx === idx &&
                    dragPreviewIdx !== null &&
                    dragPreviewIdx !== idx
                  return (
                    <span
                      key={g.group.documentId}
                      draggable={Boolean(caps?.canReorderGroups && !busy)}
                      onDragStart={(e) => {
                        setDragPreviewIdx(idx)
                        e.dataTransfer.effectAllowed = "move"
                        e.dataTransfer.setData("text/plain", `preview:${idx}`)
                      }}
                      onDragOver={(e) => {
                        if (dragPreviewIdx !== null && caps?.canReorderGroups) {
                          e.preventDefault()
                          if (overPreviewIdx !== idx) setOverPreviewIdx(idx)
                        }
                      }}
                      onDrop={(e) => {
                        if (dragPreviewIdx !== null && caps?.canReorderGroups) {
                          e.preventDefault()
                          const from = dragPreviewIdx
                          setDragPreviewIdx(null)
                          setOverPreviewIdx(null)
                          if (from !== idx) void handleReorderGroups(from, idx)
                        }
                      }}
                      onDragEnd={() => {
                        setDragPreviewIdx(null)
                        setOverPreviewIdx(null)
                      }}
                      title="Przeciągnij, aby zmienić kolejność w pasku nawigacji"
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition select-none ${
                        caps?.canReorderGroups ? "cursor-grab active:cursor-grabbing" : ""
                      } ${
                        isMore
                          ? "bg-slate-200/80 text-slate-700"
                          : "bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200"
                      } ${dragPreviewIdx === idx ? "opacity-50" : ""} ${
                        isDrop ? "ring-2 ring-brand" : ""
                      }`}
                    >
                      {caps?.canReorderGroups && (
                        <GripVertical className="h-3 w-3 text-slate-400" />
                      )}
                      {String(g.group[config.groupTitleField] ?? "")}
                      {idx === 5 && (
                        <span className="ml-0.5 rounded bg-slate-300/80 px-1 text-[10px] text-slate-700">
                          Więcej
                        </span>
                      )}
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {navTimetableTitle && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800">
                  {navTimetableTitle}
                </span>
              )}
              {navGradebookTitle && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1 font-medium text-white">
                  {navGradebookTitle}
                  {navGradebookLink.startsWith("http") && (
                    <ExternalLink className="h-3 w-3" />
                  )}
                </span>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Pierwsze 5 grup (białe) pojawia się bezpośrednio w pasku głównym,
            kolejne (szare) trafiają do menu <strong>Więcej</strong>. Linki
            oznaczone jako <strong>Wyróżniony</strong> wyświetlają się na górze
            swojej grupy.
          </p>
        </Card>
      )}

      {/* Collapsible page/navigation settings — placed at the TOP */}
      {caps?.canEditPage && (
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowPageSettings((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-left text-sm font-semibold text-slate-700"
          >
            <span className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-brand" />
              {config.isNavigation
                ? "Przyciski w pasku nawigacji (Plan lekcji i E-Dziennik)"
                : "Ustawienia strony (nagłówek i opis)"}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showPageSettings ? "rotate-180" : ""}`}
            />
          </button>

          {showPageSettings && (
            <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
              {config.isNavigation ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Przycisk planu lekcji – etykieta</Label>
                    <Input
                      value={navTimetableTitle}
                      onChange={(e) => setNavTimetableTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Przycisk planu lekcji – adres</Label>
                    <Input
                      value={navTimetableLink}
                      onChange={(e) => setNavTimetableLink(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Przycisk dziennika – etykieta</Label>
                    <Input
                      value={navGradebookTitle}
                      onChange={(e) => setNavGradebookTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Przycisk dziennika – adres</Label>
                    <Input
                      value={navGradebookLink}
                      onChange={(e) => setNavGradebookLink(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <>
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
                </>
              )}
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

      {caps && !caps.canCreateItem && caps.canEditPage && (
        <AlertBanner variant="info">
          Twoja rola ma dostęp tylko do strony głównej tej sekcji (bez uprawnień
          do edycji pojedynczych wpisów w Strapi).
        </AlertBanner>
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

      {error && !anyModalOpen && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {/* Search & Collapse toolbar */}
      {groups.length > 1 && (
        <Card className="p-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Szukaj w sekcji ${config.label}...`}
                className="pl-9"
              />
            </div>
            {!isFiltering && (
              <Button
                size="sm"
                variant="outline"
                onClick={toggleAllCollapsed}
              >
                {allCollapsed ? (
                  <>
                    <ChevronsUpDown className="h-3.5 w-3.5" /> Rozwiń wszystkie
                  </>
                ) : (
                  <>
                    <ChevronsDownUp className="h-3.5 w-3.5" /> Zwiń wszystkie
                  </>
                )}
              </Button>
            )}
          </div>
          {isFiltering && (
            <p className="mt-1.5 text-xs text-slate-500">
              Wyłącz wyszukiwanie, aby zmieniać kolejność przez przeciąganie.
            </p>
          )}
        </Card>
      )}

      {undoUnlink && (
        <AlertBanner variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Odpięto <strong>„{undoUnlink.itemLabel}”</strong> z grupy „
              {undoUnlink.groupTitle}” (trafił do „Nieprzypisane”).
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
                onClick={() =>
                  void handleAttachUnassigned(
                    partialRetry.item,
                    partialRetry.groupDocumentId
                  )
                }
              >
                <RefreshCw className="h-3.5 w-3.5" /> Spróbuj ponownie połączyć
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      {/* Groups */}
      <div className="space-y-4">
        {visibleGroups.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            {isFiltering
              ? "Brak pasujących grup ani wpisów."
              : "Brak grup w tej sekcji."}
          </Card>
        ) : (
          visibleGroups.map((entry, gIdx) => {
            const gTitle = String(
              entry.group[config.groupTitleField] ?? "Bez nazwy"
            )
            const isCollapsed =
              !isFiltering && Boolean(collapsedGroups[entry.group.documentId])
            const isLinked = entry.linked
            const isDraftGroup = getPublishStatus(entry.group) === "draft"
            const canDragGroups = Boolean(
              caps?.canReorderGroups && !busy && !isFiltering && isLinked
            )
            const isGroupDropTarget =
              !isFiltering &&
              overGroupIdx === gIdx &&
              (dragGroupIdx !== null ||
                (dragItem !== null &&
                  dragItem.groupDocId !== entry.group.documentId))

            return (
              <Card
                key={entry.group.documentId}
                draggable={canDragGroups}
                onDragStart={(e) => {
                  if (dragItem || !canDragGroups) return
                  setDragGroupIdx(gIdx)
                  e.dataTransfer.effectAllowed = "move"
                  e.dataTransfer.setData("text/plain", `group:${gIdx}`)
                }}
                onDragOver={(e) => {
                  if (isFiltering) return
                  if (dragGroupIdx !== null && caps?.canReorderGroups) {
                    e.preventDefault()
                    if (overGroupIdx !== gIdx) setOverGroupIdx(gIdx)
                  } else if (
                    dragItem !== null &&
                    dragItem.groupDocId !== entry.group.documentId &&
                    caps?.canMoveItems
                  ) {
                    e.preventDefault()
                    if (overGroupIdx !== gIdx) setOverGroupIdx(gIdx)
                  }
                }}
                onDrop={(e) => {
                  if (isFiltering) return
                  e.preventDefault()
                  if (dragGroupIdx !== null && caps?.canReorderGroups) {
                    const from = dragGroupIdx
                    resetDrag()
                    if (from !== gIdx) void handleReorderGroups(from, gIdx)
                  } else if (
                    dragItem !== null &&
                    dragItem.groupDocId !== entry.group.documentId &&
                    caps?.canMoveItems
                  ) {
                    const moved = dragItem
                    resetDrag()
                    void handleMoveItem(
                      moved.item,
                      moved.groupDocId,
                      entry.group.documentId
                    )
                  }
                }}
                onDragEnd={resetDrag}
                className={`overflow-hidden transition ${
                  dragGroupIdx === gIdx ? "opacity-60" : ""
                } ${isGroupDropTarget ? "ring-2 ring-brand ring-offset-1" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {canDragGroups && (
                      <span
                        tabIndex={0}
                        role="button"
                        aria-label={`Zmień kolejność grupy ${gTitle} (Alt + strzałka w górę lub w dół)`}
                        title="Przeciągnij lub użyj Alt + ↑ / ↓, aby zmienić kolejność grupy"
                        onKeyDown={(e) => {
                          if (e.altKey && e.key === "ArrowUp" && gIdx > 0) {
                            e.preventDefault()
                            void handleReorderGroups(gIdx, gIdx - 1)
                          } else if (
                            e.altKey &&
                            e.key === "ArrowDown" &&
                            gIdx < groups.length - 1
                          ) {
                            e.preventDefault()
                            void handleReorderGroups(gIdx, gIdx + 1)
                          }
                        }}
                        className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({
                          ...prev,
                          [entry.group.documentId]: !prev[entry.group.documentId],
                        }))
                      }
                      aria-expanded={!isCollapsed}
                      className="flex cursor-pointer items-center gap-2 text-left"
                    >
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform ${
                          isCollapsed ? "-rotate-90" : ""
                        }`}
                      />
                      <span className="font-semibold text-slate-900">
                        {gTitle}
                      </span>
                    </button>
                    <Badge>{entry.items.length}</Badge>
                    {isDraftGroup && (
                      <Badge variant="warning">Szkic, niewidoczna</Badge>
                    )}
                    {!isLinked && (
                      <Badge variant="warning">Niepodpięta do strony</Badge>
                    )}
                    {config.isNavigation && isLinked && !isFiltering && gIdx < 5 && (
                      <Badge variant="info">Pasek główny</Badge>
                    )}
                    {config.isNavigation && isLinked && !isFiltering && gIdx >= 5 && (
                      <Badge variant="default">Więcej</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {canDragGroups && (
                      <div className="flex items-center sm:hidden">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Przesuń grupę w górę"
                          disabled={busy || gIdx === 0}
                          onClick={() => void handleReorderGroups(gIdx, gIdx - 1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Przesuń grupę w dół"
                          disabled={busy || gIdx === groups.length - 1}
                          onClick={() => void handleReorderGroups(gIdx, gIdx + 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                    {isDraftGroup && caps?.canPublishGroup && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void handlePublishGroup(entry.group.documentId)
                        }
                      >
                        <Send className="h-3.5 w-3.5" /> Opublikuj grupę
                      </Button>
                    )}
                    {!isLinked && caps?.canEditPage && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleAttachGroup(entry.group)}
                      >
                        <Link2 className="h-3.5 w-3.5" /> Podepnij do strony
                      </Button>
                    )}
                    {caps?.canEditGroup && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Zmień nazwę grupy"
                        onClick={() => {
                          setError(null)
                          setRenameGroupTarget({
                            documentId: entry.group.documentId,
                            title: gTitle,
                          })
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {caps?.canCreateItem && caps?.canAttachItems && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => openCreateItem(entry.group.documentId)}
                      >
                        <Plus className="h-3.5 w-3.5" /> Dodaj{" "}
                        {config.itemLabelSingular}
                      </Button>
                    )}
                    {caps?.canDeleteGroup && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Usuń grupę"
                        disabled={busy}
                        onClick={() => void handleDeleteGroup(entry)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                </div>

                {!isCollapsed &&
                  (entry.items.length === 0 ? (
                    <p className="px-4 py-5 text-sm text-slate-400">
                      Brak wpisów w tej grupie.{" "}
                      {caps?.canMoveItems && !isFiltering
                        ? "Możesz tu przeciągnąć wpis z innej grupy."
                        : ""}
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {entry.items.map((item, iIdx) => {
                        const itemKey = `${entry.group.documentId}:${item.documentId}`
                        const itemLabel = String(
                          item[config.itemPrimaryField] ?? "wpis"
                        )
                        const canDragItems = Boolean(
                          (caps?.canReorderItems || caps?.canMoveItems) &&
                            !busy &&
                            !isFiltering
                        )
                        const isDraggingThis =
                          dragItem?.item.documentId === item.documentId &&
                          dragItem?.groupDocId === entry.group.documentId
                        const isDropHere =
                          !isFiltering &&
                          overItemKey === itemKey &&
                          dragItem !== null &&
                          dragItem.groupDocId === entry.group.documentId &&
                          dragItem.idx !== iIdx

                        return (
                          <li
                            key={item.documentId}
                            draggable={canDragItems}
                            onDragStart={(e) => {
                              if (!canDragItems) return
                              e.stopPropagation()
                              setDragGroupIdx(null)
                              setDragItem({
                                groupDocId: entry.group.documentId,
                                idx: iIdx,
                                item,
                              })
                              e.dataTransfer.effectAllowed = "move"
                              e.dataTransfer.setData("text/plain", itemKey)
                            }}
                            onDragOver={(e) => {
                              if (
                                !isFiltering &&
                                dragItem &&
                                dragItem.groupDocId ===
                                  entry.group.documentId &&
                                caps?.canReorderItems
                              ) {
                                e.preventDefault()
                                e.stopPropagation()
                                if (overItemKey !== itemKey)
                                  setOverItemKey(itemKey)
                              }
                            }}
                            onDrop={(e) => {
                              if (
                                !isFiltering &&
                                dragItem &&
                                dragItem.groupDocId ===
                                  entry.group.documentId &&
                                caps?.canReorderItems
                              ) {
                                e.preventDefault()
                                e.stopPropagation()
                                const from = dragItem.idx
                                resetDrag()
                                if (from !== iIdx) {
                                  void handleReorderItems(entry, from, iIdx)
                                }
                              }
                            }}
                            onDragEnd={resetDrag}
                            className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50/70 ${
                              isDraggingThis ? "bg-slate-100 opacity-50" : ""
                            } ${isDropHere ? "border-t-2 border-t-brand bg-brand-soft/30" : ""}`}
                          >
                            <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-0">
                              {canDragItems && (
                                <span
                                  tabIndex={0}
                                  role="button"
                                  aria-label={`Zmień kolejność: ${itemLabel} (Alt + strzałka w górę lub w dół)`}
                                  title="Przeciągnij (także do innej grupy) lub użyj Alt + ↑ / ↓"
                                  onKeyDown={(e) => {
                                    if (
                                      e.altKey &&
                                      e.key === "ArrowUp" &&
                                      iIdx > 0 &&
                                      caps?.canReorderItems
                                    ) {
                                      e.preventDefault()
                                      void handleReorderItems(
                                        entry,
                                        iIdx,
                                        iIdx - 1
                                      )
                                    } else if (
                                      e.altKey &&
                                      e.key === "ArrowDown" &&
                                      iIdx < entry.items.length - 1 &&
                                      caps?.canReorderItems
                                    ) {
                                      e.preventDefault()
                                      void handleReorderItems(
                                        entry,
                                        iIdx,
                                        iIdx + 1
                                      )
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
                              />
                            </div>

                            <div className="ml-auto flex flex-wrap items-center gap-1">
                              {caps?.canReorderItems && !isFiltering && (
                                <div className="flex items-center sm:hidden">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    title="Przesuń w górę"
                                    disabled={busy || iIdx === 0}
                                    onClick={() =>
                                      void handleReorderItems(
                                        entry,
                                        iIdx,
                                        iIdx - 1
                                      )
                                    }
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    title="Przesuń w dół"
                                    disabled={
                                      busy || iIdx === entry.items.length - 1
                                    }
                                    onClick={() =>
                                      void handleReorderItems(
                                        entry,
                                        iIdx,
                                        iIdx + 1
                                      )
                                    }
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
                                  onClick={() =>
                                    openEditItem(entry.group.documentId, item)
                                  }
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {caps?.canAttachItems && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Odepnij z grupy (przenosi do Nieprzypisanych)"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleUnlinkItem(entry, gTitle, item)
                                  }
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
                                  onClick={() => void handleDeleteItem(item)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                                </Button>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  ))}
              </Card>
            )
          })
        )}
      </div>

      {/* Unassigned tray */}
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
                  />
                  <div className="flex items-center gap-1.5">
                    {caps?.canAttachItems && groups.length > 0 && (
                      <select
                        defaultValue=""
                        disabled={busy}
                        onChange={(e) => {
                          const gId = e.target.value
                          e.target.value = ""
                          if (gId)
                            void handleAttachUnassigned(
                              { id: item.id, documentId: item.documentId },
                              gId
                            )
                        }}
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">Przypnij do grupy...</option>
                        {groups.map((g) => (
                          <option
                            key={g.group.documentId}
                            value={g.group.documentId}
                          >
                            {String(g.group[config.groupTitleField] ?? "")}
                          </option>
                        ))}
                      </select>
                    )}
                    {caps?.canDeleteItem && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Usuń trwale"
                        disabled={busy}
                        onClick={() => void handleDeleteItem(item)}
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

      {/* Create Group Modal */}
      <Modal
        open={newGroupOpen}
        onClose={closeModals}
        persistent
        title={`Dodaj ${config.groupLabelSingular}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nazwa grupy *</Label>
            <Input
              value={newGroupTitle}
              onChange={(e) => setNewGroupTitle(e.target.value)}
              placeholder="Wpisz nazwę..."
            />
          </div>
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeModals}>
              Anuluj
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void handleCreateGroup()}
            >
              Utwórz grupę
            </Button>
          </div>
        </div>
      </Modal>

      {/* Rename Group Modal */}
      <Modal
        open={Boolean(renameGroupTarget)}
        onClose={closeModals}
        persistent
        title="Zmień nazwę grupy"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nowa nazwa *</Label>
            <Input
              value={renameGroupTarget?.title ?? ""}
              onChange={(e) =>
                setRenameGroupTarget((prev) =>
                  prev ? { ...prev, title: e.target.value } : null
                )
              }
            />
          </div>
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={closeModals}
            >
              Anuluj
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void handleRenameGroup()}
            >
              Zapisz nazwę
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create/Edit Item Modal */}
      <Modal
        open={Boolean(itemModal)}
        onClose={closeModals}
        persistent
        title={
          itemModal?.mode === "edit"
            ? `Edytuj ${config.itemLabelSingular}`
            : `Dodaj ${config.itemLabelSingular}`
        }
      >
        <div className="space-y-5">
          {itemModal?.mode === "edit" &&
            caps?.canMoveItems &&
            groups.length > 1 && (
              <div className="space-y-1.5">
                <Label>Grupa</Label>
                <select
                  value={editTargetGroupId}
                  onChange={(e) => setEditTargetGroupId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  {groups.map((g) => (
                    <option
                      key={g.group.documentId}
                      value={g.group.documentId}
                    >
                      {String(g.group[config.groupTitleField] ?? "Bez nazwy")}
                    </option>
                  ))}
                </select>
              </div>
            )}
          <UnifiedFieldsForm
            fields={config.fields}
            values={formValues}
            onChange={setFormValues}
          />
          {error && <AlertBanner variant="error">{error}</AlertBanner>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={closeModals}>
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
