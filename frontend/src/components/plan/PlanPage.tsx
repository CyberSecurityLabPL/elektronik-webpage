"use client"

import Logo from "@/components/Logo"
import { Button } from "@/components/ui/button"
import { PaletteClose, PaletteDialog } from "@/components/ui/palette"
import { ChangeThemeButton } from "@/components/ui/themeButton"
import { cn } from "@/lib/utils"
import { ChevronsUpDown, Star } from "lucide-react"
import Link from "next/link"
import { useMemo, useState, type ReactNode } from "react"
import DayView, { DayTabs } from "./DayView"
import {
  applyFilter,
  NO_FILTER,
  planTitle,
  type Plan,
  type PlanItem,
} from "./model"
import NowStatus from "./NowStatus"
import { PlanLink, usePlanContext, useSchoolTime } from "./PlanContext"
import PlanFilterButton from "./PlanFilterButton"
import PlanList from "./PlanList"
import WeekView from "./WeekView"

/** A timetable with everything around it. */
export function PlanPage({
  plan,
  items,
  initialDay,
  timestamp,
  children,
}: {
  plan: Plan
  items: PlanItem[]
  initialDay: number
  /** Time of rendering on the server. */
  timestamp: number
  /** Footer */
  children: ReactNode
}) {
  const { isPending, filters } = usePlanContext()
  const [activeDay, setActiveDay] = useState(initialDay)
  const now = useSchoolTime(timestamp)

  const filter = filters[plan.item.id] ?? NO_FILTER
  const shownPlan = useMemo(() => applyFilter(plan, filter), [plan, filter])
  const { item, days, isEmpty } = shownPlan

  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background hc:border-white/40">
        <div className="flex items-center gap-2 px-3 py-2 lg:px-6">
          <HomeLink />
          <PlanPicker item={item} items={items} />
          <PinButton item={item} />
          <PlanFilterButton plan={plan} />
          <div className="ml-auto flex items-center gap-2">
            <Button
              asChild
              variant="secondary"
              className="hidden md:inline-flex"
            >
              <Link href="/zastepstwa">Zastępstwa</Link>
            </Button>
            <ChangeThemeButton />
          </div>
        </div>
        <PinnedPlans items={items} currentId={item.id} />
        {!isEmpty && (
          <div className="md:hidden">
            <DayTabs
              days={days}
              activeDay={activeDay}
              onChange={setActiveDay}
              today={now.date}
            />
          </div>
        )}
        {isPending && (
          <div
            role="status"
            className="absolute inset-x-0 -bottom-0.5 h-0.5 animate-pulse bg-primary"
          >
            <span className="sr-only">Wczytywanie planu</span>
          </div>
        )}
      </header>

      <main
        className={cn(
          "grow pb-6 transition-opacity delay-100",
          isPending && "opacity-50"
        )}
      >
        <h1 className="sr-only">Plan lekcji: {planTitle(item)}</h1>
        {isEmpty ? (
          <p className="px-4 py-24 text-center text-muted-foreground">
            {plan.isEmpty
              ? "W tym planie nie ma żadnych lekcji."
              : "Wybrana grupa nie ma żadnych lekcji."}
          </p>
        ) : (
          <>
            <NowStatus days={days} now={now} />
            <div className="md:hidden">
              <DayView
                days={days}
                activeDay={activeDay}
                onChange={setActiveDay}
                now={now}
              />
            </div>
            <div className="hidden pt-3 md:block">
              <WeekView plan={shownPlan} now={now} />
            </div>
          </>
        )}
      </main>
      {children}
    </>
  )
}

/** Shown until the visitor pins a timetable. */
export function PlanStart({
  items,
  notFound,
}: {
  items: PlanItem[]
  notFound: boolean
}) {
  const { openPlan, isPending } = usePlanContext()

  return (
    <>
      <header className="flex items-center justify-between px-3 py-2 lg:px-6">
        <HomeLink />
        <ChangeThemeButton />
      </header>
      <main
        className={cn(
          "mx-auto flex w-full max-w-5xl grow flex-col px-3 pb-10 transition-opacity",
          isPending && "opacity-50"
        )}
      >
        <h1 className="pt-4 text-3xl font-bold text-primary md:text-5xl">
          Plan lekcji
        </h1>
        <p className="pb-6 pt-2 text-muted-foreground">
          {notFound
            ? "Nie ma już takiego planu. Wybierz inny z listy."
            : "Wybierz plan i przypnij go gwiazdką, a następnym razem otworzy się od razu."}
        </p>
        <PlanList
          items={items}
          onSelect={openPlan}
          className="h-auto overflow-visible rounded-2xl border hc:border-white/40"
        />
      </main>
    </>
  )
}

function HomeLink() {
  return (
    <Link
      href="/"
      aria-label="Strona główna"
      // `group` + `data-smaller` – the smaller variant of the logo
      data-smaller="true"
      className="[&_img]:h-11! group shrink-0 md:pr-2"
    >
      <Logo />
    </Link>
  )
}

function PlanPicker({ item, items }: { item: PlanItem; items: PlanItem[] }) {
  const { openPlan } = usePlanContext()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Zmień plan, teraz: ${planTitle(item)} ${item.detail}`}
        onClick={() => setIsOpen(true)}
        className="flex h-12 min-w-0 grow items-center gap-2 rounded-xl border bg-background px-3 text-left transition-colors hover:border-primary hc:border-white/40 md:max-w-sm"
      >
        <span className="min-w-0 grow">
          <span className="block truncate text-lg font-bold leading-tight">
            {planTitle(item)}
          </span>
          {item.detail && (
            <span className="block truncate text-xs leading-tight text-muted-foreground">
              {item.detail}
            </span>
          )}
        </span>
        <ChevronsUpDown
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>
      <PaletteDialog
        title="Wybierz plan lekcji"
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <PlanList
          items={items}
          currentId={item.id}
          inputAction={<PaletteClose />}
          onSelect={(id) => {
            setIsOpen(false)
            if (id !== item.id) openPlan(id)
          }}
        />
      </PaletteDialog>
    </>
  )
}

function PinButton({ item }: { item: PlanItem }) {
  const { pins, togglePin } = usePlanContext()
  const isPinned = pins.includes(item.id)

  return (
    <button
      type="button"
      aria-pressed={isPinned}
      aria-label="Przypnij plan"
      title={
        isPinned
          ? "Odepnij plan"
          : "Przypnij plan – pierwszy przypięty otwiera się od razu"
      }
      onClick={() => togglePin(item.id)}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-background-muted aria-pressed:text-primary"
    >
      <Star className={cn("h-5 w-5", isPinned && "fill-current")} aria-hidden />
    </button>
  )
}

function PinnedPlans({
  items,
  currentId,
}: {
  items: PlanItem[]
  currentId: string
}) {
  const { pins } = usePlanContext()
  const pinned = pins.flatMap(
    (id) => items.find((item) => item.id === id) ?? []
  )
  // A single pinned timetable that is already open leads nowhere.
  if (!pinned.some((item) => item.id !== currentId)) return null

  return (
    <nav
      aria-label="Przypięte plany"
      className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2 lg:px-6"
    >
      {pinned.map((item) => (
        <PlanLink
          key={item.id}
          id={item.id}
          aria-current={item.id === currentId ? "page" : undefined}
          className="flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium transition-colors hover:border-primary aria-[current=page]:border-primary aria-[current=page]:text-primary hc:border-white/40"
        >
          {planTitle(item)}
        </PlanLink>
      ))}
    </nav>
  )
}
