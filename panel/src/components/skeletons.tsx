"use client"

import {
  DirtyBadge,
  OwnPostsNotice,
  PAGE_INTRO,
  PageHeader,
  UNIFIED_GROUP_HINT,
  UNIFIED_LIST_HINT,
} from "@/components/PageHeader"
import { usePanelAccess, usePanelContext } from "@/components/PanelAccess"
import { AlertBanner, Badge, Card } from "@/components/ui/primitives"
import type { DynamicFieldSpec } from "@/lib/dynamic-schema"
import { DEFAULT_PANEL_SETTINGS } from "@/lib/panel-settings-shared"
import { getModelPerms, isOwnPostsOnly } from "@/lib/permissions"
import type {
  UnifiedFlatSectionConfig,
  UnifiedGroupSectionConfig,
} from "@/lib/sections"
import { cn } from "@/lib/utils"
import { Bell, Search } from "lucide-react"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

/*
 * Szkielety powtarzają klasy prawdziwych widoków (odstępy, siatki, wysokości wierszy).
 * Po zmianie układu widoku popraw też jego szkielet.
 */

const FILL = "animate-pulse bg-slate-200/80 motion-reduce:animate-none"

function times<T>(n: number, render: (i: number) => T): T[] {
  return Array.from({ length: n }, (_, i) => render(i))
}

/** Szary kształt. W linii tekstu nie zmienia jej wysokości. */
function Bone({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block rounded align-middle", FILL, className)}
    />
  )
}

/** Pasek udający tekst; wysokość wiersza wynika z klas rodzica. */
function TextBone({ className }: { className?: string }) {
  return <Bone className={cn("h-[0.75em] max-w-full", className)} />
}

/** Tekst zamazany na szaro: zawija się tak samo jak prawdziwy. */
function Ghost({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="ghost-text animate-pulse select-none motion-reduce:animate-none"
    >
      {children}
    </span>
  )
}

function ButtonBone({
  label = "",
  size = "md",
  icon = true,
}: {
  label?: string
  size?: "md" | "sm" | "link" | "icon"
  icon?: boolean
}) {
  if (size === "icon") {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center">
        <Bone className="h-4 w-4" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium text-transparent",
        FILL,
        size === "md" && "h-10 px-4 text-sm",
        size === "link" && "h-[2.625rem] px-4 text-sm",
        size === "sm" && "h-8 px-3 text-xs"
      )}
    >
      {icon && (
        <span className={size === "sm" ? "w-3.5 shrink-0" : "w-4 shrink-0"} />
      )}
      {label}
    </span>
  )
}

function BadgeBone({
  className,
  label = "\u00a0",
}: {
  className?: string
  label?: string
}) {
  return (
    <Badge className={cn("select-none text-transparent", FILL, className)}>
      {label}
    </Badge>
  )
}

export function CountBadgeBone() {
  return <BadgeBone className="w-10" />
}

function InputBone({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-10 w-full items-center rounded-lg border border-slate-200 bg-white px-3",
        className
      )}
    >
      <Bone className="h-2.5 w-2/5" />
    </span>
  )
}

function FieldBone({
  label = "w-28",
  children,
}: {
  label?: string
  children?: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm">
        <TextBone className={label} />
      </p>
      {children ?? <InputBone />}
    </div>
  )
}

function TextareaBone({ rows }: { rows: number }) {
  // inline-block + overflow-hidden daje pod spodem ten sam odstęp co prawdziwe <textarea>.
  return (
    <span
      aria-hidden
      style={{ height: rows * 20 + 18 }}
      className="inline-block w-full overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
    >
      <TextBone className="w-3/5" />
    </span>
  )
}

function SearchBone({ width }: { width: string }) {
  return (
    <div className="relative min-w-[220px] flex-1">
      <Search className="absolute left-3 top-3 h-4 w-4 text-slate-300" />
      <span className="flex h-10 w-full items-center rounded-lg border border-slate-200 bg-white pl-9">
        <Bone className={cn("h-2.5 max-w-[80%]", width)} />
      </span>
    </div>
  )
}

function StatusFilterBone() {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs text-transparent">
      {["Wszystkie", "Opublikowane", "Szkice"].map((l) => (
        <span key={l} className="px-3 py-1.5">
          <Ghost>{l}</Ghost>
        </span>
      ))}
    </div>
  )
}

/** Obszar ładowania z komunikatem dla czytników ekranu. */
function Loading({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div role="status" data-skeleton className={className}>
      <span className="sr-only">Ładowanie…</span>
      {children}
    </div>
  )
}

function PageLoading({
  className = "space-y-5",
  late = true,
  children,
}: {
  className?: string
  /** false, gdy szkielet trasy już był widoczny i edytor tylko go przejmuje. */
  late?: boolean
  children: ReactNode
}) {
  return (
    <div role="status" className={cn(late && "skeleton-late", className)}>
      {children}
      <span className="sr-only">Ładowanie…</span>
    </div>
  )
}

/* ---------- Aktualności i ogłoszenia ---------- */

const TITLE_WIDTHS = ["w-72", "w-96", "w-56", "w-80", "w-64", "w-[22rem]"]

export function PostListSkeleton({ canDelete }: { canDelete: boolean }) {
  return (
    <Loading className="space-y-3">
      {times(6, (i) => (
        <Card
          key={i}
          className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
        >
          <Bone className="block h-36 w-full shrink-0 rounded-lg sm:h-20 sm:w-28" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 max-w-full text-base">
                <TextBone
                  className={TITLE_WIDTHS[i % TITLE_WIDTHS.length]}
                />
              </p>
              <BadgeBone className="w-24" />
            </div>
            <p className="text-xs">
              <TextBone className="w-11/12" />
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
              <span>
                <TextBone className="w-28" />
              </span>
              <span>
                <TextBone className="w-44" />
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1.5 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
            <ButtonBone size="sm" label="Edytuj" />
            {canDelete && <ButtonBone size="icon" />}
          </div>
        </Card>
      ))}
    </Loading>
  )
}

