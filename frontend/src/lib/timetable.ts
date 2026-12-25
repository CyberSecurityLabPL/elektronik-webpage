/** Timetable API (`TIMETABLE_API_URL`): response shapes and requests. */

export type TimetableType = "class" | "teacher" | "classroom"

export interface TimetableRef {
  /** `o…` class, `n…` teacher, `s…` classroom, `#` or empty when unknown. */
  id: string
  shortname: string
}

export interface TimetableEntry {
  class: TimetableRef & { group: string | null }
  classroom: TimetableRef
  teacher: TimetableRef
  subject: { name: string }
}

export interface TimetableSlot {
  isEmpty: boolean
  isDouble: boolean
  classes: TimetableEntry[]
}

export interface TimetableData {
  id: string
  name: string
  type: TimetableType
  /** e.g. `"7:10- 7:55"`, index = lesson number. */
  hours: string[]
  /** Monday – Friday, each with one slot per hour. */
  lessons: Record<string, TimetableSlot[]>
}

export interface TimetableListItem {
  id: string
  name: string
}

/** Timetable exported straight from Vulcan, the fallback when the API is down. */
export const VULCAN_TIMETABLE_URL =
  process.env.VULCAN_TIMETABLE_URL ?? "https://zseis.zgora.pl/plan"

export const isTimetableId = (id: unknown): id is string =>
  typeof id === "string" && /^[sno]\d+$/.test(id)

/** The timetable changes a few times a year – cache it for 5 minutes. */
async function fetchTimetableApi<T>(path: string): Promise<T> {
  const baseUrl = process.env.TIMETABLE_API_URL
  if (!baseUrl) throw new Error("TIMETABLE_API_URL is not set")

  const res = await fetch(`${baseUrl}${path}`, {
    next: { revalidate: 300, tags: ["timetable"] },
  })
  if (!res.ok)
    throw new Error(`Timetable API responded ${res.status} for ${path}`)

  return res.json()
}

/** Every class, teacher and classroom that has a timetable. */
export const getTimetableList = () =>
  fetchTimetableApi<TimetableListItem[]>("/info")

/** First day of the current timetable, `dd.MM.yyyy`. */
export const getTimetableValidDate = () =>
  fetchTimetableApi<{ date: string }>("/validDate")

export const getTimetable = (id: string) =>
  fetchTimetableApi<TimetableData>(`/timetables/${id}`)
