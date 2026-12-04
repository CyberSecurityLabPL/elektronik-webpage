/**
 * Shapes of the Strapi responses used by the frontend, written from the
 * schemas in `strapi/src/api/*` and `strapi/src/components/*`.
 *
 * Only the fields the site reads are listed. Optional CMS fields that an
 * editor can leave empty are typed as nullable – the UI must handle them.
 */

import type { StrapiSeo } from "./metadata"

/* --------------------------------- Common --------------------------------- */

export interface StrapiDocument {
  id: number
  documentId: string
  createdAt: string
  updatedAt: string
  publishedAt: string | null
}

export interface StrapiMediaFormat {
  url: string
  width: number
  height: number
}

export interface StrapiMedia {
  id: number
  documentId?: string
  url: string
  name?: string
  alternativeText?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  ext?: string
  mime?: string
  size?: number
  updatedAt?: string
  formats?: Partial<
    Record<"thumbnail" | "small" | "medium" | "large", StrapiMediaFormat>
  > | null
}

type Nullable<T> = T | null | undefined

/** Single types managed as a page: heading + description + SEO. */
interface StrapiPage extends StrapiDocument {
  heading?: string | null
  description?: string | null
  seo?: StrapiSeo | null
}

/* ------------------------------- Components ------------------------------- */

export interface ButtonLink {
  id?: number
  title?: string | null
  link?: string | null
  isExternal?: boolean | null
  type?: "default" | "secondary" | "outline" | null
}

export interface StringItem {
  id: number
  value?: string | null
}

/* --------------------------------- Layout --------------------------------- */

export interface StrapiLink extends StrapiDocument {
  name?: string | null
  href?: string | null
  description?: string | null
  isExternal?: boolean | null
  isFeatured?: boolean | null
}

export interface StrapiLinkGroup extends StrapiDocument {
  name?: string | null
  links?: StrapiLink[]
}

export interface StrapiNavigation extends StrapiDocument {
  logo?: Nullable<StrapiMedia>
  link_groups?: StrapiLinkGroup[]
  timetable?: Nullable<ButtonLink>
  gradebook?: Nullable<ButtonLink>
}

export interface StrapiHotAlert extends StrapiDocument {
  alert?: string | null
}

export interface StrapiLuckyNumber extends StrapiDocument {
  value?: number | null
}

/* -------------------------------- Articles -------------------------------- */

export interface StrapiArticle extends StrapiDocument {
  title: string
  description?: string | null
  content?: string | null
  customDate?: string | null
  image?: Nullable<StrapiMedia>
  seo?: StrapiSeo | null
  redirect?: Nullable<{ name?: string | null; url?: string | null }>
}

export interface StrapiSubstitution extends StrapiDocument {
  date: string
  substitutions?: string | null
}

export interface StrapiCmsPage extends StrapiPage {
  slug?: string | null
  content?: string | null
}

/* ------------------------------ Landing page ------------------------------ */

export interface HeroBlock {
  __component: "blocks.hero"
  id: number
  heading?: string | null
  text?: string | null
  sectionId?: string | null
  images?: StrapiMedia[] | null
  linkPrimary?: Nullable<ButtonLink>
  linkSecondary?: Nullable<ButtonLink>
}

export interface NewsBlock {
  __component: "blocks.news"
  id: number
  sectionId?: string | null
  heading?: string | null
}

export interface OverviewBlock {
  __component: "blocks.overview"
  id: number
  sectionId?: string | null
  row?: {
    id: number
    title?: string | null
    subTitle?: string | null
    description?: string | null
    image?: Nullable<StrapiMedia>
  }[]
}

export interface BenefitsBlock {
  __component: "blocks.benefits"
  id: number
  sectionId?: string | null
  benefitCard?: {
    id: number
    title?: string | null
    content?: string | null
    image?: Nullable<StrapiMedia>
  }[]
}

export interface MapBlock {
  __component: "blocks.map"
  id: number
  title?: string | null
  Content?: string | null
  phoneNumber?: string | null
  email?: string | null
  location?: string | null
  sectionId?: string | null
}

export interface FaqQuestion extends StrapiDocument {
  question?: string | null
  answer?: string | null
}

