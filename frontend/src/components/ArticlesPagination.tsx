import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

/** How many page numbers are shown around the current page (from `sm` up). */
const VISIBLE_PAGES = 5

export default function ArticlesPagination({
  page,
  pageCount,
  goToId,
}: {
  page: number
  pageCount: number
  goToId?: string
}) {
  if (pageCount <= 1) return null

  const url = (target: number) =>
    `/aktualnosci?page=${target}${goToId ? `#${goToId}` : ""}`

  let start = Math.max(1, page - Math.floor(VISIBLE_PAGES / 2))
  const end = Math.min(pageCount, start + VISIBLE_PAGES - 1)
  start = Math.max(1, end - VISIBLE_PAGES + 1)

  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i)

  return (
    <Pagination>
      <PaginationContent className="flex-wrap justify-center">
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={url(page - 1)} iconOnly />
          </PaginationItem>
        )}
        {start > 1 && (
          <>
            <PaginationItem className="hidden sm:inline-block">
              <PaginationLink href={url(1)}>1</PaginationLink>
            </PaginationItem>
            {start > 2 && (
              <PaginationItem className="hidden sm:inline-block">
                <PaginationEllipsis />
              </PaginationItem>
            )}
          </>
        )}
        {pages.map((target) => (
          <PaginationItem key={target} className="hidden sm:inline-block">
            <PaginationLink href={url(target)} isActive={target === page}>
              {target}
            </PaginationLink>
          </PaginationItem>
        ))}
        {end < pageCount && (
          <>
            {end < pageCount - 1 && (
              <PaginationItem className="hidden sm:inline-block">
                <PaginationEllipsis />
              </PaginationItem>
            )}
            <PaginationItem className="hidden sm:inline-block">
              <PaginationLink href={url(pageCount)}>{pageCount}</PaginationLink>
            </PaginationItem>
          </>
        )}
        <PaginationItem className="px-4 sm:hidden">
          <p className="text-sm">
            Strona {page} z {pageCount}
          </p>
        </PaginationItem>
        {page < pageCount && (
          <PaginationItem>
            <PaginationNext href={url(page + 1)} iconOnly />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  )
}
