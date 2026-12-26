"use client"

import { cn } from "@/lib/utils"
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react"
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react"

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger"
  size?: "sm" | "md" | "lg" | "icon"
}) {
  const ariaLabel =
    props["aria-label"] ?? (size === "icon" ? props.title : undefined)
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" &&
          "bg-brand text-white hover:bg-brand-hover shadow-xs",
        variant === "secondary" &&
          "bg-slate-100 text-slate-900 hover:bg-slate-200",
        variant === "outline" &&
          "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
        variant === "ghost" && "text-slate-700 hover:bg-slate-100",
        variant === "danger" &&
          "bg-red-600 text-white hover:bg-red-700 shadow-xs",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-11 px-5 text-base",
        size === "icon" && "h-8 w-8 p-0",
        className
      )}
      {...props}
    />
  )
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-slate-100",
        className
      )}
      {...props}
    />
  )
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-slate-100",
        className
      )}
      {...props}
    />
  )
}

export function Label({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("block text-sm font-medium text-slate-700", className)}
      {...props}
    />
  )
}

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 bg-white shadow-2xs",
        className
      )}
      {...props}
    />
  )
}

export function Badge({
  className,
  variant = "default",
  children,
}: {
  className?: string
  variant?: "default" | "success" | "warning" | "info" | "danger"
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variant === "default" && "bg-slate-100 text-slate-700",
        variant === "success" && "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
        variant === "warning" && "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
        variant === "info" && "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
        variant === "danger" && "bg-red-50 text-red-700 ring-1 ring-red-200",
        className
      )}
    >
      {children}
    </span>
  )
}

export function AlertBanner({
  variant = "info",
  children,
  className,
}: {
  variant?: "info" | "success" | "warning" | "error"
  children: ReactNode
  className?: string
}) {
  const Icon =
    variant === "success"
      ? CheckCircle2
      : variant === "error" || variant === "warning"
        ? AlertCircle
        : Info
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm",
        variant === "info" && "border-blue-200 bg-blue-50 text-blue-900",
        variant === "success" &&
          "border-emerald-200 bg-emerald-50 text-emerald-900",
        variant === "warning" &&
          "border-amber-200 bg-amber-50 text-amber-900",
        variant === "error" && "border-red-200 bg-red-50 text-red-900",
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{children}</div>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-2xl",
  persistent = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  maxWidth?: string
  /** Formularze: zamyka tylko przycisk, żeby klik obok nie skasował wpisanych danych. */
  persistent?: boolean
}) {
  const titleId = useId()
  const pressedBackdropRef = useRef(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !persistent) onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onClose, persistent])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        pressedBackdropRef.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // Zaznaczanie tekstu zakończone poza oknem też wywołuje klik w tło.
        const onBackdrop =
          e.target === e.currentTarget && pressedBackdropRef.current
        if (onBackdrop && !persistent) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex max-h-[90vh] w-full flex-col rounded-xl bg-white shadow-xl",
          maxWidth
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id={titleId} className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Zamknij okno"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}
