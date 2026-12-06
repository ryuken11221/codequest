import { SPEC_KEYS, SPEC_SECTIONS, type Project, type SpecSection } from './types'

/**
 * Shared by the Worker (cloud generation) and the browser (local runtimes),
 * so a kit written by a local model is shaped exactly like a cloud one.
 */

export const SYSTEM_PROMPT = [
  'You are a senior product engineer who turns rough app ideas into build-ready kits for AI coding agents.',
  'You always reply with the exact format asked for and nothing else.',
  'Write concrete, specific content for THIS product. Never use placeholder text such as "TODO", "..." or "feature 1".',
].join(' ')

export const SECTION_BRIEF: Record<SpecSection, string> = {
  overview:
    'what the product is, the problem it solves, and the shape of the solution',
  audience:
    'who uses it, their context, and what they expect to already be true when they arrive',
  flows: 'the three to five journeys that must feel right, as an ordered list',
  screens:
    'every screen or view, as a bullet list with one line on what lives on each',
  dataModel:
    'the tables or collections and their fields, as a bullet list, named the way the code should name them',
  nonGoals:
    'what this version deliberately will not do, and why that keeps the build small',
  risks: 'what is likely to break, mislead, or be underestimated',
}

export type ChatMessage = { role: 'system' | 'user'; content: string }

/** One model call. Cloud and local runtimes differ only in this function. */
export type Chat = (messages: ChatMessage[]) => Promise<string>
export type PlanItem = { phase: string; title: string }
export type PromptDraft = { title: string; body: string }
export type KitDraft = {
  spec: Partial<Record<SpecSection, string>>
  plan: PlanItem[]
  prompts: PromptDraft[]
}

export function ideaBrief(project: Project): string {
  const lines = [`Name: ${project.name}`]
  if (project.pitch) lines.push(`One-line pitch: ${project.pitch}`)
  lines.push(
    `What it does: ${project.what || '(not described yet — infer it from the name and pitch)'}`,
  )
  lines.push(
    `Who it is for: ${project.audience || '(not specified — choose a plausible audience and say so)'}`,
  )
  if (project.stack) lines.push(`Preferred stack: ${project.stack}`)
  if (project.constraints) lines.push(`Constraints: ${project.constraints}`)
  if (project.mustHaves)
    lines.push(`Must-have features: ${project.mustHaves}`)
  return lines.join('\n')
}

const ask = (user: string): ChatMessage[] => [
  { role: 'system', content: SYSTEM_PROMPT },
  { role: 'user', content: user },
]

export function kitMessages(project: Project): ChatMessage[] {
  return ask(
    [
      'Here is the idea.',
      '',
      ideaBrief(project),
      '',
      'Produce a build kit as exactly this JSON object:',
      '{',
      `  "spec": { ${SPEC_KEYS.map((key) => `"${key}": "..."`).join(', ')} },`,
      '  "plan": [ { "phase": "...", "title": "..." } ],',
      '  "prompts": [ { "title": "...", "body": "..." } ]',
      '}',
      '',
      'Rules:',
      `- Each spec value is Markdown of 60-140 words: short paragraphs or "- " bullets. Sections mean: ${SPEC_SECTIONS.map((section) => `${section.key} = ${SECTION_BRIEF[section.key]}`).join('; ')}.`,
      '- plan: 10-16 items in 3-5 phases, in build order. Each title is one concrete task starting with a verb.',
      '- prompts: 6-8 sequential prompts. Each is a complete message the user can paste into a coding agent. Name the concrete files, routes or components to create, state the constraint it must respect, and end with how to verify the step. Do not number the titles.',
    ].join('\n'),
  )
}

export function sectionMessages(
  project: Project,
  section: SpecSection,
): ChatMessage[] {
  const label =
    SPEC_SECTIONS.find((entry) => entry.key === section)?.label ?? section
  return ask(
    [
      'Here is the idea.',
      '',
      ideaBrief(project),
      '',
      `Write the "${label}" section of its product spec: ${SECTION_BRIEF[section]}.`,
      'Reply with Markdown only. No JSON, no code fence, no heading for the section itself.',
      '60-160 words. Be specific to this product.',
    ].join('\n'),
  )
}

export function planMessages(project: Project): ChatMessage[] {
  return ask(
    [
      'Here is the idea.',
      '',
      ideaBrief(project),
      '',
      'Produce the build order for this product as JSON: { "plan": [ { "phase": "...", "title": "..." } ] }',
      'Use 3-5 phases and 10-16 items, in build order. Each title is one concrete task starting with a verb. No other keys.',
    ].join('\n'),
  )
}

export function promptsMessages(project: Project): ChatMessage[] {
  return ask(
    [
      'Here is the idea.',
      '',
      ideaBrief(project),
      '',
      'Produce the prompt pack as JSON: { "prompts": [ { "title": "...", "body": "..." } ] }',
      '6-8 sequential prompts. Each is a complete message the user can paste into a coding agent, in build order. Name the concrete files, routes or components to create, state the constraint it must respect, and end with how to verify the step. Do not number the titles. No other keys.',
    ].join('\n'),
  )
}

/* ---------------------------- normalisation ---------------------------- */

/** Models sometimes wrap JSON in a fence or add a sentence around it. */
export function parseJson(raw: string): unknown {
  const text = raw
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/, '')
    .trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  const slice = start >= 0 && end > start ? text.slice(start, end + 1) : text
  try {
    return JSON.parse(slice)
  } catch {
    throw new Error('The reply was not valid JSON. Try again.')
  }
}

/** Small models often answer in prose, so callers can probe without throwing. */
export function tryParseJson(raw: string): unknown | null {
  try {
    return parseJson(raw)
  } catch {
    return null
  }
}

export const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export function normaliseSpec(
  value: unknown,
): Partial<Record<SpecSection, string>> {
  const source = (value ?? {}) as Record<string, unknown>
  const spec: Partial<Record<SpecSection, string>> = {}
  for (const section of SPEC_KEYS) {
    const content = text(source[section], 8000)
    if (content) spec[section] = content
  }
  return spec
}

export function normalisePlan(value: unknown): PlanItem[] {
  if (!Array.isArray(value)) return []
  const items: PlanItem[] = []
  for (const entry of value.slice(0, 40)) {
    const row = (entry ?? {}) as Record<string, unknown>
    const title = text(row.title, 160)
    if (!title) continue
    items.push({ phase: text(row.phase, 60) || 'Build', title })
  }
  return items
}

export function normalisePrompts(value: unknown): PromptDraft[] {
  if (!Array.isArray(value)) return []
  const items: PromptDraft[] = []
  for (const entry of value.slice(0, 12)) {
    const row = (entry ?? {}) as Record<string, unknown>
    const body = text(row.body, 6000)
    if (!body) continue
    items.push({
      title: text(row.title, 80) || `Prompt ${items.length + 1}`,
      body,
    })
  }
  return items
}

export function normaliseKit(value: unknown): KitDraft {
  const root = (value ?? {}) as Record<string, unknown>
  return {
    spec: normaliseSpec(root.spec),
    plan: normalisePlan(root.plan),
    prompts: normalisePrompts(root.prompts),
  }
}

export const isEmptyKit = (kit: KitDraft): boolean =>
  !Object.keys(kit.spec).length && !kit.plan.length && !kit.prompts.length
