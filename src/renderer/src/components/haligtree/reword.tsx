import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import type { Editor } from '@tiptap/core'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { comboOf } from '@/lib/keys'
import { EASE, shift, still, usePop } from '@/lib/motion'
import { liftFrom } from '@/lib/fly-home'
import { Kbd, refuse, toast, whyFailed } from './ui'
import { markKept, type Spot } from '@/extensions/kept'
import { Gem, Inbox } from '@/components/ui/icons'
import { num } from '../../../../main/dates'
import { sortOut } from '../../../../main/day-lines'
import { isProse } from '../../../../main/import'

/**
 * Reword before it is kept: selected words are rarely exactly the thought, so
 * Capture or Idea on the selection bar opens a small card by the words, filled
 * with them, to trim or rephrase before they go. Nothing waits on it: the note
 * still scrolls and takes typing behind it, a click elsewhere tucks it into a
 * stack in the corner with its words kept, and several can wait there at once.
 */

export type Kind = 'capture' | 'nugget'
export type Origin = { captureId?: string; attribution?: string | null; from?: string; onLifted?: (id: string) => void; said?: string
  /** Quick capture's note not yet kept: lines made tasks leave it, rather than staying as checklist lines and being kept twice. */
  takeOut?: boolean }

const KINDS: Record<Kind, { label: string; icon: typeof Gem; hue: string; home: 'capture' | 'nugget' }> = {
  capture: { label: 'Capture', icon: Inbox, hue: 'var(--tt-color-text-blue)', home: 'capture' },
  nugget: { label: 'Gem', icon: Gem, hue: 'var(--tt-color-text-purple)', home: 'nugget' }
}

// --- keeping it ----------------------------------------------------------------

/** How each shape is said in the notice: "A task in your Inbox". */
const SHAPE_SAID: Record<string, string> = { todo: 'a task ', link: 'a link ', quote: 'a quote ', word: 'a term ', note: '' }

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
  refuse({ capture: 'Already in your Inbox', nugget: 'Already a gem', task: 'Already a task' }[kind], 'info')
  return false
}
const forget = (kind: Kind, text: string): void => void lifted.delete(`${kind}\n${text}`)

/**
 * Keep the words as a capture or an idea, linked back to the note they came
 * from, and show them going home from `from` (the card, when there is one).
 * The words in the note (`at`) stay, marked as kept (extensions/kept.ts).
 * False when nothing was kept, so a card can come back with its words.
 */
