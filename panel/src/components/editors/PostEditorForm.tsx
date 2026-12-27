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
  Textarea,
} from "@/components/ui/primitives"
import { useStagger } from "@/components/ui/Stagger"
import {
  useConfirmNavigation,
  useUnsavedChangesGuard,
} from "@/components/UnsavedChangesProvider"
import {
  appendAuthorSignature,
  normalizeArticlePayload,
  readAuthorSignature,
  resolveInitialSignatureState,
  SEO_DESCRIPTION_MAX,
  SEO_DESCRIPTION_MIN,
  SEO_TITLE_MAX,
  stripAuthorSignature,
  validateSeo,
} from "@/lib/daily-helpers"
import { revertAutoSavedDraft } from "@/lib/draft-revert"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  getPublishStatus,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Cloud,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Undo2,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

export interface PostInitialData {
  documentId?: string
  title?: string
  description?: string
  content?: string
  customDate?: string | null
  updatedAt?: string | null
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
  image?: MediaValue | null
  redirect?: { name?: string; url?: string } | null
  seo?: (Record<string, unknown> & {
    metaTitle?: string
    metaDescription?: string
  }) | null
}

interface PostFormState {
  title: string
  description: string
  content: string
  image: MediaValue | null
  customDate: string
  redirectName: string
  redirectUrl: string
  seoTitle: string
  seoDescription: string
  sigEnabled: boolean
  sigValue: string
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function serializeFormState(s: PostFormState): string {
  return JSON.stringify({
    title: s.title,
    description: s.description,
    content: s.content,
    imageId: s.image?.id ?? null,
    customDate: s.customDate,
    redirectName: s.redirectName,
    redirectUrl: s.redirectUrl,
    seoTitle: s.seoTitle,
    seoDescription: s.seoDescription,
    sigEnabled: s.sigEnabled,
    sigValue: s.sigValue,
  })
}

export function PostEditorForm({
  kind,
  perms,
  initial,
  authorName = "",
  isSuperAdmin = false,
  currentUserId = null,
  autoSignatureEnabled = true,
  autoSaveEnabled = true,
  autoSaveIntervalMs = 2500,
}: {
  kind: "article" | "announcement"
  perms: CrudPerms
  initial?: PostInitialData
  authorName?: string
  isSuperAdmin?: boolean
  currentUserId?: number | null
  autoSignatureEnabled?: boolean
  autoSaveEnabled?: boolean
  autoSaveIntervalMs?: number
}) {
  const stagger = useStagger()
  const router = useRouter()
  const { confirmNavigation } = useConfirmNavigation()
  const isArticle = kind === "article"
  const uid = isArticle ? "api::article.article" : "api::announcement.announcement"
  const baseRoute = isArticle ? "/aktualnosci" : "/ogloszenia"

  const [originalSig] = useState(() =>
    isArticle ? readAuthorSignature(initial?.content) : null
  )
  const initialSig = resolveInitialSignatureState({
    isNew: !initial?.documentId,
    isSuperAdmin,
    existingContent: initial?.content,
    createdById: initial?.createdBy?.id ?? null,
    currentUserId,
    currentUserName: authorName,
    keepExisting: true,
  })

  const makeInitialState = (): PostFormState => ({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    content: isArticle
      ? stripAuthorSignature(initial?.content ?? "")
      : (initial?.content ?? ""),
    image: initial?.image ?? null,
    customDate: toDatetimeLocal(initial?.customDate),
    redirectName: initial?.redirect?.name ?? "",
    redirectUrl: initial?.redirect?.url ?? "",
    seoTitle: initial?.seo?.metaTitle ?? "",
    seoDescription: initial?.seo?.metaDescription ?? "",
    sigEnabled:
      isArticle && (autoSignatureEnabled || isSuperAdmin || originalSig)
        ? initialSig.enabled
        : false,
    sigValue: initialSig.value,
  })

  const [initialForm] = useState<PostFormState>(makeInitialState)
  const [baseline, setBaseline] = useState<PostFormState>(initialForm)
  const [undoneDraft, setUndoneDraft] = useState<PostFormState | null>(null)

  const [documentId, setDocumentId] = useState(initial?.documentId ?? "")
  const [title, setTitle] = useState(initialForm.title)
  const [description, setDescription] = useState(initialForm.description)
  const [content, setContent] = useState(initialForm.content)
  const [sigEnabled, setSigEnabled] = useState(initialForm.sigEnabled)
  const [sigValue, setSigValue] = useState(initialForm.sigValue)
  const [image, setImage] = useState<MediaValue | null>(initialForm.image)
  const [customDate, setCustomDate] = useState(initialForm.customDate)
  const [redirectName, setRedirectName] = useState(initialForm.redirectName)
  const [redirectUrl, setRedirectUrl] = useState(initialForm.redirectUrl)
  const [seoTitle, setSeoTitle] = useState(initialForm.seoTitle)
  const [seoDescription, setSeoDescription] = useState(
    initialForm.seoDescription
  )
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [isPublished, setIsPublished] = useState(
    getPublishBadgeInfo(initial).isPublished
  )
  const [saving, setSaving] = useState(false)
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle")
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null)
  const [message, setMessage] = useState<{
    type: "success" | "error" | "info"
    text: string
  } | null>(null)

