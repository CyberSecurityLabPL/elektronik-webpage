import crypto from "node:crypto"
import { getStrapiInternalUrl } from "./config"
import { evictRefreshCache, withSingleFlightRefresh } from "./refresh-lock"
import {
  decodeJwtExpMs,
  type PanelSession,
  type PanelSessionUser,
} from "./session"

const REFRESH_COOKIE_NAME = "strapi_admin_refresh"
const PROACTIVE_REFRESH_MARGIN_MS = 60_000
const REQUEST_TIMEOUT_MS = 15_000
const REFRESH_TIMEOUT_MS = 8_000
const UPLOAD_TIMEOUT_MS = 5 * 60_000

export class StrapiAdminError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
    public readonly rotatedSession?: PanelSession
  ) {
    super(message)
    this.name = "StrapiAdminError"
  }

  /** Błąd wspólnego odświeżania może pochodzić z drugiej kopii modułu (proxy / API). */
  static [Symbol.hasInstance](value: unknown): boolean {
    return value instanceof Error && value.name === "StrapiAdminError"
  }
}

export interface AuthResult<T> {
  data: T
  session: PanelSession
  rotated: boolean
}

export interface StrapiAdminPermission {
  id?: number
  action: string
  subject: string | null
  properties?: Record<string, unknown>
  conditions?: string[]
}

export interface StrapiContentTypeMeta {
  uid: string
  apiID?: string
  kind: "collectionType" | "singleType"
  isDisplayed?: boolean
  info: {
    displayName: string
    singularName?: string
    pluralName?: string
    description?: string
  }
  options?: {
    draftAndPublish?: boolean
  }
  attributes?: Record<string, Record<string, unknown>>
}

export interface StrapiComponentMeta {
  uid: string
  category?: string
  info: {
    displayName: string
  }
  attributes: Record<string, Record<string, unknown>>
}

export interface StrapiMediaFile {
  id: number
  documentId?: string
  name: string
  alternativeText?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  formats?: Record<string, { url: string; width: number; height: number }> | null
  mime: string
  size: number
  url: string
  ext?: string
  createdAt?: string
  updatedAt?: string
  folderPath?: string
}

export interface StrapiFolderNode {
  id: number
  name: string
  children?: StrapiFolderNode[]
}

export interface StrapiRelationRef {
  id: number
  documentId: string
  [key: string]: unknown
}

