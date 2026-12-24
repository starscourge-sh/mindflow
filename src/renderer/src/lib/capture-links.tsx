import { moveToBin, seeTheBin } from './to-bin'
import { followedLink } from './nav'
import { openReader } from '@/lib/reader-here'
import { Images } from 'lucide-react'
import { blockOf, looseFiles } from './media-files'
import { via } from './usage'
import { BookOpen, CalendarDays, CircleArrowUp, CircleCheck, CircleDashed, CircleX, FileText, Flag, Gem, ListChecks, Orbit, Tag, UserRound, Sun, VenetianMask } from 'lucide-react'

import { Avatar } from '@/components/haligtree/avatar'
import { ask, askQuestion, refuse, toast } from '@/components/haligtree/ui'
import { chime, binSound } from '@/lib/sound'
import { binFlight, landing, leaveRoom, lift, liftNow, type Flight, type Home } from '@/lib/fly-home'
import { expectBack, leaveRows, type Leaving } from '@/lib/room'
import { byKeys } from '@/lib/motion'
import { readTags, setLinkKinds, showHeading, type LinkKind, type NoteSuggestion } from '@/extensions/note-link'
import { CAPTURE_TYPES, KINDS, kindOf as kindById } from '@/components/capture-kinds/capture-kind-picker'
import { openApart, smallHolds } from '@/lib/apart'
import { canSplit, openAside, openNewTab, takeClick } from '@/lib/split'
import { headingsIn } from '@/components/toc/headings'
import { linesIn } from '../../../main/blocks'
import type { JSONContent } from '@tiptap/core'
import { bookSaid } from '@/lib/book-length'
import { haligtree, keptType, shownName } from '@/lib/haligtree'
import { REMEMBER_HINT } from '@/lib/one-or-many'
import { UNATTRIBUTED, sources } from '@/lib/sources'
import { TagIcon } from '@/components/haligtree/tag-icon'
import type { SaveResult } from '../../../main/captures'
import { clip, cut, quoted } from '../../../main/clip'
import { ago, dayKey, num, plural } from '../../../main/dates'
import { NOTE_KEY } from '../../../main/name'
import { forgives } from '@/lib/slash-rank'
import { ICE, KIND_ICON, kindOf } from '@/lib/goal-kind'

/**
 * Whether to offer writing a recall question or card for something: only on
 * the day it was captured, while it is fresh. After that day it is never
 * asked again; it can still be given one by hand.
 */
export const recallOffered = (capturedAt: string | null | undefined, now = new Date()): boolean => !!capturedAt && dayKey(new Date(capturedAt)) === dayKey(now)

/** The short handle a capture goes by, like Linear's `REE-30`. */
// H for Haligtree (main/name.ts). Notes from before keep their number; an old `V-30` or `MF-30` still finds `H-30`.
export const captureKey = (number: number): string => `${NOTE_KEY}-${number}`

/** A link to a note that any note reads as one when it is pasted in: `[[@id|its words]]`. */
export const noteLinkText = (id: string, words: string): string => `[[@${id}|${cut((words || 'New note').replace(/[[\]|\n]+/g, ' ').trim(), 80)}]]`

export const STATUS_ICON = {
  open: CircleDashed,
  promoted: CircleArrowUp,
  resolved: CircleCheck,
  discarded: CircleX
}

/**
 * A capture's status as a person says it: the code's “promoted” is saved as a
 * gem, unless it went into a question (`keptIn`, from the list), which is said
 * instead, so the row never claims a gem that is not there.
 */
export const statusSaid = (status: string, keptIn?: string | null): string => {
  if (status === 'promoted' && keptIn) {
    const at = keptIn.indexOf(':')
    const name = keptIn.slice(at + 1).trim()
    const short = clip(name, 40)
    if (keptIn.startsWith('writing:')) return 'Moved to Writing'
    return keptIn.startsWith('question:') ? 'Made into a question' : short ? `A clue in ${quoted(short, 80)}` : 'A clue in a question'
  }
  // 'filed' (kept in a folder, out of the Inbox) says nothing on screen: inside the folder it is where you are, and
  // elsewhere the folder's own name says where it went (the owner, 5 Dec: "what is 'filed' for"). Kept in the data. So
  // with 'asked': a question is said to be one by its kind.
  return ({ open: 'Open', promoted: 'Saved as a gem', resolved: 'Done with', discarded: 'In the Bin', filed: '', asked: '' } as Record<string, string>)[status] ?? status
}

/** What a kind of thing is called on screen: a note by its own kind (a passage, a word), a book by its file. */
export const typeSaid = (type: string, id = '', kind?: string | null): string => type === 'pdf' ? bookSaid(id) : type === 'capture' ? kindById(kind ?? 'note').label :
  ({ question: 'Question', goal: 'Goal', task: 'Task', card: 'Card', event: 'Event', day: 'Journal', highlight: 'Highlight', web: 'Web page', media: 'File' } as Record<string, string>)[type] ?? type

