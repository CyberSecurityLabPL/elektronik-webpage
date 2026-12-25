import { foldText, toTokens } from "@/lib/text-search"
import type {
  TimetableData,
  TimetableEntry,
  TimetableListItem,
  TimetableRef,
} from "@/lib/timetable"
import { addSchoolDays, isWeekendDay, TIME_ZONE } from "@/lib/utils"

/* ---------------------------------- Lists --------------------------------- */

export type PlanKind = "class" | "teacher" | "room"

/** A timetable that can be opened: a class, a teacher or a classroom. */
export interface PlanItem {
  id: string
  kind: PlanKind
  /** `4Ta`, `W. Kuśmierek`, `44` */
  label: string
  /** `Technik informatyk`, `WN`, `Geografia` */
  detail: string
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

const tidy = (text: string) => text.replaceAll("_", " ").trim()

/** The API only has one raw name, e.g. `4Ta 4Technik informatyk`. */
export function toPlanItem({ id, name }: TimetableListItem): PlanItem {
  if (id.startsWith("n")) {
    const [, fullName, code] = name.match(/^(.*?)\s*\(([^)]*)\)$/) ?? [
      "",
      name,
      "",
    ]
    const label = fullName.replace(/^(\p{L})\./u, "$1. ").replace(" - ", "-")
    return { id, kind: "teacher", label: tidy(label), detail: code }
  }

  const [label, ...rest] = name.trim().split(/\s+/)
  const detail = capitalize(tidy(rest.join(" ").replace(/^\d\s?/, "")))
  return { id, kind: id.startsWith("s") ? "room" : "class", label, detail }
}

export const planTitle = (item: PlanItem) =>
  item.kind === "room" ? `Sala ${item.label}` : item.label

const surname = (item: PlanItem) => item.label.replace(/^\p{L}\. /u, "")

export function toPlanItems(list: TimetableListItem[]): PlanItem[] {
  const items = list.map(toPlanItem)
  const teachers = items
    .filter((item) => item.kind === "teacher")
    .sort((a, b) => surname(a).localeCompare(surname(b), "pl"))

  return [
    ...items.filter((item) => item.kind === "class"),
    ...teachers,
    ...items.filter((item) => item.kind === "room"),
  ]
}

export function filterPlanItems(items: PlanItem[], query: string) {
  const tokens = toTokens(query)
  if (!tokens.length) return items

  return items.filter((item) => {
    const text = foldText(`${planTitle(item)} ${item.detail}`)
    return tokens.every((token) => text.includes(token))
  })
}

/* --------------------------------- Lessons -------------------------------- */

export interface LessonRef {
  kind: PlanKind
  /** `null` when there is no timetable to link to. */
  id: string | null
  label: string
  title?: string
}

export interface LessonEntry {
  subject: string
  /** Original name from the timetable. */
  rawSubject: string
  /** Group the lesson is for, e.g. `1/2`. */
  group: string | null
  isReligion: boolean
  refs: LessonRef[]
  /** Hue that tells subjects (or classes) of one timetable apart. */
  hue: number
}

export interface Slot {
  /** Lesson number, starts at 0. */
  number: number
  start: number
  end: number
  entries: LessonEntry[]
}

export interface PlanDay {
  /** `yyyy-MM-dd` */
  date: string
  name: string
  shortName: string
  slots: Slot[]
}

export interface Plan {
  item: PlanItem
  days: PlanDay[]
  isEmpty: boolean
}

const DAYS = [
  ["Poniedziałek", "Pon"],
  ["Wtorek", "Wt"],
  ["Środa", "Śr"],
  ["Czwartek", "Czw"],
  ["Piątek", "Pt"],
] as const