/** Fetch do Strapi z limitem czasu. Brak odpowiedzi zgłasza jako błąd 503. */
async function strapiFetch(
  path: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  try {
    return await fetch(`${getStrapiInternalUrl()}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    console.error(
      `Strapi nie odpowiada (${init.method ?? "GET"} ${path.split("?")[0]}):`,
      err instanceof Error ? err.message : err
    )
    throw new StrapiAdminError("Strapi nie odpowiada.", 503)
  }
}

/** Strapi odrzuciło sesję, więc trzeba zalogować się ponownie. */
export function isSessionRejected(err: unknown): boolean {
  return err instanceof StrapiAdminError && err.status === 401
}

function extractRefreshCookie(headers: Headers): string | null {
  const cookies: string[] = []
  const withGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[]
  }
  if (typeof withGetSetCookie.getSetCookie === "function") {
    cookies.push(...withGetSetCookie.getSetCookie())
  }
  const combined = headers.get("set-cookie")
  if (combined && cookies.length === 0) {
    cookies.push(combined)
  }
  for (const raw of cookies) {
    const match = raw.match(
      new RegExp(`(?:^|[;,\\s])${REFRESH_COOKIE_NAME}=([^;]+)`)
    )
    if (match?.[1]) {
      return match[1]
    }
  }
  return null
}

async function parseErrorBody(res: Response): Promise<{
  message: string
  details?: unknown
}> {
  try {
    const json = (await res.json()) as {
      error?: { message?: string; details?: unknown }
      message?: string
    }
    return {
      message: json?.error?.message || json?.message || `HTTP ${res.status}`,
      details: json?.error?.details,
    }
  } catch {
    return { message: `HTTP ${res.status}` }
  }
}

export async function loginAdmin(
  email: string,
  password: string,
  rememberMe = false
): Promise<PanelSession> {
  const deviceId = crypto.randomUUID()
  const res = await strapiFetch("/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, rememberMe, deviceId }),
  })

  if (!res.ok) {
    const err = await parseErrorBody(res)
    throw new StrapiAdminError(err.message, res.status, err.details)
  }

  const json = (await res.json()) as {
    data?: {
      token?: string
      accessToken?: string
      user?: PanelSessionUser
    }
  }
  const accessToken = json.data?.accessToken || json.data?.token
  const user = json.data?.user
  const refreshToken = extractRefreshCookie(res.headers)

  if (!accessToken || !user || !refreshToken) {
    throw new StrapiAdminError(
      "Nieprawidłowa odpowiedź logowania z serwera Strapi.",
      502
    )
  }

  let roles = Array.isArray(user.roles)
    ? user.roles.map((r) => ({ id: r.id, name: r.name, code: r.code }))
    : []

  if (roles.length === 0) {
    try {
      const meRes = await strapiFetch("/admin/users/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (meRes.ok) {
        const meJson = (await meRes.json()) as {
          data?: { roles?: Array<{ id: number; name: string; code: string }> }
        }
        if (Array.isArray(meJson.data?.roles)) {
          roles = meJson.data.roles.map((r) => ({
            id: r.id,
            name: r.name,
            code: r.code,
          }))
        }
      }
    } catch {
      // Non-fatal: permissions endpoint still enforces RBAC.
    }
  }

  return {
    accessToken,
    accessExpiresAt: decodeJwtExpMs(accessToken),
    refreshToken,
    deviceId,
    rememberMe,
    issuedAt: Date.now(),
    user: {
      id: user.id,
      firstname: user.firstname ?? "",
      lastname: user.lastname ?? null,
      email: user.email,
      roles,
    },
  }
}

export async function refreshSession(
  session: PanelSession
): Promise<PanelSession> {
  return withSingleFlightRefresh(session.refreshToken, async () => {
    const res = await strapiFetch(
      "/admin/access-token",
      {
        method: "POST",
        headers: {
          Cookie: `${REFRESH_COOKIE_NAME}=${session.refreshToken}`,
        },
      },
      REFRESH_TIMEOUT_MS
    )

    if (!res.ok) {
      const err = await parseErrorBody(res)
      const rejected = [400, 401, 403].includes(res.status)
      throw new StrapiAdminError(
        err.message,
        rejected ? 401 : res.status,
        err.details
      )
    }

    const json = (await res.json()) as {
      data?: { token?: string; accessToken?: string }
    }
    const newAccessToken = json.data?.token || json.data?.accessToken
    const newRefreshToken =
      extractRefreshCookie(res.headers) || session.refreshToken

    if (!newAccessToken) {
      throw new StrapiAdminError("Nie udało się odświeżyć tokenu sesji.", 401)
    }

    return {
      ...session,
      accessToken: newAccessToken,
      accessExpiresAt: decodeJwtExpMs(newAccessToken),
      refreshToken: newRefreshToken,
    }
  })
}

export async function logoutAdmin(session: PanelSession): Promise<void> {
  let activeSession = session
  try {
    if (activeSession.accessExpiresAt - Date.now() < PROACTIVE_REFRESH_MARGIN_MS) {
      try {
        activeSession = await refreshSession(activeSession)
      } catch {
        // Proceed with current token best-effort if refresh fails.
      }
    }
    await strapiFetch("/admin/logout", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${activeSession.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ deviceId: activeSession.deviceId }),
    })
  } catch {
    // Best-effort revoke; cookie is cleared regardless.
  } finally {
    evictRefreshCache(session.refreshToken)
    if (activeSession.refreshToken !== session.refreshToken) {
      evictRefreshCache(activeSession.refreshToken)
    }
  }
}

export async function strapiAdminRequest<T>(
  initialSession: PanelSession,
  path: string,
  init: RequestInit = {}
): Promise<AuthResult<T>> {
  let session = initialSession
  let rotated = false

  if (session.accessExpiresAt - Date.now() < PROACTIVE_REFRESH_MARGIN_MS) {
    session = await refreshSession(session)
    rotated = true
  }

  const execute = (tok: string) => {
    const headers = new Headers(init.headers)
    headers.set("Authorization", `Bearer ${tok}`)
    const isFormData =
      typeof FormData !== "undefined" && init.body instanceof FormData
    if (!isFormData && init.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json")
    }
    return strapiFetch(
      path,
      { ...init, headers },
      isFormData ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS
    )
  }

  let res: Response
  try {
    res = await execute(session.accessToken)
    if (res.status === 401 && !rotated) {
      session = await refreshSession(session)
      rotated = true
      res = await execute(session.accessToken)
    }
  } catch (err) {
    // Nowy token musi trafić do ciasteczka, nawet gdy samo zapytanie się nie udało.
    if (rotated && err instanceof StrapiAdminError && !err.rotatedSession) {
      throw new StrapiAdminError(err.message, err.status, err.details, session)
    }
    throw err
  }

  if (!res.ok) {
    const err = await parseErrorBody(res)
    throw new StrapiAdminError(
      err.message,
      res.status,
      err.details,
      rotated ? session : undefined
    )
  }

  if (res.status === 204) {
    return { data: null as T, session, rotated }
  }

  const contentType = res.headers.get("content-type") ?? ""
  const data = contentType.includes("application/json")
    ? ((await res.json()) as T)
    : ((await res.text()) as unknown as T)

  return { data, session, rotated }
}

/* ----------------------------- Admin Metadata ----------------------------- */

export async function getMe(
  session: PanelSession
): Promise<AuthResult<PanelSessionUser>> {
  const res = await strapiAdminRequest<{
    data?: {
      id: number
      firstname?: string | null
      lastname?: string | null
      email: string
      roles?: Array<{ id: number; name: string; code: string }>
    }
  }>(session, "/admin/users/me")

  const raw = res.data?.data
  if (!raw) {
    return {
      data: res.session.user,
      session: res.session,
      rotated: res.rotated,
    }
  }

  const user: PanelSessionUser = {
    id: raw.id,
    firstname: raw.firstname ?? "",
    lastname: raw.lastname ?? null,
    email: raw.email,
    roles: Array.isArray(raw.roles)
      ? raw.roles.map((r) => ({ id: r.id, name: r.name, code: r.code }))
      : [],
  }

  return {
    data: user,
    session: { ...res.session, user },
    rotated: res.rotated,
  }
}

export interface StrapiAdminUserSummary {
  id: number
  firstname: string
  lastname: string | null
  email: string
  isActive: boolean
  roles: Array<{ id: number; name: string; code: string }>
}

export async function listAdminUsers(
  session: PanelSession
): Promise<AuthResult<StrapiAdminUserSummary[]>> {
  const res = await strapiAdminRequest<{
    data?: {
      results?: Array<{
        id: number
        firstname?: string | null
        lastname?: string | null
        email: string
        isActive?: boolean
        roles?: Array<{ id: number; name: string; code: string }>
      }>
    }
  }>(session, "/admin/users?page=1&pageSize=100")

  const rawList = res.data?.data?.results ?? []
  const users: StrapiAdminUserSummary[] = rawList.map((u) => ({
    id: u.id,
    firstname: u.firstname ?? "",
    lastname: u.lastname ?? null,
    email: u.email,
    isActive: u.isActive !== false,
    roles: Array.isArray(u.roles)
      ? u.roles.map((r) => ({ id: r.id, name: r.name, code: r.code }))
      : [],
  }))

  return {
    data: users,
    session: res.session,
    rotated: res.rotated,
  }
}

export async function getMyPermissions(
  session: PanelSession
): Promise<AuthResult<StrapiAdminPermission[]>> {
  const res = await strapiAdminRequest<{ data?: StrapiAdminPermission[] }>(
    session,
    "/admin/users/me/permissions"
  )
  return {
    data: res.data?.data ?? [],
    session: res.session,
    rotated: res.rotated,
  }
}

export async function getContentTypes(
  session: PanelSession
): Promise<AuthResult<StrapiContentTypeMeta[]>> {
  const res = await strapiAdminRequest<{ data?: StrapiContentTypeMeta[] }>(
    session,
    "/content-manager/content-types"
  )
  return {
    data: res.data?.data ?? [],
    session: res.session,
    rotated: res.rotated,
  }
}

export async function getComponents(
  session: PanelSession
): Promise<AuthResult<StrapiComponentMeta[]>> {
  const res = await strapiAdminRequest<{ data?: StrapiComponentMeta[] }>(
    session,
    "/content-manager/components"
  )
  return {
    data: res.data?.data ?? [],
    session: res.session,
    rotated: res.rotated,
  }
}

/* ---------------------------- Collection Types ---------------------------- */

export interface ListCollectionParams {
  page?: number
  pageSize?: number
  sort?: string
  q?: string
  status?: "draft" | "published" | ""
  filters?: Record<string, string>
}

function safeUidSegment(uid: string): string {
  if (!/^[a-z0-9-]+::[a-z0-9-]+\.[a-z0-9-]+$/i.test(uid)) {
    throw new StrapiAdminError(`Nieprawidłowy identyfikator modelu: ${uid}`, 400)
  }
  return uid
}

function safeDocumentIdSegment(documentId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(documentId)) {
    throw new StrapiAdminError(
      "Nieprawidłowy identyfikator dokumentu.",
      400
    )
  }
  return documentId
}

export async function listCollection<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  params: ListCollectionParams = {}
): Promise<
  AuthResult<{
    results: T[]
    pagination: {
      page: number
      pageSize: number
      pageCount: number
      total: number
    }
  }>
> {
  const sp = new URLSearchParams()
  if (params.page) sp.set("page", String(params.page))
  if (params.pageSize) sp.set("pageSize", String(params.pageSize))
  if (params.sort) sp.set("sort", params.sort)
  if (params.q) sp.set("_q", params.q)
  if (params.status === "draft") {
    sp.set("filters[$and][0][__status][$eq]", "draft")
  } else if (params.status === "published") {
    sp.set("filters[$and][0][__status][$eq]", "published")
  }
  if (params.filters) {
    for (const [k, v] of Object.entries(params.filters)) {
      sp.set(k, v)
    }
  }
  const qs = sp.toString()
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}${qs ? `?${qs}` : ""}`
  )
}

export async function getDocument<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  documentId: string,
  status?: "draft" | "published"
): Promise<AuthResult<{ data: T; meta?: Record<string, unknown> }>> {
  const qs = status ? `?status=${status}` : ""
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}${qs}`
  )
}

export async function createDocument<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  data: Record<string, unknown>
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}`,
    { method: "POST", body: JSON.stringify(data) }
  )
}

