export const SPEC_SECTIONS = [
  {
    key: 'overview',
    label: 'Overview',
    hint: 'What it is and the problem it solves',
  },
  {
    key: 'audience',
    label: 'Audience',
    hint: 'Who it is for and what they expect',
  },
  {
    key: 'flows',
    label: 'Core flows',
    hint: 'The few journeys that must feel right',
  },
  { key: 'screens', label: 'Screens', hint: 'Every screen and what lives on it' },
  {
    key: 'dataModel',
    label: 'Data model',
    hint: 'Tables, fields and relationships',
  },
  {
    key: 'nonGoals',
    label: 'Non-goals',
    hint: 'What this version will not do',
  },
  { key: 'risks', label: 'Risks', hint: 'What could break or mislead' },
] as const

export type SpecSection = (typeof SPEC_SECTIONS)[number]['key']

export const SPEC_KEYS: SpecSection[] = SPEC_SECTIONS.map((section) => section.key)

export const PROJECT_STATUSES = [
  { key: 'idea', label: 'Idea' },
  { key: 'specced', label: 'Specced' },
  { key: 'building', label: 'Building' },
  { key: 'shipped', label: 'Shipped' },
] as const

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]['key']

export type GenerateTarget = SpecSection | 'all' | 'plan' | 'prompts'

export type ProjectIdea = {
  name: string
  pitch: string
  what: string
  audience: string
  stack: string
  constraints: string
  mustHaves: string
}

export type Project = ProjectIdea & {
  id: string
  status: ProjectStatus
  createdAt: number
  updatedAt: number
}

export type ProjectSummary = {
  id: string
  name: string
  pitch: string
  status: ProjectStatus
  updatedAt: number
  specCount: number
  taskDone: number
  taskTotal: number
  promptDone: number
  promptTotal: number
}

export type SpecEntry = {
  section: SpecSection
  content: string
  model: string | null
  updatedAt: number
}

export type Task = {
  id: string
  phase: string
  title: string
  done: boolean
  ord: number
}

export type Prompt = {
  id: string
  title: string
  body: string
  done: boolean
  ord: number
}

export type ProjectDetail = Project & {
  spec: SpecEntry[]
  tasks: Task[]
  prompts: Prompt[]
}

export type Session = {
  user: { sub: string; name?: string; email?: string } | null
  mode: 'local' | 'freebuff' | 'setup'
  database: boolean
  ai: boolean
}
