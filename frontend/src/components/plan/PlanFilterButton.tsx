"use client"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { SlidersHorizontal } from "lucide-react"
import { useId, useMemo } from "react"
import {
  describeFilter,
  getFilterOptions,
  isFiltered,
  NO_FILTER,
  planTitle,
  type Plan,
  type PlanFilter,
} from "./model"
import { usePlanContext } from "./PlanContext"

const OPTION_CLASS =
  "flex h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-medium transition-colors hover:text-primary peer-checked:bg-background peer-checked:text-primary peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-primary hc:peer-checked:outline hc:peer-checked:outline-white"

/** Group and religion of the student, for class timetables only. */
export default function PlanFilterButton({ plan }: { plan: Plan }) {
  const { filters, setFilter } = usePlanContext()
  const { groups, hasReligion } = useMemo(() => getFilterOptions(plan), [plan])
  const id = useId()
  if (!groups.length && !hasReligion) return null

  const { item } = plan
  const filter = filters[item.id] ?? NO_FILTER
  const isActive = isFiltered(filter)
  const summary = describeFilter(filter)
  const update = (change: Partial<PlanFilter>) =>
    setFilter(item.id, { ...filter, ...change })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={isActive ? `Twoje lekcje: ${summary}` : "Twoje lekcje"}
          title="Grupa i religia"
          className={cn(
            "relative flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-muted-foreground transition-colors hover:bg-background-muted",
            isActive && "text-primary"
          )}
        >
          <SlidersHorizontal className="h-5 w-5 shrink-0" aria-hidden />
          {isActive && (
            <>
              <span className="hidden whitespace-nowrap text-sm font-medium lg:inline">
                {summary}
              </span>
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary lg:hidden" />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-background p-4 text-foreground hc:border-white/40"
      >
        <h2 className="font-semibold">Twoje lekcje</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ukryj zajęcia, na które nie chodzisz. Zapamiętamy to dla klasy{" "}
          {planTitle(item)}.
        </p>

        {groups.length > 0 && (
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-medium">Grupa</legend>
            <div
              className="grid gap-1 rounded-xl bg-background-muted p-1 hc:border hc:border-white/40"
              style={{
                gridTemplateColumns: `repeat(${groups.length + 1}, 1fr)`,
              }}
            >
              {[null, ...groups].map((group) => (
                <label key={group ?? "all"} className="min-w-0">
                  <input
                    type="radio"
                    name={`${id}-group`}
                    className="peer sr-only"
                    checked={filter.group === group}
                    onChange={() => update({ group })}
                  />
                  <span className={OPTION_CLASS}>
                    {group ? `Grupa ${group.split("/")[0]}` : "Wszystkie"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {hasReligion && (
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-3">
            <span className="text-sm font-medium">Chodzę na religię</span>
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={filter.religion}
              onChange={(event) => update({ religion: event.target.checked })}
            />
            <span
              aria-hidden
              className="relative h-7 w-12 shrink-0 rounded-full bg-gray-300 transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hc:bg-white/30 hc:after:bg-black hc:peer-checked:bg-primary"
            />
          </label>
        )}

        {isActive && (
          <button
            type="button"
            onClick={() => setFilter(item.id, NO_FILTER)}
            className="mt-4 text-sm text-muted-foreground underline underline-offset-2 hover:text-primary"
          >
            Pokaż wszystkie lekcje
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
