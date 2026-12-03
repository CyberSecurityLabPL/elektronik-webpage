import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import ReactMarkdown, { Options } from "react-markdown"
import rehypeRaw from "rehype-raw"
import rehypeSanitize, { defaultSchema } from "rehype-sanitize"
import { getStrapiAssetUrl } from "./strapi-assets"
import remarkGfm from "remark-gfm"
import { add, isWeekend, startOfWeek } from "date-fns"
import { pl } from "date-fns/locale/pl"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getSectionDataByName(name: string, data: any) {
  const { blocks } = data
  const section = blocks.find(
    (section: any) => section.__component === `blocks.${name}`
  )
  if (!section) return null
  return section
}
/**
 * Return a correct date
 * @param article Article object to get date from
 * @returns Correct date (custom > createdAt > updatedAt)
 */
export function getDate(article: any): string {
  return article.customDate
    ? article.customDate
    : article.createdAt
      ? article.createdAt
      : article.updatedAt
}

/**
 * @param day - The day of week from 1 to 7
 * @returns The date of chosen day of current week
 */
export function getDayOfWeek(day: number) {
  const skip = isWeekend(new Date()) ? 2 : 0
  const mon = startOfWeek(add(new Date(), { days: skip }), { locale: pl })
  return add(mon, { days: day - 1 })
}

/**
 * Raw HTML from the CMS is allowed (tables, colours, …) but sanitised, so an
 * editor account can't inject scripts or event handlers into the site.
 */
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "colgroup", "col"],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "style"],
    th: [...(defaultSchema.attributes?.th ?? []), "scope"],
    col: ["span", "width", "style"],
  },
}

export function renderMarkdown(markdown: string, options?: Readonly<Options>) {
  const markdownTableComponents: Options["components"] = {
    table: ({ className, children, ...props }) => (
      <div className="not-prose my-6 w-full overflow-x-auto border border-zinc-200 hc:border-zinc-600">
        <table
          className={cn(
            "w-full table-fixed border-collapse text-sm text-zinc-700 hc:text-foreground",
            className
          )}
          {...props}
        >
          {children}
        </table>
      </div>
    ),
    thead: ({ className, children, ...props }) => (
      <thead
        className={cn(
          "border-b border-zinc-200 bg-zinc-100 hc:border-zinc-600 hc:bg-zinc-800",
          className
        )}
        {...props}
      >
        {children}
      </thead>
    ),
    tbody: ({ className, children, ...props }) => (
      <tbody
        className={cn(
          "bg-white hc:bg-black [&_tr:nth-child(even)]:bg-zinc-50 hc:[&_tr:nth-child(even)]:bg-background-muted",
          className
        )}
        {...props}
      >
        {children}
      </tbody>
    ),
    tr: ({ className, children, ...props }) => (
      <tr
        className={cn(
          "border-b border-zinc-200 last:border-b-0 hc:border-zinc-600",
          className
        )}
        {...props}
      >
        {children}
      </tr>
    ),
    th: ({ className, children, ...props }) => (
      <th
        className={cn(
          "break-words px-4 py-2 text-left align-top text-sm font-semibold text-zinc-900 hc:text-white",
          className
        )}
        {...props}
      >
        {children}
      </th>
    ),
    td: ({ className, children, ...props }) => (
      <td
        className={cn(
          "break-words px-4 py-2 align-top text-zinc-700 hc:text-foreground",
          className
        )}
        {...props}
      >
        {children}
      </td>
    ),
  }

  const imagesFolder = "uploads"
  const imageBlockRegex = /\!\[(.*?)\]\((.*?)\/uploads\/(.*?)\)/g

  const formattedMarkdown = markdown.replace(
    imageBlockRegex,
    (...fragments: string[]) => {
      const [, alt, , image] = fragments

      return `![${alt}](${getStrapiAssetUrl(`/${imagesFolder}/${image}`)})`
    }
  )

  const { components: optionComponents, ...restOptions } = options ?? {}

  return (
    <ReactMarkdown
      rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
      remarkPlugins={[remarkGfm]}
      {...restOptions}
      components={{
        ...markdownTableComponents,
        ...optionComponents,
      }}
    >
      {formattedMarkdown}
    </ReactMarkdown>
  )
}

/**
 * All dates are shown in the school's time zone, no matter where the code
 * runs (the server container uses UTC), so server and client render the
 * same text.
 */
export const TIME_ZONE = "Europe/Warsaw"

function formatParts(
  date: string | number | Date | undefined,
  options: Intl.DateTimeFormatOptions
) {
  const parts = new Intl.DateTimeFormat("pl-PL", {
    timeZone: TIME_ZONE,
    ...options,
  }).formatToParts(date === undefined ? new Date() : new Date(date))

  return Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  ) as Record<Intl.DateTimeFormatPartTypes, string>
}

