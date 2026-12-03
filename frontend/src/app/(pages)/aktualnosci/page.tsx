import PaginationComponent from "@/components/ArticlesPagination"
import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import NewsCard from "@/components/cards/NewsCard"
import { getArticles } from "@/lib/api"
import { getDate } from "@/lib/utils"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Elektronik - Aktualności",
  description: "Zobacz najnowsze wydarzenia w naszej szkole!",
  keywords: ["aktualnosci", "news", "ckziu", "zseis"],
}

interface PageParams {
  searchParams: Promise<{ page?: string | string[] }>
}

export default async function Page(props: PageParams) {
  const { page: pageParam = "1" } = await props.searchParams
  const page = Number(pageParam)

  if (!Number.isInteger(page) || page < 1) notFound()

  const { featured, articles, pageCount } = await getArticles(page)

  if (page > pageCount) notFound()

  return (
    <>
      <Header
        title="Aktualności"
        subtitle="O to co dzieje się w naszej szkole!"
      />
      <PageEnterAnimation className="mx-auto mb-64 flex w-full max-w-7xl flex-col">
        {featured && (
          <div className="xs:flex hidden flex-col">
            <h2 className="mt-8 pb-4 pl-8 text-lg font-bold text-foreground md:mt-4 lg:mt-0">
              Najnowszy artykuł
            </h2>
            <NewsCard
              title={featured.title}
              description={featured.description}
              link={`/aktualnosci/${featured.documentId}`}
              date={getDate(featured)}
              src={featured.image?.url}
              variant="featured"
            />
          </div>
        )}
        <h2
          id="artykuly"
          className="xs:pl-8 xs:text-start mb-4 mt-8 scroll-mt-32 text-center text-lg font-bold text-foreground"
        >
          Wszystkie artykuły
        </h2>
        <div className="grid h-full w-full grid-cols-1 items-center justify-center gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* On phones the featured card is hidden, so show it in the list. */}
          {featured && (
            <div className="xs:hidden">
              <NewsCard
                title={featured.title}
                description={featured.description}
                link={`/aktualnosci/${featured.documentId}`}
                date={getDate(featured)}
                src={featured.image?.url}
              />
            </div>
          )}
          {articles.length
            ? articles.map((item) => (
                <NewsCard
                  key={item.documentId}
                  title={item.title}
                  description={item.description}
                  link={`/aktualnosci/${item.documentId}`}
                  date={getDate(item)}
                  src={item.image?.url}
                />
              ))
            : !featured && "Brak artykułów do wyświetlenia"}
        </div>
        <div className="self-center py-4">
          <PaginationComponent
            page={page}
            pageCount={pageCount}
            goToId="artykuly"
          />
        </div>
      </PageEnterAnimation>
    </>
  )
}
