"use client"

import {
  formatDuration,
  formatTime,
  lessonsOf,
  type PlanDay,
  type SchoolTime,
  type Slot,
} from "./model"

/** What is happening right now: the current lesson or break and what's next. */
export default function NowStatus({
  days,
  now,
}: {
  days: PlanDay[]
  now: SchoolTime
}) {
  const today = days.find((day) => day.date === now.date)
  const lessons = today ? lessonsOf(today) : []
  const last = lessons.at(-1)
  if (!last || now.minutes >= last.end) return null

  const current = lessons.find(
    (slot) => now.minutes >= slot.start && now.minutes < slot.end
  )
  const next = lessons.find((slot) => slot.start > now.minutes)
  const previous = lessons.findLast((slot) => slot.end <= now.minutes)
  const label = !previous
    ? "Lekcje zaczynają się za"
    : next && next.number - previous.number > 1
      ? "Okienko, jeszcze"
      : "Przerwa, jeszcze"

  const progress = current
    ? (now.minutes - current.start) / (current.end - current.start)
    : 0

  return (
    <section
      aria-label="Teraz"
      className="relative mx-3 mt-3 overflow-hidden rounded-xl border px-4 py-3 hc:border-white/40 md:flex md:items-baseline md:justify-between md:gap-6 lg:mx-6"
    >
      <p className="font-semibold">
        {current ? (
          <>
            <span className="text-primary">Teraz:</span> {describe(current)}
            <span className="font-normal text-muted-foreground">
              {" "}
              · jeszcze {formatDuration(current.end - now.minutes)}
            </span>
          </>
        ) : (
          <>
            <span className="text-primary">{label}</span>{" "}
            {next && formatDuration(next.start - now.minutes)}
          </>
        )}
      </p>
      <p className="text-sm text-muted-foreground">
        {next
          ? `Następnie ${formatTime(next.start)}: ${describe(next)}`
          : "To ostatnia lekcja na dziś"}
      </p>
      {current && (
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-1 w-full origin-left bg-primary transition-transform duration-500"
          style={{ transform: `scaleX(${progress})` }}
        />
      )}
    </section>
  )
}

/** `Matematyka, s. 41`; split groups: `Język angielski (s. 47) / …` */
function describe(slot: Slot) {
  return slot.entries
    .map((entry) => {
      const place = entry.refs
        .filter((ref) => ref.kind !== "teacher")
        .map((ref) => (ref.kind === "room" ? `s. ${ref.label}` : ref.label))
        .join(", ")
      return place ? `${entry.subject} (${place})` : entry.subject
    })
    .join(" / ")
}
