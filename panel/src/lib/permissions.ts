import type { PanelSessionUser } from "./session"
import type { StrapiAdminPermission } from "./strapi-admin"

export interface CrudPerms {
  read: boolean
  create: boolean
  update: boolean
  delete: boolean
  publish: boolean
  isCreatorOnly: boolean
}

export interface MediaPerms {
  read: boolean
  create: boolean
  update: boolean
}

export interface PermissionMap {
  isSuperAdmin: boolean
  models: Record<string, CrudPerms>
  media: MediaPerms
}

const EMPTY_CRUD: CrudPerms = {
  read: false,
  create: false,
  update: false,
  delete: false,
  publish: false,
  isCreatorOnly: false,
}

const FULL_CRUD: CrudPerms = {
  read: true,
  create: true,
  update: true,
  delete: true,
  publish: true,
  isCreatorOnly: false,
}

const CM_PREFIX = "plugin::content-manager.explorer."

export function buildPermissionMap(
  rawPermissions: StrapiAdminPermission[],
  user: PanelSessionUser
): PermissionMap {
  const isSuperAdmin = user.roles.some((r) => r.code === "strapi-super-admin")

  if (isSuperAdmin) {
    return {
      isSuperAdmin: true,
      models: {},
      media: { read: true, create: true, update: true },
    }
  }

  const models: Record<string, CrudPerms> = {}
  const unconditionalGrant = new Set<string>()
  const creatorGrant = new Set<string>()
  const media: MediaPerms = { read: false, create: false, update: false }

  for (const perm of rawPermissions) {
    if (perm.action === "plugin::upload.read") {
      media.read = true
      continue
    }
    if (perm.action === "plugin::upload.assets.create") {
      media.create = true
      continue
    }
    if (perm.action === "plugin::upload.assets.update") {
      media.update = true
      continue
    }

    if (!perm.action.startsWith(CM_PREFIX) || !perm.subject) continue

    const op = perm.action.slice(CM_PREFIX.length) as
      | "read"
      | "create"
      | "update"
      | "delete"
      | "publish"
    if (!["read", "create", "update", "delete", "publish"].includes(op)) {
      continue
    }

    if (!models[perm.subject]) {
      models[perm.subject] = { ...EMPTY_CRUD }
    }
    models[perm.subject][op] = true
    if (perm.conditions?.includes("admin::is-creator")) {
      creatorGrant.add(perm.subject)
    } else if (op !== "create") {
      unconditionalGrant.add(perm.subject)
    }
  }

  for (const subject of Object.keys(models)) {
    models[subject].isCreatorOnly =
      creatorGrant.has(subject) && !unconditionalGrant.has(subject)
  }

  return { isSuperAdmin: false, models, media }
}

export function getModelPerms(map: PermissionMap, uid: string): CrudPerms {
  if (map.isSuperAdmin) return FULL_CRUD
  return map.models[uid] ?? EMPTY_CRUD
}

/** Rola, która wszędzie widzi tylko to, co sama utworzyła. */
export function isOwnPostsOnly(map: PermissionMap): boolean {
  const models = Object.values(map.models)
  return (
    !map.isSuperAdmin &&
    models.length > 0 &&
    models.every((m) => m.isCreatorOnly)
  )
}

export function canSeeModel(map: PermissionMap, uid: string): boolean {
  const p = getModelPerms(map, uid)
  return p.read || p.create
}
