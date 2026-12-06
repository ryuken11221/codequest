import { afterAll, beforeAll, expect, test } from 'bun:test'
import { Miniflare } from 'miniflare'
import { createApp } from '../src/worker/app'
import { currentUser, type Env } from '../src/worker/auth'
import type { Chat } from '../src/shared/kit'
import { renderAgentFile } from '../src/shared/agents'
import type { ProjectDetail } from '../src/shared/types'

const runtime = new Miniflare({
  workers: [
    {
      config: {
        name: 'test-db',
        compatibilityDate: '2026-11-11',
        manifest: {
          mainModule: 'index.js',
          modules: {
            'index.js': {
              type: 'esm',
              contents:
                'export default { fetch() { return new Response("test") } }',
            },
          },
        },
        env: { DB: { type: 'd1', name: 'studio-test' } },
      },
    },
  ],
  port: 0,
})
let env: Env
beforeAll(async () => {
  const db = await runtime.getD1Database('DB')
  env = {
    DB: db as unknown as D1Database,
    APP_ORIGIN: 'https://app.example.test',
    ASSETS: {
      fetch: async () => new Response('public page'),
    } as unknown as Fetcher,
  }
}, 20_000)
afterAll(() => runtime.dispose())

// This identity seam exists only in the app factory. The Worker entrypoint
// never reads these test headers and always calls the real auth SDK.
const authenticate = async (request: Request) => {
  const sub = request.headers.get('test-user')
  return sub ? { sub } : null
}

const DRAFT = {
  spec: {
    overview: 'A recipe box that remembers what you cook.',
    screens: '- Home\n- Recipe',
  },
  plan: [
    { phase: 'Foundations', title: 'Scaffold the project' },
    { phase: 'Foundations', title: 'Model the recipes' },
  ],
  prompts: [
    { title: 'Kickoff', body: 'Create the app shell and routes.' },
    { title: 'Data', body: 'Add the recipes table and API.' },
  ],
}

/** Counts critiques so a test can make the first pass dirty and the next clean. */
let critiques = 0
/** Small local models often answer the critique in prose instead of JSON. */
let proseCritique = false

const fakeChat: Chat = async (messages) => {
  const user = messages
    .filter((entry) => entry.role === 'user')
    .map((entry) => entry.content)
    .join('\n')

  if (user.includes('Critique it against this rubric')) {
    critiques += 1
    if (proseCritique)
      return [
        'Here is what I would change:',
        '- Screens are generic; name the two real screens.',
        '- The data model is missing a recipes table.',
      ].join('\n')
    return JSON.stringify({
      issues:
        critiques === 1
          ? ['Screens are generic; name the two real screens.']
          : [],
    })
  }

  if (user.includes('Fix exactly these issues'))
    return JSON.stringify({
      spec: {
        overview: 'Revised overview.',
        screens: '- Home\n- Recipe',
      },
      plan: [{ phase: 'Foundations', title: 'Scaffold the project' }],
      prompts: [
        { title: 'Kickoff', body: 'Create the app shell and routes.' },
      ],
    })

  const section = /Write the "(.+?)" section/.exec(user)
  if (section) return `Generated body for ${section[1]!.toLowerCase()}.`

  if (user.includes('build order for this product as JSON'))
    return JSON.stringify({ plan: DRAFT.plan })

  if (user.includes('prompt pack as JSON'))
    return JSON.stringify({ prompts: DRAFT.prompts })

  return JSON.stringify(DRAFT)
}

const app = createApp(authenticate, () => fakeChat)
// No injected AI and no OPENAI_API_KEY: exercises the setup path.
const noAi = createApp(authenticate, () => null)