export async function updateDocument<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  documentId: string,
  data: Record<string, unknown>
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}`,
    { method: "PUT", body: JSON.stringify(data) }
  )
}

export async function deleteDocument(
  session: PanelSession,
  uid: string,
  documentId: string
): Promise<AuthResult<unknown>> {
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}`,
    { method: "DELETE" }
  )
}

export async function publishDocument<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  documentId: string | null,
  data?: Record<string, unknown>
): Promise<AuthResult<{ data: T }>> {
  const safeUid = safeUidSegment(uid)
  const path = documentId
    ? `/content-manager/collection-types/${safeUid}/${safeDocumentIdSegment(documentId)}/actions/publish`
    : `/content-manager/collection-types/${safeUid}/actions/publish`
  return strapiAdminRequest(session, path, {
    method: "POST",
    body: JSON.stringify(data ?? {}),
  })
}

export async function unpublishDocument<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  documentId: string
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}/actions/unpublish`,
    { method: "POST", body: JSON.stringify({}) }
  )
}

/** Przywraca szkic do stanu opublikowanego na stronie. */
export async function discardDraft<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  documentId: string
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/collection-types/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}/actions/discard`,
    { method: "POST", body: JSON.stringify({}) }
  )
}

/* ------------------------------ Single Types ------------------------------ */

