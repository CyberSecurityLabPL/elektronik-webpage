"use client"

import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Label,
} from "@/components/ui/primitives"
import { useUnsavedChangesGuard } from "@/components/UnsavedChangesProvider"
import { panelFetch } from "@/lib/panel-client"
import type { AlertTemplate } from "@/lib/panel-settings-shared"
import type { CrudPerms } from "@/lib/permissions"
import {
  AlertTriangle,
  Power,
  PowerOff,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
} from "lucide-react"
import { useCallback, useState } from "react"

interface AlertSnapshot {
  text: string
  active: boolean
}

export function HotAlertEditor({
  initialAlert,
  initialPublished,
  perms,
  templates = [],
}: {
  initialAlert: string
  initialPublished: boolean
  perms: CrudPerms
  templates?: AlertTemplate[]
}) {
  const [savedState, setSavedState] = useState<AlertSnapshot>({
    text: initialAlert,
    active: initialPublished,
  })
  const [alertText, setAlertText] = useState(initialAlert)
  const [active, setActive] = useState(initialPublished)
  const [undoSnapshot, setUndoSnapshot] = useState<AlertSnapshot | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{
    type: "success" | "error" | "info"
    text: string
  } | null>(null)

  const canSave = perms.update || perms.create
  const isDirty = canSave && alertText !== savedState.text

  const handlePublish = useCallback(async (): Promise<boolean> => {
    const trimmed = alertText.trim()
    if (!trimmed) {
      setMsg({ type: "error", text: "Wpisz treść komunikatu." })
      return false
    }
    const prev = { ...savedState }
    setSaving(true)
    setMsg(null)
    try {
      await panelFetch("/single/api::hot-alert.hot-alert", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: { alert: trimmed },
          publish: perms.publish,
        }),
      })
      const nextActive = perms.publish
      setAlertText(trimmed)
      setActive(nextActive)
      setSavedState({ text: trimmed, active: nextActive })
      if (prev.text !== trimmed || prev.active !== nextActive) {
        setUndoSnapshot(prev)
      }
      setMsg({
        type: "success",
        text: perms.publish
          ? "Komunikat jest aktywny na całej stronie."
          : "Zapisano szkic komunikatu.",
      })
      return true
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Błąd zapisu.",
      })
      return false
    } finally {
      setSaving(false)
    }
  }, [alertText, perms.publish, savedState])

  const handleDisable = async () => {
    const prev = { ...savedState }
    setSaving(true)
    setMsg(null)
    try {
      await panelFetch("/single/api::hot-alert.hot-alert", {
        method: "DELETE",
      })
      setActive(false)
      setSavedState((s) => ({ ...s, active: false }))
      setUndoSnapshot(prev)
      setMsg({ type: "success", text: "Komunikat został wyłączony ze strony." })
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Nie udało się wyłączyć.",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUndoLastAction = async () => {
    if (!undoSnapshot) return
    const target = undoSnapshot
    const beforeUndo = { ...savedState }
    setSaving(true)
    setMsg(null)
    try {
      if (target.active && target.text.trim()) {
        await panelFetch("/single/api::hot-alert.hot-alert", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: { alert: target.text.trim() },
            publish: perms.publish,
          }),
        })
        setAlertText(target.text)
        setActive(perms.publish)
        setSavedState({ text: target.text, active: perms.publish })
      } else {
        if (target.text.trim()) {
          await panelFetch("/single/api::hot-alert.hot-alert", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: { alert: target.text.trim() },
              publish: false,
            }),
          })
        }
        if (beforeUndo.active && perms.publish) {
          await panelFetch("/single/api::hot-alert.hot-alert", {
            method: "DELETE",
          })
        }
        setAlertText(target.text)
        setActive(false)
        setSavedState({ text: target.text, active: false })
      }
      setUndoSnapshot(null)
      setMsg({
        type: "info",
        text: target.active
          ? "Cofnięto zmianę — przywrócono poprzedni aktywny komunikat."
          : "Cofnięto zmianę — przywrócono poprzedni stan komunikatu.",
      })
    } catch (err) {
      setMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się cofnąć poprzedniej zmiany.",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleResetInput = useCallback(() => {
    setAlertText(savedState.text)
    setMsg(null)
  }, [savedState.text])

  useUnsavedChangesGuard({
    isDirty,
    label: "Komunikat globalny",
    onSave: handlePublish,
    onDiscard: handleResetInput,
  })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Komunikat globalny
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
            Pasek informacyjny wyświetlany na samej górze wszystkich podstron.
          </p>
        </div>
        <Badge variant={active ? "warning" : "default"}>
          {active ? "Aktywny na stronie" : "Wyłączony"}
        </Badge>
      </div>

      {msg && (
        <AlertBanner variant={msg.type}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{msg.text}</span>
            {undoSnapshot && (
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => void handleUndoLastAction()}
              >
                <Undo2 className="h-3.5 w-3.5" /> Cofnij zmianę
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      <Card className="space-y-5 p-6">
        <div className="space-y-1.5">
          <Label htmlFor="hot-alert-input">Treść paska komunikatu</Label>
          <Input
            id="hot-alert-input"
            value={alertText}
            onChange={(e) => setAlertText(e.target.value)}
            placeholder="np. Uwaga! Jutro lekcje skrócone do 30 minut."
          />
        </div>

        {templates.length > 0 && canSave && (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-brand" /> Szybkie szablony:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setAlertText(tpl.text)}
                  className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-brand hover:bg-brand-soft/40 hover:text-brand"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Podgląd paska na stronie</Label>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <div className="flex items-center justify-between bg-slate-900 px-4 py-2.5 text-white">
              <p className="w-full truncate text-center text-sm">
                {alertText.trim() || "(Tutaj pojawi się treść komunikatu)"}
              </p>
              <X className="ml-3 h-4 w-4 shrink-0 opacity-70" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {canSave && (
            <Button
              variant="primary"
              disabled={saving}
              onClick={() => void handlePublish()}
            >
              <Power className="h-4 w-4" />
              {perms.publish
                ? "Aktywuj / Opublikuj komunikat"
                : "Zapisz szkic komunikatu"}
            </Button>
          )}
          {canSave && (
            <Button
              variant="ghost"
              disabled={saving || !isDirty}
              onClick={handleResetInput}
            >
              <RotateCcw className="h-4 w-4" /> Przywróć poprzedni tekst
            </Button>
          )}
          {perms.publish && (
            <Button
              variant="outline"
              disabled={saving || !active}
              onClick={() => void handleDisable()}
            >
              <PowerOff className="h-4 w-4" /> Wyłącz komunikat
            </Button>
          )}
          {undoSnapshot && (
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void handleUndoLastAction()}
              title={
                undoSnapshot.active
                  ? `Przywróć aktywny komunikat: „${undoSnapshot.text}”`
                  : "Przywróć stan sprzed ostatniej zmiany"
              }
            >
              <Undo2 className="h-4 w-4" /> Cofnij ostatnią zmianę
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          Po zmianie treści pasek pojawi się ponownie nawet osobom, które
          zamknęły poprzedni komunikat.
        </div>
      </Card>
    </div>
  )
}
