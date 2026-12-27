import { describe, expect, it } from "vitest"
import { fromStrapiTime, slugifyPolish, toStrapiTime } from "@/lib/formatters"

describe("Polish slugs and Strapi time formatting", () => {
  it("transliterates Polish diacritics into clean URL slugs", () => {
    expect(slugifyPolish("Żółta Łódź – Świąteczne Zajęcia 2026!")).toBe(
      "zolta-lodz-swiateczne-zajecia-2026"
    )
  })

  it("converts HH:mm to Strapi HH:mm:ss.SSS time format and back", () => {
    expect(toStrapiTime("08:00")).toBe("08:00:00.000")
    expect(toStrapiTime("14:35:00")).toBe("14:35:00.000")
    expect(fromStrapiTime("08:00:00.000")).toBe("08:00")
  })
})
