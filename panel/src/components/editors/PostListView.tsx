"use client"

import { OwnPostsNotice, PAGE_INTRO, PageHeader } from "@/components/PageHeader"
import { CountBadgeBone, PostListSkeleton } from "@/components/skeletons"
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
} from "@/components/ui/primitives"
import { Stagger } from "@/components/ui/Stagger"
import {
  formatPolishDate,
  formatUpdatedBy,
  getPublishBadgeInfo,
  panelAssetUrl,
  panelFetch,
  type StrapiEditorRef,
} from "@/lib/panel-client"
import type { CrudPerms } from "@/lib/permissions"
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"

interface PostRow {
  documentId: string
  title: string
  description?: string
  customDate?: string
  updatedAt?: string
  updatedBy?: StrapiEditorRef | null
  createdBy?: StrapiEditorRef | null
  publishedAt?: string | null
  status?: string
  image?: {
    url?: string
    formats?: { thumbnail?: { url?: string }; small?: { url?: string } }
  } | null
}

function getPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: Array<number | "..."> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push("...")
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push("...")
  pages.push(total)
  return pages
}

export function PostListView({
  kind,
  perms,
}: {
  kind: "article" | "announcement"
  perms: CrudPerms
}) {
  const isArticle = kind === "article"
  const uid = isArticle ? "api::article.article" : "api::announcement.announcement"
  const baseRoute = isArticle ? "/aktualnosci" : "/ogloszenia"

  const [rows, setRows] = useState<PostRow[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [pageCount, setPageCount] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState("")
  const [statusFilter, setStatusFilter] = useState<"" | "draft" | "published">(
    ""
  )
  const [loading, setLoading] = useState(true)
  /** Który widok listy jest na ekranie; zmiana odtwarza animację wejścia. */
  const [listKey, setListKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadSeqRef = useRef(0)
  const load = useCallback(async () => {
    const reqId = ++loadSeqRef.current
    setLoading(true)
    setError(null)
    try {
      const sp = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sort: isArticle ? "customDate:DESC" : "updatedAt:DESC",
      })
      if (q.trim()) sp.set("q", q.trim())
      if (statusFilter) sp.set("status", statusFilter)
      const res = await panelFetch<{
        results: PostRow[]
        pagination: { pageCount: number; total: number }
      }>(`/cm/${uid}?${sp.toString()}`)
      if (reqId !== loadSeqRef.current) return
      setRows(res.results ?? [])
      setPageCount(res.pagination?.pageCount ?? 1)
      setTotal(res.pagination?.total ?? 0)
      setListKey(`${page}|${pageSize}|${statusFilter}`)
      // Po usunięciu ostatniego wpisu na stronie wróć do ostatniej istniejącej.
      if (page > 1 && !res.results?.length) {
        setPage(Math.max(1, res.pagination?.pageCount ?? 1))
      }
    } catch (err) {
      if (reqId !== loadSeqRef.current) return
      setError(err instanceof Error ? err.message : "Błąd ładowania listy.")
    } finally {
      if (reqId === loadSeqRef.current) setLoading(false)
    }
  }, [isArticle, page, pageSize, q, statusFilter, uid])

  useEffect(() => {
    const t = setTimeout(() => {
      void load()
    }, 150)
    return () => clearTimeout(t)
  }, [load])

  const handleDelete = async (doc: PostRow) => {
    if (!confirm(`Czy na pewno usunąć wpis „${doc.title}”?`)) return
    try {
      await panelFetch(`/cm/${uid}/${doc.documentId}`, { method: "DELETE" })
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się usunąć.")
    }
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(total, page * pageSize)

  return (
    <div className="space-y-5">
      <PageHeader
        {...PAGE_INTRO[isArticle ? "aktualnosci" : "ogloszenia"]}
        badges={
          <>
            {listKey === null ? (
              <CountBadgeBone />
            ) : (
              <Badge variant="info">{total}</Badge>
            )}
            {!isArticle && (
              <Badge variant="default">
                Widoczne w aplikacji / dla Samorządu
              </Badge>
            )}
          </>
        }
        actions={
          perms.create && (
            <Link
              href={`${baseRoute}/nowy`}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-white shadow-xs transition hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              {isArticle ? "Nowa aktualność" : "Nowe ogłoszenie"}
            </Link>
          )
        }
      />

      {perms.isCreatorOnly && (
        <OwnPostsNotice where="lista" />
      )}

      {/* Search, status filter, and page size */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => {
                setPage(1)
                setQ(e.target.value)
              }}
              placeholder="Szukaj po tytule lub treści..."
              className="pl-9"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            {(
              [
                ["", "Wszystkie"],
                ["published", "Opublikowane"],
                ["draft", "Szkice"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setPage(1)
                  setStatusFilter(val)
                }}
                className={`cursor-pointer rounded-md px-3 py-1.5 transition ${
                  statusFilter === val
                    ? "bg-white font-semibold text-brand shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            aria-label="Liczba wpisów na stronę"
            value={pageSize}
            onChange={(e) => {
              setPage(1)
              setPageSize(Number(e.target.value))
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value={20}>20 na stronę</option>
            <option value={50}>50 na stronę</option>
            <option value={100}>100 na stronę</option>
          </select>
        </div>
      </Card>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {loading && rows.length === 0 ? (
        <PostListSkeleton canDelete={perms.delete} />
      ) : rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Brak wpisów spełniających kryteria.
        </Card>
      ) : (
        <Stagger
          key={listKey}
          aria-busy={loading}
          className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}
        >
          {rows.map((row) => {
            const thumb =
              row.image?.formats?.small?.url ||
              row.image?.formats?.thumbnail?.url ||
              row.image?.url
            const badge = getPublishBadgeInfo(row, isArticle ? "m" : "n")
            const editor = formatUpdatedBy(row)

            return (
              <Card
                key={row.documentId}
                className="flex flex-col gap-4 p-4 transition hover:border-brand/40 hover:shadow-sm sm:flex-row sm:items-center"
              >
                <Link
                  href={`${baseRoute}/${row.documentId}`}
                  className="shrink-0"
                >
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={panelAssetUrl(thumb)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-36 w-full rounded-lg border border-slate-200 bg-slate-100 object-cover sm:h-20 sm:w-28"
                    />
                  ) : (
                    <div className="flex h-20 w-28 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-300">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`${baseRoute}/${row.documentId}`}
                      className="truncate text-base font-semibold text-slate-900 hover:text-brand"
                    >
                      {row.title}
                    </Link>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>

                  {row.description?.trim() && (
                    <p className="line-clamp-2 text-xs text-slate-600">
                      {row.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatPolishDate(row.customDate || row.updatedAt)}
                    </span>
                    {editor && (
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5" />
                        Ostatnia zmiana: {editor}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-1.5 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <Link
                    href={`${baseRoute}/${row.documentId}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition hover:border-brand hover:text-brand"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edytuj
                  </Link>
                  {perms.delete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Usuń wpis"
                      onClick={() => void handleDelete(row)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </Stagger>
      )}

      {/* Numbered pagination */}
      {total > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600">
          <span>
            Wyświetlanie <strong>{rangeStart}–{rangeEnd}</strong> z{" "}
            <strong>{total}</strong>
          </span>

          {pageCount > 1 && (
            <nav
              aria-label="Paginacja"
              className="flex flex-wrap items-center gap-1"
            >
              <Button
                size="icon"
                variant="outline"
                title="Pierwsza strona"
                disabled={page <= 1}
                onClick={() => setPage(1)}
              >
                <ChevronsLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                title="Poprzednia strona"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>

              {getPageNumbers(page, pageCount).map((item, idx) =>
                item === "..." ? (
                  <span
                    key={`dots-${idx}`}
                    className="px-1.5 text-slate-400 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    aria-current={item === page ? "page" : undefined}
                    onClick={() => setPage(item)}
                    className={`h-8 min-w-8 cursor-pointer rounded-lg px-2 text-xs font-medium transition ${
                      item === page
                        ? "bg-brand text-white shadow-2xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <Button
                size="icon"
                variant="outline"
                title="Następna strona"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                title="Ostatnia strona"
                disabled={page >= pageCount}
                onClick={() => setPage(pageCount)}
              >
                <ChevronsRight className="h-3.5 w-3.5" />
              </Button>
            </nav>
          )}
        </Card>
      )}
    </div>
  )
}
