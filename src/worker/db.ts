import type {
  Project,
  ProjectStatus,
  ProjectSummary,
  Prompt,
  SpecEntry,
  SpecSection,
  Task,
} from '../shared/types'

const schema = [
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    name TEXT NOT NULL,
    pitch TEXT NOT NULL DEFAULT '',
    what TEXT NOT NULL DEFAULT '',
    audience TEXT NOT NULL DEFAULT '',
    stack TEXT NOT NULL DEFAULT '',
    constraints TEXT NOT NULL DEFAULT '',
    must_haves TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'idea',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS projects_owner_updated ON projects(owner_sub, updated_at DESC, id DESC)`,
  `CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    owner_sub TEXT NOT NULL,
    kind TEXT NOT NULL,
    section TEXT NOT NULL,
    content TEXT NOT NULL,
    model TEXT,
    revision INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS artifacts_project ON artifacts(project_id, kind, section)`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    owner_sub TEXT NOT NULL,
    phase TEXT NOT NULL,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    ord INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id, ord)`,
  `CREATE TABLE IF NOT EXISTS prompts (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    owner_sub TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    ord INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS prompts_project ON prompts(project_id, ord)`,
  `CREATE TABLE IF NOT EXISTS usage (
    owner_sub TEXT NOT NULL,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (owner_sub, day)
  )`,
]

const ready = new WeakMap<D1Database, Promise<void>>()
export function ensureSchema(db: D1Database): Promise<void> {
  let pending = ready.get(db)
  if (!pending) {
    pending = db
      .batch(schema.map((sql) => db.prepare(sql)))
      .then(() => undefined)
      .catch((error) => {
        ready.delete(db)
        throw error
      })
    ready.set(db, pending)
  }
  return pending
}

export type ProjectRow = {
  id: string
  name: string
  pitch: string
  what: string
  audience: string
  stack: string
  constraints: string
  must_haves: string
  status: string
  created_at: number
  updated_at: number
}

const STATUSES = new Set(['idea', 'specced', 'building', 'shipped'])
const asStatus = (value: string): ProjectStatus =>
  STATUSES.has(value) ? (value as ProjectStatus) : 'idea'

export const mapProject = (row: ProjectRow): Project => ({
  id: row.id,
  name: row.name,
  pitch: row.pitch,
  what: row.what,
  audience: row.audience,
  stack: row.stack,
  constraints: row.constraints,
  mustHaves: row.must_haves,
  status: asStatus(row.status),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const PROJECT_COLUMNS =
  'id, name, pitch, what, audience, stack, constraints, must_haves, status, created_at, updated_at'

export type SummaryRow = ProjectRow & {
  spec_count: number
  task_total: number
  task_done: number
  prompt_total: number
  prompt_done: number
}

export const mapSummary = (row: SummaryRow): ProjectSummary => ({
  id: row.id,
  name: row.name,
  pitch: row.pitch,
  status: asStatus(row.status),
  updatedAt: row.updated_at,
  specCount: row.spec_count,
  taskDone: row.task_done,
  taskTotal: row.task_total,
  promptDone: row.prompt_done,
  promptTotal: row.prompt_total,
})

export type SpecRow = {
  section: string
  content: string
  model: string | null
  created_at: number
}

export const mapSpec = (row: SpecRow): SpecEntry => ({
  section: row.section as SpecSection,
  content: row.content,
  model: row.model,
  updatedAt: row.created_at,
})

export type TaskRow = {
  id: string
  phase: string
  title: string
  done: number
  ord: number
}

export const mapTask = (row: TaskRow): Task => ({
  id: row.id,
  phase: row.phase,
  title: row.title,
  done: row.done === 1,
  ord: row.ord,
})

export type PromptRow = {
  id: string
  title: string
  body: string
  done: number
  ord: number
}

export const mapPrompt = (row: PromptRow): Prompt => ({
  id: row.id,
  title: row.title,
  body: row.body,
  done: row.done === 1,
  ord: row.ord,
})

/** UTC day key, so the daily AI cap resets on the same boundary for everyone. */
export const dayKey = (now = Date.now()): string =>
  new Date(now).toISOString().slice(0, 10)