export interface FaqBlock {
  __component: "blocks.faq"
  id: number
  title?: string | null
  description?: string | null
  sectionId?: string | null
  questions?: FaqQuestion[]
  linkButton?: Nullable<ButtonLink>
}

export type LandingBlock =
  | HeroBlock
  | NewsBlock
  | OverviewBlock
  | BenefitsBlock
  | MapBlock
  | FaqBlock

export interface StrapiLandingPage extends StrapiDocument {
  title?: string | null
  description?: string | null
  blocks?: LandingBlock[]
  seo?: StrapiSeo | null
}

/* ---------------------------------- Pages --------------------------------- */

export interface StrapiCourse extends StrapiDocument {
  name?: string | null
  year: string
  file?: Nullable<StrapiMedia>
}

export interface StrapiCoursesPage extends StrapiPage {
  course_groups?: (StrapiDocument & {
    title?: string | null
    courses?: StrapiCourse[]
  })[]
}

export interface StrapiJob extends StrapiDocument {
  name?: string | null
  /** `biginteger` – serialised as a string. */
  minPay?: string | number | null
  maxPay?: string | number | null
  location?: string | null
  date?: string | null
  company?: string | null
  image?: Nullable<StrapiMedia>
  badges?: (StrapiDocument & { name?: string | null })[]
  tasks?: StringItem[]
  requirements?: StringItem[]
}

export interface StrapiJobsPage extends StrapiPage {
  jobs?: StrapiJob[]
}

export interface StrapiApprenticeship extends StrapiDocument {
  class?: string | null
  specialization?: string | null
  dateStart?: string | null
  dateEnd?: string | null
}

export interface StrapiApprenticeshipsPage extends StrapiPage {
  apprenticeships?: StrapiApprenticeship[]
}

export interface StrapiBook extends StrapiDocument {
  subject?: string | null
  title?: string | null
  distributor?: string | null
  url?: string | null
  image?: Nullable<StrapiMedia>
}

export interface StrapiBooksPage extends StrapiPage {
  book_groups?: (StrapiDocument & {
    title?: string | null
    books?: StrapiBook[]
  })[]
}

export interface StrapiTeacher extends StrapiDocument {
  fullname?: string | null
  titles?: string | null
  position?: string | null
  description?: string | null
  image?: Nullable<StrapiMedia>
}

export interface StrapiTeachersPage extends StrapiPage {
  teacher_groups?: (StrapiDocument & {
    title?: string | null
    teachers?: StrapiTeacher[]
  })[]
}

export interface StrapiRecruitment extends StrapiDocument {
  profession?: string | null
  spaces?: number | null
  groups?: number | null
  link?: string | null
}

export interface StrapiRecruitmentsPage extends StrapiPage {
  recruitment_groups?: (StrapiDocument & {
    title?: string | null
    recruitments?: StrapiRecruitment[]
  })[]
}

export interface StrapiParent extends StrapiDocument {
  fullname?: string | null
  position?: string | null
  description?: string | null
  image?: Nullable<StrapiMedia>
}

export interface StrapiParentsPage extends StrapiPage {
  parents?: StrapiParent[]
  bankAccountNumber?: string | null
}

export interface StrapiAchievement extends StrapiDocument {
  title?: string | null
  description?: string | null
  image?: Nullable<StrapiMedia>
}

export interface StrapiAchievementsPage extends StrapiPage {
  achievements?: StrapiAchievement[]
}

export interface StrapiDocumentFile extends StrapiDocument {
  name?: string | null
  date?: string | null
  file?: Nullable<StrapiMedia>
}

export interface StrapiDocumentsPage extends StrapiPage {
  document_groups?: (StrapiDocument & {
    title?: string | null
    documents?: StrapiDocumentFile[]
  })[]
}

export interface StrapiContactPage extends StrapiDocument {
  phone: string
  address: string
  email: string
  seo?: StrapiSeo | null
}

export interface StrapiGraduate extends StrapiDocument {
  fullname?: string | null
  graduateYear?: string | null
  hobby?: string | null
  achievements?: string | null
  image?: StrapiMedia[] | null
}

export interface StrapiGraduatePage extends StrapiPage {
  graduates?: StrapiGraduate[]
}
