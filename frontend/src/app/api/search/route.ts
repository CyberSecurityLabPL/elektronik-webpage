import { SITE_PAGES } from "@/content/pages"
import { getPages } from "@/lib/api"
import { getSiteNavigation } from "@/lib/navigation"
import type { SearchPage } from "@/lib/site-search"
import { markdownToPlainText } from "@/lib/utils"

/** Pages with less text are unfinished, unless the menu links to them. */
const MIN_CONTENT_LENGTH = 40

/**
 * List of all pages for the site search. The browser downloads it once, when
 * the search is opened, and filters it locally.
 */
export async function GET() {
  const [navigation, cmsPages] = await Promise.all([
    getSiteNavigation(),
    getPages().catch((error) => {
      console.error(error)
      return []
    }),
  ])

  const pages = new Map<string, SearchPage>()
  const unfinished = new Set<string>()

  for (const page of SITE_PAGES) {
    pages.set(page.path, {
      title: page.title,
      href: page.path,
      description: page.description,
      isExternal: false,
      group: "",
      keywords: page.keywords ?? "",
      content: "",
    })
  }

  for (const page of cmsPages) {
    const content = markdownToPlainText(page.content, Infinity)
    // Without content the page responds with 404.
    if (!page.slug || !page.content) continue
    if (content.length < MIN_CONTENT_LENGTH) unfinished.add(`/${page.slug}`)

    pages.set(`/${page.slug}`, {
      title: page.heading || page.slug,
      href: `/${page.slug}`,
      description: page.description ?? "",
      isExternal: false,
      group: "",
      // Some addresses say more than the heading, e.g. `/rodo`.
      keywords: page.slug.replace(/[-_]/g, " "),
      content,
    })
  }

  // The menu adds external links and the names visitors know the pages by.
  for (const group of navigation.groups) {
    for (const link of group.links) {
      const page = pages.get(link.href)
      // A link to a page that is missing.
      if (!page && !link.isExternal) continue

      unfinished.delete(link.href)
      pages.set(link.href, {
        title: link.name || page?.title || link.href,
        href: link.href,
        description: link.description || page?.description || "",
        isExternal: link.isExternal,
        group: page?.group || group.name,
        keywords: [page?.keywords, page?.title].filter(Boolean).join(" "),
        content: page?.content ?? "",
      })
    }
  }

  unfinished.forEach((href) => pages.delete(href))

  return Response.json([...pages.values()], {
    headers: {
      "Cache-Control": "public, max-age=60, stale-while-revalidate=600",
    },
  })
}
