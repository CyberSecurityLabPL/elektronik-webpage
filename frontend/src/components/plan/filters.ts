import { isTimetableId } from "@/lib/timetable"
import { isFiltered, type PlanFilter } from "./model"

/**
 * Group and religion chosen for each class. Kept in a cookie like the pins,
 * so the server renders the filtered timetable right away.
 *
 * `o1-1_2-1.o5-0-0`: timetable, group (`0` – all), religion.
 */
export const FILTERS_COOKIE = "plan_filters"

export type PlanFilters = Record<string, PlanFilter>

const ENTRY = /^([son]\d{1,3})-(0|\d_\d)-([01])$/

export function parseFilters(value: string | undefined): PlanFilters {
  const filters: PlanFilters = {}

  for (const part of (value ?? "").split(".")) {
    const [, id, group, religion] = part.match(ENTRY) ?? []
    if (!id || !isTimetableId(id)) continue
    filters[id] = {
      group: group === "0" ? null : group.replace("_", "/"),
      religion: religion === "1",
    }
  }
  return filters
}

export function saveFilters(filters: PlanFilters) {
  const value = Object.entries(filters)
    .filter(([, filter]) => isFiltered(filter))
    .map(
      ([id, { group, religion }]) =>
        `${id}-${group ? group.replace("/", "_") : "0"}-${religion ? 1 : 0}`
    )
    .join(".")
  const maxAge = value ? 400 * 24 * 60 * 60 : 0
  document.cookie = `${FILTERS_COOKIE}=${value}; path=/plan; max-age=${maxAge}; samesite=lax`
}
