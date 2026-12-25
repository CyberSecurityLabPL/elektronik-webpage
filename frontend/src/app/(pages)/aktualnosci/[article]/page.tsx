import markdownOptions from "@/components/markdown/MarkdownOptions"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { Separator } from "@/components/ui/separator"
import { getArticle } from "@/lib/api"
import { DEFAULT_OG_IMAGE, SITE_NAME, seoToMetadata } from "@/lib/metadata"
import {
  ARTICLE_AUTHOR,
  calcTimeDifference,
  formatDate,
  getDate,
  getImage,
  markdownToPlainText,
} from "@/lib/utils"
import { renderMarkdown } from "@/lib/markdown"
import { CalendarPlus, LucideIcon, PencilLine, User } from "lucide-react"
import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ article: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { article: id } = await props.params
  // `null` = no such article, `undefined` = the CMS request failed
  const article = await getArticle(id).catch(() => undefined)

  if (article === null) return { title: "Nie znaleziono artykułu" }
  if (!article) return { title: "Elektronik - Aktualności" }

  const description =
    article.description?.trim() || markdownToPlainText(article.content, 200)

  return seoToMetadata(article.seo, {
    title: article.title,
    description,
    keywords: ["artykuł", "news", "ckziu", "post", "elektronik"],
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title: article.title,
      description,
      publishedTime: getDate(article),
      images: [
        article.image?.url
          ? {
              url: getImage(article.image.url),
              width: article.image.width ?? undefined,
              height: article.image.height ?? undefined,
            }
          : DEFAULT_OG_IMAGE,
      ],
    },
  })
}

export default async function Page(props: Props) {
  const { article: id } = await props.params
  const article = await getArticle(id)

  if (!article) notFound()

  const image = article.image
  const author = ARTICLE_AUTHOR

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    image: image?.url ? getImage(image.url) : undefined,
    description: article.description || undefined,
    datePublished: getDate(article),
    dateModified: article.updatedAt,
    author: { "@type": "Organization", name: author },
  }

  return (
    <PageEnterAnimation>
      <article className="max-w-(--breakpoint-2xl) relative mx-auto mt-8 flex w-full flex-col items-center overflow-hidden 2xl:rounded-3xl">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {image?.url ? (
          <div className="aspect-5/2 sm:aspect-3/1 relative w-full">
            <Image
              className="m-0! object-contain"
              fill
              priority
              sizes="(min-width: 1536px) 1536px, 100vw"
              alt={image.alternativeText || article.title}
              src={getImage(image.url)}
            />
          </div>
        ) : (
          <div className="my-8"></div>
        )}
        <div className="relative flex w-full flex-col items-center gap-4 rounded bg-background px-6 py-8 md:px-12">
          <h1 className="no-underline! flex w-full justify-start text-left text-xl font-semibold sm:text-3xl">
            {article.title}
          </h1>
          <div className="flex w-full flex-col items-start gap-2">
            {article.customDate ? (
              <InfoLabel
                Icon={CalendarPlus}
                content={formatDate(article.customDate)}
              />
            ) : (
              <>
                <InfoLabel
                  Icon={CalendarPlus}
                  content={formatDate(article.publishedAt)}
                />
                {article.publishedAt &&
                  calcTimeDifference(article.publishedAt, article.updatedAt) >
                    10 && (
                    <InfoLabel
                      Icon={PencilLine}
                      content={formatDate(article.updatedAt)}
                    />
                  )}
              </>
            )}
            <InfoLabel Icon={User} content={author} />
          </div>

          <Separator />
        </div>
        <div className="relative w-full bg-background p-6 pt-0 md:p-12 md:pt-0">
          <div className="prose-p:text-pretty! prose prose-sm prose-blue self-start overflow-x-auto sm:prose-base lg:prose-lg xl:prose-xl 2xl:prose-2xl hc:text-foreground prose-a:hc:text-primary prose-strong:hc:text-foreground">
            {article.content
              ? renderMarkdown(article.content, markdownOptions)
              : "Pusty artykuł"}
          </div>
        </div>
      </article>
    </PageEnterAnimation>
  )
}

function InfoLabel({ Icon, content }: { Icon: LucideIcon; content: string }) {
  return (
    <div className="flex items-center justify-center gap-2 text-sm sm:text-base">
      <Icon className="size-3 text-primary sm:size-4" />
      <div>{content}</div>
    </div>
  )
}
