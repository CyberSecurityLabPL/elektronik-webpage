import "server-only"

import { PAGINATION_LIMIT, REVALIDATE } from "@/config"
import qs from "qs"
import type * as S from "./strapi-types"

// This address is resolved by the Next.js server, never by a site visitor.
// In Docker it points to the internal service DNS name; when running
// `next dev` directly it reaches the locally published Strapi port.
export const strapiInternalUrl =
  process.env.STRAPI_INTERNAL_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://127.0.0.1:5000"
    : "http://strapi:5000")

const apiKey = process.env.STRAPI_API_KEY?.trim()

// All content is public, so the token is optional. An invalid or revoked
// token makes Strapi reject even public requests with 401 – in that case we
// warn once and keep working without it instead of taking the site down.
let useApiKey = Boolean(apiKey)

function authHeaders(withKey: boolean): HeadersInit {
  return withKey ? { Authorization: `Bearer ${apiKey}` } : {}
}

export class StrapiError extends Error {
  constructor(
    message: string,
    public readonly status?: number
  ) {
    super(message)
    this.name = "StrapiError"
  }
}

type Query = Record<string, unknown>

interface FetchOptions {
  query?: Query
  /** Seconds to keep the response in the Next.js data cache. */
  revalidate?: number
  /** Cache tags, so a Strapi webhook can revalidate content on demand. */
  tags?: string[]
  /** `api` → `/api/*` (content API), `root` → custom plugin routes. */
  base?: "api" | "root"
}

function stringifyQuery(query: Query) {
  return qs.stringify(query, {
    encodeValuesOnly: true,
    encoder: (str, defaultEncoder, _charset, type): string => {
      if (type === "value" && typeof str === "string") {
        return defaultEncoder(str).replace(/%3A/g, ":")
      }

      return defaultEncoder(str)
    },
  })
}

/**
 * Low level Strapi request.
 *
 * - Responses are cached in the Next.js data cache for `REVALIDATE` seconds
 *   (works even on dynamically rendered routes, because `revalidate` is set
 *   explicitly) and deduplicated within a single render.
 * - `404` resolves to `null`, every other failure throws a `StrapiError`
 *   so it reaches the nearest `error.tsx` instead of crashing on `undefined`.
 */
async function strapiFetch<T>(
  path: string,
  { query, revalidate = REVALIDATE, tags, base = "api" }: FetchOptions = {}
): Promise<T | null> {
  const search = query ? `?${stringifyQuery(query)}` : ""
  const prefix = base === "api" ? "/api" : ""
  const url = `${strapiInternalUrl}${prefix}${path}${search}`

  const request = (withKey: boolean) =>
    fetch(url, {
      headers: authHeaders(withKey),
      next: { revalidate, tags: ["strapi", ...(tags ?? [])] },
    })

  let res: Response
  try {
    const withKey = useApiKey
    res = await request(withKey)

    // Requests running in parallel may all hit the 401 – each retries.
    if (res.status === 401 && withKey) {
      if (useApiKey) {
        useApiKey = false
        console.warn(
          "Strapi rejected STRAPI_API_KEY (401). Continuing without it – regenerate the token in Strapi or remove the variable."
        )
      }
      res = await request(false)
    }
  } catch (error) {
    throw new StrapiError(`Strapi request failed: ${path} (${error})`)
  }

  if (res.status === 404) return null

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      console.error(
        `Strapi rejected the request to ${path} (${res.status}). Check STRAPI_API_KEY and its permissions.`
      )
    }
    throw new StrapiError(
      `Strapi responded with ${res.status} for ${path}`,
      res.status
    )
  }

  return (await res.json()) as T
}

/** Single types and single documents: unwraps `{ data }`. */
async function getData<T>(path: string, options?: FetchOptions) {
  const json = await strapiFetch<{ data: T | null }>(path, options)
  return json?.data ?? null
}

/**
 * For data that only decorates the page (alert bar, lucky number, …).
 * A failure is logged and rendered as "no data" instead of an error page.
 */