const call = (
  path: string,
  user?: string,
  method = 'GET',
  body?: unknown,
  origin = env.APP_ORIGIN!,
  target = app,
) =>
  target.request(
    `https://app.example.test${path}`,
    {
      method,
      headers: {
        ...(user ? { 'test-user': user } : {}),
        Origin: origin,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    env,
  )

type Detail = {
  project: {
    id: string
    name: string
    pitch: string
    what: string
    status: string
    spec: { section: string; content: string }[]
    tasks: { id: string; phase: string; title: string; done: boolean }[]
    prompts: { id: string; title: string; body: string; done: boolean }[]
  }
}

const create = async (user: string, body: Record<string, unknown> = {}) => {
  const response = await call('/api/projects', user, 'POST', {
    name: 'Recipe box',
    pitch: 'Save recipes and cook them this week',
    ...body,
  })
  expect(response.status).toBe(201)
  return (await response.json()) as Detail
}

test('unauthenticated project routes refuse access and public assets stay public', async () => {
  for (const [path, method] of [
    ['/api/projects', 'GET'],
    ['/api/projects', 'POST'],
    ['/api/projects/absent', 'GET'],
    ['/api/projects/absent', 'PATCH'],
    ['/api/projects/absent', 'DELETE'],
    ['/api/projects/absent/generate', 'POST'],
    ['/api/projects/absent/export', 'GET'],
    ['/api/projects/absent/tasks/t1', 'PATCH'],
  ]) {
    const response = await call(path!, undefined, method)
    expect(response.status).toBe(401)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  }
  expect(await (await call('/')).text()).toBe('public page')
  expect((await call('/api/health')).status).toBe(200)
})

test('projects belong to the signed-in owner and cannot be read or changed by another', async () => {
  const { project } = await create('alice')
  expect(project.name).toBe('Recipe box')
  expect(project.status).toBe('idea')
  expect(project.spec).toEqual([])

  const described = await call(`/api/projects/${project.id}`, 'alice', 'PATCH', {
    what: '  A place to keep recipes.  ',
  })
  expect(described.status).toBe(200)
  expect(
    ((await described.json()) as { project: { what: string } }).project.what,
  ).toBe('A place to keep recipes.')

  const alice = (await (await call('/api/projects', 'alice')).json()) as {
    projects: { id: string; specCount: number; taskTotal: number }[]
  }
  expect(alice.projects).toHaveLength(1)
  expect(alice.projects[0]).toMatchObject({ specCount: 0, taskTotal: 0 })

  const bob = (await (await call('/api/projects', 'bob')).json()) as {
    projects: unknown[]
  }
  expect(bob.projects).toHaveLength(0)

  for (const [path, method, body] of [
    [`/api/projects/${project.id}`, 'GET', undefined],
    [`/api/projects/${project.id}`, 'PATCH', { what: 'Taken over' }],
    [`/api/projects/${project.id}`, 'DELETE', undefined],
    [`/api/projects/${project.id}/generate`, 'POST', { target: 'all' }],
    [`/api/projects/${project.id}/export`, 'GET', undefined],
  ] as const) {
    expect((await call(path, 'bob', method, body)).status).toBe(404)
  }

  const updated = await call(`/api/projects/${project.id}`, 'alice', 'PATCH', {
    what: 'Revised description',
    status: 'building',
  })
  expect(updated.status).toBe(200)
  expect(
    ((await updated.json()) as { project: { what: string; status: string } })
      .project,
  ).toMatchObject({ what: 'Revised description', status: 'building' })

  expect((await call(`/api/projects/${project.id}`, 'alice', 'DELETE')).status).toBe(
    200,
  )
  expect(
    ((await (await call('/api/projects', 'alice')).json()) as {
      projects: unknown[]
    }).projects,
  ).toHaveLength(0)
})

test('generation writes the spec, plan and prompts and marks the project specced', async () => {
  const { project } = await create('carol')
  const response = await call(
    `/api/projects/${project.id}/generate`,
    'carol',
    'POST',
    { target: 'all' },
  )
  expect(response.status).toBe(200)
  const { project: generated } = (await response.json()) as Detail
  expect(generated.spec.map((entry) => entry.section)).toEqual([
    'overview',
    'screens',
  ])
  expect(generated.tasks).toHaveLength(2)
  expect(generated.prompts.map((prompt) => prompt.title)).toEqual([
    'Kickoff',
    'Data',
  ])
  expect(generated.status).toBe('specced')

  const single = await call(
    `/api/projects/${project.id}/generate`,
    'carol',
    'POST',
    { target: 'risks' },
  )
  expect(single.status).toBe(200)
  const detail = ((await single.json()) as Detail).project
  expect(detail.spec.find((entry) => entry.section === 'risks')?.content).toBe(
    'Generated body for risks.',
  )
  // Regenerating one section leaves the others alone.
  expect(detail.spec).toHaveLength(3)

  const task = detail.tasks[0]!
  const toggled = await call(
    `/api/projects/${project.id}/tasks/${task.id}`,
    'carol',
    'PATCH',
    { done: true },
  )
  expect(toggled.status).toBe(200)
  expect(((await toggled.json()) as { item: { done: boolean } }).item.done).toBe(
    true,
  )
  // Another account cannot tick someone else's task.
  expect(
    (
      await call(
        `/api/projects/${project.id}/tasks/${task.id}`,
        'dave',
        'PATCH',
        { done: false },
      )
    ).status,
  ).toBe(404)

  const prompt = detail.prompts[0]!
  expect(
    (
      await call(
        `/api/projects/${project.id}/prompts/${prompt.id}`,
        'carol',
        'PATCH',
        { done: true },
      )
    ).status,
  ).toBe(200)
  expect(
    (
      await call(
        `/api/projects/${project.id}/prompts/${prompt.id}`,
        'carol',
        'PATCH',
        { done: 'yes' },
      )
    ).status,
  ).toBe(400)
})

test('export returns the kit as Markdown and as JSON', async () => {
  const { project } = await create('erin')
  await call(`/api/projects/${project.id}/generate`, 'erin', 'POST', {
    target: 'all',
  })
  const markdown = await call(`/api/projects/${project.id}/export`, 'erin')
  expect(markdown.headers.get('Content-Type')).toContain('text/markdown')
  const body = await markdown.text()
  expect(body).toContain('# Recipe box')
  expect(body).toContain('## Spec')
  expect(body).toContain('A recipe box that remembers what you cook.')
  expect(body).toContain('- [ ] Scaffold the project')
  expect(body).toContain('Create the app shell and routes.')

  const json = await call(
    `/api/projects/${project.id}/export?format=json`,
    'erin',
  )
  expect(
    ((await json.json()) as Detail).project.prompts,
  ).toHaveLength(2)
})

test('generation without a configured AI key reports setup instead of failing silently', async () => {
  const { project } = await create('frank')
  const response = await call(
    `/api/projects/${project.id}/generate`,
    'frank',
    'POST',
    { target: 'all' },
    env.APP_ORIGIN!,
    noAi,
  )
  expect(response.status).toBe(503)
  expect(await response.json()).toMatchObject({ setup: true })
})

test('rejects foreign origins, owner spoofing, malformed input and oversized bodies', async () => {
  expect(
    (await call('/api/projects', 'alice', 'POST', { name: 'x' }, 'https://foreign.example'))
      .status,
  ).toBe(403)
  expect(
    (
      await app.request(
        'https://app.example.test/api/projects',
        { method: 'POST', headers: { 'test-user': 'alice' } },
        env,
      )
    ).status,
  ).toBe(403)

  for (const body of [
    {},
    { name: ' ' },
    { name: 1 },
    { name: 'x'.repeat(81) },
    { name: 'ok', owner_sub: 'bob' },
    { name: 'ok', status: 'nope' },
    [],
    null,
  ]) {
    expect((await call('/api/projects', 'alice', 'POST', body)).status).toBe(400)
  }

  const { project } = await create('grace')
  expect(
    (
      await call(`/api/projects/${project.id}`, 'grace', 'PATCH', {
        what: 'hello',
        owner_sub: 'bob',
      })
    ).status,
  ).toBe(400)
  expect(
    (
      await call(`/api/projects/${project.id}`, 'grace', 'POST', undefined)
    ).status,
  ).toBe(404)

  expect(
    (await call('/api/projects', 'alice', 'POST', { name: 'x'.repeat(600_000) }))
      .status,
  ).toBe(413)

  const malformed = await app.request(
    'https://app.example.test/api/projects',
    {
      method: 'POST',
      headers: {
        'test-user': 'alice',
        Origin: env.APP_ORIGIN!,
        'Content-Type': 'application/json',
      },
      body: 'not JSON',
    },
    env,
  )
  expect(malformed.status).toBe(400)

  expect(
    (
      await call(
        `/api/projects/${project.id}/generate`,
        'grace',
        'POST',
        { target: 'nonsense' },
      )
    ).status,
  ).toBe(400)
})

test('a kit generated in the browser by a local model is validated and stored', async () => {
  const { project } = await create('heidi')
  const posted = await call(`/api/projects/${project.id}/kit`, 'heidi', 'POST', {
    target: 'all',
    model: 'local · llama3.1:8b',
    spec: { overview: 'Local overview.', screens: '- Home' },
    plan: [{ phase: 'Foundations', title: 'Scaffold the app' }],
    prompts: [{ title: 'Kickoff', body: 'Build the shell.' }],
  })
  expect(posted.status).toBe(200)
  const detail = ((await posted.json()) as Detail).project
  expect(detail.spec).toHaveLength(2)
  expect(detail.tasks).toHaveLength(1)
  expect(detail.prompts[0]!.body).toBe('Build the shell.')
  expect(detail.status).toBe('specced')

  const section = await call(`/api/projects/${project.id}/kit`, 'heidi', 'POST', {
    target: 'risks',
    content: 'Local risks.',
  })
  expect(section.status).toBe(200)
  expect(
    ((await section.json()) as Detail).project.spec.find(
      (entry) => entry.section === 'risks',
    )?.content,
  ).toBe('Local risks.')

  for (const body of [
    { target: 'all', spec: {}, plan: [], prompts: [] },
    { target: 'nonsense' },
    { target: 'overview', content: '   ' },
    [],
    null,
  ]) {
    expect(
      (await call(`/api/projects/${project.id}/kit`, 'heidi', 'POST', body))
        .status,
    ).toBe(400)
  }
  // Another account cannot write a kit into someone else's project.
  expect(
    (
      await call(`/api/projects/${project.id}/kit`, 'ivan', 'POST', {
        target: 'all',
        spec: { overview: 'x' },
      })
    ).status,
  ).toBe(404)
})

test('agent files carry the spec, the build order and the steps', async () => {
  const { project } = await create('jane')
  await call(`/api/projects/${project.id}/generate`, 'jane', 'POST', {
    target: 'all',
  })
  const detail = (
    (await (await call(`/api/projects/${project.id}`, 'jane')).json()) as {
      project: ProjectDetail
    }
  ).project

  const agents = renderAgentFile(detail, 'agents')
  expect(agents).toContain('# Recipe box')
  expect(agents).toContain('## Build order')
  expect(agents).toContain('- [ ] Scaffold the project')
  expect(agents).toContain('Step 1: Kickoff')

  const cursor = renderAgentFile(detail, 'cursor')
  expect(cursor.startsWith('---\ndescription:')).toBe(true)
  expect(cursor).toContain('alwaysApply: true')

  const brief = renderAgentFile(detail, 'prompt')
  expect(brief).toContain('1. Scaffold the project')
  expect(brief).toContain('A recipe box that remembers what you cook.')
})

test('strata loops critique and revise, then stop when the critique is clean', async () => {
  critiques = 0
  const { project } = await create('karl')
  const response = await call(
    `/api/projects/${project.id}/generate`,
    'karl',
    'POST',
    { target: 'all', loops: 2 },
  )
  expect(response.status).toBe(200)
  const payload = (await response.json()) as {
    project: Detail['project']
    strata: { layer: string; issues?: number; note?: string }[]
    calls: number
  }
  expect(payload.strata.map((stage) => stage.layer)).toEqual([
    'draft',
    'critique',
    'revise',
    'critique',
  ])
  expect(payload.calls).toBe(4)
  expect(payload.strata[1]!.issues).toBe(1)
  expect(payload.strata[3]!.issues).toBe(0)
  expect(payload.strata[3]!.note).toBe('Nothing worth changing')
  // The revision is what got stored, not the first draft.
  expect(
    payload.project.spec.find((entry) => entry.section === 'overview')
      ?.content,
  ).toBe('Revised overview.')

  // No loops means a single draft call, which is the cheap default.
  const plain = await call(
    `/api/projects/${project.id}/generate`,
    'karl',
    'POST',
    { target: 'plan' },
  )
  const single = (await plain.json()) as { calls: number; strata: unknown[] }
  expect(single.calls).toBe(1)
  expect(single.strata).toHaveLength(1)
})

test('a prose critique from a small local model still drives the loop', async () => {
  critiques = 0
  proseCritique = true
  const { project } = await create('lena')
  const response = await call(
    `/api/projects/${project.id}/generate`,
    'lena',
    'POST',
    { target: 'all', loops: 1 },
  )
  expect(response.status).toBe(200)
  const payload = (await response.json()) as {
    strata: { layer: string; issues?: number; note?: string }[]
    calls: number
  }
  expect(payload.strata.map((stage) => stage.layer)).toEqual([
    'draft',
    'critique',
    'revise',
  ])
  expect(payload.strata[1]!.issues).toBe(2)
  expect(payload.strata[1]!.note).toBe('Read a prose reply')
  expect(payload.calls).toBe(3)
  proseCritique = false
})

test('missing database reports setup and local preview identity never activates on hosted origins', async () => {
  const noDb = await app.request(
    'https://app.example.test/api/projects',
    { headers: { 'test-user': 'alice' } },
    { ...env, DB: undefined },
  )
  expect(noDb.status).toBe(503)
  expect(
    await currentUser(new Request('https://app.example.test/'), {} as Env),
  ).toBeNull()
  expect(
    await currentUser(new Request('http://localhost:5000/'), {
      APP_ORIGIN: 'https://app.example.test',
    } as Env),
  ).toBeNull()
  expect(
    await currentUser(new Request('http://localhost:5000/'), {} as Env),
  ).toMatchObject({ sub: 'local-preview' })
})
