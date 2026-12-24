import type { CaptureMeta } from '@/components/capture-list'
import type { Item, ItemBase, KeptNote, Task } from './haligtree'
import type { Checkpoint, GoalLog, GoalPlan, Practice } from '../../../main/plan-days'
import type { NoteMap } from './notes'
import type { QueueRow } from './reading-queue'

/**
 * What an empty page shows until it has something of yours: the page itself,
 * filled with a few made-up rows, so you can see what it is for before you
 * have used it. Drawn by each page's own rows, dimmed, under an Example label,
 * and never saved: nothing here goes near the database, every id starts with
 * `example:`, and the rows cannot be clicked or reached by the keys.
 *
 * The same voice as the sandbox (lib/sandbox-seed.ts): books, plays, films
 * and history everyone half knows. Dates are counted from now, so the examples always
 * look current.
 */

/** Every example's id starts with this, so one can never pass for yours. */
export const EXAMPLE = 'example:'

/** A moment `days` from now at a time of day, as the database keeps it. */
const at = (days: number, time = '09:00'): string => {
  const [hours, minutes] = time.split(':').map(Number)
  const when = new Date()
  when.setDate(when.getDate() + days)
  when.setHours(hours, minutes, 0, 0)
  return when.toISOString()
}
const minutesAgo = (n: number): string => new Date(Date.now() - n * 60_000).toISOString()
const monthKey = (offset = 0): string => {
  const when = new Date()
  when.setMonth(when.getMonth() + offset, 1)
  return `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}`
}
const dayKey = (days: number): string => at(days).slice(0, 10)

// --- captures

/** The `n`th of a list, newest first as its page has them; one put away was caught before that. */
const capture = (n: number, part: Partial<CaptureMeta> & { label: string }): CaptureMeta => ({
  id: `${EXAMPLE}capture-${n}`, number: n, title: '', kind: 'note', status: 'open', source: '', private: 0,
  pinnedAt: null, remindAt: null, capturedAt: new Date((part.closedAt ?? part.archivedAt ? Date.parse((part.closedAt ?? part.archivedAt)!) : Date.now()) - n * 37 * 60_000).toISOString(), editedAt: null, attribution: null, device: null,
  elapsedMs: null, weather: null, medium: null, closedAt: null, archivedAt: null, importedAt: null, snoozedUntil: null, ...part
})

