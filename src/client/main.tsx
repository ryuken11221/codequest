import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { createRoot } from 'react-dom/client'
import { AGENT_TARGETS, renderAgentFile } from '../shared/agents'
import {
  PROJECT_STATUSES,
  SPEC_SECTIONS,
  type GenerateTarget,
  type ProjectDetail,
  type ProjectIdea,
  type ProjectStatus,
  type ProjectSummary,
  type Prompt,
  type Session,
  type SpecSection,
  type Task,
} from '../shared/types'
import {
  MAX_LOOPS,
  kitPayloadFrom,
  runStrata,
  type StrataStage,
} from '../shared/strata'
import {
  detectLocalServers,
  localChat,
  probeServer,
  type Engine,
  type LocalServer,
} from './local-llm'
import './style.css'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const body = (await response.json().catch(() => {
    throw new Error('Could not reach the server. Please try again.')
  })) as T & { error?: string }
  if (!response.ok)
    throw new Error(body.error || 'The request failed. Please try again.')
  return body
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.'

const readRoute = () => window.location.hash.replace(/^#\/?/, '')

/* ---- engine preference: a UI choice, never a secret ---- */
const ENGINE_KEY = 'vibestudio.engine'

function readEngine(): Engine {
  try {
    const raw = localStorage.getItem(ENGINE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      if (
        parsed?.kind === 'local' &&
        typeof parsed.baseUrl === 'string' &&
        typeof parsed.model === 'string' &&
        parsed.model
      )
        return {
          kind: 'local',
          baseUrl: parsed.baseUrl,
          model: parsed.model,
          label:
            typeof parsed.label === 'string' ? parsed.label : parsed.baseUrl,
        }
    }
  } catch {
    /* a broken preference just means cloud */
  }
  return { kind: 'cloud' }
}

function saveEngine(engine: Engine) {
  try {
    localStorage.setItem(ENGINE_KEY, JSON.stringify(engine))
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

/* ---- strata: how many refine passes a generation may make ---- */
const LOOPS_KEY = 'vibestudio.loops'

function readLoops(): number {
  try {
    const raw = localStorage.getItem(LOOPS_KEY)
    if (raw === null) return 1
    const value = Number(raw)
    if (!Number.isFinite(value)) return 1
    return Math.max(0, Math.min(MAX_LOOPS, Math.floor(value)))
  } catch {
    return 1
  }
}

function saveLoops(value: number): number {
  const loops = Math.max(0, Math.min(MAX_LOOPS, Math.floor(value)))
  try {
    localStorage.setItem(LOOPS_KEY, String(loops))
  } catch {
    /* private mode */
  }
  return loops
}

function downloadFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

/* ------------------------------------------------------------------ */
/* Markdown: escaped first, then a small fixed grammar. AI output is  */
/* never trusted as HTML.                                             */
/* ------------------------------------------------------------------ */

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const inline = (value: string) =>
  value
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>')

function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let paragraph: string[] = []
  let fence: string[] | null = null

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`)
      list = null
    }
  }
  const closeParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${inline(escapeHtml(paragraph.join(' ')))}</p>`)
      paragraph = []
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (fence) {
      if (line.trim().startsWith('```')) {
        out.push(`<pre><code>${escapeHtml(fence.join('\n'))}</code></pre>`)
        fence = null
      } else fence.push(raw)
      continue
    }
    if (line.trim().startsWith('```')) {
      closeList()
      closeParagraph()
      fence = []
      continue
    }
    if (!line.trim()) {
      closeList()
      closeParagraph()
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      closeList()
      closeParagraph()
      const level = Math.min(heading[1].length + 1, 6)
      out.push(`<h${level}>${inline(escapeHtml(heading[2]))}</h${level}>`)
      continue
    }
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (bullet || ordered) {
      closeParagraph()
      const kind = bullet ? 'ul' : 'ol'
      if (list !== kind) {
        closeList()
        out.push(`<${kind}>`)
        list = kind
      }
      out.push(`<li>${inline(escapeHtml((bullet ?? ordered)![1]))}</li>`)
      continue
    }
    if (line.startsWith('>')) {
      closeList()
      closeParagraph()
      out.push(
        `<blockquote>${inline(escapeHtml(line.replace(/^>\s?/, '')))}</blockquote>`,
      )
      continue
    }
    closeList()
    paragraph.push(line.trim())
  }
  if (fence) out.push(`<pre><code>${escapeHtml(fence.join('\n'))}</code></pre>`)
  closeList()
  closeParagraph()
  return out.join('')
}

function Markdown({ text }: { text: string }) {
  const html = useMemo(() => renderMarkdown(text), [text])
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
}

