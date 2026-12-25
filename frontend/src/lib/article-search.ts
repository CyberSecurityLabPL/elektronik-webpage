import type { StrapiArticle } from "./strapi-types"
import { foldText } from "./text-search"
import { TIME_ZONE, getDate, markdownToPlainText } from "./utils"

export interface ArticleFilters {
  query: string
  year: string
}

/** Address of the news list, only with the parameters that are set. */
export function articlesUrl({
  query,
  year,
  page = 1,
}: Partial<ArticleFilters> & { page?: number } = {}) {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (year) params.set("rok", year)
  if (page > 1) params.set("page", String(page))

  const search = params.toString()
  return `/aktualnosci${search ? `?${search}` : ""}`
}

/** Only `a-z`, digits and spaces; positions are the same as in the original. */
const normalize = (text: string) => foldText(text).replace(/[^a-z0-9]/g, " ")

/**
 * Beginnings of the words to look for. The last vowel of longer words is
 * dropped, because Polish endings differ ("olimpiady" – "olimpiada").
 */
const toPrefixes = (query: string) =>
  normalize(query)
    .split(" ")
    .filter(Boolean)
    .map((word) => (word.length >= 5 ? word.replace(/[aeiouy]$/, "") : word))

const yearFormat = new Intl.DateTimeFormat("en", {
  timeZone: TIME_ZONE,
  year: "numeric",
})

/** Year in the school's time zone. */
export const getYear = (date: string) => yearFormat.format(new Date(date))

/** Articles containing every word of the query, in the original order. */
export function filterArticles(
  articles: StrapiArticle[],
  { query, year }: ArticleFilters
) {
  const prefixes = toPrefixes(query)
  // Only punctuation was typed.
  if (query && !prefixes.length) return []

  return articles.filter((article) => {
    if (year && getYear(getDate(article)) !== year) return false
    if (!prefixes.length) return true

    const content = markdownToPlainText(article.content, Infinity)
    const text = ` ${normalize(`${article.title} ${article.description ?? ""} ${content}`)}`
    return prefixes.every((prefix) => text.includes(` ${prefix}`))
  })
}

/** Splits the text into fragments, marking the words that match the query. */
export function splitMatches(text: string, query: string) {
  const prefixes = toPrefixes(query)
  if (!prefixes.length) return [{ text, isMatch: false }]

  const words = new RegExp(`\\b(?:${prefixes.join("|")})[a-z0-9]*`, "g")
  const parts: { text: string; isMatch: boolean }[] = []
  let end = 0

  for (const match of normalize(text).matchAll(words)) {
    const start = match.index ?? 0
    if (start > end)
      parts.push({ text: text.slice(end, start), isMatch: false })
    end = start + match[0].length
    parts.push({ text: text.slice(start, end), isMatch: true })
  }
  if (end < text.length) parts.push({ text: text.slice(end), isMatch: false })

  return parts
}

/**
 * Teaser of the article. For a search it starts near the first match, so it
 * is clear why the article was found.
 */
export function getExcerpt(article: StrapiArticle, query = "") {
  const text =
    article.description?.trim() ||
    markdownToPlainText(article.content, Infinity)
  const [before, match] = splitMatches(text, query)
  const position = match?.isMatch ? before.text.length : 0
  const start = position > 40 ? text.lastIndexOf(" ", position - 20) + 1 : 0

  return `${start > 0 ? "…" : ""}${markdownToPlainText(text.slice(start), 260)}`
}
