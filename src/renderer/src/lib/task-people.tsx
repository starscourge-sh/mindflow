import { useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, X } from 'lucide-react'

import { call, useLive } from './haligtree'
import { sources } from './sources'
import { chime } from './sound'
import { personKey } from '../../../main/names'
import { namesInTask, type Known, type Named, type NamedIn } from '../../../main/task-people'
import { Avatar } from '@/components/haligtree/avatar'
import { PanelRow, toast } from '@/components/haligtree/ui'

export type { Known, Named }

/**
 * People and sources in a task's name, as it is typed (the Mac's own reader says who is a person, main/task-people.ts
 * looks each up in the book; the main process links them as the task is made). One known to the book is a chip, as "on friday" is "Fri", with its x to keep the words as
 * words. One it does not know is offered once, quietly ("+ Mrs Hudson"): pressed, they join People; its x turns the offer
 * down for good, remembered here, in every window.
 */

const OFF = 'haligtree:names-off'
let off = new Set<string>()
try {
  off = new Set(JSON.parse(localStorage.getItem(OFF) ?? '[]') as string[])
} catch {
  // Unreadable: nothing turned down yet.
}
const listeners = new Set<() => void>()
const subscribe = (listen: () => void): (() => void) => (listeners.add(listen), () => void listeners.delete(listen))
// Turned down in another window (quick capture, the main one): the same set here.
window.addEventListener('storage', (event) => {
  if (event.key !== OFF) return
  try {
    off = new Set(JSON.parse(event.newValue ?? '[]') as string[])
  } catch {
    off = new Set()
  }
  listeners.forEach((listen) => listen())
})
/** The names turned down: never offered again. */
export const useNamesOff = (): Set<string> => useSyncExternalStore(subscribe, () => off)
/** Turn an offered name down, for good. */
export function turnDown(name: string): void {
  off = new Set([...off, personKey(name)])
  try {
    localStorage.setItem(OFF, JSON.stringify([...off]))
  } catch {
    // Storage refused: turned down for this sitting.
  }
  listeners.forEach((listen) => listen())
}
/** A name turned down taken back (Undo on “Not a name”): lit and offered again. */
export function turnUp(name: string): void {
  off = new Set([...off].filter((one) => one !== personKey(name)))
  try {
    localStorage.setItem(OFF, JSON.stringify([...off]))
  } catch {
    // Storage refused: taken back for this sitting.
  }
  listeners.forEach((listen) => listen())
}

const known = (): Promise<Known[]> => call<Known[]>('names:known')
/** Every person and source the book knows by name, read again whenever anything is saved. */
export const useKnownNames = (): Known[] => useLive(known, [] as Known[])

/** What the Mac found in each line asked about, the newest two thousand kept: the same words are read once. */
const readings = new Map<string, NamedIn | null>()
const asking = new Set<string>()
const heard = new Set<() => void>()
const hearPeople = (listen: () => void): (() => void) => (heard.add(listen), () => void heard.delete(listen))
/** The last answer, and how many there have been. */
let latest: NamedIn | null = null
let answers = 0
/**
 * The people the Mac's own reader finds in a line (main/sources.ts namedIn), null where it cannot be asked. A line it
 * has not read yet is asked about at once, and whoever listens is told; till then, a few thousandths of a second, the
 * last answer stands if a name of its is still in the words, so a lit name never blinks as you type.
 */
export function namedIn(line: string): NamedIn | null {
  const words = line.trim()
  if (!words) return null
  const known = readings.get(words)
  if (known !== undefined) return known
  if (!asking.has(words)) {
    asking.add(words)
    void call<NamedIn | null>('names:read', words).catch(() => null).then((people) => {
      asking.delete(words)
      // Every line is kept as it grows, letter by letter: the oldest goes first.
      if (readings.size >= 2000) readings.delete(readings.keys().next().value!)
      readings.set(words, people)
      latest = people
      answers += 1
      heard.forEach((listen) => listen())
    })
  }
  return latest?.people.some((name) => words.includes(name)) ? latest : null
}
/** Quick capture's plan is read again each time the Mac answers about a line (App.tsx). */
export const useNamesHeard = (): number => useSyncExternalStore(hearPeople, () => answers)

/** The names in a task's words: `skip` the places read as a date or kept as words. Drawn again when its own line is answered. */
export const useTaskNames = (text: string, skip: { from: number; to: number }[]): Named[] => {
  const book = useKnownNames()
  const turned = useNamesOff()
  const read = useSyncExternalStore(hearPeople, () => namedIn(text))
  return namesInTask(text, read, book, skip, turned)
}

