"use client"
import { LazyMotion, MotionConfig } from "framer-motion"
import ScrollBarProvider from "./ScrollBarProvider"
import { ThemeProvider } from "./providers/theme-provider"

const loadFeatures = () =>
  import("@/lib/motion-features").then((mod) => mod.default)

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute={"class"}
      defaultTheme="light"
      enableSystem={false}
      themes={["light", "high-contrast"]}
    >
      {/* "user": honour the OS "reduce motion" setting – framer-motion
            then skips transform/layout animations and keeps only fades */}
      <MotionConfig reducedMotion="user">
        {/* `m.*` components + lazily loaded features instead of `motion.*`,
            which would bundle the whole engine into every page.
            `strict` throws if a `motion.*` component sneaks back in. */}
        <LazyMotion features={loadFeatures} strict>
          <ScrollBarProvider>{children}</ScrollBarProvider>
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  )
}
