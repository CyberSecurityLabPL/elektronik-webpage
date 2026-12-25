"use client"

import type { SiteNavigation } from "@/lib/navigation"
import { m } from "framer-motion"
import Link from "next/link"
import { useEffect, useState } from "react"
import Logo from "./Logo"
import MobileNavigation from "./MobileNavigation"
import { Navigation } from "./Navigation"
import SiteSearch from "./SiteSearch"
import { buttonVariants } from "./ui/button"
import { ChangeThemeButton } from "./ui/themeButton"

export default function Navbar({ navigation }: { navigation: SiteNavigation }) {
  const isSmaller = useIsScrolled(20)
  const { groups, timetable, gradebook } = navigation

  return (
    // The wrapper keeps its full height when the bar shrinks, so it must not
    // swallow clicks on the content visible below the bar.
    <div className="z-100 pointer-events-none sticky top-0 h-32 w-full">
      <div
        data-smaller={isSmaller}
        className="z-100 group pointer-events-auto flex h-32 w-full items-center justify-between border-b border-black/10 bg-white transition-[height,background-color] duration-300 ease-out data-[smaller=true]:h-[86px] data-[smaller=true]:bg-white/95 hc:bg-black data-[smaller=true]:hc:bg-black"
      >
        <div className="flex items-center justify-center px-8">
          <Link href="/" aria-label="Strona główna">
            <Logo />
          </Link>
        </div>
        {/* Slightly off-centre on narrow desktops, the buttons need the room. */}
        <m.div
          className="absolute left-[45%] top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center xl:flex min-[1440px]:left-1/2"
          initial={{ opacity: 0, y: -10 }}
          animate={{
            opacity: 1,
            y: isSmaller ? -20 : 0,
            scale: isSmaller ? 0.92 : 1,
          }}
          transition={{ type: "spring", stiffness: 180, damping: 20 }}
        >
          <Navigation groups={groups} />
        </m.div>
        <div className="flex items-center justify-center px-8">
          <div className="hidden h-full items-center gap-2 xl:flex">
            <NavButtonLink button={timetable} />
            <NavButtonLink button={gradebook} />
            <SiteSearch hasShortcut />
            <ChangeThemeButton />
          </div>
          <div className="flex items-center justify-center gap-2 xl:hidden">
            <SiteSearch />
            <ChangeThemeButton />
            <MobileNavigation
              groups={groups}
              timetable={timetable}
              gradebook={gradebook}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function NavButtonLink({ button }: { button: SiteNavigation["timetable"] }) {
  return (
    <Link
      href={button.link}
      className={buttonVariants({ variant: button.type })}
      prefetch={false}
      {...(button.isExternal && {
        target: "_blank",
        rel: "noopener noreferrer",
      })}
    >
      {button.title}
    </Link>
  )
}

function useIsScrolled(threshold: number) {
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    let frame = 0

    const update = () => {
      frame = 0
      setIsScrolled(window.scrollY > threshold)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", onScroll, { passive: true })

    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
    }
  }, [threshold])

  return isScrolled
}
