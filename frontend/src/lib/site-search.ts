import { foldText, toTokens } from "./text-search"

/** One searchable page, see `/api/search`. */
export interface SearchPage {
  title: string
  href: string
  description: string
  isExternal: boolean
  /** Menu group the page belongs to. */
  group: string
  keywords: string
  /** Plain text of the page, empty for pages with their own route. */
  content: string
}

export interface SearchResult extends SearchPage {
  /** Fragment of the content around the match, when only that matched. */
  snippet: string | null
}

const WEIGHTS = {
  titleStart: 100,
  titleWord: 80,
  title: 60,
  keywords: 30,
  text: 20,
  content: 5,
}

/** Word endings differ in Polish ("zastępstwo" – "zastępstwa"). */
const stem = (token: string) =>
  token.length >= 6
    ? token.slice(0, -2)
    : token.length === 5
      ? token.slice(0, -1)
      : token

const startsWord = (text: string, token: string) =>
  text.startsWith(token) || text.includes(` ${token}`)

/** Pages containing every word of the query, the best matches first. */
export function searchPages(pages: SearchPage[], query: string, limit = 12) {
  const tokens = toTokens(query)
  if (!tokens.length) return []

  return pages
    .flatMap((page) => {
      const title = foldText(page.title)
      const keywords = foldText(page.keywords)
      const text = foldText(`${page.description} ${page.group}`)
      const content = foldText(page.content)

      const scoreOf = (token: string) => {
        if (title.startsWith(token)) return WEIGHTS.titleStart
        if (startsWord(title, token)) return WEIGHTS.titleWord
        if (title.includes(token)) return WEIGHTS.title
        if (startsWord(keywords, token)) return WEIGHTS.keywords
        if (startsWord(text, token)) return WEIGHTS.text
        // Very short words are everywhere in long texts.
        if (token.length > 2 && startsWord(content, token))
          return WEIGHTS.content
        return 0
      }

      let score = 0
      for (const token of tokens) {
        const tokenScore = scoreOf(token) || scoreOf(stem(token)) / 2
        if (!tokenScore) return []
        score += tokenScore
      }

      const isContentMatch = score <= tokens.length * WEIGHTS.content
      return {
        score,
        result: {
          ...page,
          snippet: isContentMatch
            ? getSnippet(page.content, content, tokens[0])
            : null,
        } satisfies SearchResult,
      }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ result }) => result)
}

function getSnippet(original: string, folded: string, token: string) {
  const exact = folded.indexOf(token)
  const index = exact === -1 ? folded.indexOf(stem(token)) : exact
  const start = original.lastIndexOf(" ", Math.max(0, index - 40)) + 1
  return `${start > 0 ? "…" : ""}${original.slice(start, start + 160).trim()}…`
}
