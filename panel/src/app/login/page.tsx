"use client"

import { AlertBanner, Button, Card, Input, Label } from "@/components/ui/primitives"
import { PANEL_API_BASE } from "@/lib/panel-client"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revokedNotice, setRevokedNotice] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    if (params.get("reason") === "revoked") {
      setRevokedNotice(true)
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch(`${PANEL_API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password, rememberMe }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(json.error || "Nie udało się zalogować.")
        return
      }
      router.push("/")
      router.refresh()
    } catch {
      setError("Błąd połączenia z serwerem. Spróbuj ponownie.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#eef1ff] via-white to-[#e3e8f1] p-4">
      <Card className="w-full max-w-md border-slate-200/80 p-6 shadow-md sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/panel/logo.svg"
            alt="CKZiU Elektronik"
            className="mb-3 h-24 w-24 object-contain"
          />
          <h1 className="text-xl font-bold text-brand-navy">
            Panel Pracownika
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Zaloguj się swoim kontem Strapi (CKZiU Elektronik)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {revokedNotice && !error && (
            <AlertBanner variant="info">
              Twoja sesja została zakończona przez administratora. Zaloguj się
              ponownie.
            </AlertBanner>
          )}
          {error && <AlertBanner variant="error">{error}</AlertBanner>}

          <div className="space-y-1.5">
            <Label htmlFor="email">Adres e-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="imie.nazwisko@elektronik.zgora.pl"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Hasło</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-brand"
            />
            Zapamiętaj mnie na tym komputerze
          </label>

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="w-full"
          >
            {submitting ? "Logowanie..." : "Zaloguj się"}
          </Button>
        </form>
      </Card>
    </div>
  )
}
