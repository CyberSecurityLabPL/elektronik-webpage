import { describe, expect, it } from "vitest"
import { analyzeContentTypeSchema } from "@/lib/dynamic-schema"
import { getPolishLabel } from "@/lib/polish-labels"

describe("dynamic schema analysis and Polish labels", () => {
  it("flags dynamiczone models (like landing-page) for Strapi Admin handoff", () => {
    const res = analyzeContentTypeSchema({
      uid: "api::landing-page.landing-page",
      kind: "singleType",
      info: { displayName: "Landing Page" },
      attributes: {
        title: { type: "string" },
        blocks: { type: "dynamiczone", components: ["blocks.hero"] },
      },
    })
    expect(res.hasDynamicZone).toBe(true)
  })

  it("maps standard Strapi attributes to editable field specs, skips multi-media, and maps Polish labels", () => {
    const res = analyzeContentTypeSchema({
      uid: "api::question.question",
      kind: "collectionType",
      info: { displayName: "Question" },
      attributes: {
        question: { type: "string", required: true },
        answer: { type: "text" },
        attachments: { type: "media", multiple: true },
        cover: { type: "media", multiple: false },
        createdAt: { type: "datetime" },
      },
    })
    expect(res.hasDynamicZone).toBe(false)
    expect(res.fields.map((f) => f.name)).toEqual(["question", "answer", "cover"])
    expect(getPolishLabel("api::question.question")).toBe("Pytania (FAQ)")
    expect(getPolishLabel("api::sponsor.sponsor")).toBe("Sponsorzy")
  })
})
