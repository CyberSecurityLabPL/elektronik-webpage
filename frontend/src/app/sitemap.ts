import { getArticleSitemapEntries, getPageSitemapEntries } from "@/lib/api"
import { SITE_URL } from "@/lib/metadata"
import type { MetadataRoute } from "next"

// Generated on request (CMS isn't reachable at build time); the CMS
// responses themselves are cached for an hour.
export const dynamic = "force-dynamic"

const STATIC_ROUTES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/aktualnosci", priority: 0.9 },
  { path: "/nabor", priority: 0.8 },
  { path: "/zastepstwa", priority: 0.6 },
  { path: "/kontakt", priority: 0.5 },
  { path: "/programy", priority: 0.5 },
  { path: "/kadra", priority: 0.4 },
  { path: "/dokumenty", priority: 0.4 },
  { path: "/galeria", priority: 0.4 },
  { path: "/osiagniecia", priority: 0.3 },
  { path: "/absolwenci", priority: 0.3 },
  { path: "/podreczniki", priority: 0.3 },
  { path: "/praktyki", priority: 0.3 },
  { path: "/praca", priority: 0.3 },
  { path: "/rada", priority: 0.3 },
  { path: "/sponsorzy", priority: 0.2 },
]

const url = (path: string) => new URL(path, SITE_URL).toString()

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map(
    ({ path, priority }) => ({ url: url(path), priority })
  )

  try {
    const [pages, articles] = await Promise.all([
      getPageSitemapEntries(),
      getArticleSitemapEntries(),
    ])

    return [
      ...staticEntries,
      ...pages.map((page) => ({
        url: url(`/${page.slug}`),
        lastModified: page.updatedAt,
        priority: 0.4,
      })),
      ...articles.map((article) => ({
        url: url(`/aktualnosci/${article.documentId}`),
        lastModified: article.updatedAt,
        priority: 0.5,
      })),
    ]
  } catch (error) {
    console.error(error)
    return staticEntries
  }
}
