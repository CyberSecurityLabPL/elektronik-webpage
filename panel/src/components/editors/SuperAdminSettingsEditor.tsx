"use client"

import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Label,
} from "@/components/ui/primitives"
import {
  useConfirmNavigation,
  useUnsavedChangesGuard,
} from "@/components/UnsavedChangesProvider"
import { formatPolishDate, panelFetch } from "@/lib/panel-client"
import {
  DEFAULT_PANEL_SETTINGS,
  normalizeSlugKey,
  type AlertTemplate,
  type PanelSettings,
} from "@/lib/panel-settings-shared"
import {
  Database,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Lock,
  LogOut,
  Menu,
  Monitor,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  UserX,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react"

interface UploadFolder {
  id: number
  name: string
  pathLabel: string
}

interface ActiveSessionRow {
  deviceId: string
  userId: number
  email: string
  name: string
  roles: string[]
  deviceLabel: string
  ip: string | null
  rememberMe: boolean
  createdAt: number
  lastSeenAt: number
}

interface AdminUserRow {
  id: number
  firstname: string
  lastname: string | null
  email: string
  isActive: boolean
  roles: Array<{ id: number; name: string; code: string }>
}

export function SuperAdminSettingsEditor({
  initialSettings,
  strapiAdminUrl,
}: {
  initialSettings: PanelSettings
  strapiAdminUrl: string
}) {
  const router = useRouter()
  const { confirmNavigation } = useConfirmNavigation()
  const [settings, setSettings] = useState<PanelSettings>(initialSettings)
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(initialSettings)
  )
  const [savedObj, setSavedObj] = useState<PanelSettings>(initialSettings)
  const [newSlug, setNewSlug] = useState("")
  const [newTplLabel, setNewTplLabel] = useState("")
  const [newTplText, setNewTplText] = useState("")
  const [newFolderName, setNewFolderName] = useState("")
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [folders, setFolders] = useState<UploadFolder[]>([])
  const [sessions, setSessions] = useState<ActiveSessionRow[]>([])
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([])
  const [currentDeviceId, setCurrentDeviceId] = useState<string>("")
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [sessionBusy, setSessionBusy] = useState(false)
  const [kickUserId, setKickUserId] = useState<string>("")
  const [sessionMsg, setSessionMsg] = useState<{
    type: "success" | "error" | "info"
    text: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [revalidating, setRevalidating] = useState(false)
  const [msg, setMsg] = useState<{
    type: "success" | "error" | "info"
    text: string
  } | null>(null)
  const [revalidateMsg, setRevalidateMsg] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true)
    try {
      const res = await panelFetch<{
        currentDeviceId: string
        currentUserId: number
        sessions: ActiveSessionRow[]
        users: AdminUserRow[]
      }>("/sessions")
      setCurrentDeviceId(res.currentDeviceId ?? "")
      setCurrentUserId(res.currentUserId ?? null)
      setSessions(res.sessions ?? [])
      setAdminUsers(res.users ?? [])
    } catch (err) {
      setSessionMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się pobrać listy aktywnych sesji.",
      })
    } finally {
      setLoadingSessions(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    panelFetch<{ folders: UploadFolder[] }>("/media/folders")
      .then((res) => {
        if (active) setFolders(res.folders ?? [])
      })
      .catch(() => {})
    void loadSessions()
    return () => {
      active = false
    }
  }, [loadSessions])

  const currentSnapshot = JSON.stringify(settings)
  const isDirty = currentSnapshot !== savedSnapshot

  const handleSave = useCallback(async (): Promise<boolean> => {
    setSaving(true)
    setMsg(null)
    try {
      const res = await panelFetch<{ settings: PanelSettings }>("/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: settingsRef.current }),
      })
      const persisted = res.settings
      setSettings(persisted)
      setSavedObj(persisted)
      setSavedSnapshot(JSON.stringify(persisted))
      setMsg({
        type: "success",
        text: "Zapisano ustawienia Panelu Pracownika.",
      })
      return true
    } catch (err) {
      setMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się zapisać ustawień.",
      })
      return false
    } finally {
      setSaving(false)
    }
  }, [])

  const handleReset = useCallback(() => {
    setSettings(savedObj)
    setMsg(null)
  }, [savedObj])

  useUnsavedChangesGuard({
    isDirty,
    label: "Ustawienia Super Admina",
    onSave: handleSave,
    onDiscard: handleReset,
  })

  const handleAddSlug = () => {
    const clean = normalizeSlugKey(newSlug)
    if (!clean) return
    if (settings.protectedPageSlugs.includes(clean)) {
      setNewSlug("")
      return
    }
    setSettings((prev) => ({
      ...prev,
      protectedPageSlugs: [...prev.protectedPageSlugs, clean],
    }))
    setNewSlug("")
  }

  const handleRemoveSlug = (slug: string) => {
    setSettings((prev) => ({
      ...prev,
      protectedPageSlugs: prev.protectedPageSlugs.filter((s) => s !== slug),
    }))
  }

  const handleAddTemplate = () => {
    const label = newTplLabel.trim()
    const text = newTplText.trim()
    if (!label || !text) return
    const tpl: AlertTemplate = {
      id: `tpl-${Date.now()}`,
      label,
      text,
    }
    setSettings((prev) => ({
      ...prev,
      alertTemplates: [...prev.alertTemplates, tpl],
    }))
    setNewTplLabel("")
    setNewTplText("")
  }

  const handleRemoveTemplate = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      alertTemplates: prev.alertTemplates.filter((t) => t.id !== id),
    }))
  }

  const handleCreateFolder = async () => {
    const clean = newFolderName.trim()
    if (!clean || creatingFolder) return
    setCreatingFolder(true)
    setMsg(null)
    try {
      const res = await panelFetch<{
        folderId: number
        folders: UploadFolder[]
      }>("/media/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      })
      setFolders(res.folders ?? [])
      setSettings((prev) => ({
        ...prev,
        defaultUploadFolderId: res.folderId,
      }))
      setNewFolderName("")
      setMsg({
        type: "info",
        text: `Folder „${clean}” jest gotowy i wybrany — kliknij „Zapisz ustawienia”, aby potwierdzić.`,
      })
    } catch (err) {
      setMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się utworzyć folderu.",
      })
    } finally {
      setCreatingFolder(false)
    }
  }

  const handleRestoreDefaults = () => {
    if (
      !confirm(
        "Przywrócić domyślne ustawienia panelu? Zmiany zapiszą się dopiero po kliknięciu „Zapisz ustawienia”."
      )
    ) {
      return
    }
    setSettings({
      ...DEFAULT_PANEL_SETTINGS,
      protectedPageSlugs: [...DEFAULT_PANEL_SETTINGS.protectedPageSlugs],
      alertTemplates: DEFAULT_PANEL_SETTINGS.alertTemplates.map((t) => ({
        ...t,
      })),
    })
  }

  const handleRevokeSession = async (row: ActiveSessionRow) => {
    if (
      !confirm(
        `Wymusić wylogowanie sesji użytkownika ${row.name} (${row.deviceLabel})?`
      )
    ) {
      return
    }
    setSessionBusy(true)
    setSessionMsg(null)
    try {
      const res = await panelFetch<{
        revokedCount: number
        sessions: ActiveSessionRow[]
      }>("/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "session", deviceId: row.deviceId }),
      })
      setSessions(res.sessions ?? [])
      setSessionMsg({
        type: "success",
        text: `Zakończono sesję użytkownika ${row.name}. Zostanie wylogowany przy następnym żądaniu.`,
      })
    } catch (err) {
      setSessionMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się zakończyć sesji.",
      })
    } finally {
      setSessionBusy(false)
    }
  }

  const handleRevokeUser = async (userId: number, label: string) => {
    const isSelf = userId === currentUserId
    const promptText = isSelf
      ? "Wylogować wszystkie Twoje pozostałe urządzenia (bieżąca sesja pozostanie aktywna)?"
      : `Wymusić wylogowanie wszystkich sesji użytkownika „${label}”?`
    if (!confirm(promptText)) return
    setSessionBusy(true)
    setSessionMsg(null)
    try {
      const res = await panelFetch<{
        revokedCount: number
        sessions: ActiveSessionRow[]
      }>("/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "user", userId }),
      })
      setSessions(res.sessions ?? [])
      setSessionMsg({
        type: "success",
        text: isSelf
          ? `Zakończono Twoje pozostałe sesje (${res.revokedCount}).`
          : `Wymuszono wylogowanie konta „${label}” (unieważniono wszystkie aktywne sesje).`,
      })
    } catch (err) {
      setSessionMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się wylogować użytkownika.",
      })
    } finally {
      setSessionBusy(false)
    }
  }

  const handleRevokeAllOthers = async () => {
    if (
      !confirm(
        "Wymusić wylogowanie WSZYSTKICH innych użytkowników i pozostałych urządzeń? Twoja bieżąca sesja pozostanie aktywna."
      )
    ) {
      return
    }
    setSessionBusy(true)
    setSessionMsg(null)
    try {
      const res = await panelFetch<{
        revokedCount: number
        sessions: ActiveSessionRow[]
      }>("/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "all-others" }),
      })
      setSessions(res.sessions ?? [])
      setSessionMsg({
        type: "success",
        text: `Wymuszono wylogowanie wszystkich pozostałych sesji (${res.revokedCount} aktywnych na liście + wszystkie starsze ciasteczka innych użytkowników).`,
      })
    } catch (err) {
      setSessionMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się wylogować pozostałych sesji.",
      })
    } finally {
      setSessionBusy(false)
    }
  }

  const handleManualRevalidate = async () => {
    setRevalidating(true)
    setRevalidateMsg(null)
    try {
      const res = await panelFetch<{ ok: boolean; message: string }>(
        "/revalidate",
        { method: "POST" }
      )
      setRevalidateMsg({
        type: res.ok ? "success" : "error",
        text: res.message,
      })
    } catch (err) {
      setRevalidateMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Błąd odświeżania pamięci podręcznej.",
      })
    } finally {
      setRevalidating(false)
    }
  }

  const handleGuardedHubClick = (
    e: MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    if (!isDirty) return
    e.preventDefault()
    confirmNavigation(() => {
      router.push(href)
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Ustawienia Super Admina
            </h1>
            <Badge variant="info">Tylko Super Admin</Badge>
            <span
              className={
                isDirty ? "inline-flex" : "pointer-events-none invisible inline-flex"
              }
              aria-hidden={!isDirty}
            >
              <Badge variant="warning">Niezapisane zmiany</Badge>
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Centralne narzędzia administracyjne oraz konfiguracja działania
            Panelu Pracownika.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={saving || !isDirty}
            onClick={handleReset}
          >
            <RotateCcw className="h-4 w-4" /> Cofnij zmiany
          </Button>
          <Button
            variant="primary"
            disabled={saving || !isDirty}
            onClick={() => void handleSave()}
          >
            <Save className="h-4 w-4" />
            {saving ? "Zapisywanie..." : "Zapisz ustawienia"}
          </Button>
        </div>
      </div>

      {msg && <AlertBanner variant={msg.type}>{msg.text}</AlertBanner>}

      {/* 1. Superadmin content tools hub + cache revalidation */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Shield className="h-4 w-4 text-brand" />
              Narzędzia administracyjne i zaawansowane sekcje
            </h2>
            <p className="text-xs text-slate-500">
              Szybki dostęp do funkcji zarezerwowanych dla administratorów oraz
              ręcznego odświeżania pamięci podręcznej strony szkoły.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={revalidating}
            onClick={() => void handleManualRevalidate()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${revalidating ? "animate-spin" : ""}`}
            />
            {revalidating ? "Odświeżanie..." : "Odśwież cache strony"}
          </Button>
        </div>

        {revalidateMsg && (
          <AlertBanner variant={revalidateMsg.type}>
            {revalidateMsg.text}
          </AlertBanner>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={strapiAdminUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm font-medium text-slate-800 transition hover:border-brand hover:bg-brand-soft/30"
          >
            <span className="flex items-center gap-2.5">
              <Settings className="h-4 w-4 text-brand" />
              Panel Strapi Admin
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </a>

          <Link
            href="/pozostale/api%3A%3Asponsor.sponsor"
            onClick={(e) =>
              handleGuardedHubClick(e, "/pozostale/api%3A%3Asponsor.sponsor")
            }
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-medium text-slate-800 transition hover:border-brand hover:bg-brand-soft/20"
          >
            <Database className="h-4 w-4 text-brand" />
            Sponsorzy
          </Link>

          <Link
            href="/pozostale/api%3A%3Alanding-page.landing-page"
            onClick={(e) =>
              handleGuardedHubClick(
                e,
                "/pozostale/api%3A%3Alanding-page.landing-page"
              )
            }
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-medium text-slate-800 transition hover:border-brand hover:bg-brand-soft/20"
          >
            <Sparkles className="h-4 w-4 text-brand" />
            Strona główna (Landing)
          </Link>

          <Link
            href="/linki"
            onClick={(e) => handleGuardedHubClick(e, "/linki")}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-medium text-slate-800 transition hover:border-brand hover:bg-brand-soft/20"
          >
            <Menu className="h-4 w-4 text-brand" />
            Linki i Nawigacja
          </Link>
        </div>
      </Card>

      {/* 2. Protected subpages */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Lock className="h-4 w-4 text-brand" />
            Chronione podstrony (tylko Super Admin)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Podstrony o wskazanych adresach URL (slug) mogą być edytowane,
            publikowane i usuwane w Panelu Pracownika wyłącznie przez Super
            Admina. Pozostałe role widzą je tylko do podglądu.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {settings.protectedPageSlugs.length === 0 ? (
            <span className="text-xs text-slate-400">
              Brak chronionych podstron.
            </span>
          ) : (
            settings.protectedPageSlugs.map((slug) => (
              <span
                key={slug}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-medium text-amber-900"
              >
                <FileCode2 className="h-3.5 w-3.5 text-amber-600" />/{slug}
                <button
                  type="button"
                  onClick={() => handleRemoveSlug(slug)}
                  className="ml-0.5 cursor-pointer rounded-full p-0.5 text-amber-700 hover:bg-amber-200/70"
                  aria-label={`Usuń ochronę dla /${slug}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>

        <div className="flex max-w-md gap-2">
          <Input
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                handleAddSlug()
              }
            }}
            placeholder="np. autorzy, rodo, kontakt..."
            className="font-mono text-sm"
          />
          <Button variant="outline" onClick={handleAddSlug}>
            <Plus className="h-4 w-4" /> Dodaj slug
          </Button>
        </div>
      </Card>

      {/* 3. Auto-signatures & editor preferences */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <PenLine className="h-4 w-4 text-brand" />
              Automatyczne podpisy pracowników
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Określa, czy nowe wpisy tworzone przez zwykłych pracowników
              otrzymują automatyczny podpis w prawym dolnym rogu (Super Admin
              zawsze może go zmienić ręcznie).
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <input
                type="checkbox"
                checked={settings.autoSignatureArticles}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    autoSignatureArticles: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand"
              />
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Podpisy w Aktualnościach
                </p>
                <p className="text-xs text-slate-500">
                  Automatycznie dodaje imię i nazwisko pracownika pod treścią
                  nowych aktualności.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <input
                type="checkbox"
                checked={settings.autoSignatureSubstitutions}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    autoSignatureSubstitutions: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand"
              />
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Podpisy w Zastępstwach
                </p>
                <p className="text-xs text-slate-500">
                  Automatycznie podpisuje zastępstwa imieniem i nazwiskiem osoby
                  wprowadzającej.
                </p>
              </div>
            </label>
          </div>
        </Card>

        <Card className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <FolderOpen className="h-4 w-4 text-brand" />
              Preferencje edytora i wgrywania plików
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ustawienia autozapisu szkiców oraz domyślnego folderu w Bibliotece
              Mediów Strapi.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <input
              type="checkbox"
              checked={settings.autoSaveEnabled}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  autoSaveEnabled: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-slate-300 accent-brand"
            />
            <div>
              <p className="text-sm font-medium text-slate-800">
                Automatyczny zapis szkiców (Aktualności, Ogłoszenia, Podstrony)
              </p>
              <p className="text-xs text-slate-500">
                Po wyłączeniu szkice zapisują się dopiero po kliknięciu przycisku
                Zapisz / Opublikuj.
              </p>
            </div>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="autosave-interval">Opóźnienie autozapisu</Label>
              <select
                id="autosave-interval"
                disabled={!settings.autoSaveEnabled}
                value={settings.autoSaveIntervalMs}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    autoSaveIntervalMs: Number(e.target.value),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value={1500}>1,5 sekundy</option>
                <option value={2500}>2,5 sekundy (domyślnie)</option>
                <option value={5000}>5 sekund</option>
                <option value={10000}>10 sekund</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="default-upload-folder">
                Domyślny folder plików (poza Galerią)
              </Label>
              <select
                id="default-upload-folder"
                value={
                  settings.defaultUploadFolderId === null
                    ? ""
                    : String(settings.defaultUploadFolderId)
                }
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    defaultUploadFolderId:
                      e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">
                  Automatycznie: folder „uploads” (domyślnie)
                </option>
                <option value="0">Katalog główny Strapi (bez folderu)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.pathLabel}
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5 pt-1">
                <Input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      void handleCreateFolder()
                    }
                  }}
                  placeholder="Nowy folder (np. uploads)..."
                  className="h-8 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!newFolderName.trim() || creatingFolder}
                  onClick={() => void handleCreateFolder()}
                >
                  <Plus className="h-3.5 w-3.5" /> Utwórz
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* 4. Global alert templates */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Szablony Komunikatu globalnego
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Gotowe komunikaty widoczne jako przyciski szybkiego wyboru w zakładce
            Komunikat globalny.
          </p>
        </div>

        <div className="space-y-2">
          {settings.alertTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900">
                  {tpl.label}
                </p>
                <p className="text-xs text-slate-600">{tpl.text}</p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                title="Usuń szablon"
                onClick={() => handleRemoveTemplate(tpl.id)}
              >
                <Trash2 className="h-4 w-4 text-red-600" />
              </Button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
          <Input
            value={newTplLabel}
            onChange={(e) => setNewTplLabel(e.target.value)}
            placeholder="Nazwa szablonu (np. Lekcje 30 min)"
          />
          <Input
            value={newTplText}
            onChange={(e) => setNewTplText(e.target.value)}
            placeholder="Treść komunikatu do wstawienia..."
            className="sm:col-span-2"
          />
          <div className="flex items-center justify-between sm:col-span-3">
            <Button
              size="sm"
              variant="outline"
              disabled={!newTplLabel.trim() || !newTplText.trim()}
              onClick={handleAddTemplate}
            >
              <Plus className="h-4 w-4" /> Dodaj szablon
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleRestoreDefaults}
            >
              Przywróć domyślne ustawienia
            </Button>
          </div>
        </div>
      </Card>

      {/* 5. Active sessions & force logout */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Users className="h-4 w-4 text-brand" />
                Aktywne sesje w Panelu Pracownika
              </h2>
              <Badge variant="info">{sessions.length}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Podgląd zalogowanych urządzeń oraz możliwość natychmiastowego
              wymuszenia wylogowania konkretnej sesji lub całego konta.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={loadingSessions || sessionBusy}
              onClick={() => void loadSessions()}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingSessions ? "animate-spin" : ""}`}
              />
              Odśwież
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={sessionBusy}
              onClick={() => void handleRevokeAllOthers()}
            >
              <LogOut className="h-3.5 w-3.5" /> Wyloguj wszystkich innych
            </Button>
          </div>
        </div>

        {sessionMsg && (
          <AlertBanner variant={sessionMsg.type}>{sessionMsg.text}</AlertBanner>
        )}

        {loadingSessions ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Ładowanie aktywnych sesji...
          </p>
        ) : sessions.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Brak zarejestrowanych aktywnych sesji.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {sessions.map((row) => {
              const isCurrent = row.deviceId === currentDeviceId
              return (
                <div
                  key={row.deviceId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        isCurrent
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Monitor className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {row.name}
                        </span>
                        <span className="text-xs text-slate-500">
                          ({row.email})
                        </span>
                        {isCurrent && (
                          <Badge variant="success">Ta sesja</Badge>
                        )}
                        {row.roles.map((r) => (
                          <Badge key={r} variant="info">
                            {r}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {row.deviceLabel}
                        {row.ip ? ` • IP: ${row.ip}` : ""}
                        {row.rememberMe ? " • Zapamiętana" : ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Zalogowano:{" "}
                        {formatPolishDate(new Date(row.createdAt).toISOString())}{" "}
                        • Ostatnia aktywność:{" "}
                        {formatPolishDate(
                          new Date(row.lastSeenAt).toISOString()
                        )}
                      </p>
                    </div>
                  </div>

                  {!isCurrent && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={sessionBusy}
                        onClick={() => void handleRevokeSession(row)}
                      >
                        <LogOut className="h-3.5 w-3.5" /> Wyloguj sesję
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {adminUsers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <Label
              htmlFor="kick-user-select"
              className="text-xs text-slate-600"
            >
              Wymuś wylogowanie konta Strapi:
            </Label>
            <select
              id="kick-user-select"
              value={kickUserId}
              onChange={(e) => setKickUserId(e.target.value)}
              className="h-9 min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 sm:max-w-sm"
            >
              <option value="">Wybierz użytkownika...</option>
              {adminUsers.map((u) => {
                const fullName =
                  [u.firstname, u.lastname].filter(Boolean).join(" ") || u.email
                const roleStr = u.roles.map((r) => r.name).join(", ")
                return (
                  <option key={u.id} value={String(u.id)}>
                    {fullName} ({u.email}){roleStr ? ` — ${roleStr}` : ""}
                    {u.id === currentUserId ? " [inne urządzenia]" : ""}
                  </option>
                )
              })}
            </select>
            <Button
              size="sm"
              variant="outline"
              disabled={!kickUserId || sessionBusy}
              onClick={() => {
                const uid = Number(kickUserId)
                const target = adminUsers.find((u) => u.id === uid)
                if (!target) return
                const label =
                  [target.firstname, target.lastname]
                    .filter(Boolean)
                    .join(" ") || target.email
                void handleRevokeUser(uid, label)
              }}
            >
              <UserX className="h-3.5 w-3.5 text-red-600" /> Wymuś wylogowanie
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
