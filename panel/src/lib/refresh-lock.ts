import crypto from "node:crypto"
import { sharedState } from "./shared-state"

const GRACE_TTL_MS = 20_000
const MAX_CACHE_ENTRIES = 200

const { inflight, recent } = sharedState("refresh-lock", () => ({
  inflight: new Map<string, Promise<unknown>>(),
  recent: new Map<string, { value: unknown; expiresAt: number }>(),
}))

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

function pruneExpired(now: number) {
  for (const [k, entry] of recent.entries()) {
    if (entry.expiresAt <= now) {
      recent.delete(k)
    }
  }
  while (recent.size > MAX_CACHE_ENTRIES) {
    const oldestKey = recent.keys().next().value
    if (!oldestKey) break
    recent.delete(oldestKey)
  }
}

export async function withSingleFlightRefresh<T>(
  refreshToken: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = hashToken(refreshToken)
  const now = Date.now()
  const cached = recent.get(key)
  if (cached && cached.expiresAt > now) {
    return cached.value as T
  }
  if (cached) {
    recent.delete(key)
  }

  const existing = inflight.get(key)
  if (existing) {
    return existing as Promise<T>
  }

  const promise = fn()
    .then((value) => {
      pruneExpired(Date.now())
      recent.set(key, { value, expiresAt: Date.now() + GRACE_TTL_MS })
      return value
    })
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promise)
  return promise
}

export function evictRefreshCache(refreshToken: string): void {
  const key = hashToken(refreshToken)
  recent.delete(key)
}