/** Abbreviations with an unambiguous meaning, the rest is shown as it is. */
const SUBJECTS: Record<string, string> = {
  "j.polski": "Język polski",
  "j.angielski": "Język angielski",
  "j.niemiecki": "Język niemiecki",
  wf: "WF",
  "godz.wych": "Godzina wychowawcza",
  r_matematyka: "Matematyka rozszerzona",
  r_fizyka: "Fizyka rozszerzona",
  "bizn.i zarz.": "Biznes i zarządzanie",
  "e_obywatel.": "Edukacja obywatelska",
  e_zdrowotna: "Edukacja zdrowotna",
  e_dla_bezp: "Edukacja dla bezpieczeństwa",
}

/** Ordered so that neighbours are easy to tell apart. */
const HUES = [228, 160, 32, 340, 268, 190, 84, 8, 300, 50, 210, 130]

/** `religia#4Re` → `religia` + `4Re`, `wf-1/2` → `wf` + `1/2` */
function splitSubject(name: string) {
  const [, subject, group] = name.match(/^(.*?)(?:#(\w+)|-(\d\/\d))?$/) ?? []
  return {
    subject: (subject ?? name).trim(),
    group: group ?? name.match(/-(\d\/\d)$/)?.[1] ?? null,
  }
}

const isKnownName = (name: string) => /[\p{L}\d]/u.test(name)

function toRef(
  ref: TimetableRef,
  kind: PlanKind,
  byId: Map<string, PlanItem>
): LessonRef | null {
  const item = byId.get(ref.id)
  if (!item && !isKnownName(ref.shortname)) return null

  // A lesson shared by classes is named after all of them ("1Ba1Bb").
  const label = kind === "class" || !item ? ref.shortname : item.label
  return {
    kind,
    id: item ? item.id : null,
    label,
    title: item ? [planTitle(item), item.detail].join(" – ") : undefined,
  }
}

export function toPlan(
  data: TimetableData,
  items: PlanItem[],
  weekDates: string[]
): Plan {
  const byId = new Map(items.map((item) => [item.id, item]))
  const item = byId.get(data.id) ?? toPlanItem(data)
  const hues = new Map<string, number>()

  const hueOf = (key: string) => {
    if (!hues.has(key)) hues.set(key, HUES[hues.size % HUES.length])
    return hues.get(key)!
  }

  const toEntry = (entry: TimetableEntry): LessonEntry | null => {
    const raw = entry.subject.name
    const { subject, group } = splitSubject(raw)
    // Everything that isn't the subject of this timetable itself. The most
    // important thing goes first: the room, unless it is a room's timetable.
    const refs = [
      item.kind !== "class" && toRef(entry.class, "class", byId),
      item.kind !== "room" && toRef(entry.classroom, "room", byId),
      item.kind !== "teacher" && toRef(entry.teacher, "teacher", byId),
    ].filter((ref): ref is LessonRef => Boolean(ref))

    if (!subject && !refs.length) return null

    return {
      subject: SUBJECTS[subject] ?? (capitalize(tidy(subject)) || "Zajęcia"),
      rawSubject: raw,
      group: entry.class.group ?? group,
      isReligion: /^religia\b/i.test(subject),
      refs,
      hue: hueOf(item.kind === "class" ? subject : entry.class.shortname),
    }
  }

  const hours = data.hours.map(parseHours)
  const days = Object.values(data.lessons)
    .slice(0, DAYS.length)
    .map((slots, index): PlanDay => {
      const [name, shortName] = DAYS[index]
      return {
        date: weekDates[index],
        name,
        shortName,
        slots: hours.map((hour, number) => {
          const slot = slots[number]
          return {
            number,
            ...hour,
            entries:
              !slot || slot.isEmpty
                ? []
                : slot.classes.flatMap((entry) => toEntry(entry) ?? []),
          }
        }),
      }
    })

  return {
    item,
    days,
    isEmpty: days.every((day) => !lessonsOf(day).length),
  }
}

export const lessonsOf = (day: PlanDay) =>
  day.slots.filter((slot) => slot.entries.length > 0)

/* -------------------------- Groups and religion --------------------------- */

/** Lessons of a class that a student doesn't attend are hidden. */
export interface PlanFilter {
  /** `1/2`; `null` – lessons of every group. */
  group: string | null
  religion: boolean
}

export const NO_FILTER: PlanFilter = { group: null, religion: true }

export const isFiltered = (filter: PlanFilter) =>
  filter.group !== null || !filter.religion

/** Only class timetables split into groups or with religion have a choice. */
export function getFilterOptions(plan: Plan) {
  if (plan.item.kind !== "class") return { groups: [], hasReligion: false }

  const entries = plan.days.flatMap((day) =>
    day.slots.flatMap((slot) => slot.entries)
  )
  // Religion is for students of several classes, its "group" means nothing.
  const groups = entries.flatMap((entry) =>
    entry.group && !entry.isReligion ? entry.group : []
  )
  return {
    groups: [...new Set(groups)].sort(),
    hasReligion: entries.some((entry) => entry.isReligion),
  }
}

export function applyFilter(plan: Plan, filter: PlanFilter): Plan {
  if (!isFiltered(filter)) return plan

  const { groups } = getFilterOptions(plan)
  // A group that is gone from the timetable hides nothing.
  const group = groups.includes(filter.group ?? "") ? filter.group : null
  const isShown = (entry: LessonEntry) =>
    entry.isReligion
      ? filter.religion
      : !group || !entry.group || entry.group === group

  const days = plan.days.map((day) => ({
    ...day,
    slots: day.slots.map((slot) => ({
      ...slot,
      entries: slot.entries.filter(isShown),
    })),
  }))
  return { ...plan, days, isEmpty: days.every((day) => !lessonsOf(day).length) }
}

/** `gr. 1 · bez religii` */
export const describeFilter = (filter: PlanFilter) =>
  [
    filter.group && `gr. ${filter.group.split("/")[0]}`,
    !filter.religion && "bez religii",
  ]
    .filter(Boolean)
    .join(" · ")

/* ---------------------------------- Time ---------------------------------- */

/** `"7:10- 7:55"` → minutes since midnight */
function parseHours(hours: string) {
  const [start, end] = hours.split("-").map((time) => {
    const [h, m] = time.trim().split(":").map(Number)
    return h * 60 + m
  })
  return { start, end }
}

export const formatTime = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} godz.`, (m || !h) && `${m} min`].filter(Boolean).join(" ")
}

export interface SchoolTime {
  /** `yyyy-MM-dd` */
  date: string
  /** Minutes since midnight. */
  minutes: number
}

const clock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TIME_ZONE,
  dateStyle: "short",
  timeStyle: "short",
})

/** Date and time in Poland, wherever the code or the visitor is. */
export function toSchoolTime(timestamp: number): SchoolTime {
  const [date, time] = clock.format(timestamp).split(" ") // 2026-12-14 08:05
  const [h, m] = time.split(":").map(Number)
  return { date, minutes: h * 60 + m }
}

/** The last lesson of the school ends at 16:35. */
const SCHOOL_DAY_END = 16 * 60 + 35

/**
 * Monday – Friday of the current week. From Friday evening it is the next
 * week, nobody looks for lessons that are already over.
 */
export function getSchoolWeek({ date, minutes }: SchoolTime) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  const isOver =
    isWeekendDay(date) || (weekday === 5 && minutes >= SCHOOL_DAY_END)
  const monday = isOver
    ? addSchoolDays(date, 1)
    : addSchoolDays(date, 1 - weekday, false)

  return DAYS.map((_, index) => addSchoolDays(monday, index))
}

/** Today, or the next day when today's lessons are over. */
export function getInitialDay(plan: Plan, now: SchoolTime) {
  const today = plan.days.findIndex((day) => day.date === now.date)
  if (today === -1) return 0

  const lastLesson = lessonsOf(plan.days[today]).at(-1)
  const isOver = !lastLesson || lastLesson.end <= now.minutes
  return isOver && today < plan.days.length - 1 ? today + 1 : today
}

/** `14.12` */
export const formatDayMonth = (date: string) =>
  `${Number(date.slice(8, 10))}.${date.slice(5, 7)}`
