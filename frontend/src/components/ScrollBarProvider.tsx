"use client"

import { useTheme } from "next-themes"
import { useEffect } from "react"

interface RGBColor {
  r: number
  g: number
  b: number
}

const THEME_COLORS: Record<string, { start: RGBColor; end: RGBColor }> = {
  light: {
    start: { r: 49, g: 49, b: 241 }, // blue
    end: { r: 38, g: 39, b: 39 }, // dark grey (footer)
  },
  "high-contrast": {
    start: { r: 0, g: 255, b: 234 }, // turquoise
    end: { r: 38, g: 39, b: 39 },
  },
}

/**
 * Fades the page scrollbar from the theme colour into the footer colour
 * when the visitor reaches the bottom of the page.
 */
export default function ScrollBarProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const colors = THEME_COLORS[resolvedTheme ?? ""] ?? THEME_COLORS.light
    const style = document.body.style
    let frame = 0

    const update = () => {
      frame = 0
      const { scrollY, innerHeight } = window
      const scrollHeight = document.body.scrollHeight
      const fadeArea = 800

      const progress =
        Math.round(
          (Math.max(scrollY - scrollHeight + fadeArea + innerHeight, 0) /
            fadeArea) *
            100
        ) / 100
      const color = mix(colors.start, colors.end, Math.min(progress, 1))

      const border =
        scrollY === 0
          ? "0 0 0 10px"
          : scrollY + innerHeight >= scrollHeight
            ? "10px 0 0 0"
            : "10px 0 0 10px"

      style.setProperty("--scroll-border", border)
      style.setProperty(
        "--scroll-thumb",
        `rgb(${color.r}, ${color.g}, ${color.b})`
      )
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
  }, [resolvedTheme])

  return <>{children}</>
}

function mix(start: RGBColor, end: RGBColor, amount: number): RGBColor {
  return {
    r: Math.round(start.r + (end.r - start.r) * amount),
    g: Math.round(start.g + (end.g - start.g) * amount),
    b: Math.round(start.b + (end.b - start.b) * amount),
  }
}