async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise
  } catch (error) {
    console.error(error)
    return null
  }
}

/* --------------------------------- Layout --------------------------------- */

export const getNavigation = () =>
  optional(getData<S.StrapiNavigation>("/navigation", { tags: ["navigation"] }))

export const getHotAlert = () =>
  optional(getData<S.StrapiHotAlert>("/hot-alert", { tags: ["hot-alert"] }))

export const getLuckyNumber = () =>
  optional(
    getData<S.StrapiLuckyNumber>("/lucky-number", { tags: ["lucky-number"] })
  )

/* -------------------------------- Articles -------------------------------- */

export interface ArticlesPage {
  articles: S.StrapiArticle[]
  /** Number of articles on all pages. */
  total: number
  pageCount: number
}

const ARTICLES_SORT = ["customDate:desc", "publishedAt:desc"]

/** One page of the news list, the newest articles first. */
export async function getArticles(page = 1): Promise<ArticlesPage> {
  const json = await strapiFetch<{
    data: S.StrapiArticle[]
    meta: { pagination: { total: number } }
  }>("/articles", {
    query: {
      sort: ARTICLES_SORT,
      pagination: {
        start: (page - 1) * PAGINATION_LIMIT,
        limit: PAGINATION_LIMIT,
      },
    },
    tags: ["articles"],
  })

  const total = json?.meta?.pagination?.total ?? 0

  return {
    articles: json?.data ?? [],
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGINATION_LIMIT)),
  }
}

/** Keeps every response below the 2 MB limit of the Next.js data cache. */
const ALL_ARTICLES_CHUNK = 500

/**
 * Every article with its content, for searching. Strapi can't do that: in
 * SQLite `$containsi` ignores case only for ASCII letters, so "ŁUKASZ" or
 * "swieta" would find nothing.
 */
export async function getAllArticles(): Promise<S.StrapiArticle[]> {
  const getChunk = (index: number) =>
    strapiFetch<{
      data: S.StrapiArticle[]
      meta: { pagination: { total: number } }
    }>("/articles", {
      query: {
        fields: ["title", "description", "content", "customDate", "createdAt"],
        populate: { image: { fields: ["url", "alternativeText"] } },
        sort: ARTICLES_SORT,
        pagination: {
          start: index * ALL_ARTICLES_CHUNK,
          limit: ALL_ARTICLES_CHUNK,
        },
      },
      tags: ["articles"],
    })

  const first = await getChunk(0)
  const total = first?.meta.pagination.total ?? 0
  const chunkCount = Math.ceil(total / ALL_ARTICLES_CHUNK)
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, chunkCount - 1) }, (_, i) =>
      getChunk(i + 1)
    )
  )

  return [first, ...rest].flatMap((chunk) => chunk?.data ?? [])
}

/** The dates of the oldest and the newest article. */
export const getArticlesDateRange = () => {
  const getEdge = async (order: "asc" | "desc") => {
    const json = await strapiFetch<{ data: { customDate: string }[] }>(
      "/articles",
      {
        query: {
          fields: ["customDate"],
          filters: { customDate: { $notNull: true } },
          sort: [`customDate:${order}`],
          pagination: { start: 0, limit: 1 },
        },
        tags: ["articles"],
      }
    )
    return json?.data?.[0]?.customDate
  }

  return optional(Promise.all([getEdge("asc"), getEdge("desc")]))
}

export const getArticle = (documentId: string) =>
  getData<S.StrapiArticle>(`/articles/${encodeURIComponent(documentId)}`, {
    tags: ["articles"],
  })

/* ------------------------------ Substitutions ----------------------------- */

/** @param date `YYYY-MM-DD` */
export async function getSubstitutions(date: string) {
  const json = await strapiFetch<{ data: S.StrapiSubstitution[] }>(
    "/substitutions",
    {
      query: {
        filters: { date: { $eq: date } },
        pagination: { page: 1, pageSize: 1 },
        sort: ["createdAt:desc"],
      },
      tags: ["substitutions"],
    }
  )

  return json?.data?.[0] ?? null
}

