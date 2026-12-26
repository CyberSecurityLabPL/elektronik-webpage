import { getModelPerms, type PermissionMap } from "./permissions"
import type {
  UnifiedFlatSectionConfig,
  UnifiedGroupSectionConfig,
} from "./sections"
import type { PanelSession } from "./session"
import * as strapiAdmin from "./strapi-admin"

export interface RelationTarget {
  id: number
  documentId: string
}

export interface UnifiedCapabilities {
  canEditPage: boolean
  canPublishPage: boolean
  canCreateGroup: boolean
  canEditGroup: boolean
  canPublishGroup: boolean
  canReorderGroups: boolean
  canDeleteGroup: boolean
  canCreateItem: boolean
  canEditItem: boolean
  canDeleteItem: boolean
  canPublishItem: boolean
  canReorderItems: boolean
  canMoveItems: boolean
  canAttachItems: boolean
}

export interface UnifiedRecord extends Record<string, unknown> {
  id: number
  documentId: string
  publishedAt?: string | null
  status?: string
}

export interface UnifiedGroupEntry {
  group: UnifiedRecord
  items: UnifiedRecord[]
  /** false = grupa istnieje w Strapi, ale nie jest podpięta do strony. */
  linked: boolean
}

export interface UnifiedGroupState {
  page: UnifiedRecord | null
  groups: UnifiedGroupEntry[]
  unassigned: UnifiedRecord[]
  capabilities: UnifiedCapabilities
  session: PanelSession
  rotated: boolean
}

export interface RelationOption {
  id: number
  documentId: string
  label: string
}

export interface UnifiedFlatState {
  page: UnifiedRecord | null
  items: UnifiedRecord[]
  unassigned: UnifiedRecord[]
  relationOptions: Record<string, RelationOption[]>
  capabilities: UnifiedCapabilities
  session: PanelSession
  rotated: boolean
}

function unwrapDoc(res: unknown): UnifiedRecord {
  const obj = res as { data?: UnifiedRecord }
  if (obj && typeof obj === "object" && obj.data && typeof obj.data === "object") {
    return obj.data
  }
  return res as UnifiedRecord
}

const RELATION_CONCURRENCY = 6

async function mapConcurrent<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return []
  const results = new Array<R>(items.length)
  let nextIdx = 0
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (true) {
        const i = nextIdx++
        if (i >= items.length) break
        results[i] = await fn(items[i], i)
      }
    }
  )
  await Promise.all(workers)
  return results
}

function isPublished(record: UnifiedRecord | null | undefined): boolean {
  if (!record) return false
  return Boolean(record.publishedAt) || record.status === "published"
}

async function isDocumentPublished(
  session: PanelSession,
  uid: string,
  documentId: string
): Promise<{ published: boolean; session: PanelSession; rotated: boolean }> {
  try {
    const res = await strapiAdmin.getDocument<UnifiedRecord>(
      session,
      uid,
      documentId,
      "published"
    )
    return {
      // Dla nieopublikowanego wpisu Strapi odpowiada 200 z pustym obiektem.
      published: Boolean(res.data?.data?.documentId),
      session: res.session,
      rotated: res.rotated,
    }
  } catch (err) {
    if (
      err instanceof strapiAdmin.StrapiAdminError &&
      (err.status === 404 || err.status === 403)
    ) {
      return {
        published: false,
        session: err.rotatedSession ?? session,
        rotated: Boolean(err.rotatedSession),
      }
    }
    throw err
  }
}

/** Zmienia nazwę grupy. Szkic pozostaje szkicem. */
export async function renameGroup(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  groupDocumentId: string,
  title: string,
  perms: PermissionMap
): Promise<{ session: PanelSession; rotated: boolean }> {
  const payload = { [config.groupTitleField]: title }
  let session = initialSession
  let rotated = false
  let live = false
  if (getModelPerms(perms, config.groupUid).publish) {
    const check = await isDocumentPublished(
      session,
      config.groupUid,
      groupDocumentId
    )
    session = check.session
    rotated = check.rotated
    live = check.published
  }
  const res = live
    ? await strapiAdmin.publishDocument(
        session,
        config.groupUid,
        groupDocumentId,
        payload
      )
    : await strapiAdmin.updateDocument(
        session,
        config.groupUid,
        groupDocumentId,
        payload
      )
  return { session: res.session, rotated: rotated || res.rotated }
}

