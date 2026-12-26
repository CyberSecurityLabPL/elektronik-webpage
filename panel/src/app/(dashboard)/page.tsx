import { AlertBanner, Badge, Card } from "@/components/ui/primitives"
import { requireDashboardContext } from "@/lib/dashboard-context"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import { getModelPerms } from "@/lib/permissions"
import { getSingleType, listCollection } from "@/lib/strapi-admin"
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarClock,
  Images,
  LayoutGrid,
  Megaphone,
  Newspaper,
  Plus,
  Settings,
  Sparkles,
} from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

function getTodayWarsaw(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Warsaw",
  }).format(new Date())
}

function statusGridClass(count: number): string {
  if (count <= 1) return "grid grid-cols-1 gap-4"
  if (count === 2) return "grid grid-cols-1 gap-4 md:grid-cols-2"
  if (count === 3) return "grid grid-cols-1 gap-4 md:grid-cols-3"
  return "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
}

export default async function DashboardHomePage() {
  const { session, perms, sidebarGroups } = await requireDashboardContext()

  const articlePerms = getModelPerms(perms, "api::article.article")
  const announcementPerms = getModelPerms(perms, "api::announcement.announcement")
  const alertPerms = getModelPerms(perms, "api::hot-alert.hot-alert")
  const subPerms = getModelPerms(perms, "api::substitution.substitution")
  const luckyPerms = getModelPerms(perms, "api::lucky-number.lucky-number")
  const eventPerms = getModelPerms(perms, "api::event.event")

  const today = getTodayWarsaw()

  const [
    hotAlertRes,
    luckyRes,
    subsRes,
    articlesRes,
    announcementsRes,
    eventsRes,
  ] = await Promise.all([
    alertPerms.read
      ? getSingleType<{ alert?: string; publishedAt?: string | null }>(
          session,
          "api::hot-alert.hot-alert",
          "published"
        ).catch(() => null)
      : null,
    luckyPerms.read
      ? getSingleType<{ value?: number }>(
          session,
          "api::lucky-number.lucky-number"
        ).catch(() => null)
      : null,
    subPerms.read
      ? listCollection<{ date?: string; substitutions?: string }>(
          session,
          "api::substitution.substitution",
          { page: 1, pageSize: 1, filters: { "filters[date][$eq]": today } }
        ).catch(() => null)
      : null,
    articlePerms.read
      ? listCollection<{
          documentId: string
          title: string
          updatedAt?: string
          updatedBy?: StrapiEditorRef | null
          createdBy?: StrapiEditorRef | null
          publishedAt?: string | null
          status?: string
        }>(session, "api::article.article", {
          page: 1,
          pageSize: 5,
          sort: "updatedAt:DESC",
        }).catch(() => null)
      : null,
    announcementPerms.read
      ? listCollection<{
          documentId: string
          title: string
          updatedAt?: string
          updatedBy?: StrapiEditorRef | null
          createdBy?: StrapiEditorRef | null
          publishedAt?: string | null
          status?: string
        }>(session, "api::announcement.announcement", {
          page: 1,
          pageSize: 5,
          sort: "updatedAt:DESC",
        }).catch(() => null)
      : null,
    eventPerms.read
      ? listCollection<{
          documentId: string
          title?: string
          date?: string
          type?: string
          updatedAt?: string
          updatedBy?: StrapiEditorRef | null
          createdBy?: StrapiEditorRef | null
          publishedAt?: string | null
          status?: string
        }>(session, "api::event.event", {
          page: 1,
          pageSize: 5,
          sort: "date:DESC",
        }).catch(() => null)
      : null,
  ])

  const activeAlert = hotAlertRes?.data?.data?.alert?.trim() || null
  const luckyValue = luckyRes?.data?.data?.value ?? null
  const todaySub = subsRes?.data?.results?.[0] ?? null
  const recentArticles = articlesRes?.data?.results ?? []
  const recentAnnouncements = announcementsRes?.data?.results ?? []
  const recentEvents = eventsRes?.data?.results ?? []
  const totalEvents = eventsRes?.data?.pagination?.total ?? recentEvents.length
  const totalAnnouncements =
    announcementsRes?.data?.pagination?.total ?? recentAnnouncements.length

  const firstName = session.user.firstname || session.user.email
  const roles = session.user.roles.map((r) => r.name)

  // Quick action buttons
  const quickActions: ReactNode[] = []
  if (articlePerms.create) {
    quickActions.push(
      <Link
        key="new-article"
        href="/aktualnosci/nowy"
        className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-brand-hover"
      >
        <Plus className="h-4 w-4" /> Nowa aktualność
      </Link>
    )
  }
  if (announcementPerms.create) {
    quickActions.push(
      <Link
        key="new-announcement"
        href="/ogloszenia/nowy"
        className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-brand-hover"
      >
        <Megaphone className="h-4 w-4" /> Nowe ogłoszenie
      </Link>
    )
  }
  if (subPerms.read) {
    quickActions.push(
      <Link
        key="subs"
        href="/zastepstwa"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <CalendarClock className="h-4 w-4" /> Zastępstwa na dziś
      </Link>
    )
  }
  if (alertPerms.read) {
    quickActions.push(
      <Link
        key="alert"
        href="/komunikat"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <AlertTriangle className="h-4 w-4" /> Komunikat globalny
      </Link>
    )
  }
  if (eventPerms.read && (!articlePerms.create || !subPerms.read)) {
    quickActions.push(
      <Link
        key="events"
        href="/wydarzenia"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <Calendar className="h-4 w-4" /> Wydarzenia
      </Link>
    )
  }
  if (perms.media.read && quickActions.length < 3) {
    quickActions.push(
      <Link
        key="gallery"
        href="/galeria"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <Images className="h-4 w-4" /> Galeria
      </Link>
    )
  }
  if (perms.isSuperAdmin) {
    quickActions.push(
      <Link
        key="settings"
        href="/ustawienia"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <Settings className="h-4 w-4" /> Ustawienia panelu
      </Link>
    )
  }

  // Status cards
  const statusCards: ReactNode[] = []
  if (alertPerms.read) {
    statusCards.push(
      <Card key="status-alert" className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Komunikat globalny
          </span>
          <Badge variant={activeAlert ? "warning" : "default"}>
            {activeAlert ? "Aktywny" : "Wyłączony"}
          </Badge>
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-slate-700">
          {activeAlert || "Brak aktywnego paska komunikatu na stronie."}
        </p>
        <Link
          href="/komunikat"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          Zarządzaj <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Card>
    )
  }

  if (subPerms.read) {
    statusCards.push(
      <Card key="status-subs" className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Zastępstwa ({today})
          </span>
          <Badge
            variant={todaySub?.substitutions?.trim() ? "success" : "default"}
          >
            {todaySub?.substitutions?.trim() ? "Wpisane" : "Puste"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {todaySub?.substitutions?.trim()
            ? "Zastępstwa na dzisiaj są już uzupełnione."
            : "Brak treści zastępstw na dzisiejszy dzień."}
        </p>
        <Link
          href="/zastepstwa"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          Otwórz zastępstwa <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Card>
    )
  }

  if (luckyPerms.read) {
    statusCards.push(
      <Card key="status-lucky" className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Szczęśliwy numerek
          </span>
          <Sparkles className="h-4 w-4 text-amber-500" />
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          {luckyValue ?? "—"}
        </p>
        <Link
          href="/numerek"
          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          Zmień numerek <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Card>
    )
  }

  // If user has limited daily status cards (e.g. Samorząd), show helpful summary cards for their sections
  if (statusCards.length === 0) {
    if (announcementPerms.read) {
      statusCards.push(
        <Card key="status-ann" className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Ogłoszenia (SU)
            </span>
            <Megaphone className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {totalAnnouncements}
          </p>
          <Link
            href="/ogloszenia"
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            Zarządzaj ogłoszeniami <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      )
    }
    if (eventPerms.read) {
      statusCards.push(
        <Card key="status-events" className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Wydarzenia
            </span>
            <Calendar className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {totalEvents}
          </p>
          <Link
            href="/wydarzenia"
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            Otwórz kalendarz wydarzeń <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      )
    }
  }

  // Recent lists
  const listWidgets: Array<{ key: string; node: ReactNode }> = []

  if (articlePerms.read) {
    listWidgets.push({
      key: "articles",
      node: (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Newspaper className="h-4 w-4 text-brand" />
              Ostatnie aktualności
            </h2>
            <Link
              href="/aktualnosci"
              className="text-xs font-medium text-brand hover:underline"
            >
              Zobacz wszystkie
            </Link>
          </div>
          {recentArticles.length === 0 ? (
            <p className="text-sm text-slate-500">Brak wpisów.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentArticles.map((art) => {
                const badge = getPublishBadgeInfo(art)
                const editor = formatUpdatedBy(art)
                return (
                  <li key={art.documentId} className="py-2.5">
                    <Link
                      href={`/aktualnosci/${art.documentId}`}
                      className="flex items-center justify-between gap-3 hover:text-brand"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {art.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatPolishDate(art.updatedAt)}
                          {editor ? ` • Zmienił(a): ${editor}` : ""}
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      ),
    })
  }

  if (announcementPerms.read) {
    listWidgets.push({
      key: "announcements",
      node: (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Megaphone className="h-4 w-4 text-brand" />
              Ostatnie ogłoszenia (SU)
            </h2>
            <Link
              href="/ogloszenia"
              className="text-xs font-medium text-brand hover:underline"
            >
              Zobacz wszystkie
            </Link>
          </div>
          {recentAnnouncements.length === 0 ? (
            <p className="text-sm text-slate-500">Brak ogłoszeń.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentAnnouncements.map((item) => {
                const badge = getPublishBadgeInfo(item, "n")
                const editor = formatUpdatedBy(item)
                return (
                  <li key={item.documentId} className="py-2.5">
                    <Link
                      href={`/ogloszenia/${item.documentId}`}
                      className="flex items-center justify-between gap-3 hover:text-brand"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatPolishDate(item.updatedAt)}
                          {editor ? ` • Zmienił(a): ${editor}` : ""}
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      ),
    })
  }

  if (eventPerms.read && (!articlePerms.read || !announcementPerms.read)) {
    listWidgets.push({
      key: "events",
      node: (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-brand" />
              Ostatnie wydarzenia
            </h2>
            <Link
              href="/wydarzenia"
              className="text-xs font-medium text-brand hover:underline"
            >
              Zarządzaj
            </Link>
          </div>
          {recentEvents.length === 0 ? (
            <p className="text-sm text-slate-500">Brak zapisanych wydarzeń.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentEvents.map((ev) => {
                const badge = getPublishBadgeInfo(ev, "n")
                return (
                  <li key={ev.documentId} className="py-2.5">
                    <Link
                      href="/wydarzenia"
                      className="flex items-center justify-between gap-3 hover:text-brand"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {ev.title || "Bez tytułu"}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatPolishDate(ev.date)}
                          {ev.type ? ` • ${ev.type}` : ""}
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      ),
    })
  }

  const allAccessibleSections = sidebarGroups.flatMap((g) =>
    g.items.map((item) => ({
      ...item,
      groupLabel: g.label,
    }))
  )
  const showSectionsGrid =
    !perms.isSuperAdmin ||
    listWidgets.length < 2 ||
    statusCards.length < 2

  const isCreatorRestricted =
    !perms.isSuperAdmin &&
    Object.values(perms.models).length > 0 &&
    Object.values(perms.models).every((m) => m.isCreatorOnly)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cześć, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Wybierz szybką akcję poniżej lub sekcję w menu po lewej stronie.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {roles.map((role) => (
            <Badge key={role} variant="info">
              {role}
            </Badge>
          ))}
        </div>
      </div>

      {isCreatorRestricted && (
        <AlertBanner variant="info">
          Twoja rola pozwala tworzyć i przeglądać wyłącznie własne wpisy (szkice
          do publikacji przez administratora).
        </AlertBanner>
      )}

      {/* Quick actions */}
      {quickActions.length > 0 && (
        <div className="flex flex-wrap gap-2.5">{quickActions}</div>
      )}

      {/* Status cards */}
      {statusCards.length > 0 && (
        <div className={statusGridClass(statusCards.length)}>{statusCards}</div>
      )}

      {/* Recent lists */}
      {listWidgets.length > 0 && (
        <div
          className={
            listWidgets.length === 1
              ? "grid grid-cols-1 gap-6"
              : "grid grid-cols-1 gap-6 lg:grid-cols-2"
          }
        >
          {listWidgets.map((w, idx) => (
            <div
              key={w.key}
              className={
                listWidgets.length === 3 && idx === 2 ? "lg:col-span-2" : ""
              }
            >
              {w.node}
            </div>
          ))}
        </div>
      )}

      {/* Accessible sections shortcut grid for non-full-access / sparse dashboards */}
      {showSectionsGrid && allAccessibleSections.length > 0 && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <LayoutGrid className="h-4 w-4 text-brand" />
              Twoje dostępne sekcje
            </h2>
            <span className="text-xs text-slate-400">
              {allAccessibleSections.length}{" "}
              {allAccessibleSections.length === 1 ? "sekcja" : "sekcji"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {allAccessibleSections.map((sec) => (
              <Link
                key={sec.key}
                href={sec.href}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 transition hover:border-brand hover:bg-brand-soft/30"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {sec.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {sec.groupLabel}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            ))}
          </div>
        </Card>
      )}

      {allAccessibleSections.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-slate-800">
            Twoje konto nie ma obecnie przypisanych żadnych sekcji w Strapi.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Skontaktuj się z administratorem, aby nadać odpowiednie uprawnienia
            roli.
          </p>
        </Card>
      )}
    </div>
  )
}
