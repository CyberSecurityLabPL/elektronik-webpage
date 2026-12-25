"use client"

import { X } from "lucide-react"
import { useState, useSyncExternalStore } from "react"

const STORAGE_KEY = "alertbar_dismissed"

/**
 * Site-wide announcement from Strapi (`hot-alert`).
 * Dismissing it hides this version of the alert – once the alert is edited
 * in the CMS (`updatedAt` changes) it is shown again.
 *
 * The bar is rendered open on the server, because most visitors haven't
 * dismissed it; hiding it afterwards avoids shifting the whole page down.
 */
export default function AlertBar({
  data,
}: {
  data: { alert?: string | null; updatedAt?: string }
}) {
  const version = data.updatedAt ?? ""
  const [dismissedNow, setDismissedNow] = useState(false)
  // `null` on the server, so the first render always shows the bar.
  const dismissedVersion = useSyncExternalStore(
    subscribe,
    readDismissedVersion,
    () => null
  )

  const dismiss = () => {
    setDismissedNow(true)
    try {
      localStorage.setItem(STORAGE_KEY, version)
    } catch {
      // storage unavailable (private mode) – hide it for this visit only
    }
  }

  if (!data.alert || dismissedNow || dismissedVersion === version) return null

  return (
    <div
      role="status"
      className="relative flex w-full items-center justify-between bg-foreground py-2 text-secondary"
    >
      <p className="w-full truncate px-2 text-center text-xs text-background sm:px-4 sm:text-sm md:text-base">
        {data.alert}
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Zamknij komunikat"
        className="mx-2 flex shrink-0 cursor-pointer rounded-sm sm:mx-4"
      >
        <X className="stroke-background" />
      </button>
    </div>
  )
}

function readDismissedVersion() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Keeps several open tabs in sync. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}