async function isSingleTypePublished(
  session: PanelSession,
  uid: string
): Promise<{ published: boolean; session: PanelSession; rotated: boolean }> {
  try {
    const res = await strapiAdmin.getSingleType<UnifiedRecord>(
      session,
      uid,
      "published"
    )
    return {
      // Dla nieopublikowanego wpisu Strapi odpowiada 200 z pustym obiektem.
      published: Boolean(res.data?.data?.documentId),
      session: res.session,
      rotated: res.rotated,
    }
  } catch (err) {
    if (err instanceof strapiAdmin.StrapiAdminError && err.status === 403) {
      return {
        published: false,
        session: err.rotatedSession ?? session,
        rotated: Boolean(err.rotatedSession),
      }
    }
    throw err
  }
}

/** Rola bez dostępu do strony (np. Author) dostaje 403. To nie błąd sekcji. */
async function tryGetPage(
  session: PanelSession,
  uid: string
): Promise<{
  page: UnifiedRecord | null
  denied: boolean
  session: PanelSession
  rotated: boolean
}> {
  try {
    const res = await strapiAdmin.getSingleType<UnifiedRecord>(session, uid)
    return {
      page: res.data?.data ?? null,
      denied: false,
      session: res.session,
      rotated: res.rotated,
    }
  } catch (err) {
    if (err instanceof strapiAdmin.StrapiAdminError && err.status === 403) {
      return {
        page: null,
        denied: true,
        session: err.rotatedSession ?? session,
        rotated: Boolean(err.rotatedSession),
      }
    }
    throw err
  }
}

/** Bez wglądu w stronę nie da się bezpiecznie zmieniać jej ani jej kolejności. */
function withoutPageAccess(caps: UnifiedCapabilities): UnifiedCapabilities {
  return {
    ...caps,
    canEditPage: false,
    canPublishPage: false,
    canReorderGroups: false,
  }
}

async function tryGetRelations(
  session: PanelSession,
  uid: string,
  documentId: string,
  field: string
): Promise<{
  results: strapiAdmin.StrapiRelationRef[]
  denied: boolean
  session: PanelSession
  rotated: boolean
}> {
  try {
    const res = await strapiAdmin.getRelations(session, uid, documentId, field)
    return {
      results: res.data?.results ?? [],
      denied: false,
      session: res.session,
      rotated: res.rotated,
    }
  } catch (err) {
    if (err instanceof strapiAdmin.StrapiAdminError && err.status === 403) {
      return {
        results: [],
        denied: true,
        session: err.rotatedSession ?? session,
        rotated: Boolean(err.rotatedSession),
      }
    }
    throw err
  }
}

export function computeGroupCapabilities(
  config: UnifiedGroupSectionConfig,
  perms: PermissionMap
): UnifiedCapabilities {
  const child = getModelPerms(perms, config.childUid)
  const group = getModelPerms(perms, config.groupUid)
  const page = getModelPerms(perms, config.pageUid)
  return {
    canEditPage: page.update || page.create,
    canPublishPage: page.publish,
    canCreateGroup: group.create,
    canEditGroup: group.update,
    canPublishGroup: group.publish,
    canReorderGroups: page.update,
    canDeleteGroup: group.delete,
    canCreateItem: child.create,
    canEditItem: child.update,
    canDeleteItem: child.delete,
    canPublishItem: child.publish,
    canReorderItems: group.update,
    canMoveItems: group.update,
    canAttachItems: group.update,
  }
}

