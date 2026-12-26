"use client"

import { MarkdownPreview } from "@/lib/markdown-preview"
import { PANEL_API_BASE } from "@/lib/panel-client"
import {
  Bold,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pencil,
  Redo2,
  SplitSquareHorizontal,
  Table2,
  Undo2,
} from "lucide-react"
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { Button, Label } from "./ui/primitives"

const MAX_HISTORY = 50

export function MarkdownEditor({
  value,
  onChange,
  label = "Treść",
  placeholder = "Wpisz treść w formacie Markdown...",
  minHeight = 280,
}: {
  value: string
  onChange: (next: string) => void
  label?: string
  placeholder?: string
  minHeight?: number
}) {
  const textareaId = useId()
  const [mode, setMode] = useState<"edit" | "preview" | "split">("split")
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [history, setHistory] = useState<{ stack: string[]; idx: number }>(() => ({
    stack: [value],
    idx: 0,
  }))
  const lastCommittedRef = useRef<string>(value)
  const internalChangeRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (internalChangeRef.current) {
      internalChangeRef.current = false
      return
    }
    if (value !== lastCommittedRef.current) {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
        debounceRef.current = null
      }
      lastCommittedRef.current = value
      setHistory({ stack: [value], idx: 0 })
    }
  }, [value])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const pushHistory = (nextVal: string) => {
    setHistory((prev) => {
      if (prev.stack[prev.idx] === nextVal) return prev
      const sliced = prev.stack.slice(0, prev.idx + 1)
      sliced.push(nextVal)
      if (sliced.length > MAX_HISTORY) {
        sliced.shift()
      }
      return { stack: sliced, idx: sliced.length - 1 }
    })
    lastCommittedRef.current = nextVal
  }

  const commitChange = (nextVal: string, immediateHistory = false) => {
    internalChangeRef.current = true
    onChange(nextVal)
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
    if (immediateHistory) {
      pushHistory(nextVal)
    } else {
      debounceRef.current = setTimeout(() => {
        pushHistory(nextVal)
        debounceRef.current = null
      }, 500)
    }
  }

  const canUndo = history.idx > 0 || value !== history.stack[history.idx]
  const canRedo = history.idx < history.stack.length - 1

  const handleUndo = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
    if (value !== history.stack[history.idx]) {
      const target = history.stack[history.idx]
      const nextStack = history.stack.slice(0, history.idx + 1)
      nextStack.push(value)
      setHistory({ stack: nextStack, idx: history.idx })
      internalChangeRef.current = true
      lastCommittedRef.current = target
      onChange(target)
      return
    }
    if (history.idx <= 0) return
    const nextIdx = history.idx - 1
    const target = history.stack[nextIdx]
    setHistory((prev) => ({ ...prev, idx: nextIdx }))
    internalChangeRef.current = true
    lastCommittedRef.current = target
    onChange(target)
  }

  const handleRedo = () => {
    if (history.idx >= history.stack.length - 1) return
    const nextIdx = history.idx + 1
    const target = history.stack[nextIdx]
    setHistory((prev) => ({ ...prev, idx: nextIdx }))
    internalChangeRef.current = true
    lastCommittedRef.current = target
    onChange(target)
  }

  const wrapSelection = (before: string, after = "", fallback = "tekst") => {
    const el = textareaRef.current
    if (!el) {
      commitChange(`${value}${before}${fallback}${after}`, true)
      return
    }
    if (value !== history.stack[history.idx]) {
      pushHistory(value)
    }
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end) || fallback
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`
    commitChange(next, true)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(
        start + before.length,
        start + before.length + selected.length
      )
    })
  }

  const handleInlineImage = async (file: File) => {
    setUploading(true)
    setUploadError(null)
    try {
      const fd = new FormData()
      fd.append("files", file)
      const res = await fetch(`${PANEL_API_BASE}/media`, {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      })
      const json = (await res.json()) as {
        files?: Array<{ url: string; name: string }>
        error?: string
      }
      if (!res.ok || !json.files?.[0]) {
        throw new Error(json.error || "Nie udało się wgrać obrazka.")
      }
      const uploaded = json.files[0]
      const safeAlt = uploaded.name.replace(/[\[\]]/g, "")
      const safeUrl = uploaded.url.replace(/[()]/g, (ch) =>
        encodeURIComponent(ch)
      )
      wrapSelection(`\n![${safeAlt}](${safeUrl})\n`, "", "")
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Błąd wgrywania obrazka."
      )
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.ctrlKey || e.metaKey
    if (!mod || e.altKey) return
    const key = e.key.toLowerCase()
    if (key === "z" && !e.shiftKey) {
      e.preventDefault()
      handleUndo()
    } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
      e.preventDefault()
      handleRedo()
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={textareaId}>{label}</Label>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 ${mode === "edit" ? "bg-white font-medium text-slate-900 shadow-2xs" : "text-slate-600"}`}
          >
            <Pencil className="h-3.5 w-3.5" /> Edycja
          </button>
          <button
            type="button"
            onClick={() => setMode("split")}
            className={`hidden cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 md:flex ${mode === "split" ? "bg-white font-medium text-slate-900 shadow-2xs" : "text-slate-600"}`}
          >
            <SplitSquareHorizontal className="h-3.5 w-3.5" /> Podzielony
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 ${mode === "preview" ? "bg-white font-medium text-slate-900 shadow-2xs" : "text-slate-600"}`}
          >
            <Eye className="h-3.5 w-3.5" /> Podgląd
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
        {mode !== "preview" && (
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1.5">
            <Button
              size="icon"
              variant="ghost"
              title="Cofnij (Ctrl+Z)"
              disabled={!canUndo}
              onClick={handleUndo}
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Ponów (Ctrl+Y)"
              disabled={!canRedo}
              onClick={handleRedo}
            >
              <Redo2 className="h-4 w-4" />
            </Button>
            <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
            <Button
              size="icon"
              variant="ghost"
              title="Pogrubienie"
              onClick={() => wrapSelection("**", "**", "pogrubiony tekst")}
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Kursywa"
              onClick={() => wrapSelection("*", "*", "kursywa")}
            >
              <Italic className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Nagłówek H2"
              onClick={() => wrapSelection("\n## ", "\n", "Nagłówek")}
            >
              <Heading2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Nagłówek H3"
              onClick={() => wrapSelection("\n### ", "\n", "Podnagłówek")}
            >
              <Heading3 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Lista punktowana"
              onClick={() => wrapSelection("\n- ", "\n", "Element listy")}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Lista numerowana"
              onClick={() => wrapSelection("\n1. ", "\n", "Pierwszy punkt")}
            >
              <ListOrdered className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Link"
              onClick={() => wrapSelection("[", "](https://)", "tekst linku")}
            >
              <Link2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Tabela"
              onClick={() =>
                wrapSelection(
                  "\n| Kolumna 1 | Kolumna 2 |\n| --- | --- |\n| Wartość 1 | Wartość 2 |\n",
                  "",
                  ""
                )
              }
            >
              <Table2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Wstaw obrazek"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleInlineImage(file)
              }}
            />
          </div>
        )}

        <div
          className={
            mode === "split"
              ? "grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0"
              : ""
          }
        >
          {mode !== "preview" && (
            <textarea
              id={textareaId}
              ref={textareaRef}
              value={value}
              onChange={(e) => commitChange(e.target.value, false)}
              onKeyDown={handleTextareaKeyDown}
              placeholder={placeholder}
              style={{ minHeight }}
              className="w-full resize-y p-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          )}
          {mode !== "edit" && (
            <div
              style={{ minHeight }}
              className="overflow-y-auto bg-slate-50/40 p-4"
            >
              {value.trim() ? (
                <MarkdownPreview markdown={value} />
              ) : (
                <p className="text-sm text-slate-400">
                  Podgląd pojawi się tutaj po wpisaniu treści.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {uploadError && (
        <p role="alert" className="text-xs text-red-600">
          {uploadError}
        </p>
      )}
    </div>
  )
}
