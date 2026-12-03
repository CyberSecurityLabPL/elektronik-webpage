import Footer from "@/components/Footer"
import Navbar from "@/components/Navbar"
import PageWrapper from "@/components/PageWrapper"
import { getSiteNavigation } from "@/lib/navigation"

export default async function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const navigation = await getSiteNavigation()

  return (
    <PageWrapper>
      <Navbar navigation={navigation} />
      <div className="page-padding relative flex min-h-[calc(100vh-8rem)] w-full flex-col justify-start bg-background">
        {children}
      </div>
      <Footer groups={navigation.groups} />
    </PageWrapper>
  )
}
