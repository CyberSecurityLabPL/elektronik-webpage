import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import BookCard from "@/components/cards/BookCard"
import { getBooks } from "@/lib/api"
import { getImage } from "@/lib/utils"
import { cmsMetadata } from "@/lib/metadata"
import { notFound } from "next/navigation"

export const generateMetadata = () =>
  cmsMetadata(getBooks, { title: "Elektronik - Podręczniki" })

export default async function Page() {
  const data = await getBooks()

  if (!data) notFound()

  return (
    <main className="flex w-full flex-col items-center">
      <Header
        title={data.heading ?? "Podręczniki"}
        subtitle={data.description}
      />
      <PageEnterAnimation className="flex flex-col items-center">
        {data.book_groups?.length ? (
          data.book_groups.map((group: any) => (
            <div
              className="my-2 flex w-full flex-col items-center justify-center"
              key={group.title}
            >
              <div className="flex w-full justify-center p-2 text-center text-xl font-semibold sm:justify-start lg:text-3xl">
                {group.title}
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                {group.books?.map((book: any, i: number) => (
                  <BookCard
                    key={book.title + i}
                    src={getImage(book.image?.url)}
                    subject={book.subject}
                    title={book.title}
                    dist={book.distributor}
                    url={book.url ?? "#"}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div>Nie znaleziono żadnych podręczników</div>
        )}
      </PageEnterAnimation>
    </main>
  )
}
