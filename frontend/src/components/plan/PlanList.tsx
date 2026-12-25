"use client"

import { Command, CommandGroup, CommandItem } from "@/components/ui/command"
import { PaletteInput } from "@/components/ui/palette"
import { cn } from "@/lib/utils"
import { CommandList } from "cmdk"
import { Star } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"
import { filterPlanItems, type PlanItem, type PlanKind } from "./model"
import { usePlanContext } from "./PlanContext"

const KINDS: { kind: PlanKind; label: string }[] = [
  { kind: "class", label: "Klasy" },
  { kind: "teacher", label: "Nauczyciele" },
  { kind: "room", label: "Sale" },
]

/**
 * Searchable list of all timetables, split into tabs. A query searches in
 * every tab at once, so "44" or "kowalski" works from anywhere.
 */
export default function PlanList({
  items,
  currentId,
  onSelect,
  inputAction,
  className,
}: {
  items: PlanItem[]
  currentId?: string
  onSelect: (id: string) => void
  /** Extra button next to the input. */
  inputAction?: ReactNode
  className?: string
}) {
  const { pins } = usePlanContext()
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<PlanKind>(
    () => items.find((item) => item.id === currentId)?.kind ?? "class"
  )

  const found = useMemo(() => filterPlanItems(items, query), [items, query])
  const isSearching = query.trim() !== ""
  const sections = isSearching
    ? KINDS.map(({ kind, label }) => ({
        heading: label,
        items: found.filter((item) => item.kind === kind),
      }))
    : toSections(items, kind)
  const pinned = isSearching
    ? []
    : pins.flatMap((id) => items.find((item) => item.id === id) ?? [])

  const renderSection = (heading: string, sectionItems: PlanItem[]) =>
    sectionItems.length > 0 && (
      <CommandGroup
        key={heading}
        heading={heading}
        className="**:[[cmdk-group-items]]:grid **:[[cmdk-group-items]]:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] **:[[cmdk-group-items]]:gap-2 **:[[cmdk-group-heading]]:text-sm p-0 pb-3"
      >
        {sectionItems.map((item) => (
          <CommandItem
            key={item.id}
            // Pinned timetables are listed twice.
            value={`${heading}:${item.id}`}
            onSelect={() => onSelect(item.id)}
            className={cn(
              "min-h-13 cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-2 hc:border-white/40",
              // The keyboard cursor, meaningless on touch screens.
              "pointer-fine:aria-selected:border-primary pointer-fine:aria-selected:bg-primary/5 hc:pointer-fine:aria-selected:bg-accent aria-selected:bg-transparent",
              item.id === currentId &&
                "border-primary bg-primary/10 font-medium hc:bg-accent"
            )}
          >
            <span className="flex w-full items-center gap-1.5 font-semibold">
              <span className="truncate">{item.label}</span>
              {pins.includes(item.id) && (
                <Star
                  className="h-3.5 w-3.5 shrink-0 fill-current text-primary"
                  aria-label="przypięty"
                />
              )}
            </span>
            {item.detail && (
              <span className="w-full truncate text-xs text-muted-foreground">
                {item.detail}
              </span>
            )}
          </CommandItem>
        ))}
      </CommandGroup>
    )

  const current = items.find((item) => item.id === currentId)
  const currentSection =
    current &&
    toSections(items, current.kind).find((section) =>
      section.items.includes(current)
    )

  return (
    <Command
      shouldFilter={false}
      defaultValue={
        currentSection && `${currentSection.heading}:${currentId}`.trim()
      }
      label="Plany lekcji"
      className={cn("min-h-0 rounded-none bg-transparent", className)}
    >
      <PaletteInput
        value={query}
        onValueChange={setQuery}
        placeholder="Klasa, nauczyciel lub sala…"
      >
        {inputAction}
      </PaletteInput>
      {!isSearching && (
        <div
          role="group"
          aria-label="Rodzaj planu"
          className="m-4 mb-0 grid shrink-0 grid-cols-3 gap-1 rounded-xl bg-background-muted p-1"
        >
          {KINDS.map((option) => (
            <button
              key={option.kind}
              type="button"
              aria-pressed={kind === option.kind}
              onClick={() => setKind(option.kind)}
              className={cn(
                "h-10 rounded-lg text-sm font-medium text-muted-foreground transition-colors",
                kind === option.kind &&
                  "shadow-xs bg-background text-foreground hc:bg-primary hc:text-black"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <CommandList className="min-h-0 grow overflow-y-auto overscroll-contain p-4">
        {isSearching && found.length === 0 && (
          <p className="py-10 text-center text-muted-foreground">
            Nie ma planu pasującego do „{query.trim()}”.
          </p>
        )}
        {renderSection("Przypięte", pinned)}
        {sections.map((section) =>
          renderSection(section.heading, section.items)
        )}
      </CommandList>
    </Command>
  )
}

function toSections(items: PlanItem[], kind: PlanKind) {
  const ofKind = items.filter((item) => item.kind === kind)
  if (kind === "teacher") return [{ heading: "Nauczyciele", items: ofKind }]

  // Classes by year, rooms by floor or building (the first character).
  const sections = new Map<string, PlanItem[]>()
  for (const item of ofKind) {
    const heading =
      kind === "class"
        ? `Klasy ${item.label.charAt(0)}`
        : roomSection(item.label)
    sections.set(heading, [...(sections.get(heading) ?? []), item])
  }
  return [...sections].map(([heading, items]) => ({ heading, items }))
}

function roomSection(label: string) {
  const first = label.charAt(0)
  if (first === "B") return "Boiska"
  if (/\D/.test(first)) return `Sale ${first}`
  if (first === "0") return "Sale 0…"
  return label.length < 2 ? "Sale 1–9" : `Sale ${first}0–${first}9`
}