export function PostsPageSkeleton({
  kind,
}: {
  kind: "article" | "announcement"
}) {
  const isArticle = kind === "article"
  const perms = getModelPerms(
    usePanelAccess(),
    isArticle ? "api::article.article" : "api::announcement.announcement"
  )
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO[isArticle ? "aktualnosci" : "ogloszenia"]}
        badges={
          <>
            <CountBadgeBone />
            {!isArticle && (
              <Badge variant="default">
                Widoczne w aplikacji / dla Samorządu
              </Badge>
            )}
          </>
        }
        actions={
          perms.create && (
            <ButtonBone
              label={isArticle ? "Nowa aktualność" : "Nowe ogłoszenie"}
            />
          )
        }
      />
      {perms.isCreatorOnly && <OwnPostsNotice where="lista" />}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBone width="w-52" />
          <StatusFilterBone />
          <span className="flex h-9 w-[8.25rem] items-center rounded-lg border border-slate-200 bg-white px-2.5">
            <Bone className="h-2.5 w-20" />
          </span>
        </div>
      </Card>
      <PostListSkeleton canDelete={perms.delete} />
    </PageLoading>
  )
}

function MarkdownEditorSkeleton({
  label,
  minHeight,
}: {
  label: string
  minHeight: number
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          <Ghost>{label}</Ghost>
        </p>
        <div className="inline-flex h-[1.875rem] w-[10.5rem] items-center justify-around rounded-lg border border-slate-200 bg-slate-100 md:w-[17rem]">
          <Bone className="h-2.5 w-14" />
          <Bone className="hidden h-2.5 w-16 md:block" />
          <Bone className="h-2.5 w-14" />
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1.5">
          {times(2, (i) => (
            <ButtonBone key={i} size="icon" />
          ))}
          <span className="mx-1 h-4 w-px bg-slate-200" />
          {times(9, (i) => (
            <ButtonBone key={i} size="icon" />
          ))}
        </div>
        <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0">
          {times(2, (col) => (
            <div
              key={col}
              style={{ minHeight }}
              className={cn(
                "space-y-3 p-4 text-sm",
                col === 1 && "bg-slate-50/40"
              )}
            >
              {["w-1/2", "w-11/12", "w-4/5", "w-10/12", "w-2/5"].map((w) => (
                <p key={w}>
                  <TextBone className={w} />
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MediaFieldSkeleton({ filled }: { filled: boolean }) {
  return (
    <FieldBone label="w-44">
      {filled ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <Bone className="h-16 w-16 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <TextBone className="w-48" />
            </p>
            <p className="text-xs">
              <TextBone className="w-20" />
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <ButtonBone size="sm" label="Zmień" icon={false} />
            <ButtonBone size="icon" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center">
          <Bone className="h-7 w-7" />
          <p className="text-sm">
            <Ghost>Przeciągnij plik tutaj lub wybierz z dysku</Ghost>
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonBone size="sm" label="Wgraj plik" />
            <ButtonBone size="sm" label="Wybierz z biblioteki mediów" />
          </div>
        </div>
      )}
    </FieldBone>
  )
}

export function PostFormSkeleton({
  kind,
  isNew = false,
}: {
  kind: "article" | "announcement"
  isNew?: boolean
}) {
  const access = usePanelAccess()
  const isArticle = kind === "article"
  const perms = getModelPerms(
    access,
    isArticle ? "api::article.article" : "api::announcement.announcement"
  )
  const canSave = isNew ? perms.create : perms.update
  const title = isNew
    ? isArticle
      ? "Nowa aktualność"
      : "Nowe ogłoszenie"
    : isArticle
      ? "Edycja aktualności"
      : "Edycja ogłoszenia"
  return (
    <PageLoading>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
            <Bone className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{title}</h1>
              <BadgeBone label={isNew ? "Szkic" : "Opublikowany"} />
            </div>
            <div className="mt-0.5 flex h-5 items-center text-xs">
              {!(isNew && isArticle) && <TextBone className="w-56" />}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ButtonBone label="Cofnij zmiany" />
          {canSave && <ButtonBone label="Zapisz szkic" />}
          {canSave && perms.publish && <ButtonBone label="Opublikuj" />}
          {!isNew && perms.publish && (
            <ButtonBone label="Cofnij publikację" icon={false} />
          )}
          {!isNew && perms.delete && <ButtonBone label="Usuń" />}
        </div>
      </div>
      {isArticle && perms.publish && (
        <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-sm">
          <Bone className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">
            <Ghost>
              Pierwsza publikacja aktualności automatycznie odświeża stronę
              szkoły oraz wysyła powiadomienie do aplikacji i na Discorda.
            </Ghost>
          </p>
        </div>
      )}
      <Card className="space-y-5 p-5 sm:p-6">
        <FieldBone label="w-12" />
        <MediaFieldSkeleton filled={!isNew} />
        <FieldBone label="w-56">
          <TextareaBone rows={3} />
        </FieldBone>
        <MarkdownEditorSkeleton label="Treść wpisu" minHeight={320} />
        {isArticle && access.isSuperAdmin && <SignatureBoxBone />}
        {isArticle && (
          <p className="border-t border-slate-200 pt-4 text-sm">
            <TextBone className="w-64" />
          </p>
        )}
      </Card>
    </PageLoading>
  )
}

function SignatureBoxBone() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs font-medium">
      <Bone className="h-4 w-4 shrink-0" />
      <span>
        <Ghost>Podpis osoby publikującej (prawy dolny róg)</Ghost>
      </span>
    </div>
  )
}

/* ---------- Zastępstwa ---------- */

export function SubstitutionBodySkeleton({
  isSuperAdmin,
}: {
  isSuperAdmin: boolean
}) {
  return (
    <Loading className="skeleton-late space-y-4">
      <MarkdownEditorSkeleton
        label="Treść zastępstw na 2026-01-01"
        minHeight={340}
      />
      {isSuperAdmin && <SignatureBoxBone />}
    </Loading>
  )
}

export function RecentDatesSkeleton() {
  return (
    <Loading className="space-y-1">
      {times(6, (i) => (
        <div
          key={i}
          className="flex items-center justify-between px-2.5 py-1.5 text-sm"
        >
          <TextBone className="w-24" />
          <BadgeBone className="w-10" />
        </div>
      ))}
    </Loading>
  )
}

export function SubstitutionsPageSkeleton() {
  const access = usePanelAccess()
  const perms = getModelPerms(access, "api::substitution.substitution")
  return (
    <PageLoading>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900">
            {PAGE_INTRO.zastepstwa.title}
          </h1>
          <p className="text-sm text-slate-500">
            {PAGE_INTRO.zastepstwa.description}
          </p>
          <p className="mt-0.5 h-4" />
        </div>
        {(perms.create || perms.update) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ButtonBone label="Cofnij zmiany" />
            <ButtonBone label="Szablon" />
            <ButtonBone label="Zapisz zastępstwa" />
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <Card className="space-y-4 p-4 lg:col-span-1">
          <div className="space-y-2">
            <p className="text-sm">
              <TextBone className="w-24" />
            </p>
            <InputBone />
            <div className="grid grid-cols-3 gap-1.5">
              {times(3, (i) => (
                <Bone key={i} className="h-8 rounded-lg" />
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs">
              <TextBone className="w-40" />
            </p>
            <RecentDatesSkeleton />
          </div>
        </Card>
        <Card className="space-y-4 p-5 lg:col-span-3">
          <MarkdownEditorSkeleton
        label="Treść zastępstw na 2026-01-01"
        minHeight={340}
      />
          {access.isSuperAdmin && <SignatureBoxBone />}
        </Card>
      </div>
    </PageLoading>
  )
}

/* ---------- Wydarzenia ---------- */

export function EventListSkeleton({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean
  canDelete: boolean
}) {
  return (
    <Loading>
      <ul className="divide-y divide-slate-100">
        {times(6, (i) => (
          <li
            key={i}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="max-w-full">
                  <TextBone
                    className={["w-44", "w-60", "w-36"][i % 3]}
                  />
                </p>
                <BadgeBone className="w-20" />
                <BadgeBone className="w-24" />
              </div>
              <p className="mt-0.5 text-xs">
                <TextBone className="w-56" />
              </p>
              <p className="mt-1 text-sm">
                <TextBone className="w-3/4" />
              </p>
            </div>
            <div className="flex items-center gap-1">
              {canUpdate && <ButtonBone size="icon" />}
              {canDelete && <ButtonBone size="icon" />}
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  )
}

export function EventsPageSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::event.event")
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.wydarzenia}
        badges={<Badge variant="info">Kalendarz / Aplikacja</Badge>}
        actions={perms.create && <ButtonBone label="Dodaj wydarzenie" />}
      />
      <Card className="overflow-hidden">
        <EventListSkeleton canUpdate={perms.update} canDelete={perms.delete} />
      </Card>
    </PageLoading>
  )
}

/* ---------- Proste formularze ---------- */

export function LuckyNumberSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::lucky-number.lucky-number")
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.numerek}
        badges={<DirtyBadge show={false} />}
      />
      <Card className="max-w-md space-y-4 p-6">
        <div className="flex items-center gap-3">
          <Bone className="h-12 w-12 rounded-xl" />
          <div className="flex-1 space-y-1">
            <p className="text-sm">
              <TextBone className="w-14" />
            </p>
            <InputBone />
          </div>
        </div>
        {(perms.create || perms.update) && (
          <div className="flex flex-wrap items-center gap-2">
            <ButtonBone label="Zapisz numerek" />
            <ButtonBone label="Cofnij" />
          </div>
        )}
      </Card>
    </PageLoading>
  )
}

export function ContactSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::contact-page.contact-page")
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.kontakt}
        badges={<DirtyBadge show={false} />}
      />
      <Card className="max-w-xl space-y-4 p-6">
        <FieldBone label="w-14" />
        <FieldBone label="w-20" />
        <FieldBone label="w-24">
          <TextareaBone rows={3} />
        </FieldBone>
        {(perms.create || perms.update) && (
          <div className="flex flex-wrap items-center gap-2">
            <ButtonBone label="Zapisz dane kontaktowe" />
            <ButtonBone label="Cofnij zmiany" />
          </div>
        )}
      </Card>
    </PageLoading>
  )
}

export function HotAlertSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::hot-alert.hot-alert")
  const canSave = perms.create || perms.update
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.komunikat}
        badges={<DirtyBadge show={false} />}
        actions={<BadgeBone className="w-24" />}
      />
      <Card className="space-y-5 p-6">
        <FieldBone label="w-40" />
        {canSave && (
          <div className="space-y-1.5">
            <p className="text-xs">
              <TextBone className="w-28" />
            </p>
            <div className="flex flex-wrap gap-1.5">
              {["w-44", "w-40", "w-48"].map((w) => (
                <Bone key={w} className={cn("h-[1.625rem] rounded-full", w)} />
              ))}
            </div>
          </div>
        )}
        <FieldBone label="w-44">
          <Bone className="block h-[2.625rem] w-full rounded-lg" />
        </FieldBone>
        <div className="flex flex-wrap gap-2.5">
          {canSave && (
            <>
              <ButtonBone
                label={
                  perms.publish
                    ? "Aktywuj / Opublikuj komunikat"
                    : "Zapisz szkic komunikatu"
                }
              />
              <ButtonBone label="Przywróć poprzedni tekst" />
            </>
          )}
          {perms.publish && <ButtonBone label="Wyłącz komunikat" />}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Bone className="h-3.5 w-3.5 shrink-0" />
          <p>
            <Ghost>
              Po zmianie treści pasek pojawi się ponownie nawet osobom, które
              zamknęły poprzedni komunikat.
            </Ghost>
          </p>
        </div>
      </Card>
    </PageLoading>
  )
}

