import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatDateYear } from "@/lib/utils"
import { MapPin } from "lucide-react"
import Image from "next/image"
import { Badge } from "../ui/badge"

const pln = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
  maximumFractionDigits: 0,
})

type Pay = number | string | null | undefined

/** `biginteger` fields come from Strapi as strings. */
function formatSalary(minPay: Pay, maxPay: Pay) {
  const min = Number(minPay) || 0
  const max = Number(maxPay) || 0
  if (min && max) return `${pln.format(min)} – ${pln.format(max)}`
  if (min) return `od ${pln.format(min)}`
  if (max) return `do ${pln.format(max)}`
  return null
}

export default function JobCard({
  name,
  src,
  date,
  minPay,
  maxPay,
  location,
  badges,
}: {
  name?: string | null
  src: string
  date?: string | null
  minPay?: number | string | null
  maxPay?: number | string | null
  location?: string | null
  badges?: Array<{
    name?: string | null
  }> | null
}) {
  const salary = formatSalary(minPay, maxPay)

  return (
    <Card className="lg:w-4xl flex w-5/6 cursor-pointer flex-col justify-between gap-4 rounded-xl p-4 md:flex-row md:p-0">
      <div className="flex gap-4">
        <CardContent className="relative hidden w-48 shrink-0 rounded-l-lg md:block lg:w-80">
          <Image
            className="w-80 rounded-l-lg object-cover"
            alt=""
            src={src}
            fill
            sizes="(min-width: 1024px) 320px, 192px"
          />
        </CardContent>
        <CardHeader className="flex w-full flex-col gap-8 px-0 pb-4 pt-0 md:py-4">
          <div>
            <CardTitle className="wrap-break-word text-slate-800 hc:text-foreground">
              {name}
            </CardTitle>
            {salary && (
              <CardDescription className="text-base font-bold text-primary">
                {salary}
              </CardDescription>
            )}
          </div>

          <div className="flex gap-2 text-slate-400">
            <MapPin />
            <span>{location}</span>
          </div>
        </CardHeader>
      </div>
      <CardFooter className="flex flex-col items-end justify-between gap-1 p-0 md:p-4">
        <div className="flex gap-2">
          {badges?.slice(0, 2).map((badge, index) => (
            <Badge
              key={badge.name}
              variant={index === 0 ? "default" : "outline"}
              className={
                index === 0
                  ? "bg-primary/25 text-primary hover:bg-primary/20"
                  : "border-primary text-primary"
              }
            >
              {badge.name}
            </Badge>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-400">
          {formatDateYear(date)}
        </span>
      </CardFooter>
    </Card>
  )
}
