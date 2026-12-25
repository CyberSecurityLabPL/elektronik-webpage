"use client"

import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { Button } from "./ui/button"

const loadDialog = () => import("./SiteSearchDialog")
const SiteSearchDialog = dynamic(loadDialog, { ssr: false })

/**
 * Button that opens the site search. `hasShortcut` should be set for one
 * instance on the page, it also listens for Ctrl+K and "/".
 */
export default function SiteSearch({
  variant = "icon",
  hasShortcut = false,
  className,
}: {
  variant?: "icon" | "wide"
  hasShortcut?: boolean
  className?: string
}) {
  const [isOpen, setIsOpen] = useState(false)
  // Stays mounted after the first use, so the closing animation can finish.
  const [wasOpened, setWasOpened] = useState(false)

  const open = () => {
    setWasOpened(true)
    setIsOpen(true)
  }

  useEffect(() => {
    if (!hasShortcut) return

    const onKeyDown = (event: KeyboardEvent) => {
      const isCtrlK =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k"
      const isSlash = event.key === "/" && !isTyping(event.target)
      if (!isCtrlK && !isSlash) return

      event.preventDefault()
      setWasOpened(true)
      setIsOpen(true)
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [hasShortcut])

  return (
    <>
      <Button
        variant="outline"
        size={variant === "icon" ? "icon" : "lg"}
        aria-haspopup="dialog"
        title={hasShortcut ? "Szukaj (Ctrl+K)" : undefined}
        onClick={open}
        onPointerEnter={loadDialog}
        onFocus={loadDialog}
        className={cn("shrink-0", className)}
      >
        <Search
          className={
            variant === "icon" ? "h-[1.2rem] w-[1.2rem]" : "mr-2 h-5 w-5"
          }
          aria-hidden
        />
        <span className={cn(variant === "icon" && "sr-only")}>
          Szukaj na stronie
        </span>
      </Button>
      {wasOpened && <SiteSearchDialog open={isOpen} onOpenChange={setIsOpen} />}
    </>
  )
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
