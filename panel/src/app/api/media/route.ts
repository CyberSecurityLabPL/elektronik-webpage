import { handlePanelRequest } from "@/lib/api-helpers"
import { readPanelSettings } from "@/lib/panel-settings"
import * as strapiAdmin from "@/lib/strapi-admin"

const ALLOWED_MEDIA_SORTS = new Set([
  "id:ASC",
  "id:DESC",
  "createdAt:ASC",
  "createdAt:DESC",
  "name:ASC",
  "name:DESC",
])

export async function GET(req: Request) {
  const url = new URL(req.url)
  const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1)
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("pageSize") || "24") || 24)
  )
  const q = url.searchParams.get("q") || undefined
  const galleryOnly = url.searchParams.get("gallery") === "true"
  const loadAll = url.searchParams.get("all") === "true"
  const rawSort = url.searchParams.get("sort") || ""
  const sort = ALLOWED_MEDIA_SORTS.has(rawSort)
    ? rawSort
    : galleryOnly
      ? "id:ASC"
      : "createdAt:DESC"

  return handlePanelRequest(req, {}, async (session) => {
    let curSession = session
    let rotated = false
    let folderId: number | null = null

    if (galleryOnly) {
      const folderRes = await strapiAdmin.ensureGalleryFolderId(curSession)
      curSession = folderRes.session
      rotated = rotated || folderRes.rotated
      folderId = folderRes.data
    }

    if (loadAll) {
      const allFiles: strapiAdmin.StrapiMediaFile[] = []
      let lastPagination = {
        page: 1,
        pageSize: 100,
        pageCount: 1,
        total: 0,
      }
      const MAX_PAGES = 10
      for (let p = 1; p <= MAX_PAGES; p++) {
        const res = await strapiAdmin.listMediaFiles(curSession, {
          page: p,
          pageSize: 100,
          q,
          folderId,
          sort,
        })
        curSession = res.session
        rotated = rotated || res.rotated
        const batch = res.data?.results ?? []
        allFiles.push(...batch)
        if (res.data?.pagination) lastPagination = res.data.pagination
        if (p >= (res.data?.pagination?.pageCount ?? 1) || batch.length === 0) {
          break
        }
      }
      return {
        payload: {
          results: allFiles,
          pagination: {
            ...lastPagination,
            page: 1,
            pageSize: allFiles.length,
            pageCount: 1,
            total: allFiles.length,
          },
          folderId,
        },
        session: curSession,
        rotated,
      }
    }

    const res = await strapiAdmin.listMediaFiles(curSession, {
      page,
      pageSize,
      q,
      folderId,
      sort,
    })
    return {
      payload: { ...res.data, folderId },
      session: res.session,
      rotated: rotated || res.rotated,
    }
  })
}

export async function POST(req: Request) {
  return handlePanelRequest(
    req,
    { mutate: true, revalidateReason: "media:upload" },
    async (session) => {
      const formData = await req.formData()
      const isGallery = formData.get("gallery") === "true"
      const rawFolderId = formData.get("folderId")

      let curSession = session
      let rotated = false
      let folderId: number | null =
        typeof rawFolderId === "string" && /^\d+$/.test(rawFolderId)
          ? Number(rawFolderId)
          : null

      if (isGallery) {
        const fRes = await strapiAdmin.ensureGalleryFolderId(curSession)
        curSession = fRes.session
        rotated = rotated || fRes.rotated
        folderId = fRes.data
      } else if (folderId === null) {
        const settings = await readPanelSettings()
        if (settings.defaultUploadFolderId === 0) {
          folderId = null
        } else if (settings.defaultUploadFolderId !== null) {
          folderId = settings.defaultUploadFolderId
        } else {
          try {
            const fRes = await strapiAdmin.ensureNamedFolderId(
              curSession,
              strapiAdmin.DEFAULT_UPLOAD_FOLDER_NAME
            )
            curSession = fRes.session
            rotated = rotated || fRes.rotated
            folderId = fRes.data
          } catch (err) {
            if (err instanceof strapiAdmin.StrapiAdminError && err.rotatedSession) {
              curSession = err.rotatedSession
              rotated = true
            }
            // Fall back to root if the current role lacks folder-creation permissions
            folderId = null
          }
        }
      }

      const res = await strapiAdmin.uploadMediaFiles(
        curSession,
        formData,
        folderId
      )
      return {
        payload: { files: res.data },
        session: res.session,
        rotated: rotated || res.rotated,
      }
    }
  )
}
