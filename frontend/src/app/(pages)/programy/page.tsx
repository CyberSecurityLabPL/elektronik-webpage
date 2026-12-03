import CourseCard from "@/components/cards/CourseCard"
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
          {data.course_groups?.map((courseGroup: any) => (
            <CourseGroup
              key={courseGroup.title}
              title={courseGroup.title}
              cards={courseGroup.courses}
            />
          ))}
        </div>
      </PageEnterAnimation>
    </main>
  )
}

function CourseGroup({ title, cards }: { title: string; cards: any }) {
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
          cards
            .filter((card: any) => card.file?.url)
            .map((card: any) => (
              <CourseCard
                key={card.name}
                name={card.name}
                fileType={card.file.ext}
                url={card.file.url}
              />
            ))
        ) : (
          <div>Brak plików</div>
        )}
      </div>
    </div>
  )
}
