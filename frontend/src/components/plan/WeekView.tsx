"use client"

import { cn } from "@/lib/utils"
import { GroupBadge, LESSON_CLASS, LessonRefLink, lessonStyle } from "./Lesson"
import {
  formatDayMonth,
  formatTime,
  lessonsOf,
  planTitle,
  type Plan,
  type SchoolTime,
  type Slot,
} from "./model"

const ROW_CLASS =
  "grid grid-cols-[3.5rem_repeat(5,minmax(0,1fr))] gap-1 lg:grid-cols-[5rem_repeat(5,minmax(0,1fr))]"

/**
 * The whole week as a table, for tablets and computers.
 *
 * Rows are CSS grids, because browsers disagree about the height of elements
 * filling a table cell. Changing `display` can hide the table from screen
 * readers, hence the explicit roles.
 */
export default function WeekView({
  plan,
  now,
}: {
  plan: Plan
  now: SchoolTime
}) {
  const { days } = plan
  // Skip the hours before the first and after the last lesson of the week.
  const numbers = days.flatMap((day) =>
    lessonsOf(day).map((slot) => slot.number)
  )
  const rows = days[0].slots.slice(
    Math.min(...numbers),
    Math.max(...numbers) + 1
  )
  const hasToday = days.some((day) => day.date === now.date)
  const isNow = (slot: Slot) =>
    hasToday && now.minutes >= slot.start && now.minutes < slot.end

  return (
    <table role="table" className="block px-3 lg:px-5">
      <caption className="sr-only">
        Plan lekcji: {planTitle(plan.item)} {plan.item.detail}
      </caption>
      <thead role="rowgroup" className="block">
        <tr role="row" className={ROW_CLASS}>
          <th role="columnheader" scope="col">
            <span className="sr-only">Lekcja</span>
          </th>
          {days.map((day) => {
            const isToday = day.date === now.date
            return (
              <th
                key={day.date}
                role="columnheader"
                scope="col"
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "rounded-xl px-2 py-2 text-sm font-semibold lg:text-base",
                  isToday
                    ? "bg-primary text-white hc:text-black"
                    : "bg-background-muted"
                )}
              >
                {day.name}
                <span className="ml-1.5 text-xs font-normal opacity-80 lg:text-sm">
                  {formatDayMonth(day.date)}
                </span>
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block">
        {rows.map((row) => (
          <tr key={row.number} role="row" className={cn(ROW_CLASS, "mt-1")}>
            <th
              role="rowheader"
              scope="row"
              className="flex flex-col items-center justify-center py-1 text-center font-normal"
            >
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                  isNow(row) && "bg-primary text-white hc:text-black"
                )}
              >
                {row.number}
              </span>
              <span className="text-xs leading-tight text-muted-foreground lg:whitespace-nowrap">
                {formatTime(row.start)}–{formatTime(row.end)}
              </span>
            </th>
            {days.map((day) => (
              <WeekCell
                key={day.date}
                slot={day.slots[row.number]}
                isCurrent={day.date === now.date && isNow(row)}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function WeekCell({ slot, isCurrent }: { slot: Slot; isCurrent: boolean }) {
  return (
    <td role="cell" className="flex min-w-0">
      {slot.entries.length > 0 && (
        <div
          aria-current={isCurrent ? "time" : undefined}
          className={cn(
            "min-h-15 flex min-w-0 grow flex-col gap-0.5 rounded-lg",
            isCurrent && "outline-2 outline-primary"
          )}
        >
          {slot.entries.map((entry, index) => (
            <div
              key={index}
              className={cn(
                "flex min-w-0 grow flex-col justify-center rounded-lg px-2 py-1.5",
                LESSON_CLASS
              )}
              style={lessonStyle(entry)}
            >
              <p className="flex flex-wrap items-center justify-between gap-1 text-[13px] font-semibold leading-tight lg:flex-nowrap lg:text-sm">
                <span
                  className="wrap-break-word min-w-0"
                  title={entry.rawSubject}
                >
                  {entry.subject}
                </span>
                <GroupBadge group={entry.group} />
              </p>
              {entry.refs.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-foreground/80">
                  {entry.refs.map((ref) => (
                    <LessonRefLink key={ref.kind} item={ref} size="compact" />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </td>
  )
}
