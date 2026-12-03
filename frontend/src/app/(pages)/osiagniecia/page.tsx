import AchieveCard from "@/components/cards/AchieveCard"
import AchieveDialog from "@/components/AchieveDialog"
import Header from "@/components/Header"
import { getAchievements } from "@/lib/api"
import { cmsMetadata } from "@/lib/metadata"
import { notFound } from "next/navigation"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import { formatDateYear, getImage } from "@/lib/utils"

interface Achievement {
  title: string
  description: string
  date: string
  createdAt: string
  image?: {
    url: string
  }
}
export const generateMetadata = () =>
  cmsMetadata(getAchievements, { title: "Elektronik - Osiągnięcia" })

export default async function Page() {
  const data: {
    achievements: Achievement[]
    heading: string
    description: string
  } = await getAchievements()

  if (!data) notFound()
  const achievements = [...(data.achievements ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  return (
    <main className="flex w-full flex-col items-center">
      <Header title={data.heading} subtitle={data.description} />
      <PageEnterAnimation className="mx-4 mt-4 flex flex-col items-center justify-center">
        {achievements.map((item) => (
          <AchieveDialog
            key={item.title}
            date={item.date ? formatDateYear(item.date) : undefined}
            description={item.description}
            name={item.title}
          >
            <AchieveCard
              name={item.title}
              src={getImage(item.image?.url, "/default/trophy.svg")}
              date={formatDateYear(item.createdAt)}
              description={item.description}
            />
          </AchieveDialog>
        ))}
      </PageEnterAnimation>
    </main>
  )
}
