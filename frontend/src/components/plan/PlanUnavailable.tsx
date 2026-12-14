import { buttonVariants } from "@/components/ui/button"
import { VULCAN_TIMETABLE_URL } from "@/lib/timetable"
import Link from "next/link"

export default function PlanUnavailable() {
  return (
    <main className="mx-auto flex max-w-md grow flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Plan lekcji jest niedostępny</h1>
      <p className="text-muted-foreground">
        Nie udało się go pobrać. Odśwież stronę za chwilę albo skorzystaj z
        planu na starej stronie szkoły.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <a href={VULCAN_TIMETABLE_URL} className={buttonVariants()}>
          Stary plan
        </a>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>
          Strona główna
        </Link>
      </div>
    </main>
  )
}
