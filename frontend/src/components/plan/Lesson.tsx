"use client"

import { cn } from "@/lib/utils"
import { DoorOpen, GraduationCap, UserRound } from "lucide-react"
import type { CSSProperties } from "react"
import type { LessonEntry, LessonRef } from "./model"
import { PlanLink } from "./PlanContext"

const ICONS = { room: DoorOpen, teacher: UserRound, class: GraduationCap }

/** Colours of a lesson card, based on the `--hue` set by `lessonStyle`. */
export const LESSON_CLASS =
  "border-l-4 border-l-[hsl(var(--hue)_65%_55%)] bg-[hsl(var(--hue)_75%_96.5%)] hc:border hc:border-l-4 hc:border-white/50 hc:border-l-primary hc:bg-transparent"

export const lessonStyle = (entry: LessonEntry) =>
  ({ "--hue": entry.hue }) as CSSProperties

export function GroupBadge({ group }: { group: string | null }) {
  if (!group) return null

  return (
    <span className="whitespace-nowrap rounded-md bg-foreground/10 px-1.5 py-0.5 text-xs font-medium hc:bg-accent">
      gr. {group}
    </span>
  )
}

/** Room, teacher or class of a lesson, leads to its own timetable. */
export function LessonRefLink({
  item,
  size,
}: {
  item: LessonRef
  size: "compact" | "touch"
}) {
  const Icon = ICONS[item.kind]
  const className = cn(
    "inline-flex min-w-0 items-center gap-1",
    size === "touch"
      ? "h-9 gap-1.5 rounded-lg bg-background/80 px-2.5 text-sm hc:bg-background-muted"
      : "text-xs",
    item.kind === "room" && "font-semibold",
    item.kind === "class" && "font-semibold"
  )
  const content = (
    <>
      <Icon
        className={cn(
          "shrink-0 opacity-60",
          size === "touch" ? "h-4 w-4" : "h-3.5 w-3.5"
        )}
        aria-hidden
      />
      <span className="truncate">
        {item.kind === "room" && <span className="sr-only">sala </span>}
        {item.label}
      </span>
    </>
  )

  if (!item.id) return <span className={className}>{content}</span>

  return (
    <PlanLink
      id={item.id}
      title={item.title}
      className={cn(
        className,
        "underline-offset-2 hover:text-primary hover:underline"
      )}
    >
      {content}
    </PlanLink>
  )
}
