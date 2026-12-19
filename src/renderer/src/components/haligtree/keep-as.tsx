import type { Editor } from '@tiptap/core'
import { chime } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { makeTask } from '@/lib/tasks'
import { comboOf } from '@/lib/keys'
import { liftFrom } from '@/lib/fly-home'
import { refuse, toast, whyFailed } from './ui'
import { markKept, type Spot } from '@/extensions/kept'
import { sortOut } from '../../../../main/day-lines'
import { isProse } from '../../../../main/import'

/**
 * Keep picked words as a capture or a gem, at once: “Keep as…” on the selection bar, ⌃⌘C and ⌃⌘I, a session's logged
 * thought. No card asks for them in other words first (the owner, 17 Dec, on the rewording card: "Cut it"); they can
 * be reworded later on the thing's own page.
 */

/** What the words are kept as: a note in the Inbox, or a gem (a passage marked to remember). */
export type Kind = 'capture' | 'gem'
export type Origin = { captureId?: string; attribution?: string | null; from?: string; onLifted?: (id: string) => void; said?: string
  /** Quick capture's note not yet kept: lines made tasks leave it, rather than staying as checklist lines and being kept twice. */
  takeOut?: boolean }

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
  refuse({ capture: 'Already in your Inbox', gem: 'Already a gem', task: 'Already a task' }[kind], 'info')
  return false
}
const forget = (kind: Kind, text: string): void => void lifted.delete(`${kind}\n${text}`)

/**
 * Keep the words as a capture or a gem, linked back to the note they came
 * from, and show them going home from `from` (the button pressed, when there is one).
 * The words in the note (`at`) stay, marked as kept (extensions/kept.ts).
 * False when nothing was kept.
 */
export async function keep(kind: Kind, text: string, origin: Origin, from?: HTMLElement | null, at?: Spot | null): Promise<boolean> {
  const words = text.trim()
  if (!words) return (refuse('Nothing to keep yet: write a few words first'), false)
  if (!once(kind, words)) return false
  // A gem lands on Gems in the sidebar (its place is named 'nugget', fly-home.ts).
  const land = liftFrom(from ?? null, kind === 'gem' ? 'nugget' : kind)
  try {
    if (kind === 'capture') {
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
    }
    // The words exactly as they stand in the note: the gem's card shows them and finds them there.
    let passage: string | null = null
    try {
      passage = at && at.to > at.from ? at.editor.state.doc.textBetween(at.from, at.to, '\n').trim() : null
    } catch {
      // The note changed under it: the gem keeps its own words only.
    }
    const id = await haligtree.gemFrom(words, { captureId: origin.captureId, attribution: origin.attribution, passage: passage || words })
    chime('promote')
    land?.()
    // The words stay in the note, marked as kept, their mark opening the gem.
    const unmark = markKept(at, 'capture', id)
    // One line, so the notice stays clear of the note.
    // A passage: a note of its own in Passages, marked to remember, opened as the note it is (kept things).
    toast(unmark ? 'Kept as a passage; the line is marked in your note' : 'Kept as a passage',
      () => (unmark?.(), void haligtree.unlift('capture', id).then(() => forget(kind, words))),
      'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) }, { type: 'capture', id, title: words })
    return true
  } catch (error) {
    forget(kind, words)
    refuse(`Not kept: ${whyFailed(error)}`, 'error')
    return false
  }
}

/** The selected words kept as they are, at once. */
export function keepPicked(kind: Kind, editor: Editor, origin: Origin): void {
  const { from, to } = editor.state.selection
  const text = editor.state.doc.textBetween(from, to, '\n').trim()
  if (text) void keep(kind, text, origin, null, { editor, from, to })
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
 * ⌃⌘C and ⌃⌘I on selected words keep them as a capture or a gem; ⌘↵ keeps
 * them as a capture. Taken before the window's own keys, so the box neither
 * sends its note nor hides.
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
    if (box && editor.state.doc.textBetween(from, to, '\n').trim() === editor.state.doc.textContent.trim()) return
  }
  event.preventDefault()
  event.stopImmediatePropagation()
  keepPicked(combo === '⌃⌘I' ? 'gem' : 'capture', editor, origin)
}
addEventListener('keydown', onKey, true)