/* ------------------------------------------------------------------ */

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [route, setRoute] = useState(readRoute)
  const [engine, setEngineState] = useState<Engine>(readEngine)

  const setEngine = useCallback((next: Engine) => {
    setEngineState(next)
    saveEngine(next)
  }, [])

  const refresh = useCallback(() => {
    void (async () => {
      try {
        const result = await request<{ projects: ProjectSummary[] }>(
          '/api/projects',
        )
        setProjects(result.projects)
      } catch {
        /* the list is a convenience; the open project reports its own errors */
      }
    })()
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const current = await request<Session>('/api/session')
        if (!live) return
        setSession(current)
        if (current.user && current.database) {
          const result = await request<{ projects: ProjectSummary[] }>(
            '/api/projects',
          )
          if (live) setProjects(result.projects)
        }
      } catch (e) {
        if (live) setError(message(e))
      } finally {
        if (live) setLoading(false)
      }
    })()
    return () => {
      live = false
    }
  }, [])

  const projectId = route.startsWith('p/') ? route.slice(2) : null
  const open = (id: string) => {
    window.location.hash = `p/${id}`
  }
  const back = () => {
    window.location.hash = ''
  }
  const openModels = () => {
    window.location.hash = 'models'
  }

  const ready = Boolean(session?.user && session.database)

  return (
    <main>
      <header>
        <button className="wordmark quiet" onClick={back} aria-label="All projects">
          Vibe Studio
        </button>
        <div className="account">
          {ready && (
            <button className="quiet small" onClick={openModels}>
              Models
            </button>
          )}
          {session?.mode === 'local' ? (
            <span className="badge">Local preview</span>
          ) : session?.user ? (
            <>
              <span className="who">
                {session.user.name || session.user.email || 'Signed in'}
              </span>
              <form method="post" action="/auth/freebuff/signout">
                <button className="quiet small">Sign out</button>
              </form>
            </>
          ) : session?.mode === 'freebuff' ? (
            <a className="button" href="/auth/freebuff/signin?returnTo=%2F">
              Sign in with Freebuff
            </a>
          ) : null}
        </div>
      </header>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {loading ? (
        <p className="empty">Opening your studio…</p>
      ) : ready && route === 'models' ? (
        <ModelsView
          engine={engine}
          onEngine={setEngine}
          cloudReady={Boolean(session?.ai)}
          onBack={back}
        />
      ) : ready && projectId ? (
        <ProjectView
          key={projectId}
          id={projectId}
          aiConfigured={Boolean(session?.ai)}
          engine={engine}
          onOpenModels={openModels}
          onBack={back}
          onChanged={refresh}
        />
      ) : ready ? (
        <ProjectsView
          projects={projects}
          aiConfigured={Boolean(session?.ai)}
          engine={engine}
          onOpen={open}
          onChanged={refresh}
        />
      ) : (
        <Gate session={session} />
      )}
    </main>
  )
}

function Gate({ session }: { session: Session | null }) {
  return (
    <section className="hero">
      <span className="eyebrow">Idea to build kit</span>
      <h1>
        Turn a rough idea into
        <br />
        something an agent can build.
      </h1>
      <p className="lede">
        Describe the app you want. Get a written spec, an ordered build plan and
        a prompt pack you can paste straight into your coding agent — written by
        the cloud or by a model on your own machine.
      </p>
      <div className="hero-actions">
        {session?.mode === 'freebuff' ? (
          <a className="button" href="/auth/freebuff/signin?returnTo=%2F">
            Sign in with Freebuff
          </a>
        ) : null}
      </div>
      <ul className="pillars">
        <li>
          <strong>Spec</strong>
          <span>
            Seven sections: overview, audience, flows, screens, data, non-goals,
            risks.
          </span>
        </li>
        <li>
          <strong>Plan</strong>
          <span>A build order in phases, with each task ready to tick off.</span>
        </li>
        <li>
          <strong>Deploy</strong>
          <span>
            AGENTS.md, CLAUDE.md, a Cursor rule or Copilot instructions, ready to
            drop in.
          </span>
        </li>
      </ul>
      {session?.mode === 'setup' && (
        <p className="notice">
          This app is still being set up. Please try again later.
        </p>
      )}
    </section>
  )
}

