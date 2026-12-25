import { cn } from "@/lib/utils"
import { ReactNode } from "react"

export default function Header({
  title,
  subtitle,
  children,
  animate = true,
}: {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
  animate?: boolean
}) {
  return (
    <header
      className={cn(
        "my-6 flex w-full flex-col items-center justify-center sm:my-8 sm:mb-4",
        animate &&
          "animate-in fade-in slide-in-from-top-24 duration-300 ease-out motion-reduce:animate-none"
      )}
    >
      <h1 className="w-full text-pretty py-4 text-center text-3xl font-extrabold text-primary sm:text-4xl lg:w-auto lg:text-6xl">
        {title}
      </h1>
      {subtitle ? (
        <div
          className={cn(
            "max-w-216 flex items-center justify-center text-pretty px-2 text-center text-base leading-relaxed text-primary-foreground sm:text-lg lg:text-xl",
            animate &&
              "animate-in fade-in fill-mode-both delay-200 duration-300 ease-out motion-reduce:animate-none"
          )}
        >
          {subtitle}
        </div>
      ) : null}
      {children}
    </header>
  )
}