/** `dd.MM.yyyy - HH:mm` */
export function formatDate(date?: string) {
  const p = formatParts(date, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  return `${p.day}.${p.month}.${p.year} - ${p.hour}:${p.minute}`
}

/** `dd/MM/yyyy` */
export function formatDateYear(date?: string) {
  const p = formatParts(date, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  return `${p.day}/${p.month}/${p.year}`
}

/** `dd.MM.yyyy` */
export function formatDateDots(date?: string) {
  return formatDateYear(date).replaceAll("/", ".")
}

/** `yyyy-MM-dd` – the format Strapi uses for `date` fields. */
export function formatStrapiDate(date?: string | Date) {
  const p = formatParts(date, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  return `${p.year}-${p.month}-${p.day}`
}

/** `dd/MM` */
export function formatDateMonth(date?: string) {
  const p = formatParts(date, { day: "2-digit", month: "2-digit" })
  return `${p.day}/${p.month}`
}

/** `01 grudnia 2026` (or `01 gru 2026` with `month: "short"`) */
export function formatDayMonthYear(
  date?: string | number,
  month: "long" | "short" = "long"
) {
  const p = formatParts(date, { day: "2-digit", month, year: "numeric" })
  return `${p.day} ${p.month} ${p.year}`
}

/** Today's date in the school's time zone as `yyyy-MM-dd`. */
export const getToday = () => formatStrapiDate(new Date())

/**
 * Adds `amount` days to a calendar day (`yyyy-MM-dd`), skipping weekends
 * when `skipWeekends` is set. Works on UTC, so it never shifts the day.
 */
export function addSchoolDays(
  day: string,
  amount: number,
  skipWeekends = true
) {
  const date = new Date(`${day}T00:00:00Z`)
  const step = amount < 0 ? -1 : 1
  let left = Math.abs(amount)

  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + step)
    const weekday = date.getUTCDay()
    if (!skipWeekends || (weekday !== 0 && weekday !== 6)) left--
  }

  return date.toISOString().slice(0, 10)
}

/** Whether a calendar day (`yyyy-MM-dd`) falls on Saturday or Sunday. */
export function isWeekendDay(day: string) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
  return weekday === 0 || weekday === 6
}

/** Checks that the string is a real `yyyy-MM-dd` calendar day. */
export function isValidDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const date = new Date(`${day}T00:00:00Z`)
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day
}

/**
 * Formats a calendar day (`yyyy-MM-dd`) as `Środa 3 grudnia 2026`.
 * The day is formatted as-is, without any time zone shift.
 */
export function formatDateWeek(day: string) {
  const text = new Intl.DateTimeFormat("pl-PL", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${day}T00:00:00Z`))
  return capitalizeFirstLetter(text)
}

export const getImage = (
  src: string | undefined | null,
  notFoundSrc?: string
) => (src ? getStrapiAssetUrl(src) : notFoundSrc ?? "/default/not-found.svg")

interface Author {
  firstname?: string | null
  lastname?: string | null
}

const DEFAULT_AUTHOR = "Pracownik CKZiU"

/**
 * Full name of the last editor (or the creator) of a CMS entry.
 * Strapi doesn't expose admin users through the public API, so this
 * usually falls back to a generic author.
 */
export function getAuthor(data?: {
  createdBy?: Author | null
  updatedBy?: Author | null
}): string {
  const author = data?.updatedBy?.firstname ? data.updatedBy : data?.createdBy
  if (!author?.firstname) return DEFAULT_AUTHOR

  return [author.firstname, author.lastname].filter(Boolean).join(" ")
}

/** Plain-text teaser from Markdown content (for excerpts and meta tags). */
export function markdownToPlainText(content?: string | null, max = 220) {
  if (!content) return ""
  const text = content
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]*)]\([^)]*\)/g, "$1") // links -> text
    .replace(/<[^>]+>/g, " ") // html
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // headings, quotes, lists
    .replace(/[*_~`|]+/g, "") // emphasis, code, table pipes
    .replace(/\s+/g, " ")
    .trim()
  if (text.length <= max) return text
  const cut = text.lastIndexOf(" ", max)
  return text.slice(0, cut > 0 ? cut : max).replace(/[,.;:–-]+$/, "") + "…"
}

export function getRandomInt(min: number, max: number) {
  const minCeiled = Math.ceil(min)
  const maxFloored = Math.floor(max)
  return Math.floor(Math.random() * (maxFloored - minCeiled) + minCeiled) // The maximum is exclusive and the minimum is inclusive
}

export function capitalizeFirstLetter(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export function validateTimetableSearchParams(searchParams?: {
  [key: string]: string | string[] | undefined
}) {
  if (!searchParams) return false

  if (searchParams["id"]) {
    return searchParams["id"].toString().match(/^[sno]\d+$/) ? true : false
  } else {
    return false
  }
}

export function uppercaseLastCharacters(
  inputString: string,
  numCharacters: number
) {
  // Check if the input is valid
  if (
    typeof inputString !== "string" ||
    !Number.isInteger(numCharacters) ||
    numCharacters < 0
  ) {
    return "Invalid input"
  }

  // Get the length of the input string
  const inputLength = inputString.length

  // If numCharacters is greater than or equal to the length of the string, uppercase the entire string
  if (numCharacters >= inputLength) {
    return inputString.toUpperCase()
  }

  // Split the string into two parts: the part to be uppercased and the rest
  const uppercasedPart = inputString.slice(inputLength - numCharacters)
  const restOfString = inputString.slice(0, inputLength - numCharacters)

  // Uppercase the specified part and combine it with the rest of the string
  return restOfString + uppercasedPart.toUpperCase()
}

export function calcTimeDifference(date: string, newDate: string) {
  const date1 = new Date(date)
  const date2 = new Date(newDate)

  const diffTime = Math.abs(date2.getTime() - date1.getTime())
  const diffMins = Math.ceil(diffTime / (1000 * 60))

  return diffMins
}
