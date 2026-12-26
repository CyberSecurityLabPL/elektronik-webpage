import crypto from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import {
  DEFAULT_PANEL_SETTINGS,
  isProtectedPageSlug,
  normalizeSlugKey,
  type AlertTemplate,
  type PanelSettings,
} from "./panel-settings-shared"
import type { PanelSessionUser } from "./session"

export {
  DEFAULT_PANEL_SETTINGS,
  isProtectedPageSlug,
  normalizeSlugKey,
  type AlertTemplate,
  type PanelSettings,
}

export function isSuperAdminUser(user?: PanelSessionUser | null): boolean {
  if (!user?.roles) return false
  return user.roles.some((r) => r.code === "strapi-super-admin")
}

export function sanitizePanelSettings(raw: unknown): PanelSettings {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_PANEL_SETTINGS,
      protectedPageSlugs: [...DEFAULT_PANEL_SETTINGS.protectedPageSlugs],
      alertTemplates: DEFAULT_PANEL_SETTINGS.alertTemplates.map((t) => ({
        ...t,
      })),
    }
  }
  const obj = raw as Record<string, unknown>

  const protectedPageSlugs = Array.isArray(obj.protectedPageSlugs)
    ? Array.from(
        new Set(
          obj.protectedPageSlugs
            .filter((v): v is string => typeof v === "string")
            .map((v) => normalizeSlugKey(v))
            .filter(Boolean)
        )
      )
    : [...DEFAULT_PANEL_SETTINGS.protectedPageSlugs]

  const autoSignatureArticles =
    typeof obj.autoSignatureArticles === "boolean"
      ? obj.autoSignatureArticles
      : DEFAULT_PANEL_SETTINGS.autoSignatureArticles

  const autoSignatureSubstitutions =
    typeof obj.autoSignatureSubstitutions === "boolean"
      ? obj.autoSignatureSubstitutions
      : DEFAULT_PANEL_SETTINGS.autoSignatureSubstitutions

  const autoSaveEnabled =
    typeof obj.autoSaveEnabled === "boolean"
      ? obj.autoSaveEnabled
      : DEFAULT_PANEL_SETTINGS.autoSaveEnabled

  const rawInterval = Number(obj.autoSaveIntervalMs)
  const autoSaveIntervalMs =
    Number.isFinite(rawInterval) && rawInterval >= 1000 && rawInterval <= 60000
      ? Math.round(rawInterval)
      : DEFAULT_PANEL_SETTINGS.autoSaveIntervalMs

  const alertTemplates: AlertTemplate[] = Array.isArray(obj.alertTemplates)
    ? obj.alertTemplates
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => ({
          id:
            typeof item.id === "string" && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `tpl-${idx + 1}`,
          label:
            typeof item.label === "string" ? item.label.trim().slice(0, 80) : "",
          text:
            typeof item.text === "string" ? item.text.trim().slice(0, 500) : "",
        }))
        .filter((t) => t.label.length > 0 && t.text.length > 0)
        .slice(0, 20)
    : DEFAULT_PANEL_SETTINGS.alertTemplates.map((t) => ({ ...t }))

  let defaultUploadFolderId: number | null = null
  if (
    typeof obj.defaultUploadFolderId === "number" &&
    Number.isInteger(obj.defaultUploadFolderId) &&
    obj.defaultUploadFolderId >= 0
  ) {
    defaultUploadFolderId = obj.defaultUploadFolderId
  }

  return {
    protectedPageSlugs,
    autoSignatureArticles,
    autoSignatureSubstitutions,
    autoSaveEnabled,
    autoSaveIntervalMs,
    alertTemplates,
    defaultUploadFolderId,
  }
}

export function getSettingsFilePath(): string {
  const custom = process.env.PANEL_SETTINGS_PATH?.trim()
  if (custom) return custom
  return path.join(process.cwd(), "data", "panel-settings.json")
}

let cachedSettings: { path: string; mtimeMs: number; data: PanelSettings } | null =
  null

export function resetSettingsCache(): void {
  cachedSettings = null
}

export async function readPanelSettings(): Promise<PanelSettings> {
  const filePath = getSettingsFilePath()
  try {
    const stat = await fs.stat(filePath)
    if (
      cachedSettings &&
      cachedSettings.path === filePath &&
      cachedSettings.mtimeMs === stat.mtimeMs
    ) {
      return cachedSettings.data
    }
    const raw = await fs.readFile(filePath, "utf8")
    const parsed = sanitizePanelSettings(JSON.parse(raw))
    cachedSettings = { path: filePath, mtimeMs: stat.mtimeMs, data: parsed }
    return parsed
  } catch {
    return sanitizePanelSettings(null)
  }
}

export async function writePanelSettings(
  next: unknown
): Promise<PanelSettings> {
  const sanitized = sanitizePanelSettings(next)
  const filePath = getSettingsFilePath()
  const dir = path.dirname(filePath)
  await fs.mkdir(dir, { recursive: true })
  const tmpPath = `${filePath}.tmp-${process.pid}-${crypto.randomUUID()}`
  await fs.writeFile(tmpPath, JSON.stringify(sanitized, null, 2), "utf8")
  await fs.rename(tmpPath, filePath)
  try {
    const stat = await fs.stat(filePath)
    cachedSettings = { path: filePath, mtimeMs: stat.mtimeMs, data: sanitized }
  } catch {
    cachedSettings = null
  }
  return sanitized
}