function ProjectsView({
  projects,
  aiConfigured,
  engine,
  onOpen,
  onChanged,
}: {
  projects: ProjectSummary[]
  aiConfigured: boolean
  engine: Engine
  onOpen: (id: string) => void
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [pitch, setPitch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function create(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await request<{ project: ProjectDetail }>('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, pitch }),
      })
      setName('')
      setPitch('')
      onChanged()
      if (result.project) onOpen(result.project.id)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(project: ProjectSummary) {
    if (
      !window.confirm(
        `Delete “${project.name}” and its kit? This cannot be undone.`,
      )
    )
      return
    setError('')
    try {
      await request(`/api/projects/${project.id}`, { method: 'DELETE' })
      onChanged()
    } catch (e) {
      setError(message(e))
    }
  }

  return (
    <>
      <div className="intro">
        <span className="eyebrow">Your projects</span>
        <h1>What are you building?</h1>
        <p className="lede">
          One project is one app: an idea, its spec, its plan, its prompts.
        </p>
        <div className="engine-row" style={{ marginTop: 14 }}>
          <span
            className={
              engine.kind === 'local' ? 'engine-pill' : 'engine-pill cloud'
            }
          >
            {engine.kind === 'local'
              ? `Local · ${engine.model}`
              : aiConfigured
                ? 'Freebuff cloud'
                : 'No model configured'}
          </span>
        </div>
      </div>

      <form className="new-project" onSubmit={create}>
        <div className="field">
          <label htmlFor="new-name">App name</label>
          <input
            id="new-name"
            value={name}
            maxLength={80}
            disabled={busy}
            placeholder="e.g. Recipe box"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field grow">
          <label htmlFor="new-pitch">One-line pitch</label>
          <input
            id="new-pitch"
            value={pitch}
            maxLength={200}
            disabled={busy}
            placeholder="e.g. Save recipes from anywhere, cook them this week"
            onChange={(e) => setPitch(e.target.value)}
          />
        </div>
        <button disabled={busy || !name.trim()}>
          {busy ? 'Creating…' : 'New project'}
        </button>
      </form>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {!projects.length ? (
        <div className="empty-state">
          <span aria-hidden="true">✳</span>
          <h2>No projects yet</h2>
          <p>Name an app above and its workspace opens straight away.</p>
        </div>
      ) : (
        <ul className="cards">
          {projects.map((project) => (
            <li key={project.id} className="card">
              <button className="card-main" onClick={() => onOpen(project.id)}>
                <span className={`chip chip-${project.status}`}>
                  {PROJECT_STATUSES.find((s) => s.key === project.status)
                    ?.label ?? 'Idea'}
                </span>
                <strong>{project.name}</strong>
                <span className="card-pitch">
                  {project.pitch || 'No pitch yet'}
                </span>
                <span className="card-meta">
                  Spec {project.specCount}/{SPEC_SECTIONS.length} · Plan{' '}
                  {project.taskDone}/{project.taskTotal} · Prompts{' '}
                  {project.promptDone}/{project.promptTotal}
                </span>
                <span className="card-date">
                  {new Date(project.updatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </button>
              <button
                className="quiet small card-delete"
                onClick={() => void remove(project)}
                aria-label={`Delete ${project.name}`}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/* -------------------------------- models -------------------------------- */

function ModelsView({
  engine,
  onEngine,
  cloudReady,
  onBack,
}: {
  engine: Engine
  onEngine: (engine: Engine) => void
  cloudReady: boolean
  onBack: () => void
}) {
  const [servers, setServers] = useState<LocalServer[]>([])
  const [detecting, setDetecting] = useState(false)
  const [detected, setDetected] = useState(false)
  const [manual, setManual] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<Record<string, string>>({})

  const detect = useCallback(async () => {
    setDetecting(true)
    setError('')
    try {
      setServers(await detectLocalServers())
      setDetected(true)
    } catch (e) {
      setError(message(e))
    } finally {
      setDetecting(false)
    }
  }, [])

  useEffect(() => {
    void detect()
  }, [detect])

  async function addManual(event: FormEvent) {
    event.preventDefault()
    if (!manual.trim() || manualBusy) return
    setManualBusy(true)
    setError('')
    try {
      const server = await probeServer(manual)
      setServers((current) => [
        ...current.filter((entry) => entry.baseUrl !== server.baseUrl),
        server,
      ])
      setPicked((current) => ({
        ...current,
        [server.id]: server.models[0] ?? '',
      }))
      setManual('')
    } catch (e) {
      setError(message(e))
    } finally {
      setManualBusy(false)
    }
  }

  function use(server: LocalServer) {
    const model = picked[server.id] ?? server.models[0]
    if (!model) {
      setError('That server reported no models. Load one in the app first.')
      return
    }
    onEngine({
      kind: 'local',
      baseUrl: server.baseUrl,
      label: server.label,
      model,
    })
  }

  return (
    <>
      <div className="project-head">
        <button className="quiet small" onClick={onBack}>
          ← All projects
        </button>
        <div className="project-title">
          <div>
            <h1>Models</h1>
            <p className="lede">
              Generation can run here on this machine or in the cloud. Local
              servers are found by probing this computer's own ports, so
              detection works the same on Windows, macOS and Linux.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <section className="panel">
        <div className="section-block">
          <h2>Cloud</h2>
          <p>Freebuff API, called by the server. Needs the owner's API key.</p>
          <div className="server-grid">
            <article
              className={engine.kind === 'cloud' ? 'server active' : 'server'}
            >
              <header>
                <h3>Freebuff cloud</h3>
                {engine.kind === 'cloud' && (
                  <span className="chip chip-building">In use</span>
                )}
              </header>
              <span className="where">
                deepseek-v4.1-flash · qwen3.8-max · gpt-6-luna
              </span>
              <p className="hint">
                {cloudReady
                  ? 'Key is configured on the server.'
                  : 'No key yet: add OPENAI_API_KEY in Sites → Secrets, or .env locally.'}
              </p>
              <div className="server-actions">
                <button
                  className="small"
                  disabled={!cloudReady}
                  onClick={() => onEngine({ kind: 'cloud' })}
                >
                  Use cloud
                </button>
              </div>
            </article>
          </div>
        </div>

        <div className="section-block">
          <div className="panel-head">
            <div>
              <h2>Local runtimes</h2>
              <p>
                Ollama, LM Studio, llama.cpp, vLLM, Jan, GPT4All, KoboldCpp and
                text-generation-webui, probed on 127.0.0.1 and localhost.
              </p>
            </div>
            <button
              className="small"
              disabled={detecting}
              onClick={() => void detect()}
            >
              {detecting ? 'Probing ports…' : 'Detect again'}
            </button>
          </div>

          {detecting && !servers.length ? (
            <p className="empty">Asking the usual ports on this machine…</p>
          ) : !servers.length ? (
            <p className="empty">
              {detected
                ? 'No local server answered. Start Ollama or LM Studio, then detect again.'
                : 'Nothing detected yet.'}
            </p>
          ) : (
            <div className="server-grid">
              {servers.map((server) => {
                const active =
                  engine.kind === 'local' && engine.baseUrl === server.baseUrl
                const chosen = picked[server.id] ?? server.models[0] ?? ''
                return (
                  <article
                    className={active ? 'server active' : 'server'}
                    key={server.id}
                  >
                    <header>
                      <h3>{server.label}</h3>
                      {active && (
                        <span className="chip chip-building">In use</span>
                      )}
                    </header>
                    <span className="where">{server.baseUrl}</span>
                    <div className="server-actions">
                      <select
                        aria-label={`Model on ${server.label}`}
                        value={chosen}
                        onChange={(e) =>
                          setPicked((current) => ({
                            ...current,
                            [server.id]: e.target.value,
                          }))
                        }
                      >
                        {server.models.map((model) => (
                          <option key={model} value={model}>
                            {model}
                          </option>
                        ))}
                      </select>
                      <button className="small" onClick={() => use(server)}>
                        Use
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <form className="new-project" onSubmit={addManual} style={{ marginTop: 14 }}>
            <div className="field grow">
              <label htmlFor="manual-server">Add a server by address</label>
              <input
                id="manual-server"
                value={manual}
                disabled={manualBusy}
                placeholder="127.0.0.1:11434"
                onChange={(e) => setManual(e.target.value)}
              />
            </div>
            <button disabled={manualBusy || !manual.trim()}>
              {manualBusy ? 'Checking…' : 'Add'}
            </button>
          </form>
        </div>

        <div className="hint-box">
          <strong>Getting a local model to answer a web page.</strong>
          <ul>
            <li>
              <strong>Ollama</strong> listens on <code>127.0.0.1:11434</code> on
              Windows. If this page is a published site, allow its origin with{' '}
              <code>OLLAMA_ORIGINS=https://your-site</code>.
            </li>
            <li>
              <strong>LM Studio</strong>: start its local server on port 1234 and
              turn on CORS in the server settings.
            </li>
            <li>
              Anything OpenAI-compatible works — point “Add a server” at its base
              URL.
            </li>
            <li>
              Local generation runs entirely in this browser, so prompts and kits
              never leave the machine until you save them to your account.
            </li>
            <li>
              It is slower than the cloud. A 7B model is a reasonable starting
              point for a spec.
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}

/* -------------------------------- project -------------------------------- */

type Tab = 'idea' | 'spec' | 'plan' | 'prompts' | 'agents' | 'export'

const TABS: { key: Tab; label: string }[] = [
  { key: 'idea', label: 'Idea' },
  { key: 'spec', label: 'Spec' },
  { key: 'plan', label: 'Plan' },
  { key: 'prompts', label: 'Prompts' },
  { key: 'agents', label: 'Agents' },
  { key: 'export', label: 'Export' },
]

const IDEA_FIELDS: {
  key: keyof ProjectIdea
  label: string
  hint: string
  rows: number
  max: number
}[] = [
  { key: 'name', label: 'Name', hint: 'What it is called', rows: 1, max: 80 },
  {
    key: 'pitch',
    label: 'One-line pitch',
    hint: 'The shortest true sentence about it',
    rows: 1,
    max: 200,
  },
  {
    key: 'what',
    label: 'What it does',
    hint: 'The problem, and what the app actually does about it',
    rows: 5,
    max: 2400,
  },
  {
    key: 'audience',
    label: 'Who it is for',
    hint: 'Who opens it, and what they already know',
    rows: 3,
    max: 600,
  },
  {
    key: 'stack',
    label: 'Stack',
    hint: 'Language, framework, hosting — leave blank to let the agent choose',
    rows: 2,
    max: 400,
  },
  {
    key: 'constraints',
    label: 'Constraints',
    hint: 'No accounts, must work offline, one weekend, existing API…',
    rows: 3,
    max: 1200,
  },
  {
    key: 'mustHaves',
    label: 'Must-have features',
    hint: 'The handful of things that make it worth using',
    rows: 4,
    max: 1600,
  },
]

function ProjectView({
  id,
  aiConfigured,
  engine,
  onOpenModels,
  onBack,
  onChanged,
}: {
  id: string
  aiConfigured: boolean
  engine: Engine
  onOpenModels: () => void
  onBack: () => void
  onChanged: () => void
}) {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [tab, setTab] = useState<Tab>('idea')
  const [error, setError] = useState('')
  const [generating, setGenerating] = useState<GenerateTarget | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [copied, setCopied] = useState<string | null>(null)
  const [stages, setStages] = useState<StrataStage[]>([])
  const [loops, setLoops] = useState(readLoops)

  const pending = useRef<Partial<Record<keyof ProjectIdea, string>>>({})
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let live = true
    setDetail(null)
    setError('')
    void (async () => {
      try {
        const result = await request<{ project: ProjectDetail }>(
          `/api/projects/${id}`,
        )
        if (live) setDetail(result.project)
      } catch (e) {
        if (live) setError(message(e))
      }
    })()
    return () => {
      live = false
    }
  }, [id])

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    const patch = pending.current
    if (!Object.keys(patch).length) return
    pending.current = {}
    setSaveState('saving')
    try {
      await request(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      setSaveState('saved')
      onChanged()
    } catch (e) {
      pending.current = { ...patch, ...pending.current }
      setSaveState('idle')
      setError(message(e))
    }
  }, [id, onChanged])

  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })
  useEffect(
    () => () => {
      void flushRef.current()
    },
    [],
  )

  function edit(field: keyof ProjectIdea, value: string) {
    setDetail((current) => (current ? { ...current, [field]: value } : current))
    pending.current[field] = value
    setSaveState('saving')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void flushRef.current()
    }, 700)
  }

  const canGenerate = engine.kind === 'local' || aiConfigured

  async function generate(what: GenerateTarget) {
    if (!detail || generating) return
    if (!canGenerate) {
      setError(
        'No model is configured. Pick a local runtime in Models, or add OPENAI_API_KEY for the cloud.',
      )
      return
    }
    setGenerating(what)
    setError('')
    setStages([])
    try {
      await flushRef.current()
      const headers = { 'Content-Type': 'application/json' }
      let result: { project: ProjectDetail }
      if (engine.kind === 'cloud') {
        const response = await request<{
          project: ProjectDetail
          strata?: StrataStage[]
        }>(`/api/projects/${id}/generate`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ target: what, loops }),
        })
        result = response
        setStages(response.strata ?? [])
      } else {
        // The loop runs here, against the model on this machine.
        const outcome = await runStrata(detail, what, loops, localChat(engine))
        setStages(outcome.stages)
        result = await request<{ project: ProjectDetail }>(
          `/api/projects/${id}/kit`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify(
              kitPayloadFrom(outcome, `local · ${engine.model}`),
            ),
          },
        )
      }
      setDetail(result.project)
      setSaveState('saved')
      onChanged()
    } catch (e) {
      setError(message(e))
    } finally {
      setGenerating(null)
    }
  }

  async function setStatus(status: ProjectStatus) {
    setDetail((current) => (current ? { ...current, status } : current))
    try {
      await request(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      onChanged()
    } catch (e) {
      setError(message(e))
    }
  }

  async function toggle(kind: 'tasks' | 'prompts', item: Task | Prompt) {
    const next = !item.done
    setDetail((current) =>
      current
        ? {
            ...current,
            [kind]: (current[kind] as (Task | Prompt)[]).map((entry) =>
              entry.id === item.id ? { ...entry, done: next } : entry,
            ),
          }
        : current,
    )
    try {
      await request(`/api/projects/${id}/${kind}/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: next }),
      })
      onChanged()
    } catch (e) {
      setDetail((current) =>
        current
          ? {
              ...current,
              [kind]: (current[kind] as (Task | Prompt)[]).map((entry) =>
                entry.id === item.id ? { ...entry, done: item.done } : entry,
              ),
            }
          : current,
      )
      setError(message(e))
    }
  }

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      setTimeout(
        () => setCopied((current) => (current === key ? null : current)),
        1600,
      )
    } catch {
      setError(
        'Could not reach the clipboard. Select the text and copy it manually.',
      )
    }
  }

  if (!detail)
    return (
      <>
        <button className="quiet small" onClick={onBack}>
          ← All projects
        </button>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : (
          <p className="empty">Loading the workspace…</p>
        )}
      </>
    )

  const tasksDone = detail.tasks.filter((task) => task.done).length
  const specCount = detail.spec.length

  return (
    <>
      <div className="project-head">
        <button className="quiet small" onClick={onBack}>
          ← All projects
        </button>
        <div className="project-title">
          <div>
            <h1>{detail.name || 'Untitled project'}</h1>
            {detail.pitch && <p className="lede">{detail.pitch}</p>}
          </div>
          <div className="project-tools">
            <select
              aria-label="Project status"
              value={detail.status}
              onChange={(e) => void setStatus(e.target.value as ProjectStatus)}
            >
              {PROJECT_STATUSES.map((status) => (
                <option key={status.key} value={status.key}>
                  {status.label}
                </option>
              ))}
            </select>
            <span className="save-state" aria-live="polite">
              {saveState === 'saving'
                ? 'Saving…'
                : saveState === 'saved'
                  ? 'Saved'
                  : ''}
            </span>
          </div>
        </div>
        <div className="engine-row">
          <span
            className={
              engine.kind === 'local' ? 'engine-pill' : 'engine-pill cloud'
            }
          >
            {engine.kind === 'local'
              ? `Local · ${engine.model}`
              : aiConfigured
                ? 'Freebuff cloud'
                : 'No model configured'}
          </span>
          <button className="quiet small" onClick={onOpenModels}>
            Change
          </button>
          <label className="loops">
            Loops
            <select
              aria-label="Strata loops"
              value={loops}
              onChange={(e) => setLoops(saveLoops(Number(e.target.value)))}
            >
              {Array.from({ length: MAX_LOOPS + 1 }, (_, n) => n).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {engine.kind === 'cloud' && !aiConfigured && (
          <p className="notice">
            Cloud generation is off because no key is set. Pick a local model in
            Models, or add OPENAI_API_KEY in Sites → Secrets (or{' '}
            <code>.env</code> locally). Everything else works without it.
          </p>
        )}
        {stages.length > 0 && (
          <div className="strata">
            <span className="strata-title">Strata</span>
            <ol>
              {stages.map((stage, index) => (
                <li key={index} data-layer={stage.layer}>
                  <span>{stage.label}</span>
                  {typeof stage.issues === 'number' && (
                    <span className="strata-issues">
                      {stage.issues
                        ? `${stage.issues} issue${stage.issues === 1 ? '' : 's'}`
                        : 'clean'}
                    </span>
                  )}
                  {stage.note && (
                    <span className="strata-note">{stage.note}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <nav className="tabs" aria-label="Project sections">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            className={tab === entry.key ? 'tab active' : 'tab'}
            aria-current={tab === entry.key}
            onClick={() => setTab(entry.key)}
          >
            {entry.label}
            {entry.key === 'spec' && (
              <span className="tab-count">
                {specCount}/{SPEC_SECTIONS.length}
              </span>
            )}
            {entry.key === 'plan' && detail.tasks.length > 0 && (
              <span className="tab-count">
                {tasksDone}/{detail.tasks.length}
              </span>
            )}
            {entry.key === 'prompts' && detail.prompts.length > 0 && (
              <span className="tab-count">
                {detail.prompts.filter((p) => p.done).length}/
                {detail.prompts.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      {tab === 'idea' && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>The idea</h2>
              <p>Everything here is what the model reads. Edits save themselves.</p>
            </div>
          </div>
          <div className="form-grid">
            {IDEA_FIELDS.map((field) => (
              <div className="field" key={field.key}>
                <label htmlFor={`field-${field.key}`}>
                  {field.label}
                  <span className="hint">{field.hint}</span>
                </label>
                {field.rows === 1 ? (
                  <input
                    id={`field-${field.key}`}
                    value={detail[field.key]}
                    maxLength={field.max}
                    onChange={(e) => edit(field.key, e.target.value)}
                  />
                ) : (
                  <textarea
                    id={`field-${field.key}`}
                    rows={field.rows}
                    value={detail[field.key]}
                    maxLength={field.max}
                    onChange={(e) => edit(field.key, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'spec' && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>The spec</h2>
              <p>Seven sections. Regenerate one without touching the rest.</p>
            </div>
            <button
              className="primary"
              disabled={!canGenerate || Boolean(generating)}
              onClick={() => void generate('all')}
            >
              {generating === 'all'
                ? 'Writing the kit…'
                : specCount
                  ? 'Regenerate everything'
                  : 'Generate the kit'}
            </button>
          </div>
          {!specCount && !generating && (
            <p className="empty">
              Nothing written yet. Generate the kit to fill the spec, the plan
              and the prompt pack in one go.
            </p>
          )}
          {SPEC_SECTIONS.map((section) => {
            const entry = detail.spec.find((row) => row.section === section.key)
            return (
              <article className="spec-section" key={section.key}>
                <header>
                  <h3>{section.label}</h3>
                  <button
                    className="quiet small"
                    disabled={!canGenerate || Boolean(generating)}
                    onClick={() => void generate(section.key as SpecSection)}
                  >
                    {generating === section.key
                      ? 'Writing…'
                      : entry
                        ? 'Regenerate'
                        : 'Generate'}
                  </button>
                </header>
                {entry ? (
                  <Markdown text={entry.content} />
                ) : (
                  <p className="missing">{section.hint}</p>
                )}
              </article>
            )
          })}
        </section>
      )}

      {tab === 'plan' && (
        <PlanTab
          detail={detail}
          generating={generating}
          canGenerate={canGenerate}
          onGenerate={() => void generate('plan')}
          onToggle={(task) => void toggle('tasks', task)}
        />
      )}

      {tab === 'prompts' && (
        <PromptsTab
          detail={detail}
          generating={generating}
          canGenerate={canGenerate}
          copied={copied}
          onCopy={(value, key) => void copy(value, key)}
          onGenerate={() => void generate('prompts')}
          onToggle={(prompt) => void toggle('prompts', prompt)}
        />
      )}

      {tab === 'agents' && (
        <AgentsTab
          detail={detail}
          copied={copied}
          onCopy={(value, key) => void copy(value, key)}
        />
      )}

      {tab === 'export' && (
        <ExportTab
          detail={detail}
          onCopy={(value) => void copy(value, 'export')}
          copied={copied === 'export'}
        />
      )}
    </>
  )
}

function PlanTab({
  detail,
  generating,
  canGenerate,
  onGenerate,
  onToggle,
}: {
  detail: ProjectDetail
  generating: GenerateTarget | null
  canGenerate: boolean
  onGenerate: () => void
  onToggle: (task: Task) => void
}) {
  const phases = useMemo(() => {
    const groups = new Map<string, Task[]>()
    for (const task of detail.tasks) {
      const list = groups.get(task.phase) ?? []
      list.push(task)
      groups.set(task.phase, list)
    }
    return [...groups.entries()]
  }, [detail.tasks])
  const done = detail.tasks.filter((task) => task.done).length
  const percent = detail.tasks.length
    ? Math.round((done / detail.tasks.length) * 100)
    : 0

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>The build plan</h2>
          <p>In order. Tick items as the agent lands them.</p>
        </div>
        <button
          className="primary"
          disabled={!canGenerate || Boolean(generating)}
          onClick={onGenerate}
        >
          {generating === 'plan'
            ? 'Planning…'
            : detail.tasks.length
              ? 'Rebuild the plan'
              : 'Generate the plan'}
        </button>
      </div>

      {!detail.tasks.length ? (
        <p className="empty">No plan yet. Generate one from the idea.</p>
      ) : (
        <>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="progress-label">
            {done} of {detail.tasks.length} done
          </p>
          {phases.map(([phase, tasks]) => (
            <div className="phase" key={phase}>
              <h3>{phase}</h3>
              <ul className="checklist">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => onToggle(task)}
                      />
                      <span className={task.done ? 'done' : undefined}>
                        {task.title}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  )
}

function PromptsTab({
  detail,
  generating,
  canGenerate,
  copied,
  onCopy,
  onGenerate,
  onToggle,
}: {
  detail: ProjectDetail
  generating: GenerateTarget | null
  canGenerate: boolean
  copied: string | null
  onCopy: (value: string, key: string) => void
  onGenerate: () => void
  onToggle: (prompt: Prompt) => void
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>The prompt pack</h2>
          <p>Paste these in order. Each one assumes the last is done.</p>
        </div>
        <button
          className="primary"
          disabled={!canGenerate || Boolean(generating)}
          onClick={onGenerate}
        >
          {generating === 'prompts'
            ? 'Writing…'
            : detail.prompts.length
              ? 'Rewrite the pack'
              : 'Generate the pack'}
        </button>
      </div>

      {!detail.prompts.length ? (
        <p className="empty">
          No prompts yet. Generate a pack of self-contained steps for your coding
          agent.
        </p>
      ) : (
        <ol className="prompt-list">
          {detail.prompts.map((prompt, index) => (
            <li
              key={prompt.id}
              className={prompt.done ? 'prompt done' : 'prompt'}
            >
              <header>
                <span className="prompt-index">{index + 1}</span>
                <h3>{prompt.title}</h3>
                <div className="prompt-actions">
                  <button
                    className="quiet small"
                    onClick={() => onCopy(prompt.body, prompt.id)}
                  >
                    {copied === prompt.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    className="quiet small"
                    onClick={() => onToggle(prompt)}
                  >
                    {prompt.done ? 'Undo' : 'Mark done'}
                  </button>
                </div>
              </header>
              <pre className="prompt-body">{prompt.body}</pre>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function AgentsTab({
  detail,
  copied,
  onCopy,
}: {
  detail: ProjectDetail
  copied: string | null
  onCopy: (value: string, key: string) => void
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Deploy to your agent</h2>
          <p>
            Each file carries the idea, the spec, the build order and the step
            prompts in the form that agent reads.
          </p>
        </div>
      </div>

      <div className="agent-grid">
        {AGENT_TARGETS.map((target) => {
          const content = renderAgentFile(detail, target.key)
          const key = `agent-${target.key}`
          const filename = target.path.split('/').pop() || target.path
          return (
            <article className="agent-card" key={target.key}>
              <h3>{target.label}</h3>
              <span className="agent-path">{target.path}</span>
              <p>{target.summary}</p>
              <div className="agent-actions">
                <button className="quiet small" onClick={() => onCopy(content, key)}>
                  {copied === key ? 'Copied' : 'Copy'}
                </button>
                <button
                  className="small"
                  onClick={() => downloadFile(content, filename, 'text/markdown')}
                >
                  Download
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <div className="hint-box">
        <strong>Installing one.</strong>
        <ul>
          <li>
            <code>AGENTS.md</code> and <code>CLAUDE.md</code> go at the repo root.
          </li>
          <li>
            Cursor: drop the file in <code>.cursor/rules/</code>; it applies on
            every request.
          </li>
          <li>
            Copilot: place it at <code>.github/copilot-instructions.md</code>.
          </li>
          <li>
            Single build prompt: paste into a fresh chat when the repo is still
            empty.
          </li>
        </ul>
      </div>
    </section>
  )
}

function ExportTab({
  detail,
  onCopy,
  copied,
}: {
  detail: ProjectDetail
  onCopy: (value: string) => void
  copied: boolean
}) {
  const [markdown, setMarkdown] = useState('')
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${detail.id}/export`)
      if (!response.ok) throw new Error()
      setMarkdown(await response.text())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [detail.id])

  useEffect(() => {
    void load()
  }, [load])

  const slug =
    detail.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'project'

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Take it with you</h2>
          <p>The whole kit as one Markdown file, or as JSON.</p>
        </div>
        <div className="panel-actions">
          <button className="quiet small" onClick={() => void load()}>
            Refresh
          </button>
          <button
            className="quiet small"
            disabled={!markdown}
            onClick={() => onCopy(markdown)}
          >
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
          <button
            className="primary"
            disabled={!markdown}
            onClick={() =>
              downloadFile(markdown, `${slug}-kit.md`, 'text/markdown')
            }
          >
            Download .md
          </button>
          <button
            className="quiet small"
            onClick={() =>
              downloadFile(
                JSON.stringify(detail, null, 2),
                `${slug}-kit.json`,
                'application/json',
              )
            }
          >
            Download .json
          </button>
        </div>
      </div>
      {failed ? (
        <p className="error">Could not build the export. Try Refresh.</p>
      ) : (
        <pre className="export-preview">{markdown || 'Building the export…'}</pre>
      )}
    </section>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
