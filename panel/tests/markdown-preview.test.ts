import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import {
  formatMarkdownForPreview,
  MarkdownPreview,
} from "@/lib/markdown-preview"
import { getPublishBadgeInfo, panelAssetUrl } from "@/lib/panel-client"

describe("MarkdownPreview sanitization and asset rewriting", () => {
  it("rewrites Strapi /uploads/ paths to /panel/cms/uploads/ and blocks traversal", () => {
    const out = formatMarkdownForPreview(
      "![Hero](https://api.elektronik.zgora.pl/uploads/hero.png)"
    )
    expect(out).toBe("![Hero](/panel/cms/uploads/hero.png)")
    const traversal = formatMarkdownForPreview(
      "![Bad](/uploads/../secret.png)"
    )
    expect(traversal).not.toContain("/panel/cms/uploads/")
    const encodedTraversal = formatMarkdownForPreview(
      "![Bad](/uploads/%2e%2e/secret.png)"
    )
    expect(encodedTraversal).not.toContain("/panel/cms/uploads/")
  })

  it("strips script tags, inline handlers, style, and class attributes to prevent XSS/UI spoofing", () => {
    const html = renderToStaticMarkup(
      MarkdownPreview({
        markdown:
          'Tekst <script>alert(1)</script><div style="position:fixed" class="spoof">Ok</div><img src="/uploads/a.png" onerror="alert(2)" />',
      })
    )
    expect(html).not.toContain("<script")
    expect(html).not.toContain("onerror")
    expect(html).not.toContain("position:fixed")
    expect(html).not.toContain("spoof")
    expect(html).toContain("Tekst")
  })

  it("rejects non-http schemes, protocol-relative URLs, and path traversal in panelAssetUrl", () => {
    expect(panelAssetUrl("/uploads/photo.png")).toBe(
      "/panel/cms/uploads/photo.png"
    )
    expect(panelAssetUrl("https://elektronik.zgora.pl/img.png")).toBe(
      "https://elektronik.zgora.pl/img.png"
    )
    expect(panelAssetUrl("javascript:alert(1)")).toBe("")
    expect(panelAssetUrl("data:text/html,<script>")).toBe("")
    expect(panelAssetUrl("//evil.example/a.png")).toBe("")
    expect(panelAssetUrl("/uploads/../etc/passwd")).toBe("")
    expect(panelAssetUrl("/uploads/%2e%2e/etc/passwd")).toBe("")
  })

  it("renders right-aligned substitution signature and maps Strapi 5 publish statuses", () => {
    const html = renderToStaticMarkup(
      MarkdownPreview({
        markdown: '### Nieobecni nauczyciele\n\n<div align="right">Jan Kowalski</div>',
      })
    )
    expect(html).toContain("text-right")
    expect(html).toContain("Jan Kowalski")

    expect(getPublishBadgeInfo({ status: "published", publishedAt: null })).toMatchObject({
      variant: "success",
      label: "Opublikowany",
      isPublished: true,
    })
    expect(getPublishBadgeInfo({ status: "modified", publishedAt: null }, "f")).toMatchObject({
      variant: "info",
      label: "Opublikowana (zmiany)",
      isPublished: true,
    })
    expect(getPublishBadgeInfo({ status: "draft", publishedAt: null })).toMatchObject({
      variant: "warning",
      label: "Szkic",
      isPublished: false,
    })
  })
})
