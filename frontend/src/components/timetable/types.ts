/** Shapes returned by the timetable API (`TIMETABLE_API_URL`). */

export type TimetableType = "class" | "teacher" | "classroom"

export interface TimetableRef {
  /** `o…` class, `n…` teacher, `s…` classroom, `#` when unknown. */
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