/** The Inbox: one of most kinds, the way a first week's catches look. */
export const exampleInbox = (): CaptureMeta[] => [
  capture(1, { kind: 'quote', label: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.', attribution: 'Jane Austen' }),
  capture(2, { kind: 'note', label: 'Frankenstein began as a ghost story, one wet summer by Lake Geneva' }),
  capture(3, { kind: 'note', label: 'Decided: read Dune before the film. Check back after the first chapter' }),
  capture(4, { kind: 'word', label: 'Soliloquy: speaking your thoughts aloud, alone on stage' }),
  capture(5, { kind: 'note', label: "Hermione's method for two weeks: read the chapter before the lecture" }),
  capture(6, { kind: 'link', label: 'The Rosetta Stone, found in 1799: one decree in three scripts', medium: 'Website' }),
  capture(7, { kind: 'note', label: 'Yoda never explains the Force. Maybe the best teachers show, then stop talking #writing' })
]

/** Discarded: what was let go, still there to bring back. */
export const exampleDiscarded = (): CaptureMeta[] => [
  capture(1, { kind: 'note', label: "A long black coat, like Neo's?", status: 'discarded', closedAt: minutesAgo(400) }),
  capture(2, { kind: 'note', label: 'Rename the cat Mr Darcy?', status: 'discarded', closedAt: minutesAgo(900) }),
  capture(3, { kind: 'link', label: 'Ten facts about sandworms', status: 'discarded', closedAt: minutesAgo(2000) })
]

/** Archived: out of sight, never let go. */
export const exampleArchived = (): CaptureMeta[] => [
  capture(1, { kind: 'note', label: 'Reading notes from the Hamlet course, spring term', archivedAt: minutesAgo(3000), status: 'resolved' }),
  capture(2, { kind: 'quote', label: 'To be, or not to be, that is the question', attribution: 'William Shakespeare', archivedAt: minutesAgo(6000), status: 'promoted' })
]

/** The reading queue: a gem and two notes, in the order you would read them. */
export const exampleQueue = (): QueueRow[] => [
  { id: `${EXAMPLE}queue-1`, type: 'capture', itemId: `${EXAMPLE}queue-1`, title: 'Naming a fear out loud makes it smaller.', kind: 'note', private: false, addedAt: minutesAgo(40), doneAt: null, url: null, bare: false },
  { id: `${EXAMPLE}queue-2`, type: 'capture', itemId: `${EXAMPLE}queue-2`, title: 'Why Victor never names his creature', kind: 'note', private: false, addedAt: minutesAgo(90), doneAt: null, url: null, bare: false },
  { id: `${EXAMPLE}queue-3`, type: 'capture', itemId: `${EXAMPLE}queue-3`, title: 'The Hero with a Thousand Faces, a summary', kind: 'note', private: false, addedAt: minutesAgo(200), doneAt: null, url: null, bare: false }
]

// --- tasks

const task = (n: number, part: Partial<Task> & { title: string }): Task => ({
  id: `${EXAMPLE}task-${n}`, number: n, status: 'open', dueAt: null, allDay: 0, recurrence: null, captureId: null,
  createdAt: minutesAgo(n * 90), completedAt: null, waitingOn: null, estimate: null, sortOrder: null, repeatUntil: null,
  important: 0, deadline: null, deadlineTimed: 0, blocker: null, reschedules: 0, notify: null, priority: 0, planFor: null,
  ...part
})

/** Enough tasks for every task page to show what it does: each page picks its own out of them. */
export const exampleTasks = (): Task[] => [
  task(1, { title: 'Return Frankenstein to the library', dueAt: at(-1), allDay: 1, priority: 2, important: 1 }),
  task(2, { title: 'Call Mum about Sunday lunch', dueAt: at(0, '18:00'), priority: 3 }),
  task(3, { title: 'Finish chapter 4 of Pride and Prejudice #book', dueAt: at(0), allDay: 1 }),
  task(4, { title: 'Book seats for Hamlet at the Globe', dueAt: at(2, '12:00'), deadline: at(5), priority: 1, important: 1 }),
  task(5, { title: 'Send film club the list: Goodfellas, then Django Unchained', dueAt: at(3), allDay: 1, estimate: 15 }),
  task(6, { title: 'Learn the Litany Against Fear by heart', priority: 4 }),
  task(7, { title: 'Hear back about the Austen walking tour', waitingOn: 'Bath tourist office' }),
  task(8, { title: 'Water the plants', recurrence: 'every! 3 days', dueAt: at(1), allDay: 1 }),
  task(9, { title: 'Put the bins out', recurrence: 'every Monday', dueAt: at(((8 - new Date().getDay()) % 7) || 7, '19:00') }),
  task(10, { title: 'Weekly review', recurrence: 'every Friday', dueAt: at(((12 - new Date().getDay()) % 7) || 7), allDay: 1 }),
  task(11, { title: 'Reread Hamlet before the play', planFor: monthKey() }),
  task(12, { title: 'Visit Bath, where Austen lived', planFor: String(new Date().getFullYear()) }),
  task(13, { title: 'Learn enough German to read Goethe', planFor: 'someday' }),
  task(14, { title: 'Write to the publisher about the essay', deadline: at(6), priority: 2, important: 1 }),
  task(15, { title: 'Reread War and Peace, slowly', planFor: String(new Date().getFullYear() + 1) }),
  // Chapter 4's light subtasks: words and a tick, under it only.
  ...['The ball at Netherfield', 'Mr Collins proposes', 'Notes'].map((title, n) =>
    task(16 + n, { title, stepOf: `${EXAMPLE}task-3`, light: 1, sortOrder: n + 1, ...(n === 0 ? { status: 'done', completedAt: minutesAgo(30) } : {}) }))
]

// --- ideas, writing, questions, goals

const base = (n: number): ItemBase => ({
  id: '', kind: 'note', title: '', prompt: null, private: 0, pinnedAt: null, dueAt: null, suspended: 0,
  reviewed: 0, createdAt: minutesAgo(n * 2000), updatedAt: null, captureId: null, remindAt: null, lapses: 0,
  attribution: null, context: null, mode: 'encounter', supersededBy: null, revisions: 0, archivedAt: null, why: null,
  closedAt: null, closedHow: null, clues: 0, lastLog: null
})
const item = (n: number, part: Partial<Item> & { tier: Item['tier']; title: string }): Item => ({
  ...base(n), id: `${EXAMPLE}${part.tier}-${n}`, goalAt: null, goalFrom: null, beacon: null, ...part
})
/** A made-up gem or question: a note, as Gems and Questions list them. */
const note = (n: number, part: Partial<KeptNote> & { title: string }, question = false): KeptNote => ({
  ...base(n), id: `${EXAMPLE}${question ? 'question' : 'gem'}-${n}`, type: 'capture', kind: question ? 'question' : 'note',
  rememberedAt: question ? null : minutesAgo(n * 2000), capturedAt: base(n).createdAt, named: 1, status: 'filed', ...part
})
const gem = (n: number, part: Partial<KeptNote> & { title: string }): KeptNote => note(n, part)
const question = (n: number, part: Partial<KeptNote> & { title: string }): KeptNote => note(n, part, true)

/** Gems: kept in your own words, each with how it comes back. */
export const exampleIdeas = (): KeptNote[] => [
  gem(1, { title: 'Neo takes the red pill: the truth, and no way back to the comfortable lie. #film', prompt: 'Red pill or blue pill: which one does Neo take, and what does it cost him?', dueAt: at(2) }),
  gem(2, { title: 'Victor never names his creature. Leaving something nameless is a way of refusing to own it.', mode: 'pushed' }),
  gem(3, { kind: 'word', title: 'Soliloquy: a speech made alone, so we hear what a character really thinks.', prompt: 'What is a soliloquy?', dueAt: at(0) }),
  gem(4, { title: 'In Dune, fear is the thing to master first: naming it out loud makes it smaller. #dune' }),
  gem(5, { kind: 'quote', title: 'While thou livest, while it is in thy power, be good.', attribution: 'Marcus Aurelius, Meditations', mode: 'pushed' })
]

/** Questions: held for as long as it takes, gathering clues. */
export const exampleQuestions = (): KeptNote[] => [
  question(1, { title: 'Why do I finish books I am not enjoying?', clues: 3, createdAt: at(-40) }),
  question(2, { title: 'Is Hamlet mad, or only pretending?', clues: 5, createdAt: at(-200) }),
  question(5, { title: 'Did the Library of Alexandria burn, or slowly fade away?', clues: 2, createdAt: at(-12) }),
  question(3, { title: 'What would Elizabeth Bennet make of dating apps?', clues: 0, createdAt: at(-3) }),
  question(4, { title: 'Why does Gatsby keep watching the green light?', clues: 6, createdAt: at(-90), closedAt: at(-5), closedHow: 'answered', answer: 'It is the past he wants back, not Daisy: the light was brightest before he reached it.' })
]

/** Goals: a day you are aiming for, counted down. */
export const exampleGoals = (): Item[] => [
  item(1, { tier: 'goal', title: 'Read twelve classics in a year', goalFrom: dayKey(-120), goalAt: dayKey(80), clues: 7, lastLog: at(-2) }),
  item(2, { tier: 'goal', title: 'Learn the Hamlet soliloquy by heart', goalFrom: dayKey(-10), goalAt: dayKey(20), clues: 2, lastLog: at(-5) }),
  item(3, { tier: 'goal', title: 'Finish the first draft of the essay', goalFrom: dayKey(-30), goalAt: dayKey(6), clues: 4, lastLog: at(-1) }),
  item(4, { tier: 'goal', title: 'Watch all three Lord of the Rings, extended editions', goalFrom: dayKey(-150), goalAt: dayKey(-20), clues: 9, closedAt: at(-20), closedHow: 'made it' }),
  // Someday goals: the life list, no day to them.
  item(5, { tier: 'goal', title: 'Visit Hobbiton', goalFrom: dayKey(-200), clues: 1, lastLog: at(-40) }),
  item(6, { tier: 'goal', title: 'Take my parents to Victoria Falls', goalFrom: dayKey(-90) }),
  item(7, { tier: 'goal', title: 'See the northern lights', goalFrom: dayKey(-400), clues: 3, closedAt: at(-60), closedHow: 'made it' }),
  // Paused: on ice, its countdown stopped.
  item(8, { tier: 'goal', title: 'Learn to juggle three balls', goalFrom: dayKey(-40), goalAt: dayKey(50), clues: 2, closedAt: at(-12), closedHow: 'on ice' })
]

/** Three goals under way as the Goals list draws them, each with what it has planned. */
export const exampleGoalPlans = (): { goals: Item[]; plans: Record<string, GoalPlan> } => {
  const goals = exampleGoals().slice(0, 3)
  const point = (id: number, name: string, day: number, reached?: number): Checkpoint => ({ id: `example-point-${id}`, name, day: dayKey(day), reached: reached === undefined ? null : dayKey(reached) })
  const practice = (id: number, name: string, days: number[], min: number): Practice => ({ id: `example-practice-${id}`, practice: '', name, days, min, at: null, odd: {}, was: [], goes: false, since: dayKey(-120), until: null, over: null })
  const log = (words: string, day: number): GoalLog => ({ id: '', at: at(day), words, picture: null })
  const [classics, hamlet, essay] = goals
  return { goals, plans: {
    [classics.id]: { checkpoints: [point(1, 'Six read', -12, -14), point(2, 'Nine read', 24), point(3, 'All twelve', 80)], steps: [], practices: [practice(1, 'Read before bed', [1, 2, 3, 4, 5], 30)], last: log('Finished Middlemarch. Seven down.', -2) },
    [hamlet.id]: { checkpoints: [point(4, 'The first twelve lines', 5), point(5, 'All of it, no book', 20)], steps: [], practices: [practice(2, 'Say it out loud', [1, 3, 5], 10)], last: log('Got as far as “ay, there’s the rub”.', -5) },
    [essay.id]: { checkpoints: [], steps: [], practices: [practice(3, 'Write a page', [2, 4, 6], 45)], last: log('The middle part holds now.', -1) }
  } }
}

// --- tags, stats, the map

export const exampleTags = (): { tag: string; count: number; maybe: number; later: number; last: string | null; recent: number; color: string | null; action: boolean; examAt: string | null }[] => [
  { tag: 'book', count: 14, maybe: 0, later: 0, last: null, recent: 3, color: 'brown', action: false, examAt: null },
  { tag: 'writing', count: 9, maybe: 0, later: 0, last: null, recent: 2, color: 'blue', action: false, examAt: null },
  { tag: 'hamlet', count: 6, maybe: 0, later: 0, last: null, recent: 0, color: 'purple', action: false, examAt: null },
  { tag: 'bit', count: 4, maybe: 0, later: 0, last: null, recent: 0, color: null, action: false, examAt: null },
  { tag: 'history', count: 5, maybe: 0, later: 0, last: null, recent: 1, color: 'green', action: false, examAt: null },
  { tag: 'dune', count: 3, maybe: 0, later: 0, last: null, recent: 0, color: 'orange', action: false, examAt: null },
  { tag: 'fix', count: 2, maybe: 0, later: 0, last: null, recent: 0, color: 'red', action: true, examAt: null }
]

export const exampleMap = (): NoteMap => {
  const node = (id: string, title: string, kind: string): NoteMap['nodes'][number] => ({ type: 'capture', id: `${EXAMPLE}${id}`, title, kind, links: 0 })
  const nodes = [
    node('austen', 'Pride and Prejudice', 'note'), node('first', 'First impressions are often wrong', 'note'),
    node('darcy', 'Mr Darcy, misjudged', 'note'), node('bath', 'Visit Bath', 'todo'), node('ball', 'The Netherfield ball', 'note'),
    node('frank', 'Frankenstein', 'note'), node('nameless', 'The creature has no name', 'note'), node('ambition', 'What Frankenstein gets right about ambition', 'note'),
    node('hamlet', 'Hamlet', 'note'), node('waits', 'Why Hamlet waits', 'note'), node('soliloquy', 'Soliloquy', 'word'), node('mad', 'Is Hamlet mad?', 'question'),
    node('dune', 'Decided: read Dune before the film', 'note'), node('fear', 'Naming a fear makes it smaller', 'quote'), node('yoda', 'Yoda shows, then stops talking', 'note'),
    node('matrix', 'The Matrix', 'note'), node('pill', 'Red pill or blue pill?', 'note')
  ]
  const pairs: [string, string][] = [['austen', 'first'], ['austen', 'darcy'], ['first', 'darcy'], ['austen', 'bath'], ['austen', 'ball'], ['darcy', 'ball'],
    ['frank', 'nameless'], ['frank', 'ambition'], ['nameless', 'ambition'], ['hamlet', 'waits'], ['hamlet', 'soliloquy'], ['hamlet', 'mad'], ['waits', 'mad'],
    ['dune', 'fear'], ['fear', 'yoda'], ['ambition', 'waits'], ['first', 'yoda'], ['matrix', 'pill'], ['pill', 'yoda']]
  const edges = pairs.map(([a, b]): [string, string] => [`${EXAMPLE}${a}`, `${EXAMPLE}${b}`])
  for (const one of nodes) one.links = edges.filter((edge) => edge.includes(one.id)).length
  return { nodes, edges, alone: 0 }
}

// --- the day, the year, review

/** One card, front and back, the way Review turns it. */
export const exampleCard = { prompt: 'Red pill or blue pill: which one does Neo take, and what does it cost him?', answer: 'The red. He wakes up in a pod, and the comfortable world he knew is gone for good. Cypher later wants it back: ignorance is bliss.', from: 'The Matrix (1999)' }

/** The month's two fields, filled in. */
export const exampleMonth = { season: 'The month I stopped waiting for permission' }
