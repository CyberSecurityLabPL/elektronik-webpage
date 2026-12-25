import { addSchoolDays, getToday, isWeekendDay } from "@/lib/utils"
import { redirect } from "next/navigation"

/** Redirects to today's substitutions (or Monday's during the weekend). */
export default function SubstitutionsIndexPage() {
  const today = getToday()
  const day = isWeekendDay(today) ? addSchoolDays(today, 1) : today

  redirect(`/zastepstwa/${day}`)
}