  const docIdRef = useRef(documentId)
  docIdRef.current = documentId
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoSavingRef = useRef(false)
  const autoSavePromiseRef = useRef<Promise<void> | null>(null)
  // Co autozapis zmienił w Strapi od ostatniego świadomego zapisu.
  const autoSavedRef = useRef(false)
  const createdByAutoSaveRef = useRef(false)
  const baselineIsLiveRef = useRef(getPublishStatus(initial) === "published")
  const baselineDataRef = useRef<Record<string, unknown> | null>(null)
  const manualBusyRef = useRef(false)
  const saveGenRef = useRef(0)
  const [autoSaveTick, setAutoSaveTick] = useState(0)

  const currentFormState: PostFormState = {
    title,
    description,
    content,
    image,
    customDate,
    redirectName,
    redirectUrl,
    seoTitle,
    seoDescription,
    sigEnabled,
    sigValue,
  }

  const snapshot = serializeFormState(currentFormState)
  const latestSnapshotRef = useRef(snapshot)
  latestSnapshotRef.current = snapshot
  const baselineSnapshot = serializeFormState(baseline)
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string>(snapshot)
  const lastSavedSnapshotRef = useRef<string>(snapshot)
  lastSavedSnapshotRef.current = lastSavedSnapshot
  const lastSavedSeoRef = useRef({
    seoTitle: initialForm.seoTitle,
    seoDescription: initialForm.seoDescription,
  })

  const canSave = documentId ? perms.update : perms.create
  const hasUnsavedChanges =
    canSave &&
    (snapshot !== lastSavedSnapshot ||
      autoSaveState === "pending" ||
      autoSaveState === "saving")
  const canResetToBaseline = snapshot !== baselineSnapshot

  const applyFormState = useCallback((state: PostFormState) => {
    setTitle(state.title)
    setDescription(state.description)
    setContent(state.content)
    setImage(state.image)
    setCustomDate(state.customDate)
    setRedirectName(state.redirectName)
    setRedirectUrl(state.redirectUrl)
    setSeoTitle(state.seoTitle)
    setSeoDescription(state.seoDescription)
    setSigEnabled(state.sigEnabled)
    setSigValue(state.sigValue)
  }, [])

  const buildPayload = useCallback(
    (forAutoSave = false) => {
      if (isArticle) {
        const badSeo = validateSeo(seoTitle, seoDescription) !== null
        const finalContent = sigEnabled
          ? appendAuthorSignature(content, sigValue, originalSig)
          : stripAuthorSignature(content)
        const payload = normalizeArticlePayload({
          title,
          description,
          content: finalContent,
          imageId: image?.id ?? null,
          customDate,
          redirectName,
          redirectUrl,
          seoTitle: forAutoSave && badSeo ? "" : seoTitle,
          seoDescription: forAutoSave && badSeo ? "" : seoDescription,
          existingSeo: initial?.seo ?? null,
        })
        if (forAutoSave && badSeo) {
          delete payload.seo
        }
        return payload
      }
      return {
        title: title.trim(),
        description: description.trim(),
        content,
        image: image?.id ?? null,
      }
    },
    [
      originalSig,
      content,
      customDate,
      description,
      image?.id,
      initial?.seo,
      isArticle,
      isSuperAdmin,
      redirectName,
      redirectUrl,
      seoDescription,
      seoTitle,
      sigEnabled,
      sigValue,
      title,
    ]
  )

