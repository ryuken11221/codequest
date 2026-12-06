import { isSameOriginRequest } from '@freebuff/auth'
import type { FreebuffUser } from '@freebuff/auth'
import { Hono, type Context, type Handler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import {
  PROJECT_STATUSES,
  SPEC_KEYS,
  type GenerateTarget,
  type ProjectDetail,
  type SpecSection,
} from '../shared/types'
import {
  isEmptyKit,
  normaliseKit,
  normalisePlan,
  normalisePrompts,
  normaliseSpec,
  type Chat,
  type PlanItem,
  type PromptDraft,
} from '../shared/kit'
import { DAILY_LIMIT, DEFAULT_MODEL, createChat, isAiModel } from './ai'
import {
  clampLoops,
  runStrata,
  type StrataOutcome,
} from '../shared/strata'
import { appOrigin, currentUser, isLocalPreview, type Env } from './auth'
import {
  PROJECT_COLUMNS,
  dayKey,
  ensureSchema,
  mapProject,
  mapPrompt,
  mapSpec,
  mapSummary,
  mapTask,
  type ProjectRow,
  type PromptRow,
  type SpecRow,
  type SummaryRow,
  type TaskRow,
} from './db'

type AppContext = {
  Bindings: Env
  Variables: { user: FreebuffUser; db: D1Database }
}
type Authenticate = (request: Request, env: Env) => Promise<FreebuffUser | null>
type MakeAi = (env: Env, model: string) => Chat | null

const defaultAi: MakeAi = (env, model) =>
  env.OPENAI_API_KEY ? createChat(env.OPENAI_API_KEY, model) : null

const IDEA_FIELDS = [
  { key: 'name', column: 'name', max: 80 },
  { key: 'pitch', column: 'pitch', max: 200 },
  { key: 'what', column: 'what', max: 2400 },
  { key: 'audience', column: 'audience', max: 600 },
  { key: 'stack', column: 'stack', max: 400 },
  { key: 'constraints', column: 'constraints', max: 1200 },
  { key: 'mustHaves', column: 'must_haves', max: 1600 },
] as const

const STATUS_KEYS = new Set<string>(PROJECT_STATUSES.map((status) => status.key))

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const SECTION_LABEL = new Map(SPEC_KEYS.map((key) => [key, key]))

async function ownedProject(
  db: D1Database,
  id: string,
  owner: string,
): Promise<ProjectRow | null> {
  return await db
    .prepare(`SELECT ${PROJECT_COLUMNS} FROM projects WHERE id = ? AND owner_sub = ?`)
    .bind(id, owner)
    .first<ProjectRow>()
}

async function loadDetail(
  db: D1Database,
  id: string,
  owner: string,
): Promise<ProjectDetail | null> {
  const row = await ownedProject(db, id, owner)
  if (!row) return null
  const [spec, tasks, prompts] = await db.batch([
    db
      .prepare(
        "SELECT section, content, model, created_at FROM artifacts WHERE project_id = ? AND owner_sub = ? AND kind = 'spec'",
      )
      .bind(id, owner),
    db
      .prepare(
        'SELECT id, phase, title, done, ord FROM tasks WHERE project_id = ? AND owner_sub = ? ORDER BY ord',
      )
      .bind(id, owner),
    db
      .prepare(
        'SELECT id, title, body, done, ord FROM prompts WHERE project_id = ? AND owner_sub = ? ORDER BY ord',
      )
      .bind(id, owner),
  ])
  return {
    ...mapProject(row),
    spec: ((spec?.results ?? []) as SpecRow[])
      .map(mapSpec)
      .sort(
        (a, b) =>
          SPEC_KEYS.indexOf(a.section) - SPEC_KEYS.indexOf(b.section),
      ),
    tasks: ((tasks?.results ?? []) as TaskRow[]).map(mapTask),
    prompts: ((prompts?.results ?? []) as PromptRow[]).map(mapPrompt),
  }
}

async function replaceSpec(
  db: D1Database,
  projectId: string,
  owner: string,
  entries: Partial<Record<SpecSection, string>>,
  model: string,
  only?: SpecSection,
) {
  const now = Date.now()
  const statements = [
    only
      ? db
          .prepare(
            "DELETE FROM artifacts WHERE project_id = ? AND owner_sub = ? AND kind = 'spec' AND section = ?",
          )
          .bind(projectId, owner, only)
      : db
          .prepare(
            "DELETE FROM artifacts WHERE project_id = ? AND owner_sub = ? AND kind = 'spec'",
          )
          .bind(projectId, owner),
  ]
  for (const section of SPEC_KEYS) {
    const content = entries[section]
    if (!content) continue
    statements.push(
      db
        .prepare(
          'INSERT INTO artifacts (id, project_id, owner_sub, kind, section, content, model, revision, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          crypto.randomUUID(),
          projectId,
          owner,
          'spec',
          section,
          content,
          model,
          1,
          now,
        ),
    )
  }
  await db.batch(statements)
}

async function replacePlan(
  db: D1Database,
  projectId: string,
  owner: string,
  items: PlanItem[],
) {
  const statements = [
    db
      .prepare('DELETE FROM tasks WHERE project_id = ? AND owner_sub = ?')
      .bind(projectId, owner),
  ]
  items.forEach((item, index) => {
    statements.push(
      db
        .prepare(
          'INSERT INTO tasks (id, project_id, owner_sub, phase, title, done, ord) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          crypto.randomUUID(),
          projectId,
          owner,
          item.phase,
          item.title,
          0,
          index,
        ),
    )
  })
  await db.batch(statements)
}

async function replacePrompts(
  db: D1Database,
  projectId: string,
  owner: string,
  items: PromptDraft[],
) {
  const statements = [
    db
      .prepare('DELETE FROM prompts WHERE project_id = ? AND owner_sub = ?')
      .bind(projectId, owner),
  ]
  items.forEach((item, index) => {
    statements.push(
      db
        .prepare(
          'INSERT INTO prompts (id, project_id, owner_sub, title, body, done, ord) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          crypto.randomUUID(),
          projectId,
          owner,
          item.title,
          item.body,
          0,
          index,
        ),
    )
  })
  await db.batch(statements)
}

const fenceFor = (body: string) => (body.includes('```') ? '````' : '```')

function renderKitMarkdown(detail: ProjectDetail): string {
  const title = (section: string) =>
    section.charAt(0).toUpperCase() + section.slice(1)

  const lines: string[] = [`# ${detail.name}`, '']
  if (detail.pitch) lines.push(`> ${detail.pitch}`, '')
  lines.push(
    '## Idea',
    '',
    `**What it does.** ${detail.what || 'Not filled in.'}`,
    '',
    `**Who it is for.** ${detail.audience || 'Not filled in.'}`,
    '',
    `**Stack.** ${detail.stack || 'Not decided.'}`,
    '',
    `**Constraints.** ${detail.constraints || 'None recorded.'}`,
    '',
    `**Must-haves.** ${detail.mustHaves || 'None recorded.'}`,
    '',
    '## Spec',
    '',
  )
  if (!detail.spec.length) lines.push('_No spec generated yet._', '')
  for (const entry of detail.spec)
    lines.push(`### ${title(entry.section)}`, '', entry.content, '')

  lines.push('## Build plan', '')
  if (!detail.tasks.length) lines.push('_No plan generated yet._', '')
  let phase = ''
  for (const task of detail.tasks) {
    if (task.phase !== phase) {
      phase = task.phase
      lines.push('', `**${phase}**`, '')
    }
    lines.push(`- [${task.done ? 'x' : ' '}] ${task.title}`)
  }

  lines.push('', '## Prompt pack', '')
  if (!detail.prompts.length) lines.push('_No prompts generated yet._', '')
  detail.prompts.forEach((prompt, index) => {
    const fence = fenceFor(prompt.body)
    lines.push(
      `### ${index + 1}. ${prompt.title}${prompt.done ? ' (done)' : ''}`,
      '',
      fence,
      prompt.body,
      fence,
      '',
    )
  })
  lines.push('---', '', `Exported from Vibe Studio · ${new Date().toISOString()}`)
  return lines.join('\n')
}

/** Tests inject identities and a fake AI; production always uses the real ones. */
export function createApp(
  authenticate: Authenticate = currentUser,
  makeAi: MakeAi = defaultAi,
) {
  const app = new Hono<AppContext>()
  app.get('/api/health', (c) => c.json({ ok: true }))
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    await next()
  })
  app.use(
    '/api/*',
    bodyLimit({
      // A locally generated kit can be large; Content-Length is checked
      // before the body is read, so this is also the upload ceiling.
      maxSize: 512 * 1024,
      onError: (c) => c.json({ error: 'Request is too large.' }, 413),
    }),
  )
  app.get('/api/session', async (c) =>
    c.json({
      user: await authenticate(c.req.raw, c.env),
      mode: isLocalPreview(c.req.raw, c.env)
        ? 'local'
        : c.env.FREEBUFF_CLIENT_ID && c.env.APP_ORIGIN
          ? 'freebuff'
          : 'setup',
      database: Boolean(c.env.DB),
      ai: Boolean(c.env.OPENAI_API_KEY),
    }),
  )

  const guard: Handler<AppContext> = async (c, next) => {
    const user = await authenticate(c.req.raw, c.env)
    if (!user) return c.json({ error: 'Sign in required.' }, 401)
    if (!['GET', 'HEAD'].includes(c.req.method)) {
      const origin = appOrigin(c.req.raw, c.env)
      if (!origin || !isSameOriginRequest(c.req.raw, origin))
        return c.json({ error: 'Cross-origin request refused.' }, 403)
    }
    if (!c.env.DB)
      return c.json(
        { error: 'This app is still being set up. Please try again later.' },
        503,
      )
    await ensureSchema(c.env.DB)
    c.set('user', user)
    c.set('db', c.env.DB)
    await next()
  }
  app.use('/api/projects', guard)
  app.use('/api/projects/*', guard)

  app.get('/api/projects', async (c) => {
    const result = await c
      .get('db')
      .prepare(
        `SELECT p.id, p.name, p.pitch, p.what, p.audience, p.stack, p.constraints, p.must_haves, p.status, p.created_at, p.updated_at,
          (SELECT COUNT(*) FROM artifacts a WHERE a.project_id = p.id AND a.kind = 'spec') AS spec_count,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_total,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.done = 1) AS task_done,
          (SELECT COUNT(*) FROM prompts r WHERE r.project_id = p.id) AS prompt_total,
          (SELECT COUNT(*) FROM prompts r WHERE r.project_id = p.id AND r.done = 1) AS prompt_done
        FROM projects p
        WHERE p.owner_sub = ?
        ORDER BY p.updated_at DESC, p.id DESC
        LIMIT 200`,
      )
      .bind(c.get('user').sub)
      .all<SummaryRow>()
    return c.json({ projects: result.results.map(mapSummary) })
  })

  app.post('/api/projects', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    if (
      !isRecord(body) ||
      Object.keys(body).some((key) => key !== 'name' && key !== 'pitch') ||
      typeof body.name !== 'string'
    )
      return c.json({ error: 'Give the project a name.' }, 400)
    const name = body.name.trim()
    if (!name || name.length > 80)
      return c.json({ error: 'Use a name between 1 and 80 characters.' }, 400)
    const pitch =
      typeof body.pitch === 'string' ? body.pitch.trim().slice(0, 200) : ''
    const id = crypto.randomUUID()
    const now = Date.now()
    await c
      .get('db')
      .prepare(
        'INSERT INTO projects (id, owner_sub, name, pitch, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, c.get('user').sub, name, pitch, 'idea', now, now)
      .run()
    const detail = await loadDetail(c.get('db'), id, c.get('user').sub)
    return c.json({ project: detail }, 201)
  })

  const readId = (c: Context<AppContext>) => c.req.param('id') ?? ''

  app.get('/api/projects/:id', async (c) => {
    const detail = await loadDetail(c.get('db'), readId(c), c.get('user').sub)
    return detail
      ? c.json({ project: detail })
      : c.json({ error: 'Project not found.' }, 404)
  })

  app.patch('/api/projects/:id', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    if (!isRecord(body)) return c.json({ error: 'Nothing to save.' }, 400)
    const allowed = new Set<string>([
      ...IDEA_FIELDS.map((field) => field.key),
      'status',
    ])
    if (Object.keys(body).some((key) => !allowed.has(key)))
      return c.json({ error: 'That field cannot be changed.' }, 400)

    const sets: string[] = []
    const values: (string | number)[] = []
    for (const field of IDEA_FIELDS) {
      if (!(field.key in body)) continue
      const raw = body[field.key]
      if (typeof raw !== 'string')
        return c.json({ error: 'That field must be text.' }, 400)
      const value = raw.trim()
      if (field.key === 'name' && !value)
        return c.json({ error: 'Give the project a name.' }, 400)
      if (value.length > field.max)
        return c.json(
          { error: `"${field.key}" is longer than ${field.max} characters.` },
          400,
        )
      sets.push(`${field.column} = ?`)
      values.push(value)
    }
    if ('status' in body) {
      if (typeof body.status !== 'string' || !STATUS_KEYS.has(body.status))
        return c.json({ error: 'Unknown status.' }, 400)
      sets.push('status = ?')
      values.push(body.status)
    }
    if (!sets.length) return c.json({ error: 'Nothing to save.' }, 400)

    const id = readId(c)
    const owner = c.get('user').sub
    const updated = await c
      .get('db')
      .prepare(
        `UPDATE projects SET ${sets.join(', ')}, updated_at = ? WHERE id = ? AND owner_sub = ? RETURNING ${PROJECT_COLUMNS}`,
      )
      .bind(...values, Date.now(), id, owner)
      .first<ProjectRow>()
    if (!updated) return c.json({ error: 'Project not found.' }, 404)
    return c.json({ project: mapProject(updated) })
  })

  app.delete('/api/projects/:id', async (c) => {
    const db = c.get('db')
    const id = readId(c)
    const owner = c.get('user').sub
    if (!(await ownedProject(db, id, owner)))
      return c.json({ error: 'Project not found.' }, 404)
    await db.batch([
      db
        .prepare('DELETE FROM artifacts WHERE project_id = ? AND owner_sub = ?')
        .bind(id, owner),
      db
        .prepare('DELETE FROM tasks WHERE project_id = ? AND owner_sub = ?')
        .bind(id, owner),
      db
        .prepare('DELETE FROM prompts WHERE project_id = ? AND owner_sub = ?')
        .bind(id, owner),
      db
        .prepare('DELETE FROM projects WHERE id = ? AND owner_sub = ?')
        .bind(id, owner),
    ])
    return c.json({ ok: true })
  })

  app.patch('/api/projects/:id/tasks/:itemId', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    if (!isRecord(body) || typeof body.done !== 'boolean')
      return c.json({ error: 'Send done: true or false.' }, 400)
    const row = await c
      .get('db')
      .prepare(
        'UPDATE tasks SET done = ? WHERE id = ? AND project_id = ? AND owner_sub = ? RETURNING id, phase, title, done, ord',
      )
      .bind(
        body.done ? 1 : 0,
        c.req.param('itemId') ?? '',
        readId(c),
        c.get('user').sub,
      )
      .first<TaskRow>()
    return row
      ? c.json({ item: mapTask(row) })
      : c.json({ error: 'Task not found.' }, 404)
  })

  app.patch('/api/projects/:id/prompts/:itemId', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    if (!isRecord(body) || typeof body.done !== 'boolean')
      return c.json({ error: 'Send done: true or false.' }, 400)
    const row = await c
      .get('db')
      .prepare(
        'UPDATE prompts SET done = ? WHERE id = ? AND project_id = ? AND owner_sub = ? RETURNING id, title, body, done, ord',
      )
      .bind(
        body.done ? 1 : 0,
        c.req.param('itemId') ?? '',
        readId(c),
        c.get('user').sub,
      )
      .first<PromptRow>()
    return row
      ? c.json({ item: mapPrompt(row) })
      : c.json({ error: 'Prompt not found.' }, 404)
  })

  app.post('/api/projects/:id/generate', async (c) => {
    const db = c.get('db')
    const owner = c.get('user').sub
    const id = readId(c)
    const row = await ownedProject(db, id, owner)
    if (!row) return c.json({ error: 'Project not found.' }, 404)

    const body: unknown = await c.req.json().catch(() => null)
    const target = isRecord(body) ? body.target : undefined
    const kind: GenerateTarget | null =
      target === 'all' ||
      target === 'plan' ||
      target === 'prompts' ||
      (typeof target === 'string' && SECTION_LABEL.has(target as SpecSection))
        ? (target as GenerateTarget)
        : null
    if (!kind) return c.json({ error: 'Choose what to generate.' }, 400)
    const model =
      isRecord(body) && isAiModel(body.model) ? body.model : DEFAULT_MODEL
    const loops = isRecord(body) ? clampLoops(body.loops) : 0

    const chat = makeAi(c.env, model)
    if (!chat)
      return c.json(
        {
          error:
            'AI is not configured yet. Add OPENAI_API_KEY in Sites → Secrets (or in .env locally), then reload.',
          setup: true,
        },
        503,
      )

    const day = dayKey()
    await db
      .prepare(
        'INSERT INTO usage (owner_sub, day, count) VALUES (?, ?, 1) ON CONFLICT(owner_sub, day) DO UPDATE SET count = count + 1',
      )
      .bind(owner, day)
      .run()
    const used = await db
      .prepare('SELECT count FROM usage WHERE owner_sub = ? AND day = ?')
      .bind(owner, day)
      .first<{ count: number }>()
    const refund = () =>
      db
        .prepare('UPDATE usage SET count = count - 1 WHERE owner_sub = ? AND day = ?')
        .bind(owner, day)
        .run()
    if ((used?.count ?? 0) > DAILY_LIMIT) {
      await refund()
      return c.json(
        {
          error: `You have used today's ${DAILY_LIMIT} generations. The limit resets at midnight UTC.`,
        },
        429,
      )
    }

    const project = mapProject(row)
    let outcome: StrataOutcome
    try {
      outcome = await runStrata(project, kind, loops, chat)
    } catch (error) {
      await refund()
      return c.json(
        {
          error:
            error instanceof Error
              ? error.message
              : 'The AI request failed. Try again.',
        },
        502,
      )
    }

    // Every model call spends the owner's credits, so extra passes are charged
    // against the same daily cap as the first one.
    if (outcome.calls > 1)
      await db
        .prepare(
          'UPDATE usage SET count = count + ? WHERE owner_sub = ? AND day = ?',
        )
        .bind(outcome.calls - 1, owner, day)
        .run()

    if (outcome.target === 'all') {
      await replaceSpec(db, id, owner, outcome.kit.spec, model)
      if (outcome.kit.plan.length)
        await replacePlan(db, id, owner, outcome.kit.plan)
      if (outcome.kit.prompts.length)
        await replacePrompts(db, id, owner, outcome.kit.prompts)
    } else if (outcome.target === 'plan') {
      await replacePlan(db, id, owner, outcome.plan)
    } else if (outcome.target === 'prompts') {
      await replacePrompts(db, id, owner, outcome.prompts)
    } else {
      await replaceSpec(
        db,
        id,
        owner,
        { [outcome.target]: outcome.content } as Partial<
          Record<SpecSection, string>
        >,
        model,
        outcome.target,
      )
    }

    await db
      .prepare(
        "UPDATE projects SET status = CASE WHEN status = 'idea' THEN 'specced' ELSE status END, updated_at = ? WHERE id = ? AND owner_sub = ?",
      )
      .bind(Date.now(), id, owner)
      .run()

    return c.json({
      project: await loadDetail(db, id, owner),
      strata: outcome.stages,
      calls: outcome.calls,
    })
  })

  /**
   * A kit generated in the browser by a local model. It is the user's own
   * project content, so it is clamped by the shared normalisers and written
   * to their own rows — never used for anything beyond that.
   */
  app.post('/api/projects/:id/kit', async (c) => {
    const db = c.get('db')
    const owner = c.get('user').sub
    const id = readId(c)
    if (!(await ownedProject(db, id, owner)))
      return c.json({ error: 'Project not found.' }, 404)

    const body: unknown = await c.req.json().catch(() => null)
    if (!isRecord(body)) return c.json({ error: 'Nothing to save.' }, 400)
    const target = body.target
    const model =
      typeof body.model === 'string' ? body.model.trim().slice(0, 80) : 'local'

    if (target === 'all') {
      const kit = normaliseKit(body)
      if (isEmptyKit(kit))
        return c.json({ error: 'The generated kit was empty.' }, 400)
      await replaceSpec(db, id, owner, kit.spec, model)
      if (kit.plan.length) await replacePlan(db, id, owner, kit.plan)
      if (kit.prompts.length) await replacePrompts(db, id, owner, kit.prompts)
    } else if (target === 'plan') {
      const items = normalisePlan(body.plan)
      if (!items.length) return c.json({ error: 'The plan was empty.' }, 400)
      await replacePlan(db, id, owner, items)
    } else if (target === 'prompts') {
      const items = normalisePrompts(body.prompts)
      if (!items.length)
        return c.json({ error: 'The prompt pack was empty.' }, 400)
      await replacePrompts(db, id, owner, items)
    } else if (
      typeof target === 'string' &&
      SECTION_LABEL.has(target as SpecSection)
    ) {
      const section = target as SpecSection
      const spec = normaliseSpec({ [section]: body.content })
      if (!spec[section])
        return c.json({ error: 'The section was empty.' }, 400)
      await replaceSpec(db, id, owner, spec, model, section)
    } else {
      return c.json({ error: 'Choose what to save.' }, 400)
    }

    await db
      .prepare(
        "UPDATE projects SET status = CASE WHEN status = 'idea' THEN 'specced' ELSE status END, updated_at = ? WHERE id = ? AND owner_sub = ?",
      )
      .bind(Date.now(), id, owner)
      .run()
    return c.json({ project: await loadDetail(db, id, owner) })
  })

  app.get('/api/projects/:id/export', async (c) => {
    const detail = await loadDetail(c.get('db'), readId(c), c.get('user').sub)
    if (!detail) return c.json({ error: 'Project not found.' }, 404)
    if (c.req.query('format') === 'json') return c.json({ project: detail })
    const slug =
      detail.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project'
    return new Response(renderKitMarkdown(detail), {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="${slug}-kit.md"`,
        'Cache-Control': 'private, no-store',
      },
    })
  })

  app.notFound((c) =>
    c.req.path === '/api' || c.req.path.startsWith('/api/')
      ? c.json({ error: 'Endpoint not found.' }, 404)
      : c.env.ASSETS.fetch(c.req.raw),
  )
  app.onError((_error, c) =>
    c.json({ error: 'Something went wrong. Please try again.' }, 500),
  )
  return app
}
