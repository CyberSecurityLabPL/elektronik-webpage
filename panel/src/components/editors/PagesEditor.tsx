"use client"

import { MarkdownEditor } from "@/components/MarkdownEditor"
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
  useConfirmNavigation,
  useUnsavedChangesGuard,
} from "@/components/UnsavedChangesProvider"
import {
  buildSeoPayload,
  SEO_DESCRIPTION_MAX,
  SEO_DESCRIPTION_MIN,
  SEO_TITLE_MAX,
  validateSeo,
} from "@/lib/daily-helpers"
import { revertAutoSavedDraft } from "@/lib/draft-revert"
import { slugifyPolish } from "@/lib/formatters"
import { MarkdownPreview } from "@/lib/markdown-preview"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  getPublishStatus,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import { isProtectedPageSlug } from "@/lib/panel-settings-shared"
import type { CrudPerms } from "@/lib/permissions"
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  Cloud,
  ExternalLink,
  Eye,
  FileCode2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Undo2,
  User,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

interface CmsPageRow {
  documentId: string
  heading?: string
  slug?: string
  description?: string
  content?: string
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
  seo?: (Record<string, unknown> & {
    metaTitle?: string
    metaDescription?: string
  }) | null
}

interface PageFormState {
  heading: string
  slug: string
  description: string
  content: string
  seoTitle: string
  seoDesc: string
}

interface PreviewTarget {
  heading: string
  slug: string
  description: string
  content: string
  isPublished: boolean
  isProtectedForUser: boolean
  sourceRow?: CmsPageRow | null
}

function serializePageForm(s: PageFormState): string {
  return JSON.stringify(s)
}