/* ---------- Dzwonki ---------- */

export function BellsGridSkeleton({ actions }: { actions: number }) {
  return (
    <Loading className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {times(2, (i) => (
        <Card key={i} className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Bell className="h-4 w-4 text-slate-300" />
                <p>
                  <TextBone className="w-28" />
                </p>
                <BadgeBone className="w-24" />
              </div>
              <p className="mt-0.5 text-[11px]">
                <Ghost>Ostatnia zmiana: Anna Nowak • 1 sty 2026, 12:00</Ghost>
              </p>
            </div>
            <div className="flex gap-1">
              {times(actions, (a) => (
                <ButtonBone key={a} size="icon" />
              ))}
            </div>
          </div>
          <ol className="divide-y divide-slate-100 px-5 py-2 text-sm">
            {times(10, (r) => (
              <li key={r} className="flex items-center justify-between py-2">
                <TextBone className="w-16" />
                <div className="flex min-h-5 items-center gap-2">
                  <TextBone className="w-24" />
                  {r < 9 && <Bone className="h-5 w-9" />}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </Loading>
  )
}

export function BellsPageSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::bell.bell")
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.dzwonki}
        actions={perms.create && <ButtonBone label="Nowy rozkład dzwonków" />}
      />
      <BellsGridSkeleton
        actions={[perms.create, perms.update, perms.delete].filter(Boolean).length}
      />
    </PageLoading>
  )
}

/* ---------- Galeria i media ---------- */

export function GalleryGridSkeleton({ canDelete }: { canDelete: boolean }) {
  return (
    <Loading className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {times(12, (i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
        >
          <Bone className="block aspect-[4/3] w-full rounded-none" />
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs">
                <TextBone className="w-4/5" />
              </p>
              <p className="text-[11px]">
                <TextBone className="w-3/5" />
              </p>
            </div>
            {canDelete && <ButtonBone size="icon" />}
          </div>
        </div>
      ))}
    </Loading>
  )
}

export function GalleryPageSkeleton() {
  const { media } = usePanelAccess()
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.galeria}
        badges={<BadgeBone className="w-16" />}
        actions={media.create && <ButtonBone label="Dodaj zdjęcia" />}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {media.create && (
          <div className="flex items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-4 lg:col-span-2">
            <Bone className="h-6 w-6 shrink-0" />
            <div className="text-left">
              <p className="text-sm font-medium">
                <Ghost>
                  Przeciągnij zdjęcia tutaj lub kliknij, aby wybrać z dysku
                </Ghost>
              </p>
              <p className="text-xs">
                <Ghost>
                  Obsługuje wgrywanie wielu zdjęć naraz (JPG, PNG, WebP).
                </Ghost>
              </p>
            </div>
          </div>
        )}
        <Card className="flex flex-col justify-center gap-2 p-3">
          <InputBone />
          <div className="flex items-center gap-2">
            <Bone className="h-3.5 w-3.5 shrink-0" />
            <InputBone className="h-8" />
          </div>
        </Card>
      </div>
      <GalleryGridSkeleton canDelete={media.update} />
    </PageLoading>
  )
}

export function MediaLibrarySkeleton() {
  return (
    <Loading className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {times(8, (i) => (
        <div
          key={i}
          className="overflow-hidden rounded-lg border border-slate-200 bg-white"
        >
          <Bone className="block h-24 w-full rounded-none" />
          <p className="p-2 text-xs">
            <TextBone className="w-4/5" />
          </p>
        </div>
      ))}
    </Loading>
  )
}

/* ---------- Podstrony ---------- */

export function PagesGridSkeleton({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean
  canDelete: boolean
}) {
  return (
    <Loading className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {times(8, (i) => (
        <Card key={i} className="flex flex-col justify-between gap-3 p-4">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Bone className="h-9 w-9 shrink-0 rounded-lg" />
                <div className="min-w-0">
                  <p className="text-base">
                    <TextBone className={["w-40", "w-52", "w-32"][i % 3]} />
                  </p>
                  <p className="text-xs">
                    <TextBone className="w-24" />
                  </p>
                </div>
              </div>
              <BadgeBone className="w-24 shrink-0" />
            </div>
            <p className="text-xs">
              <TextBone className="w-11/12" />
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <p className="text-[11px]">
              <TextBone className="w-32" />
            </p>
            <div className="flex items-center gap-1.5">
              <ButtonBone size="sm" label="Podgląd" />
              {canUpdate && <ButtonBone size="sm" label="Edytuj" />}
              {canDelete && <ButtonBone size="icon" />}
            </div>
          </div>
        </Card>
      ))}
    </Loading>
  )
}

export function PagesPageSkeleton() {
  const perms = getModelPerms(usePanelAccess(), "api::page.page")
  return (
    <PageLoading>
      <PageHeader
        {...PAGE_INTRO.podstrony}
        badges={<PageCountBones />}
        actions={perms.create && <ButtonBone label="Nowa podstrona" />}
      />
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBone width="w-60" />
          <StatusFilterBone />
        </div>
      </Card>
      <PagesGridSkeleton canUpdate={perms.update} canDelete={perms.delete} />
    </PageLoading>
  )
}

export function PageCountBones() {
  return (
    <>
      <CountBadgeBone />
      <BadgeBone className="w-32" />
    </>
  )
}

/* ---------- Sekcje z kolejnością (dokumenty, kadra, linki, praca…) ---------- */

const ITEM_THUMB: Record<string, string> = {
  dokumenty: "h-10 w-10 rounded-lg",
  programy: "h-10 w-10 rounded-lg",
  podreczniki: "h-14 w-11 rounded-md",
  kadra: "h-12 w-12 rounded-full",
  "rada-rodzicow": "h-12 w-12 rounded-full",
  absolwenci: "h-12 w-12 rounded-lg",
  osiagniecia: "h-12 w-16 rounded-lg",
  praca: "h-12 w-12 rounded-lg",
}

const WITH_BADGE = new Set([
  "podreczniki",
  "programy",
  "absolwenci",
  "praktyki",
  "praca",
])

function UnifiedRowSkeleton({
  sectionKey,
  index,
  canReorder,
  canEdit,
  canUnlink,
  canDelete,
}: {
  sectionKey: string
  index: number
  canReorder: boolean
  canEdit: boolean
  canUnlink: boolean
  canDelete: boolean
}) {
  const thumb = ITEM_THUMB[sectionKey]
  const withBadge = WITH_BADGE.has(sectionKey)
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-0">
        {canReorder && <Bone className="m-1 h-4 w-4 shrink-0" />}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {thumb && <Bone className={cn("shrink-0", thumb)} />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="max-w-full text-sm">
                  <TextBone
                    className={
                      withBadge
                        ? ["w-32", "w-36", "w-28"][index % 3]
                        : ["w-44", "w-56", "w-36", "w-48"][index % 4]
                    }
                  />
                </p>
                {withBadge && <BadgeBone className="w-16" />}
              </div>
              {sectionKey === "rekrutacja" ? (
                <div className="mt-1 flex gap-2">
                  <BadgeBone className="w-20" />
                  <BadgeBone className="w-24" />
                </div>
              ) : (
                <p
                  className={cn(
                    "text-xs",
                    sectionKey === "praktyki" ? "mt-1" : "mt-0.5"
                  )}
                >
                  <TextBone className={["w-52", "w-40", "w-60"][index % 3]} />
                </p>
              )}
            </div>
          </div>
          <p className="mt-0.5 text-[11px]">
            <TextBone className="w-44" />
          </p>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-1">
        {canReorder && (
          <div className="flex items-center sm:hidden">
            <ButtonBone size="icon" />
            <ButtonBone size="icon" />
          </div>
        )}
        {canEdit && <ButtonBone size="icon" />}
        {canUnlink && (
          <span className="inline-flex h-8 items-center px-3 text-xs">
            <TextBone className="w-[4.25rem]" />
          </span>
        )}
        {canDelete && <ButtonBone size="icon" />}
      </div>
    </li>
  )
}

function SettingsBarBone({ label }: { label: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-left text-sm font-semibold">
        <span className="flex items-center gap-2">
          <Bone className="h-4 w-4 shrink-0" />
          <span>
            <Ghost>{label}</Ghost>
          </span>
        </span>
        <Bone className="h-4 w-4 shrink-0" />
      </div>
    </Card>
  )
}

function NavigationPreviewSkeleton({ canEditPage }: { canEditPage: boolean }) {
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide">
            <Ghost>Podgląd paska nawigacji na stronie</Ghost>
          </span>
          <p className="text-xs">
            <Ghost>
              Przeciągaj pozycje menu w podglądzie poniżej, aby ustawić ich
              kolejność w pasku głównym i w menu „Więcej”.
            </Ghost>
          </p>
        </div>
        {canEditPage && (
          <ButtonBone
            size="sm"
            label="Przyciski paska (Plan lekcji / Dziennik)"
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Bone className="h-11 w-11 shrink-0 rounded-lg" />
          <div className="flex flex-wrap items-center gap-1.5">
            {["w-20", "w-24", "w-20", "w-28"].map((w, i) => (
              <Bone key={i} className={cn("h-6 rounded-lg", w)} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Bone className="h-[1.625rem] w-24 rounded-lg" />
          <Bone className="h-6 w-24 rounded-lg" />
        </div>
      </div>
      <p className="text-xs">
        <Ghost>
          Pierwsze 5 grup (białe) pojawia się bezpośrednio w pasku głównym,
          kolejne (szare) trafiają do menu Więcej. Linki oznaczone jako
          Wyróżniony wyświetlają się na górze swojej grupy.
        </Ghost>
      </p>
    </Card>
  )
}

export function UnifiedGroupPageSkeleton({
  config,
  late,
}: {
  config: UnifiedGroupSectionConfig
  late?: boolean
}) {
  const access = usePanelAccess()
  const child = getModelPerms(access, config.childUid)
  const group = getModelPerms(access, config.groupUid)
  const page = getModelPerms(access, config.pageUid)
  const canEditPage = page.update || page.create
  return (
    <PageLoading late={late}>
      <PageHeader
        title={config.label}
        description={UNIFIED_GROUP_HINT}
        actions={
          group.create && (
            <ButtonBone label={`Dodaj ${config.groupLabelSingular}`} />
          )
        }
      />
      {config.isNavigation && (
        <NavigationPreviewSkeleton canEditPage={canEditPage} />
      )}
      {canEditPage && (
        <SettingsBarBone
          label={
            config.isNavigation
              ? "Przyciski w pasku nawigacji (Plan lekcji i E-Dziennik)"
              : "Ustawienia strony (nagłówek i opis)"
          }
        />
      )}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchBone width="w-48" />
          <ButtonBone size="sm" label="Zwiń wszystkie" />
        </div>
      </Card>
      <div className="space-y-4">
        {times(3, (g) => (
          <Card key={g} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {page.update && <Bone className="m-1 h-4 w-4 shrink-0" />}
                <span className="flex items-center gap-2">
                  <Bone className="h-4 w-4" />
                  <span>
                    <TextBone className={["w-32", "w-44", "w-36"][g]} />
                  </span>
                </span>
                <BadgeBone className="w-7" />
                {config.isNavigation && <BadgeBone className="w-24" />}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {page.update && (
                  <div className="flex items-center sm:hidden">
                    <ButtonBone size="icon" />
                    <ButtonBone size="icon" />
                  </div>
                )}
                {group.update && <ButtonBone size="icon" />}
                {child.create && group.update && (
                  <ButtonBone
                    size="sm"
                    label={`Dodaj ${config.itemLabelSingular}`}
                  />
                )}
                {group.delete && <ButtonBone size="icon" />}
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {times(3, (i) => (
                <UnifiedRowSkeleton
                  key={i}
                  sectionKey={config.key}
                  index={g + i}
                  canReorder={group.update}
                  canEdit={child.update}
                  canUnlink={group.update}
                  canDelete={child.delete}
                />
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </PageLoading>
  )
}

export function UnifiedListPageSkeleton({
  config,
  late,
}: {
  config: UnifiedFlatSectionConfig
  late?: boolean
}) {
  const access = usePanelAccess()
  const child = getModelPerms(access, config.childUid)
  const page = getModelPerms(access, config.pageUid)
  return (
    <PageLoading late={late}>
      <PageHeader
        title={config.label}
        description={UNIFIED_LIST_HINT}
        actions={
          child.create && (
            <ButtonBone label={`Dodaj ${config.itemLabelSingular}`} />
          )
        }
      />
      {(page.update || page.create) && (
        <SettingsBarBone
          label={`Ustawienia strony (nagłówek, opis${config.extraPageFields?.length ? ", dane dodatkowe" : ""})`}
        />
      )}
      <Card className="overflow-hidden">
        <ul className="divide-y divide-slate-100">
          {times(6, (i) => (
            <UnifiedRowSkeleton
              key={i}
              sectionKey={config.key}
              index={i}
              canReorder={page.update}
              canEdit={child.update}
              canUnlink={page.update}
              canDelete={child.delete}
            />
          ))}
        </ul>
      </Card>
    </PageLoading>
  )
}

/* ---------- Pozostałe kolekcje ---------- */

export function CollectionsIndexSkeleton() {
  return (
    <PageLoading>
      <PageHeader {...PAGE_INTRO.pozostale} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {times(6, (i) => (
          <Card key={i} className="flex items-center gap-3 p-4">
            <Bone className="h-5 w-5" />
            <div>
              <p>
                <TextBone className="w-32" />
              </p>
              <p className="text-xs">
                <TextBone className="w-44" />
              </p>
            </div>
          </Card>
        ))}
      </div>
    </PageLoading>
  )
}

export function DynamicListSkeleton({
  hasBadge,
  canUpdate,
  canDelete,
}: {
  hasBadge: boolean
  canUpdate: boolean
  canDelete: boolean
}) {
  return (
    <Loading>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-slate-100">
          {times(8, (i) => (
            <li
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <TextBone className={["w-56", "w-40", "w-72"][i % 3]} />
                </p>
                <p className="text-[11px]">
                  <TextBone className="w-48" />
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasBadge && <BadgeBone className="w-24" />}
                {canUpdate && <ButtonBone size="icon" />}
                {canDelete && <ButtonBone size="icon" />}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </Loading>
  )
}

export function DynamicFormSkeleton({
  fields,
  canSave,
  canPublish,
}: {
  fields: DynamicFieldSpec[]
  canSave: boolean
  canPublish: boolean
}) {
  return (
    <Loading>
      <Card className="space-y-5 p-6">
        <div className="space-y-4">
          {fields.map((f) => {
            if (f.kind === "richtext") {
              return (
                <MarkdownEditorSkeleton
                  key={f.name}
                  label={f.label}
                  minHeight={200}
                />
              )
            }
            if (f.kind === "media") {
              return <MediaFieldSkeleton key={f.name} filled />
            }
            if (f.kind === "boolean") {
              return (
                <p key={f.name} className="text-sm">
                  <TextBone className="w-40" />
                </p>
              )
            }
            return (
              <FieldBone key={f.name}>
                {(f.kind === "text" || f.kind === "json") && (
                  <TextareaBone rows={4} />
                )}
              </FieldBone>
            )
          })}
        </div>
        <div className="flex gap-2">
          {canSave && <ButtonBone label="Zapisz" />}
          {canPublish && (
            <ButtonBone label="Zapisz i opublikuj" icon={false} />
          )}
        </div>
      </Card>
    </Loading>
  )
}

export function CollectionNotice({ uid }: { uid: string }) {
  if (uid === "api::question.question") {
    return (
      <AlertBanner variant="info">
        Pytania (FAQ) pojawiają się na stronie głównej po podpięciu ich w bloku
        FAQ strony głównej w Strapi.
      </AlertBanner>
    )
  }
  if (uid === "api::sponsor.sponsor") {
    return (
      <AlertBanner variant="info">
        Lista sponsorów na obecnej stronie jest statyczna — ta kolekcja nie
        zmienia automatycznie karuzeli na stronie głównej.
      </AlertBanner>
    )
  }
  return null
}

export function DynamicZoneNotice() {
  return (
    <AlertBanner variant="info">
      Ten typ treści wykorzystuje złożony układ bloków (Dynamic Zone). Edycja
      jego sekcji odbywa się bezpośrednio w panelu Strapi.
    </AlertBanner>
  )
}

/** Schemat bierze z układu panelu; dla nieznanego zakłada listę wpisów. */
export function DynamicPageSkeleton() {
  const pathname = usePathname()
  const { perms, collections } = usePanelContext()
  const uid = (pathname.split("/").pop() ?? "").replace(/%3A/gi, ":")
  const schema = collections.find((c) => c.uid === uid)
  const model = getModelPerms(perms, uid)

  if (schema?.hasDynamicZone) {
    return (
      <PageLoading>
        <h1 className="text-2xl font-bold text-slate-900">
          {schema.displayName}
        </h1>
        <Card className="space-y-4 p-6">
          <DynamicZoneNotice />
          <Bone className="h-9 w-52 rounded-lg" />
        </Card>
      </PageLoading>
    )
  }
  const isSingle = schema?.kind === "singleType"
  return (
    <PageLoading>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {schema?.displayName ?? <TextBone className="w-48" />}
          </h1>
          <p className="text-xs text-slate-400">{uid}</p>
        </div>
        {!isSingle && model.create && <ButtonBone label="Dodaj wpis" />}
      </div>
      <CollectionNotice uid={uid} />
      {isSingle ? (
        <DynamicFormSkeleton
          fields={schema.fields}
          canSave={model.update || model.create}
          canPublish={schema.draftAndPublish && model.publish}
        />
      ) : (
        <DynamicListSkeleton
          hasBadge={schema?.draftAndPublish ?? true}
          canUpdate={model.update}
          canDelete={model.delete}
        />
      )}
    </PageLoading>
  )
}

/* ---------- Ustawienia ---------- */

export function SessionListSkeleton() {
  return (
    <Loading className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
      {times(2, (i) => (
        <div
          key={i}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex min-w-0 items-start gap-3">
            <Bone className="mt-0.5 h-9 w-9 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <TextBone className="w-28" />
                <TextBone className="w-36" />
                <BadgeBone className="w-20" />
              </div>
              <p className="mt-0.5 text-xs">
                <TextBone className="w-52" />
              </p>
              <p className="mt-0.5 text-[11px]">
                <TextBone className="w-72" />
              </p>
            </div>
          </div>
          {i > 0 && <ButtonBone size="sm" label="Wyloguj sesję" />}
        </div>
      ))}
    </Loading>
  )
}

function SectionTitleBone({
  title,
  description,
  className = "mt-0.5",
}: {
  title: string
  description: string
  className?: string
}) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Bone className="h-4 w-4 shrink-0" />
        <span>
          <Ghost>{title}</Ghost>
        </span>
      </h2>
      <p className={cn("text-xs", className)}>
        <Ghost>{description}</Ghost>
      </p>
    </div>
  )
}

function OptionBone({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <Bone className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="text-sm font-medium">
          <Ghost>{title}</Ghost>
        </p>
        <p className="text-xs">
          <Ghost>{hint}</Ghost>
        </p>
      </div>
    </div>
  )
}

export function SettingsPageSkeleton() {
  return (
    <PageLoading className="space-y-6">
      <PageHeader
        {...PAGE_INTRO.ustawienia}
        badges={
          <>
            <Badge variant="info">Tylko Super Admin</Badge>
            <DirtyBadge show={false} />
          </>
        }
        actions={
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ButtonBone label="Cofnij zmiany" />
            <ButtonBone label="Zapisz ustawienia" />
          </div>
        }
      />
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitleBone
            className=""
            title="Narzędzia administracyjne i zaawansowane sekcje"
            description="Szybki dostęp do funkcji zarezerwowanych dla administratorów oraz ręcznego odświeżania pamięci podręcznej strony szkoły."
          />
          <ButtonBone size="sm" label="Odśwież cache strony" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            "Panel Strapi Admin",
            "Sponsorzy",
            "Strona główna (Landing)",
            "Linki i Nawigacja",
          ].map((label) => (
            <div
              key={label}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-sm"
            >
              <Bone className="h-4 w-4 shrink-0" />
              <span className="font-medium">
                <Ghost>{label}</Ghost>
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <SectionTitleBone
          title="Chronione podstrony (tylko Super Admin)"
          description="Podstrony o wskazanych adresach URL (slug) mogą być edytowane, publikowane i usuwane w Panelu Pracownika wyłącznie przez Super Admina. Pozostałe role widzą je tylko do podglądu."
        />
        <Bone className="block h-[1.625rem] w-28 rounded-full" />
        <div className="flex max-w-md gap-2">
          <InputBone />
          <ButtonBone label="Dodaj slug" />
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <SectionTitleBone
            title="Automatyczne podpisy pracowników"
            description="Określa, czy nowe wpisy tworzone przez zwykłych pracowników otrzymują automatyczny podpis w prawym dolnym rogu (Super Admin zawsze może go zmienić ręcznie)."
          />
          <div className="space-y-3">
            <OptionBone
              title="Podpisy w Aktualnościach"
              hint="Automatycznie dodaje imię i nazwisko pracownika pod treścią nowych aktualności."
            />
            <OptionBone
              title="Podpisy w Zastępstwach"
              hint="Automatycznie podpisuje zastępstwa imieniem i nazwiskiem osoby wprowadzającej."
            />
          </div>
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <SectionTitleBone
            title="Preferencje edytora i wgrywania plików"
            description="Ustawienia autozapisu szkiców oraz domyślnego folderu w Bibliotece Mediów Strapi."
          />
          <OptionBone
            title="Automatyczny zapis szkiców (Aktualności, Ogłoszenia, Podstrony)"
            hint="Po wyłączeniu szkice zapisują się dopiero po kliknięciu przycisku Zapisz / Opublikuj."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldBone label="w-32" />
            <div className="space-y-1.5">
              <p className="text-sm font-medium">
                <Ghost>Domyślny folder plików (poza Galerią)</Ghost>
              </p>
              <InputBone />
              <div className="flex gap-1.5 pt-1">
                <InputBone className="h-8" />
                <ButtonBone size="sm" label="Utwórz" />
              </div>
            </div>
          </div>
        </Card>
      </div>
      <Card className="space-y-4 p-5 sm:p-6">
        <SectionTitleBone
          title="Szablony Komunikatu globalnego"
          description="Gotowe komunikaty widoczne jako przyciski szybkiego wyboru w zakładce Komunikat globalny."
        />
        <div className="space-y-2">
          {DEFAULT_PANEL_SETTINGS.alertTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  <Ghost>{tpl.label}</Ghost>
                </p>
                <p className="text-xs">
                  <Ghost>{tpl.text}</Ghost>
                </p>
              </div>
              <ButtonBone size="icon" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
          <InputBone />
          <InputBone className="sm:col-span-2" />
          <div className="flex items-center justify-between sm:col-span-3">
            <ButtonBone size="sm" label="Dodaj szablon" />
            <ButtonBone
              size="sm"
              label="Przywróć domyślne ustawienia"
              icon={false}
            />
          </div>
        </div>
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitleBone
            title="Aktywne sesje w Panelu Pracownika"
            description="Podgląd zalogowanych urządzeń oraz możliwość natychmiastowego wymuszenia wylogowania konkretnej sesji lub całego konta."
          />
          <div className="flex flex-wrap items-center gap-2">
            <ButtonBone size="sm" label="Odśwież" />
            <ButtonBone size="sm" label="Wyloguj wszystkich innych" />
          </div>
        </div>
        <SessionListSkeleton />
      </Card>
    </PageLoading>
  )
}

/* ---------- Pulpit ---------- */

export function PulpitSkeleton() {
  const access = usePanelAccess()
  const can = (uid: string) => getModelPerms(access, uid)
  const article = can("api::article.article")
  const announcement = can("api::announcement.announcement")
  const alert = can("api::hot-alert.hot-alert")
  const subs = can("api::substitution.substitution")
  const lucky = can("api::lucky-number.lucky-number")
  const event = can("api::event.event")

  const actions = [
    article.create && "Nowa aktualność",
    announcement.create && "Nowe ogłoszenie",
    subs.read && "Zastępstwa na dziś",
    alert.read && "Komunikat globalny",
    event.read && (!article.create || !subs.read) && "Wydarzenia",
  ].filter((x): x is string => Boolean(x))
  if (access.media.read && actions.length < 3) actions.push("Galeria")
  if (access.isSuperAdmin) actions.push("Ustawienia panelu")

  // null = karta z dużą liczbą zamiast zdania
  const cards: (string | null)[] = []
  if (alert.read) cards.push("Brak aktywnego paska komunikatu na stronie.")
  if (subs.read) cards.push("Brak treści zastępstw na dzisiejszy dzień.")
  if (lucky.read) cards.push(null)
  if (cards.length === 0) {
    if (announcement.read) cards.push(null)
    if (event.read) cards.push(null)
  }
  const lists = [
    article.read,
    announcement.read,
    event.read && (!article.read || !announcement.read),
  ].filter(Boolean).length

  return (
    <PageLoading className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cześć, <TextBone className="w-24" />
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Wybierz szybką akcję poniżej lub sekcję w menu po lewej stronie.
          </p>
        </div>
        <BadgeBone className="w-24" />
      </div>
      {isOwnPostsOnly(access) && <OwnPostsNotice where="pulpit" />}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {actions.map((a) => (
            <ButtonBone
              key={a}
              size={a.startsWith("Now") ? "md" : "link"}
              label={a}
            />
          ))}
        </div>
      )}
      {cards.length > 0 && (
        <div
          className={cn(
            "grid grid-cols-1 gap-4",
            cards.length === 2 && "md:grid-cols-2",
            cards.length === 3 && "md:grid-cols-3"
          )}
        >
          {cards.map((text, i) => (
            <Card key={i} className="p-4">
              <div className="flex items-center justify-between text-xs">
                <TextBone className="w-32" />
                {text ? (
                  <BadgeBone className="w-16" />
                ) : (
                  <Bone className="h-4 w-4" />
                )}
              </div>
              {text ? (
                <p className="mt-2 text-sm">
                  <Ghost>{text}</Ghost>
                </p>
              ) : (
                <p className="mt-2 text-2xl">
                  <TextBone className="w-10" />
                </p>
              )}
              <span
                className={cn(
                  "inline-flex text-xs",
                  text ? "mt-3" : "mt-2"
                )}
              >
                <Ghost>Otwórz zastępstwa</Ghost>
              </span>
            </Card>
          ))}
        </div>
      )}
      {lists > 0 && (
        <div
          className={cn("grid grid-cols-1 gap-6", lists > 1 && "lg:grid-cols-2")}
        >
          {times(lists, (l) => (
            <Card key={l} className={cn("p-5", l === 2 && "lg:col-span-2")}>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-base">
                  <TextBone className="w-44" />
                </p>
                <p className="text-xs">
                  <TextBone className="w-24" />
                </p>
              </div>
              <ul className="divide-y divide-slate-100">
                {times(5, (i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <TextBone className={["w-3/5", "w-4/5", "w-1/2"][i % 3]} />
                      </p>
                      <p className="text-xs">
                        <Ghost>1 sty 2026, 12:00 • Zmienił(a): Anna Nowak</Ghost>
                      </p>
                    </div>
                    <BadgeBone label="Opublikowany" />
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </PageLoading>
  )
}
