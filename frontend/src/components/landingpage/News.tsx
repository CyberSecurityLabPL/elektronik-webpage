import ArticleDate from "@/components/articles/ArticleDate"
import ArticleThumb from "@/components/articles/ArticleThumb"
import FeaturedArticle from "@/components/articles/FeaturedArticle"
import type { NewsBlock, StrapiArticle } from "@/lib/strapi-types"
import { getArticles } from "@/lib/api"
import { MotionDiv, MotionLi } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { ArrowRight, Newspaper } from "lucide-react"
import { BrushUnderline } from "./shared/Decorations"
import Link from "next/link"
import { buttonVariants } from "../ui/button"

const LIST_LENGTH = 4

export default async function News({
  data: section,
}: {
  data?: NewsBlock | null
}) {
  const sectionId = section?.sectionId ?? "news"

  // A CMS outage should only empty this section, not break the landing page.
  const result = await getArticles(1).catch((error) => {
    console.error(error)
    return null
  })
  const [latestArticle, ...older] = result?.articles ?? []
  const list = older.slice(0, LIST_LENGTH)
  const allNews = (
    <Link
      href="/aktualnosci"
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "group gap-2 px-7 text-base"
      )}
    >
      Wszystkie aktualności
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </Link>
  )

  return (
    <section
      id={sectionId}
      className="relative w-full scroll-mt-28 py-16 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <MotionDiv
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mb-10 flex items-end justify-between gap-6 lg:mb-12"
        >
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1.5 text-sm font-semibold text-primary">
              <Newspaper className="h-4 w-4" aria-hidden="true" />Z życia szkoły
            </span>
            <h2 className="mt-5 text-[2rem] font-bold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem]">
              Aktualności ze{" "}
              <span className="relative inline-block text-primary">
                szkoły
                <BrushUnderline className="absolute -bottom-2 left-0 h-3 w-full text-cyan-400 hc:text-primary sm:h-4" />
              </span>
            </h2>
          </div>
          <div className="hidden shrink-0 sm:block">{allNews}</div>
        </MotionDiv>

        {!latestArticle && list.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-8 text-center text-muted-foreground hc:bg-background-muted">
            Brak aktualności do wyświetlenia.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {latestArticle && (
              <MotionDiv
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-7"
              >
                <FeaturedArticle data={latestArticle} />
              </MotionDiv>
            )}

            {list.length > 0 && (
              <ul className="flex flex-col divide-y divide-slate-200 hc:divide-muted-foreground/40 lg:col-span-5 lg:justify-between">
                {list.map((article, index) => (
                  <MotionLi
                    key={article.documentId}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.4, delay: 0.08 * index }}
                    className="py-2 first:pt-0 last:pb-0"
                  >
                    <ArticleRow data={article} />
                  </MotionLi>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-10 flex justify-center sm:hidden">{allNews}</div>
      </div>
    </section>
  )
}

function ArticleRow({ data }: { data: StrapiArticle }) {
  const thumb = data.image?.formats?.thumbnail?.url ?? data.image?.url

  return (
    <Link
      href={`/aktualnosci/${data.documentId}`}
      className="group -mx-3 flex items-center gap-4 rounded-2xl p-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary hc:hover:bg-background-muted sm:gap-5 lg:py-2.5"
    >
      <ArticleThumb
        src={thumb}
        alt=""
        sizes="80px"
        className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-2xl"
        imgClassName="transition-transform duration-500 group-hover:scale-110"
      />
      <div className="min-w-0 flex-1">
        <ArticleDate article={data} className="text-sm text-muted-foreground" />
        <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-lg">
          {data.title}
        </h3>
      </div>
      <ArrowRight
        aria-hidden="true"
        className="hidden h-5 w-5 shrink-0 -translate-x-2 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 sm:block"
      />
    </Link>
  )
}