export function computeFlatCapabilities(
  config: UnifiedFlatSectionConfig,
  perms: PermissionMap
): UnifiedCapabilities {
  const child = getModelPerms(perms, config.childUid)
  const page = getModelPerms(perms, config.pageUid)
  return {
    canEditPage: page.update || page.create,
    canPublishPage: page.publish,
    canCreateGroup: false,
    canEditGroup: false,
    canPublishGroup: false,
    canReorderGroups: false,
    canDeleteGroup: false,
    canCreateItem: child.create,
    canEditItem: child.update,
    canDeleteItem: child.delete,
    canPublishItem: child.publish,
    canReorderItems: page.update,
    canMoveItems: false,
    canAttachItems: page.update,
  }
}

export async function loadUnifiedGroupState(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  perms: PermissionMap
): Promise<UnifiedGroupState> {
  let session = initialSession
  let rotated = false
  let capabilities = computeGroupCapabilities(config, perms)

  const pagePerms = getModelPerms(perms, config.pageUid)
  const groupPerms = getModelPerms(perms, config.groupUid)
  const childPerms = getModelPerms(perms, config.childUid)

  let page: UnifiedRecord | null = null
  let orderedGroupRefs: strapiAdmin.StrapiRelationRef[] = []
  let linksKnown = pagePerms.read

  if (pagePerms.read) {
    const pageRes = await tryGetPage(session, config.pageUid)
    session = pageRes.session
    rotated = rotated || pageRes.rotated
    page = pageRes.page
    linksKnown = !pageRes.denied

    if (page?.documentId && groupPerms.read) {
      const relRes = await tryGetRelations(
        session,
        config.pageUid,
        page.documentId,
        config.pageToGroupField
      )
      session = relRes.session
      rotated = rotated || relRes.rotated
      orderedGroupRefs = relRes.results
      linksKnown = !relRes.denied
    }
  }
  if (!linksKnown) capabilities = withoutPageAccess(capabilities)

  const [gRes, cRes] = await Promise.all([
    groupPerms.read
      ? strapiAdmin.listAllCollection<UnifiedRecord>(session, config.groupUid)
      : Promise.resolve(null),
    childPerms.read
      ? strapiAdmin.listAllCollection<UnifiedRecord>(session, config.childUid)
      : Promise.resolve(null),
  ])

  let allGroups: UnifiedRecord[] = []
  if (gRes) {
    if (gRes.rotated) {
      session = gRes.session
      rotated = true
    }
    allGroups = gRes.data ?? []
  }

  let allChildren: UnifiedRecord[] = []
  if (cRes) {
    if (cRes.rotated) {
      session = cRes.session
      rotated = true
    }
    allChildren = cRes.data ?? []
  }

  const groupByDocId = new Map(allGroups.map((g) => [g.documentId, g]))
  const childByDocId = new Map(allChildren.map((c) => [c.documentId, c]))

  // Ordered groups from page relation, followed by any unlinked groups.
  const orderedGroups: UnifiedRecord[] = []
  const seenGroupIds = new Set<string>()
  for (const ref of orderedGroupRefs) {
    const g = groupByDocId.get(ref.documentId)
    if (g && !seenGroupIds.has(g.documentId)) {
      orderedGroups.push(g)
      seenGroupIds.add(g.documentId)
    }
  }
  const linkedCount = orderedGroups.length
  for (const g of allGroups) {
    if (!seenGroupIds.has(g.documentId)) {
      orderedGroups.push(g)
      seenGroupIds.add(g.documentId)
    }
  }

  const attachedChildDocIds = new Set<string>()
  const groupRelations =
    groupPerms.read && childPerms.read
      ? await mapConcurrent(orderedGroups, RELATION_CONCURRENCY, (grp) =>
          tryGetRelations(
            session,
            config.groupUid,
            grp.documentId,
            config.groupToChildField
          )
        )
      : orderedGroups.map(() => null)

  const groups: UnifiedGroupEntry[] = orderedGroups.map((grp, idx) => {
    const rel = groupRelations[idx]
    const items: UnifiedRecord[] = []
    if (rel) {
      if (rel.rotated) {
        session = rel.session
        rotated = true
      }
      for (const ref of rel.results) {
        const child = childByDocId.get(ref.documentId)
        if (child) {
          items.push(child)
          attachedChildDocIds.add(child.documentId)
        }
      }
    }
    return { group: grp, items, linked: !linksKnown || idx < linkedCount }
  })

  const unassigned = allChildren.filter(
    (c) => !attachedChildDocIds.has(c.documentId)
  )

  return { page, groups, unassigned, capabilities, session, rotated }
}

