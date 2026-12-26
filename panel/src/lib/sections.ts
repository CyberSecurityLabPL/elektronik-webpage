import { canSeeModel, type PermissionMap } from "./permissions"
import type { StrapiContentTypeMeta } from "./strapi-admin"

export type SidebarGroupId =
  | "codzienne"
  | "szkola"
  | "strona"
  | "pozostale"
  | "administracja"

export interface SidebarItem {
  key: string
  label: string
  href: string
  icon: string
  badge?: string
  uids?: string[]
  requiresMedia?: boolean
}

export interface SidebarGroup {
  id: SidebarGroupId
  label: string
  items: SidebarItem[]
}

export interface UnifiedFieldDef {
  name: string
  label: string
  type:
    | "string"
    | "text"
    | "url"
    | "date"
    | "datetime"
    | "boolean"
    | "number"
    | "image"
    | "file"
    | "stringList"
    | "relationMulti"
  required?: boolean
  placeholder?: string
  multiple?: boolean
  serializeAsIso?: boolean
  relationUid?: string
  relationLabelField?: string
}

export interface UnifiedGroupSectionConfig {
  key: string
  label: string
  itemLabelSingular: string
  groupLabelSingular: string
  childUid: string
  groupUid: string
  pageUid: string
  groupToChildField: string
  pageToGroupField: string
  childToGroupField?: string
  groupTitleField: "title" | "name"
  itemPrimaryField: string
  itemSecondaryField?: string
  fields: UnifiedFieldDef[]
  isNavigation?: boolean
}

export interface UnifiedFlatSectionConfig {
  key: string
  label: string
  itemLabelSingular: string
  childUid: string
  pageUid: string
  pageToChildField: string
  itemPrimaryField: string
  itemSecondaryField?: string
  fields: UnifiedFieldDef[]
  extraPageFields?: UnifiedFieldDef[]
}

export const UNIFIED_GROUP_SECTIONS: Record<string, UnifiedGroupSectionConfig> =
  {
    dokumenty: {
      key: "dokumenty",
      label: "Dokumenty",
      itemLabelSingular: "dokument",
      groupLabelSingular: "grupę dokumentów",
      childUid: "api::document.document",
      groupUid: "api::document-group.document-group",
      pageUid: "api::documents-page.documents-page",
      groupToChildField: "documents",
      pageToGroupField: "document_groups",
      groupTitleField: "title",
      itemPrimaryField: "name",
      itemSecondaryField: "date",
      fields: [
        { name: "name", label: "Nazwa dokumentu", type: "string", required: true },
        { name: "date", label: "Data", type: "date", serializeAsIso: true },
        { name: "file", label: "Plik (PDF / dokument)", type: "file" },
      ],
    },
    podreczniki: {
      key: "podreczniki",
      label: "Podręczniki",
      itemLabelSingular: "podręcznik",
      groupLabelSingular: "grupę podręczników",
      childUid: "api::book.book",
      groupUid: "api::book-group.book-group",
      pageUid: "api::books-page.books-page",
      groupToChildField: "books",
      pageToGroupField: "book_groups",
      childToGroupField: "book_group",
      groupTitleField: "title",
      itemPrimaryField: "title",
      itemSecondaryField: "subject",
      fields: [
        { name: "subject", label: "Przedmiot", type: "string", required: true },
        { name: "title", label: "Tytuł podręcznika", type: "text", required: true },
        { name: "distributor", label: "Wydawnictwo", type: "string" },
        { name: "url", label: "Link (opcjonalnie)", type: "url" },
        { name: "image", label: "Okładka", type: "image" },
      ],
    },
    programy: {
      key: "programy",
      label: "Programy / Kierunki",
      itemLabelSingular: "program",
      groupLabelSingular: "grupę programów",
      childUid: "api::course.course",
      groupUid: "api::course-group.course-group",
      pageUid: "api::courses-page.courses-page",
      groupToChildField: "courses",
      pageToGroupField: "course_groups",
      groupTitleField: "title",
      itemPrimaryField: "name",
      itemSecondaryField: "year",
      fields: [
        { name: "name", label: "Nazwa programu / kierunku", type: "string", required: true },
        { name: "year", label: "Rocznik / Rok szkolny", type: "string", required: true },
        { name: "file", label: "Plik programu (PDF)", type: "file" },
      ],
    },
    kadra: {
      key: "kadra",
      label: "Kadra",
      itemLabelSingular: "nauczyciela / pracownika",
      groupLabelSingular: "zespół / dział",
      childUid: "api::teacher.teacher",
      groupUid: "api::teacher-group.teacher-group",
      pageUid: "api::teachers-page.teachers-page",
      groupToChildField: "teachers",
      pageToGroupField: "teacher_groups",
      groupTitleField: "title",
      itemPrimaryField: "fullname",
      itemSecondaryField: "position",
      fields: [
        { name: "titles", label: "Tytuł (np. mgr inż.)", type: "string" },
        { name: "fullname", label: "Imię i nazwisko", type: "string", required: true },
        { name: "position", label: "Stanowisko / Przedmiot", type: "string" },
        { name: "description", label: "Opis", type: "text" },
        { name: "image", label: "Zdjęcie", type: "image" },
      ],
    },
    rekrutacja: {
      key: "rekrutacja",
      label: "Rekrutacja / Nabór",
      itemLabelSingular: "kierunek rekrutacji",
      groupLabelSingular: "grupę rekrutacji",
      childUid: "api::recruitment.recruitment",
      groupUid: "api::recruitment-group.recruitment-group",
      pageUid: "api::recruitments-page.recruitments-page",
      groupToChildField: "recruitments",
      pageToGroupField: "recruitment_groups",
      groupTitleField: "title",
      itemPrimaryField: "profession",
      itemSecondaryField: "spaces",
      fields: [
        { name: "profession", label: "Zawód / Kierunek", type: "string", required: true },
        { name: "spaces", label: "Liczba miejsc", type: "number" },
        { name: "groups", label: "Liczba oddziałów", type: "number" },
        { name: "link", label: "Link do opisu kierunku", type: "url" },
      ],
    },
    linki: {
      key: "linki",
      label: "Linki i Nawigacja",
      itemLabelSingular: "link",
      groupLabelSingular: "grupę w menu",
      childUid: "api::link.link",
      groupUid: "api::link-group.link-group",
      pageUid: "api::navigation.navigation",
      groupToChildField: "links",
      pageToGroupField: "link_groups",
      childToGroupField: "link_group",
      groupTitleField: "name",
      itemPrimaryField: "name",
      itemSecondaryField: "href",
      isNavigation: true,
      fields: [
        { name: "name", label: "Nazwa linku", type: "string", required: true },
        { name: "href", label: "Adres URL lub ścieżka (np. /kontakt)", type: "string", required: true },
        { name: "description", label: "Krótki opis (opcjonalne)", type: "string" },
        { name: "isExternal", label: "Link zewnętrzny (otwórz w nowej karcie)", type: "boolean" },
        { name: "isFeatured", label: "Wyróżniony w menu", type: "boolean" },
      ],
    },
  }

