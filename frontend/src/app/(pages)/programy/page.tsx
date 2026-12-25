import type { StrapiCourse } from "@/lib/strapi-types"
import FileCard from "@/components/cards/FileCard"
import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { Separator } from "@/components/ui/separator"
import { getCoursesPage } from "@/lib/api"
import { cmsMetadata } from "@/lib/metadata"
import { notFound } from "next/navigation"

export const generateMetadata = () =>
  cmsMetadata(getCoursesPage, { title: "Elektronik - Programy nauczania" })

export default async function Page() {
  const data = await getCoursesPage()

  if (!data) notFound()

  return (
    <main className="flex w-full flex-col items-center">
      <Header
        title={data.heading ?? "Programy nauczania"}
        subtitle={data.description}
      />
      <PageEnterAnimation className="flex flex-col items-center">
        <div className="flex w-full flex-col items-center justify-center gap-16 px-2">
          {data.course_groups?.map((courseGroup) => (
            <CourseGroup
              key={courseGroup.id}
              title={courseGroup.title}
              cards={courseGroup.courses}
            />
          ))}
        </div>
      </PageEnterAnimation>
    </main>
  )
}

function CourseGroup({
  title,
  cards,
}: {
  title?: string | null
  cards?: StrapiCourse[]
}) {
  return (
    <div className="flex flex-col justify-center gap-6 sm:w-full">
      <div className="space-y-4">
        <div className="flex items-center text-pretty text-left text-base font-bold leading-tight sm:text-lg sm:leading-normal lg:text-2xl">
          {title}
        </div>
        <Separator />
      </div>

      <div className="flex flex-col justify-center gap-2">
        {cards?.length ? (
          cards.map(({ file, ...card }) =>
            file?.url ? (
              <FileCard
                key={card.id}
                name={card.name || file.name}
                fileType={file.ext}
                url={file.url}
              />
            ) : null
          )
        ) : (
          <div>Brak plików</div>
        )}
      </div>
    </div>
  )
}
