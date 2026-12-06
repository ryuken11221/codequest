import {
  SYSTEM_PROMPT,
  ideaBrief,
  isEmptyKit,
  kitMessages,
  normaliseKit,
  normalisePlan,
  normalisePrompts,
  planMessages,
  promptsMessages,
  sectionMessages,
  text,
  tryParseJson,
  type Chat,
  type ChatMessage,
  type KitDraft,
  type PlanItem,
  type PromptDraft,
} from './kit'
import type { GenerateTarget, Project, SpecSection } from './types'

/**
 * Strata: generation as layers rather than one shot.
 *
 *   draft  →  critique  →  revise  →  critique  →  revise  …
 *
 * Every extra pass costs model calls, so the loop is bounded and stops early
 * when the critique comes back empty. The same code runs against the cloud
 * Worker and against a local runtime; only the `Chat` function differs.
 *
 * Small local models ignore "reply with JSON" more often than not, so a
 * critique that arrives as prose is still read, and a revision that cannot be
 * parsed keeps the previous draft instead of throwing the run away.
 */

export const MAX_LOOPS = 3

export type StrataLayer = 'draft' | 'critique' | 'revise'

export type StrataStage = {
  layer: StrataLayer
  loop: number
  label: string
  /** How many problems the critique raised, when this stage is a critique. */
  issues?: number
  note?: string
}

type Base = { stages: StrataStage[]; calls: number }

export type StrataOutcome =
  | ({ target: 'all'; kit: KitDraft } & Base)
  | ({ target: 'plan'; plan: PlanItem[] } & Base)
  | ({ target: 'prompts'; prompts: PromptDraft[] } & Base)
  | ({ target: SpecSection; content: string } & Base)

export const clampLoops = (value: unknown): number => {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.max(0, Math.min(MAX_LOOPS, Math.floor(number)))
}

const CRITIC_SYSTEM = [
  'You are a demanding but fair reviewer of product specs and build plans.',
  'You report only problems that would make the build worse if they shipped.',
  'You reply with a single JSON object and nothing else.',
].join(' ')

