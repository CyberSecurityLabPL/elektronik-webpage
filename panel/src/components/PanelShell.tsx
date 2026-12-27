"use client"

import {
  UnsavedChangesProvider,
  useConfirmNavigation,
} from "@/components/UnsavedChangesProvider"
import { PANEL_API_BASE } from "@/lib/panel-client"
import type { SidebarGroup } from "@/lib/sections"
import type { PanelSessionUser } from "@/lib/session"
import { cn } from "@/lib/utils"
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Database,
  ExternalLink,
  FileCode2,
  FileText,
  Globe,
  GraduationCap,
  HeartHandshake,
  Home,
  Images,
  LogOut,
  Megaphone,
  Menu,
  Newspaper,
  Phone,
  Settings,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from "react"
import { Badge, Button } from "./ui/primitives"

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Newspaper,
  Megaphone,
  AlertTriangle,
  CalendarClock,
  Calendar,
  Sparkles,
  FileText,
  BookOpen,
  GraduationCap,
  Users,
  UserPlus,
  HeartHandshake,
  Award,
  Trophy,
  Briefcase,
  Building2,
  Images,
  Bell,
  FileCode2,
  Menu,
  Phone,
  Database,
  Settings,
}

interface PanelShellProps {
  user: PanelSessionUser
  isSuperAdmin?: boolean
  initialPermSignature?: string
  sidebarGroups: SidebarGroup[]
  publicSiteUrl: string
  strapiAdminUrl: string
  children: ReactNode
}

function PanelShellInner({
  user,
  isSuperAdmin = false,
  initialPermSignature,
  sidebarGroups,
  publicSiteUrl,
  strapiAdminUrl,
  children,
}: PanelShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { confirmNavigation, hasUnsavedChanges } = useConfirmNavigation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const lastSyncRef = useRef(0)
  const userSigRef = useRef(
    JSON.stringify({
      firstname: user.firstname,
      lastname: user.lastname,
      email: user.email,
      roles: user.roles.map((r) => `${r.id}:${r.code}:${r.name}`),
    })
  )
  const permSigRef = useRef<string | null>(initialPermSignature ?? null)
  const unsavedRef = useRef(hasUnsavedChanges)
  unsavedRef.current = hasUnsavedChanges

  useEffect(() => {
    if (initialPermSignature !== undefined) {
      permSigRef.current = initialPermSignature
    }
  }, [initialPermSignature])

  useEffect(() => {
    userSigRef.current = JSON.stringify({
      firstname: user.firstname,
      lastname: user.lastname,
      email: user.email,
      roles: user.roles.map((r) => `${r.id}:${r.code}:${r.name}`),
    })
  }, [user])

  // Sync live user/role/permission changes from Strapi when returning to the tab
  useEffect(() => {
    const checkSessionChanges = async () => {
      if (document.visibilityState !== "visible") return
      if (unsavedRef.current) return
      const now = Date.now()
      if (now - lastSyncRef.current < 5000) return
      lastSyncRef.current = now
      try {
        const res = await fetch(`${PANEL_API_BASE}/auth/me`, {
          credentials: "same-origin",
          cache: "no-store",
        })
        if (res.status === 401) {
          router.push("/login")
          router.refresh()
          return
        }
        if (!res.ok) return
        const data = (await res.json()) as {
          user?: PanelSessionUser
          permissions?: Array<{ action: string; subject: string | null }>
        }
        if (!data.user) return
        const nextUserSig = JSON.stringify({
          firstname: data.user.firstname,
          lastname: data.user.lastname,
          email: data.user.email,
          roles: (data.user.roles ?? []).map(
            (r) => `${r.id}:${r.code}:${r.name}`
          ),
        })
        const nextPermSig = Array.isArray(data.permissions)
          ? data.permissions
              .map((p) => `${p.subject ?? ""}:${p.action}`)
              .sort()
              .join("|")
          : null

        const roleChanged = nextUserSig !== userSigRef.current
        const permChanged =
          permSigRef.current !== null &&
          nextPermSig !== null &&
          nextPermSig !== permSigRef.current

        permSigRef.current = nextPermSig

        if (roleChanged || permChanged) {
          userSigRef.current = nextUserSig
          router.refresh()
        }
      } catch {
        // Ignore transient network errors on background focus check.
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkSessionChanges()
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [router])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  const handleGuardedLinkClick = (
    e: MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    if (pathname === href) {
      setMobileOpen(false)
      return
    }
    if (!hasUnsavedChanges) {
      setMobileOpen(false)
      return
    }
    e.preventDefault()
    setMobileOpen(false)
    confirmNavigation(() => {
      router.push(href)
    })
  }

  const doLogout = async () => {
    setLoggingOut(true)
    try {
      await fetch(`${PANEL_API_BASE}/auth/logout`, {
        method: "POST",
        credentials: "same-origin",
      })
    } finally {
      router.push("/login")
      router.refresh()
    }
  }

  const handleLogout = () => {
    confirmNavigation(doLogout)
  }

  const displayName =
    [user.firstname, user.lastname].filter(Boolean).join(" ") || user.email
  const roleNames = user.roles.map((r) => r.name).join(", ")

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-brand-soft/60 to-white px-4 py-3.5">
        <Link
          href="/"
          onClick={(e) => handleGuardedLinkClick(e, "/")}
          className="flex items-center gap-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/panel/logo.svg"
            alt="CKZiU Elektronik"
            className="h-14 w-14 shrink-0 object-contain"
          />
          <div>
            <p className="text-sm font-bold leading-tight text-brand-navy">
              Panel Pracownika
            </p>
            <p className="text-xs font-medium text-slate-500">
              CKZiU Elektronik
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Zamknij menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Menu panelu"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        <div>
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            onClick={(e) => handleGuardedLinkClick(e, "/")}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/"
                ? "bg-brand text-white"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <Home className="h-4 w-4 shrink-0" />
            Pulpit
          </Link>
        </div>

        {sidebarGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            {group.items.map((item) => {
              const Icon = ICONS[item.icon] ?? Database
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => handleGuardedLinkClick(e, item.href)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-brand-soft font-semibold text-brand"
                      : "text-slate-700 hover:bg-slate-100"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && <Badge variant="info">{item.badge}</Badge>}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-slate-200 p-4">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <p className="truncate text-sm font-medium text-slate-900">
            {displayName}
          </p>
          {roleNames && (
            <p className="truncate text-xs text-slate-500">{roleNames}</p>
          )}
        </div>
        <a
          href={publicSiteUrl}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Globe className="h-3.5 w-3.5 text-brand" />
          Zobacz stronę szkoły
          <ExternalLink className="h-3 w-3 text-slate-400" />
        </a>
        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <a
              href={strapiAdminUrl}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Strapi <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={loggingOut}
            onClick={handleLogout}
            className="flex-1"
          >
            <LogOut className="h-3.5 w-3.5" />
            Wyloguj
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50">
      <a
        href="#panel-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Przejdź do treści
      </a>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu nawigacji"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            aria-label="Otwórz menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/panel/logo.svg"
              alt=""
              className="h-8 w-8 object-contain"
            />
            Panel Pracownika
          </span>
          <a
            href={publicSiteUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-brand hover:underline"
          >
            Strona
          </a>
        </header>

        <main
          id="panel-main"
          className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}

export function PanelShell(props: PanelShellProps) {
  return (
    <UnsavedChangesProvider>
      <PanelShellInner {...props} />
    </UnsavedChangesProvider>
  )
}
