import { cn } from "@/lib/utils"
import { ReactNode } from "react"

/** Fades the page content in. Pure CSS, so it works in server components. */
const PageEnterAnimation = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => (
  <div
    className={cn(
      "animate-in fade-in fill-mode-both delay-200 duration-300 ease-out motion-reduce:animate-none",
      className
    )}
  >
    {children}
  </div>
)

export default PageEnterAnimation