export const UNIFIED_FLAT_SECTIONS: Record<string, UnifiedFlatSectionConfig> = {
  "rada-rodzicow": {
    key: "rada-rodzicow",
    label: "Rada Rodziców",
    itemLabelSingular: "członka Rady Rodziców",
    childUid: "api::parent.parent",
    pageUid: "api::parents-council-page.parents-council-page",
    pageToChildField: "parents",
    itemPrimaryField: "fullname",
    itemSecondaryField: "position",
    fields: [
      { name: "fullname", label: "Imię i nazwisko", type: "string", required: true },
      { name: "position", label: "Funkcja", type: "string" },
      { name: "description", label: "Opis", type: "text" },
      { name: "image", label: "Zdjęcie", type: "image" },
    ],
    extraPageFields: [
      {
        name: "bankAccountNumber",
        label: "Numer konta bankowego Rady Rodziców",
        type: "string",
      },
    ],
  },
  absolwenci: {
    key: "absolwenci",
    label: "Absolwenci",
    itemLabelSingular: "absolwenta",
    childUid: "api::graduate.graduate",
    pageUid: "api::graduate-page.graduate-page",
    pageToChildField: "graduates",
    itemPrimaryField: "fullname",
    itemSecondaryField: "graduateYear",
    fields: [
      { name: "fullname", label: "Imię i nazwisko", type: "string", required: true },
      { name: "graduateYear", label: "Rok ukończenia", type: "string" },
      { name: "hobby", label: "Zainteresowania", type: "string" },
      { name: "achievements", label: "Osiągnięcia", type: "text" },
      { name: "image", label: "Zdjęcia", type: "image", multiple: true },
    ],
  },
  osiagniecia: {
    key: "osiagniecia",
    label: "Osiągnięcia",
    itemLabelSingular: "osiągnięcie",
    childUid: "api::achievement.achievement",
    pageUid: "api::achievements-page.achievements-page",
    pageToChildField: "achievements",
    itemPrimaryField: "title",
    fields: [
      { name: "title", label: "Tytuł osiągnięcia", type: "string", required: true },
      { name: "description", label: "Opis", type: "text" },
      { name: "image", label: "Zdjęcie", type: "image" },
    ],
  },
  praktyki: {
    key: "praktyki",
    label: "Praktyki",
    itemLabelSingular: "termin praktyk",
    childUid: "api::apprenticeship.apprenticeship",
    pageUid: "api::apprenticeships-page.apprenticeships-page",
    pageToChildField: "apprenticeships",
    itemPrimaryField: "class",
    itemSecondaryField: "specialization",
    fields: [
      { name: "class", label: "Klasa", type: "string", required: true },
      { name: "specialization", label: "Kierunek / Specjalizacja", type: "string", required: true },
      { name: "dateStart", label: "Data rozpoczęcia", type: "date" },
      { name: "dateEnd", label: "Data zakończenia", type: "date" },
    ],
  },
  praca: {
    key: "praca",
    label: "Oferty pracy",
    itemLabelSingular: "ofertę pracy",
    childUid: "api::job.job",
    pageUid: "api::jobs-page.jobs-page",
    pageToChildField: "jobs",
    itemPrimaryField: "name",
    itemSecondaryField: "company",
    fields: [
      { name: "name", label: "Stanowisko", type: "string", required: true },
      { name: "company", label: "Firma", type: "string" },
      { name: "location", label: "Lokalizacja", type: "string" },
      { name: "date", label: "Data ważności / ogłoszenia", type: "date" },
      { name: "minPay", label: "Wynagrodzenie od", type: "number" },
      { name: "maxPay", label: "Wynagrodzenie do", type: "number" },
      { name: "tasks", label: "Zakres obowiązków (po jednym w linii)", type: "stringList" },
      { name: "requirements", label: "Wymagania (po jednym w linii)", type: "stringList" },
      {
        name: "badges",
        label: "Odznaki / Tagi",
        type: "relationMulti",
        relationUid: "api::badge.badge",
        relationLabelField: "name",
      },
      { name: "image", label: "Logo / Zdjęcie", type: "image" },
    ],
  },
}

