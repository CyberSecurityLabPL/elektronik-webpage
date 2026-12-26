import { handlePanelRequest } from "@/lib/api-helpers"
import { isSuperAdminUser } from "@/lib/panel-settings"
import * as strapiAdmin from "@/lib/strapi-admin"

interface FlatFolder {
  id: number
  name: string
  pathLabel: string
}

function flattenFolders(
  nodes: strapiAdmin.StrapiFolderNode[],
  prefix = ""
): FlatFolder[] {
  const out: FlatFolder[] = []
  for (const node of nodes) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: node.id, name: node.name, pathLabel: label })
    if (node.children?.length) {
      out.push(...flattenFolders(node.children, label))
    }
  }
  return out
}

export async function GET(req: Request) {
  return handlePanelRequest(req, {}, async (session) => {
    const res = await strapiAdmin.getFolderStructure(session)
    return {
      payload: { folders: flattenFolders(res.data) },
      session: res.session,
      rotated: res.rotated,
    }
  })
}

export async function POST(req: Request) {
  return handlePanelRequest(req, { mutate: true }, async (session) => {
    const me = await strapiAdmin.getMe(session)
    let curSession = me.session
    let rotated = me.rotated
    if (!isSuperAdminUser(me.data)) {
      throw new strapiAdmin.StrapiAdminError(
        "Tworzenie folderów w ustawieniach wymaga uprawnień Super Admina.",
        403,
        undefined,
        rotated ? curSession : undefined
      )
    }

    const body = (await req.json().catch(() => null)) as {
      name?: string
    } | null
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    if (!name || name.length > 80) {
      throw new strapiAdmin.StrapiAdminError(
        "Podaj poprawną nazwę folderu (1–80 znaków).",
        400,
        undefined,
        rotated ? curSession : undefined
      )
    }

    try {
      const ensured = await strapiAdmin.ensureNamedFolderId(curSession, name)
      curSession = ensured.session
      rotated = rotated || ensured.rotated
      const tree = await strapiAdmin.getFolderStructure(curSession)
      curSession = tree.session
      rotated = rotated || tree.rotated
      return {
        payload: {
          folderId: ensured.data,
          folders: flattenFolders(tree.data),
        },
        session: curSession,
        rotated,
        status: 201,
      }
    } catch (err) {
      if (
        rotated &&
        err instanceof strapiAdmin.StrapiAdminError &&
        !err.rotatedSession
      ) {
        throw new strapiAdmin.StrapiAdminError(
          err.message,
          err.status,
          err.details,
          curSession
        )
      }
      throw err
    }
  })
}
