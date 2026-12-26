const LABEL_MAP: Record<string, string> = {
  // Models
  "api::question.question": "Pytania (FAQ)",
  "api::sponsor.sponsor": "Sponsorzy",
  "api::landing-page.landing-page": "Strona główna",
  "api::badge.badge": "Etykiety",
  "api::additional-link.additional-link": "Dodatkowe linki",

  // Common fields
  title: "Tytuł",
  name: "Nazwa",
  heading: "Nagłówek",
  description: "Opis",
  content: "Treść",
  question: "Pytanie",
  answer: "Odpowiedź",
  slug: "Adres URL (slug)",
  image: "Zdjęcie / grafika",
  file: "Plik",
  date: "Data",
  email: "Adres e-mail",
  phone: "Telefon",
  address: "Adres",
  url: "Adres URL",
  href: "Adres linku",
  value: "Wartość",
  type: "Typ",
  fullname: "Imię i nazwisko",
  position: "Stanowisko",
  isExternal: "Link zewnętrzny",
  isFeatured: "Wyróżniony",
}

export function getPolishLabel(key: string, fallback?: string): string {
  if (LABEL_MAP[key]) return LABEL_MAP[key]
  if (fallback) return fallback
  const short = key.includes(".") ? key.split(".").pop() ?? key : key
  return short
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase())
}
