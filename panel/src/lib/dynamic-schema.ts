import { getPolishLabel } from "./polish-labels"
import type { StrapiContentTypeMeta } from "./strapi-admin"

const SYSTEM_FIELDS = new Set([
  "id",
  "documentId",
  "createdAt",
  "updatedAt",
  "publishedAt",
  "createdBy",
  "updatedBy",
  "locale",
  "localizations",
  "strapi_stage",
  "strapi_assignee",
  "strapi_position",
])

export type DynamicFieldKind =
  | "string"
  | "text"
  | "richtext"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "enumeration"
  | "email"
  | "uid"
  | "media"
  | "json"
  | "unsupported"

export interface DynamicFieldSpec {
  name: string
  label: string
  kind: DynamicFieldKind
  required: boolean
  enumValues?: string[]
  multiple?: boolean
}

export interface SchemaAnalysis {
  uid: string
  displayName: string
  kind: "collectionType" | "singleType"
  draftAndPublish: boolean
  hasDynamicZone: boolean
  fields: DynamicFieldSpec[]
  primaryField: string
}

export function analyzeContentTypeSchema(
  ct: StrapiContentTypeMeta
): SchemaAnalysis {
  const attrs = ct.attributes ?? {}
  let hasDynamicZone = false
  const fields: DynamicFieldSpec[] = []

  for (const [name, raw] of Object.entries(attrs)) {
    if (SYSTEM_FIELDS.has(name)) continue
    const type = String(raw.type ?? "")
    if (type === "dynamiczone") {
      hasDynamicZone = true
      continue
    }

    let kind: DynamicFieldKind = "unsupported"
    if (type === "string") kind = "string"
    else if (type === "text") kind = "text"
    else if (type === "richtext") kind = "richtext"
    else if (
      type === "integer" ||
      type === "biginteger" ||
      type === "decimal" ||
      type === "float"
    ) {
      kind = "number"
    } else if (type === "boolean") kind = "boolean"
    else if (type === "date") kind = "date"
    else if (type === "datetime") kind = "datetime"
    else if (type === "time") kind = "time"
    else if (type === "enumeration") kind = "enumeration"
    else if (type === "email") kind = "email"
    else if (type === "uid") kind = "uid"
    else if (type === "media") {
      if (raw.multiple) continue
      kind = "media"
    }
    else if (type === "json") kind = "json"
    else continue

    fields.push({
      name,
      label: getPolishLabel(name),
      kind,
      required: Boolean(raw.required),
      enumValues: Array.isArray(raw.enum)
        ? raw.enum.map(String)
        : undefined,
      multiple: Boolean(raw.multiple),
    })
  }

  const preferredPrimary = ["title", "name", "heading", "question", "fullname", "slug"]
  const primaryField =
    preferredPrimary.find((p) => fields.some((f) => f.name === p)) ||
    fields[0]?.name ||
    "documentId"

  return {
    uid: ct.uid,
    displayName: getPolishLabel(ct.uid, ct.info.displayName),
    kind: ct.kind,
    draftAndPublish: ct.options?.draftAndPublish !== false,
    hasDynamicZone,
    fields,
    primaryField,
  }
}
