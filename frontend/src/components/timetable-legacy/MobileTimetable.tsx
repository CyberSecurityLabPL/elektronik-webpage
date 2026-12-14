"use client"

import { cn } from "@/lib/utils"
import { Clock } from "lucide-react"
import { useId, useState } from "react"
import { lessonRefs, subjectName, TimetableLink } from "./Lesson"
import type { TimetableSlot, TimetableType } from "@/lib/timetable"

export interface TimetableDay {
  name: string
  shortName: string
  /** `dd.MM` */
  date: string
  slots: TimetableSlot[]
}

export default function MobileTimetable({
  days,
  hours,
  type,
  initialDay,
}: {
  days: TimetableDay[]
  hours: string[]
  type: TimetableType
  initialDay: number
}) {
  const [activeDay, setActiveDay] = useState(initialDay)
  const id = useId()
  const day = days[activeDay]

  const lessons = day.slots
    .map((slot, index) => ({ slot, index, hours: hours[index] }))
    .filter(({ slot }) => slot && !slot.isEmpty)

  return (
    <div className="flex w-full flex-col items-center py-4 sm:p-4">
      <div
        role="tablist"
        aria-label="Dzień tygodnia"
        className="flex w-full justify-center gap-1 sm:gap-2"
      >
        {days.map((item, index) => {
          const active = index === activeDay

          return (
            <button
              key={item.name}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={active}
              aria-controls={`${id}-panel`}
              aria-label={`${item.name} ${item.date}`}
              onClick={() => setActiveDay(index)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl px-[0.9rem] py-2 text-center transition-colors",
                active
                  ? "bg-primary text-background"
                  : "bg-secondary text-black hc:border hc:bg-black hc:text-white"
              )}
            >
              <span className="text-sm font-medium">{item.shortName}</span>
              <span className="text-xs">{item.date}</span>
            </button>
          )
        })}
      </div>
      <ol
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${activeDay}`}
        className="grid w-full max-w-96 gap-2 px-2 pt-2"
      >
        {lessons.length === 0 && (
          <li className="py-8 text-center text-muted-foreground">
            Brak lekcji w tym dniu.
          </li>
        )}
        {lessons.map(({ slot, index, hours }) => (
          <li
            key={index}
            className="flex w-full items-center justify-between gap-2 rounded-2xl border bg-background p-2"
          >
            <div className="flex items-center gap-4">
              <span className="w-6 p-2 text-center text-lg font-semibold text-primary">
                {index}
              </span>
              <div className="flex flex-col items-start gap-0">
                {slot.classes.map((entry, i) => (
                  <span className="text-sm font-semibold" key={i}>
                    {subjectName(entry, type)}
                  </span>
                ))}
                <span className="flex items-center gap-1 text-xs font-light text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden />
                  {hours}
                </span>
              </div>
            </div>
            <div className="flex min-w-12 gap-2">
              {[0, 1].map((column) => (
                <span key={column} className="flex flex-col gap-1">
                  {slot.classes.map((entry, i) => (
                    <TimetableLink
                      key={i}
                      item={lessonRefs(entry, type)[column]}
                    />
                  ))}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
