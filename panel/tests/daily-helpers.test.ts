import { describe, expect, it } from "vitest"
import {
  appendAuthorSignature,
  appendSubstitutionSignature,
  getDefaultSchoolDate,
  normalizeArticlePayload,
  readAuthorSignature,
  resolveInitialSignatureState,
  shiftSchoolDate,
  stripSubstitutionSignature,
} from "@/lib/daily-helpers"
import { formatUpdatedBy } from "@/lib/panel-client"

describe("daily editor helpers", () => {
  it("advances Saturday and Sunday to Monday in Europe/Warsaw", () => {
    expect(getDefaultSchoolDate(new Date("2026-12-26T12:00:00Z"))).toBe(
      "2026-12-28"
    )
    expect(getDefaultSchoolDate(new Date("2026-12-27T12:00:00Z"))).toBe(
      "2026-12-28"
    )
    expect(getDefaultSchoolDate(new Date("2026-12-28T12:00:00Z"))).toBe(
      "2026-12-28"
    )
  })

  it("clears empty optional redirect, seo, and customDate on article save", () => {
    const out = normalizeArticlePayload({
      title: "Test",
      description: "Opis",
      content: "Treść",
      imageId: 42,
      customDate: "",
      redirectName: "   ",
      redirectUrl: "",
      seoTitle: "",
      seoDescription: "",
    })
    expect(out.image).toBe(42)
    expect(out.redirect).toBeNull()
    expect(out.seo).toBeNull()
    expect(out.customDate).toBeNull()
  })

  it("preserves existing extra SEO fields (metaImage, keywords, canonicalURL) on update", () => {
    const out = normalizeArticlePayload({
      title: "Test",
      description: "Opis",
      content: "Treść",
      imageId: null,
      customDate: "",
      redirectName: "",
      redirectUrl: "",
      seoTitle: "Nowy tytuł SEO",
      seoDescription: "Nowy opis SEO wystarczająco długi dla wymagań Strapi.",
      existingSeo: {
        id: 12,
        metaTitle: "Stary",
        metaDescription: "Stary opis",
        metaImage: { id: 99, url: "/uploads/og.png" },
        keywords: "elektronik, szkoła",
        canonicalURL: "https://elektronik.zgora.pl/test",
      },
    })
    expect(out.seo).toEqual({
      metaTitle: "Nowy tytuł SEO",
      metaDescription: "Nowy opis SEO wystarczająco długi dla wymagań Strapi.",
      metaImage: 99,
      keywords: "elektronik, szkoła",
      canonicalURL: "https://elektronik.zgora.pl/test",
    })
  })

  it("shifts school dates across weekends and manages locked substitution signatures", () => {
    // Friday -> Monday, Monday -> Friday
    expect(shiftSchoolDate("2026-12-25", 1)).toBe("2026-12-28")
    expect(shiftSchoolDate("2026-12-28", -1)).toBe("2026-12-25")

    const withSig = appendSubstitutionSignature(
      "### Nieobecni nauczyciele\n\nJan Nowak",
      "Anna Kowalska"
    )
    expect(withSig).toBe(
      '### Nieobecni nauczyciele\n\nJan Nowak\n\n<div align="right">Anna Kowalska</div>'
    )
    expect(stripSubstitutionSignature(withSig)).toBe(
      "### Nieobecni nauczyciele\n\nJan Nowak"
    )
    // Re-appending never duplicates an existing signature
    expect(appendSubstitutionSignature(withSig, "Piotr Zieliński")).toBe(
      '### Nieobecni nauczyciele\n\nJan Nowak\n\n<div align="right">Piotr Zieliński</div>'
    )
  })

  it("formats last editor from updatedBy or createdBy", () => {
    expect(
      formatUpdatedBy({
        updatedBy: { firstname: "Anna", lastname: "Nowak" },
      })
    ).toBe("Anna Nowak")
    expect(
      formatUpdatedBy({
        updatedBy: null,
        createdBy: { email: "admin@elektronik.zgora.pl" },
      })
    ).toBe("admin@elektronik.zgora.pl")
    expect(formatUpdatedBy(null)).toBeNull()
  })

  it("applies signatures only to new/staff posts and lets Super Admin override or leave old/admin posts untouched", () => {
    // New post by regular staff -> auto-signed with staff name
    expect(
      resolveInitialSignatureState({
        isNew: true,
        isSuperAdmin: false,
        currentUserName: "Anna Nowak",
      })
    ).toEqual({ enabled: true, value: "Anna Nowak" })

    // New post by Super Admin -> disabled by default, value prefilled for opt-in override
    expect(
      resolveInitialSignatureState({
        isNew: true,
        isSuperAdmin: true,
        currentUserName: "Admin Jan",
      })
    ).toEqual({ enabled: false, value: "Admin Jan" })

    // Substitutions: signature follows whoever saved the day last
    expect(
      resolveInitialSignatureState({
        isNew: false,
        isSuperAdmin: false,
        existingContent: 'Treść\n\n<div align="right">Anna Nowak</div>',
        createdById: 2,
        currentUserId: 3,
        currentUserName: "Marek Kowalski",
      })
    ).toEqual({ enabled: true, value: "Marek Kowalski" })

    // Existing staff-signed post edited by Super Admin -> enabled & editable/disableable
    expect(
      resolveInitialSignatureState({
        isNew: false,
        isSuperAdmin: true,
        existingContent: 'Treść\n\n<div align="right">Anna Nowak</div>',
        createdById: 2,
        currentUserId: 1,
        currentUserName: "Admin Jan",
      })
    ).toEqual({ enabled: true, value: "Admin Jan" })

    // Existing old / API-key post (no createdBy, no signature) edited by staff -> untouched!
    expect(
      resolveInitialSignatureState({
        isNew: false,
        isSuperAdmin: false,
        existingContent: "Stary wpis z 2023 roku",
        createdById: null,
        currentUserId: 3,
        currentUserName: "Marek Kowalski",
      })
    ).toEqual({ enabled: false, value: "Marek Kowalski" })

    // Existing Super Admin post (createdBy: 1, no signature) edited by staff -> untouched!
    expect(
      resolveInitialSignatureState({
        isNew: false,
        isSuperAdmin: false,
        existingContent: "Wpis administratora",
        createdById: 1,
        currentUserId: 3,
        currentUserName: "Marek Kowalski",
      })
    ).toEqual({ enabled: false, value: "Marek Kowalski" })
  })

  it("keeps the original author when someone else edits a signed article", () => {
    const signed = 'Treść\n\n<div align="right">Anna Nowak</div>'
    for (const isSuperAdmin of [false, true]) {
      expect(
        resolveInitialSignatureState({
          isNew: false,
          isSuperAdmin,
          existingContent: signed,
          createdById: 2,
          currentUserId: 3,
          currentUserName: "Marek Kowalski",
          keepExisting: true,
        })
      ).toEqual({ enabled: true, value: "Anna Nowak" })
    }
    expect(
      appendAuthorSignature(
        "Poprawiona treść",
        "Anna Nowak",
        readAuthorSignature(signed)
      )
    ).toBe('Poprawiona treść\n\n<div align="right">Anna Nowak</div>')
  })

  it("preserves signature formatting unless the name was changed", () => {
    const original = readAuthorSignature(
      'Treść\n\n<div style="text-align: right"><strong>A &amp; B</strong></div>'
    )
    expect(original?.text).toBe("A & B")
    expect(appendAuthorSignature("Nowa", "A & B", original)).toBe(
      'Nowa\n\n<div style="text-align: right"><strong>A &amp; B</strong></div>'
    )
    expect(appendAuthorSignature("Nowa", "Redakcja", original)).toBe(
      'Nowa\n\n<div align="right">Redakcja</div>'
    )
    expect(readAuthorSignature("Bez podpisu")).toBeNull()
  })
})
