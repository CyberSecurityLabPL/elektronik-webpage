"use client"

import { AlertBanner, Button, Modal } from "@/components/ui/primitives"
import { AlertTriangle, Save, Trash2 } from "lucide-react"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react"

export interface UnsavedGuardConfig {
  isDirty: boolean
  label?: string
  /** Returns true if save succeeded and navigation may proceed. */
  onSave?: () => Promise<boolean> | boolean
  /** Rejects if changes already stored on the server could not be reverted. */
  onDiscard?: () => Promise<void> | void
}

interface StoredGuard {
  isDirty: boolean
  label?: string
  onSaveRef: { current?: () => Promise<boolean> | boolean }
  onDiscardRef: { current?: () => Promise<void> | void }
}

interface UnsavedContextValue {
  hasUnsavedChanges: boolean
  setGuard: (id: string, guard: StoredGuard | null) => void
  confirmNavigation: (action: () => void | Promise<void>) => void
}

const UnsavedChangesContext = createContext<UnsavedContextValue>({
  hasUnsavedChanges: false,
  setGuard: () => {},
  confirmNavigation: (action) => {
    void action()
  },
})

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const guardsRef = useRef<Map<string, StoredGuard>>(new Map())
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [pendingAction, setPendingAction] = useState<
    (() => void | Promise<void>) | null
  >(null)
  const [activeGuard, setActiveGuard] = useState<StoredGuard | null>(null)
  const [savingBeforeLeave, setSavingBeforeLeave] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [discardFailed, setDiscardFailed] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const busy = savingBeforeLeave || discarding

  const recomputeDirty = useCallback(() => {
    let dirty = false
    for (const g of guardsRef.current.values()) {
      if (g.isDirty) {
        dirty = true
        break
      }
    }
    setHasUnsavedChanges(dirty)
  }, [])

  const setGuard = useCallback(
    (id: string, guard: StoredGuard | null) => {
      if (guard === null) {
        guardsRef.current.delete(id)
      } else {
        guardsRef.current.set(id, guard)
      }
      recomputeDirty()
    },
    [recomputeDirty]
  )

  useEffect(() => {
    if (!hasUnsavedChanges) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [hasUnsavedChanges])

  const findDirtyGuard = useCallback((): StoredGuard | null => {
    for (const g of guardsRef.current.values()) {
      if (g.isDirty) return g
    }
    return null
  }, [])

  const confirmNavigation = useCallback(
    (action: () => void | Promise<void>) => {
      const dirty = findDirtyGuard()
      if (!dirty) {
        void action()
        return
      }
      setSaveError(null)
      setDiscardFailed(false)
      setActiveGuard(dirty)
      setPendingAction(() => action)
    },
    [findDirtyGuard]
  )

  const handleStay = () => {
    if (busy) return
    setPendingAction(null)
    setActiveGuard(null)
    setSaveError(null)
  }

  const handleDiscard = async () => {
    if (busy) return
    const next = pendingAction
    if (!discardFailed) {
      setDiscarding(true)
      setSaveError(null)
      try {
        await activeGuard?.onDiscardRef.current?.()
      } catch (err) {
        setDiscardFailed(true)
        setSaveError(
          err instanceof Error
            ? err.message
            : "Nie udało się cofnąć zapisanego szkicu."
        )
        return
      } finally {
        setDiscarding(false)
      }
    }
    setPendingAction(null)
    setActiveGuard(null)
    setSaveError(null)
    if (next) void next()
  }

  const handleSaveAndLeave = async () => {
    if (!activeGuard?.onSaveRef.current || busy) return
    setSavingBeforeLeave(true)
    setSaveError(null)
    try {
      const ok = await activeGuard.onSaveRef.current()
      if (ok) {
        const next = pendingAction
        setPendingAction(null)
        setActiveGuard(null)
        if (next) void next()
      } else {
        setSaveError(
          "Nie udało się zapisać zmian — sprawdź błędy w formularzu."
        )
      }
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Wystąpił błąd podczas zapisywania zmian."
      )
    } finally {
      setSavingBeforeLeave(false)
    }
  }

  const canSaveInModal = Boolean(activeGuard?.onSaveRef.current)

  return (
    <UnsavedChangesContext.Provider
      value={{ hasUnsavedChanges, setGuard, confirmNavigation }}
    >
      {children}

      <Modal
        open={Boolean(pendingAction)}
        onClose={handleStay}
        title="Masz niezapisane zmiany"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="text-sm text-slate-700">
              <p>
                {activeGuard?.label
                  ? `W sekcji „${activeGuard.label}” są niezapisane zmiany.`
                  : "W otwartym formularzu są niezapisane zmiany."}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Wybierz, czy chcesz je zapisać przed przejściem do innej
                zakładki, czy odrzucić.
              </p>
            </div>
          </div>

          {saveError && <AlertBanner variant="error">{saveError}</AlertBanner>}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              variant="outline"
              disabled={busy}
              onClick={handleStay}
            >
              Zostań
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void handleDiscard()}
            >
              <Trash2 className="h-4 w-4" />{" "}
              {discarding
                ? "Odrzucanie..."
                : discardFailed
                  ? "Wyjdź mimo to"
                  : "Odrzuć zmiany"}
            </Button>
            {canSaveInModal && (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void handleSaveAndLeave()}
              >
                <Save className="h-4 w-4" />
                {savingBeforeLeave ? "Zapisywanie..." : "Zapisz i przejdź"}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </UnsavedChangesContext.Provider>
  )
}

export function useUnsavedChangesGuard(config: UnsavedGuardConfig) {
  const id = useId()
  const { setGuard } = useContext(UnsavedChangesContext)
  const onSaveRef = useRef(config.onSave)
  const onDiscardRef = useRef(config.onDiscard)
  onSaveRef.current = config.onSave
  onDiscardRef.current = config.onDiscard

  useEffect(() => {
    setGuard(id, {
      isDirty: config.isDirty,
      label: config.label,
      onSaveRef,
      onDiscardRef,
    })
    return () => {
      setGuard(id, null)
    }
  }, [config.isDirty, config.label, id, setGuard])
}

export function useConfirmNavigation() {
  const { confirmNavigation, hasUnsavedChanges } = useContext(
    UnsavedChangesContext
  )
  return { confirmNavigation, hasUnsavedChanges }
}
