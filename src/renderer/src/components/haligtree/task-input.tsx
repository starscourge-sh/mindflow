import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { tagTint } from './tag-icon'
import { NoteList } from '@/components/note-link/note-link-menu'
import { FieldOffers } from '@/components/suggestion/field-offers'
import type { SuggestionListHandle } from '@/components/suggestion/suggestion-renderer'
import type { NoteSuggestion } from '@/extensions/note-link'
import { faceOf } from '@/lib/face-of'
import { asFolders, useProjects } from '@/lib/projects'
import type { Folder } from '@/lib/folders'
import { FOLDER_MARK } from '@/lib/box-tokens'
import { makePlace, markOf, placeFor, placeRows, placeTint } from '@/lib/place-rows'
import { NameChips, turnDown, turnUp, useTaskNames, type Named } from '@/lib/task-people'
import { openSource } from '@/lib/sources'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** One canvas for measuring where a # stands in a task's field. */
let measure: CanvasRenderingContext2D | undefined
import { AnimatePresence, motion } from 'motion/react'
import { CalendarDays, Timer, X } from 'lucide-react'

import { chime, step } from '@/lib/sound'
import { useLive, haligtree, type Task } from '@/lib/haligtree'
import { BUCKETS, PRIORITY_TINT, bucket, levelSaid, planKey, putDayBack, spanWords } from '@/lib/tasks'
import { tagHolds } from '@/lib/tag-picks'
import { hoursSaid } from '@/lib/day-plan'
import { useFocusRefWhenShown } from '@/lib/reads-in'
import { PRIORITY_NAMES, TAG_HERE, bucketOf, readTask, readySaid, type ReadTask, type Span } from '../../../../main/task-words'
import { Rolling, toast, quietly } from './ui'
import type { BlockColor } from '@/extensions/block-color'
import { short } from '@/lib/clock'
import { Bell, Timer as CalendarClock, Repeat, Bookmark as Telescope } from '@/components/ui/icons'

export { short }

/**
 * A task's priority, worn by its tick as Todoist does (the user, 26 Nov: "whats with that gap?" at the empty column a
 * mark kept beside the tick): the ring in the priority's colour, Urgent red and a little thicker, High orange, Medium
 * blue; Low and none keep the quiet ring. No column of its own, so every title sits right after its tick. The
 * priority's name goes in the tick's tip and spoken name (`tickSaid`), and Urgent and High also say their word in
 * the small line (`PriorityWord`), so it never rests on colour alone.
 */
export function tickRing(level: number | null | undefined): React.CSSProperties | undefined {
  const tint = level && level < 4 ? PRIORITY_TINT[level] : undefined
  return tint ? { borderColor: `var(--tt-color-text-${tint})`, borderWidth: level === 1 ? 2 : undefined } : undefined
}

/**
 * A priority as a choice draws it (the task menu, the task's page, the add box's chip): the tick's own ring in its
 * colour, so one meaning has one look everywhere (the user, 26 Nov: the old bars and "!" read "cryptic"). None is the
 * quiet ring dashed, told apart from Low's.
 */
export function PriorityRing({ level, className = 'size-3.5' }: { level: number; className?: string }): React.JSX.Element {
  return <span aria-hidden data-priority-ring={level} className={`inline-block shrink-0 rounded-full border-[1.5px] border-muted-foreground/60 ${level ? '' : 'border-dashed'} ${className}`} style={tickRing(level)} />
}

/** The tick's tip or spoken name with its priority: "Complete, Urgent priority". */
export const tickSaid = (said: string, level: number | null | undefined): string => (level ? `${said}, ${PRIORITY_NAMES[level]} priority` : said)

/** Urgent's and High's word in a task's small line, in its colour: the ring's colour said in words. */
export function PriorityWord({ level }: { level: number | null | undefined }): React.JSX.Element | null {
  if (!level || level > 2) return null
  return <span data-mark data-priority={level} className="font-medium" style={{ color: `var(--tt-color-text-${PRIORITY_TINT[level]})` }}>{PRIORITY_NAMES[level]}</span>
}

/** Most pressing first, the order the Tasks page keeps: Urgent, High, Medium, Low, then none. */
export const byPriority = (a: Pick<Task, 'priority'>, b: Pick<Task, 'priority'>): number => (a.priority || 5) - (b.priority || 5)


