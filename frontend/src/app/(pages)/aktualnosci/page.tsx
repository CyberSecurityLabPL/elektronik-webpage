import ArticlesPagination from "@/components/ArticlesPagination"
import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import ArticleFilters from "@/components/articles/ArticleFilters"
import ArticleListItem from "@/components/articles/ArticleListItem"
import FeaturedArticle from "@/components/articles/FeaturedArticle"
import { buttonVariants } from "@/components/ui/button"
import { PAGINATION_LIMIT } from "@/config"
import {
  articlesUrl,
  filterArticles,
  getYear,
  type ArticleFilters as Filters,
} from "@/lib/article-search"
import { getAllArticles, getArticles, getArticlesDateRange } from "@/lib/api"
import type { StrapiArticle } from "@/lib/strapi-types"
import { formatMonthYear, getDate } from "@/lib/utils"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

interface PageParams {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

async function parseParams({ searchParams }: PageParams) {
  const params = await searchParams
  const get = (name: string) => [params[name]].flat()[0]?.trim() ?? ""

  const year = get("rok")
  return {
    page: Number(get("page") || 1),
    filters: {
      query: get("q").slice(0, 100),
      year: /^\d{4}$/.test(year) ? year : "",
    },
  }
}

export async function generateMetadata(props: PageParams): Promise<Metadata> {
  const { filters } = await parseParams(props)

  return {
    title: "Elektronik - Aktualności",
    description: "Zobacz najnowsze wydarzenia w naszej szkole!",
    keywords: ["aktualnosci", "news", "ckziu"],
    // Search results are not worth indexing, the articles are.
    ...(filters.query && { robots: { index: false } }),
  }
}

export default async function Page(props: PageParams) {
  const { page, filters } = await parseParams(props)
  if (!Number.isInteger(page) || page < 1) notFound()

  const isFiltered = Boolean(filters.query || filters.year)
  const [{ articles, pageCount, total }, years] = await Promise.all([
    isFiltered ? getFilteredArticles(filters, page) : getArticles(page),
    getYears(),
  ])
  if (page > pageCount) notFound()

  const hasFeatured = page === 1 && !isFiltered
  const featured = hasFeatured ? articles[0] : undefined
  const groups = groupBy(
    hasFeatured ? articles.slice(1) : articles,
    // Search results are scattered, most months would have a single article.
    filters.query
      ? (article) => `${getYear(getDate(article))} rok`
      : (article) => formatMonthYear(getDate(article))
  )

  return (
    <main className="xs:px-3 mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
      <Header
        title="Aktualności"
        subtitle="Oto, co dzieje się w naszej szkole!"
      />
      <PageEnterAnimation className="mt-8">
        {/* Next pages open here, below the page heading. */}
        <div id="artykuly" className="scroll-mt-28">
          <ArticleFilters {...filters} years={years} />
        </div>

        <div role="status">
          {isFiltered && total > 0 && (
            <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
              <span>
                {articlesCount(total)}
                <FiltersText {...filters} />
              </span>
              <Link
                href={articlesUrl()}
                scroll={false}
                className="rounded font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Pokaż wszystkie
              </Link>
            </p>
          )}
          {total === 0 && <NoArticles {...filters} />}
        </div>

        {featured && (
          <section className="mt-8">
            <h2 className="sr-only">Najnowszy artykuł</h2>
            <FeaturedArticle data={featured} wide />
          </section>
        )}

        {groups.map(({ heading, articles }) => (
          <section
            key={heading}
            className="mt-10 border-t border-slate-200 pt-6 hc:border-muted-foreground/40 lg:mt-12 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 lg:pt-8"
          >
            <h2 className="text-lg font-semibold text-primary first-letter:uppercase lg:sticky lg:top-28 lg:self-start lg:pt-3 lg:text-xl">
              {heading}
            </h2>
            <ul className="mt-2 flex flex-col gap-2 lg:mt-0">
              {articles.map((article) => (
                <li key={article.documentId}>
                  <ArticleListItem article={article} query={filters.query} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        <div className="mt-12">
          <ArticlesPagination
            page={page}
            pageCount={pageCount}
            getUrl={(target) =>
              `${articlesUrl({ ...filters, page: target })}#artykuly`
            }
          />
        </div>
      </PageEnterAnimation>
    </main>
  )
}

async function getFilteredArticles(filters: Filters, page: number) {
  const found = filterArticles(await getAllArticles(), filters)

  return {
    articles: found.slice(
      (page - 1) * PAGINATION_LIMIT,
      page * PAGINATION_LIMIT
    ),
    total: found.length,
    pageCount: Math.max(1, Math.ceil(found.length / PAGINATION_LIMIT)),
  }
}

/** Every year from the newest to the oldest article. */
async function getYears() {
  const [oldest, newest] = (await getArticlesDateRange()) ?? []
  if (!oldest || !newest) return []

  const first = Number(getYear(oldest))
  const last = Number(getYear(newest))
  return Array.from({ length: last - first + 1 }, (_, i) => String(last - i))
}

/** Consecutive articles with the same heading. */
function groupBy(
  articles: StrapiArticle[],
  getHeading: (article: StrapiArticle) => string
) {
  const groups: { heading: string; articles: StrapiArticle[] }[] = []

  for (const article of articles) {
    const heading = getHeading(article)
    const group = groups.at(-1)
    if (group?.heading === heading) group.articles.push(article)
    else groups.push({ heading, articles: [article] })
  }

  return groups
}

const plural = new Intl.PluralRules("pl")

function articlesCount(count: number) {
  const form = plural.select(count)
  if (form === "one") return `${count} artykuł`
  return `${count} ${form === "few" ? "artykuły" : "artykułów"}`
}

const FiltersText = ({ query, year }: Filters) => (
  <>
    {query && <> dla „{query}”</>}
    {year && <> z {year} roku</>}
  </>
)

function NoArticles({ query, year }: Filters) {
  const isFiltered = Boolean(query || year)

  return (
    <div className="mt-8 rounded-[2rem] bg-slate-50 px-6 py-16 text-center hc:bg-background-muted">
      <p className="wrap-break-word text-lg font-semibold">
        {isFiltered ? (
          <>
            Brak artykułów
            <FiltersText query={query} year={year} />
          </>
        ) : (
          "Brak aktualności do wyświetlenia."
        )}
      </p>
      {isFiltered && (
        <>
          <p className="mt-2 text-muted-foreground">
            {query && year
              ? "Może to było w innym roku?"
              : "Sprawdź pisownię lub wpisz mniej słów."}
          </p>
          <Link
            href={articlesUrl(query && year ? { query } : {})}
            scroll={false}
            className={buttonVariants({
              variant: "outline",
              className: "mt-6",
            })}
          >
            {query && year ? "Szukaj we wszystkich latach" : "Pokaż wszystkie"}
          </Link>
        </>
      )}
    </div>
  )
}
