"use client"

import { cn } from "@/lib/utils"
import { Coffee } from "lucide-react"
import { Fragment, useRef } from "react"
import { GroupBadge, LESSON_CLASS, LessonRefLink, lessonStyle } from "./Lesson"
import {
  formatDayMonth,
  formatDuration,
  formatTime,
  lessonsOf,
  type PlanDay,
  type SchoolTime,
  type Slot,
} from "./model"

const SWIPE_DISTANCE = 60
/** Ordinary breaks take 5 or 10 minutes, only longer ones are worth a row. */
const LONG_BREAK = 15

export function DayTabs({
  days,
  activeDay,
  onChange,
  today,
}: {
  days: PlanDay[]
  activeDay: number
  onChange: (day: number) => void
  today: string
}) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  return (
    <div
      role="tablist"
      aria-label="Dzień tygodnia"
      className="grid grid-cols-5 gap-1 px-3 pb-2"
      onKeyDown={(event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (!step) return
        const next = (activeDay + step + days.length) % days.length
        onChange(next)
        tabs.current[next]?.focus()
      }}
    >
      {days.map((day, index) => {
        const isActive = index === activeDay

        return (
          <button
            key={day.date}
            ref={(element) => {
              tabs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`plan-tab-${index}`}
            aria-selected={isActive}
            aria-controls="plan-day"
            aria-label={`${day.name}, ${formatDayMonth(day.date)}${day.date === today ? " (dzisiaj)" : ""}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(index)}
            className={cn(
              "h-13 relative flex flex-col items-center justify-center rounded-xl transition-colors",
              isActive
                ? "bg-primary text-white hc:text-black"
                : "text-foreground active:bg-background-muted"
            )}
          >
            <span className="text-sm font-semibold">{day.shortName}</span>
            <span
              className={cn(
                "text-xs",
                isActive ? "opacity-80" : "text-muted-foreground"
              )}
            >
              {formatDayMonth(day.date)}
            </span>
            {day.date === today && (
              <span
                className={cn(
                  "absolute right-2 top-2 h-1.5 w-1.5 rounded-full",
                  isActive ? "bg-white hc:bg-black" : "bg-primary"
                )}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** One day as a list, for phones. Swiping left and right changes the day. */
export default function DayView({
  days,
  activeDay,
  onChange,
  now,
}: {
  days: PlanDay[]
  activeDay: number
  onChange: (day: number) => void
  now: SchoolTime
}) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const day = days[activeDay]
  const lessons = lessonsOf(day)
  const isToday = day.date === now.date

  return (
    <div
      role="tabpanel"
      id="plan-day"
      aria-labelledby={`plan-tab-${activeDay}`}
      // `touch-pan-y`: otherwise swiping right goes back in browser history.
      className="min-h-[60vh] touch-pan-y touch-pinch-zoom px-3 py-3"
      onTouchStart={(event) => {
        const { clientX, clientY } = event.touches[0]
        touch.current =
          event.touches.length === 1 ? { x: clientX, y: clientY } : null
      }}
      onTouchEnd={(event) => {
        if (!touch.current) return
        const dx = event.changedTouches[0].clientX - touch.current.x
        const dy = event.changedTouches[0].clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2)
          return

        const next = activeDay + (dx < 0 ? 1 : -1)
        if (days[next]) onChange(next)
      }}
    >
      {lessons.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          {day.name}: brak lekcji.
        </p>
      ) : (
        <ol
          // The key restarts the animation when the day changes.
          key={day.date}
          className="animate-in fade-in flex flex-col gap-2 duration-200"
        >
          {lessons.map((slot, index) => (
            <Fragment key={slot.number}>
              <Gap previous={lessons[index - 1]} next={slot} />
              <LessonRow slot={slot} now={isToday ? now.minutes : null} />
            </Fragment>
          ))}
        </ol>
      )}
    </div>
  )
}

function Gap({ previous, next }: { previous?: Slot; next: Slot }) {
  if (!previous) return null

  const freeLessons = next.number - previous.number - 1
  const minutes = next.start - previous.end
  if (!freeLessons && minutes < LONG_BREAK) return null

  return (
    <li className="ml-14 flex items-center gap-2 py-1 text-sm text-muted-foreground">
      <Coffee className="h-4 w-4 shrink-0" aria-hidden />
      {freeLessons ? "Okienko" : "Długa przerwa"} · {formatDuration(minutes)}
    </li>
  )
}

function LessonRow({ slot, now }: { slot: Slot; now: number | null }) {
  const isCurrent = now !== null && now >= slot.start && now < slot.end
  const isOver = now !== null && now >= slot.end

  return (
    <li
      aria-current={isCurrent ? "time" : undefined}
      className={cn("flex items-stretch gap-2", isOver && "opacity-60")}
    >
      <div className="flex w-12 shrink-0 flex-col items-center justify-center text-xs text-muted-foreground">
        <span
          className={cn(
            "mb-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold text-foreground",
            isCurrent && "bg-primary text-white hc:text-black"
          )}
        >
          <span className="sr-only">Lekcja </span>
          {slot.number}
        </span>
        <time>{formatTime(slot.start)}</time>
        <time>{formatTime(slot.end)}</time>
      </div>
      <div
        className={cn(
          "flex min-w-0 grow flex-col gap-1 rounded-xl",
          isCurrent && "outline-2 outline-offset-2 outline-primary"
        )}
      >
        {slot.entries.map((entry, index) => (
          <div
            key={index}
            className={cn("grow rounded-xl px-3 py-2.5", LESSON_CLASS)}
            style={lessonStyle(entry)}
          >
            <p className="flex flex-wrap items-center gap-x-2 font-semibold leading-snug">
              <span className="wrap-anywhere" title={entry.rawSubject}>
                {entry.subject}
              </span>
              <GroupBadge group={entry.group} />
            </p>
            {entry.refs.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {entry.refs.map((ref) => (
                  <LessonRefLink key={ref.kind} item={ref} size="touch" />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </li>
  )
}
