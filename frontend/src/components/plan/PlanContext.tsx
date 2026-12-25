"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react"
import { saveFilters, type PlanFilters } from "./filters"
import { toSchoolTime, type PlanFilter, type SchoolTime } from "./model"
import { MAX_PINS, savePins } from "./pins"

interface PlanContextValue {
  pins: string[]
  togglePin: (id: string) => void
  /** Group and religion chosen for each class. */
  filters: PlanFilters
  setFilter: (id: string, filter: PlanFilter) => void
  /** Opens a timetable without leaving the page. */
  openPlan: (id: string) => void
  isPending: boolean
}

const PlanContext = createContext<PlanContextValue | null>(null)

export function usePlanContext() {
  const context = useContext(PlanContext)
  if (!context) throw new Error("usePlanContext outside of PlanProvider")
  return context
}

const planHref = (id: string) => `/plan?id=${id}`

export function PlanProvider({
  initialPins,
  initialFilters,
  children,
}: {
  initialPins: string[]
  initialFilters: PlanFilters
  children: ReactNode
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pins, setPins] = useState(initialPins)
  const [filters, setFilters] = useState(initialFilters)

  const value = useMemo<PlanContextValue>(
    () => ({
      pins,
      togglePin: (id) => {
        const next = pins.includes(id)
          ? pins.filter((pin) => pin !== id)
          : [...pins, id].slice(-MAX_PINS)
        setPins(next)
        savePins(next)
      },
      filters,
      setFilter: (id, filter) => {
        const next = { ...filters, [id]: filter }
        setFilters(next)
        saveFilters(next)
      },
      openPlan: (id) => startTransition(() => router.push(planHref(id))),
      isPending,
    }),
    [pins, filters, isPending, router]
  )

  return <PlanContext value={value}>{children}</PlanContext>
}

/** A real link (new tab, copy address…) that shows the pending state. */
export function PlanLink({
  id,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & { id: string }) {
  const { openPlan } = usePlanContext()

  return (
    <Link
      href={planHref(id)}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault()
        openPlan(id)
      }}
      {...props}
    />
  )
}

/* ---------------------------------- Clock --------------------------------- */

const TICK = 10_000

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, TICK)
  // Timers are paused in a background tab, catch up when it's visible again.
  document.addEventListener("visibilitychange", onTick)
  return () => {
    clearInterval(timer)
    document.removeEventListener("visibilitychange", onTick)
  }
}

const currentMinute = () => Math.floor(Date.now() / 60_000)

/**
 * Current time with a minute precision. The first render uses the time of the
 * server, so the HTML already shows the current lesson.
 */
export function useSchoolTime(serverTimestamp: number): SchoolTime {
  const minute = useSyncExternalStore(subscribeToClock, currentMinute, () =>
    Math.floor(serverTimestamp / 60_000)
  )
  return useMemo(() => toSchoolTime(minute * 60_000), [minute])
}