export async function loadUnifiedFlatState(
  initialSession: PanelSession,
  config: UnifiedFlatSectionConfig,
  perms: PermissionMap
): Promise<UnifiedFlatState> {
  let session = initialSession
  let rotated = false
  let capabilities = computeFlatCapabilities(config, perms)

  const pagePerms = getModelPerms(perms, config.pageUid)
  const childPerms = getModelPerms(perms, config.childUid)

  let page: UnifiedRecord | null = null
  let orderedChildRefs: strapiAdmin.StrapiRelationRef[] = []

  if (pagePerms.read) {
    const pageRes = await tryGetPage(session, config.pageUid)
    session = pageRes.session
    rotated = rotated || pageRes.rotated
    page = pageRes.page
    if (pageRes.denied) {
      capabilities = {
        ...withoutPageAccess(capabilities),
        canReorderItems: false,
        canAttachItems: false,
      }
    }

    if (page?.documentId && childPerms.read) {
      const rel = await tryGetRelations(
        session,
        config.pageUid,
        page.documentId,
        config.pageToChildField
      )
      session = rel.session
      rotated = rotated || rel.rotated
      orderedChildRefs = rel.results
    }
  }

  let allChildren: UnifiedRecord[] = []
  if (childPerms.read) {
    const cRes = await strapiAdmin.listAllCollection<UnifiedRecord>(
      session,
      config.childUid
    )
    session = cRes.session
    rotated = rotated || cRes.rotated
    allChildren = cRes.data ?? []
  }

  // Load any child relationMulti options & attached values (e.g., job badges)
  const relationOptions: Record<string, RelationOption[]> = {}
  const multiFields = config.fields.filter(
    (f) => f.type === "relationMulti" && f.relationUid
  )
  for (const field of multiFields) {
    const relUid = field.relationUid!
    const relPerms = getModelPerms(perms, relUid)
    if (!relPerms.read) {
      relationOptions[field.name] = []
      continue
    }
    try {
      const optRes = await strapiAdmin.listAllCollection<UnifiedRecord>(
        session,
        relUid
      )
      session = optRes.session
      rotated = rotated || optRes.rotated
      const labelKey = field.relationLabelField || "name"
      relationOptions[field.name] = (optRes.data ?? []).map((rec) => ({
        id: rec.id,
        documentId: rec.documentId,
        label: String(rec[labelKey] ?? rec.documentId),
      }))
    } catch (err) {
      if (err instanceof strapiAdmin.StrapiAdminError && err.status === 403) {
        if (err.rotatedSession) {
          session = err.rotatedSession
          rotated = true
        }
        relationOptions[field.name] = []
        continue
      }
      throw err
    }

    if (childPerms.read) {
      const childRels = await mapConcurrent(
        allChildren,
        RELATION_CONCURRENCY,
        (child) =>
          tryGetRelations(session, config.childUid, child.documentId, field.name)
      )
      allChildren.forEach((child, idx) => {
        const rel = childRels[idx]
        if (rel.rotated) {
          session = rel.session
          rotated = true
        }
        child[field.name] = rel.results.map((r) => ({
          id: r.id,
          documentId: r.documentId,
        }))
      })
    }
  }

  const childByDocId = new Map(allChildren.map((c) => [c.documentId, c]))
  const attachedIds = new Set<string>()
  const items: UnifiedRecord[] = []

  for (const ref of orderedChildRefs) {
    const child = childByDocId.get(ref.documentId)
    if (child && !attachedIds.has(child.documentId)) {
      items.push(child)
      attachedIds.add(child.documentId)
    }
  }

  const unassigned = allChildren.filter((c) => !attachedIds.has(c.documentId))

  return {
    page,
    items,
    unassigned,
    relationOptions,
    capabilities,
    session,
    rotated,
  }
}