/** The ways out of a capture, each one key where a card has the focus. */
export const EXITS = [
  // Their colours mean the same everywhere: kept, done, let go. `keycap`: the key as a menu shows it.
  // Remembering and keeping are two actions (kept things, 19 Dec): P marks the note, which stays where it is, in the
  // Inbox until it is kept; it is the same mark on any note anywhere ("Remember this", "Stop remembering").
  // Kept notes only: an Inbox note is kept first (the owner, 19 Dec: "why would i have the option to keep an inbox item i
  // may delete, as a gem?"), so P on one in the Inbox says so (`exit`).
  { key: 'p', keycap: 'P', status: 'promoted', label: 'Remember', done: 'Marked to remember: it shows on Gems', tint: 'purple', what: 'Marked to remember: it shows on Gems and can come back to you, and stays where it is' },
  // Out of the Inbox into Writing, kept for good (the owner, 19 Dec, of the menus' mockup: "i liked it", “Move to
  // Writing” and “Move to folder in Writing…”). ↵ opens the row, as everywhere.
  { key: 'w', keycap: 'W', status: 'writing', label: 'Move to Writing', done: 'Moved to Writing', tint: 'brown', what: 'Moved to Writing: kept for good, at Writing’s top, out of the Inbox. Links to it still open it' },
  // No key and offered nowhere in the Inbox, which either keeps a note or lets it go to the Bin (the owner, 19 Dec: "if
  // something does not make it past inbox ... its being discarded"). Notes done with before then stay as they are.
  { key: '', keycap: '', status: 'resolved', label: 'Done with it', done: 'Done with', tint: 'green', what: 'Done with it: out of the Inbox, still there with “Show dealt with too”' },
  { key: 'd', keycap: '⌫', status: 'discarded', label: 'Move to the Bin', done: 'Moved to the Bin', tint: 'red', what: 'Into the Bin, where it can come back' }
] as const

/**
 * Take an exit and say so, with the sound and an undo: the one way every list,
 * card and menu does it, so the same action never answers differently. A
 * resolve or discard can be taken back; a promotion has made a gem, which
 * stays. True once it is taken: a cancelled question or a refusal is not.
 */
export async function exit(id: string, status: string, onUndo?: () => void): Promise<boolean> {
  const one = EXITS.find((e) => e.status === status)
  if (status === 'writing') return toWriting([id], null, onUndo)
  // P on a note still in the Inbox: kept first, then remembered. One marked before this rule keeps its way to unmark.
  if (status === 'promoted') {
    const now = await window.api.captures.get(id)
    if (now?.status === 'open' && !now.rememberedAt) return (refuse(KEEP_FIRST), false)
  }
  // Remembered, it stays where it is: nothing flies or folds away, the place it is remembered in nods.
  const result = status === 'promoted' ? await remembering(() => takeExit(id, status)) : status === 'discarded' ? await flying(id, 'away', () => takeExit(id, status)) : await folded([id], status, () => takeExit(id, status), (done) => (done === 'not-open' || (done as SaveResult | null)?.refused ? [id] : []))
  if (result === 'cancelled' || !one) return false
  // P on a note already remembered takes the mark off, as “Stop remembering” does: one key, either way.
  if (status === 'promoted' && result === 'not-open' && (await window.api.captures.get(id))?.rememberedAt) return forget(id, onUndo)
  // Only a capture still in the inbox takes an exit: one already promoted,
  // resolved or let go keeps the one it took.
  if (result === 'not-open' || (result as SaveResult | null)?.refused) return (refuse(NOT_OPEN), false)
  // After the work, so a cancelled question or a refusal makes no false promise.
  // Let go: the Bin's sound.
  if (status === 'discarded') binSound()
  else chime(status === 'promoted' ? 'promote' : 'resolve')
  // Kept as a gem: the question review will test it with is one key away.
  // Kept, and it can be taken back like the other exits: the gem goes, the capture is open again.
  const fresh = status === 'promoted' && recallOffered((await window.api.captures.get(id))?.capturedAt)
  if (status === 'promoted') toast(one.done, typeof result === 'string' ? () => void (expectBack([id]), unpromote(id, result)).then(() => onUndo?.()) : undefined, 'success', typeof result === 'string' && fresh ? { label: 'Add a question', key: 'Q', run: () => void askQuestion(result) } : undefined)
  // Back to exactly the status it had: always open, as exits are taken from there. Out of the Bin by the Bin's own way back.
  else toast(one.done, () => void (expectBack([id]), status === 'discarded' ? haligtree.restore('capture', id) : window.api.captures.save(id, { status: ((result as SaveResult | null)?.was ?? 'open') as 'open' })).then(() => onUndo?.()), 'success', status === 'discarded' ? seeTheBin : undefined)
  return true
}

/** How many of a selection fly at once: the first few on show, so fifty picked are a handful of squares, never a swarm. */
const FLIGHTS = 5
/** Their pictures taken while they are still on screen. The rest on show leave with them, every gap closing in the one move (lib/room.ts). */
const lifts = (ids: string[], home: Home): (() => void)[] => {
  const lands: (() => void)[] = []
  // By a key, nothing flies (`leaving` folds the rows first): the place they went nods as they land.
  if (byKeys()) return [() => void landing(home)?.nod()]
  for (const id of ids.slice(0, 40)) {
    if (lands.length >= FLIGHTS) leaveRoom(id)
    else lands.push(...[lift(id, home) ?? []].flat())
  }
  return lands
}

/**
 * By a key, what is taken out of the Inbox folds out of its list before the write, all of it in one motion (lib/room.ts
 * `leaveRows`), and the write waits for it: the lists are read again once it is out of sight. `becomes`: the state it
 * takes, so a list that keeps that state (Everything, with what is dealt with) keeps the row and folds nothing.
 */
