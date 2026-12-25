import { getExcerpt, splitMatches } from "@/lib/article-search"
import type { StrapiArticle } from "@/lib/strapi-types"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import ArticleDate from "./ArticleDate"
import ArticleThumb from "./ArticleThumb"

/** An article on the news list; words matching the query are highlighted. */
export default function ArticleListItem({
  article,
  query,
}: {
  article: StrapiArticle
  query: string
}) {
  return (
    <Link
      href={`/aktualnosci/${article.documentId}`}
      className="group -mx-3 flex items-start gap-4 rounded-3xl p-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary hc:hover:bg-background-muted sm:items-center sm:gap-6"
    >
      <ArticleThumb
        src={article.image?.url}
        alt=""
        sizes="(min-width: 640px) 128px, 88px"
        className="size-22 shrink-0 rounded-2xl sm:size-32"
        imgClassName="transition-transform duration-500 group-hover:scale-105"
      />
      <div className="min-w-0 flex-1">
        <ArticleDate
          article={article}
          className="text-sm text-muted-foreground"
        />
        <h3 className="wrap-break-word mt-1 line-clamp-3 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:line-clamp-2 sm:text-xl">
          <Highlighted text={article.title} query={query} />
        </h3>
        <p className="wrap-break-word mt-1.5 line-clamp-2 text-pretty text-sm leading-relaxed text-slate-600 hc:text-foreground sm:text-base">
          <Highlighted text={getExcerpt(article, query)} query={query} />
        </p>
      </div>
      <ArrowRight
        aria-hidden="true"
        className="hidden h-5 w-5 shrink-0 -translate-x-2 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 sm:block"
      />
    </Link>
  )
}

const Highlighted = ({ text, query }: { text: string; query: string }) =>
  splitMatches(text, query).map((part, index) =>
    part.isMatch ? (
      <mark
        key={index}
        className="rounded bg-primary/15 text-inherit hc:bg-primary hc:text-black"
      >
        {part.text}
      </mark>
    ) : (
      part.text
    )
  )