export async function createAndAttachToGroup(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  groupDocumentId: string,
  data: Record<string, unknown>,
  publish: boolean,
  perms: PermissionMap
): Promise<{
  savedItem: UnifiedRecord
  linkError?: string
  session: PanelSession
  rotated: boolean
}> {
  let session = initialSession
  let rotated = false
  const childPerms = getModelPerms(perms, config.childUid)
  const groupPerms = getModelPerms(perms, config.groupUid)

  const shouldPublish = publish && childPerms.publish
  const createRes = shouldPublish
    ? await strapiAdmin.publishDocument<UnifiedRecord>(
        session,
        config.childUid,
        null,
        data
      )
    : await strapiAdmin.createDocument<UnifiedRecord>(
        session,
        config.childUid,
        data
      )
  session = createRes.session
  rotated = rotated || createRes.rotated
  const savedItem = unwrapDoc(createRes.data)

  if (!groupPerms.update) {
    return {
      savedItem,
      linkError:
        "Zapisano wpis, ale Twoje konto nie ma uprawnień do przypisania go do grupy.",
      session,
      rotated,
    }
  }

  try {
    const updRes = await strapiAdmin.updateDocument(
      session,
      config.groupUid,
      groupDocumentId,
      {
        [config.groupToChildField]: {
          connect: [{ id: savedItem.id, documentId: savedItem.documentId }],
        },
      }
    )
    session = updRes.session
    rotated = rotated || updRes.rotated

    if (groupPerms.publish) {
      const pubCheck = await isDocumentPublished(
        session,
        config.groupUid,
        groupDocumentId
      )
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pubRes = await strapiAdmin.publishDocument(
          session,
          config.groupUid,
          groupDocumentId,
          {}
        )
        session = pubRes.session
        rotated = rotated || pubRes.rotated
      }
    }
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Nie udało się przypisać wpisu do grupy."
    return {
      savedItem,
      linkError: `Wpis został zapisany, ale nie udało się go przypiąć do grupy (${msg}).`,
      session,
      rotated,
    }
  }

  return { savedItem, session, rotated }
}

export async function createAndAttachToPage(
  initialSession: PanelSession,
  config: UnifiedFlatSectionConfig,
  data: Record<string, unknown>,
  publish: boolean,
  perms: PermissionMap
): Promise<{
  savedItem: UnifiedRecord
  linkError?: string
  session: PanelSession
  rotated: boolean
}> {
  let session = initialSession
  let rotated = false
  const childPerms = getModelPerms(perms, config.childUid)
  const pagePerms = getModelPerms(perms, config.pageUid)

  const shouldPublish = publish && childPerms.publish
  const createRes = shouldPublish
    ? await strapiAdmin.publishDocument<UnifiedRecord>(
        session,
        config.childUid,
        null,
        data
      )
    : await strapiAdmin.createDocument<UnifiedRecord>(
        session,
        config.childUid,
        data
      )
  session = createRes.session
  rotated = rotated || createRes.rotated
  const savedItem = unwrapDoc(createRes.data)

  if (!pagePerms.update) {
    return {
      savedItem,
      linkError:
        "Wpis został zapisany, ale Twoje konto nie ma uprawnień do przypisania go do strony.",
      session,
      rotated,
    }
  }

  try {
    const updRes = await strapiAdmin.updateSingleType(session, config.pageUid, {
      [config.pageToChildField]: {
        connect: [{ id: savedItem.id, documentId: savedItem.documentId }],
      },
    })
    session = updRes.session
    rotated = rotated || updRes.rotated

    if (pagePerms.publish) {
      const pubCheck = await isSingleTypePublished(session, config.pageUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pubRes = await strapiAdmin.publishSingleType(
          session,
          config.pageUid,
          {}
        )
        session = pubRes.session
        rotated = rotated || pubRes.rotated
      }
    }
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Nie udało się przypisać wpisu do strony."
    return {
      savedItem,
      linkError: `Wpis został zapisany, ale nie udało się go przypiąć do strony (${msg}).`,
      session,
      rotated,
    }
  }

  return { savedItem, session, rotated }
}