const leavingByKey = (ids: string[], becomes: string): Leaving | null => (byKeys() ? leaveRows(ids.slice(0, 60), becomes) : null)
/** `work` made once what it takes out has folded, by a key; those it left where they were (refused, or asked about) open again. */
async function folded<T>(ids: string[], becomes: string, work: () => Promise<T>, stayed: (result: T) => string[] = () => []): Promise<T> {
  const leaving = leavingByKey(ids, becomes)
  await leaving?.done
  try {
    const result = await work()
    leaving?.stay(stayed(result))
    leaving?.landed()
    return result
  } catch (error) {
    leaving?.back()
    throw error
  }
}

/**
 * Notes moved from the Inbox to Writing, into one of its folders (`folder`, its id) or loose: the one way every button,
 * menu, key and drop does it. Each stays the note it is (its id, its number, its links), kept now, all in one write; one
 * notice says where they went, with Undo, and a single one offers to open it. Only notes still in the Inbox go.
 */
export async function toWriting(ids: string[], folder?: string | null, onUndo?: () => void): Promise<boolean> {
  // Their pictures taken first, while they are still on screen; they fly once they are moved.
  const lands = lifts(ids, 'question')
  const made = await folded(ids, 'filed', () => haligtree.toWriting(ids, folder ?? null), (moved) => ids.filter((id) => !moved.some((one) => one.capture === id)))
  if (!made.length) return (refuse(NOT_OPEN), false)
  for (const land of lands) land()
  chime('move')
  const where = made[0].folder ? quoted(made[0].folder, 40) : 'Writing'
  // From the Inbox, a fleeting note made a permanent one; already kept, it only moved (out of a folder, to Writing's top).
  const kept = made.every((one) => one.status === 'filed')
  toast(made.length === 1 ? `Moved to ${where}${kept ? '' : ', out of the Inbox'}` : `Moved ${num(made.length)} to ${where}${kept ? '' : ', out of the Inbox'}`,
    () => void (expectBack(ids), haligtree.undoWriting(made)).then(() => onUndo?.()), 'success',
    made.length === 1 ? { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', made[0].capture) } : undefined)
  return true
}

/** The switch that lists what has left the Inbox beside what waits, as its label says it: named in the notices that send you to it. */
export const DEALT_TOO = 'Show dealt with too'

/**
 * An exit taken on several captures at once (what is picked, by a key or the selection's menu): each one's own exit,
 * with one sound, one notice that counts them and one Undo for them all. Only those still in the Inbox go; any that
 * stayed are counted in the notice. One alone is `exit`, with its own notice. True once any went.
 */
export async function exitMany(ids: string[], status: string, onUndo?: () => void): Promise<boolean> {
  if (ids.length === 1) return exit(ids[0], status, onUndo)
  if (!ids.length) return false
  const none = (): false => (refuse('Nothing changed: none of the picked captures is still in the Inbox'), false)
  const stayed = (n: number): string => (n ? `. ${num(n)} already dealt with stayed as ${n === 1 ? 'it was' : 'they were'}` : '')
  if (status === 'writing') return toWriting(ids, null, onUndo)
  // The Bin's own way for many: the paper crumples, one notice, one Undo (lib/to-bin.tsx).
  if (status === 'discarded') return !!(await moveToBin(ids.map((id) => ({ type: 'capture' as const, id, status: 'open' })), onUndo))
  if (status === 'resolved') {
    const results = await folded(ids, status, () => window.api.captures.saveMany(ids.map((id) => ({ id, patch: { status } }))), (all) => ids.filter((_, at) => all[at]?.refused))
    // The undo puts back only what this changed, each to the status it had.
    const moved = ids.flatMap((id, at) => (results[at]?.refused ? [] : [{ id, was: (results[at]?.was ?? 'open') as 'open' }]))
    if (!moved.length) return none()
    chime('resolve')
    toast(`Done with ${num(moved.length)}: still there with “${DEALT_TOO}”${stayed(ids.length - moved.length)}`, () => void (expectBack(ids), window.api.captures.saveMany(moved.map((one) => ({ id: one.id, patch: { status: one.was } })))).then(() => onUndo?.()))
    return true
  }
  if (status !== 'promoted') return false
  // Only kept notes are remembered: those still in the Inbox are left as they are, and said.
  const rows = await Promise.all(ids.map((id) => window.api.captures.get(id)))
  const inInbox = ids.filter((_, at) => rows[at]?.status === 'open' && !rows[at]?.rememberedAt)
  if (inInbox.length === ids.length) return (refuse(KEEP_FIRST), false)
  const kept = ids.filter((id) => !inInbox.includes(id))
  // A gem each. One that must be asked something first (who said a quote, what a word means) is left where it is and
  // counted: a run of questions, one after another, is not what one key on fifty asked for.
  const made: { id: string; gem: string }[] = []
  let asks = 0
  await remembering(async () => {
    for (const id of kept) {
      let result: unknown = await haligtree.promote(id)
      // A line of your own beside it is never forced: kept without, as "Keep it without" does for one.
      if (result === 'needs-words') result = await haligtree.promote(id, '', true)
      if (result === 'needs-source' || result === 'needs-meaning') asks += 1
      else if (typeof result === 'string' && result !== 'not-open' && result !== 'needs-words') made.push({ id, gem: result })
    }
  })
  const gone = kept.length - made.length - asks
  if (!made.length && !asks) return none()
  const needs = asks ? `${plural(asks, 'needs', 'need')} a source or a meaning first: open ${asks === 1 ? 'it' : 'each'} and press P` : ''
  if (!made.length) return (refuse(`None marked. ${needs}`), false)
  chime('promote')
  toast(`Marked ${num(made.length)} to remember: they show on Gems${needs ? `. ${needs}` : ''}${stayed(gone)}${inInbox.length ? `. ${plural(inInbox.length, 'note still in the Inbox was', 'notes still in the Inbox were')} left as ${inInbox.length === 1 ? 'it was' : 'they were'}: move them to Writing first` : ''}`, () => void (expectBack(ids), Promise.all(made.map((one) => unpromote(one.id, one.gem)))).then(() => onUndo?.()), 'success')
  return true
}

/** Said when P is pressed on a note still in the Inbox: remembering is for kept notes. */
export const KEEP_FIRST = 'Move it to Writing first (W): a note is remembered once it is kept'

/** Said when an exit is asked of a capture that already took one. */
export const NOT_OPEN = 'It is no longer in the Inbox: put it back there first'

// Captures whose source was asked for while promoting: they had none before,
// and an undone promotion leaves them with none again.
const askedWho = new Set<string>()

/** A promotion taken back: the gem goes, and a source asked for while promoting goes with it. */
export const unpromote = (id: string, gem: string): Promise<boolean> => {
  const forget = askedWho.delete(id)
  return haligtree.unpromote(id, gem, forget)
}

/**
 * Do something that sends a capture somewhere, and show it going there: the
 * picture is taken first, while the capture is still on screen, and flies
 * once the work is done. A cancelled step flies nowhere.
 */
export async function flying<T>(id: string, home: Home | 'away', work: () => Promise<T>): Promise<T> {
  // Discarded: it crumples and flies to the Bin.
  // Made a task, nothing is asked on the way: the fold begins at the press and the square flies once it is made, so a
  // busy redraw of the lists never holds the first motion back (liftNow). Elsewhere a question may come first (who said a
  // quote), so it all waits for the work.
  const made = (result: unknown): boolean => result !== 'cancelled' && result !== 'needs-source' && result !== 'not-open' && result !== null && !(result as SaveResult)?.refused && !(result as { mixed?: string })?.mixed
  // By a key, to the Bin or made a question (nothing is asked on the way): it folds out of its list first, and the
  // place it went nods once it is made. A gem may ask who said it, and a task opens its own, so they lift as before.
  if (byKeys() && (home === 'away' || home === 'question')) {
    const result = await folded([id], home === 'away' ? 'discarded' : 'promoted', work, (done) => (made(done) ? [] : [id]))
    if (home !== 'away' && made(result)) landing(home)?.nod()
    return result
  }
  const land = home === 'away' ? binFlight(id) : home === 'task' ? liftNow(id, home) : lift(id, home)
  const result = await work().catch((error: unknown) => {
    ;(land as Partial<Flight> | undefined)?.drop?.()
    throw error
  })
  if (made(result)) land?.()
  // Not moved: the paper laid over the row goes (or the square fades), and the row is as it was.
  else (land as Partial<Flight> | undefined)?.drop?.()
  return result
}

/**
 * Marking to remember moves nothing (kept things, 19 Dec): the note stays in its list, so no row folds away or flies;
 * once it is marked, the place it is remembered in (Gems in the sidebar) nods.
 */
async function remembering<T>(work: () => Promise<T>): Promise<T> {
  const result = await work()
  if (typeof result === 'string' && !['cancelled', 'not-open', 'needs-source', 'needs-words', 'needs-meaning'].includes(result)) landing('nugget')?.nod()
  return result
}

/**
 * Remembering taken off a note, wherever it is (“Stop remembering”, or P on one already marked): it is a note as it
 * was before, its card with no history gone with the mark. Undo marks it again.
 */
export async function forget(id: string, onUndo?: () => void): Promise<boolean> {
  const done = await unpromote(id, id)
  if (!done) return (refuse('That note is not marked to remember, so nothing changed'), false)
  chime('off')
  toast('No longer remembered: it stays where it is', () => void haligtree.promote(id, '', true).then(() => (chime('undo'), onUndo?.())))
  return true
}

/** “Remember this” or “Stop remembering”, by whether the note is marked: the one line every note's menu shows. */
export const rememberLine = (id: string, marked: boolean): { id: string; label: string; hint: string; keys: string; tint: string; run: () => void } => marked
  ? { id: 'forget', label: 'Stop remembering', hint: 'Off Gems; it stays where it is, as a note', keys: 'P', tint: 'purple', run: () => void forget(id) }
  : { id: 'promoted', label: 'Remember', hint: REMEMBER_HINT, keys: 'P', tint: 'purple', run: () => void exit(id, 'promoted') }

/** Take one. Remembering marks the note and moves it nowhere; the others say where it is now. */
export async function takeExit(id: string, status: string): Promise<unknown> {
  if (status !== 'promoted') return window.api.captures.save(id, { status })
  askedWho.delete(id)
  let result = await haligtree.promote(id)
  // A quote needs who said it: asked here, so the prompt is never a dead end.
  if (result === 'needs-source') {
    // A name already in the words ("…" - Alan Kay, or Alan Kay: "…") is the
    // suggested answer, there to accept or change, never kept unasked.
    const title = (await window.api.captures.get(id))?.label ?? ''
    const guess = /["”']\s*[-—–]\s*([^"“”]{2,60})$/.exec(title)?.[1]?.trim() ?? /^([^:"“]{2,40}):/.exec(title)?.[1]?.trim() ?? ''
    // Not known: "Unattributed" is its source, said once, never asked again.
    // Never a quote at all: a note again (with Undo), and nothing is promoted.
    let notQuote = false
    const said = await ask('Who said it? A quote is kept with its source.', 'e.g. Alan Kay, or a colleague in standup', { field: 'attribution', initial: guess, skip: UNATTRIBUTED, instead: { label: 'Not a quote', run: () => (notQuote = true) }, action: 'Keep the quote' })
    if (notQuote) {
      const was = await window.api.haligtree<{ kind: string; fields: string | null } | null>('notes:kind', 'captures', id, 'note')
      if (was) (chime('retag'), toast('Not a quote: kept as a note of yours', () => void window.api.haligtree('notes:kind:undo', 'captures', id, was)))
      return 'cancelled'
    }
    if (said === null) return 'cancelled'
    const who = said || UNATTRIBUTED
    await haligtree.setCapture(id, 'attribution', who)
    askedWho.add(id)
    result = await haligtree.promote(id)
  }
  // A word is tested on its meaning: asked for here, so its card can be answered.
  if (result === 'needs-meaning') {
    const meaning = await ask(`What does ${quoted((await window.api.captures.get(id))?.label ?? 'it', 60)} mean?`, 'Its meaning, in a line', { action: 'Keep the meaning' })
    if (!meaning) return 'cancelled'
    // Written under the term, in its words, as its meaning is everywhere (kept things, 19 Dec): Words then counts it answered.
    return haligtree.promote(id, meaning)
  }
  if (result !== 'needs-words') return result
  // A line of yours beside the quote, asked for and never forced: Enter on nothing, or Skip, keeps it without one.
  const words = await ask('A line in your own words, beside it. What does it say to you?', 'Why it is worth keeping…', { skip: 'Keep it without', action: 'Keep it with this' })
  return words === null ? 'cancelled' : haligtree.promote(id, words, !words)
}

/**
 * Everything an @ link can point at, in the order the menu groups them: a
 * capture by its kind, then ideas, writing, questions, goals, tasks, the
 * people your quotes are from, and tags. Colours and icons are the ones the
 * sidebar and the kind picker already use, so a link looks like where it goes.
 */
let kinds: Record<string, LinkKind & { group: string }> | null = null
// Made when first asked for, not as this file loads: the kind picker it reads may not have loaded yet.
export const linkKinds = (): Record<string, LinkKind & { group: string }> => (kinds ??= {
  ...Object.fromEntries(KINDS.map((type) => [type.id, { label: type.label, group: type.many, icon: type.icon, color: /text-(\w+)/.exec(type.tint)?.[1] ?? 'gray' }])),
  idea: { label: 'Gem', group: 'Gems', icon: Gem, color: 'pink' },
  question: { label: 'Question', group: 'Questions', icon: Orbit, color: 'gray' },
  goal: { label: 'Goal', group: 'Goals', icon: Flag, color: 'orange' },
  task: { label: 'Task', group: 'Tasks', icon: ListChecks, color: 'green' },
  event: { label: 'Event', group: 'Events', icon: CalendarDays, color: 'blue' },
  day: { label: 'Day', group: 'Journal', icon: Sun, color: 'orange' },
  // Read in the reader, never edited: a link opens it there, on the page you left.
  pdf: { label: 'PDF', group: 'Books and PDFs', icon: FileText, color: 'red' },
  // Added to Media with no note yet: its row in the Bin.
  media: { label: 'File', group: 'From Files, in no note yet', icon: Images, color: 'purple' },
  web: { label: 'Web article', group: 'Web articles', icon: BookOpen, color: 'blue' },
  person: { label: 'Person', group: 'People', icon: UserRound, color: 'blue' },
  // Someone in a work, not the world: a group of their own, each marked with the work they are from.
  character: { label: 'Character', group: 'Characters', icon: VenetianMask, color: 'purple' },
  work: { label: 'Source', group: 'Sources', icon: BookOpen, color: 'brown' },
  tag: { label: 'Tag', group: 'Tags', icon: Tag, color: 'gray' }
})

/** "edited today", "edited 3 days ago": what a note list says to choose by. */
const edited = (at: string | null | undefined): string | undefined => (at ? `edited ${ago(at)}` : undefined)

/** A goal's row wears its own kind's mark: the someday telescope, or the snowflake on ice. */
const goalMarked = (item: { tier: string; goalAt?: string | null; closedHow?: string | null }, one: NoteSuggestion): NoteSuggestion => {
  if ((item.tier as string) !== 'goal' || kindOf(item) === 'dated') return one
  const Mark = KIND_ICON[kindOf(item)]
  return { ...one, icon: <Mark data-goal-mark={kindOf(item)} className="size-4 shrink-0" style={{ color: kindOf(item) === 'iced' ? ICE : `var(--tt-color-text-${linkKinds().goal.color})` }} /> }
}

/** A row of the menu: its kind's icon, in its kind's colour. */
const row = (kind: string, one: Omit<NoteSuggestion, 'kind' | 'icon' | 'group'>): NoteSuggestion => {
  const look = linkKinds()[kind] ?? linkKinds().note
  return { ...one, kind, group: look.group, icon: <look.icon className="size-4 shrink-0" style={{ color: `var(--tt-color-text-${look.color})` }} /> }
}

setLinkKinds({
  kinds: linkKinds,
  // Links made before links kept their kind: a bare id is a capture's (or a gem's or a page's own), all of a note's asked about at once.
  find: (ids) => window.api.haligtree<Record<string, string>>('notes:kinds', ids.filter((id) => !id.includes(':'))),
  // ⌘-click: outside the main window, a new window of its own, for the notes that can have one. In it, a new tab.
  aside: (link) => {
    if (canSplit()) return false
    const [type, id] = link.includes(':') ? [link.slice(0, link.indexOf(':')), link.slice(link.indexOf(':') + 1)] : ['capture', link]
    // Only what a window of its own can hold (lib/apart.tsx): a task, a File, a Source and the rest open in a new tab.
    if (type === 'task' || !smallHolds(type)) return false
    // A bare id opens what a click on it opens (keptAs): a gem's own id, the gem.
    if (type === 'capture') void keptAs(id).then((to) => openApart(to.type, to.id))
    else openApart(type, id)
    return true
  },
  // The lines of a note a link can land on, and one given its lasting name (block-ids.ts).
  lines: async (link) => linesIn(await bodyOf(link)),
  anchor: (link, index, text) => window.api.haligtree<string | null>('notes:anchor', link, index, text),
  // A few with nothing typed, more once a name is being looked for, after the notes.
  loose: async (query) => (await looseFiles(query, query.trim() ? 6 : 3)).map((one) => ({ id: `media:${one.src}`, label: one.label, group: 'From Files, in no note yet', icon: one.icon, fileBlock: blockOf(one) })),
  // `@` and a name no page has, as Capacities makes one: a page of it as a Note, Quote or Term, or as one of your own
  // kinds, a tag you gave properties (property-strip.tsx), its fields there on the new page.
  // In a field that names people (the Week's "People"), a new person and a note, never a quote or a term of the name.
  makeRows: async (name, { people = false } = {}) => {
    const own = people ? [] : Object.keys(await window.api.haligtree<Record<string, unknown[]>>('tags:fields').catch(() => ({}))).sort()
    const group = 'Make a page of a kind'
    const kinds = CAPTURE_TYPES.filter((one) => (people ? ['note'] : ['note', 'quote', 'word']).includes(one.id))
    const person = linkKinds().person
    return [
      ...(people ? [{ id: '', label: name, make: true, makeKind: 'person', group, makeSaid: `New person “${name}”`, icon: <person.icon className="size-4 shrink-0" style={{ color: `var(--tt-color-text-${person.color})` }} /> }] : []),
      ...kinds.map((one) => ({ id: '', label: name, make: true, makeKind: one.id, group, makeSaid: `New ${one.label.toLowerCase()} “${name}”`, icon: <one.icon className="size-4 shrink-0" style={{ color: one.tint }} /> })),
      ...own.slice(0, 6).map((tag) => ({ id: '', label: name, make: true, makeKind: `#${tag}`, group, makeSaid: `New #${tag} “${name}”`, icon: <Tag className="size-4 shrink-0 text-muted-foreground" /> }))
    ]
  },
  makeOf: async (name, kind) => {
    // A person is a page in People, made now (Sources lists them), the link pointing at it.
    if (kind === 'person') {
      if (!(await sources.page('attribution', name).catch(() => null)) && !(await sources.set('attribution', name).catch(() => false))) {
        refuse(`Could not make “${name}”: the book did not take it`)
        return null
      }
      chime('pop')
      toast(`Made a person “${name}”, linked here`, undefined, 'info')
      return { id: `person:${name}`, kind: 'person' }
    }
    const tag = kind.startsWith('#') ? kind.slice(1) : ''
    const body = { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: name }] }, { type: 'paragraph', content: tag ? [{ type: 'text', text: `#${tag}` }] : [] }] }
    try {
      const id = await window.api.captures.create({ kind: tag ? 'note' : kind, title: name, body })
      chime('pop')
      toast(`Made ${tag ? `a #${tag} page` : `a ${kindById(kind).label.toLowerCase()}`} “${name}”, linked here`, undefined, 'info')
      return { id, kind: tag ? 'note' : kind }
    } catch {
      refuse(`Could not make “${name}”: the book did not take it`)
      return null
    }
  }
})

