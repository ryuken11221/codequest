import type { Chat, ChatMessage } from '../shared/kit'

const ENDPOINT = 'https://freebuff.com/api/v1/paid/chat/completions'
const TIMEOUT_MS = 120_000

/** Only models the project has verified against the Freebuff catalog. */
export const AI_MODELS = ['deepseek-v4.1-flash', 'qwen3.8-max', 'gpt-6-luna'] as const
export const DEFAULT_MODEL: string = AI_MODELS[0]
export const DAILY_LIMIT = 25

export const isAiModel = (value: unknown): value is string =>
  typeof value === 'string' && (AI_MODELS as readonly string[]).includes(value)

export class AiError extends Error {}

/**
 * One model call against the Freebuff API. The strata loop lives in
 * `src/shared/strata.ts` and only needs this function, so the cloud and a local
 * runtime run exactly the same pipeline.
 */
export function createChat(apiKey: string, model: string): Chat {
  return async (messages: ChatMessage[]) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    let response: Response
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          response_format: { type: 'json_object' },
        }),
        signal: controller.signal,
      })
    } catch {
      throw new AiError(
        controller.signal.aborted
          ? 'The AI request timed out. Try again.'
          : 'Could not reach the AI service. Try again.',
      )
    } finally {
      clearTimeout(timer)
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403)
        throw new AiError(
          'The AI key was refused. Check that OPENAI_API_KEY is set correctly (Sites → Secrets when published, .env locally).',
        )
      if (response.status === 429)
        throw new AiError(
          'The AI service is rate limiting requests. Try again shortly.',
        )
      throw new AiError(`The AI service returned ${response.status}. Try again.`)
    }

    const payload = (await response.json().catch(() => null)) as {
      choices?: { message?: { content?: unknown } }[]
    } | null
    const content = payload?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim())
      throw new AiError('The AI service returned an empty reply. Try again.')
    return content.trim()
  }
}