export async function getSingleType<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  status?: "draft" | "published"
): Promise<AuthResult<{ data: T | null; meta?: Record<string, unknown> }>> {
  const qs = status ? `?status=${status}` : ""
  try {
    return await strapiAdminRequest(
      session,
      `/content-manager/single-types/${safeUidSegment(uid)}${qs}`
    )
  } catch (err) {
    if (err instanceof StrapiAdminError && err.status === 404) {
      return {
        data: { data: null },
        session: err.rotatedSession ?? session,
        rotated: Boolean(err.rotatedSession),
      }
    }
    throw err
  }
}

export async function updateSingleType<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  data: Record<string, unknown>
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/single-types/${safeUidSegment(uid)}`,
    { method: "PUT", body: JSON.stringify(data) }
  )
}

export async function publishSingleType<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string,
  data?: Record<string, unknown>
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/single-types/${safeUidSegment(uid)}/actions/publish`,
    { method: "POST", body: JSON.stringify(data ?? {}) }
  )
}

export async function unpublishSingleType<T = Record<string, unknown>>(
  session: PanelSession,
  uid: string
): Promise<AuthResult<{ data: T }>> {
  return strapiAdminRequest(
    session,
    `/content-manager/single-types/${safeUidSegment(uid)}/actions/unpublish`,
    { method: "POST", body: JSON.stringify({}) }
  )
}

