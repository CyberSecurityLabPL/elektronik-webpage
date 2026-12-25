import type { Metadata } from "next"
import { getStrapiAssetUrl } from "./strapi-assets"

/** The `shared.seo` component from Strapi. */
export interface StrapiSeo {
  metaTitle?: string | null
  metaDescription?: string | null
  keywords?: string | null
  metaImage?: {
    url: string
    width?: number
    height?: number
    alternativeText?: string | null
  } | null
}

export const SITE_NAME = "Elektronik"

export const SITE_URL = new URL(
  process.env.NEXT_PUBLIC_BASE_URL ?? "https://elektronik.zgora.pl"
)

export const DEFAULT_OG_IMAGE = {
  url: "/default/thumbnail.svg",
  width: 640,
  height: 360,
}

/**
 * Turns the Strapi SEO component into Next.js metadata.
 * Every field falls back to `fallback`, so a page without SEO filled in the
 * CMS still gets a sensible title instead of crashing.
 */
export function seoToMetadata(
  seo: StrapiSeo | null | undefined,
  fallback: Metadata = {}
): Metadata {
  const image = seo?.metaImage?.url
    ? {
        url: getStrapiAssetUrl(seo.metaImage.url),
        width: seo.metaImage.width,
        height: seo.metaImage.height,
        alt: seo.metaImage.alternativeText ?? undefined,
      }
    : undefined

  return {
    ...fallback,
    title: seo?.metaTitle || fallback.title,
    description: seo?.metaDescription || fallback.description,
    keywords: seo?.keywords || fallback.keywords,
    ...(image && {
      openGraph: { ...fallback.openGraph, images: [image] },
    }),
  }
}

/**
 * `generateMetadata` for pages backed by a Strapi single type with a `seo`
 * component. Metadata errors can't be caught by `error.tsx`, so a CMS
 * failure falls back to `fallback` here and is reported by the page itself.
 */
export async function cmsMetadata(
  load: () => Promise<{ seo?: StrapiSeo | null } | null>,
  fallback: Metadata
): Promise<Metadata> {
  try {
    return seoToMetadata((await load())?.seo, fallback)
  } catch {
    return fallback
  }
}