export async function createAndAttachGroup(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  title: string,
  perms: PermissionMap
): Promise<{
  savedGroup: UnifiedRecord
  linkError?: string
  session: PanelSession
  rotated: boolean
}> {
  let session = initialSession
  let rotated = false
  const groupPerms = getModelPerms(perms, config.groupUid)
  const pagePerms = getModelPerms(perms, config.pageUid)

  const payload = { [config.groupTitleField]: title }
  const createRes = groupPerms.publish
    ? await strapiAdmin.publishDocument<UnifiedRecord>(
        session,
        config.groupUid,
        null,
        payload
      )
    : await strapiAdmin.createDocument<UnifiedRecord>(
        session,
        config.groupUid,
        payload
      )
  session = createRes.session
  rotated = rotated || createRes.rotated
  const savedGroup = unwrapDoc(createRes.data)

  if (!pagePerms.update) {
    return {
      savedGroup,
      linkError:
        "Grupa została utworzona, ale Twoje konto nie ma uprawnień do przypięcia jej na stronie.",
      session,
      rotated,
    }
  }

  try {
    const updRes = await strapiAdmin.updateSingleType(session, config.pageUid, {
      [config.pageToGroupField]: {
        connect: [{ id: savedGroup.id, documentId: savedGroup.documentId }],
      },
    })
    session = updRes.session
    rotated = rotated || updRes.rotated

    if (pagePerms.publish) {
      const pubCheck = await isSingleTypePublished(session, config.pageUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pubRes = await strapiAdmin.publishSingleType(
          session,
          config.pageUid,
          {}
        )
        session = pubRes.session
        rotated = rotated || pubRes.rotated
      }
    }
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Błąd przypinania grupy do strony."
    return {
      savedGroup,
      linkError: `Grupa została utworzona, ale nie udało się jej przypiąć na stronie (${msg}).`,
      session,
      rotated,
    }
  }

  return { savedGroup, session, rotated }
}

/** Aktualne powiązania rodzica, żeby zmiana kolejności niczego nie odpięła. */
async function getCurrentTargets(
  initialSession: PanelSession,
  parentUid: string,
  parentDocumentId: string | null,
  field: string
): Promise<{
  targets: RelationTarget[]
  session: PanelSession
  rotated: boolean
}> {
  let session = initialSession
  let rotated = false
  let documentId = parentDocumentId
  if (!documentId) {
    const page = await strapiAdmin.getSingleType<UnifiedRecord>(
      session,
      parentUid
    )
    session = page.session
    rotated = page.rotated
    documentId = page.data?.data?.documentId ?? null
  }
  if (!documentId) return { targets: [], session, rotated }
  const rel = await strapiAdmin.getRelations(
    session,
    parentUid,
    documentId,
    field
  )
  return {
    targets: rel.data.results.map((r) => ({
      id: r.id,
      documentId: r.documentId,
    })),
    session: rel.session,
    rotated: rotated || rel.rotated,
  }
}

/**
 * Zapisuje kolejność przez `set`, który w Strapi zastępuje całą listę. Powiązania
 * nieznane klientowi (filtr, ograniczona rola, zmiana innej osoby) zostają na końcu.
 * Z `onlyAttached` lista nie podpina też niczego, co nie było podpięte.
 */