/* -------------------------------- Relations ------------------------------- */

export async function getRelations(
  initialSession: PanelSession,
  uid: string,
  documentId: string,
  field: string,
  pageSize = 100
): Promise<AuthResult<{ results: StrapiRelationRef[] }>> {
  const safePageSize = Math.min(100, Math.max(1, pageSize))
  let session = initialSession
  let rotated = false
  const all: StrapiRelationRef[] = []

  for (let page = 1; ; page++) {
    const res = await strapiAdminRequest<{
      results?: StrapiRelationRef[]
      pagination?: { page: number; pageCount: number }
    }>(
      session,
      `/content-manager/relations/${safeUidSegment(uid)}/${safeDocumentIdSegment(documentId)}/${encodeURIComponent(field)}?page=${page}&pageSize=${safePageSize}`
    )
    session = res.session
    rotated = rotated || res.rotated
    const batch = res.data?.results ?? []
    all.push(...batch)
    const pageCount = res.data?.pagination?.pageCount ?? 1
    if (page >= pageCount || batch.length === 0) break
  }

  // Strapi 5 CM /relations returns items with ordering: 'desc' (newest-first),
  // opposite to public REST API ascending order shown on the live website.
  all.reverse()

  return { data: { results: all }, session, rotated }
}

export async function listAllCollection<T = Record<string, unknown>>(
  initialSession: PanelSession,
  uid: string
): Promise<AuthResult<T[]>> {
  let session = initialSession
  let rotated = false
  const all: T[] = []

  for (let page = 1; ; page++) {
    const res = await listCollection<T>(session, uid, {
      page,
      pageSize: 100,
    })
    session = res.session
    rotated = rotated || res.rotated
    const batch = res.data?.results ?? []
    all.push(...batch)
    const pageCount = res.data?.pagination?.pageCount ?? 1
    if (page >= pageCount || batch.length === 0) break
  }

  return { data: all, session, rotated }
}

/* ------------------------------ Media Library ----------------------------- */

export async function listMediaFiles(
  session: PanelSession,
  opts: {
    page?: number
    pageSize?: number
    q?: string
    folderId?: number | null
    sort?: string
  } = {}
): Promise<
  AuthResult<{
    results: StrapiMediaFile[]
    pagination: {
      page: number
      pageSize: number
      pageCount: number
      total: number
    }
  }>
> {
  const sp = new URLSearchParams()
  sp.set("sort", opts.sort || "createdAt:DESC")
  sp.set("page", String(opts.page ?? 1))
  sp.set("pageSize", String(opts.pageSize ?? 24))
  if (opts.q) {
    sp.set("filters[$and][0][name][$containsi]", opts.q)
  }
  if (opts.folderId !== undefined && opts.folderId !== null) {
    sp.set("filters[$and][1][folder][id][$eq]", String(opts.folderId))
  }
  return strapiAdminRequest(session, `/upload/files?${sp.toString()}`)
}

