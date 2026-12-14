"use client"

import { cn } from "@/lib/utils"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { Command as CommandPrimitive } from "cmdk"
import { Search, X } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { DialogOverlay } from "./dialog"

/**
 * Dialog for searching and picking from a list: full screen on phones,
 * a panel near the top of the window on larger screens.
 */
export function PaletteDialog({
  title,
  open,
  onOpenChange,
  focusInputOnTouch = false,
  children,
}: {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Opens the on-screen keyboard right away. */
  focusInputOnTouch?: boolean
  children: ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // On touch screens the keyboard would cover half of the list.
            if (focusInputOnTouch) return
            if (window.matchMedia("(pointer: coarse)").matches) {
              event.preventDefault()
              ;(event.currentTarget as HTMLElement).focus()
            }
          }}
          className="outline-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 fixed inset-0 z-50 flex flex-col bg-background text-foreground sm:inset-x-4 sm:bottom-auto sm:top-[10vh] sm:mx-auto sm:max-h-[80vh] sm:max-w-2xl sm:rounded-2xl sm:border sm:shadow-2xl"
        >
          <DialogPrimitive.Title className="sr-only">
            {title}
          </DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export const PaletteClose = () => (
  <DialogPrimitive.Close className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-background-muted hover:text-foreground">
    <X className="h-5 w-5" aria-hidden />
    <span className="sr-only">Zamknij</span>
  </DialogPrimitive.Close>
)

export function PaletteInput({
  className,
  children,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-3 border-b px-4 hc:border-white/40",
        className
      )}
    >
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      {/* 16px – iOS zooms the page in on smaller inputs. */}
      <CommandPrimitive.Input
        className="outline-hidden h-14 min-w-0 grow bg-transparent text-base placeholder:text-muted-foreground"
        {...props}
      />
      {children}
    </div>
  )
}