export async function keep(kind: Kind, text: string, question: string, origin: Origin, from?: HTMLElement | null, at?: Spot | null): Promise<boolean> {
  const words = text.trim()
  if (!words) return (refuse('Nothing to keep yet: write a few words first'), false)
  if (!once(kind, words)) return false
  // The picture is taken now, while the card is still on screen.
  const land = liftFrom(from ?? null, KINDS[kind].home)
  try {
    if (kind === 'capture') {
      chime('send')
      // What the line is, from its own shape, as quick capture reads it: a checkbox line a task, a bare link a link,
      // words in quote marks or with who said them a quote, a lone word a term (owner 28 Nov: a ticked-box line
      // "write blogs about haligtree vs obsidian" became an Inbox note, not a task). A paragraph stays a note.
      const shape = shapeOf(words, at)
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
    // Only what can cross to the main process: not the callbacks.
    // The words exactly as they stand in the note, however they were reworded: its card shows them and finds them there.
    let passage: string | null = null
    try {
      passage = at && at.to > at.from ? at.editor.state.doc.textBetween(at.from, at.to, '\n').trim() : null
    } catch {
      // The note changed under it: the gem keeps its own words only.
    }
    const id = await haligtree.gemFrom(words, { captureId: origin.captureId, attribution: origin.attribution, passage: passage || words })
    const asked = question.trim()
    if (asked) await haligtree.saveItem(id, { prompt: asked })
    chime('promote')
    land?.()
    // The words stay in the note, marked as kept, their mark opening the gem.
    const unmark = markKept(at, 'nugget', id)
    // One line, so the notice stays clear of the note.
    toast(unmark ? (asked ? 'Kept as a gem, with its question; the line is marked' : 'Kept as a gem; the line is marked in your note') : asked ? 'Kept as a gem, with its question for review' : 'Kept as a gem',
      () => (unmark?.(), void haligtree.unlift('nugget', id).then(() => forget(kind, words))),
      'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('nugget', id) }, { type: 'nugget', id, title: words })
    return true
  } catch (error) {
    forget(kind, words)
    refuse(`Not kept: ${whyFailed(error)}`, 'error')
    return false
  }
}

// --- the cards in flight ---------------------------------------------------------

type Draft = {
  key: string
  kind: Kind
  text: string
  question: string
  /** The words as they were selected: put away unchanged, nothing is lost. */
  first: string
  origin: Origin
  /** Where it opened, while it sits by the words; null once in the corner. */
  anchor: { editor: Editor; from: number; to: number } | null
  /** A long selection with headings in it: each heading's part, which can be kept apart, one capture each. */
  parts?: { from: number; to: number; text: string }[]
  open: boolean
}

let drafts: Draft[] = []
/**
 * Where each card's words are in its note, kept up as the note changes (the
 * card can wait in the corner while you write on), so saving marks exactly
 * them. By the card's key; not remembered past a reload.
 */
const spots = new Map<string, Spot & { stop: () => void }>()
const follow = (key: string, editor: Editor, from: number, to: number): void => {
  const spot = { editor, from, to, stop: () => {} }
  const move = ({ transaction }: { transaction: { docChanged: boolean; mapping: { map: (pos: number, assoc?: number) => number } } }): void => {
    if (!transaction.docChanged) return
    spot.from = transaction.mapping.map(spot.from, 1)
    spot.to = Math.max(spot.from, transaction.mapping.map(spot.to, -1))
  }
  editor.on('transaction', move)
  spot.stop = () => void editor.off('transaction', move)
  spots.set(key, spot)
}
const unfollow = (key: string): void => (spots.get(key)?.stop(), void spots.delete(key))
const told = new Set<() => void>()
// Kept per window, so a window closed or reloaded with cards waiting finds them again.
const STORE = `reword:${location.search}`
const set = (next: Draft[]): void => {
  drafts = next
  told.forEach((tell) => tell())
  try {
    if (next.length) localStorage.setItem(STORE, JSON.stringify(next.map(({ anchor: _, origin: { onLifted: __, ...origin }, ...rest }) => ({ ...rest, origin, open: false }))))
    else localStorage.removeItem(STORE)
  } catch { /* nothing to remember them in: they stay for this session */ }
}
const change = (key: string, patch: Partial<Draft>): void => set(drafts.map((one) => (one.key === key ? { ...one, ...patch } : one)))
/**
 * The words a card opened on stop being selected once it leaves them: left
 * selected, the editor selects them again as you click back in, and the next
 * key typed would replace them. With `back`, the caret returns to the note,
 * after the words, as from a card closed by its keys.
 */
const release = (draft: Draft, back = false): void => {
  const at = draft.anchor
  if (!at || at.editor.isDestroyed) return
  const { from, to } = at.editor.state.selection
  if (from !== at.from || to !== at.to) return
  if (back) at.editor.chain().focus().setTextSelection(to).run()
  else at.editor.commands.setTextSelection(to)
}
/** Every open card goes to the corner, words and all. */
const tuckAll = (): void => {
  if (!drafts.some((one) => one.open || one.anchor)) return
  drafts.forEach((one) => release(one))
  set(drafts.map((one) => ({ ...one, open: false, anchor: null })))
}
/** Put away: unchanged words are still in the note, so they simply go; anything changed waits in the corner. */
const putAway = (draft: Draft): void => {
  release(draft, true)
  if (draft.text.trim() === draft.first.trim() && !draft.question.trim()) set(drafts.filter((one) => one.key !== draft.key))
  else change(draft.key, { open: false, anchor: null })
  chime('fold')
}
const discard = (draft: Draft): void => {
  const at = drafts.indexOf(draft)
  set(drafts.filter((one) => one !== draft))
  chime('away')
  // Undone: back in its place, and open by its words again while the note they sit in is still there.
  toast('Draft cleared', () => {
    const live = !!draft.anchor && !draft.anchor.editor.isDestroyed
    set([...drafts.slice(0, at), { ...draft, open: draft.open && live, anchor: live ? draft.anchor : null }, ...drafts.slice(at)])
  })
}
/** Save it; if nothing was kept, it comes back as it was. */
const save = async (draft: Draft, card: HTMLElement | null): Promise<void> => {
  release(draft, true)
  set(drafts.filter((one) => one.key !== draft.key))
  if (!(await keep(draft.kind, draft.text, draft.question, draft.origin, card, spots.get(draft.key)))) set([...drafts, { ...draft, anchor: null }])
  else unfollow(draft.key)
}

/** Past this many characters a selection is more than one thought: the card offers to keep it a part a heading. */
const LONG = 1500
/** The selection's parts, each from a heading to the next; null when it is short or has under two headings. */
const partsOf = (editor: Editor, from: number, to: number): Draft['parts'] => {
  const text = editor.state.doc.textBetween(from, to, '\n')
  if (text.length < LONG) return undefined
  const starts: number[] = []
  editor.state.doc.nodesBetween(from, to, (node, pos) => void (node.type.name === 'heading' && starts.push(Math.max(from, pos))))
  if (starts.length < 2) return undefined
  // Words before the first heading go with it.
  const edges = [from, ...starts.slice(1), to]
  return edges.slice(0, -1).map((start, i) => ({ from: start, to: edges[i + 1], text: editor.state.doc.textBetween(start, edges[i + 1], '\n').trim() })).filter((one) => one.text)
}

/** Keep a long selection a part a heading: one capture each, each part marked as kept, one notice, one Undo. */
async function keepParts(draft: Draft): Promise<void> {
  const at = draft.anchor
  if (!at || !draft.parts) return
  release(draft, true)
  set(drafts.filter((one) => one.key !== draft.key))
  unfollow(draft.key)
  chime('send')
  const made: { id: string; unmark: (() => void) | null }[] = []
  for (const part of draft.parts) {
    const id = await window.api.captures.create({ body: part.text, ...(draft.origin.from ? { origin: draft.origin.from } : {}) })
    if (!draft.origin.from) draft.origin.onLifted?.(id)
    made.push({ id, unmark: markKept({ editor: at.editor, from: part.from, to: part.to }, 'capture', id) })
  }
  toast(`${num(made.length)} captures in your Inbox, one a heading; the parts are marked in your note`,
    () => made.forEach((one) => (one.unmark?.(), void haligtree.unlift('capture', one.id))), 'success')
}

/** Open a card on the selected words, by them, as `kind`. */
export function reword(kind: Kind, editor: Editor, origin: Origin): void {
  const { from, to } = editor.state.selection
  const text = editor.state.doc.textBetween(from, to, '\n').trim()
  if (!text) return
  mount()
  chime('open')
  drafts.forEach((one) => one.anchor?.editor !== editor && release(one))
  const key = crypto.randomUUID()
  follow(key, editor, from, to)
  set([...drafts.map((one) => ({ ...one, open: false, anchor: null })), { key, kind, text, question: '', first: text, origin, anchor: { editor, from, to }, open: true, parts: partsOf(editor, from, to) }])
}

/**
 * A card on words that are not in an editor (a session's logged thought):
 * open in the corner, as a card reopened from the stack is.
 */
export function rewordText(kind: Kind, text: string, origin: Origin = {}): void {
  const words = text.trim()
  if (!words) return
  mount()
  chime('open')
  drafts.forEach((one) => release(one))
  set([...drafts.map((one) => ({ ...one, open: false, anchor: null })), { key: crypto.randomUUID(), kind, text: words, question: '', first: words, origin, anchor: null, open: true }])
}

/** The selection kept just as it is, no card: for when it is already right. */
export function keepAsIs(kind: Kind, editor: Editor, origin: Origin): void {
  const { from, to } = editor.state.selection
  const text = editor.state.doc.textBetween(from, to, '\n').trim()
  if (text) void keep(kind, text, '', origin, null, { editor, from, to })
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
 * ⌃⌘C and ⌃⌘I on selected words open a card as a capture or an idea; ⌘↵ keeps
 * them as a capture at once. In a card: ⌘↵ saves, Esc puts away this card
 * only, and ⌃⌘C or ⌃⌘I switch its kind. Taken before the window's own keys,
 * so the box neither sends its note nor hides.
 */
function onKey(event: KeyboardEvent): void {
  const combo = comboOf(event)
  if (!combo) return
  const target = event.target as HTMLElement | null
  const take = (): void => (event.preventDefault(), event.stopImmediatePropagation())
  const card = target?.closest?.<HTMLElement>('[data-reword]')
  if (card) {
    const draft = drafts.find((one) => one.key === card.dataset.reword)
    if (!draft) return
    if (combo === '⌘↵') return (take(), void save(draft, card))
    if (combo === 'Esc') return (take(), putAway(draft))
    if (combo === '⌃⌘C' || combo === '⌃⌘I') return (take(), chime('settled'), change(draft.key, { kind: combo === '⌃⌘C' ? 'capture' : 'nugget' }))
    return
  }
  if (combo !== '⌘↵' && combo !== '⌃⌘C' && combo !== '⌃⌘I') return
  const dom = target?.closest?.('.ProseMirror')
  const editor = dom && [...hosts.keys()].find((one) => !one.isDestroyed && one.view.dom === dom)
  if (!editor || editor.state.selection.empty) return
  const origin = hosts.get(editor)!
  if (combo === '⌘↵') {
    // In the box, ⌘↵ on the whole note still sends the note.
    const box = !/[?&](view|note|drawing)=/.test(location.search)
    const { from, to } = editor.state.selection
    if (box && editor.state.doc.textBetween(from, to, '\n').trim() === editor.state.doc.textContent.trim()) return
    take()
    return keepAsIs('capture', editor, origin)
  }
  take()
  reword(combo === '⌃⌘C' ? 'capture' : 'nugget', editor, origin)
}
addEventListener('keydown', onKey, true)

// A click outside every card tucks the open one into the corner, its words kept.
addEventListener('pointerdown', (event) => {
  if (!(event.target as HTMLElement | null)?.closest?.('[data-reword], [data-reword-stack]')) tuckAll()
}, true)

// --- drawing them ------------------------------------------------------------------

function Chip({ kind, onClick }: { kind: Kind; onClick?: () => void }): React.JSX.Element {
  const { label, icon: Icon, hue } = KINDS[kind]
  return (
    <button type="button" onClick={onClick} title="Switch between Capture and Gem  ⌃⌘C ⌃⌘I" aria-label={`Kind: ${label}. Switch`}
      className="inline-flex h-6 items-center gap-1 rounded-full shrink-0 border px-2 text-meta font-medium transition-colors duration-150 [&_svg]:size-3.5"
      style={{ color: hue, borderColor: `color-mix(in srgb, ${hue} 30%, transparent)`, background: `color-mix(in srgb, ${hue} 10%, transparent)` }}>
      <Icon /> {label}
    </button>
  )
}

/**
 * Where a card sits by its words: under their paragraph, or over it when there is no room below, always inside the
 * window. The one rule for every card by picked words in a note: this one, and Writing help's (writing-help.tsx).
 */
export function placeBy(anchor: { editor: Editor; from: number; to: number } | null, height: number): { left: number; top: number; origin: string } | null {
  if (!anchor || anchor.editor.isDestroyed) return null
  const { view } = anchor.editor
  const size = view.state.doc.content.size
  const start = view.coordsAtPos(Math.min(anchor.from, size))
  const end = view.coordsAtPos(Math.min(anchor.to, size))
  const width = Math.min(360, innerWidth - 24)
  const x = start.top === end.top ? (start.left + end.left) / 2 : start.left
  const left = Math.max(12, Math.min(innerWidth - width - 12, x - 40))
  // Clear of the whole paragraph the words are in, so the words around them stay readable.
  const block = (pos: number): DOMRect | null => {
    const at = view.state.doc.resolve(pos)
    const dom = at.depth ? view.nodeDOM(at.before(at.depth)) : null
    return dom instanceof HTMLElement ? dom.getBoundingClientRect() : null
  }
  const below = Math.max(end.bottom, block(Math.min(anchor.to, size))?.bottom ?? 0) + 8
  const above = Math.min(start.top, block(Math.min(anchor.from, size))?.top ?? Infinity) - 8 - height
  const under = below + height <= innerHeight - 12 || above < 12
  const top = Math.max(12, Math.min(innerHeight - height - 12, under ? below : above))
  return { left, top, origin: `${Math.round(Math.max(0, Math.min(width, x - left)))}px ${under ? '0px' : '100%'}` }
}

function Card({ draft, by }: { draft: Draft; by: boolean }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [, redraw] = useState(0)
  const [height, setHeight] = useState(150)
  const spot = by ? placeBy(draft.anchor, height) : null
  // Measured once drawn, so a card that would run off the bottom opens above the words instead.
  useLayoutEffect(() => {
    const now = ref.current?.offsetHeight
    if (now && Math.abs(now - height) > 1) setHeight(now)
  })
  // By the words, it follows them as the note scrolls.
  useEffect(() => {
    if (!by) return
    const follow = (): void => redraw((n) => n + 1)
    addEventListener('scroll', follow, true)
    addEventListener('resize', follow)
    return () => (removeEventListener('scroll', follow, true), removeEventListener('resize', follow))
  }, [by])
  // The caret comes in once, as it opens: at the end of the words, ready to add or trim.
  useEffect(() => {
    const input = field.current
    if (!input) return
    input.focus({ preventScroll: true })
    input.setSelectionRange(input.value.length, input.value.length)
    // The editor clears the page's selection as it lets go, a moment later,
    // and that drops the caret from here to nowhere (in the box, for a few
    // frames it will not even take it back): put back, while it opens.
    const until = performance.now() + 400
    let frame = 0
    const back = (): void => {
      const active = document.activeElement
      if (input.isConnected && (!active || active === document.body)) input.focus({ preventScroll: true })
      if (performance.now() < until) frame = requestAnimationFrame(back)
    }
    frame = requestAnimationFrame(back)
    return () => cancelAnimationFrame(frame)
  }, [])
  // By ⌃⌘C or ⌃⌘I it is simply there, and simply goes; by a click it comes and goes as every popover does (main.css
  // mf-pop): grown out of the side its words are on (in the corner, upwards) by a clip, whole from its first frame,
  // never faded in over the words. Writing help's card (writing-help.tsx) comes the same way.
  const pop = usePop()
  return (
    <div
      ref={ref}
      data-reword={draft.key}
      role="dialog"
      aria-label={draft.kind === 'nugget' ? 'Reword as a gem' : 'Reword as a capture'}
      {...pop}
      data-side={!spot || spot.origin.endsWith('100%') ? 'top' : 'bottom'}
      className={`mf-pop ${by ? 'fixed' : 'relative'} z-[56] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 rounded-float border bg-popover p-3 text-popover-foreground shadow-(--mf-panel-shadow) data-[state=closed]:pointer-events-none`}
      style={spot ? { left: spot.left, top: spot.top } : undefined}
    >
      <div className="flex items-center gap-2">
        <Chip kind={draft.kind} onClick={() => (chime('settled'), change(draft.key, { kind: draft.kind === 'capture' ? 'nugget' : 'capture' }))} />
        <span className="text-meta text-muted-foreground">{draft.text.trim() === draft.first.trim() ? 'As selected: change it if you like' : 'In your words'}</span>
      </div>
      <textarea
        ref={field}
        rows={1}
        value={draft.text}
        aria-label="The words to keep"
        onChange={(event) => change(draft.key, { text: event.target.value })}
        className="block max-h-[40vh] min-h-5 w-full resize-none overflow-y-auto bg-transparent text-body outline-none [field-sizing:content] placeholder:text-muted-foreground"
        placeholder="What you want to keep"
      />
      {draft.kind === 'nugget' && (
        <input
          value={draft.question}
          aria-label="The question it answers, for review"
          onChange={(event) => change(draft.key, { question: event.target.value })}
          placeholder="The question it answers, for review (optional)"
          className="h-8 w-full rounded-md border border-foreground/10 bg-transparent px-2 text-control outline-none placeholder:text-muted-foreground hover:border-foreground/20 focus:border-foreground/25"
        />
      )}
      {/* A whole section or note is more than one thought: kept a part a heading, each part its own capture. */}
      {draft.kind === 'capture' && draft.parts && draft.anchor && draft.text.trim() === draft.first.trim() && (
        <div data-reword-parts className="flex items-center gap-2 rounded-lg bg-accent/50 px-2.5 py-2">
          <span className="min-w-0 flex-1 text-control text-foreground">A lot for one capture: {num(draft.parts.length)} parts, one a heading.</span>
          <Button size="sm" variant="secondary" data-reword-split onClick={() => void keepParts(draft)}>One a heading</Button>
        </div>
      )}
      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => putAway(draft)}>
          Cancel <Kbd className="ml-1">Esc</Kbd>
        </Button>
        <Button size="sm" onClick={() => void save(draft, ref.current)}>
          Save <Kbd className="ml-1 border-primary-foreground/30 bg-transparent text-primary-foreground">⌘↵</Kbd>
        </Button>
      </div>
    </div>
  )
}

/** A card put away, waiting in the corner: its kind and first words. A click opens it again. */
function Waiting({ draft }: { draft: Draft }): React.JSX.Element {
  const { icon: Icon, hue, label } = KINDS[draft.kind]
  const quick = still()
  return (
    <motion.div
      layout={quick ? false : 'position'}
      initial={{ opacity: 0, transform: shift('translateY(6px) scale(0.96)') }}
      animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
      exit={{ opacity: 0, transform: shift('scale(0.96)'), transition: { duration: quick ? 0 : 0.12, ease: [0.42, 0, 0.58, 1] as const } }}
      transition={{ duration: quick ? 0 : 0.16, ease: EASE }}
      data-reword-draft={draft.key}
      className="group flex h-8 max-w-[min(280px,calc(100vw-32px))] items-center rounded-float border bg-popover text-control shadow-(--mf-panel-shadow)"
      style={{ transformOrigin: '0% 100%' }}
    >
      {/* What it is, on pointing: a lone chip of words read as a stray (the owner, 28 Nov: "whats happening here?"). */}
      <button type="button" aria-label={`Open the ${label.toLowerCase()} draft`} title={`${label} draft, waiting: click to finish it, ✕ to throw it away`} onClick={() => (chime('open'), drafts.forEach((one) => release(one)), set(drafts.map((one) => ({ ...one, open: one.key === draft.key, anchor: null }))))}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-l-lg pl-2 pr-1 text-left hover:bg-accent/60 [&_svg]:size-3.5 [&_svg]:shrink-0">
        <span style={{ color: hue }}><Icon /></span>
        <span className="truncate">{draft.text.trim() || 'Empty draft'}</span>
      </button>
      <button type="button" aria-label="Close this draft" onClick={() => discard(draft)}
        className="flex h-full w-7 shrink-0 items-center justify-center rounded-r-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground">
        <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M3 3l6 6M9 3l-6 6" /></svg>
      </button>
    </motion.div>
  )
}

/** Inside the bottom left corner of the note on screen; the window's corner when there is none. */
function stackSpot(): React.CSSProperties | undefined {
  // Split, the note in the front pane.
  const note = [...document.querySelectorAll<HTMLElement>('[data-pane-front] .haligtree-editor-content'), ...document.querySelectorAll<HTMLElement>('.haligtree-editor-content')].map((one) => one.getBoundingClientRect()).find((at) => at.width > 200 && at.height > 120)
  if (!note) return undefined
  return { left: Math.max(16, note.left + 12), bottom: Math.max(16, innerHeight - Math.min(note.bottom, innerHeight) + 12) }
}

function Layer(): React.JSX.Element {
  // Placed again as the window changes size.
  const [, redraw] = useState(0)
  useEffect(() => {
    const again = (): void => redraw((n) => n + 1)
    // And as the page or its panes change (a note opened or closed, another page): placed by a note that had gone, the
    // stack floated mid-page over Home (the owner, 28 Nov).
    addEventListener('resize', again)
    addEventListener('haligtree:note-open', again)
    return () => (removeEventListener('resize', again), removeEventListener('haligtree:note-open', again))
  }, [])
  const all = useSyncExternalStore((tell) => (told.add(tell), () => void told.delete(tell)), () => drafts)
  const by = all.find((one) => one.open && one.anchor)
  const corner = all.filter((one) => one !== by)
  return (
    <MotionConfig reducedMotion="user">
      {/* The selection bar steps aside while a card sits by the words; the words stay highlighted. */}
      {by && <style>{'.tiptap-toolbar[data-variant="floating"] { visibility: hidden; }'}</style>}
      <AnimatePresence>{by && <Card key={by.key} draft={by} by />}</AnimatePresence>
      {/* The stack: the bottom left of the note on screen, clear of the toasts in the middle and the window's own footer. */}
      {/* Counted as a panel (data-slot), so a toast comes up clear of it rather than under it. */}
      <div data-reword-stack="" data-slot="popover-content" aria-label="Drafts waiting" style={corner.length ? stackSpot() : undefined} className="pointer-events-none fixed bottom-4 left-4 z-[55] flex flex-col-reverse items-start gap-1.5 *:pointer-events-auto">
        <AnimatePresence initial={false}>
          {corner.map((one) => (one.open ? <Card key={one.key} draft={one} by={false} /> : <Waiting key={one.key} draft={one} />))}
          {/* Said over the stack: drafts kept, not stray chips. Last in a reversed column, so it sits on top. */}
          {corner.some((one) => !one.open) && <motion.p key="drafts-head" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="!pointer-events-none px-1 text-meta font-medium text-(--mf-muted-strong)">{corner.filter((one) => !one.open).length === 1 ? 'Draft waiting' : 'Drafts waiting'}</motion.p>}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

let mounted = false
/** Drawn in a layer of its own, the same in every window. */
function mount(): void {
  if (mounted) return
  mounted = true
  const root = document.createElement('div')
  root.id = 'haligtree-reword'
  document.body.append(root)
  createRoot(root).render(<Layer />)
}

// Cards left waiting when this window last closed.
try {
  const kept = JSON.parse(localStorage.getItem(STORE) ?? '[]') as Draft[]
  if (kept.length) {
    drafts = kept.map((one) => ({ ...one, anchor: null, open: false }))
    if (document.body) mount()
    else addEventListener('DOMContentLoaded', mount, { once: true })
  }
} catch { /* nothing kept */ }
