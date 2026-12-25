import { createHash, timingSafeEqual } from "node:crypto"

/** Constant-time string comparison (hashing first makes the lengths equal). */
export function safeEqual(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(hash(a), hash(b))
}
