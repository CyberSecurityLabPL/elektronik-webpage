import Footer from "@/components/timetable/Footer"
import Headbar from "@/components/timetable/Headbar"
import Timetable from "@/components/timetable/Timetable"
import { buttonVariants } from "@/components/ui/button"
import { timetableConfig } from "@/config"
import { validateTimetableSearchParams } from "@/lib/utils"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Elektronik - Plan lekcji",
}

const TIMETABLE_API_URL = process.env.TIMETABLE_API_URL
const OLD_TIMETABLE_URL =
  process.env.VULCAN_TIMETABLE_URL ?? "https://zseis.zgora.pl/plan"

/** The timetable changes a few times a year – cache it for 5 minutes. */
async function fetchTimetable<T>(path: string): Promise<T> {
  if (!TIMETABLE_API_URL) throw new Error("TIMETABLE_API_URL is not set")

  const res = await fetch(`${TIMETABLE_API_URL}${path}`, {
    next: { revalidate: 300, tags: ["timetable"] },
  })
  if (!res.ok)
    throw new Error(`Timetable API responded ${res.status} for ${path}`)

  return res.json()
}

/** "1Ta 1technik …" → "1Ta technik …" */
function formatTimetableName(name: string) {
  if (!/^\d[A-Z][a-z]$/.test(name.slice(0, 3))) return name

  return name
    .split(" ")
    .map((word, index) => (index === 1 ? word.slice(1) : word))
    .join(" ")
}

export default async function Page(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const searchParams = await props.searchParams
  const requestedId = validateTimetableSearchParams(searchParams)
    ? (searchParams.id as string)
    : timetableConfig.initialId

  let content
  try {
    const [info, validDate] = await Promise.all([
      fetchTimetable<{ id: string; name: string }[]>("/info"),
      fetchTimetable<{ date: string }>("/validDate"),
    ])

    const id = info.some((item) => item.id === requestedId)
      ? requestedId
      : timetableConfig.initialId
    const timetable = await fetchTimetable<any>(`/timetables/${id}`)

    content = { info, validDate, id, timetable }
  } catch (error) {
    console.error(error)
  }

  if (!content) {
    return (
      <div className="grid h-screen w-screen place-items-center">
        <div className="flex flex-col gap-4">
          <span>
            Nie udało się pobrać planu zajęć. Spróbuj skorzystać ze{" "}
            <Link
              href={OLD_TIMETABLE_URL}
              className="text-primary-foreground underline"
            >
              starego planu
            </Link>
            .
          </span>
          <Link href="/" className={buttonVariants({ variant: "secondary" })}>
            Powrót na stronę główną
          </Link>
        </div>
      </div>
    )
  }

  const { info, validDate, id, timetable } = content

  return (
    <div className="flex h-full flex-col">
      <Headbar name={formatTimetableName(timetable.name ?? "")} />
      <div className="relative grid grow place-items-center">
        <Timetable data={timetable} />
        <div className="absolute bottom-0 left-0 w-1/3 p-1 text-xs sm:w-auto md:text-base">
          Plan obowiązuje od:{" "}
          <span className="font-medium text-primary">{validDate.date}</span>
        </div>
        <div className="absolute bottom-0 right-0 w-1/3 p-1 text-right text-xs sm:w-auto sm:text-center md:text-base">
          Wolisz stary wygląd planu?{" "}
          <Link
            href={OLD_TIMETABLE_URL}
            className="text-primary-foreground underline"
          >
            Kliknij tutaj
          </Link>
        </div>
      </div>
      <Footer timetableItems={info} currentId={id} />
    </div>
  )
}
