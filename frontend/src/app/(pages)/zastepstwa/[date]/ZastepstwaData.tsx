import markdownOptions from "@/components/markdown/MarkdownOptions"
import { getSubstitutions } from "@/lib/api"
import { renderMarkdown } from "@/lib/markdown"

const EMPTY_MESSAGE =
  "Brak zaplanowanych zastępstw na ten dzień bądź jeszcze ich nie wpisano."

/** Substitutions for a single day (`yyyy-MM-dd`), stored as Markdown in Strapi. */
export default async function ZastepstwaData({ date }: { date: string }) {
  const entry = await getSubstitutions(date)
  const content = entry?.substitutions?.trim()

  if (!content) return <p>{EMPTY_MESSAGE}</p>

  return (
    <div className="prose prose-sm max-w-none sm:prose-base hc:text-foreground prose-headings:hc:text-foreground prose-strong:hc:text-foreground">
      {renderMarkdown(content, markdownOptions)}
    </div>
  )
}
