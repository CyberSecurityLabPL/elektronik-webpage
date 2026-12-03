"use client"
import { cn } from "@/lib/utils"
import { ChevronsUpDown } from "lucide-react"
import Link from "next/link"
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
import { useRouter } from "next/navigation"

type TimetableItem = {
  id: string
  name: string
}

/** Class names come as e.g. "1Ta 1technik …" – drop the digit from the 2nd word. */
const formatClassName = (name: string) => {
  const parts = name.split(" ")
  if (parts[1]) parts[1] = parts[1].slice(1)
  return parts.join(" ")
}

const Footer = ({
  timetableItems,
  currentId,
}: {
  timetableItems: TimetableItem[]
  currentId: string
}) => {
  const [open, setOpen] = useState(false)
  const router = useRouter()

  const timetableData = useMemo(
    () => [
      {
        heading: "Oddziały",
        items: timetableItems
          .filter((item) => item.id.startsWith("o"))
          .map((item) => ({ ...item, name: formatClassName(item.name) })),
      },
      {
        heading: "Nauczyciele",
        items: timetableItems.filter((item) => item.id.startsWith("n")),
      },
      {
        heading: "Sale",
        items: timetableItems.filter((item) => item.id.startsWith("s")),
      },
    ],
    [timetableItems]
  )

  return (
    <div className="relative flex w-full flex-col items-center justify-center gap-4 bg-primary py-4 sm:flex-row md:h-20">
      <Select
        open={open}
        setOpen={setOpen}
        setValue={(id) => router.push(`/plan?id=${encodeURIComponent(id)}`)}
        value={currentId}
        data={timetableData}
        name={"Wyszukaj..."}
        allItems={timetableItems}
      />
      <div className="flex items-center justify-center gap-2">
        <Button
          variant={"secondary"}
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

function Select({
  open,
  setOpen,
  value,
  setValue,
  data,
  name,
  allItems,
}: {
  open: boolean
  setOpen: (value: boolean) => void
  value?: string
  setValue: (value: string) => void
  data: { heading: string; items: { id: string; name: string }[] }[]
  name: string
  allItems: TimetableItem[]
}) {
  const [searchQuery, setSearchQuery] = useState("")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-72 justify-start gap-4 rounded-xl text-zinc-800 hover:border hover:border-white hover:bg-primary hover:text-white hc:text-foreground md:w-[350px]"
        >
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          <span className="truncate">
            {value
              ? allItems.find((item) => item.id === value)?.name || name
              : name}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(1000px,calc(100vw-2rem))] overflow-hidden rounded-xl bg-background p-0 hc:bg-background">
        <Command className="bg-background" shouldFilter={false}>
          <CommandInput
            placeholder={name}
            className="hc:text-foreground"
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <div className="grid w-full grid-cols-1 p-4 md:grid-cols-3">
            {data.map((group) => (
              <CommandList
                key={group.heading}
                className="hidden overflow-y-auto md:block"
              >
                <CommandEmpty>Nic nie znaleziono.</CommandEmpty>
                <CommandGroup heading={group.heading} className="scroll-m-4">
                  {group.items
                    .filter(
                      (info) =>
                        !searchQuery ||
                        info.name
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase())
                    )
                    .map((info) => (
                      <CommandItem
                        key={info.id}
                        value={info.name}
                        onSelect={() => {
                          setValue(info.id)
                          setOpen(false)
                        }}
                        className={cn(
                          "cursor-pointer rounded-lg px-2 transition-colors hover:hc:bg-accent",
                          {
                            "bg-primary text-white hc:bg-accent hc:text-accent-foreground":
                              value === info.id,
                          }
                        )}
                      >
                        {info.name}
                      </CommandItem>
                    ))}
                </CommandGroup>
              </CommandList>
            ))}
            <CommandList className="block overflow-y-auto md:hidden">
              <CommandEmpty>Nic nie znaleziono.</CommandEmpty>
              {data.map((group) => (
                <CommandGroup
                  heading={group.heading}
                  className="scroll-m-4"
                  key={group.heading}
                >
                  {group.items
                    .filter(
                      (info) =>
                        !searchQuery ||
                        info.name
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase())
                    )
                    .map((info) => (
                      <CommandItem
                        key={info.id}
                        value={info.name}
                        onSelect={() => {
                          setValue(info.id)
                          setOpen(false)
                        }}
                        className={cn(
                          "cursor-pointer rounded-lg px-2 transition-colors hover:hc:bg-accent",
                          {
                            "bg-primary text-white hc:bg-accent hc:text-accent-foreground":
                              value === info.id,
                          }
                        )}
                      >
                        {info.name}
                      </CommandItem>
                    ))}
                </CommandGroup>
              ))}
            </CommandList>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export default Footer
