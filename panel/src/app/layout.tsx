import { cn } from "@/lib/utils"
import type { Metadata } from "next"
import { Poppins } from "next/font/google"
import "./globals.css"

const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
})

export const metadata: Metadata = {
  title: "Panel Pracownika – CKZiU Elektronik",
  description: "Panel pracowników CKZiU Elektronik w Zielonej Górze",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
    nosnippet: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      noarchive: true,
      nosnippet: true,
    },
  },
  icons: {
    icon: "/panel/logo.svg",
  },
}

export const dynamic = "force-dynamic"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pl">
      <body
        className={cn(
          poppins.className,
          "min-h-screen bg-slate-50 text-slate-900 antialiased"
        )}
      >
        {children}
      </body>
    </html>
  )
}
