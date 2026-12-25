import Header from "@/components/Header"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDateWeek, isValidDay } from "@/lib/utils"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import SubstitutionsNavigation from "./SubstitutionsNavigation"
import ZastepstwaData from "./ZastepstwaData"

type Props = {
  params: Promise<{ date: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params
  if (!isValidDay(date)) return {}

  return {
    title: `Elektronik - Zastępstwa ${date}`,
    description: `Zastępstwa na dzień ${formatDateWeek(date).toLowerCase()}.`,
  }
}

export default async function Page({ params }: Props) {
  const { date } = await params

  if (!isValidDay(date)) notFound()

  return (
    <main className="max-w-(--breakpoint-lg) mx-auto flex w-full flex-col items-center">
      <Header
        animate={false}
        title="Zastępstwa"
        subtitle={formatDateWeek(date)}
      />
      <div className="relative min-h-48 w-full rounded-lg border p-2 text-xs shadow shadow-slate-300/20 sm:text-sm md:p-4 md:text-base">
        <Suspense key={date} fallback={<SubstitutionSkeleton />}>
          <ZastepstwaData date={date} />
        </Suspense>
      </div>

      <div className="mt-8 flex w-full items-center justify-center gap-2">
        <SubstitutionsNavigation date={date} />
      </div>
    </main>
  )
}

function SubstitutionSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  )
}
