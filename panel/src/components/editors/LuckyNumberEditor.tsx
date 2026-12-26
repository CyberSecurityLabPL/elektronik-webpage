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
import type { CrudPerms } from "@/lib/permissions"
import { RotateCcw, Save, Sparkles } from "lucide-react"
import { useCallback, useState } from "react"

export function LuckyNumberEditor({
  initialValue,
  perms,
}: {
  initialValue: number | null
  perms: CrudPerms
}) {
  const [savedVal, setSavedVal] = useState(
    initialValue !== null ? String(initialValue) : ""
  )
  const [val, setVal] = useState(savedVal)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const canSave = perms.update || perms.create
  const isDirty = canSave && val !== savedVal

  const handleSave = useCallback(async (): Promise<boolean> => {
    const num = Number(val)
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      setMsg({ type: "error", text: "Podaj liczbę całkowitą od 1 do 99." })
      return false
    }
    setSaving(true)
    setMsg(null)
    try {
      await panelFetch("/single/api::lucky-number.lucky-number", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { value: num }, publish: false }),
      })
      const nextStr = String(num)
      setVal(nextStr)
      setSavedVal(nextStr)
      setMsg({ type: "success", text: `Ustawiono szczęśliwy numerek: ${num}.` })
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
  }, [val])

  const handleReset = useCallback(() => {
    setVal(savedVal)
    setMsg(null)
  }, [savedVal])

  useUnsavedChangesGuard({
    isDirty,
    label: "Szczęśliwy numerek",
    onSave: handleSave,
    onDiscard: handleReset,
  })

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">
            Szczęśliwy numerek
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
          Dzisiejszy numer zwolniony z odpowiedzi ustnych.
        </p>
      </div>

      {msg && <AlertBanner variant={msg.type}>{msg.text}</AlertBanner>}

      <Card className="max-w-md space-y-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="flex-1 space-y-1">
            <Label htmlFor="lucky-input">Numer</Label>
            <Input
              id="lucky-input"
              type="number"
              min={1}
              max={99}
              value={val}
              onChange={(e) => setVal(e.target.value)}
            />
          </div>
        </div>
        {canSave && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save className="h-4 w-4" /> Zapisz numerek
            </Button>
            <Button
              variant="outline"
              disabled={saving || !isDirty}
              onClick={handleReset}
            >
              <RotateCcw className="h-4 w-4" /> Cofnij
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
