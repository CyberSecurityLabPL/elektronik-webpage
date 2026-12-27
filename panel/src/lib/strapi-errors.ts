import { getPolishLabel } from "./polish-labels"

const FIELD_LABELS: Record<string, string> = {
  metaTitle: "SEO: tytuł",
  metaDescription: "SEO: opis",
  lessons: "Lekcje",
  startDate: "Początek lekcji",
  endDate: "Koniec lekcji",
  company: "Firma",
  location: "Miejsce",
}

function fieldLabel(path: unknown): string {
  const parts = Array.isArray(path) ? path : String(path ?? "").split(".")
  const name = [...parts].reverse().find((p) => p && !/^\d+$/.test(String(p)))
  if (!name) return ""
  return FIELD_LABELS[String(name)] ?? getPolishLabel(String(name))
}

const RULES: Array<[RegExp, (n: string) => string]> = [
  [/at least (\d+) characters?/i, (n) => `wpisz co najmniej ${n} znaków`],
  [/at most (\d+) characters?/i, (n) => `skróć do ${n} znaków`],
  [/at least (\d+) items?/i, (n) => `wymagana liczba pozycji: co najmniej ${n}`],
  [/less than or equal to (\d+) items?|at most (\d+) items?/i, (n) => `dozwolona liczba pozycji: najwyżej ${n}`],
  [/must be unique/i, () => "taka wartość już istnieje, wpisz inną"],
  [/valid email/i, () => "podaj poprawny adres e-mail"],
  [/final value was: `?(null|undefined)|must be defined|is (a )?required|cannot be (null|empty)|must not be null/i, () => "pole jest wymagane"],
  [/must be one of/i, () => "wybierz wartość z listy"],
  [/must match|invalid|must be a/i, () => "nieprawidłowa wartość"],
]

function translate(message: string): string {
  for (const [re, build] of RULES) {
    const m = message.match(re)
    if (m) return build(m.slice(1).find((g) => /^\d+$/.test(g ?? "")) ?? "")
  }
  return message
}

/** Zamienia błędy walidacji Strapi na zrozumiałe zdanie po polsku. */
export function describeValidationError(
  message: string,
  details?: unknown
): string {
  const errors = (details as { errors?: unknown } | undefined)?.errors
  const list = Array.isArray(errors)
    ? (errors as Array<{ path?: unknown; message?: string }>)
    : []
  const lines = list.map((e) => {
    const label = fieldLabel(e.path)
    const text = translate(e.message ?? "")
    return label ? `${label}: ${text}` : text
  })
  const unique = [...new Set(lines.filter(Boolean))]
  return `${(unique.length ? unique : [translate(message)]).join("; ")}.`.replace(/\.\.$/, ".")
}
