import FileCard from "@/components/cards/FileCard"
import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { getDocuments } from "@/lib/api"
import { cmsMetadata } from "@/lib/metadata"
import { notFound } from "next/navigation"
import { ReactNode } from "react"

export const generateMetadata = () =>
  cmsMetadata(getDocuments, { title: "Elektronik - Dokumenty" })

export default async function DocumentsPage() {
  const data = await getDocuments()

  if (!data) notFound()

  return (
    <main className="flex w-full flex-col items-center">
      <Header title={data.heading ?? "Dokumenty"} />
      <PageEnterAnimation className="flex w-full flex-col items-center justify-center">
        {data.document_groups?.map((item: any) => (
          <FileGroup key={item.title} title={item.title ?? "Dokumenty"}>
            {item.documents
              ?.filter((document: any) => document.file?.url)
              .map((document: any) => (
                <FileCard
                  key={document.file.url}
                  name={document.name || document.file.name}
                  date={document.date || document.createdAt}
                  fileType={document.file.ext}
                  url={document.file.url}
                />
              ))}
          </FileGroup>
        ))}
      </PageEnterAnimation>
    </main>
  )
}

function FileGroup({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <div className="mb-16 flex w-full flex-col justify-center">
      <div className="flex w-full justify-center text-left text-2xl font-semibold text-slate-500 hc:text-primary md:justify-start md:px-16">
        {title}
      </div>
      <div className="mt-4 flex w-full items-center justify-center">
        <div className="grid w-full gap-4 sm:grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {children}
        </div>
      </div>
    </div>
  )
}
