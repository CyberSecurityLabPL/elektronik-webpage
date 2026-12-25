"use client"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { addSchoolDays } from "@/lib/utils"
import { CalendarIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface Props {
  /** The selected day as `yyyy-MM-dd`. */
  date: string
}

export default function SubstitutionsNavigation({ date }: Props) {
  return (
    <>
      <Button variant="outline" asChild>
        <Link href={`/zastepstwa/${addSchoolDays(date, -1)}`}>Poprzedni</Link>
      </Button>
      <DatePicker date={date} />
      <Button variant="outline" asChild>
        <Link href={`/zastepstwa/${addSchoolDays(date, 1)}`}>Następny</Link>
      </Button>
    </>
  )
}

/** `yyyy-MM-dd` → local Date at midnight (what the calendar works with). */
const toLocalDate = (day: string) => {
  const [year, month, dayOfMonth] = day.split("-").map(Number)
  return new Date(year, month - 1, dayOfMonth)
}

/** Local Date → `yyyy-MM-dd`, without converting to UTC. */
const toDay = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")

function DatePicker({ date }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          aria-label="Wybierz datę"
          className="cursor-pointer md:w-60 md:pl-3 md:text-left md:font-normal"
        >
          <span className="hidden md:inline">Wybierz datę</span>
          <CalendarIcon className="h-5 w-5 opacity-70 md:ml-auto" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          disabled={(day) => day.getDay() === 0 || day.getDay() === 6}
          mode="single"
          selected={toLocalDate(date)}
          defaultMonth={toLocalDate(date)}
          onSelect={(selected) => {
            if (!selected) return
            setOpen(false)
            router.push(`/zastepstwa/${toDay(selected)}`)
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  )
}
