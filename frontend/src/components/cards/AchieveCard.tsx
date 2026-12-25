import { Card, CardContent, CardFooter, CardTitle } from "@/components/ui/card"
import Image from "next/image"

const MAX_LENGTH = 150

function truncate(text?: string | null) {
  if (!text || text.length <= MAX_LENGTH) return text
  const cut = text.lastIndexOf(" ", MAX_LENGTH)
  return `${text.slice(0, cut > 0 ? cut : MAX_LENGTH)}…`
}

export default function AchieveCard({
  name,
  src,
  date,
  description,
}: {
  name?: string | null
  src: string
  date?: string | null
  description?: string | null
}) {
  return (
    <Card className="shadow-xs m-4 flex min-h-56 w-full max-w-3xl cursor-pointer flex-col gap-4 rounded-3xl sm:flex-row">
      <div className="relative h-56 shrink sm:w-56 sm:shrink-0">
        <Image
          alt=""
          sizes="(min-width: 640px) 224px, 100vw"
          src={src}
          fill
          className="min-w-56 rounded-t-3xl object-cover sm:rounded-none sm:rounded-l-3xl"
        />
      </div>
      <div className="flex w-full flex-col justify-between px-4 py-6 pt-0 sm:pl-0 sm:pt-6">
        <div>
          <CardTitle>{name}</CardTitle>
          <CardContent className="inline-block p-0 pt-4 font-medium">
            {truncate(description)}
          </CardContent>
        </div>
        <CardFooter className="p-0 pt-2">{date}</CardFooter>
      </div>
    </Card>
  )
}
