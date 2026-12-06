/* Course data validator — run it with: bun content/validate.ts
 *
 * Zero dependencies: Bun's own runtime plus node's built-in fs. It loads the
 * same classic scripts the browser loads, then checks that every day is
 * complete enough to teach from and that every quest has a usable answer key.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

type Quest = {
  id: string
  type: string
  prompt: string
  why?: string
  options?: string[]
  answer?: number
  code?: string
  slots?: string[][]
  accept?: string[]
  lines?: string[]
  checklist?: string[]
}

type TeachCard = { h: string; p?: string; code?: string; caption?: string }

type Day = {
  day: number
  week: number
  chapter: string
  title: string
  objective: string
  minutes: number
  boss?: boolean
  hint?: string
  extra?: string
  teach: TeachCard[]
  quests: Quest[]
}

const here = import.meta.dir
const files = readdirSync(here)
  .filter((name) => /^week\d\.js$/.test(name))
  .sort()

if (files.length !== 4) {
  fail(`expected 4 week files, found ${files.length}: ${files.join(', ')}`)
}

for (const file of files) {
  await import(join(here, file))
}

const course: Day[] = Array.isArray((globalThis as { COURSE?: Day[] }).COURSE)
  ? [...((globalThis as { COURSE: Day[] }).COURSE)]
  : []

const problems: string[] = []

function fail(message: string) {
  console.error(`validate: ${message}`)
  process.exit(1)
}

function check(condition: boolean, message: string) {
  if (!condition) problems.push(message)
}

const TYPES = new Set(['choice', 'blanks', 'type', 'order', 'predict', 'debug', 'project'])
const seenDays = new Set<number>()
const seenQuests = new Set<string>()

check(course.length === 30, `expected 30 days, found ${course.length}`)

for (const day of course) {
  const where = `day ${day.day}`
  check(Number.isInteger(day.day) && day.day >= 1 && day.day <= 30, `${where}: bad day number`)
  check(!seenDays.has(day.day), `${where}: duplicate day`)
  seenDays.add(day.day)

  check(day.week >= 1 && day.week <= 4, `${where}: week must be 1-4`)
  check(typeof day.chapter === 'string' && day.chapter.length > 0, `${where}: missing chapter`)
  check(typeof day.title === 'string' && day.title.length > 2, `${where}: missing title`)
  check(typeof day.objective === 'string' && day.objective.length > 20, `${where}: objective too short`)
  check(Number.isFinite(day.minutes) && day.minutes > 0, `${where}: minutes must be a positive number`)
  check(typeof day.hint === 'string' && day.hint.length > 0, `${where}: missing hint`)
  check(typeof day.extra === 'string' && day.extra.length > 0, `${where}: missing extra reps note`)

  check(day.teach.length >= 3 && day.teach.length <= 5, `${where}: needs 3-5 teach cards, has ${day.teach.length}`)
  for (const [index, card] of day.teach.entries()) {
    check(typeof card.h === 'string' && card.h.length > 0, `${where}: teach ${index + 1} has no heading`)
    check(
      Boolean(card.p || card.code || card.caption),
      `${where}: teach ${index + 1} has no body, code or caption`,
    )
  }

  const questCount = day.quests.length
  if (day.boss) {
    check(questCount >= 3 && questCount <= 5, `${where}: boss day needs 3-5 quests, has ${questCount}`)
  } else {
    check(questCount >= 2 && questCount <= 3, `${where}: needs 2-3 quests, has ${questCount}`)
  }
  for (const quest of day.quests) {
    const qw = `${where} / ${quest.id || '(no id)'}`
    check(typeof quest.id === 'string' && quest.id.length > 0, `${where}: a quest has no id`)
    check(!seenQuests.has(quest.id), `${qw}: duplicate quest id`)
    seenQuests.add(quest.id)
    check(TYPES.has(quest.type), `${qw}: unknown type "${quest.type}"`)
    check(typeof quest.prompt === 'string' && quest.prompt.length > 10, `${qw}: prompt too short`)
    check(typeof quest.why === 'string' && quest.why.length > 10, `${qw}: missing explanation`)

    if (quest.type === 'choice' || quest.type === 'debug') {
      check(Array.isArray(quest.options) && quest.options.length >= 2, `${qw}: needs at least two options`)
      check(
        Number.isInteger(quest.answer) &&
          typeof quest.answer === 'number' &&
          quest.answer >= 0 &&
          quest.answer < (quest.options?.length || 0),
        `${qw}: answer index out of range`,
      )
      if (quest.type === 'debug') check(Boolean(quest.code), `${qw}: debug quest needs code`)
    }

    if (quest.type === 'blanks') {
      check(Boolean(quest.code && quest.code.includes('%%')), `${qw}: blanks quest needs code with markers`)
      check(Array.isArray(quest.slots) && quest.slots.length >= 1, `${qw}: blanks quest needs slots`)
      const markers = [...String(quest.code).matchAll(/%%(\d+)%%/g)].map((match) => Number(match[1]))
      check(markers.length === (quest.slots?.length || 0), `${qw}: marker count does not match slots`)
      markers.forEach((marker, index) => {
        check(marker === index + 1, `${qw}: markers must be numbered 1..${markers.length} in order`)
      })
      for (const [index, alternatives] of (quest.slots || []).entries()) {
        check(
          Array.isArray(alternatives) && alternatives.length > 0 && alternatives.every((a) => typeof a === 'string' && a.length > 0),
          `${qw}: slot ${index + 1} needs at least one non-empty accepted answer`,
        )
      }
    }

    if (quest.type === 'type' || quest.type === 'predict') {
      check(Array.isArray(quest.accept) && quest.accept.length > 0, `${qw}: needs accepted answers`)
      check(
        (quest.accept || []).every((answer) => typeof answer === 'string' && answer.trim().length > 0),
        `${qw}: accepted answers must be non-empty strings`,
      )
      if (quest.type === 'predict') check(Boolean(quest.code), `${qw}: predict quest needs code`)
    }

    if (quest.type === 'order') {
      check(Array.isArray(quest.lines) && quest.lines.length >= 2, `${qw}: needs at least two lines`)
      check(new Set(quest.lines || []).size === (quest.lines || []).length, `${qw}: duplicate lines make the order ambiguous`)
    }

    if (quest.type === 'project') {
      check(Array.isArray(quest.checklist) && quest.checklist.length >= 2, `${qw}: needs a checklist`)
    }
  }
}

const bossDays = course.filter((day) => day.boss).map((day) => day.day)
check(
  bossDays.join(',') === '7,14,21,28,30',
  `boss days must be 7,14,21,28,30; found ${bossDays.join(',') || 'none'}`,
)

const weekDays: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [] }
for (const day of course) weekDays[day.week]?.push(day.day)
check(weekDays[1].join(',') === '1,2,3,4,5,6,7', `week 1 must be days 1-7, found ${weekDays[1].join(',')}`)
check(weekDays[2].join(',') === '8,9,10,11,12,13,14', `week 2 must be days 8-14, found ${weekDays[2].join(',')}`)
check(weekDays[3].join(',') === '15,16,17,18,19,20,21', `week 3 must be days 15-21, found ${weekDays[3].join(',')}`)
check(weekDays[4].join(',') === '22,23,24,25,26,27,28,29,30', `week 4 must be days 22-30, found ${weekDays[4].join(',')}`)

// No external requests anywhere: every lesson must stand on its own offline.
for (const file of files) {
  const text = readFileSync(join(here, file), 'utf8')
  const urls = text.match(/https?:\/\//g) || []
  check(urls.length === 0, `${file}: contains ${urls.length} external URL(s)`)
}

const legacy = readFileSync(join(here, '..', 'index.html'), 'utf8')
check(!/<script[^>]+src="https?:/.test(legacy), 'index.html loads a script from the network')
check(!/<link[^>]+href="https?:/.test(legacy), 'index.html loads a stylesheet from the network')

const totalQuests = course.reduce((sum, day) => sum + day.quests.length, 0)
const typeCounts = course
  .flatMap((day) => day.quests)
  .reduce<Record<string, number>>((acc, quest) => {
    acc[quest.type] = (acc[quest.type] || 0) + 1
    return acc
  }, {})

if (problems.length) {
  console.error(`validate: ${problems.length} problem(s)`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(`validate: OK — 30 days, ${totalQuests} quests, 0 external requests`)
console.log(
  `  types: ${Object.entries(typeCounts)
    .map(([type, count]) => `${type} ${count}`)
    .join(' · ')}`,
)
console.log(`  boss days: ${bossDays.join(', ')}`)
