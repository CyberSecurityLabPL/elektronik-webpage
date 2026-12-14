/**
 * Lowercase text without diacritics ("Łąka" → "laka"), so a query typed
 * without Polish letters still matches. The length of the (NFC) text doesn't
 * change, so a position found here is valid in the original as well.
 */
export function foldText(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\x00-\x7f]/g, (char) =>
      char === "ł" ? "l" : char.normalize("NFD").charAt(0)
    )
}

export const toTokens = (query: string) =>
  foldText(query).split(/\s+/).filter(Boolean)
