import { SPEC_SECTIONS, type ProjectDetail } from './types'

export type AgentTarget = 'agents' | 'claude' | 'cursor' | 'copilot' | 'prompt'

export const AGENT_TARGETS: {
  key: AgentTarget
  label: string
  path: string
  summary: string
}[] = [
  {
    key: 'agents',
    label: 'AGENTS.md',
    path: 'AGENTS.md',
    summary: 'Codebuff, Codex and other agents that read AGENTS.md',
  },
  {
    key: 'claude',
    label: 'CLAUDE.md',
    path: 'CLAUDE.md',
    summary: 'Claude Code project memory',
  },
  {
    key: 'cursor',
    label: 'Cursor rule',
    path: '.cursor/rules/vibe-studio.mdc',
    summary: 'Cursor project rule, always applied',
  },
  {
    key: 'copilot',
    label: 'Copilot instructions',
    path: '.github/copilot-instructions.md',
    summary: 'GitHub Copilot workspace instructions',
  },
  {
    key: 'prompt',
    label: 'Single build prompt',
    path: 'BUILD-PROMPT.md',
    summary: 'One self-contained brief for any chat window',
  },
]

const label = (section: string) =>
  SPEC_SECTIONS.find((entry) => entry.key === section)?.label ?? section

function context(detail: ProjectDetail): string[] {
  const lines = [`# ${detail.name}`, '']
  if (detail.pitch) lines.push(`> ${detail.pitch}`, '')
  lines.push(
    '## What we are building',
    '',
    `- **What it does.** ${detail.what || 'Not filled in.'}`,
    `- **Who it is for.** ${detail.audience || 'Not filled in.'}`,
    `- **Stack.** ${detail.stack || 'Not decided — choose one and stay on it.'}`,
    `- **Constraints.** ${detail.constraints || 'None recorded.'}`,
    `- **Must-haves.** ${detail.mustHaves || 'None recorded.'}`,
    '',
  )
  return lines
}

function specBody(detail: ProjectDetail): string[] {
  const lines = ['## Spec', '']
  if (!detail.spec.length) return [...lines, '_No spec generated yet._', '']
  for (const entry of detail.spec)
    lines.push(`### ${label(entry.section)}`, '', entry.content, '')
  return lines
}

function planBody(detail: ProjectDetail): string[] {
  const lines = ['## Build order', '']
  if (!detail.tasks.length) return [...lines, '_No plan generated yet._', '']
  let phase = ''
  for (const task of detail.tasks) {
    if (task.phase !== phase) {
      phase = task.phase
      lines.push('', `### ${phase}`, '')
    }
    lines.push(`- [${task.done ? 'x' : ' '}] ${task.title}`)
  }
  return [...lines, '']
}

function promptsBody(detail: ProjectDetail, heading: string): string[] {
  const lines = [`## ${heading}`, '']
  if (!detail.prompts.length)
    return [...lines, '_No prompts generated yet._', '']
  detail.prompts.forEach((prompt, index) => {
    const fence = prompt.body.includes('```') ? '````' : '```'
    lines.push(
      `### Step ${index + 1}: ${prompt.title}${prompt.done ? ' (done)' : ''}`,
      '',
      fence,
      prompt.body,
      fence,
      '',
    )
  })
  return lines
}

const WORKING_RULES = [
  '## How to work in this repo',
  '',
  '1. Work through the build order top to bottom. Do not start a later item before the current one runs.',
  '2. The steps below are written as prompts. Treat each as the request for that item, in order.',
  '3. Stay inside the spec. If something is not in the spec and not in the non-goals, ask before adding it.',
  '4. After each item, verify it the way the step says. A build that compiles is not a feature that works.',
  '5. Never invent a stack, a dependency or an auth provider that the spec does not name.',
  '6. Keep the commit for one item limited to that item.',
  '',
]

export function renderAgentFile(
  detail: ProjectDetail,
  target: AgentTarget,
): string {
  if (target === 'prompt') {
    const lines = [
      `# Build brief: ${detail.name}`,
      '',
      `Build the app described below. ${detail.pitch ? `${detail.pitch}.` : ''}`,
      '',
      `**What it does.** ${detail.what || 'Not described.'}`,
      '',
      `**Who it is for.** ${detail.audience || 'Not specified.'}`,
      '',
      `**Stack.** ${detail.stack || 'Your choice — state it before you start.'}`,
      '',
      `**Constraints.** ${detail.constraints || 'None.'}`,
      '',
      `**Must-haves.** ${detail.mustHaves || 'None recorded.'}`,
      '',
      '## Spec',
      '',
      ...(detail.spec.length
        ? detail.spec.flatMap((entry) => [
            `### ${label(entry.section)}`,
            '',
            entry.content,
            '',
          ])
        : ['_No spec written yet._', '']),
      '## Build order',
      '',
      ...(detail.tasks.length
        ? detail.tasks.map((task, index) => `${index + 1}. ${task.title}`)
        : ['_No plan yet._']),
      '',
      'Work in that order, verifying each step before moving on. Do not add features that are not listed.',
    ]
    return lines.join('\n')
  }

  const body = [
    ...context(detail),
    ...WORKING_RULES,
    ...specBody(detail),
    ...planBody(detail),
    ...promptsBody(detail, 'Steps'),
  ]

  if (target === 'cursor') {
    return [
      '---',
      `description: Build ${detail.name} from its Vibe Studio kit`,
      'globs:',
      'alwaysApply: true',
      '---',
      '',
      ...body,
    ].join('\n')
  }

  if (target === 'copilot')
    return [
      `# Instructions for ${detail.name}`,
      '',
      'These instructions come from a Vibe Studio kit. Follow the spec and the build order.',
      '',
      ...body,
    ].join('\n')

  if (target === 'claude')
    return [
      ...body,
      '',
      '## Notes for this session',
      '',
      '- Read this file before the first change and re-read it after a context reset.',
      '- Prefer small, verified steps over one large rewrite.',
    ].join('\n')

  return body.join('\n')
}