  const clearAutoSaveTimer = () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
  }

  useEffect(() => {
    if (!autoSaveEnabled) return
    if (!canSave || !title.trim()) return
    if (snapshot === lastSavedSnapshotRef.current) return
    if (manualBusyRef.current) return

    setAutoSaveState("pending")
    clearAutoSaveTimer()
    const requestSnapshot = snapshot
    const badSeo = isArticle && validateSeo(seoTitle, seoDescription) !== null
    const effectiveSavedSnapshot = badSeo
      ? serializeFormState({
          ...currentFormState,
          seoTitle: lastSavedSeoRef.current.seoTitle,
          seoDescription: lastSavedSeoRef.current.seoDescription,
        })
      : requestSnapshot

    const runAutoSave = async () => {
      const myGen = saveGenRef.current
      autoSavingRef.current = true
      setAutoSaveState("saving")
      try {
        const data = buildPayload(true)
        const curId = docIdRef.current
        const res = curId
          ? await panelFetch<{
              data?: { documentId?: string; publishedAt?: string | null }
            }>(`/cm/${uid}/${curId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data, publish: false }),
            })
          : await panelFetch<{
              data?: { documentId?: string; publishedAt?: string | null }
            }>(`/cm/${uid}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data, publish: false }),
            })
        const nextId = res.data?.documentId || curId
        autoSavedRef.current = true
        if (!curId && nextId) {
          createdByAutoSaveRef.current = true
          docIdRef.current = nextId
          setDocumentId(nextId)
          window.history.replaceState(null, "", `/panel${baseRoute}/${nextId}`)
        }
        if (myGen !== saveGenRef.current) return
        if (!badSeo) {
          lastSavedSeoRef.current = { seoTitle, seoDescription }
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
    baseRoute,
    buildPayload,
    canSave,
    isArticle,
    seoDescription,
    seoTitle,
    snapshot,
    title,
    uid,
  ])

  const handleSave = useCallback(
    async (publish: boolean): Promise<boolean> => {
      if (!title.trim()) {
        setMessage({ type: "error", text: "Tytuł jest wymagany." })
        return false
      }
      const seoError = isArticle ? validateSeo(seoTitle, seoDescription) : null
      if (seoError) {
        setShowAdvanced(true)
        setMessage({ type: "error", text: seoError })
        return false
      }
      clearAutoSaveTimer()
      saveGenRef.current += 1
      manualBusyRef.current = true
      setSaving(true)
      setMessage(null)
      try {
        // Trwający autozapis nowego wpisu zaraz poda jego identyfikator.
        // Bez czekania powstałby drugi wpis.
        await autoSavePromiseRef.current
        const data = buildPayload(false)
        const curId = docIdRef.current
        let res: {
          data?: {
            documentId?: string
            publishedAt?: string | null
            status?: string
          }
        }
        if (curId) {
          res = await panelFetch(`/cm/${uid}/${curId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data, publish }),
          })
        } else {
          res = await panelFetch(`/cm/${uid}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data, publish }),
          })
        }
        const nextId = res.data?.documentId || curId
        if (!curId && nextId) {
          docIdRef.current = nextId
          setDocumentId(nextId)
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              `/panel${baseRoute}/${nextId}`
            )
          }
        }
        const savedCopy: PostFormState = {
          title,
          description,
          content,
          image,
          customDate,
          redirectName,
          redirectUrl,
          seoTitle,
          seoDescription,
          sigEnabled,
          sigValue,
        }
        const savedSnap = serializeFormState(savedCopy)
        autoSavedRef.current = false
        createdByAutoSaveRef.current = false
        baselineDataRef.current = data
        baselineIsLiveRef.current = publish
        lastSavedSeoRef.current = { seoTitle, seoDescription }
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
        setIsPublished(
          publish || getPublishBadgeInfo(res.data).isPublished || isPublished
        )
        setMessage({
          type: "success",
          text: publish
            ? "Zapisano i opublikowano wpis."
            : "Zapisano szkic wpisu.",
        })
        return true
      } catch (err) {
        setMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Błąd zapisu.",
        })
        return false
      } finally {
        manualBusyRef.current = false
        setSaving(false)
        setAutoSaveTick((t) => t + 1)
      }
    },
    [
      baseRoute,
      buildPayload,
      content,
      customDate,
      description,
      image,
      isArticle,
      isPublished,
      redirectName,
      redirectUrl,
      seoDescription,
      seoTitle,
      sigEnabled,
      sigValue,
      title,
      uid,
    ]
  )

  /** Przywraca formularz i szkic w Strapi do stanu sprzed zmian. */
  const revertToBaseline = async () => {
    clearAutoSaveTimer()
    saveGenRef.current += 1
    manualBusyRef.current = true
    setSaving(true)
    applyFormState(baseline)
    const snap = serializeFormState(baseline)
    lastSavedSeoRef.current = {
      seoTitle: baseline.seoTitle,
      seoDescription: baseline.seoDescription,
    }
    lastSavedSnapshotRef.current = snap
    setLastSavedSnapshot(snap)
    setAutoSaveState("idle")
    try {
      await autoSavePromiseRef.current
      if (!autoSavedRef.current || !docIdRef.current) return
      const { deleted } = await revertAutoSavedDraft({
        uid,
        documentId: docIdRef.current,
        createdByAutoSave: createdByAutoSaveRef.current,
        baselineIsLive: baselineIsLiveRef.current,
        baselineData:
          baselineDataRef.current ??
          (isArticle
            ? normalizeArticlePayload({
                title: baseline.title,
                description: baseline.description,
                content: initial?.content ?? "",
                imageId: baseline.image?.id ?? null,
                customDate: initial?.customDate ?? "",
                redirectName: baseline.redirectName,
                redirectUrl: baseline.redirectUrl,
                seoTitle: baseline.seoTitle,
                seoDescription: baseline.seoDescription,
                existingSeo: initial?.seo ?? null,
              })
            : {
                title: baseline.title,
                description: baseline.description,
                content: baseline.content,
                image: baseline.image?.id ?? null,
              }),
        perms,
      })
      autoSavedRef.current = false
      if (deleted) {
        createdByAutoSaveRef.current = false
        docIdRef.current = ""
        setDocumentId("")
        window.history.replaceState(null, "", `/panel${baseRoute}/nowy`)
      }
    } finally {
      manualBusyRef.current = false
      setSaving(false)
      setAutoSaveTick((t) => t + 1)
    }
  }

  const handleResetToBaseline = async () => {
    setMessage(null)
    setUndoneDraft(currentFormState)
    try {
      await revertToBaseline()
      setMessage({
        type: "info",
        text: "Przywrócono początkowy stan formularza.",
      })
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err instanceof Error ? err.message : "Nie udało się cofnąć szkicu.",
      })
    }
  }

  const handleRestoreUndone = () => {
    if (!undoneDraft) return
    clearAutoSaveTimer()
    saveGenRef.current += 1
    applyFormState(undoneDraft)
    setUndoneDraft(null)
    setMessage(null)
  }

  useUnsavedChangesGuard({
    isDirty: hasUnsavedChanges,
    label: isArticle ? "Aktualności" : "Ogłoszenia",
    onSave: () => handleSave(false),
    onDiscard: revertToBaseline,
  })

  const handleUnpublish = async () => {
    const curId = docIdRef.current
    if (!curId) return
    clearAutoSaveTimer()
    manualBusyRef.current = true
    setSaving(true)
    setMessage(null)
    try {
      await panelFetch(`/cm/${uid}/${curId}/publish`, { method: "DELETE" })
      setIsPublished(false)
      baselineIsLiveRef.current = false
      setMessage({
        type: "success",
        text: "Cofnięto publikację — wpis jest teraz szkicem.",
      })
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Błąd cofania publikacji.",
      })
    } finally {
      manualBusyRef.current = false
      setSaving(false)
      setAutoSaveTick((t) => t + 1)
    }
  }

  const handleDelete = async () => {
    const curId = docIdRef.current
    if (!curId) return
    if (!confirm("Czy na pewno trwale usunąć ten wpis?")) return
    clearAutoSaveTimer()
    manualBusyRef.current = true
    setSaving(true)
    try {
      await panelFetch(`/cm/${uid}/${curId}`, { method: "DELETE" })
      lastSavedSnapshotRef.current = snapshot
      setLastSavedSnapshot(snapshot)
      setAutoSaveState("idle")
      router.push(baseRoute)
      router.refresh()
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Nie udało się usunąć.",
      })
      manualBusyRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() => confirmNavigation(() => router.push(baseRoute))}
            className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Powrót do listy"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                {documentId
                  ? isArticle
                    ? "Edycja aktualności"
                    : "Edycja ogłoszenia"
                  : isArticle
                    ? "Nowa aktualność"
                    : "Nowe ogłoszenie"}
              </h1>
              <Badge variant={isPublished ? "success" : "warning"}>
                {isPublished ? "Opublikowany" : "Szkic"}
              </Badge>
            </div>
            <div className="mt-0.5 flex h-5 items-center gap-x-2 overflow-hidden text-xs text-slate-400">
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
                <span className="truncate">
                  {!isArticle
                    ? "Widoczne w aplikacji mobilnej / sekcji Samorządu."
                    : (() => {
                        const editor = formatUpdatedBy(initial)
                        return [
                          editor ? `Ostatnia zmiana: ${editor}` : "",
                          initial?.updatedAt
                            ? formatPolishDate(initial.updatedAt)
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" • ")
                      })()}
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
            title="Przywróć treść sprzed zmian"
          >
            <RotateCcw className="h-4 w-4" /> Cofnij zmiany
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
          {documentId && isPublished && perms.publish && (
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void handleUnpublish()}
            >
              Cofnij publikację
            </Button>
          )}
          {documentId && perms.delete && (
            <Button
              variant="danger"
              disabled={saving}
              onClick={() => void handleDelete()}
            >
              <Trash2 className="h-4 w-4" /> Usuń
            </Button>
          )}
        </div>
      </div>

      {isArticle && perms.publish && (
        <AlertBanner variant="info">
          Pierwsza publikacja aktualności automatycznie odświeża stronę szkoły
          oraz wysyła powiadomienie do aplikacji i na Discorda.
        </AlertBanner>
      )}

      {message && (
        <AlertBanner variant={message.type}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{message.text}</span>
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

      <Card className={cn(stagger, "space-y-5 p-5 sm:p-6")}>
        <div className="space-y-1.5">
          <Label htmlFor="post-title">Tytuł *</Label>
          <Input
            id="post-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Wpisz tytuł wpisu..."
          />
        </div>

        <MediaField
          label="Zdjęcie główne (okładka)"
          value={image}
          onChange={setImage}
          accept="image/*"
        />

        <div className="space-y-1.5">
          <Label htmlFor="post-desc">Krótki opis / zajawka (opcjonalne)</Label>
          <Textarea
            id="post-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Krótkie podsumowanie widoczne na liście aktualności..."
          />
        </div>

        <MarkdownEditor
          value={content}
          onChange={setContent}
          label="Treść wpisu"
          minHeight={320}
        />

        {isArticle && isSuperAdmin && (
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

        {isArticle && (
          <div className="border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setShowAdvanced((s) => !s)}
              className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
              />
              Opcje dodatkowe (zaawansowane)
            </button>

            {showAdvanced && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="custom-date">
                    Własna data publikacji (opcjonalnie)
                  </Label>
                  <Input
                    id="custom-date"
                    type="datetime-local"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="redir-name">Tekst przycisku przekierowania</Label>
                  <Input
                    id="redir-name"
                    value={redirectName}
                    onChange={(e) => setRedirectName(e.target.value)}
                    placeholder="np. Zobacz szczegóły"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="redir-url">Adres URL przekierowania</Label>
                  <Input
                    id="redir-url"
                    value={redirectUrl}
                    onChange={(e) => setRedirectUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seo-title">SEO: Tytuł</Label>
                  <Input
                    id="seo-title"
                    maxLength={SEO_TITLE_MAX}
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seo-desc">SEO: Opis</Label>
                  <Input
                    id="seo-desc"
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                  />
                  <p className="text-xs text-slate-500">
                    Od {SEO_DESCRIPTION_MIN} do {SEO_DESCRIPTION_MAX} znaków,
                    teraz {seoDescription.trim().length}.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
