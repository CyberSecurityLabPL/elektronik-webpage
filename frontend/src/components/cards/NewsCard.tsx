import { cn, formatDayMonthYear, getImage } from "@/lib/utils"
import Image from "next/image"
import Link from "next/link"

interface NewsCardProps {
  src?: string
  date?: string | null
  description?: string | null
  title?: string | null
  link: string
  className?: string
  variant?: "default" | "featured"
}

export default function NewsCard({
  src,
  date,
  description,
  title,
  link,
  className,
  variant = "default",
}: NewsCardProps) {
  const isFeatured = variant === "featured"

  return (
    <div className="h-full w-full overflow-hidden rounded-3xl border transition-transform duration-300 hover:scale-[1.03] active:scale-95 motion-reduce:transform-none">
      <Link
        href={link}
        className={cn(
          "xs:rounded-3xl relative flex h-full w-full min-w-64 flex-col items-center gap-4 bg-background transition-colors hover:bg-background-muted md:items-start md:gap-2",
          {
            "h-full w-full max-w-full flex-col shadow-lg shadow-slate-400/25 transition-shadow duration-300 hover:shadow-xl hover:shadow-slate-400/50 md:col-span-2 md:flex-row md:gap-12 lg:col-span-3":
              isFeatured,
          },
          className
        )}
      >
        {/* IMAGE */}
        <div
          className={cn(
            "aspect-21/9 relative h-48 w-full overflow-hidden md:h-[200px] md:w-full",
            isFeatured ? "h-[250px] w-full md:w-3/5 lg:h-[400px]" : ""
          )}
        >
          <Image
            src={getImage(src, "/default/article.svg")}
            alt=""
            fill
            sizes={
              isFeatured
                ? "(min-width: 768px) 60vw, 100vw"
                : "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            }
            priority={isFeatured}
            className="object-contain"
          />
        </div>

        {/* CONTENT */}
        <div
          className={cn(
            "flex flex-col self-start overflow-hidden p-4",
            isFeatured ? "w-full py-4 md:w-2/5" : ""
          )}
        >
          {/* DATE */}
          <time
            dateTime={date ?? undefined}
            className="prose-sm self-start text-xs font-semibold text-zinc-400 md:text-sm"
          >
            {formatDayMonthYear(date, "short")}
          </time>

          {/* TITLE */}
          <h3
            className={cn(
              "pb-[.5em] pt-[.3em] text-lg font-semibold",
              isFeatured ? "text-2xl md:text-4xl" : ""
            )}
            title={title ?? undefined}
          >
            {title}
          </h3>

          {/* DESCRIPTION */}
          <div
            className={cn(
              "h-20 truncate text-pretty break-all",
              !isFeatured ? "hidden md:block" : "pr-8"
            )}
          >
            <p className="card-description block min-w-0 text-sm">
              {description}
            </p>
          </div>
        </div>
      </Link>
    </div>
  )
}