/** Add a name offered in a task to People, said with Undo. */
export async function addPerson(name: string): Promise<void> {
  await sources.set('attribution', name)
  chime('noted')
  toast(`${name} added to People`, () => void sources.dropAll([{ field: 'attribution', name }]))
}

/** The people and sources a task is linked to, on its own page: each a chip, its x lets the link go, with Undo. */
export function TaskPeople({ taskId, typed }: { taskId: string; /** Under the task page's own title: its words as typed, so a name the book does not know is offered there too ("+ Mrs Hudson"). */ typed?: string }): React.JSX.Element | null {
  const linked = useLive(() => call<Known[]>('task:people', taskId), [] as Known[], [taskId], undefined, `task-people:${taskId}`)
  const words = typed ?? ''
  // A name still being typed at the end of the title is not offered until it is written, as in the task field.
  const offered = useTaskNames(words, []).filter((one) => !one.known && !(one.to === words.length && !/\s$/.test(words)))
  if (!linked.length && !offered.length) return null
  const set = (one: Known, on: boolean): Promise<unknown> => call('task:people:set', taskId, one.field, one.name, on)
  const chips = (
    <NameChips names={[...linked.map((one) => ({ from: 0, to: 0, name: one.name, field: one.field, known: true })), ...offered]}
      onKeep={(one) => void set(one, false).then(() => toast(`No longer linked to ${one.name}`, () => void set(one, true)))} />
  )
  return typed === undefined ? <PanelRow label="With" data-task-people>{chips}</PanelRow> : <div data-task-people className="flex flex-wrap items-center gap-1">{chips}</div>
}

/** A task's chips for the names it holds: a known one with its face and x, an unknown one offered faintly. */
export function NameChips({ names, onKeep }: { names: Named[]; /** Keep this name's words as words: no link. */ onKeep?: (one: Named) => void }): React.JSX.Element {
  const shown = names.filter((one, index) => names.findIndex((other) => other.name === one.name && other.known === one.known) === index)
  return (
    <span className="flex shrink-0 items-center gap-1">
      <AnimatePresence initial={false}>
        {shown.map((one) => one.known ? (
          <motion.span key={`k:${one.name}`} data-name-chip={one.field === 'attribution' ? 'person' : 'source'} data-name={one.name}
            layout="position" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.14, ease: [0.42, 0, 0.58, 1] as const }}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs whitespace-nowrap"
            style={{ background: 'var(--mf-chip-bg-pink)', color: 'var(--mf-chip-ink-pink)' }}>
            {one.field === 'attribution' ? <Avatar name={one.name} size={14} /> : <BookOpen className="size-3" />}
            <span>{one.name}</span>
            {onKeep && (
              <button type="button" data-name-keep={one.name} tabIndex={-1} aria-label={`Keep “${one.name}” as words, not linked`}
                onMouseDown={(event) => (event.preventDefault(), chime('off'), onKeep(one))}
                className="-mr-1 flex size-3.5 cursor-pointer items-center justify-center rounded-sm opacity-60 hover:bg-foreground/10 hover:opacity-100">
                <X className="size-2.5" />
              </button>
            )}
          </motion.span>
        ) : (
          // Offered, never pressed for you: faint until pointed at, gone with the field if left alone.
          <motion.span key={`n:${one.name}`} data-name-offer={one.name}
            layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.42, 0, 0.58, 1] as const }}
            className="group flex items-center rounded-md text-xs whitespace-nowrap text-muted-foreground/70 hover:text-foreground">
            <button type="button" tabIndex={-1} data-name-add={one.name} aria-label={`Add ${one.name} to People`}
              onMouseDown={(event) => (event.preventDefault(), void addPerson(one.name))}
              className="cursor-pointer rounded-md border border-dashed border-current/40 px-1.5 py-0.5 hover:bg-accent">+ {one.name}</button>
            <button type="button" tabIndex={-1} data-name-turn-down={one.name} aria-label={`Never offer ${one.name}`}
              onMouseDown={(event) => (event.preventDefault(), chime('off'), turnDown(one.name))}
              className="ml-0.5 flex size-3.5 cursor-pointer items-center justify-center rounded-sm opacity-0 group-hover:opacity-60 hover:bg-foreground/10 hover:!opacity-100">
              <X className="size-2.5" />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  )
}
