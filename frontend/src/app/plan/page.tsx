import { FILTERS_COOKIE, parseFilters } from "@/components/plan/filters"
import {
  applyFilter,
  getInitialDay,
  NO_FILTER,
  getSchoolWeek,
  planTitle,
  toPlan,
  toPlanItem,
  toPlanItems,
  toSchoolTime,
} from "@/components/plan/model"
import { parsePins, PINS_COOKIE } from "@/components/plan/pins"
import { PlanProvider } from "@/components/plan/PlanContext"
import { PlanPage, PlanStart } from "@/components/plan/PlanPage"
import PlanUnavailable from "@/components/plan/PlanUnavailable"
import { getLuckyNumber } from "@/lib/api"
import {
  getTimetable,
  getTimetableList,
  getTimetableValidDate,
} from "@/lib/timetable"
import { formatStrapiDate } from "@/lib/utils"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import Link from "next/link"

type Props = {
  searchParams: Promise<{ id?: string | string[] }>
}

/** The requested timetable or the first pinned one. */
async function resolvePlan(searchParams: Props["searchParams"]) {
  const [{ id: requestedId }, cookieStore, list] = await Promise.all([
    searchParams,
    cookies(),
    getTimetableList(),
  ])
  const pins = parsePins(cookieStore.get(PINS_COOKIE)?.value)
  const filters = parseFilters(cookieStore.get(FILTERS_COOKIE)?.value)
  const exists = (id: unknown) => list.some((item) => item.id === id)
  const id = requestedId ?? pins.find(exists)

  return {
    list,
    pins,
    filters,
    requestedId,
    current: list.find((i) => i.id === id),
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const current = await resolvePlan(props.searchParams)
    .then((plan) => plan.current)
    .catch(() => undefined)

  return {
    title: current
      ? `Plan lekcji ${planTitle(toPlanItem(current))} - Elektronik`
      : "Elektronik - Plan lekcji",
    description: "Plan lekcji CKZiU Elektronik",
  }
}

async function loadPage(searchParams: Props["searchParams"]) {
  const { list, pins, filters, requestedId, current } =
    await resolvePlan(searchParams)
  const items = toPlanItems(list)
  if (!current)
    return { items, pins, filters, notFound: requestedId !== undefined }

  const [timetable, validDate, luckyNumber] = await Promise.all([
    getTimetable(current.id),
    getTimetableValidDate(),
    getLuckyNumber(),
  ])
  const timestamp = Date.now()
  const now = toSchoolTime(timestamp)
  const plan = toPlan(timetable, items, getSchoolWeek(now))

  const filter = filters[current.id] ?? NO_FILTER

  return {
    items,
    pins,
    filters,
    plan,
    timestamp,
    initialDay: getInitialDay(applyFilter(plan, filter), now),
    validFrom: validDate.date,
    // It is drawn every day, an older one is not valid any more.
    luckyNumber:
      luckyNumber && formatStrapiDate(luckyNumber.updatedAt) === now.date
        ? luckyNumber.value
        : null,
  }
}

export default async function Page({ searchParams }: Props) {
  const data = await loadPage(searchParams).catch((error) => {
    console.error(error)
    return null
  })

  if (!data) return <PlanUnavailable />

  return (
    <PlanProvider initialPins={data.pins} initialFilters={data.filters}>
      {data.plan ? (
        <PlanPage
          plan={data.plan}
          items={data.items}
          initialDay={data.initialDay}
          timestamp={data.timestamp}
        >
          <footer className="flex flex-wrap gap-x-6 gap-y-1 border-t px-4 py-4 text-sm text-muted-foreground hc:border-white/40 lg:px-6">
            <p>
              Obowiązuje od{" "}
              <span className="font-medium text-foreground">
                {data.validFrom}
              </span>
            </p>
            {data.luckyNumber != null && (
              <p>
                Szczęśliwy numerek:{" "}
                <span className="font-medium text-foreground">
                  {data.luckyNumber}
                </span>
              </p>
            )}
            <Link href="/zastepstwa" className="underline md:hidden">
              Zastępstwa
            </Link>
            <Link
              href={`/plan2?id=${data.plan.item.id}`}
              prefetch={false}
              className="underline md:ml-auto"
            >
              Poprzednia wersja planu
            </Link>
          </footer>
        </PlanPage>
      ) : (
        <PlanStart items={data.items} notFound={Boolean(data.notFound)} />
      )}
    </PlanProvider>
  )
}