const stripFence = (value: string) =>
  value
    .replace(/^\s*```[a-z]*\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()

function critiqueMessages(
  project: Project,
  draft: string,
  what: string,
): ChatMessage[] {
  return [
    { role: 'system', content: CRITIC_SYSTEM },
    {
      role: 'user',
      content: [
        'Here is the product idea.',
        '',
        ideaBrief(project),
        '',
        `Here is the current ${what}, as JSON:`,
        '',
        draft,
        '',
        'Critique it against this rubric:',
        '- Every screen and flow is specific to this product, not generic.',
        '- The data model names things the way the screens name them.',
        '- The plan items are in a buildable order and each is small enough to verify.',
        '- Each prompt names concrete files and a way to check the step.',
        '- Nothing is invented that the idea does not support, and the non-goals are honest.',
        '',
        'Reply with JSON only: { "issues": ["..."] }. At most 6 issues. Each issue names the part and the concrete fix.',
        'Begin your reply with { and end it with }. Reply { "issues": [] } only if it is genuinely ready to build.',
      ].join('\n'),
    },
  ]
}

function reviseMessages(
  project: Project,
  what: string,
  shape: string,
  draft: string,
  issues: string[],
  json = true,
): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        'Here is the product idea.',
        '',
        ideaBrief(project),
        '',
        `Here is the current ${what}, as JSON:`,
        '',
        draft,
        '',
        'Fix exactly these issues, and keep everything that is already good:',
        '',
        ...issues.map((issue, index) => `${index + 1}. ${issue}`),
        '',
        json
          ? `Reply with the complete corrected ${what} as the same JSON shape (${shape}). No commentary.`
          : `Reply with the corrected ${what} as Markdown only. No JSON, no code fence, no commentary.`,
      ].join('\n'),
    },
  ]
}

type Critique = { issues: string[]; prose: boolean }

const listLines = (raw: string): string[] =>
  raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^([-*•]|\d+[.)])\s+\S/.test(line))
    .map((line) => line.replace(/^([-*•]|\d+[.)])\s+/, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, 6)

function readIssues(raw: string): Critique {
  const parsed = tryParseJson(raw)
  if (parsed && typeof parsed === 'object') {
    const value = (parsed as Record<string, unknown>).issues
    if (Array.isArray(value))
      return {
        issues: value
          .map((issue) => text(issue, 300))
          .filter((issue) => issue.length > 0)
          .slice(0, 6),
        prose: false,
      }
    if (typeof value === 'string' && value.trim())
      return { issues: [text(value, 300)], prose: false }
    return { issues: [], prose: false }
  }
  // A prose critique still carries the findings; keep the loop alive.
  return { issues: listLines(raw), prose: true }
}

export async function runStrata(
  project: Project,
  target: GenerateTarget,
  loops: number,
  chat: Chat,
): Promise<StrataOutcome> {
  const passes = clampLoops(loops)
  const stages: StrataStage[] = []
  let calls = 0

  const ask = async (messages: ChatMessage[]) => {
    calls += 1
    return chat(messages)
  }

  const recordCritique = (pass: number, critique: Critique) => {
    stages.push({
      layer: 'critique',
      loop: pass,
      label: `Critique ${pass}`,
      issues: critique.issues.length,
      ...(critique.prose ? { note: 'Read a prose reply' } : {}),
    })
  }

  const stop = (prose: boolean) => {
    stages[stages.length - 1]!.note = prose
      ? 'Prose reply with no points — treated as clean'
      : 'Nothing worth changing'
  }

  if (target === 'all') {
    const draft = tryParseJson(await ask(kitMessages(project)))
    if (!draft) throw new Error('The model did not return a kit. Try again, or set loops to 0.')
    let kit = normaliseKit(draft)
    if (isEmptyKit(kit))
      throw new Error('The model replied with nothing usable. Try again.')
    stages.push({ layer: 'draft', loop: 0, label: 'Drafted the kit' })

    for (let pass = 1; pass <= passes; pass += 1) {
      const critique = readIssues(
        await ask(critiqueMessages(project, JSON.stringify(kit), 'kit')),
      )
      recordCritique(pass, critique)
      if (!critique.issues.length) {
        stop(critique.prose)
        break
      }
      const revised = normaliseKit(
        tryParseJson(
          await ask(
            reviseMessages(
              project,
              'kit',
              'spec, plan, prompts',
              JSON.stringify(kit),
              critique.issues,
            ),
          ),
        ) ?? {},
      )
      if (isEmptyKit(revised)) {
        stages.push({
          layer: 'revise',
          loop: pass,
          label: `Revision ${pass}`,
          issues: critique.issues.length,
          note: 'Unusable reply — kept the previous draft',
        })
        break
      }
      kit = revised
      stages.push({
        layer: 'revise',
        loop: pass,
        label: `Revision ${pass}`,
        issues: critique.issues.length,
      })
    }
    return { target: 'all', kit, stages, calls }
  }

  if (target === 'plan') {
    let plan = normalisePlan(
      (tryParseJson(await ask(planMessages(project))) as Record<
        string,
        unknown
      > | null)?.plan,
    )
    if (!plan.length) throw new Error('The model returned no plan. Try again.')
    stages.push({ layer: 'draft', loop: 0, label: 'Drafted the plan' })

    for (let pass = 1; pass <= passes; pass += 1) {
      const critique = readIssues(
        await ask(
          critiqueMessages(project, JSON.stringify({ plan }), 'build plan'),
        ),
      )
      recordCritique(pass, critique)
      if (!critique.issues.length) {
        stop(critique.prose)
        break
      }
      const revised = normalisePlan(
        (tryParseJson(
          await ask(
            reviseMessages(
              project,
              'build plan',
              'plan',
              JSON.stringify({ plan }),
              critique.issues,
            ),
          ),
        ) as Record<string, unknown> | null)?.plan,
      )
      if (!revised.length) {
        stages.push({
          layer: 'revise',
          loop: pass,
          label: `Revision ${pass}`,
          issues: critique.issues.length,
          note: 'Unusable reply — kept the previous plan',
        })
        break
      }
      plan = revised
      stages.push({
        layer: 'revise',
        loop: pass,
        label: `Revision ${pass}`,
        issues: critique.issues.length,
      })
    }
    return { target: 'plan', plan, stages, calls }
  }

  if (target === 'prompts') {
    let prompts = normalisePrompts(
      (tryParseJson(await ask(promptsMessages(project))) as Record<
        string,
        unknown
      > | null)?.prompts,
    )
    if (!prompts.length)
      throw new Error('The model returned no prompts. Try again.')
    stages.push({ layer: 'draft', loop: 0, label: 'Drafted the prompt pack' })

    for (let pass = 1; pass <= passes; pass += 1) {
      const critique = readIssues(
        await ask(
          critiqueMessages(project, JSON.stringify({ prompts }), 'prompt pack'),
        ),
      )
      recordCritique(pass, critique)
      if (!critique.issues.length) {
        stop(critique.prose)
        break
      }
      const revised = normalisePrompts(
        (tryParseJson(
          await ask(
            reviseMessages(
              project,
              'prompt pack',
              'prompts',
              JSON.stringify({ prompts }),
              critique.issues,
            ),
          ),
        ) as Record<string, unknown> | null)?.prompts,
      )
      if (!revised.length) {
        stages.push({
          layer: 'revise',
          loop: pass,
          label: `Revision ${pass}`,
          issues: critique.issues.length,
          note: 'Unusable reply — kept the previous pack',
        })
        break
      }
      prompts = revised
      stages.push({
        layer: 'revise',
        loop: pass,
        label: `Revision ${pass}`,
        issues: critique.issues.length,
      })
    }
    return { target: 'prompts', prompts, stages, calls }
  }

  const section = target as SpecSection
  let content = stripFence(await ask(sectionMessages(project, section)))
  if (!content) throw new Error('The model returned an empty section.')
  stages.push({ layer: 'draft', loop: 0, label: `Drafted ${section}` })

  for (let pass = 1; pass <= passes; pass += 1) {
    const critique = readIssues(
      await ask(
        critiqueMessages(
          project,
          JSON.stringify({ [section]: content }),
          `"${section}" section`,
        ),
      ),
    )
    recordCritique(pass, critique)
    if (!critique.issues.length) {
      stop(critique.prose)
      break
    }
    const revised = stripFence(
      await ask(
        reviseMessages(
          project,
          `"${section}" section`,
          '',
          JSON.stringify({ [section]: content }),
          critique.issues,
          false,
        ),
      ),
    )
    if (!revised) {
      stages.push({
        layer: 'revise',
        loop: pass,
        label: `Revision ${pass}`,
        issues: critique.issues.length,
        note: 'Empty reply — kept the previous draft',
      })
      break
    }
    // A revision that wraps the Markdown in JSON is still usable.
    const wrapped = revised.startsWith('{') ? tryParseJson(revised) : null
    content =
      wrapped && typeof wrapped === 'object'
        ? text((wrapped as Record<string, unknown>)[section], 8000) || revised
        : revised
    stages.push({
      layer: 'revise',
      loop: pass,
      label: `Revision ${pass}`,
      issues: critique.issues.length,
    })
  }
  return { target: section, content: content.slice(0, 8000), stages, calls }
}

/** The payload POST /api/projects/:id/kit accepts, for browser-side runs. */
export function kitPayloadFrom(
  outcome: StrataOutcome,
  model: string,
): Record<string, unknown> {
  if (outcome.target === 'all')
    return {
      target: 'all',
      model,
      spec: outcome.kit.spec,
      plan: outcome.kit.plan,
      prompts: outcome.kit.prompts,
    }
  if (outcome.target === 'plan')
    return { target: 'plan', model, plan: outcome.plan }
  if (outcome.target === 'prompts')
    return { target: 'prompts', model, prompts: outcome.prompts }
  return { target: outcome.target, model, content: outcome.content }
}