const STATIC_SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: "codzienne",
    label: "Na co dzień",
    items: [
      { key: "aktualnosci", label: "Aktualności", href: "/aktualnosci", icon: "Newspaper", uids: ["api::article.article"] },
      { key: "ogloszenia", label: "Ogłoszenia", href: "/ogloszenia", icon: "Megaphone", badge: "SU", uids: ["api::announcement.announcement"] },
      { key: "komunikat", label: "Komunikat globalny", href: "/komunikat", icon: "AlertTriangle", uids: ["api::hot-alert.hot-alert"] },
      { key: "zastepstwa", label: "Zastępstwa", href: "/zastepstwa", icon: "CalendarClock", uids: ["api::substitution.substitution"] },
      { key: "wydarzenia", label: "Wydarzenia", href: "/wydarzenia", icon: "Calendar", uids: ["api::event.event"] },
      { key: "numerek", label: "Szczęśliwy numerek", href: "/numerek", icon: "Sparkles", uids: ["api::lucky-number.lucky-number"] },
    ],
  },
  {
    id: "szkola",
    label: "Szkoła i materiały",
    items: [
      { key: "dokumenty", label: "Dokumenty", href: "/dokumenty", icon: "FileText", uids: ["api::document.document", "api::document-group.document-group", "api::documents-page.documents-page"] },
      { key: "podreczniki", label: "Podręczniki", href: "/podreczniki", icon: "BookOpen", uids: ["api::book.book", "api::book-group.book-group", "api::books-page.books-page"] },
      { key: "programy", label: "Programy / Kierunki", href: "/programy", icon: "GraduationCap", uids: ["api::course.course", "api::course-group.course-group", "api::courses-page.courses-page"] },
      { key: "kadra", label: "Kadra", href: "/kadra", icon: "Users", uids: ["api::teacher.teacher", "api::teacher-group.teacher-group", "api::teachers-page.teachers-page"] },
      { key: "rekrutacja", label: "Rekrutacja / Nabór", href: "/rekrutacja", icon: "UserPlus", uids: ["api::recruitment.recruitment", "api::recruitment-group.recruitment-group", "api::recruitments-page.recruitments-page"] },
      { key: "rada-rodzicow", label: "Rada Rodziców", href: "/rada-rodzicow", icon: "HeartHandshake", uids: ["api::parent.parent", "api::parents-council-page.parents-council-page"] },
      { key: "absolwenci", label: "Absolwenci", href: "/absolwenci", icon: "Award", uids: ["api::graduate.graduate", "api::graduate-page.graduate-page"] },
      { key: "osiagniecia", label: "Osiągnięcia", href: "/osiagniecia", icon: "Trophy", uids: ["api::achievement.achievement", "api::achievements-page.achievements-page"] },
      { key: "praktyki", label: "Praktyki", href: "/praktyki", icon: "Briefcase", uids: ["api::apprenticeship.apprenticeship", "api::apprenticeships-page.apprenticeships-page"] },
      { key: "praca", label: "Oferty pracy", href: "/praca", icon: "Building2", uids: ["api::job.job", "api::jobs-page.jobs-page"] },
      { key: "galeria", label: "Galeria", href: "/galeria", icon: "Images", requiresMedia: true },
      { key: "dzwonki", label: "Dzwonki", href: "/dzwonki", icon: "Bell", uids: ["api::bell.bell"] },
    ],
  },
  {
    id: "strona",
    label: "Strona i menu",
    items: [
      { key: "podstrony", label: "Podstrony", href: "/podstrony", icon: "FileCode2", uids: ["api::page.page"] },
      { key: "linki", label: "Linki i Nawigacja", href: "/linki", icon: "Menu", uids: ["api::link.link", "api::link-group.link-group", "api::navigation.navigation"] },
      { key: "kontakt", label: "Kontakt", href: "/kontakt", icon: "Phone", uids: ["api::contact-page.contact-page"] },
    ],
  },
]

