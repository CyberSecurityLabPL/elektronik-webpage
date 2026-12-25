import type { StrapiArticle } from "@/lib/strapi-types"
import { formatDayMonthYear, getDate } from "@/lib/utils"

export default function ArticleDate({
  article,
  className,
}: {
  article: StrapiArticle
  className?: string
}) {
  const date = getDate(article)
  return (
    <time dateTime={date} className={className}>
      {formatDayMonthYear(date)}
    </time>
  )
}
