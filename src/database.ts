import { changeInput } from './contracts'
import { checklist } from './checklist'
import { currentApproval, questions, versionOf, type Command, type Project, type ProjectSummary } from './model'
import { apply, conflict, generateEmail, Problem } from './workflow'

const name = 'briefready-workspace'
const table = 'projects'
let connection: Promise<IDBDatabase> | undefined

function database() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name, 1)
      open.onupgradeneeded = () => {
        open.result.createObjectStore(table, { keyPath: 'id' })
      }
      open.onsuccess = () => {
        const db = open.result
        db.onversionchange = () => { db.close(); connection = undefined }
        resolve(db)
      }
      open.onerror = () => reject(new Error('Cannot access the browser workspace. Check your browser storage settings.'))
    }).catch((error) => {
      connection = undefined
      throw error
    })
  }
  return connection
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Browser storage request failed.'))
  })
}

function complete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error || new Error('Browser storage could not save the project.'))
    transaction.onerror = () => reject(transaction.error || new Error('Browser storage failed.'))
  })
}

export async function getProject(id: string, expected?: number) {
  const db = await database()
  const project = await result<Project | undefined>(db.transaction(table).objectStore(table).get(id))
  if (!project) throw new Problem(404, 'Project not found. Open the dashboard to choose a project.')
  if (expected !== undefined && project.revision !== expected) throw conflict()
  return project
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const db = await database()
  const records = await result<Project[]>(db.transaction(table).objectStore(table).getAll())
  return records.map((p) => {
    const open = questions(p).length
    return {
      id: p.id, name: p.name, client: p.client, icon: p.icon, updated: p.updated, revision: p.revision,
      total: p.requirements.length, open, version: versionOf(p),
      status: currentApproval(p) ? 'Approved' : open || !p.requirements.length ? 'In review' : 'Ready for approval',
      history: p.history.map(({ at, title, type }) => ({ at, title, type })),
    }
  })
}

export async function createRecord(p: Project) {
  p.scopeVersion = versionOf(p)
  p.nextReq = p.requirements.length + 1
  p.nextMat = p.materials.length + 1
  p.revision = 1
  p.generated = await generateEmail(p)
  const db = await database()
  const tx = db.transaction(table, 'readwrite')
  const done = complete(tx)
  const store = tx.objectStore(table)
  const count = store.count()
  count.onsuccess = () => {
    p.icon = count.result
    store.add(p)
  }
  await done
  return p
}

export async function changeProject(id: string, revision: number | undefined, command: Command) {
  const validated = changeInput.parse({ revision, command })
  const p = await getProject(id, validated.revision)
  const { entry, approved, markdown } = apply(p, validated.command)
  p.updated = entry?.at ?? Date.now()
  p.revision = validated.revision + 1
  if (entry) p.history.unshift(entry)
  if (approved) p.approvals.unshift(structuredClone({ ...approved, markdown: checklist(p, approved) }))
  p.generated = await generateEmail(p)

  // Recheck the revision inside one IndexedDB write transaction. This guards
  // against simultaneous writes from two browser tabs while hashing the draft.
  const db = await database()
  const tx = db.transaction(table, 'readwrite')
  const done = complete(tx)
  const store = tx.objectStore(table)
  const current = store.get(id)
  let changed = false
  current.onsuccess = () => {
    if (current.result?.revision !== validated.revision) return
    store.put(p)
    changed = true
  }
  await done
  if (!changed) throw conflict()
  return { project: p, markdown }
}

// One read/write transaction means a stale or missing record is never deleted,
// and an already queued edit cannot recreate a deleted record.
export async function deleteProject(id: string, revision?: number) {
  const db = await database()
  const tx = db.transaction(table, 'readwrite')
  const done = complete(tx)
  const store = tx.objectStore(table)
  const current = store.get(id)
  const state: { outcome: 'missing' | 'changed' | 'deleted' } = { outcome: 'missing' }
  current.onsuccess = () => {
    const project = current.result as Project | undefined
    if (!project) return
    if (project.revision !== revision) { state.outcome = 'changed'; return }
    store.delete(id)
    state.outcome = 'deleted'
  }
  await done
  if (state.outcome !== 'deleted') {
    if (state.outcome === 'changed') throw new Problem(409, 'This project was changed elsewhere. Refresh the dashboard before deleting it.')
    throw new Problem(404, 'This project is no longer in the workspace. Refresh the dashboard.')
  }
}
