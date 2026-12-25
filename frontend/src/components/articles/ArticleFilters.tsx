"use client"

import {
  articlesUrl,
  type ArticleFilters as Filters,
} from "@/lib/article-search"
import { ChevronDown, LoaderCircle, Search, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"

const TYPING_DELAY = 350

const fieldClass =
  "h-12 w-full rounded-xl border bg-background text-base transition-colors placeholder:text-muted-foreground hover:border-primary focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-primary hc:border-white/40"

/**
 * Search and year filter of the news list. The state lives in the address, so
 * results can be shared and survive going back from an article. Without
 * JavaScript it is a regular form.
 */
export default function ArticleFilters({
  query,
  year,
  years,
}: Filters & { years: string[] }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(query)
  /** The query that was requested last. */
  const [requested, setRequested] = useState(query)

  // The address was changed by something else, e.g. a link clearing filters.
  const [lastQuery, setLastQuery] = useState(query)
  if (query !== lastQuery) {
    setLastQuery(query)
    if (query !== requested) {
      setRequested(query)
      setValue(query)
    }
  }

  const search = (nextQuery: string, nextYear = year) => {
    const query = nextQuery.trim()
    setRequested(query)
    startTransition(() =>
      router.replace(articlesUrl({ query, year: nextYear }), { scroll: false })
    )
  }

  const onTypingEnd = useRef(search)
  useEffect(() => {
    onTypingEnd.current = search
  })
  useEffect(() => {
    if (value.trim() === requested) return
    const timeout = setTimeout(() => onTypingEnd.current(value), TYPING_DELAY)
    return () => clearTimeout(timeout)
  }, [value, requested])

  return (
    <form
      role="search"
      aria-label="Aktualności"
      action="/aktualnosci"
      onSubmit={(event) => {
        event.preventDefault()
        search(value)
        // Hides the on-screen keyboard, so the results are visible.
        input.current?.blur()
      }}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <div className="relative grow">
        {isPending ? (
          <LoaderCircle
            className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 animate-spin text-primary"
            aria-hidden
          />
        ) : (
          <Search
            className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-muted-foreground"
            aria-hidden
          />
        )}
        <input
          ref={input}
          type="text"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Szukaj w aktualnościach…"
          aria-label="Szukaj w aktualnościach"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={100}
          className={`${fieldClass} px-12`}
        />
        {value && (
          <button
            type="button"
            aria-label="Wyczyść wyszukiwanie"
            onClick={() => {
              setValue("")
              search("")
              input.current?.focus()
            }}
            className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>
      {years.length > 0 && (
        <div className="relative shrink-0 sm:w-48">
          <select
            name="rok"
            aria-label="Rok"
            value={year}
            onChange={(event) => search(value, event.target.value)}
            className={`${fieldClass} cursor-pointer appearance-none pl-4 pr-10`}
          >
            <option value="">Wszystkie lata</option>
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3.5 top-3.5 h-5 w-5 text-muted-foreground"
            aria-hidden
          />
        </div>
      )}
    </form>
  )
}
