"use client"

import { cn } from "@/lib/utils"
import { ChevronsUpDown } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Button } from "../ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ChangeThemeButton } from "../ui/themeButton"
import { formatClassName } from "./format"
import type { TimetableListItem } from "@/lib/timetable"

const PLACEHOLDER = "Wyszukaj..."

const GROUPS = [
  { heading: "Oddziały", prefix: "o" },
  { heading: "Nauczyciele", prefix: "n" },
  { heading: "Sale", prefix: "s" },
]

interface Group {
  heading: string
  items: TimetableListItem[]
}

export default function Footer({
  timetableItems,
  currentId,
}: {
  timetableItems: TimetableListItem[]
  currentId: string
}) {
  const router = useRouter()

  const groups = useMemo<Group[]>(
    () =>
      GROUPS.map(({ heading, prefix }) => ({
        heading,
        items: timetableItems
          .filter((item) => item.id.startsWith(prefix))
          .map((item) =>
            prefix === "o"
              ? { ...item, name: formatClassName(item.name) }
              : item
          ),
      })),
    [timetableItems]
  )

  return (
    <div className="relative flex w-full flex-col items-center justify-center gap-4 bg-primary py-4 sm:flex-row md:h-20">
      <TimetablePicker
        groups={groups}
        value={currentId}
        onSelect={(id) => router.push(`/plan2?id=${encodeURIComponent(id)}`)}
      />
      <div className="flex items-center justify-center gap-2">
        <Button
          variant="secondary"
          asChild
          className="right-2 bg-white md:absolute"
        >
          <Link href="/">Wróć do strony głównej</Link>
        </Button>
        <ChangeThemeButton />
      </div>
    </div>
  )
}

function TimetablePicker({
  groups,
  value,
  onSelect,
}: {
  groups: Group[]
  value: string
  onSelect: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const selected = groups
    .flatMap((group) => group.items)
    .find((item) => item.id === value)

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return groups

    return groups.map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.name.toLowerCase().includes(search)
      ),
    }))
  }, [groups, query])

  const select = (id: string) => {
    setOpen(false)
    if (id !== value) onSelect(id)
  }

  const renderGroup = (group: Group) =>
    group.items.length > 0 && (
      <CommandGroup
        key={group.heading}
        heading={group.heading}
        className="scroll-m-4"
      >
        {group.items.map((item) => (
          <CommandItem
            key={item.id}
            value={item.id}
            onSelect={() => select(item.id)}
            className={cn(
              "cursor-pointer rounded-lg px-2 transition-colors hover:hc:bg-accent",
              value === item.id &&
                "bg-primary text-white hc:bg-accent hc:text-accent-foreground"
            )}
          >
            {item.name}
          </CommandItem>
        ))}
      </CommandGroup>
    )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Wybierz plan lekcji"
          className="w-72 justify-start gap-4 rounded-xl text-zinc-800 hover:border hover:border-white hover:bg-primary hover:text-white hc:text-foreground md:w-[350px]"
        >
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          <span className="truncate">{selected?.name ?? PLACEHOLDER}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(1000px,calc(100vw-2rem))] overflow-hidden rounded-xl bg-background p-0 hc:bg-background">
        <Command className="bg-background" shouldFilter={false}>
          <CommandInput
            placeholder={PLACEHOLDER}
            className="hc:text-foreground"
            value={query}
            onValueChange={setQuery}
          />
          {/* One list with all groups on phones, three columns on desktop. */}
          <CommandList className="max-h-[60vh] p-4 md:grid md:max-h-[300px] md:grid-cols-3 md:gap-2 md:[&>[cmdk-list-sizer]]:contents">
            <CommandEmpty className="py-6 text-center text-sm md:col-span-3">
              Nic nie znaleziono.
            </CommandEmpty>
            {filtered.map((group) => (
              <div
                key={group.heading}
                className="md:max-h-[268px] md:overflow-y-auto"
              >
                {renderGroup(group)}
              </div>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
