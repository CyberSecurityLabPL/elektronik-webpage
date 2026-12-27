import { SITE_URL } from "@/lib/metadata"
import type { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/plan", "/panel"] },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  }
}