/**
 * Set a task's priority, heard and undoable: each level its own note from the
 * same scale, higher the more it matters, and none falls away.
 */
export function setPriority(task: Pick<Task, 'id' | 'priority'>, level: number): void {
  if (task.priority === level) return chime('nope')
  const was = task.priority
  void haligtree.saveTask(task.id, { priority: level }).then(() => {
    if (level) step(5 - level)
    else chime('off')
    quietly(() => void haligtree.saveTask(task.id, { priority: was }))
  })
}

/** Put a task in a later list, without a day, and say so: undo gives the day back. */
export function planFor(task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'deadline' | 'planFor'> & { heldAt?: string | null }, which: keyof typeof BUCKETS): void {
  // Maybe is a hold, never a later list (main: "someday is maybe"): already held is already there.
  if (which === 'someday' ? !!task.heldAt : bucket(task) === which) return chime('nope')
  void haligtree.saveTask(task.id, { plan: planKey(which) }).then((before) => {
    chime('later')
    toast(`Moved to ${BUCKETS[which]}`, () => void putDayBack(task, before === true ? {} : before))
  })
}

export const TINT: Record<Span['kind'], BlockColor> = { date: 'blue', deadline: 'red', repeat: 'purple', priority: 'orange', plan: 'green', notify: 'pink', length: 'gray', snooze: 'gray', ready: 'yellow' }
/** How a word read from a task is lit, in the box and on a line: a priority in its own level's colour (lib/tasks.ts). */
export const tintOf = (span: Pick<Span, 'kind' | 'from' | 'to'>, text: string): BlockColor =>
  span.kind === 'priority' ? (PRIORITY_TINT[levelSaid(text.slice(span.from, span.to))] ?? TINT.priority) : TINT[span.kind]

/**
 * Words read as a date, a priority or a repeat that the person kept as plain words, by the chip's × or ⌫ just after
 * them (17 Nov: "why cant i opt out of the inferred date here"): read as words, and the task's name keeps them. Held
 * by the line that adds the task (`useKept`), and sent with it (lib/tasks.ts makeTask's `plain`).
 */
export type Kept = { list: { from: number; to: number; text: string }[]; set: (list: Kept['list']) => void }
export const useKept = (first: () => Kept['list'] = () => []): Kept => {
  const [list, set] = useState<Kept['list']>(first)
  return { list, set }
}
/**
 * A saved name's own words that would read as a day or a priority ("Read Friday Night Lights"): they are its name
 * already, so they stay words while it is renamed, and only what is typed new is read.
 */
export const ownWords = (name: string): Kept['list'] =>
  name.trim() ? readTask(name).spans.map(({ from, to }) => ({ from, to, text: name.slice(from, to) })) : []
/** The kept words where they stand in `value` now: found again by their words, nearest where they were; gone with them. */
export const keptIn = (list: Kept['list'], value: string): Kept['list'] =>
  list.flatMap((one) => {
    if (value.slice(one.from, one.to) === one.text) return [one]
    let best = -1
    for (let at = value.indexOf(one.text); at >= 0; at = value.indexOf(one.text, at + 1)) if (best < 0 || Math.abs(at - one.from) < Math.abs(best - one.from)) best = at
    if (best >= 0) return [{ ...one, from: best, to: best + one.text.length }]
    // Cut back by ⌫ from its end ("!!!" to "!!"): what is left stays words, so each press deletes and none lights it again.
    let k = 0
    while (k < one.text.length && value[one.from + k] === one.text[k]) k++
    const end = one.from + k
    return k > 0 && (end === value.length || /\s/.test(value[end])) ? [{ from: one.from, to: end, text: one.text.slice(0, k) }] : []
  })

