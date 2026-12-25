import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Plan Lekcji - Elektronik",
  description: "Plan lekcji CKZiU Elektronik",
}

const Layout = async ({ children }: { children: React.ReactNode }) => {
  return <div className="flex min-h-dvh flex-col">{children}</div>
}

export default Layout
