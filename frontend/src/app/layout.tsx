import AlertBar from "@/components/AlertBar"
import Providers from "@/components/Providers"
import { getHotAlert } from "@/lib/api"
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/metadata"
import { cn } from "@/lib/utils"
import type { Metadata } from "next"
import { Poppins } from "next/font/google"
import "./globals.css"

const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  // latin-ext contains the Polish diacritics (ą, ę, ł, ś, ż, …)
  subsets: ["latin", "latin-ext"],
})

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: SITE_NAME,
  description:
    "ZSEiS Elektronik – technikum z przyszłością. Oferujemy kierunki techniczne: informatyka, programowanie, elektronika, mechanika pojazdowa i więcej. Dołącz do nas i rozwijaj pasje!",
  icons: { icon: "/assets/logo/logo_blue.svg" },
  openGraph: {
    siteName: SITE_NAME,
    locale: "pl_PL",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
}

// Pages are rendered per request (the CMS is not reachable during
// `next build`), but CMS responses are cached – see `lib/api.ts`.
export const dynamic = "force-dynamic"

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const alert = await getHotAlert()

  return (
    <html lang="pl" suppressHydrationWarning>
      <body className={cn(poppins.className, "antialiased")}>
        <Providers>
          <div className="mx-auto max-w-[1920px]">
            {alert && <AlertBar data={alert} />}
            {children}
          </div>
        </Providers>
      </body>
    </html>
  )
}
