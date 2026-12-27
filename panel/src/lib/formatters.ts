const POLISH_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
  Ą: "a",
  Ć: "c",
  Ę: "e",
  Ł: "l",
  Ń: "n",
  Ó: "o",
  Ś: "s",
  Ź: "z",
  Ż: "z",
}

export function slugifyPolish(input: string): string {
  const replaced = input.replace(
    /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g,
    (ch) => POLISH_MAP[ch] ?? ch
  )
  return replaced
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function toStrapiTime(hhmm: string): string {
  const clean = hhmm.trim()
  if (/^\d{2}:\d{2}:\d{2}\.\d{3}$/.test(clean)) return clean
  if (/^\d{2}:\d{2}:\d{2}$/.test(clean)) return `${clean}.000`
  if (/^\d{2}:\d{2}$/.test(clean)) return `${clean}:00.000`
  return clean
}

export function fromStrapiTime(strapiTime?: string | null): string {
  if (!strapiTime) return ""
  const m = strapiTime.match(/^(\d{2}:\d{2})/)
  return m ? m[1] : strapiTime
}
