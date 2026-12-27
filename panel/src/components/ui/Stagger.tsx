"use client"

import { cn } from "@/lib/utils"
import {
  useEffect,
  useState,
  type CSSProperties,
  type HTMLAttributes,
} from "react"

const ENTER_MS = 700

/**
 * Dzieci elementu z tą klasą wjeżdżają kolejno przy pierwszym pokazaniu. Klasa potem
 * znika, bo przestawienie elementu w DOM uruchomiłoby animację od nowa.
 */
export function useStagger(): string {
  const [entering, setEntering] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setEntering(false), ENTER_MS)
    return () => clearTimeout(t)
  }, [])

  return entering ? "stagger" : ""
}

/** Nowy `key` odtwarza wejście, `from` przesuwa start o podaną liczbę kroków. */
export function Stagger({
  as: Tag = "div",
  from = 0,
  className,
  ...props
}: HTMLAttributes<HTMLElement> & {
  as?: "div" | "ul" | "ol"
  from?: number
}) {
  const stagger = useStagger()
  return (
    <Tag
      className={cn(stagger, className)}
      style={from ? ({ "--stagger-from": from } as CSSProperties) : undefined}
      {...props}
    />
  )
}
