import type { Editor } from '@tiptap/core'
import { chime } from '@/lib/sound'
import { call, haligtree } from '@/lib/haligtree'
import { makeTask } from '@/lib/tasks'
import { comboOf } from '@/lib/keys'
import { liftFrom } from '@/lib/fly-home'
import { writeMeaning } from '@/lib/notes'
import { blockWords, wordsBetween } from '@/lib/words-between'
import { refuse, toast, whyFailed } from './ui'
import { markKept, type Spot } from '@/extensions/kept'
import { sortOut } from '../../../../main/day-lines'
import { isProse, saidBy } from '../../../../main/import'

/**
 * Keep picked words at once: the selection bar's “Keep” (a Note, a Quote or a Term, or to the Inbox), ⌃⌘C, ⌃⌘I and ⌘↵,
 * Writing help's pulled line, a session's logged thought. No card asks for them in other words first (the owner, 17
 * Dec, on the rewording card: "Cut it"); they can be reworded later on the thing's own page.
 *
 * Kept things (the owner, 19 Dec): everything kept is a note, and kind is the only difference. A Note, a Quote and a
 * Term are kept one way (`keepAsNote`): a note of that kind in the book's Passages folder, linked back to where it was
 * picked; marked Remember (what a gem is) when the Remember switch is on. The Inbox is a place, not a kind: words sent
 * there are sorted later.
 */

/** What the words are kept as: a note of a kind (in Passages), or a capture to sort later (in the Inbox). */
export type Kind = 'capture' | 'note' | 'quote' | 'term'
export type Origin = { captureId?: string; attribution?: string | null; from?: string; onLifted?: (id: string) => void; said?: string
  /** Quick capture's note not yet kept: lines made tasks leave it, rather than staying as checklist lines and being kept twice. */
  takeOut?: boolean }

/** The “Keep” menu's Remember switch: whether a Note, Quote or Term kept is marked to remember. Kept as last set. */
const REMEMBER = 'haligtree.keepRemembers'
export const remembers = (): boolean => localStorage.getItem(REMEMBER) === '1'
export const setRemembers = (on: boolean): void => localStorage.setItem(REMEMBER, on ? '1' : '0')

/** How each shape is said in the notice: "A task in your Inbox". */
const SHAPE_SAID: Record<string, string> = { link: 'a link ', quote: 'a quote ', word: 'a term ', note: '' }

/**
 * A line's kind from its shape alone (main/day-lines.ts `sortOut`, the reader quick capture's paste sorting uses), and
 * a checkbox line in the note a task whatever its words. Prose (main/import.ts `isProse`) is always a note.
 */
function shapeOf(words: string, at?: Spot | null): string {
  if (at && !at.editor.isDestroyed) {
    try {
      const $at = at.editor.state.doc.resolve(at.from)
      for (let depth = $at.depth; depth > 0; depth--) if ($at.node(depth).type.name === 'taskItem') return 'todo'
    } catch {
      // The note changed under it: read from the words alone.
    }
  }
  if (words.includes('\n') || isProse(words)) return 'note'
  const kind = sortOut(words)[0]?.kind
  return kind === 'task' ? 'todo' : kind === 'saying' ? 'quote' : kind === 'link' || kind === 'word' ? kind : 'note'
}

/**
 * What has already been lifted, by kind and words, so the same words twice
 * say so instead of making a duplicate. For this session only.
 */
const lifted = new Set<string>()
export const once = (kind: Kind | 'task', text: string): boolean => {
  const key = `${kind}\n${text}`
  if (!lifted.has(key)) return !!lifted.add(key)
  refuse({ capture: 'Already in your Inbox', note: 'Already kept', quote: 'Already kept as a quote', term: 'Already kept as a term', task: 'Already a task' }[kind], 'info')
  return false
}
const forget = (kind: Kind, text: string): void => void lifted.delete(`${kind}\n${text}`)