export function PagesEditor({
  perms,
  publicSiteUrl = "https://elektronik.zgora.pl",
  isSuperAdmin = false,
  protectedSlugs = ["autorzy"],
  autoSaveEnabled = true,
  autoSaveIntervalMs = 2500,
}: {
  perms: CrudPerms
  publicSiteUrl?: string
  isSuperAdmin?: boolean
  protectedSlugs?: string[]
  autoSaveEnabled?: boolean
  autoSaveIntervalMs?: number
}) {
  const { confirmNavigation } = useConfirmNavigation()
  const [rows, setRows] = useState<CmsPageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"" | "published" | "draft">(
    ""
  )
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Preview modal state
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)

  // Full-width editor view state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<CmsPageRow | null>(null)
  const [heading, setHeading] = useState("")
  const [slug, setSlug] = useState("")
  const [slugTouched, setSlugTouched] = useState(false)
  const [description, setDescription] = useState("")
  const [content, setContent] = useState("")
  const [seoTitle, setSeoTitle] = useState("")
  const [seoDesc, setSeoDesc] = useState("")
  const [showSeo, setShowSeo] = useState(false)
  const [isPublished, setIsPublished] = useState(false)
  const [saving, setSaving] = useState(false)
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle")
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null)

  const emptyForm: PageFormState = {
    heading: "",
    slug: "",
    description: "",
    content: "",
    seoTitle: "",
    seoDesc: "",
  }
  const [baseline, setBaseline] = useState<PageFormState>(emptyForm)
  const [undoneDraft, setUndoneDraft] = useState<PageFormState | null>(null)
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string>(() =>
    serializePageForm(emptyForm)
  )

  const editingRef = useRef<CmsPageRow | null>(null)
  editingRef.current = editing
  const lastSavedSnapshotRef = useRef<string>(lastSavedSnapshot)
  lastSavedSnapshotRef.current = lastSavedSnapshot
  const lastSavedSeoRef = useRef({ seoTitle: "", seoDesc: "" })
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoSavingRef = useRef(false)
  const autoSavePromiseRef = useRef<Promise<void> | null>(null)
  // Co autozapis zmienił w Strapi od ostatniego świadomego zapisu.
  const autoSavedRef = useRef(false)
  const createdByAutoSaveRef = useRef(false)
  const baselineIsLiveRef = useRef(false)
  const baselineSeoRef = useRef<CmsPageRow["seo"]>(null)
  const manualBusyRef = useRef(false)
  const saveGenRef = useRef(0)
  const [autoSaveTick, setAutoSaveTick] = useState(0)

  const clearAutoSaveTimer = () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
  }

  const isRowProtected = useCallback(
    (rowSlug?: string | null) => isProtectedPageSlug(rowSlug, protectedSlugs),
    [protectedSlugs]
  )

  const isRowLockedForUser = useCallback(
    (rowSlug?: string | null) => !isSuperAdmin && isRowProtected(rowSlug),
    [isRowProtected, isSuperAdmin]
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await panelFetch<{ results: CmsPageRow[] }>(
        "/cm/api::page.page?page=1&pageSize=100&sort=heading:ASC"
      )
      setRows(res.results ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania podstron.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const publishedCount = useMemo(
    () => rows.filter((r) => getPublishBadgeInfo(r, "f").isPublished).length,
    [rows]
  )
  const draftCount = rows.length - publishedCount

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      const pub = getPublishBadgeInfo(r, "f")
      if (statusFilter === "published" && !pub.isPublished) return false
      if (statusFilter === "draft" && pub.isPublished) return false
      if (!q) return true
      return (
        (r.heading ?? "").toLowerCase().includes(q) ||
        (r.slug ?? "").toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q)
      )
    })
  }, [query, rows, statusFilter])

  const applyFormState = useCallback((state: PageFormState) => {
    setHeading(state.heading)
    setSlug(state.slug)
    setDescription(state.description)
    setContent(state.content)
    setSeoTitle(state.seoTitle)
    setSeoDesc(state.seoDesc)
  }, [])

  const openCreate = () => {
    const fresh: PageFormState = {
      heading: "",
      slug: "",
      description: "",
      content: "",
      seoTitle: "",
      seoDesc: "",
    }
    const snap = serializePageForm(fresh)
    setEditing(null)
    editingRef.current = null
    autoSavedRef.current = false
    createdByAutoSaveRef.current = false
    baselineIsLiveRef.current = false
    baselineSeoRef.current = null
    applyFormState(fresh)
    setBaseline(fresh)
    setUndoneDraft(null)
    setSlugTouched(false)
    setShowSeo(false)
    setIsPublished(false)
    setAutoSaveState("idle")
    setLastSavedTime(null)
    saveGenRef.current += 1
    lastSavedSeoRef.current = { seoTitle: "", seoDesc: "" }
    lastSavedSnapshotRef.current = snap
    setLastSavedSnapshot(snap)
    setError(null)
    setNotice(null)
    setEditorOpen(true)
  }

  const openEdit = async (row: CmsPageRow) => {
    if (isRowLockedForUser(row.slug)) {
      setError(
        `Podstrona /${row.slug} jest chroniona i może ją edytować wyłącznie Super Admin.`
      )
      return
    }
    setError(null)
    setNotice(null)
    try {
      const res = await panelFetch<{ data: CmsPageRow }>(
        `/cm/api::page.page/${row.documentId}`
      )
      const full = res.data ?? row
      if (isRowLockedForUser(full.slug)) {
        setError(
          `Podstrona /${full.slug} jest chroniona i może ją edytować wyłącznie Super Admin.`
        )
        return
      }
      const nextState: PageFormState = {
        heading: full.heading ?? "",
        slug: full.slug ?? "",
        description: full.description ?? "",
        content: full.content ?? "",
        seoTitle: full.seo?.metaTitle ?? "",
        seoDesc: full.seo?.metaDescription ?? "",
      }
      const snap = serializePageForm(nextState)
      setEditing(full)
      editingRef.current = full
      autoSavedRef.current = false
      createdByAutoSaveRef.current = false
      baselineIsLiveRef.current = getPublishStatus(full) === "published"
      baselineSeoRef.current = full.seo ?? null
      applyFormState(nextState)
      setBaseline(nextState)
      setUndoneDraft(null)
      setSlugTouched(true)
      setShowSeo(Boolean(nextState.seoTitle || nextState.seoDesc))
      setIsPublished(getPublishBadgeInfo(full, "f").isPublished)
      setAutoSaveState("idle")
      setLastSavedTime(null)
      saveGenRef.current += 1
      lastSavedSeoRef.current = {
        seoTitle: nextState.seoTitle,
        seoDesc: nextState.seoDesc,
      }
      lastSavedSnapshotRef.current = snap
      setLastSavedSnapshot(snap)
      setPreviewTarget(null)
      setEditorOpen(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania strony.")
    }
  }

  const openRowPreview = async (row: CmsPageRow) => {
    setLoadingPreview(true)
    setError(null)
    try {
      const res = await panelFetch<{ data: CmsPageRow }>(
        `/cm/api::page.page/${row.documentId}`
      )
      const full = res.data ?? row
      setPreviewTarget({
        heading: full.heading ?? "Bez nagłówka",
        slug: full.slug ?? "",
        description: full.description ?? "",
        content: full.content ?? "",
        isPublished: getPublishBadgeInfo(full, "f").isPublished,
        isProtectedForUser: isRowLockedForUser(full.slug),
        sourceRow: full,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd podglądu podstrony.")
    } finally {
      setLoadingPreview(false)
    }
  }

  const currentFormState: PageFormState = {
    heading,
    slug,
    description,
    content,
    seoTitle,
    seoDesc,
  }
  const pageSnapshot = serializePageForm(currentFormState)
  const latestSnapshotRef = useRef(pageSnapshot)
  latestSnapshotRef.current = pageSnapshot
  const baselineSnapshot = serializePageForm(baseline)
  const canSaveEditor = editing ? perms.update : perms.create
  const hasUnsavedChanges =
    editorOpen &&
    canSaveEditor &&
    (pageSnapshot !== lastSavedSnapshot ||
      autoSaveState === "pending" ||
      autoSaveState === "saving")
  const canResetToBaseline = editorOpen && pageSnapshot !== baselineSnapshot

  useEffect(() => {
    if (!autoSaveEnabled || !editorOpen || !canSaveEditor) return
    if (!heading.trim() || !slug.trim()) return
    if (isRowLockedForUser(slugifyPolish(slug))) return
    if (pageSnapshot === lastSavedSnapshotRef.current) return
    if (manualBusyRef.current) return

    setAutoSaveState("pending")
    clearAutoSaveTimer()
    const badSeo = validateSeo(seoTitle, seoDesc) !== null
    const effectiveSavedSnapshot = badSeo
      ? serializePageForm({
          ...currentFormState,
          seoTitle: lastSavedSeoRef.current.seoTitle,
          seoDesc: lastSavedSeoRef.current.seoDesc,
        })
      : pageSnapshot

    const runAutoSave = async () => {
      const myGen = saveGenRef.current
      autoSavingRef.current = true
      setAutoSaveState("saving")
      try {
        const cleanSlug = slugifyPolish(slug)
        if (isRowLockedForUser(cleanSlug)) {
          setAutoSaveState("error")
          return
        }
        const curEditing = editingRef.current
        const data: Record<string, unknown> = {
          heading: heading.trim(),
          slug: cleanSlug,
          description: description.trim(),
          content,
        }
        if (!badSeo) {
          data.seo = buildSeoPayload(seoTitle, seoDesc, curEditing?.seo ?? null)
        }
        const res = curEditing
          ? await panelFetch<{ data?: CmsPageRow }>(
              `/cm/api::page.page/${curEditing.documentId}`,
              {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data, publish: false }),
              }
            )
          : await panelFetch<{ data?: CmsPageRow }>("/cm/api::page.page", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data, publish: false }),
            })
        autoSavedRef.current = true
        if (res.data) {
          if (!curEditing) createdByAutoSaveRef.current = true
          editingRef.current = res.data
          setEditing(res.data)
        }
        if (myGen !== saveGenRef.current) return
        if (!badSeo) {
          lastSavedSeoRef.current = { seoTitle, seoDesc }
        }
        lastSavedSnapshotRef.current = effectiveSavedSnapshot
        setLastSavedSnapshot(effectiveSavedSnapshot)
        setLastSavedTime(
          new Intl.DateTimeFormat("pl-PL", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Europe/Warsaw",
          }).format(new Date())
        )
        if (latestSnapshotRef.current === effectiveSavedSnapshot) {
          setAutoSaveState("saved")
        } else {
          setAutoSaveState("pending")
        }
      } catch {
        if (myGen === saveGenRef.current) {
          setAutoSaveState("error")
        }
      } finally {
        autoSavingRef.current = false
        if (
          myGen === saveGenRef.current &&
          latestSnapshotRef.current !== lastSavedSnapshotRef.current &&
          !manualBusyRef.current
        ) {
          setAutoSaveTick((t) => t + 1)
        }
      }
    }

    autoSaveTimerRef.current = setTimeout(() => {
      if (autoSavingRef.current || manualBusyRef.current) return
      autoSavePromiseRef.current = runAutoSave()
    }, autoSaveIntervalMs)

    return () => clearAutoSaveTimer()
  }, [
    autoSaveEnabled,
    autoSaveIntervalMs,
    autoSaveTick,
    canSaveEditor,
    content,
    description,
    editorOpen,
    heading,
    isRowLockedForUser,
    pageSnapshot,
    seoDesc,
    seoTitle,
    slug,
  ])

  const handleSave = useCallback(
    async (publish: boolean): Promise<boolean> => {
      if (!heading.trim() || !slug.trim()) {
        setError("Nagłówek i adres URL (slug) są wymagane.")
        return false
      }
      const cleanSlug = slugifyPolish(slug)
      if (isRowLockedForUser(cleanSlug)) {
        setError(
          `Adres /${cleanSlug} jest chroniony i może go zmieniać wyłącznie Super Admin.`
        )
        return false
      }
      const seoError = validateSeo(seoTitle, seoDesc)
      if (seoError) {
        setShowSeo(true)
        setError(seoError)
        return false
      }
      clearAutoSaveTimer()
      saveGenRef.current += 1
      manualBusyRef.current = true
      setSaving(true)
      setError(null)
      setNotice(null)
      try {
        // Trwający autozapis nowej podstrony zaraz poda jej identyfikator.
        // Bez czekania powstałaby druga podstrona.
        await autoSavePromiseRef.current
        const curEditing = editingRef.current
        const data: Record<string, unknown> = {
          heading: heading.trim(),
          slug: cleanSlug,
          description: description.trim(),
          content,
          seo: buildSeoPayload(seoTitle, seoDesc, curEditing?.seo ?? null),
        }
        if (curEditing) {
          const res = await panelFetch<{ data?: CmsPageRow }>(
            `/cm/api::page.page/${curEditing.documentId}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data, publish: publish && perms.publish }),
            }
          )
          if (res.data) {
            editingRef.current = res.data
            setEditing(res.data)
          }
        } else {
          const res = await panelFetch<{ data?: CmsPageRow }>(
            "/cm/api::page.page",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data, publish: publish && perms.publish }),
            }
          )
          if (res.data) {
            editingRef.current = res.data
            setEditing(res.data)
          }
        }
        setSlug(cleanSlug)
        const savedCopy: PageFormState = {
          heading,
          slug: cleanSlug,
          description,
          content,
          seoTitle,
          seoDesc,
        }
        const savedSnap = serializePageForm(savedCopy)
        autoSavedRef.current = false
        createdByAutoSaveRef.current = false
        baselineIsLiveRef.current = publish && perms.publish
        baselineSeoRef.current = editingRef.current?.seo ?? null
        lastSavedSeoRef.current = { seoTitle, seoDesc }
        lastSavedSnapshotRef.current = savedSnap
        setLastSavedSnapshot(savedSnap)
        setBaseline(savedCopy)
        setUndoneDraft(null)
        setAutoSaveState("saved")
        setLastSavedTime(
          new Intl.DateTimeFormat("pl-PL", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Europe/Warsaw",
          }).format(new Date())
        )
        setIsPublished(publish && perms.publish ? true : isPublished)
        await load()
        setNotice(
          publish && perms.publish
            ? "Zapisano i opublikowano podstronę."
            : "Zapisano szkic podstrony."
        )
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : "Błąd zapisu podstrony.")
        return false
      } finally {
        manualBusyRef.current = false
        setSaving(false)
        setAutoSaveTick((t) => t + 1)
      }
    },
    [
      content,
      description,
      heading,
      isPublished,
      isRowLockedForUser,
      load,
      perms.publish,
      seoDesc,
      seoTitle,
      slug,
    ]
  )

  /** Przywraca formularz i szkic w Strapi do stanu sprzed zmian. */
  const revertToBaseline = async () => {
    clearAutoSaveTimer()
    saveGenRef.current += 1
    manualBusyRef.current = true
    setSaving(true)
    applyFormState(baseline)
    const snap = serializePageForm(baseline)
    lastSavedSeoRef.current = {
      seoTitle: baseline.seoTitle,
      seoDesc: baseline.seoDesc,
    }
    lastSavedSnapshotRef.current = snap
    setLastSavedSnapshot(snap)
    setAutoSaveState("idle")
    try {
      await autoSavePromiseRef.current
      const documentId = editingRef.current?.documentId
      if (!autoSavedRef.current || !documentId) return
      const { deleted } = await revertAutoSavedDraft({
        uid: "api::page.page",
        documentId,
        createdByAutoSave: createdByAutoSaveRef.current,
        baselineIsLive: baselineIsLiveRef.current,
        baselineData: {
          heading: baseline.heading,
          slug: baseline.slug,
          description: baseline.description,
          content: baseline.content,
          seo: buildSeoPayload(
            baseline.seoTitle,
            baseline.seoDesc,
            baselineSeoRef.current
          ),
        },
        perms,
      })
      autoSavedRef.current = false
      if (deleted) {
        createdByAutoSaveRef.current = false
        editingRef.current = null
        setEditing(null)
      }
    } finally {
      manualBusyRef.current = false
      setSaving(false)
      setAutoSaveTick((t) => t + 1)
    }
  }

  const handleResetToBaseline = async () => {
    setError(null)
    setNotice(null)
    setUndoneDraft(currentFormState)
    try {
      await revertToBaseline()
      setNotice("Przywrócono początkowy stan podstrony.")
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Nie udało się cofnąć szkicu."
      )
    }
  }

  const handleRestoreUndone = () => {
    if (!undoneDraft) return
    clearAutoSaveTimer()
    saveGenRef.current += 1
    applyFormState(undoneDraft)
    setUndoneDraft(null)
    setNotice(null)
  }

  useUnsavedChangesGuard({
    isDirty: hasUnsavedChanges,
    label: "Podstrony",
    onSave: () => handleSave(false),
    onDiscard: revertToBaseline,
  })

  const handleUnpublish = async () => {
    const curEditing = editingRef.current
    if (!curEditing) return
    clearAutoSaveTimer()
    manualBusyRef.current = true
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await panelFetch(`/cm/api::page.page/${curEditing.documentId}/publish`, {
        method: "DELETE",
      })
      setIsPublished(false)
      baselineIsLiveRef.current = false
      await load()
      setNotice("Cofnięto publikację — podstrona jest teraz szkicem.")
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Błąd cofania publikacji."
      )
    } finally {
      manualBusyRef.current = false
      setSaving(false)
      setAutoSaveTick((t) => t + 1)
    }
  }

  const handleDelete = async (row: CmsPageRow) => {
    if (isRowLockedForUser(row.slug)) {
      setError(
        `Podstrona /${row.slug} jest chroniona i może ją usunąć wyłącznie Super Admin.`
      )
      return
    }
    if (!confirm(`Usunąć podstronę „${row.heading}”?`)) return
    clearAutoSaveTimer()
    try {
      await panelFetch(`/cm/api::page.page/${row.documentId}`, {
        method: "DELETE",
      })
      if (editingRef.current?.documentId === row.documentId) {
        setEditorOpen(false)
        setEditing(null)
        editingRef.current = null
      }
      setPreviewTarget(null)
      await load()
      setNotice("Usunięto podstronę.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.")
    }
  }

  const previewModal = (
    <Modal
      open={Boolean(previewTarget)}
      onClose={() => setPreviewTarget(null)}
      title="Podgląd podstrony"
      maxWidth="max-w-4xl"
    >
      {previewTarget && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-gradient-to-r from-brand-soft/70 via-white to-slate-50 p-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-brand ring-1 ring-slate-200">
                  /{previewTarget.slug || "..."}
                </span>
                <Badge
                  variant={previewTarget.isPublished ? "success" : "warning"}
                >
                  {previewTarget.isPublished ? "Opublikowana" : "Szkic"}
                </Badge>
                {previewTarget.isProtectedForUser && (
                  <Badge variant="warning">
                    <Lock className="mr-1 h-3 w-3" /> Tylko Super Admin
                  </Badge>
                )}
              </div>
              <h2 className="text-2xl font-bold text-brand-navy">
                {previewTarget.heading || "Bez nagłówka"}
              </h2>
              {previewTarget.description && (
                <p className="text-sm text-slate-600">
                  {previewTarget.description}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {previewTarget.isPublished && previewTarget.slug && (
                <a
                  href={`${publicSiteUrl}/${previewTarget.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:border-brand hover:text-brand"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Otwórz na stronie
                </a>
              )}
              {previewTarget.sourceRow &&
                perms.update &&
                !previewTarget.isProtectedForUser &&
                !editorOpen && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void openEdit(previewTarget.sourceRow!)}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edytuj
                  </Button>
                )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            {previewTarget.content.trim() ? (
              <MarkdownPreview markdown={previewTarget.content} />
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">
                Brak treści na tej podstronie.
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  )

  if (editorOpen) {
    const cleanSlug = slugifyPolish(slug || heading)
    const canSave = editing ? perms.update : perms.create
    const lastEditor = formatUpdatedBy(editing)

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Button
              size="icon"
              variant="outline"
              className="shrink-0"
              onClick={() =>
                confirmNavigation(() => {
                  clearAutoSaveTimer()
                  setEditorOpen(false)
                  void load()
                })
              }
              title="Powrót do listy podstron"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {editing ? "Edycja podstrony" : "Nowa podstrona"}
                </h1>
                <Badge variant={isPublished ? "success" : "warning"}>
                  {isPublished ? "Opublikowana" : "Szkic"}
                </Badge>
                {isRowProtected(cleanSlug) && (
                  <Badge variant="info">
                    <Lock className="mr-1 h-3 w-3" /> Chroniona
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 flex h-5 items-center gap-x-2 overflow-hidden text-xs text-slate-500">
                {autoSaveState === "saving" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-slate-500">
                    <Cloud className="h-3.5 w-3.5 animate-pulse" /> Zapisywanie
                    szkicu...
                  </span>
                ) : autoSaveState === "error" ? (
                  <span className="shrink-0 text-red-600">
                    Błąd autozapisu — użyj „Zapisz szkic”
                  </span>
                ) : autoSaveState === "pending" ||
                  (!autoSaveEnabled && hasUnsavedChanges) ? (
                  <span className="shrink-0 text-amber-600">
                    Niezapisane zmiany
                  </span>
                ) : autoSaveState === "saved" && lastSavedTime ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700">
                    <Check className="h-3.5 w-3.5" /> Zapisano szkic (
                    {lastSavedTime})
                  </span>
                ) : (
                  <span className="truncate font-mono">
                    {publicSiteUrl}/{cleanSlug || "..."}
                    {lastEditor ? ` • Ostatnia zmiana: ${lastEditor}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              disabled={saving || !canResetToBaseline}
              onClick={() => void handleResetToBaseline()}
              title="Przywróć stan sprzed zmian"
            >
              <RotateCcw className="h-4 w-4" /> Cofnij zmiany
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                setPreviewTarget({
                  heading,
                  slug: cleanSlug,
                  description,
                  content,
                  isPublished,
                  isProtectedForUser: isRowLockedForUser(cleanSlug),
                })
              }
            >
              <Eye className="h-4 w-4" /> Podgląd strony
            </Button>
            {canSave && (
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => void handleSave(false)}
              >
                <Save className="h-4 w-4" /> Zapisz szkic
              </Button>
            )}
            {canSave && perms.publish && (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave(true)}
              >
                <Send className="h-4 w-4" /> Opublikuj
              </Button>
            )}
            {editing && isPublished && perms.publish && (
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => void handleUnpublish()}
              >
                Cofnij publikację
              </Button>
            )}
            {editing && perms.delete && (
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => void handleDelete(editing)}
              >
                <Trash2 className="h-4 w-4" /> Usuń
              </Button>
            )}
          </div>
        </div>

        {error && <AlertBanner variant="error">{error}</AlertBanner>}
        {notice && (
          <AlertBanner variant="success">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{notice}</span>
              {undoneDraft && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={handleRestoreUndone}
                >
                  <Undo2 className="h-3.5 w-3.5" /> Przywróć cofnięte
                </Button>
              )}
            </div>
          </AlertBanner>
        )}

        <Card className="space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="page-heading">Nagłówek podstrony *</Label>
              <Input
                id="page-heading"
                value={heading}
                onChange={(e) => {
                  const val = e.target.value
                  setHeading(val)
                  if (!slugTouched) setSlug(slugifyPolish(val))
                }}
                placeholder="np. Biblioteka szkolna"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="page-slug">Adres URL (slug) *</Label>
              <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
                <span className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                  /
                </span>
                <input
                  id="page-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setSlug(e.target.value)
                  }}
                  placeholder="biblioteka-szkolna"
                  className="h-10 w-full px-3 font-mono text-sm text-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="page-desc">Krótki opis (opcjonalne)</Label>
            <Textarea
              id="page-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Podtytuł wyświetlany pod nagłówkiem podstrony..."
            />
          </div>

          <MarkdownEditor
            label="Treść podstrony"
            value={content}
            onChange={setContent}
            minHeight={360}
          />

          <div className="border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setShowSeo((s) => !s)}
              className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showSeo ? "rotate-180" : ""}`}
              />
              Ustawienia SEO (zaawansowane)
            </button>
            {showSeo && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>SEO: Tytuł</Label>
                  <Input
                    placeholder="Tytuł dla wyszukiwarek (max 60 znaków)"
                    maxLength={SEO_TITLE_MAX}
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>SEO: Opis</Label>
                  <Input
                    placeholder="Opis dla wyszukiwarek (150–220 znaków)"
                    value={seoDesc}
                    onChange={(e) => setSeoDesc(e.target.value)}
                  />
                  <p className="text-xs text-slate-500">
                    Od {SEO_DESCRIPTION_MIN} do {SEO_DESCRIPTION_MAX} znaków,
                    teraz {seoDesc.trim().length}.
                  </p>
                </div>
              </div>
            )}
          </div>
        </Card>

        {previewModal}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Podstrony</h1>
            <Badge variant="info">{rows.length}</Badge>
            <Badge variant="success">Opublikowane: {publishedCount}</Badge>
            {draftCount > 0 && (
              <Badge variant="warning">Szkice: {draftCount}</Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Statyczne podstrony informacyjne dostępne pod adresem{" "}
            <code>/&lt;slug&gt;</code>. Możesz je podejrzeć przed edycją lub
            otworzyć w pełnym edytorze.
          </p>
        </div>
        {perms.create && (
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nowa podstrona
          </Button>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj po tytule, adresie lub opisie..."
              className="pl-9"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            {(
              [
                ["", "Wszystkie"],
                ["published", "Opublikowane"],
                ["draft", "Szkice"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`cursor-pointer rounded-md px-3 py-1.5 transition ${
                  statusFilter === val
                    ? "bg-white font-semibold text-brand shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}
      {notice && <AlertBanner variant="success">{notice}</AlertBanner>}

      {loading ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Ładowanie podstron...
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Brak podstron spełniających kryteria.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((r) => {
            const badge = getPublishBadgeInfo(r, "f")
            const editor = formatUpdatedBy(r)
            const protectedRow = isRowProtected(r.slug)
            const lockedForUser = !isSuperAdmin && protectedRow
            return (
              <Card
                key={r.documentId}
                className={`flex flex-col justify-between gap-3 p-4 transition ${
                  lockedForUser
                    ? "border-slate-200 bg-slate-50/70"
                    : "hover:border-brand/40 hover:shadow-sm"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          lockedForUser
                            ? "bg-amber-100 text-amber-700"
                            : "bg-brand-soft text-brand"
                        }`}
                      >
                        {lockedForUser ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <FileCode2 className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-slate-900">
                          {r.heading || "Bez nagłówka"}
                        </h2>
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono text-xs text-brand">
                            /{r.slug}
                          </span>
                          {badge.isPublished && r.slug && (
                            <a
                              href={`${publicSiteUrl}/${r.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Otwórz na stronie szkoły"
                              className="text-slate-400 hover:text-brand"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {protectedRow && (
                        <Badge variant={lockedForUser ? "warning" : "info"}>
                          <Lock className="mr-1 h-3 w-3" />
                          {lockedForUser ? "Tylko Super Admin" : "Chroniona"}
                        </Badge>
                      )}
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                  </div>

                  {r.description?.trim() && (
                    <p className="line-clamp-2 text-xs text-slate-600">
                      {r.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                    {r.updatedAt && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatPolishDate(r.updatedAt)}
                      </span>
                    )}
                    {editor && (
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {editor}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loadingPreview}
                      onClick={() => void openRowPreview(r)}
                    >
                      <Eye className="h-3.5 w-3.5" /> Podgląd
                    </Button>
                    {perms.update && !lockedForUser && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void openEdit(r)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edytuj
                      </Button>
                    )}
                    {perms.delete && !lockedForUser && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Usuń podstronę"
                        onClick={() => void handleDelete(r)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {previewModal}
    </div>
  )
}
