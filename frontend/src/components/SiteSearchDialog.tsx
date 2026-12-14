"use client"

import { Command, CommandGroup, CommandItem } from "@/components/ui/command"
import {
  PaletteClose,
  PaletteDialog,
  PaletteInput,
} from "@/components/ui/palette"
import { searchPages, type SearchPage } from "@/lib/site-search"
import { CommandList } from "cmdk"
import { ChevronRight, ExternalLink } from "lucide-react"
import { useRouter } from "next/navigation"
import { useDeferredValue, useEffect, useMemo, useState } from "react"

/** Shown before anything is typed. */
const SUGGESTED = [
  "/plan",
  "/zastepstwa",
  "/aktualnosci",
  "/nabor",
  "/dokumenty",
  "/kontakt",
]

let request: Promise<SearchPage[]> | null = null

/** Downloaded once per visit; a failed request is repeated on next open. */
function loadPages() {
  request ??= fetch("/api/search")
    .then((res) => {
      if (!res.ok) throw new Error(`Search index responded ${res.status}`)
      return res.json() as Promise<SearchPage[]>
    })
    .catch((error) => {
      request = null
      throw error
    })
  return request
}

export default function SiteSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <PaletteDialog
      title="Szukaj na stronie"
      open={open}
      onOpenChange={onOpenChange}
      // Typing is the only thing to do here, also on phones.
      focusInputOnTouch
    >
      <SearchPanel onClose={() => onOpenChange(false)} />
    </PaletteDialog>
  )
}

/** Mounted only while the dialog is open, so every search starts empty. */
function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [pages, setPages] = useState<SearchPage[] | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const [query, setQuery] = useState("")
  const deferredQuery = useDeferredValue(query.trim())

  useEffect(() => {
    let isActive = true
    loadPages().then(
      (pages) => isActive && setPages(pages),
      (error) => {
        console.error(error)
        if (isActive) setHasFailed(true)
      }
    )
    return () => {
      isActive = false
    }
  }, [])

  const results = useMemo(
    () => (pages ? searchPages(pages, deferredQuery) : []),
    [pages, deferredQuery]
  )
  const suggested = SUGGESTED.flatMap(
    (href) => pages?.find((page) => page.href === href) ?? []
  )

  const openPage = (page: SearchPage) => {
    onClose()
    if (page.isExternal) window.open(page.href, "_blank", "noopener")
    else router.push(page.href)
  }

  const renderPage = (page: SearchPage, text: string) => (
    <CommandItem
      key={page.href}
      value={page.href}
      onSelect={() => openPage(page)}
      className="cursor-pointer gap-3 rounded-xl px-3 py-2.5"
    >
      <span className="min-w-0 grow">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-base font-medium">{page.title}</span>
          {page.group && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {page.group}
            </span>
          )}
        </span>
        {text && (
          <span className="line-clamp-2 text-sm text-muted-foreground">
            {text}
          </span>
        )}
      </span>
      {page.isExternal ? (
        <ExternalLink
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-label="otwiera się w nowej karcie"
        />
      ) : (
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
    </CommandItem>
  )

  return (
    <Command
      shouldFilter={false}
      label="Szukaj na stronie"
      className="min-h-0 rounded-none bg-transparent"
    >
      <PaletteInput
        value={query}
        onValueChange={setQuery}
        placeholder="Czego szukasz?"
        enterKeyHint="go"
      >
        <PaletteClose />
      </PaletteInput>
      <CommandList className="min-h-0 grow overflow-y-auto overscroll-contain p-2">
        {hasFailed ? (
          <Message>Wyszukiwarka chwilowo nie działa. Spróbuj później.</Message>
        ) : !pages ? (
          <Message>Wczytywanie…</Message>
        ) : !deferredQuery ? (
          <CommandGroup heading="Najczęściej szukane" className="p-0">
            {suggested.map((page) => renderPage(page, page.description))}
          </CommandGroup>
        ) : results.length ? (
          results.map((page) =>
            renderPage(page, page.snippet ?? page.description)
          )
        ) : (
          <Message>Nic nie znaleziono dla „{deferredQuery}”.</Message>
        )}
      </CommandList>
    </Command>
  )
}

const Message = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="px-4 py-10 text-center text-muted-foreground">
    {children}
  </p>
)
