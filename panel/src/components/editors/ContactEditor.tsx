"use client"

import { DirtyBadge, PAGE_INTRO, PageHeader } from "@/components/PageHeader"
import {
  AlertBanner,
  Button,
  Card,
  Input,
  Label,
  Textarea,
} from "@/components/ui/primitives"
import { useStagger } from "@/components/ui/Stagger"
import { useUnsavedChangesGuard } from "@/components/UnsavedChangesProvider"
import { panelFetch } from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { RotateCcw, Save } from "lucide-react"
import { useCallback, useState } from "react"

export function ContactEditor({
  initial,
  perms,
}: {
  initial: { phone?: string; address?: string; email?: string }
  perms: CrudPerms
}) {
  const stagger = useStagger()
  const [saved, setSaved] = useState({
    phone: initial.phone ?? "",
    address: initial.address ?? "",
    email: initial.email ?? "",
  })
  const [phone, setPhone] = useState(saved.phone)
  const [address, setAddress] = useState(saved.address)
  const [email, setEmail] = useState(saved.email)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const canSave = perms.update || perms.create
  const isDirty =
    canSave &&
    (phone !== saved.phone ||
      address !== saved.address ||
      email !== saved.email)

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!phone.trim() || !email.trim() || !address.trim()) {
      setMsg({
        type: "error",
        text: "Uzupełnij telefon, e-mail i adres. Puste pola zniknęłyby ze strony Kontakt.",
      })
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMsg({ type: "error", text: "Podaj poprawny adres e-mail." })
      return false
    }
    setSaving(true)
    setMsg(null)
    try {
      const next = {
        phone: phone.trim(),
        address: address.trim(),
        email: email.trim(),
      }
      await panelFetch("/single/api::contact-page.contact-page", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: next,
          publish: perms.publish,
        }),
      })
      setPhone(next.phone)
      setAddress(next.address)
      setEmail(next.email)
      setSaved(next)
      setMsg({ type: "success", text: "Zapisano dane kontaktowe." })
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
  }, [address, email, perms.publish, phone])

  const handleReset = useCallback(() => {
    setPhone(saved.phone)
    setAddress(saved.address)
    setEmail(saved.email)
    setMsg(null)
  }, [saved])

  useUnsavedChangesGuard({
    isDirty,
    label: "Kontakt",
    onSave: handleSave,
    onDiscard: handleReset,
  })

  return (
    <div className="space-y-5">
      <PageHeader
        {...PAGE_INTRO.kontakt}
        badges={<DirtyBadge show={isDirty} />}
      />

      {msg && <AlertBanner variant={msg.type}>{msg.text}</AlertBanner>}

      <Card className={cn(stagger, "max-w-xl space-y-4 p-6")}>
        <div className="space-y-1.5">
          <Label>Telefon</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Adres e-mail</Label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Adres szkoły</Label>
          <Textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        {canSave && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save className="h-4 w-4" /> Zapisz dane kontaktowe
            </Button>
            <Button
              variant="outline"
              disabled={saving || !isDirty}
              onClick={handleReset}
            >
              <RotateCcw className="h-4 w-4" /> Cofnij zmiany
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
