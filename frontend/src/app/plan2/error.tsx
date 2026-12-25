"use client"

import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"

export default function PlanError() {
  return (
    <div className="grid h-screen w-screen place-items-center">
      <div className="flex flex-col gap-4">
        <p>Nie udało się wyświetlić planu lekcji.</p>
        <Link
          href="https://zseis.zgora.pl/plan"
          className="text-primary-foreground underline"
        >
          Skorzystaj ze starego planu lekcji
        </Link>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>
          Powrót na stronę główną
        </Link>
      </div>
    </div>
  )
}