export async function uploadMediaFiles(
  session: PanelSession,
  formData: FormData,
  folderId?: number | null
): Promise<AuthResult<StrapiMediaFile[]>> {
  const out = new FormData()
  const files = formData.getAll("files")
  for (const f of files) {
    out.append("files", f)
  }
  const existingInfo = formData.get("fileInfo")
  if (folderId !== undefined && folderId !== null) {
    let parsedRaw: unknown = null
    if (typeof existingInfo === "string" && existingInfo.trim()) {
      try {
        parsedRaw = JSON.parse(existingInfo)
      } catch {
        parsedRaw = null
      }
    }
    if (files.length > 1) {
      const existingArr = Array.isArray(parsedRaw) ? parsedRaw : null
      const existingObj =
        !existingArr && parsedRaw && typeof parsedRaw === "object"
          ? (parsedRaw as Record<string, unknown>)
          : {}
      const infoArray = files.map((f, idx) => {
        const entry =
          existingArr && existingArr[idx] && typeof existingArr[idx] === "object"
            ? (existingArr[idx] as Record<string, unknown>)
            : existingObj
        const fileName =
          typeof entry.name === "string" && entry.name.trim()
            ? entry.name
            : f instanceof File
              ? f.name
              : undefined
        return {
          ...entry,
          ...(fileName ? { name: fileName } : {}),
          folder: folderId,
        }
      })
      out.set("fileInfo", JSON.stringify(infoArray))
    } else {
      const existingObj =
        parsedRaw && typeof parsedRaw === "object" && !Array.isArray(parsedRaw)
          ? (parsedRaw as Record<string, unknown>)
          : {}
      out.set("fileInfo", JSON.stringify({ ...existingObj, folder: folderId }))
    }
  } else if (typeof existingInfo === "string" && existingInfo.trim()) {
    out.set("fileInfo", existingInfo)
  }

  return strapiAdminRequest<StrapiMediaFile[]>(session, "/upload", {
    method: "POST",
    body: out,
  })
}

export async function updateMediaFile(
  session: PanelSession,
  id: number,
  fileInfo: { name?: string; alternativeText?: string; caption?: string }
): Promise<AuthResult<StrapiMediaFile>> {
  const fd = new FormData()
  fd.append("fileInfo", JSON.stringify(fileInfo))
  return strapiAdminRequest<StrapiMediaFile>(session, `/upload?id=${id}`, {
    method: "POST",
    body: fd,
  })
}

export async function deleteMediaFile(
  session: PanelSession,
  id: number
): Promise<AuthResult<unknown>> {
  return strapiAdminRequest(session, `/upload/files/${id}`, {
    method: "DELETE",
  })
}

export async function getFolderStructure(
  session: PanelSession
): Promise<AuthResult<StrapiFolderNode[]>> {
  const res = await strapiAdminRequest<{ data?: StrapiFolderNode[] }>(
    session,
    "/upload/folder-structure"
  )
  return {
    data: res.data?.data ?? [],
    session: res.session,
    rotated: res.rotated,
  }
}

function findFolderByName(
  nodes: StrapiFolderNode[],
  target: string
): number | null {
  for (const node of nodes) {
    if (node.name.toLowerCase() === target.toLowerCase()) {
      return node.id
    }
    if (node.children?.length) {
      const nested = findFolderByName(node.children, target)
      if (nested !== null) return nested
    }
  }
  return null
}

export const DEFAULT_UPLOAD_FOLDER_NAME = "uploads"

export async function createMediaFolder(
  session: PanelSession,
  name: string,
  parent: number | null = null
): Promise<AuthResult<{ id: number; name: string }>> {
  const cleanName = name.trim()
  if (!cleanName) {
    throw new StrapiAdminError("Nazwa folderu jest wymagana.", 400)
  }
  const created = await strapiAdminRequest<{
    data?: { id: number; name?: string }
  }>(session, "/upload/folders", {
    method: "POST",
    body: JSON.stringify({ name: cleanName, parent }),
  })
  if (!created.data?.data?.id) {
    throw new StrapiAdminError(
      `Nie udało się utworzyć folderu ${cleanName}.`,
      500
    )
  }
  return {
    data: {
      id: created.data.data.id,
      name: created.data.data.name ?? cleanName,
    },
    session: created.session,
    rotated: created.rotated,
  }
}

export async function ensureNamedFolderId(
  session: PanelSession,
  folderName: string
): Promise<AuthResult<number>> {
  const tree = await getFolderStructure(session)
  const existing = findFolderByName(tree.data, folderName)
  if (existing !== null) {
    return { data: existing, session: tree.session, rotated: tree.rotated }
  }
  const created = await createMediaFolder(tree.session, folderName, null)
  return {
    data: created.data.id,
    session: created.session,
    rotated: tree.rotated || created.rotated,
  }
}

export async function ensureGalleryFolderId(
  session: PanelSession
): Promise<AuthResult<number>> {
  return ensureNamedFolderId(session, "gallery")
}
