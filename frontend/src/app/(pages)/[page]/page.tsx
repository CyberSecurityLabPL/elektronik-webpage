import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { getPage } from "@/lib/api"
import { seoToMetadata } from "@/lib/metadata"
import { renderMarkdown } from "@/lib/markdown"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ page: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page: slug } = await props.params
  const page = await getPage(slug).catch(() => null)

  if (!page) return { title: "Elektronik - Nie znaleziono strony" }

  return seoToMetadata(page.seo, {
    title: page.heading ?? "Elektronik",
    description: page.description,
  })
}

export default async function Page(props: Props) {
  const { page: slug } = await props.params
  const page = await getPage(slug)

  if (!page?.content) notFound()

  return (
    <main className="flex w-full flex-col items-center">
      <Header title={page.heading ?? ""} subtitle={page.description} />
      <PageEnterAnimation className="shadow-xs flex w-full items-center justify-center rounded-sm bg-background p-2 text-xs sm:text-base">
        <div className="prose w-full overflow-hidden p-4 hc:text-foreground prose-headings:hc:text-foreground prose-a:hc:text-primary prose-strong:hc:text-foreground">
          {renderMarkdown(page.content)}
        </div>
      </PageEnterAnimation>
    </main>
  )
}
