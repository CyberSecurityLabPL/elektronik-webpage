import { AlertBanner, Badge } from "@/components/ui/primitives"
import type { ReactNode } from "react"

/** Nagłówki wspólne dla stron i ich szkieletów, żeby po załadowaniu nic nie skakało. */
export const PAGE_INTRO = {
  aktualnosci: {
    title: "Aktualności",
    description:
      "Wpisy i komunikaty wyświetlane na stronie głównej oraz w dziale Aktualności.",
  },
  ogloszenia: {
    title: "Ogłoszenia",
    description:
      "Ogłoszenia Samorządu Uczniowskiego widoczne w aplikacji mobilnej.",
  },
  komunikat: {
    title: "Komunikat globalny",
    description:
      "Pasek informacyjny wyświetlany na samej górze wszystkich podstron.",
  },
  zastepstwa: {
    title: "Zastępstwa",
    description:
      "Wybierz dzień i wpisz zastępstwa. Zapis publikuje od razu na stronie.",
  },
  wydarzenia: {
    title: "Wydarzenia",
    description: "Zawody szkolne, święta i uroczystości.",
  },
  numerek: {
    title: "Szczęśliwy numerek",
    description: "Dzisiejszy numer zwolniony z odpowiedzi ustnych.",
  },
  galeria: {
    title: "Galeria",
    description: (
      <>
        Zdjęcia z folderu{" "}
        <code className="rounded bg-slate-100 px-1">gallery</code> wyświetlane
        na stronie <code>/galeria</code>. Kliknij zdjęcie, aby otworzyć pełny
        podgląd.
      </>
    ),
  },
  dzwonki: {
    title: "Dzwonki",
    description:
      "Rozkłady godzin lekcyjnych (np. podstawowe 45 min, skrócone 30 min).",
  },
  podstrony: {
    title: "Podstrony",
    description: (
      <>
        Statyczne podstrony informacyjne dostępne pod adresem{" "}
        <code>/&lt;slug&gt;</code>. Możesz je podejrzeć przed edycją lub
        otworzyć w pełnym edytorze.
      </>
    ),
  },
  kontakt: {
    title: "Kontakt",
    description: "Dane kontaktowe wyświetlane na podstronie Kontakt.",
  },
  pozostale: {
    title: "Pozostałe kolekcje",
    description: "Dodatkowe typy treści wykryte automatycznie w Strapi.",
  },
  ustawienia: {
    title: "Ustawienia Super Admina",
    description:
      "Centralne narzędzia administracyjne oraz konfiguracja działania Panelu Pracownika.",
  },
} satisfies Record<string, { title: string; description: ReactNode }>

export const UNIFIED_GROUP_HINT =
  "Przeciągaj za uchwyt (sześć kropek), aby zmieniać kolejność grup i wpisów lub przenosić wpisy między grupami."

export const UNIFIED_LIST_HINT =
  "Przeciągaj za uchwyt (sześć kropek) po lewej stronie, aby zmieniać kolejność wpisów na stronie."

export function PageHeader({
  title,
  description,
  badges,
  actions,
}: {
  title: ReactNode
  description: ReactNode
  badges?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {badges}
        </div>
        <p className="mt-0.5 text-sm text-slate-500">{description}</p>
      </div>
      {actions}
    </div>
  )
}

/** Rola z dostępem tylko do własnych wpisów. */
export function OwnPostsNotice({ where }: { where: "pulpit" | "lista" }) {
  return (
    <AlertBanner variant="info">
      {where === "pulpit"
        ? "Twoja rola pozwala tworzyć i przeglądać wyłącznie własne wpisy (szkice do publikacji przez administratora)."
        : "Twoja rola pozwala zarządzać wyłącznie własnymi wpisami (szkicami)."}
    </AlertBanner>
  )
}

/** Niewidoczna trzyma miejsce, żeby układ nie skakał po pierwszej zmianie. */
export function DirtyBadge({ show }: { show: boolean }) {
  return (
    <span
      className={show ? "inline-flex" : "pointer-events-none invisible inline-flex"}
      aria-hidden={!show}
    >
      <Badge variant="warning">Niezapisane zmiany</Badge>
    </span>
  )
}