export async function reorderRelation(
  initialSession: PanelSession,
  parentUid: string,
  parentDocumentId: string | null,
  field: string,
  orderedTargets: RelationTarget[],
  publishParent: boolean,
  opts: { onlyAttached?: boolean } = {}
): Promise<{ session: PanelSession; rotated: boolean }> {
  const current = await getCurrentTargets(
    initialSession,
    parentUid,
    parentDocumentId,
    field
  )
  let session = current.session
  let rotated = current.rotated
  const attachedIds = new Set(current.targets.map((t) => t.documentId))
  const orderedIds = new Set(orderedTargets.map((t) => t.documentId))
  const finalTargets = [
    ...orderedTargets.filter(
      (t) => !opts.onlyAttached || attachedIds.has(t.documentId)
    ),
    ...current.targets.filter((t) => !orderedIds.has(t.documentId)),
  ]
  const payload = {
    [field]: {
      set: finalTargets.map((t) => ({ id: t.id, documentId: t.documentId })),
    },
  }

  if (parentDocumentId) {
    const upd = await strapiAdmin.updateDocument(
      session,
      parentUid,
      parentDocumentId,
      payload
    )
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isDocumentPublished(
        session,
        parentUid,
        parentDocumentId
      )
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishDocument(
          session,
          parentUid,
          parentDocumentId,
          {}
        )
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  } else {
    const upd = await strapiAdmin.updateSingleType(session, parentUid, payload)
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isSingleTypePublished(session, parentUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishSingleType(session, parentUid, {})
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  }

  return { session, rotated }
}

export async function moveItemBetweenGroups(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  item: RelationTarget,
  fromGroupDocumentId: string,
  toGroupDocumentId: string,
  perms: PermissionMap
): Promise<{ session: PanelSession; rotated: boolean }> {
  let session = initialSession
  let rotated = false
  const groupPerms = getModelPerms(perms, config.groupUid)
  const ref = { id: item.id, documentId: item.documentId }

  if (fromGroupDocumentId !== toGroupDocumentId) {
    // Connect destination first so a failure never leaves the item stranded unassigned.
    const conn = await strapiAdmin.updateDocument(
      session,
      config.groupUid,
      toGroupDocumentId,
      { [config.groupToChildField]: { connect: [ref] } }
    )
    session = conn.session
    rotated = rotated || conn.rotated
    if (groupPerms.publish) {
      const pubCheckTo = await isDocumentPublished(
        session,
        config.groupUid,
        toGroupDocumentId
      )
      session = pubCheckTo.session
      rotated = rotated || pubCheckTo.rotated
      if (pubCheckTo.published) {
        const p2 = await strapiAdmin.publishDocument(
          session,
          config.groupUid,
          toGroupDocumentId,
          {}
        )
        session = p2.session
        rotated = rotated || p2.rotated
      }
    }

    const disc = await strapiAdmin.updateDocument(
      session,
      config.groupUid,
      fromGroupDocumentId,
      { [config.groupToChildField]: { disconnect: [ref] } }
    )
    session = disc.session
    rotated = rotated || disc.rotated
    if (groupPerms.publish) {
      const pubCheckFrom = await isDocumentPublished(
        session,
        config.groupUid,
        fromGroupDocumentId
      )
      session = pubCheckFrom.session
      rotated = rotated || pubCheckFrom.rotated
      if (pubCheckFrom.published) {
        const p1 = await strapiAdmin.publishDocument(
          session,
          config.groupUid,
          fromGroupDocumentId,
          {}
        )
        session = p1.session
        rotated = rotated || p1.rotated
      }
    }
  }

  return { session, rotated }
}

export async function unlinkItemFromParent(
  initialSession: PanelSession,
  parentUid: string,
  parentDocumentId: string | null,
  field: string,
  target: RelationTarget,
  publishParent: boolean
): Promise<{ session: PanelSession; rotated: boolean }> {
  let session = initialSession
  let rotated = false
  const payload = {
    [field]: {
      disconnect: [{ id: target.id, documentId: target.documentId }],
    },
  }

  if (parentDocumentId) {
    const upd = await strapiAdmin.updateDocument(
      session,
      parentUid,
      parentDocumentId,
      payload
    )
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isDocumentPublished(
        session,
        parentUid,
        parentDocumentId
      )
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishDocument(
          session,
          parentUid,
          parentDocumentId,
          {}
        )
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  } else {
    const upd = await strapiAdmin.updateSingleType(session, parentUid, payload)
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isSingleTypePublished(session, parentUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishSingleType(session, parentUid, {})
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  }

  return { session, rotated }
}

export async function attachItemToParent(
  initialSession: PanelSession,
  parentUid: string,
  parentDocumentId: string | null,
  field: string,
  target: RelationTarget,
  publishParent: boolean
): Promise<{ session: PanelSession; rotated: boolean }> {
  let session = initialSession
  let rotated = false
  const payload = {
    [field]: {
      connect: [{ id: target.id, documentId: target.documentId }],
    },
  }

  if (parentDocumentId) {
    const upd = await strapiAdmin.updateDocument(
      session,
      parentUid,
      parentDocumentId,
      payload
    )
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isDocumentPublished(
        session,
        parentUid,
        parentDocumentId
      )
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishDocument(
          session,
          parentUid,
          parentDocumentId,
          {}
        )
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  } else {
    const upd = await strapiAdmin.updateSingleType(session, parentUid, payload)
    session = upd.session
    rotated = rotated || upd.rotated
    if (publishParent) {
      const pubCheck = await isSingleTypePublished(session, parentUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pub = await strapiAdmin.publishSingleType(session, parentUid, {})
        session = pub.session
        rotated = rotated || pub.rotated
      }
    }
  }

  return { session, rotated }
}

export async function deleteGroupSafely(
  initialSession: PanelSession,
  config: UnifiedGroupSectionConfig,
  group: RelationTarget,
  perms: PermissionMap
): Promise<{ disconnectedCount: number; session: PanelSession; rotated: boolean }> {
  let session = initialSession
  let rotated = false
  const groupPerms = getModelPerms(perms, config.groupUid)
  const pagePerms = getModelPerms(perms, config.pageUid)

  // 1. Disconnect all attached child items so none are cascade-deleted.
  const rel = await strapiAdmin.getRelations(
    session,
    config.groupUid,
    group.documentId,
    config.groupToChildField
  )
  session = rel.session
  rotated = rotated || rel.rotated
  const children = rel.data?.results ?? []

  if (children.length > 0) {
    if (!groupPerms.update) {
      throw new strapiAdmin.StrapiAdminError(
        "Nie można bezpiecznie usunąć niepustej grupy bez uprawnień do edycji grup (odpięcia wpisów).",
        403
      )
    }
    const disc = await strapiAdmin.updateDocument(
      session,
      config.groupUid,
      group.documentId,
      {
        [config.groupToChildField]: {
          disconnect: children.map((c) => ({
            id: c.id,
            documentId: c.documentId,
          })),
        },
      }
    )
    session = disc.session
    rotated = rotated || disc.rotated
  }

  // 2. Disconnect group from parent *-page if permitted.
  if (pagePerms.update) {
    const pageUpd = await strapiAdmin.updateSingleType(
      session,
      config.pageUid,
      {
        [config.pageToGroupField]: {
          disconnect: [{ id: group.id, documentId: group.documentId }],
        },
      }
    )
    session = pageUpd.session
    rotated = rotated || pageUpd.rotated
    if (pagePerms.publish) {
      const pubCheck = await isSingleTypePublished(session, config.pageUid)
      session = pubCheck.session
      rotated = rotated || pubCheck.rotated
      if (pubCheck.published) {
        const pagePub = await strapiAdmin.publishSingleType(
          session,
          config.pageUid,
          {}
        )
        session = pagePub.session
        rotated = rotated || pagePub.rotated
      }
    }
  }

  // 3. Delete only the group itself.
  const del = await strapiAdmin.deleteDocument(
    session,
    config.groupUid,
    group.documentId
  )
  session = del.session
  rotated = rotated || del.rotated

  return { disconnectedCount: children.length, session, rotated }
}

export { isPublished }