/** What a link points at, as stored: a capture's body, or a gem's or a question's. */
async function bodyOf(link: string): Promise<unknown> {
  if (/^(pdf|web):/.test(link)) return null
  const [type, id] = link.includes(':') ? [link.slice(0, link.indexOf(':')), link.slice(link.indexOf(':') + 1)] : ['capture', link]
  // A bare id with no capture is a gem's or a page's own (keptAs).
  return type === 'capture' ? ((await window.api.captures.get(id)) ?? (await haligtree.item(id)))?.body : (await haligtree.item(id))?.body
}

/**
 * A note renamed: the main process wrote every link to it again, once the new
 * name rested (renames.ts). Said once, here, with one Undo that puts the links
 * back as they were. Once per window, wherever this file is loaded.
 */
if (typeof window !== 'undefined' && !(window as { linksRenamedHeard?: boolean }).linksRenamedHeard) {
  ;(window as { linksRenamedHeard?: boolean }).linksRenamedHeard = true
  window.addEventListener('haligtree:links-renamed', (event) => {
    const { token, count, to } = (event as CustomEvent<{ token: string; count: number; from: string; to: string }>).detail
    chime('settled')
    toast(`${count === 1 ? 'The link' : `${num(count)} links`} to it now ${count === 1 ? 'says' : 'say'} ${quoted(to, 60)}`, () =>
      void window.api.haligtree<number>('links:rename:undo', token).then((back) => chime(back ? 'back' : 'nope')))
  })
}