export const COVERED_UIDS = new Set<string>([
  ...STATIC_SIDEBAR_GROUPS.flatMap((g) =>
    g.items.flatMap((i) => i.uids ?? [])
  ),
  "api::substitutions-page.substitutions-page",
  "api::additional-link.additional-link",
  "api::badge.badge",
])

export const HIDDEN_WRAPPER_UIDS = new Set<string>([
  ...Object.values(UNIFIED_GROUP_SECTIONS).flatMap((s) => [
    s.groupUid,
    s.pageUid,
  ]),
  ...Object.values(UNIFIED_FLAT_SECTIONS).map((s) => s.pageUid),
  "api::substitutions-page.substitutions-page",
])

const DYNAMIC_LABEL_OVERRIDES: Record<string, string> = {
  "api::question.question": "Pytania (FAQ)",
  "api::sponsor.sponsor": "Sponsorzy",
  "api::landing-page.landing-page": "Strona główna",
}

export function resolveVisibleSidebar(
  perms: PermissionMap,
  contentTypes: StrapiContentTypeMeta[]
): SidebarGroup[] {
  const visibleGroups: SidebarGroup[] = []

  for (const group of STATIC_SIDEBAR_GROUPS) {
    const items = group.items.filter((item) => {
      if (item.requiresMedia) {
        return perms.media.read || perms.media.create
      }
      if (!item.uids?.length) return false
      return item.uids.some((uid) => canSeeModel(perms, uid))
    })
    if (items.length > 0) {
      visibleGroups.push({ ...group, items })
    }
  }

  const dynamicItems: SidebarItem[] = []
  for (const ct of contentTypes) {
    if (!ct.uid.startsWith("api::")) continue
    if (ct.isDisplayed === false) continue
    if (COVERED_UIDS.has(ct.uid) || HIDDEN_WRAPPER_UIDS.has(ct.uid)) continue
    if (ct.uid === "api::sponsor.sponsor" && !perms.isSuperAdmin) continue
    if (!canSeeModel(perms, ct.uid)) continue
    dynamicItems.push({
      key: ct.uid,
      label: DYNAMIC_LABEL_OVERRIDES[ct.uid] ?? ct.info.displayName,
      href: `/pozostale/${encodeURIComponent(ct.uid)}`,
      icon: "Database",
      uids: [ct.uid],
    })
  }

  if (dynamicItems.length > 0) {
    visibleGroups.push({
      id: "pozostale",
      label: "Pozostałe",
      items: dynamicItems,
    })
  }

  if (perms.isSuperAdmin) {
    visibleGroups.push({
      id: "administracja",
      label: "Administracja",
      items: [
        {
          key: "ustawienia",
          label: "Ustawienia panelu",
          href: "/ustawienia",
          icon: "Settings",
        },
      ],
    })
  }

  return visibleGroups
}
