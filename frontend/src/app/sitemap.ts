import { SITE_PAGES } from "@/content/pages"
import { getArticleSitemapEntries, getPageSitemapEntries } from "@/lib/api"
import { SITE_URL } from "@/lib/metadata"
import type { MetadataRoute } from "next"

// Generated on request (CMS isn't reachable at build time); the CMS
// responses themselves are cached for an hour.
export const dynamic = "force-dynamic"

const url = (path: string) => new URL(path, SITE_URL).toString()

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = SITE_PAGES.filter(
    (page) => page.priority !== undefined
  ).map(({ path, priority }) => ({ url: url(path), priority }))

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