/**
 * The lists every look-up reads whatever the name: open tasks, and once something is typed (the open menu stays
 * short) who quotes are from, characters and tags.
 */
const fresh = (typed: boolean) => Promise.all([
  haligtree.tasks().catch(() => []),
  // Everyone and everything Sources lists, a person named with nothing kept from them yet too ("Andrew Ng", 13 Dec: @
  // in the Week's People field never found him), never only the names on notes.
  typed ? sources.list().catch(() => []) : [],
  typed ? sources.characters().catch(() => []) : [],
  typed ? readTags().catch(() => []) : []
])
/**
 * The same, read once for a burst of look-ups: a note opening resolves each of its links that has only a name, and
 * every one of them read all four lists again (a note of 50 such links asked main 350 things as it opened, 50 of
 * them a search through every note's words). Shared while the read is under way, let go when it lands, so the next
 * burst reads afresh.
 */
let shared: ReturnType<typeof fresh> | null = null
const sharedLists = (): ReturnType<typeof fresh> => (shared ??= fresh(true).finally(() => (shared = null)))

/**
 * A note's row named as it was found. Its own name holding what was typed: that name. Else found by one of its other
 * names (Aliases, note-extras.tsx; "SPQR" for "Roman Empire"): that name on the row with the note's own after it,
 * and the link says it, as an alias link does in Obsidian (renames.ts keeps it when the note is renamed).
 */