/**
 * Keep the words: in the Inbox (`capture`), or as a Note, Quote or Term in Passages (`keepAsNote`), marked Remember when
 * `remember` (the menu's switch, as last set). Linked back to the note they came from, shown going home from `from` (the
 * button pressed, when there is one). The words in the note (`at`) stay, marked as kept (extensions/kept.ts).
 * False when nothing was kept.
 */
export async function keep(kind: Kind, text: string, origin: Origin, from?: HTMLElement | null, at?: Spot | null, remember = remembers()): Promise<boolean> {
  const words = text.trim()
  if (!words) return (refuse('Nothing to keep yet: write a few words first'), false)
  if (kind === 'term' && words.length > 80) return (refuse('A term is a word or a short name: pick fewer words'), false)
  if (!once(kind, words)) return false
  if (kind !== 'capture') return keepAsNote(kind, words, origin, from, at, remember)
  const land = liftFrom(from ?? null, 'capture')
  try {
    // What the line is, from its own shape, as quick capture reads it: a checkbox line a task, a bare link a link,
    // words in quote marks or with who said them a quote, a lone word a term (owner 28 Nov: a ticked-box line
    // "write blogs about haligtree vs obsidian" became an Inbox note, not a task). A paragraph stays a note.
    const shape = shapeOf(words, at)
    // A task line is a task, made as the selection's “Task” makes one (selection-actions.tsx): kept in Tasks, never left
    // in the Inbox as a note of the task kind (the owner, 19 Dec: "not even sure why i tasks in inbox").
    if (shape === 'todo') {
      let unmark: (() => void) | null = null
      const made = await makeTask({ text: words, origin: origin.captureId }, at ? 'Added to your tasks; the line is marked in your note' : 'Added to your tasks',
        { onUndo: () => (unmark?.(), forget(kind, words)) })
      if (!made) return (forget(kind, words), false)
      land?.()
      unmark = markKept(at, 'task', made.id)
      return true
    }
    // One sound: a task's is makeTask's own, so the send is heard only for what goes to the Inbox.
    chime('send')
    const id = await window.api.captures.create({ body: words, ...(shape !== 'note' ? { kind: shape as never } : {}), ...(origin.from ? { origin: origin.from } : {}) })
    // From a note not saved yet: it is linked back once that note is.
    if (!origin.from) origin.onLifted?.(id)
    land?.()
    const unmark = markKept(at, 'capture', id)
    const as = SHAPE_SAID[shape]
    toast(origin.said ?? (unmark ? `${as}in your Inbox; the line is marked in your note` : origin.from ? `${as}in your Inbox, linked back to here` : `${as}in your Inbox, linked once this note is saved`).replace(/^./, (one) => one.toUpperCase()),
      () => (unmark?.(), void haligtree.unlift('capture', id).then(() => forget(kind, words))),
      'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) })
    return true
  } catch (error) {
    forget(kind, words)
    refuse(`Not kept: ${whyFailed(error)}`, 'error')
    return false
  }
}

/** How a kind is said in its notice. */
const KIND_SAID: Record<Exclude<Kind, 'capture'>, string> = { note: 'a note', quote: 'a quote', term: 'a term' }

/**
 * The one way a Note, a Quote or a Term is kept: a note of that kind in the Passages folder (main's `gem:from`), linked
 * back to the note it was picked in, marked Remember when `remember`. A quote keeps who said it, read off the line
 * ("— Marcus Aurelius", "said Tom") or else the note's own source; a term fetches its meaning into its "Meaning or
 * answer". The words stay in the note, marked as kept, their mark opening what was made.
 */
async function keepAsNote(kind: Exclude<Kind, 'capture'>, words: string, origin: Origin, from: HTMLElement | null | undefined, at: Spot | null | undefined, remember: boolean): Promise<boolean> {
  // A remembered note lands on Gems in the sidebar (its place is named 'nugget', fly-home.ts); else in Writing, which
  // holds Passages.
  const land = liftFrom(from ?? null, remember ? 'nugget' : 'files')
  try {
    // The words exactly as they stand in the note: what finds them there again.
    let passage: string | null = null
    try {
      passage = at && at.to > at.from ? wordsBetween(at.editor.state.doc, at.from, at.to).trim() : null
    } catch {
      // The note changed under it: the passage keeps its own words only.
    }
    const said = kind === 'quote' ? saidBy(words) : null
    const body = kind === 'term' ? words.replace(/\s+/g, ' ') : said?.said ? words.slice(0, said.from).trim().replace(/^[“"']|[”"']$/g, '').trim() : kind === 'quote' ? words.replace(/^[“"']|[”"']$/g, '').trim() : words
    const who = said?.said ? said.who : undefined
    const id = await haligtree.gemFrom(body, { captureId: origin.captureId, attribution: who ?? origin.attribution, ...(said?.said && said.where ? { medium: said.where } : {}),
      passage: passage || words, kind: kind === 'term' ? 'word' : kind, remember })
    chime('promote')
    land?.()
    const unmark = markKept(at, 'capture', id)
    // A term's meaning from the dictionary when it has one, into its "Meaning or answer", where every term's lives.
    const meaning = kind === 'term'
      ? await call<{ found?: { definition: string } } | null>('define', body).then((answer) => (answer && 'found' in answer ? answer.found : null)).catch(() => null)
      : null
    if (meaning) await writeMeaning(id, meaning.definition, null)
    const what = kind === 'quote' && (who ?? origin.attribution) ? `a quote by ${who ?? origin.attribution}` : kind === 'term' && meaning ? 'a term, with its meaning' : KIND_SAID[kind]
    toast(`Kept as ${what} in Passages${remember ? ', marked to remember' : ''}${unmark ? '; the line is marked in your note' : ''}`,
      () => (unmark?.(), void haligtree.unlift('capture', id).then(() => forget(kind, words))),
      'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) }, { type: 'capture', id, title: body })
    return true
  } catch (error) {
    forget(kind, words)
    refuse(`Not kept: ${whyFailed(error)}`, 'error')
    return false
  }
}

/** The selected words kept as they are, at once. */
export function keepPicked(kind: Kind, editor: Editor, origin: Origin, remember?: boolean): void {
  const { from, to } = editor.state.selection
  const text = wordsBetween(editor.state.doc, from, to).trim()
  if (text) void keep(kind, text, origin, null, { editor, from, to }, remember)
}

// --- keys ----------------------------------------------------------------------

/** Each editor showing the selection bar, with what its words would be lifted out of. */
const hosts = new Map<Editor, Origin>()
export const host = (editor: Editor, origin: Origin): void => {
  hosts.set(editor, origin)
  for (const one of hosts.keys()) if (one.isDestroyed) hosts.delete(one)
}
/** What words picked in this editor are lifted out of, for a way in that is not its bar (the right click's Writing help). */
export const originOf = (editor: Editor): Origin => hosts.get(editor) ?? {}

/**
 * ⌘↵ and ⌃⌘C on selected words send them to the Inbox; ⌃⌘I keeps them as a Note marked Remember (what a gem is),
 * whatever the menu's switch says. Taken before the window's own keys, so the box neither sends its note nor hides.
 */
function onKey(event: KeyboardEvent): void {
  const combo = comboOf(event)
  if (combo !== '⌘↵' && combo !== '⌃⌘C' && combo !== '⌃⌘I') return
  const target = event.target as HTMLElement | null
  const dom = target?.closest?.('.ProseMirror')
  const editor = dom && [...hosts.keys()].find((one) => !one.isDestroyed && one.view.dom === dom)
  if (!editor || editor.state.selection.empty) return
  const origin = hosts.get(editor)!
  if (combo === '⌘↵') {
    // In the box, ⌘↵ on the whole note still sends the note.
    const box = !/[?&](view|note|drawing)=/.test(location.search)
    const { from, to } = editor.state.selection
    if (box && wordsBetween(editor.state.doc, from, to).trim() === blockWords(editor.state.doc).trim()) return
  }
  event.preventDefault()
  event.stopImmediatePropagation()
  if (combo === '⌃⌘I') keepPicked('note', editor, origin, true)
  else keepPicked('capture', editor, origin)
}
addEventListener('keydown', onKey, true)
