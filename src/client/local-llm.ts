import type { Chat, ChatMessage } from '../shared/kit'

/**
 * Everything here runs in the browser, because only the browser can reach a
 * server on the user's own machine — a deployed Worker cannot open
 * http://localhost. That is also why detection works on Windows: the browser
 * probing these ports is the one running on that Windows machine.
 */

export type LocalServer = {
  id: string
  label: string
  baseUrl: string
  models: string[]
  manual?: boolean
}

export type LocalEngine = {
  kind: 'local'
  baseUrl: string
  label: string
  model: string
}
export type Engine = { kind: 'cloud' } | LocalEngine

type Provider = { id: string; label: string; port: number }

const PROVIDERS: Provider[] = [
  { id: 'ollama', label: 'Ollama', port: 11434 },
  { id: 'lmstudio', label: 'LM Studio', port: 1234 },
  { id: 'llamacpp', label: 'llama.cpp', port: 8080 },
  { id: 'vllm', label: 'vLLM / LocalAI', port: 8000 },
  { id: 'jan', label: 'Jan', port: 1337 },
  { id: 'gpt4all', label: 'GPT4All', port: 4891 },
  { id: 'textgen', label: 'text-generation-webui', port: 5000 },
  { id: 'koboldcpp', label: 'KoboldCpp', port: 5001 },
]

/** On Windows `localhost` can resolve to ::1 where nothing listens. */
const HOSTS = ['127.0.0.1', 'localhost']
const PROBE_TIMEOUT = 1600

async function getJson(url: string, timeout = PROBE_TIMEOUT): Promise<unknown | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return null
    return (await response.json()) as unknown
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const idOf = (row: unknown): string => {
  if (!row || typeof row !== 'object') return ''
  const record = row as Record<string, unknown>
  for (const key of ['id', 'name', 'model']) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function modelsFrom(body: unknown): string[] | null {
  if (!body || typeof body !== 'object') return null
  const record = body as Record<string, unknown>
  for (const key of ['data', 'models']) {
    const list = record[key]
    if (Array.isArray(list)) return list.map(idOf).filter((id) => id.length > 0)
  }
  return null
}

/** Null means nothing answered; an array means the server is there. */
async function readModels(baseUrl: string): Promise<string[] | null> {
  const openai = modelsFrom(await getJson(`${baseUrl}/v1/models`))
  if (openai) return openai
  // Older Ollama builds only expose the native tag list.
  const tags = modelsFrom(await getJson(`${baseUrl}/api/tags`))
  if (tags) return tags
  return null
}

export async function detectLocalServers(): Promise<LocalServer[]> {
  const found = await Promise.all(
    PROVIDERS.map(async (provider) => {
      for (const host of HOSTS) {
        const baseUrl = `http://${host}:${provider.port}`
        const models = await readModels(baseUrl)
        if (models)
          return {
            id: `${provider.id}:${host}`,
            label: provider.label,
            baseUrl,
            models,
          } satisfies LocalServer
      }
      return null
    }),
  )
  return found.filter((server): server is LocalServer => server !== null)
}

export function normaliseBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '')
  if (!trimmed)
    throw new Error('Enter a server address, for example 127.0.0.1:11434.')
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    throw new Error('That does not look like a server address.')
  }
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/$/, '')}`
}

export async function probeServer(input: string): Promise<LocalServer> {
  const baseUrl = normaliseBaseUrl(input)
  const models = await readModels(baseUrl)
  if (!models)
    throw new Error(
      `Nothing answered at ${baseUrl}. Check the port is right and the server is running.`,
    )
  const host = new URL(baseUrl).host
  return { id: `manual:${baseUrl}`, label: host, baseUrl, models, manual: true }
}

type Target = { baseUrl: string; label: string }

export async function chatWithServer(
  server: Target,
  model: string,
  messages: ChatMessage[],
  timeoutMs = 300_000,
): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response: Response
  try {
    response = await fetch(`${server.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false }),
      signal: controller.signal,
    })
  } catch {
    throw new Error(
      controller.signal.aborted
        ? `${server.label} did not answer in time. Small models on CPU can be slow — try a smaller one, or fewer loops.`
        : `Could not reach ${server.label} at ${server.baseUrl}. Is it still running, and does it allow this page's origin (CORS)?`,
    )
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok)
    throw new Error(
      `${server.label} returned ${response.status}. Check the model is loaded.`,
    )

  const payload = (await response.json().catch(() => null)) as {
    choices?: { message?: { content?: unknown } }[]
  } | null
  const content = payload?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim())
    throw new Error(`${server.label} returned an empty reply. Try a different model.`)
  return content.trim()
}

/** The strata loop drives this like it drives the cloud transport. */
export function localChat(engine: LocalEngine): Chat {
  return (messages) =>
    chatWithServer(
      { baseUrl: engine.baseUrl, label: engine.label },
      engine.model,
      messages,
    )
}
