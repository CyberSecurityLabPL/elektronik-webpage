import "server-only"

import { getNavigation } from "./api"
import type { ButtonLink, StrapiLink } from "./strapi-types"

export interface NavLink {
  name: string
  href: string
  description?: string | null
  isExternal: boolean
  isFeatured: boolean
}

export interface NavGroup {
  name: string
  links: NavLink[]
}

export interface NavButton {
  title: string
  link: string
  isExternal: boolean
  type: "default" | "secondary" | "outline" | "ghost"
}

export interface SiteNavigation {
  groups: NavGroup[]
  timetable: NavButton
  gradebook: NavButton
}

/** Pages that are not managed in the CMS navigation, but belong to the first group. */
const STATIC_LINKS: NavLink[] = [
  {
    name: "Aktualności",
    href: "/aktualnosci",
    description: "Tutaj znajdują się wszystkie aktualności i ogłoszenia",
    isExternal: false,
    isFeatured: false,
  },
  {
    name: "Galeria",
    href: "/galeria",
    description: "Zdjęcia z życia szkoły",
    isExternal: false,
    isFeatured: false,
  },
]

const DEFAULT_TIMETABLE: NavButton = {
  title: "Plan Lekcji",
  link: "/plan",
  isExternal: false,
  type: "secondary",
}

const DEFAULT_GRADEBOOK: NavButton = {
  title: "E-Dziennik",
  link: "https://uonetplus.vulcan.net.pl/zielonagora",
  isExternal: true,
  type: "default",
}

function toNavLink(link: StrapiLink): NavLink {
  const isExternal = Boolean(link.isExternal)
  const href = String(link.href ?? "")

  return {
    name: link.name ?? "",
    href: isExternal || href.startsWith("/") ? href : `/${href}`,
    description: link.description,
    isExternal,
    isFeatured: Boolean(link.isFeatured),
  }
}

function toNavButton(
  button: ButtonLink | null | undefined,
  fallback: NavButton
): NavButton {
  if (!button?.link) return fallback

  return {
    title: button.title || fallback.title,
    link: button.link,
    isExternal: Boolean(button.isExternal),
    type: button.type ?? fallback.type,
  }
}

/**
 * Navigation from Strapi normalised for the navbar, the mobile drawer and
 * the footer, so all three show the same links. When the CMS is down only
 * the static links are rendered instead of crashing the whole page.
 */
export async function getSiteNavigation(): Promise<SiteNavigation> {
  const data = await getNavigation()

  const groups: NavGroup[] = (data?.link_groups ?? []).map((group) => ({
    name: group.name ?? "",
    links: [...(group.links ?? [])]
      .map(toNavLink)
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured)),
  }))

  if (groups.length === 0) groups.push({ name: "O szkole", links: [] })

  const first = groups[0]
  const existing = new Set(first.links.map((link) => link.href))
  first.links = [
    ...STATIC_LINKS.filter((link) => !existing.has(link.href)),
    ...first.links,
  ]

  return {
    groups,
    timetable: toNavButton(data?.timetable, DEFAULT_TIMETABLE),
    gradebook: toNavButton(data?.gradebook, DEFAULT_GRADEBOOK),
  }
}
