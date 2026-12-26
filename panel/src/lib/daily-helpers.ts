export function getDefaultSchoolDate(now = new Date()): string {
  const warsawStr = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Warsaw",
  }).format(now)
  const [y, m, d] = warsawStr.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const day = dt.getUTCDay()
  if (day === 6) {
    dt.setUTCDate(dt.getUTCDate() + 2)
  } else if (day === 0) {
    dt.setUTCDate(dt.getUTCDate() + 1)
  }
  return dt.toISOString().slice(0, 10)
}

export function shiftSchoolDate(dateStr: string, dir: -1 | 1): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return getDefaultSchoolDate()
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  )
  do {
    dt.setUTCDate(dt.getUTCDate() + dir)
  } while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6)
  return dt.toISOString().slice(0, 10)
}

const TRAILING_SIGNATURE_RE =
  /\s*<div\s+(?:align=["']right["']|style=["'][^"']*text-align\s*:\s*right[^"']*["'])[^>]*>((?:(?!<div\b)[\s\S])*?)<\/div>\s*$/i

export function stripAuthorSignature(markdown: string): string {
  return markdown.replace(TRAILING_SIGNATURE_RE, "").trimEnd()
}

export interface AuthorSignature {
  /** Sam tekst podpisu, do pokazania w formularzu. */
  text: string
  /** Oryginalny blok HTML. */
  block: string
}

export function readAuthorSignature(
  markdown?: string | null
): AuthorSignature | null {
  const match = markdown?.match(TRAILING_SIGNATURE_RE)
  if (!match) return null
  const text = match[1]
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim()
  return { text, block: match[0].trim() }
}

/** `original` nienaruszony w formularzu wraca do treści bez zmian, razem z formatowaniem. */
export function appendAuthorSignature(
  body: string,
  authorName: string,
  original?: AuthorSignature | null
): string {
  const cleanBody = stripAuthorSignature(body).trimEnd()
  if (!cleanBody) return ""
  const sig = authorName.trim()
  if (original && original.text === sig) {
    return `${cleanBody}\n\n${original.block}`
  }
  if (!sig) return cleanBody
  const safeSig = sig.replace(/[<>&]/g, (c) =>
    c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&amp;"
  )
  return `${cleanBody}\n\n<div align="right">${safeSig}</div>`
}

export const stripSubstitutionSignature = stripAuthorSignature
export const appendSubstitutionSignature = appendAuthorSignature

/**
 * Determines whether a post/substitution should carry an automatic trailing author
 * signature, and what default signature text should be prefilled for Super Admin.
 *
 * Rules:
 * - New entries created by regular staff -> signed automatically with current user's name.
 * - Existing entries already signed -> stay signed. With `keepExisting` the prior signature
 *   is preserved (articles); without it the current editor's name replaces it (substitutions).
 * - Existing unsigned entries created by this non-admin staff member -> signed automatically.
 * - Existing old / imported / API-key / Super Admin entries without a signature -> untouched.
 * - Super Admins can always toggle/override/disable the signature manually.
 */
export function resolveInitialSignatureState(opts: {
  isNew: boolean
  isSuperAdmin: boolean
  existingContent?: string | null
  createdById?: number | null
  currentUserId?: number | null
  currentUserName: string
  keepExisting?: boolean
}): { enabled: boolean; value: string } {
  const existing = readAuthorSignature(opts.existingContent)
  if (opts.keepExisting && existing) {
    return { enabled: true, value: existing.text }
  }
  const isOwnStaffPost =
    !opts.isSuperAdmin &&
    opts.createdById != null &&
    opts.currentUserId != null &&
    opts.createdById === opts.currentUserId

  const enabled = opts.isNew
    ? !opts.isSuperAdmin
    : Boolean(existing) || isOwnStaffPost

  return {
    enabled,
    value: opts.currentUserName.trim(),
  }
}

export interface ArticleFormInput {
  title: string
  description: string
  content: string
  imageId: number | null
  customDate: string
  redirectName: string
  redirectUrl: string
  seoTitle: string
  seoDescription: string
  existingSeo?: Record<string, unknown> | null
}

function normalizeExistingSeoExtras(
  existingSeo?: Record<string, unknown> | null
): Record<string, unknown> {
  if (!existingSeo || typeof existingSeo !== "object") return {}
  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(existingSeo)) {
    if (key === "id" || key === "metaTitle" || key === "metaDescription") {
      continue
    }
    if (key === "metaImage" && val && typeof val === "object" && "id" in val) {
      out.metaImage = (val as { id: unknown }).id
    } else if (key === "metaSocial" && Array.isArray(val)) {
      out.metaSocial = val.map((entry) => {
        if (!entry || typeof entry !== "object") return entry
        const copy: Record<string, unknown> = {
          ...(entry as Record<string, unknown>),
        }
        delete copy.id
        if (
          copy.image &&
          typeof copy.image === "object" &&
          "id" in copy.image
        ) {
          copy.image = (copy.image as { id: unknown }).id
        }
        return copy
      })
    } else {
      out[key] = val
    }
  }
  return out
}

export const SEO_TITLE_MAX = 60
export const SEO_DESCRIPTION_MIN = 150
export const SEO_DESCRIPTION_MAX = 220

/** Zwraca opis problemu albo null. Limity pochodzą ze schematu shared.seo w Strapi. */
export function validateSeo(
  seoTitle: string,
  seoDescription: string
): string | null {
  const title = seoTitle.trim()
  const desc = seoDescription.trim()
  if (!title && !desc) return null
  if (!title || !desc) {
    return "Aby zapisać sekcję SEO, wypełnij zarówno tytuł SEO, jak i opis SEO (lub pozostaw oba pola puste)."
  }
  if (title.length > SEO_TITLE_MAX) {
    return `Tytuł SEO może mieć najwyżej ${SEO_TITLE_MAX} znaków (teraz ${title.length}).`
  }
  if (
    desc.length < SEO_DESCRIPTION_MIN ||
    desc.length > SEO_DESCRIPTION_MAX
  ) {
    return `Opis SEO musi mieć od ${SEO_DESCRIPTION_MIN} do ${SEO_DESCRIPTION_MAX} znaków (teraz ${desc.length}).`
  }
  return null
}

export function buildSeoPayload(
  seoTitle: string,
  seoDescription: string,
  existingSeo?: Record<string, unknown> | null
): Record<string, unknown> | null {
  const title = seoTitle.trim()
  const desc = seoDescription.trim()
  if (!title && !desc) return null
  return {
    ...normalizeExistingSeoExtras(existingSeo),
    metaTitle: title,
    metaDescription: desc,
  }
}

export function normalizeArticlePayload(
  input: ArticleFormInput
): Record<string, unknown> {
  const redirectName = input.redirectName.trim()
  const redirectUrl = input.redirectUrl.trim()

  let customDate: string | null = null
  if (input.customDate.trim()) {
    const parsed = new Date(input.customDate)
    if (!Number.isNaN(parsed.getTime())) {
      customDate = parsed.toISOString()
    }
  }

  return {
    title: input.title.trim(),
    description: input.description.trim(),
    content: input.content,
    image: input.imageId,
    customDate,
    redirect:
      redirectName || redirectUrl
        ? { name: redirectName, url: redirectUrl }
        : null,
    seo: buildSeoPayload(
      input.seoTitle,
      input.seoDescription,
      input.existingSeo
    ),
  }
}