/** What the words were read as, one small chip each: the date, the deadline, the repeat, the priority. With `onKeep`, each has an × that keeps its words as words. */
function TaskChips({ read, value, onKeep }: { read: ReadTask | null; value: string; onKeep?: (kind: Span['kind']) => void }): React.JSX.Element {
  const chips: { key: string; icon: React.ReactNode; label: string; tint: string; guess?: string }[] = []
  // A date only guessed at says so: a "?" and a dashed ring, and why on hover.
  const guess = (kind: string): string | undefined => read?.spans.find((one) => one.kind === kind && one.guess)?.guess
  const week = read?.spans.find((one) => one.kind === 'deadline' && one.week)?.week
  if (read?.due)
    // A task that runs over days (item 307) says both ends, as everywhere: "30 Nov to 4 Dec".
    chips.push({ key: 'date', icon: <CalendarDays className="size-3" />, label: read.spanEnd ? spanWords(read.due, read.spanEnd) : short(read.due, read.allDay), tint: TINT.date, guess: guess('date') })
  if (read?.deadline) chips.push({ key: 'deadline', icon: <CalendarClock className="size-3" />, label: week ? `Due ${week}` : `Due by ${short(read.deadline, !read.deadlineTimed)}`, tint: TINT.deadline, guess: guess('deadline') })
  if (read?.recurrence) chips.push({ key: 'repeat', icon: <Repeat className="size-3" />, label: read.recurrence.replace(/^every!?\s*/i, 'Every '), tint: TINT.repeat })
  if (read?.plan) chips.push({ key: 'plan', icon: <Telescope className="size-3" />, label: BUCKETS[bucketOf(read.plan)!], tint: TINT.plan })
  if (read?.priority) chips.push({ key: 'priority', icon: <PriorityRing level={read.priority} className="size-3" />, label: PRIORITY_NAMES[read.priority], tint: PRIORITY_TINT[read.priority] ?? TINT.priority })
  if (read?.estimate) chips.push({ key: 'length', icon: <Timer className="size-3" />, label: `~${hoursSaid(read.estimate)}`, tint: TINT.length })
  if (read?.snooze) chips.push({ key: 'snooze', icon: <Telescope className="size-3" />, label: `Hidden until ${short(read.snooze, true)}`, tint: TINT.snooze })
  if (read?.getReady) chips.push({ key: 'ready', icon: <CalendarClock className="size-3" />, label: `Get ready ${readySaid(read.getReady)}`, tint: TINT.ready })
  if (read?.notify) chips.push({ key: 'notify', icon: <Bell className="size-3" />, label: { pull: 'Pull', quiet: 'Quiet', alerts: 'Alert' }[read.notify], tint: TINT.notify })
  return (
    <span className="flex shrink-0 items-center gap-1">
      <AnimatePresence initial={false}>
        {chips.map((chip) => (
          <motion.span
            key={chip.key}
            data-task-chip={chip.key}
            layout="position"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.14, ease: [0.42, 0, 0.58, 1] as const }}
            data-guess={chip.guess ? 'true' : undefined}
            title={chip.guess ? `A guess: ${chip.guess.replace(/^Read/, 'read')}` : undefined}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs whitespace-nowrap"
            style={{ background: `var(--mf-chip-bg-${chip.tint})`, color: `var(--mf-chip-ink-${chip.tint})`, ...(chip.guess && { outline: '1px dashed currentColor', outlineOffset: -1 }) }}
          >
            {chip.icon}
            <Rolling text={chip.guess ? `${chip.label}?` : chip.label} by="word" />
            {onKeep && (
              <button type="button" data-keep-words={chip.key} tabIndex={-1}
                aria-label={`Keep “${read?.spans.filter((one) => one.kind === chip.key).map((one) => value.slice(one.from, one.to)).join(' ')}” as words`}
                onMouseDown={(event) => (event.preventDefault(), onKeep(chip.key as Span['kind']))}
                className="-mr-1 flex size-3.5 cursor-pointer items-center justify-center rounded-sm opacity-60 hover:bg-foreground/10 hover:opacity-100">
                <X className="size-2.5" />
              </button>
            )}
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  )
}


/** A #tag in the words, lit as tags are. */
const TAG_TINT = 'brown'
const TAGS = new RegExp(String.raw`(^|\s)(#${TAG_HERE})`, 'gu')
/** The #word the caret is in, from its "#" up to the caret. */
const TAG_AT = new RegExp(String.raw`(?:^|\s)#((?:${TAG_HERE})?)$`, 'u')
/** Set once a task line has been filed with ">": the hint that teaches it goes. */
const TAUGHT = 'haligtree:place-mark-taught'
/** The >project the caret is in, from its ">" up to the caret (lib/box-tokens.ts FOLDER_MARK). */
const PLACE_AT = /(?:^|\s)>((?:[\p{L}\p{N}][\p{L}\p{N}_'’-]*)?)$/u

/**
 * A popover's name field (the Calendar's event and task popovers): it grows to a second line rather than cut the name.
 * The words' own size and edges, so a task's lit words drawn under it (`TaskInput`) fall on them letter for letter.
 */
export const NAME_FIELD = 'block w-full min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-2 text-body outline-none [field-sizing:content] [overflow-wrap:anywhere] placeholder:text-muted-foreground'
/** A name is one line of words: a line break pasted into it is a space. */
export const oneLine = (text: string): string => text.replace(/\s*\n\s*/g, ' ')
/** ↵ in a name that wraps sends its form, as it did when it was one line; no line break is ever typed into a name. */
export const submitOnEnter = (event: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>): void => {
  if (event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing || event.defaultPrevented) return
  event.preventDefault()
  event.currentTarget.form?.requestSubmit()
}

/**
 * A task's words read and drawn, each lit where it stands: its day, its priority, its repeat, a #tag, a >project, a name
 * the book knows. The one reading for every field a task is typed in: the add line and subtasks (`TaskInput`) and a name
 * renamed where it stands (`LitWords`; the owner, 20 Dec: "why no tag detection?").
 */
function useLit(value: string, plain: Kept['list']): { read: ReadTask | null; names: Named[]; places: Folder[]; filing: boolean; pieces: React.ReactNode[] } {
  const read = useMemo(() => (value.trim() ? readTask(value, new Date(), plain) : null), [value, plain])
  // People and sources it names (lib/task-people.tsx): a known one lit and a chip, as a date is; an unknown one offered.
  const names = useTaskNames(value, [...plain, ...(read?.spans ?? [])])
  const everyProject = useProjects()
  const places = useMemo(() => asFolders(everyProject), [everyProject])
  const spans: { from: number; to: number; tint: string; guess?: boolean; name?: Named }[] = (read?.spans ?? []).map((span) => ({ from: span.from, to: span.to, tint: tintOf(span, value), guess: !!span.guess }))
  // ">admin": lit in its project's own colour, as a tag is in its own; one that fits none is grey, so it never looks filed.
  for (const match of value.matchAll(FOLDER_MARK)) {
    const from = (match.index ?? 0) + match[0].length - match[1].length
    const best = placeFor(places, match[2])
    spans.push({ from, to: from + match[1].length, tint: best ? placeTint(best.one) : 'gray' })
  }
  for (const one of names) if (one.known) spans.push({ from: one.from, to: one.to, tint: 'pink', name: one })
  const filing = spans.some((one) => one.tint !== 'gray' && value[one.from] === '>')
  for (const match of value.matchAll(TAGS)) {
    const from = match.index + match[1].length
    const to = from + match[2].length
    if (!spans.some((span) => span.from < to && from < span.to)) spans.push({ from, to, tint: TAG_TINT })
  }
  spans.sort((a, b) => a.from - b.from)
  const pieces: React.ReactNode[] = []
  let cut = 0
  for (const span of spans) {
    if (span.from < cut) continue
    pieces.push(value.slice(cut, span.from))
    pieces.push(<mark key={span.from} data-name-tint={span.name?.name} data-name-field={span.name?.field} className="rounded-sm text-inherit" style={{ background: `var(--mf-chip-bg-${span.tint})`, color: `var(--mf-chip-ink-${span.tint})`, ...(span.guess && { outline: '1px dashed currentColor', outlineOffset: -1 }) }}>{value.slice(span.from, span.to)}</mark>)
    cut = span.to
  }
  pieces.push(value.slice(cut))
  return { read, names, places, filing, pieces }
}

/** The words alone, lit, for a field that stands over them (tasks-view.tsx `TaskRename`). */
export function LitWords({ value, plain }: { value: string; plain: Kept['list'] }): React.JSX.Element {
  return <>{useLit(value, plain).pieces}</>
}

/**
 * The line a task is typed into, Todoist's way: the words it read as a date,
 * a deadline, a repeat or a priority light up where they stand, #tags too,
 * and chips at the end say what it understood. A "#" offers the tags in use,
 * most used first: ↑ ↓ pick, ↵ or Tab takes one, Esc puts them away. A plain
 * input over a copy of its own text, so the typing is the browser's and only
 * the colour is drawn: every key, ⌥3's "#" with it, types as it does anywhere.
 */
export function TaskInput({ value, onChange, inputRef, placeholder, className = '', onKeyDown, onBlur, autoFocus, label, kept, attrs, trail, grows = false, fits = false, teach = true }: {
  value: string
  /** False where the task has its project already (a project's board): no ">project to file it" after the placeholder. */
  teach?: boolean
  /** With `grows`: as wide as its words, not the row. What follows (a subtask's length chip) stands right after the name, as on its row in the list. */
  fits?: boolean
  /** A name field that grows to a second line rather than cut the name (`NAME_FIELD`): ↵ still sends its form. */
  grows?: boolean
  /** The field's own marks and handlers beyond these (a subtask's `data-subtask`, its paste). */
  attrs?: React.InputHTMLAttributes<HTMLInputElement> & Record<`data-${string}`, string | number | undefined>
  /** Drawn after the words in place of the chips, from the field's own reading of them (a subtask's offer to be a task). */
  trail?: (read: ReadTask | null) => React.ReactNode
  /** Words kept as plain words (`useKept`): the chips' × and ⌫ just after lit words keep them. */
  kept?: Kept
  onChange: (value: string) => void
  inputRef?: React.Ref<HTMLInputElement>
  placeholder?: string
  className?: string
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void
  autoFocus?: boolean
  label?: string
}): React.JSX.Element {
  const plain = useMemo(() => (kept ? keptIn(kept.list, value) : []), [kept, value])
  const { read, names, places, filing, pieces } = useLit(value, plain)
  // Kept words deleted are let go, not held for later: typed again ("!!!" after ⌫ and a fresh start), they are read
  // again (the user, 23 Nov: "if i backspace sometimes then start again ... it stop inferring?").
  useEffect(() => {
    if (kept && plain.length !== kept.list.length) kept.set(plain)
  }, [kept, plain])
  // Keep a reading's words as words: one act, its own quiet sound, the chip folding away as the words go plain.
  const keep = (spans: { from: number; to: number }[]): void => {
    if (!kept || !spans.length) return
    chime('off')
    kept.set([...plain, ...spans.map((one) => ({ from: one.from, to: one.to, text: value.slice(one.from, one.to) }))])
  }
  // Taught once: until a task has been filed with ">", the field's hint says how (lib/place-rows.tsx).
  const [taught, setTaught] = useState(() => localStorage.getItem(TAUGHT) === '1')
  const mirror = useRef<HTMLDivElement>(null)
  const own = useRef<HTMLInputElement | null>(null)
  // Asked for the focus on a page still unseen: taken once it is on show (lib/reads-in.tsx).
  useFocusRefWhenShown(own, !!autoFocus)
  const follow = (event: React.SyntheticEvent<HTMLInputElement>): void => void (mirror.current && (mirror.current.scrollLeft = event.currentTarget.scrollLeft))
  // A name the book knows, lit pink in the words: pointed at, the app's tip says what it is, with “Open” and “Not a name”
  // (the owner, 13 Dec: a pink word that said nothing read as a glitch). The words are drawn under the field, so the
  // pointer over the field is matched against where each lit name stands.
  const [pointed, setPointed] = useState<{ name: string; field: Named['field']; left: number; width: number } | null>(null)
  const letGo = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hold = (): void => void (letGo.current && (clearTimeout(letGo.current), (letGo.current = null)))
  const release = (): void => (hold(), void (letGo.current = setTimeout(() => setPointed(null), 160)))
  useEffect(() => () => hold(), [])
  const pointAt = (event: React.MouseEvent<HTMLElement>): void => {
    const box = mirror.current
    if (!box) return
    const at = [...box.querySelectorAll<HTMLElement>('mark[data-name-tint]')].find((one) => {
      const rect = one.getBoundingClientRect()
      return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
    })
    if (!at) return pointed ? release() : undefined
    hold()
    const name = at.dataset.nameTint!
    if (pointed?.name === name) return
    const outer = box.getBoundingClientRect()
    const rect = at.getBoundingClientRect()
    setPointed({ name, field: at.dataset.nameField as Named['field'], left: rect.left - outer.left, width: rect.width })
  }
  // The tag being typed, and the tags in use that start with it, then hold it.
  const [caret, setCaret] = useState<number | null>(null)
  const [shut, setShut] = useState<string | null>(null)
  const all = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>)
  // ">admin": the projects, as "#" offers tags (lib/place-rows.tsx); picked, the task goes there as it is added.
  const placing = caret === null ? null : PLACE_AT.exec(value.slice(0, caret))
  const typed = placing ?? (caret === null ? null : TAG_AT.exec(value.slice(0, caret)))
  const part = typed ? (placing ? typed[1] : typed[1].toLowerCase()) : null
  const offered: NoteSuggestion[] = part === null || shut === value ? []
    : placing ? placeRows({ projects: places }, part)
    : [...all.filter((one) => one.tag.startsWith(part)), ...all.filter((one) => !one.tag.startsWith(part) && one.tag.includes(part))].filter((one) => one.tag !== part).slice(0, 6)
      .map((one) => ({ id: one.tag, label: `#${one.tag}`, hint: tagHolds(one), tint: tagTint(one.tag), group: 'Tags' }))
  const list = useRef<SuggestionListHandle>(null)
  // Where the # being typed stands in the field, as drawn (its scroll taken off): the list opens under it.
  const tagAt = (() => {
    const el = own.current
    if (!el || caret === null || part === null) return 0
    const paint = (measure ??= document.createElement('canvas').getContext('2d')!)
    paint.font = faceOf(el)
    return Math.max(0, Math.min(el.clientWidth - 240, paint.measureText(value.slice(0, caret - part.length - 1)).width - el.scrollLeft - 8))
  })()
  const take = (tag: string, whole = false): void => {
    if (caret === null || part === null) return
    // A project's mark takes its ">" too: what is written is the place's own name.
    const from = caret - part.length - (whole ? 1 : 0)
    const next = `${value.slice(0, from)}${tag} ${value.slice(caret).replace(/^\s+/, '')}`
    const end = from + tag.length + 1
    onChange(next)
    landing.current = end
    setCaret(end)
  }
  // Where the caret goes once a tag taken is in the words: set before the next key can land.
  const landing = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = own.current
    if (landing.current === null || !el) return
    el.focus()
    el.setSelectionRange(landing.current, landing.current)
    landing.current = null
  }, [value])
  useEffect(() => void (filing && !taught && (localStorage.setItem(TAUGHT, '1'), setTaught(true))), [filing, taught])
  const where = (event: React.SyntheticEvent<HTMLInputElement>): void => {
    const el = event.currentTarget
    setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : null)
  }
  const field: React.InputHTMLAttributes<HTMLInputElement> & React.RefAttributes<HTMLInputElement> & { 'data-task-input': string } = {
    ref: (node) => {
      const give = (to: HTMLInputElement | null): void | (() => void) => {
        own.current = to
        if (typeof inputRef === 'function') return inputRef(to)
        if (inputRef) inputRef.current = to
      }
      // A ref that tidies up after itself (lib/field-left.ts `whenTaken`) is told as the field goes, as React would.
      const gone = give(node)
      return () => (gone ? (gone(), void (own.current = null)) : void give(null))
    },
    ...attrs,
    'data-task-input': '',
    'aria-label': label,
    autoFocus,
    value,
    'aria-expanded': offered.length > 0,
    'aria-autocomplete': 'list',
    onChange: (event) => (onChange(grows ? oneLine(event.target.value) : event.target.value), follow(event), where(event)),
    onScroll: follow,
    onSelect: (event) => (follow(event), where(event)),
    onBlur: (event) => (setCaret(null), onBlur?.(event)),
    onMouseMove: pointAt,
    onMouseLeave: () => void (pointed && release()),
    onKeyDown: (event) => {
      // ⌫ just after lit words (as Todoist's): the first press keeps them as words, the next deletes as ever.
      const el = event.currentTarget
      const after = kept && event.key === 'Backspace' && !event.metaKey && !event.altKey && !event.ctrlKey && el.selectionStart === el.selectionEnd
        ? [...(read?.spans ?? []), ...names.filter((one) => one.known)].filter((one) => one.to === el.selectionStart) : []
      if (after.length) return (event.preventDefault(), keep(after))
      if (offered.length && !event.metaKey && !event.altKey) {
        // A tag typed out whole is kept as typed: ↵ adds the task, Tab still takes the one offered.
        const keys = event.key === 'Tab' ? new KeyboardEvent('keydown', { key: 'Enter' }) : event.key === 'Enter' && !placing && all.some((one) => one.tag === part) ? null : event.nativeEvent
        if (keys && list.current?.onKeyDown({ event: keys } as never)) return (event.preventDefault(), event.stopPropagation(), chime('settled'))
        if (event.key === 'Escape') return (event.preventDefault(), event.stopPropagation(), setShut(value))
      }
      onKeyDown?.(event)
      if (grows) submitOnEnter(event)
    },
    placeholder: placeholder && teach && !taught ? `${placeholder} · >project to file it` : placeholder
  }
  return (
    <span className={`flex min-w-0 items-center gap-2 ${fits ? 'flex-initial' : 'flex-1'} ${className}`}>
      <span className={`group/field relative min-w-0 ${fits ? 'flex-initial' : 'flex-1'}`}>
        {/* The words drawn under the field, lit where they were read; wrapped as the field wraps them when it grows. */}
        <div ref={mirror} aria-hidden data-mirror className={`pointer-events-none absolute inset-0 overflow-hidden ${grows ? 'py-2 whitespace-pre-wrap [overflow-wrap:anywhere]' : 'text-ellipsis whitespace-pre group-focus-within/field:text-clip'}`}>{pieces}</div>
        {grows
          ? <textarea {...(field as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} rows={1} className={`${NAME_FIELD} relative text-transparent caret-foreground`} style={fits ? { width: 'auto', minWidth: '2rem', maxWidth: '100%' } : undefined} />
          : <input {...field} className="relative w-full bg-transparent text-transparent caret-foreground outline-none placeholder:text-muted-foreground" />}
        {pointed && (
          // The tip points from the lit name itself (an empty mark there, never taking the field's clicks), beside it on its
          // own row: under it, it covered the next subtask (13 Dec frames).
          <Tooltip open disableHoverableContent={false} onOpenChange={(open) => void (!open && setPointed(null))}>
            <TooltipTrigger asChild>
              <span aria-hidden className="pointer-events-none absolute top-0 bottom-0" style={{ left: pointed.left, width: pointed.width }} />
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={6} className="max-w-none whitespace-nowrap [overflow-wrap:normal]" data-name-tip={pointed.name} onPointerEnter={hold} onPointerLeave={release} onMouseDown={(event) => event.preventDefault()}>
              <span>{pointed.name}, {pointed.field === 'attribution' ? 'a person in your book' : 'a source in your book'}</span>
              <button type="button" data-name-open className="cursor-pointer rounded px-1.5 py-0.5 font-medium hover:bg-foreground/10"
                onClick={() => (chime('page'), setPointed(null), openSource(pointed.field, pointed.name))}>Open</button>
              <button type="button" data-name-not className="cursor-pointer rounded px-1.5 py-0.5 font-medium hover:bg-foreground/10"
                onClick={() => {
                  const name = pointed.name
                  chime('off')
                  setPointed(null)
                  turnDown(name)
                  toast(`“${name}” is plain words in tasks now`, () => (chime('back'), turnUp(name)))
                }}>Not a name</button>
            </TooltipContent>
          </Tooltip>
        )}
        {offered.length > 0 && (
          // The editor's own # list (note-link-menu.tsx NoteList), at the # being typed, never at the field's far left.
          <FieldOffers data-tag-offers="" field={own} along={tagAt}>
            <NoteList ref={list} items={offered} command={(item) => !placing ? take(item.id)
              : item.make ? void makePlace(item.label, true).then((name) => name && take(markOf(name), true))
              : take(markOf(item.label), true)} />
          </FieldOffers>
        )}
      </span>
      {trail ? trail(read) : <TaskChips read={read} value={value} onKeep={kept && ((kind) => keep(read?.spans.filter((one) => one.kind === kind) ?? []))} />}
      {!trail && names.length > 0 && <NameChips names={names.filter((one) => one.known || one.to !== caret)} onKeep={kept && ((one) => keep(names.filter((other) => other.known && other.name === one.name)))} />}
    </span>
  )
}