/* ---------------------------------- Pages --------------------------------- */

export const getLandingPage = () =>
  getData<S.StrapiLandingPage>("/landing-page", { tags: ["landing-page"] })

export async function getPage(slug: string) {
  const json = await strapiFetch<{ data: S.StrapiCmsPage[] }>("/pages", {
    query: { filters: { slug: { $eq: slug } } },
    tags: ["pages"],
  })

  return json?.data?.[0] ?? null
}

/** Every page managed in Strapi with its content, for the site search. */
export async function getPages() {
  const json = await strapiFetch<{ data: S.StrapiCmsPage[] }>("/pages", {
    query: { pagination: { pageSize: 100 } },
    tags: ["pages"],
  })

  return json?.data ?? []
}

export const getCoursesPage = () =>
  getData<S.StrapiCoursesPage>("/courses-page", {
    query: {
      populate: {
        seo: { populate: true },
        course_groups: {
          populate: {
            courses: { populate: { file: { populate: true } } },
          },
        },
      },
    },
    tags: ["courses-page"],
  })

export const getJobs = () =>
  getData<S.StrapiJobsPage>("/jobs-page", { tags: ["jobs-page"] })

export const getApprenticeships = () =>
  getData<S.StrapiApprenticeshipsPage>("/apprenticeships-page", {
    tags: ["apprenticeships-page"],
  })

export const getBooks = () =>
  getData<S.StrapiBooksPage>("/books-page", { tags: ["books-page"] })

export const getTeachers = () =>
  getData<S.StrapiTeachersPage>("/teachers-page", { tags: ["teachers-page"] })

export const getRecruitments = () =>
  getData<S.StrapiRecruitmentsPage>("/recruitments-page", {
    tags: ["recruitments-page"],
  })

export const getParents = () =>
  getData<S.StrapiParentsPage>("/parents-council-page", {
    tags: ["parents-council-page"],
  })

export const getAchievements = () =>
  getData<S.StrapiAchievementsPage>("/achievements-page", {
    tags: ["achievements-page"],
  })

export const getDocuments = () =>
  getData<S.StrapiDocumentsPage>("/documents-page", {
    tags: ["documents-page"],
  })

export const getContact = () =>
  getData<S.StrapiContactPage>("/contact-page", { tags: ["contact-page"] })

export const getGraduates = () =>
  getData<S.StrapiGraduatePage>("/graduate-page", { tags: ["graduate-page"] })

export const getImages = () =>
  strapiFetch<{ files?: S.StrapiMedia[] }>("/file-system/docs/gallery", {
    base: "root",
    query: { populate: "*" },
    tags: ["gallery"],
  })

/* --------------------------------- Sitemap -------------------------------- */

const SITEMAP_PAGE_SIZE = 100

/** Lightweight list of every article (id + dates) for `sitemap.xml`. */
export async function getArticleSitemapEntries() {
  const entries: { documentId: string; updatedAt: string }[] = []

  for (let page = 1; ; page++) {
    const json = await strapiFetch<{
      data: { documentId: string; updatedAt: string }[]
      meta: { pagination: { pageCount: number } }
    }>("/articles", {
      query: {
        fields: ["documentId", "updatedAt"],
        sort: ["customDate:desc"],
        pagination: { page, pageSize: SITEMAP_PAGE_SIZE },
      },
      revalidate: 3600,
      tags: ["articles"],
    })

    entries.push(...(json?.data ?? []))
    if (!json || page >= json.meta.pagination.pageCount) break
  }

  return entries
}

/** Slugs of the pages managed in Strapi (`/[page]`). */
export async function getPageSitemapEntries() {
  const json = await strapiFetch<{
    data: { slug: string; updatedAt: string }[]
  }>("/pages", {
    query: {
      fields: ["slug", "updatedAt"],
      pagination: { pageSize: SITEMAP_PAGE_SIZE },
    },
    revalidate: 3600,
    tags: ["pages"],
  })

  return json?.data ?? []
}
