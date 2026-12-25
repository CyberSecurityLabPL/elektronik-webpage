import { isTimetableId } from "@/lib/timetable"

/**
 * Pinned timetables. They are kept in a cookie (not in localStorage), so the
 * server can render the visitor's own timetable right away at `/plan`.
 */
export const PINS_COOKIE = "plan_pins"
export const MAX_PINS = 8

export const parsePins = (value: string | undefined) =>
  (value ?? "").split(".").filter(isTimetableId).slice(0, MAX_PINS)

export function savePins(pins: string[]) {
  const maxAge = pins.length ? 400 * 24 * 60 * 60 : 0
  document.cookie = `${PINS_COOKIE}=${pins.join(".")}; path=/plan; max-age=${maxAge}; samesite=lax`
}
