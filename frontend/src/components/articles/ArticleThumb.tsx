import { cn, getImage } from "@/lib/utils"
import { Newspaper } from "lucide-react"
import Image from "next/image"

export default function ArticleThumb({
  src,
  alt,
  sizes,
  className,
  imgClassName,
  priority,
}: {
  src?: string | null
  alt: string
  sizes: string
  className?: string
  imgClassName?: string
  priority?: boolean
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden",
        // images with transparent backgrounds (logos) need a light base
        src ? "bg-white" : "bg-slate-100 hc:bg-background",
        className
      )}
    >
      {src ? (
        <Image
          src={getImage(src)}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          className={cn("object-cover", imgClassName)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-300">
          <Newspaper className="h-1/3 w-1/3" aria-hidden="true" />
        </div>
      )}
      {/* hairline edge – many article images have a white background */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-slate-900/5 hc:ring-0"
      />
    </div>
  )
}
