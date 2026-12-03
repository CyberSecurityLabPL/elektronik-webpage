import StudentCard from "@/components/cards/StudentCard"
import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { getGraduates } from "@/lib/api"
import { getImage } from "@/lib/utils"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Elektronik - Absolwenci",
  description: "Poznaj najwybitniejszych absolwentów naszej szkoły.",
}

export default async function Page() {
  const data = await getGraduates()

  if (!data) notFound()

  return (
    <main className="flex w-full flex-col items-center">
      <Header
        title={data.heading ?? "Nasi Najlepsi"}
        subtitle={
          data.description ??
          "Poznaj najwybitniejszych absolwentów naszej szkoły"
        }
      />
      <PageEnterAnimation className="flex w-full max-w-3xl flex-col flex-wrap items-center justify-center gap-4 pt-8">
        {data.graduates?.map((item: any, index: number) => (
          <StudentCard
            key={item.id}
            name={item.fullname}
            yearClass={item.graduateYear}
            src={getImage(item.image?.[0]?.url, "/default/avatarFemale.svg")}
            achievements={item.achievements}
            hobby={item.hobby}
            priority={index === 0}
          />
        ))}
      </PageEnterAnimation>
    </main>
  )
}
