import type { StrapiArticle } from "@/lib/strapi-types"
import { ARTICLE_AUTHOR, cn, getImage, markdownToPlainText } from "@/lib/utils"
import { ArrowRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import ArticleDate from "./ArticleDate"
import ArticleThumb from "./ArticleThumb"

/**
 * The newest article. `wide` is for a card that takes the whole page width,
 * the default one fits next to a list.
 */
export default function FeaturedArticle({
  data,
  wide = false,
}: {
  data: StrapiArticle
  wide?: boolean
}) {
  const excerpt = data.description?.trim() || markdownToPlainText(data.content)
  const image = data.image?.url
  const ambient = data.image?.formats?.thumbnail?.url ?? image

  return (
    <Link
      href={`/aktualnosci/${data.documentId}`}
      className={cn(
        "group grid h-full overflow-hidden rounded-[2rem] bg-white ring-1 ring-slate-200 transition-all duration-300 hover:shadow-[0_30px_60px_-34px_rgba(53,77,252,0.55)] hover:ring-primary/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary hc:bg-background hc:ring-muted-foreground/40",
        wide
          ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]"
          : "sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]"
      )}
    >
      {/* Photo "print" on an ambient backdrop. Article images are small
          (~350px) and often have white margins baked in, so instead of
          stretching them edge-to-edge they sit in a white frame. */}
      <div className="relative isolate flex items-center justify-center overflow-hidden bg-primary/10 px-10 pb-10 pt-16 hc:bg-background-muted sm:px-8 sm:py-12">
        {ambient && (
          <Image
            src={getImage(ambient)}
            alt=""
            aria-hidden="true"
            fill
            sizes="200px"
            className="-z-20 scale-150 object-cover opacity-50 blur-2xl saturate-150 hc:hidden"
          />
        )}
        {ambient && (
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/25 via-primary/5 to-cyan-400/25 hc:hidden"
          />
        )}
        <span className="absolute left-5 top-5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-primary shadow-sm hc:bg-black">
          Najnowsze
        </span>
        <div className="w-full max-w-[16rem] -rotate-3 rounded-[1.25rem] bg-white p-2 shadow-[0_24px_50px_-20px_rgba(15,23,42,0.45)] transition-transform duration-500 ease-out group-hover:rotate-0 group-hover:scale-[1.03] hc:bg-black hc:ring-1 hc:ring-muted-foreground/40">
          <ArticleThumb
            src={image}
            alt={data.image?.alternativeText || data.title}
            priority
            sizes="256px"
            className="aspect-square w-full rounded-xl"
          />
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col justify-center p-6 sm:p-8",
          wide && "lg:px-14"
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <ArticleDate article={data} className="text-muted-foreground" />
          <span
            aria-hidden="true"
            className="h-1 w-1 rounded-full bg-slate-300"
          />
          <span className="font-medium text-primary">{ARTICLE_AUTHOR}</span>
        </div>
        <h3
          className={cn(
            "mt-3 text-balance text-2xl font-semibold leading-tight tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-[1.75rem]",
            wide && "lg:text-4xl"
          )}
        >
          {data.title}
        </h3>
        {excerpt && (
          <p className="mt-3 line-clamp-4 max-w-prose text-pretty text-base leading-relaxed text-slate-600 hc:text-foreground">
            {excerpt}
          </p>
        )}
        <span className="mt-6 inline-flex items-center gap-2 self-start font-semibold text-primary">
          Czytaj dalej
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 transition-colors group-hover:bg-primary group-hover:text-white">
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </div>
    </Link>
  )
}