const byName = (name: string | null | undefined, aliases: string | null | undefined, words: string): { label: string; detail?: string } => {
  const own = shownName(name ?? '') || 'New note'
  if (!words || !aliases || own.toLowerCase().includes(words)) return { label: own }
  let list: unknown = null
  try {
    list = JSON.parse(aliases)
  } catch {
    return { label: own }
  }
  const others = Array.isArray(list) ? list.map(String).filter((one) => one.toLowerCase().includes(words)) : []
  const other = others.find((one) => one.toLowerCase().startsWith(words)) ?? others[0]
  return other ? { label: other, detail: own } : { label: own }
}

/** What `@` offers in any editor that can link captures. */
/** `exact`: only a note of just that name is wanted (a link resolved as a note opens), so nothing is forgiven. */
export async function findCaptures(query: string, { exact = false }: { exact?: boolean } = {}): Promise<NoteSuggestion[]> {
  const words = query.trim().toLowerCase()
  // What does not depend on the name asked (tasks, people, characters, tags), shared by every look-up of one burst.
  const lists = exact && words ? sharedLists() : fresh(!!words)
  // Notes, pages and files of that name in one ask (it was three, each a wait on main for every link of a note as
  // it opened). Files only once something is typed, as the names and tags are; a link finding the PDF or article
  // of its name has those alone looked through, never every note's words.
  const [{ captures, items, files }, [tasks, people, cast, tags]] = await Promise.all([window.api.captures.named(query, exact), lists])
  // Spelt right, nothing: a slip of the keys still finds it ("tolkein", "hamelt"), forgiven as ⌘K and the slash menu
  // forgive one, by name, among every note and page; only then, so a right spelling never lists near ones.
  // Never for an exact name: every note's name read and forgiven, per link, made a note of unresolved links slow to open.
  if (!exact && words.length >= 3 && !captures.length && !items.length) {
    // Gems and questions are notes, among these (kept things, 19 Dec).
    const notes = await window.api.captures.list().catch(() => [])
    captures.push(...notes.filter((one) => one.status !== 'discarded' && one.label && forgives(words, one.label)).slice(0, 6))
  }
  const rows = [
    // A quiet word to choose by: when it was last written in.
    ...captures.map((capture) => row(capture.kind in linkKinds() ? capture.kind : 'note', { id: capture.id, ...byName(capture.label, capture.aliases, words), key: captureKey(capture.number), hint: edited(capture.editedAt ?? capture.capturedAt) })),
    // A gem's or question's link carries its tier, so a click knows where to go.
    ...items.map((item) => goalMarked(item, row(item.tier, { id: `${item.tier}:${item.id}`, ...byName(item.title, item.aliases, words), hint: edited(item.updatedAt) }))),
    // Open ones first, as the list already has them.
    ...tasks.filter((task) => task.title.toLowerCase().includes(words)).slice(0, 4)
      .map((task) => row('task', { id: `task:${task.id}`, label: shownName(task.title ?? '') || 'New note', key: `T-${task.number}` })),
    // A PDF by its address alone (search's id adds the name it came under after a bar, which a link cannot hold); an article by its link.
    ...files.slice(0, 4).map((file) => row(file.type, { id: `${file.type}:${file.type === 'pdf' ? file.id.split('|')[0] : file.id}`, label: file.label || 'New note' })),
    // Who your quotes are from, and the people you named: a link opens their page, by any part of their name.
    ...people.filter((one) => one.field === 'attribution' && !one.work && !cast.some((them) => them.name.toLowerCase() === one.name.toLowerCase()) && one.name.toLowerCase().includes(words)).slice(0, 3)
      .map(({ name }) => ({ ...row('person', { id: `person:${name}`, label: name }), icon: <Avatar name={name} size={16} /> })),
    // The works they come from (a book, a film): a link opens its page among the sources.
    ...people.filter((one) => one.field === 'medium' && one.name.toLowerCase().includes(words)).slice(0, 3).map(({ name }) => row('work', { id: `work:${name}`, label: name })),
    // Someone in a work, the work beside their name ("Paul Atreides · Dune"): a link opens their page.
    ...cast.filter((one) => one.name.toLowerCase().includes(words) || one.work.toLowerCase().includes(words)).slice(0, 3)
      .map((one) => ({ ...row('character', { id: `character:${one.name}`, label: one.name, detail: one.work }), icon: <Avatar name={one.name} size={16} /> })),
    ...tags.filter(({ tag }) => tag.includes(words.replace(/^#/, ''))).slice(0, 3).map(({ tag, color }) => ({ ...row('tag', { id: `tag:${tag}`, label: `#${tag}` }), icon: <TagIcon tag={tag} color={color} /> }))
  ]
  const order = Object.keys(linkKinds())
  // Within a kind, a name that starts with what was typed, then one with a word that does, then the rest ("ray": "raycast notes" before "Copy, paste, pray").
  const fit = (label: string): number => {
    const name = label.toLowerCase().replace(/^#/, '')
    return !words || name.startsWith(words) ? 0 : name.split(/[^\p{L}\p{N}]+/u).some((one) => one.startsWith(words)) ? 1 : 2
  }
  return rows.sort((a, b) => order.indexOf(a.kind!) - order.indexOf(b.kind!) || fit(a.label) - fit(b.label))
}

/** The headings in what an @ link points at, for `@Note#` to offer. */
export async function findHeadings(link: string): Promise<string[]> {
  // A PDF or a kept article has no headings a link can land on.
  if (/^(pdf|web):/.test(link)) return []
  const [type, id] = link.includes(':') ? link.split(':') : ['capture', link]
  // A bare id with no capture is a gem's or a page's own (keptAs).
  const body = type === 'capture' ? ((await window.api.captures.get(id)) ?? (await haligtree.item(id)))?.body : (await haligtree.item(id))?.body
  return headingsIn(body as JSONContent | string | null)
}

/**
 * Follow an @ link: a note's id alone (a gem's and a question's too), or `nugget:` and a card's or goal's id.
 * A link to a heading lands on it, in the note already open if it is.
 */
/** `beside`: open it in a pane beside the one named (the pane the click came from), or in a new tab if ⌘-clicked. */
export const follow = (link: string, open: (type: string, id: string) => void, heading?: string, beside?: { from: string | null }): void => {
  // Found by a link, for the usage counts, and as a step of "How I got here".
  via('link')
  followedLink()
  const [type, id] = link.includes(':') ? [link.slice(0, link.indexOf(':')), link.slice(link.indexOf(':') + 1)] : ['capture', link]
  // ⌥-clicked: to the side. ⌘-clicked: a new tab, as everywhere. Read now, from the click, before a capture's lookup waits.
  const how = canSplit() ? (beside ? (takeClick() === 'tab' ? 'tab' : 'aside') : takeClick()) : null
  const side = how === 'aside'
  const aside = (kind: string, at: string): void => openAside(kind, at, beside?.from)
  const go = side ? aside : how === 'tab' ? openNewTab : open
  // A person has a page of their own in People: made now if the link came before it, so it never opens empty.
  if (type === 'person' || type === 'character') void sources.page('attribution', id).then((page) => void (page || sources.set('attribution', id)))
  // A person or a tag is a place in the main window, not a note: their page in People, or the tag's page.
  // A PDF or a kept article opens in the reader there, wherever the link is.
  if (type === 'work') void sources.page('medium', id).then((page) => void (page || sources.set('medium', id)))
  if (type === 'person' || type === 'character' || type === 'work' || type === 'tag' || type === 'pdf' || type === 'web') return side ? aside(type, id) : how === 'tab' ? openNewTab(type, id) : openReader(type, id)
  if (type === 'capture') return void keptAs(id).then((to) => {
    go(to.type, to.id)
    if (heading) headingIn(to.type, to.id, heading)
  })
  // `nugget:` is the word a link names a card or a goal by: opened as what it is.
  if (type === 'nugget') return void haligtree.item(id).then((item) => {
    const as = item ? keptType(item) : 'card'
    go(as, id)
    if (heading) headingIn(as, id, heading)
  })
  go(type, id)
  if (heading) headingIn(type, id, heading)
}

/**
 * Where a link to a capture lands: a capture turned into a page, a gem, a goal
 * or a question is that now, and its link opens what it became, not the old
 * capture filed in the Inbox. Any other capture opens as itself.
 */
export const keptAs = async (id: string): Promise<{ type: string; id: string }> => {
  const capture = await window.api.captures.get(id)
  // No capture: a gem's or a page's own id, written with no kind in front (older links, and pages written outside
  // the app). It opens that gem or page, never an Inbox note that is not there (the Inbox then showed nothing while
  // the tab named the gem).
  if (!capture) {
    const item = await haligtree.item(id).catch(() => null)
    return item ? { type: keptType(item), id } : { type: 'capture', id }
  }
  if (capture.status !== 'promoted') return { type: 'capture', id }
  const { became } = await haligtree.lineage(id)
  const made = became.find((one) => ['goal', 'card'].includes(one.type))
  return made ? { type: made.type, id: made.id } : { type: 'capture', id }
}

/** Land on a heading in a note just opened, by the editor id every view gives it. */
export const headingIn = (type: string, id: string, heading: string): void =>
  showHeading(`${type === 'capture' || type === 'task' || type === 'day' ? type : 'item'}-${id}`, heading)
