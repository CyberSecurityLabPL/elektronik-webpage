import Footer from "@/components/timetable-legacy/Footer"
import Headbar from "@/components/timetable-legacy/Headbar"
import Timetable from "@/components/timetable-legacy/Timetable"
import { formatClassName } from "@/components/timetable-legacy/format"
import { buttonVariants } from "@/components/ui/button"
import { timetableConfig } from "@/config"
import {
  getTimetable,
  getTimetableList,
  getTimetableValidDate,
  VULCAN_TIMETABLE_URL,
} from "@/lib/timetable"
import { validateTimetableSearchParams } from "@/lib/utils"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Elektronik - Plan lekcji (poprzednia wersja)",
}

/** The previous timetable UI, kept next to the new one at `/plan`. */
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
      getTimetableList(),
      getTimetableValidDate(),
    ])

    const id = info.some((item) => item.id === requestedId)
      ? requestedId
      : timetableConfig.initialId
    const timetable = await getTimetable(id)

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
              href={VULCAN_TIMETABLE_URL}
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
    <div className="flex grow flex-col">
      <Headbar name={formatClassName(timetable.name ?? "")} />
      <main className="flex grow flex-col items-center justify-center">
        <Timetable data={timetable} />
      </main>
      <div className="flex justify-between gap-4 p-1 text-xs md:text-base">
        <p>
          Plan obowiązuje od:{" "}
          <span className="font-medium text-primary">{validDate.date}</span>
        </p>
        <p className="text-right">
          Wolisz stary wygląd planu?{" "}
          <Link
            href={VULCAN_TIMETABLE_URL}
            className="text-primary-foreground underline"
          >
            Kliknij tutaj
          </Link>
        </p>
      </div>
      <Footer timetableItems={info} currentId={id} />
    </div>
  )
}
