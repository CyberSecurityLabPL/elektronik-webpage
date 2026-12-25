/**
 * Pages with their own route in `src/app` (the rest comes from Strapi).
 * Used by the sitemap and the site search.
 */
export interface SitePage {
  path: string
  title: string
  description: string
  /** Other words visitors may use for the page. */
  keywords?: string
  /** Sitemap priority; pages without it are left out. */
  priority?: number
}

export const SITE_PAGES: SitePage[] = [
  {
    path: "/",
    title: "Strona główna",
    description: "Najważniejsze informacje o szkole",
    keywords: "start home mapa dojazd faq pytania aplikacja",
    priority: 1,
  },
  {
    path: "/aktualnosci",
    title: "Aktualności",
    description: "Wszystkie aktualności i ogłoszenia",
    keywords: "news artykuły wydarzenia ogłoszenia",
    priority: 0.9,
  },
  {
    path: "/nabor",
    title: "Nabór",
    description: "Kierunki i liczba miejsc w nowym roku szkolnym",
    keywords: "rekrutacja kierunki zawody klasy pierwsze zapisy",
    priority: 0.8,
  },
  {
    path: "/plan",
    title: "Plan lekcji",
    description: "Plany klas, nauczycieli i sal",
    keywords: "godziny dzwonki sale rozkład zajęć",
  },
  {
    path: "/zastepstwa",
    title: "Zastępstwa",
    description: "Zastępstwa na dziś i kolejne dni",
    keywords: "odwołane lekcje nieobecności",
    priority: 0.6,
  },
  {
    path: "/kontakt",
    title: "Kontakt",
    description: "Telefon, e-mail, adres i formularz kontaktowy",
    keywords: "sekretariat numer telefonu mail adres dojazd",
    priority: 0.5,
  },
  {
    path: "/programy",
    title: "Programy nauczania",
    description: "Programy nauczania dla poszczególnych zawodów",
    priority: 0.5,
  },
  {
    path: "/kadra",
    title: "Kadra",
    description: "Dyrekcja i nauczyciele",
    keywords: "dyrektor nauczyciel pracownicy wychowawca",
    priority: 0.4,
  },
  {
    path: "/dokumenty",
    title: "Dokumenty do pobrania",
    description: "Statut, regulaminy, wnioski i inne pliki",
    keywords: "pliki druki podania pdf",
    priority: 0.4,
  },
  {
    path: "/galeria",
    title: "Galeria",
    description: "Zdjęcia z życia szkoły",
    keywords: "fotografie foto",
    priority: 0.4,
  },
  {
    path: "/osiagniecia",
    title: "Osiągnięcia",
    description: "Sukcesy naszych uczniów",
    keywords: "konkursy olimpiady nagrody puchary",
    priority: 0.3,
  },
  {
    path: "/absolwenci",
    title: "Absolwenci",
    description: "Osoby, które ukończyły naszą szkołę",
    priority: 0.3,
  },
  {
    path: "/podreczniki",
    title: "Podręczniki",
    description: "Lista podręczników na ten rok szkolny",
    keywords: "książki",
    priority: 0.3,
  },
  {
    path: "/praktyki",
    title: "Praktyki zawodowe",
    description: "Terminy praktyk dla poszczególnych klas",
    keywords: "staż",
    priority: 0.3,
  },
  {
    path: "/praca",
    title: "Oferty pracy",
    description: "Oferty pracy dla uczniów i absolwentów",
    keywords: "zatrudnienie zarobki",
    priority: 0.3,
  },
  {
    path: "/rada",
    title: "Rada rodziców",
    description: "Skład rady i numer konta",
    keywords: "składki wpłaty konto bankowe",
    priority: 0.3,
  },
  {
    path: "/sponsorzy",
    title: "Sponsorzy",
    description: "Firmy, które nas wspierają",
    keywords: "partnerzy współpraca",
    priority: 0.2,
  },
]
