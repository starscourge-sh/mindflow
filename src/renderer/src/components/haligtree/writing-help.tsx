import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence } from 'motion/react'
import type { Editor, JSONContent } from '@tiptap/core'
import type { Mark } from '@tiptap/pm/model'
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { closeHistory } from '@tiptap/pm/history'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Button as BarButton } from '@/components/tiptap-ui-primitive/button'
import { ShortcutDisplay } from '@/components/tiptap-ui-primitive/button/button'
import { menuIcon } from '@/components/ui/menu-icon'
import { chime } from '@/lib/sound'
import { call, haligtree } from '@/lib/haligtree'
import { comboOf } from '@/lib/keys'
import { capsNow, meets, useHas } from '@/lib/needs'
import { placeIn, wordsBetween } from '@/lib/words-between'
import { byKeys, usePop } from '@/lib/motion'
import { Island, Kbd, POP_ISLANDS, refuse, toast, whyFailed } from './ui'
import { Orb } from './orb'
import { BarMenu } from './sub-menu'
import { keep, originOf } from './keep-as'
import { num } from '../../../../main/dates'

/**
 * Writing help on picked words, by Apple Intelligence on this Mac (main/write.ts "ai:help"), only where the Mac has
 * it: one "Writing help" on the selection bar (⌃⌘W) and in the right click on picked words. Nothing is put in unseen:
 * a new wording shows in the note after your own words, yours struck beside it; ↵ uses it (one ⌘Z puts yours back),
 * Esc leaves your words as they were. A card, a question or a quote is shown in the card by the words first and made
 * only with ↵, with a notice and Undo. While the model writes, the orb; a model that fails, is slow or says nothing,
 * a plain line saying which. On a Mac without Apple Intelligence none of it is drawn, nor listed in What
 * Haligtree can do.
 */

export type Help = 'fix' | 'card' | 'ask' | 'quote'
type Row = { id: Help; label: string; does: string; working: string; /** It changes the words: never on a note locked for reading. */ edits?: true }
/** In the menu's order: the one that fixes what you wrote, then the three that keep something from it. The rewordings
 * ("Shorter", "Friendlier", "Plainer", "In my words") are cut (cut list #77): Hal AI never writes the person's notes. */
export const HELPS: Row[] = [
  { id: 'fix', label: 'Fix it', does: 'Spelling, grammar and punctuation, as few of your words changed as it can', working: 'Fixing it on this Mac…', edits: true },
  { id: 'card', label: 'Make it a card', does: 'A question and its answer, for Review', working: 'Writing a card on this Mac…' },
  { id: 'ask', label: 'Make a question from it', does: 'The question these words raise, held in Questions with them as its first clue', working: 'Finding its question on this Mac…' },
  { id: 'quote', label: 'Pull the quote', does: 'The line worth keeping, as a note in Passages', working: 'Finding the line worth keeping on this Mac…' }
]

/**
 * The lines Writing help lists: making a card has one home, "Make a card" (the reader's right click, a note's "Make a
 * card from it"), which asks the Mac's model for its question where it can; Writing help kept a second copy of it.
 */
export const HELP_LINES = HELPS.filter((one) => one.id !== 'card')

/** What was picked: a term (one to three words), a sentence or more (a sentence's end, several lines, or a dozen
 * words), or the words between. */
export function pickOf(words: string): 'term' | 'phrase' | 'sentence' {
  const text = words.trim()
  const count = text.split(/\s+/).filter(Boolean).length
  if (text.includes('\n') || count >= 12 || (count > 3 && /[.!?…]["”’')\]]*$/.test(text))) return 'sentence'
  return count <= 3 ? 'term' : 'phrase'
}

/**
 * The lines that fit what was picked (the owner, 19 Dec: a word's title offered "Pull the quote"): "Fix it" where the
 * words can change; "Make a question from it" always; "Pull the quote" only from a sentence or more. A term is looked
 * up from the bar's own "Look up", one button for it.
 */
export function linesFor(words: string, { edits }: { edits: boolean }): Row[] {
  const pick = pickOf(words)
  return HELP_LINES.filter((one) => (one.id === 'fix' ? edits : one.id === 'ask' || pick === 'sentence'))
}

type Said = { text: string } | { question: string; answer: string } | { error: string }
/**
 * Words picked where they cannot change (a PDF's, a web page's): where they are on screen, and how that reader keeps
 * what is made from them, with its book and page or its article under it, as its own cards and gems are kept.
 */
export type Away = { rect: { left: number; top: number; bottom: number }; where: string; card: (question: string, answer: string) => Promise<string>; gem: (line: string) => Promise<string> }
type Asked = {
  turn: number
  help: Row
  words: string
  said: Said | null
  /** In a note: its editor, and where the words are in it (kept up as the note changes). */
  editor?: Editor
  from: number
  to: number
  /** A pulled quote's line in the note. */
  line?: { from: number; to: number } | null
  /** In a reader instead. */
  away?: Away
}
let asked: Asked | null = null
let turns = 0
const told = new Set<() => void>()
const key = new PluginKey<DecorationSet>('writing-help')

/** The marks on the words: lit while read; then yours struck with the new after them, or the quote lit. */
function marks(state: Asked): Decoration[] {
  const { from, to, said, help, turn } = state
  if (said && 'text' in said && help.edits) {
    const text = said.text
    return [
      Decoration.inline(from, to, { class: 'mf-help-was' }),
      // A fresh element each time it is placed (two editor freezes came from a widget handed a kept one).
      Decoration.widget(to, () => {
        const span = document.createElement('span')
        span.className = 'mf-help-new'
        span.dataset.helpNew = ''
        span.textContent = ` ${text}`
        return span
      }, { side: 1, key: `help-${turn}` })
    ]
  }
  if (state.line) return [Decoration.inline(from, to, { class: 'mf-help-around' }), Decoration.inline(state.line.from, state.line.to, { class: 'mf-help-quote' })]
  return [Decoration.inline(from, to, { class: 'mf-help-reading' })]
}

/** Drawn on the editor it is in; taken off again when it ends. */
const plugin = (): Plugin => new Plugin({
  key,
  state: {
    init: () => DecorationSet.empty,
    apply: (tr, was) => {
      const said = tr.getMeta(key) as Asked | null | undefined
      if (said === undefined) return was.map(tr.mapping, tr.doc)
      return said ? DecorationSet.create(tr.doc, marks(said)) : DecorationSet.empty
    }
  },
  props: { decorations: (state) => key.getState(state) ?? null }
})

/** Whether a change reached the words being helped with (typing right at their end counts: the new words sit there). */
function reached(tr: Transaction, from: number, to: number): boolean {
  let hit = false
  let [a, b] = [from, to]
  for (const map of tr.mapping.maps) {
    map.forEach((start, end) => void (start <= b && end >= a && (hit = true)))
    ;[a, b] = [map.map(a, 1), map.map(b, -1)]
  }
  return hit
}

const follow = ({ editor, transaction }: { editor: Editor; transaction: Transaction }): void => {
  if (!asked || asked.editor !== editor || !transaction.docChanged || transaction.getMeta(key) !== undefined) return
  if (reached(transaction, asked.from, asked.to)) return leave(false)
  asked = { ...asked, from: transaction.mapping.map(asked.from, 1), to: transaction.mapping.map(asked.to, -1) }
}

function set(next: Asked | null): void {
  const was = asked?.editor
  const now = next?.editor
  asked = next
  if (was && was !== now && !was.isDestroyed) {
    was.view.dispatch(was.state.tr.setMeta(key, null).setMeta('addToHistory', false))
    was.off('transaction', follow)
    was.unregisterPlugin(key)
  }
  if (next && now && !now.isDestroyed) {
    if (was !== now) (now.registerPlugin(plugin()), now.on('transaction', follow))
    now.view.dispatch(now.state.tr.setMeta(key, next).setMeta('addToHistory', false))
  }
  told.forEach((tell) => tell())
}

/** Ended, nothing changed: with `back` (Esc, "Keep mine"), the words in a note picked again as they were. */
function leave(back = true): void {
  const was = asked
  if (!was) return
  set(null)
  chime('fold')
  if (back && was.editor && !was.editor.isDestroyed) was.editor.chain().focus().setTextSelection({ from: was.from, to: was.to }).run()
}

/** The note round the words, for "Make a question from it": asked from the picked words and the note they sit in, nothing else. */
const noteText = (editor: Editor, from: number, to: number): string =>
  wordsBetween(editor.state.doc, Math.max(0, from - 1500), Math.min(editor.state.doc.content.size, to + 1500))

/** Ask for one help on words picked in a note; shown by them while the model writes. */
export function helpWith(id: Help, editor: Editor, range: { from: number; to: number } = editor.state.selection): void {
  const help = HELPS.find((one) => one.id === id)
  const { from, to } = range
  const words = wordsBetween(editor.state.doc, from, to).trim()
  // None on a Mac without Apple Intelligence: nothing offers it there, so nothing says it is missing either.
  if (!help || !words || !meets(capsNow(), 'ai')) return
  if (help.edits && !editor.isEditable) return refuse('This note is locked for reading: its words are kept as they are', 'info')
  // The words stay lit by the marks, not the selection: the bar steps away, and ↵ and Esc are the card's.
  editor.chain().focus().setTextSelection(to).run()
  start({ turn: 0, help, editor, from, to, words, said: null }, id === 'ask' ? noteText(editor, from, to) : '')
}

/** The same on words picked in a reader (read-bar.tsx): only the three that keep something, never a change to the words. */
export function helpWords(id: Help, words: string, away: Away): void {
  const help = HELPS.find((one) => one.id === id)
  if (!help || help.edits || !words.trim() || !meets(capsNow(), 'ai')) return
  start({ turn: 0, help, from: 0, to: 0, words: words.trim(), said: null, away }, '')
}

/** Shown by the words at once, the orb while the model writes, then what it wrote or why not. */
function start(first: Asked, note: string): void {
  mount()
  const turn = ++turns
  set({ ...first, turn })
  chime('open')
  void call<Said>('ai:help', first.help.id, first.words, note)
    .catch((error: unknown) => ({ error: whyFailed(error) }))
    .then((said) => {
      if (asked?.turn !== turn) return
      const line = 'text' in said && first.help.id === 'quote' && asked.editor ? lineAt(asked.editor, asked.from, asked.to, said.text) : undefined
      set({ ...asked, said, line })
      if (!('error' in said)) chime('settled')
    })
}

/** Where a pulled quote's line is, inside the picked words. */
function lineAt(editor: Editor, from: number, to: number, line: string): { from: number; to: number } | null {
  let found: { from: number; to: number } | null = null
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (found || !node.isTextblock) return !found
    const at = placeIn(node, line)
    if (at) found = { from: Math.max(from, pos + 1 + at.from), to: Math.min(to, pos + 1 + at.to) }
    return false
  })
  return found
}

/** The marks every piece of the picked words shares (a bold sentence stays bold), for the new words. */
function shared(editor: Editor, from: number, to: number): Mark[] {
  let common: readonly Mark[] | null = null
  editor.state.doc.nodesBetween(from, to, (node) => void (node.isText && (common = common ? common.filter((mark) => mark.isInSet(node.marks)) : node.marks)))
  return [...(common ?? [])]
}

/** ↵: what was asked for, done. */
async function use(): Promise<void> {
  const now = asked
  const said = now?.said
  if (!now || !said || 'error' in said) return leave(false)
  const { editor, from, to, help, words, away } = now
  const origin = editor ? originOf(editor) : {}
  set(null)
  try {
    if ('question' in said) {
      // A study card: in a note as the note's own drafted questions make one (note-questions.tsx); in a reader as its
      // own cards are, with the book and page or the article under it.
      const id = away ? await away.card(said.question, said.answer) : await call<string>('gem:from', said.answer, { captureId: origin.captureId, passage: words, card: { gem: false } })
      // A reader's own card making plays its sound already: one action, one sound.
      if (!away) (await call('item:save', id, { prompt: said.question, title: said.question }), chime('saved'))
      // Where it came from is said only where the card keeps it: words picked in the Journal or an unsaved note have no note to name.
      const from = away ? ', with where its words came from' : origin.captureId ? ': it says which note and line it came from' : ''
      return toast(`Card made, in Review${from}`, () => void haligtree.unlift('card', id), 'success', undefined, { type: 'card', id, title: said.question })
    }
    if (help.id === 'ask') {
      // A question you hold, with these words as its first clue, gathering more as you write. Picked in a note, they
      // are kept as they stand there: bold, links, a heading or a picture picked with them.
      const picked = editor && !away && !editor.isDestroyed ? { type: 'doc', content: editor.state.doc.slice(from, to).content.toJSON() } : undefined
      const id = await haligtree.newQuestion(said.text)
      await haligtree.addClue(id, away ? `${words} (${away.where})` : words, undefined, picked)
      chime('promote')
      return toast('A question you hold now, with these words as its first clue', () => void haligtree.dropQuestion(id), 'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) })
    }
    if (help.id === 'quote' && away) {
      const id = await away.gem(said.text)
      chime('saved')
      return toast('Kept as a passage, with where it came from', () => void haligtree.unlift('capture', id), 'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) }, { type: 'capture', id, title: said.text })
    }
  } catch (error) {
    return refuse(`Not made: ${whyFailed(error)}`, 'error')
  }
  if (!editor || editor.isDestroyed) return
  if (help.id === 'quote') {
    // Kept as a Note, as the bar's “Keep” › “Note” keeps words (Remember as its switch is set): the line marked in the
    // note, with where it came from.
    const line = now.line ?? { from, to }
    return void keep('note', said.text, origin, null, { editor, from: line.from, to: line.to })
  }
  // The new words in place of yours, in one change: one ⌘Z puts yours back, and typing after it is a change of its own.
  const marks = shared(editor, from, to).map((mark) => mark.toJSON())
  const parts = said.text.split(/\n+/).map((one) => one.trim()).filter(Boolean)
  // The links to notes and people among them go back in where the new words still name them.
  const links: { name: string; node: JSONContent }[] = []
  editor.state.doc.nodesBetween(from, to, (node) => void (node.type.name === 'noteLink' && links.push({ name: String(node.attrs.text || node.attrs.label || ''), node: node.toJSON() as JSONContent })))
  const text = (line: string): JSONContent[] => {
    const next = links.findIndex((one) => one.name && line.includes(one.name))
    if (next < 0) return line ? [{ type: 'text', text: line, marks }] : []
    const [{ name, node }] = links.splice(next, 1)
    const at = line.indexOf(name)
    return [...text(line.slice(0, at)), node, ...text(line.slice(at + name.length))]
  }
  const content = parts.length > 1 || words.includes('\n') ? parts.map((line) => ({ type: 'paragraph', content: text(line) })) : text(said.text)
  editor.chain().focus().command(({ tr }) => (closeHistory(tr), true)).insertContentAt({ from, to }, content).run()
  editor.view.dispatch(closeHistory(editor.state.tr))
  chime('noted')
}

// ↵ uses it, Esc (or ⌘Z, before anything was used) leaves it, before the note or the window hears them; ⌃⌘W opens the
// bar's Writing help on picked words.
addEventListener('keydown', (event) => {
  const combo = comboOf(event)
  if (!combo) return
  if (asked) {
    if (combo === 'Esc' || combo === '⌘Z') return (event.preventDefault(), event.stopImmediatePropagation(), leave(combo === 'Esc'))
    // While it writes, ↵ waits with it: it never breaks the line the words are on.
    if (combo === '↵') return (event.preventDefault(), event.stopImmediatePropagation(), void (asked.said && use()))
    return
  }
  if (combo !== '⌃⌘W') return
  const dom = (event.target as HTMLElement | null)?.closest?.('.ProseMirror')
  const editor = dom && (dom as HTMLElement & { editor?: Editor }).editor
  // Only where the bar holds Writing help (a note, a page, a capture): elsewhere the key is not this one's to take.
  // On a Mac without Apple Intelligence the key is not Writing help's at all.
  if (!editor || editor.state.selection.empty || !bars.has(editor) || !meets(capsNow(), 'ai')) return
  event.preventDefault()
  event.stopImmediatePropagation()
  dispatchEvent(new CustomEvent(opener(editor)))
}, true)

/** The event that opens one editor's Writing help, so ⌃⌘W opens the bar of the note it was pressed in, not every bar. */
const openers = new WeakMap<Editor, string>()
const opener = (editor: Editor): string => openers.get(editor) ?? (openers.set(editor, `haligtree:writing-help:${crypto.randomUUID()}`), openers.get(editor)!)
/** The editors whose bar holds Writing help just now (drawn while words are picked), on any Mac: there ⌃⌘W is its key. */
const bars = new WeakSet<Editor>()

// A press anywhere but the card leaves the words as they are.
addEventListener('pointerdown', (event) => {
  if (asked && !(event.target as HTMLElement | null)?.closest?.('[data-writing-help]')) leave(false)
}, true)

/**
 * "Writing help" on the selection bar: the lines that fit the picked words (linesFor), by name, each with its number;
 * where only one fits (a phrase in a note locked for reading), the button does that one at once, named in its tip,
 * never a menu of one row. Nothing at all on a Mac without Apple Intelligence.
 */
export function WritingHelp({ editor, reading = false }: { editor: Editor; reading?: boolean }): React.JSX.Element | null {
  const has = useHas('ai')
  useEffect(() => (bars.add(editor), () => void bars.delete(editor)), [editor])
  const picked = (): string => wordsBetween(editor.state.doc, editor.state.selection.from, editor.state.selection.to, ' ').trim()
  const [words, setWords] = useState(picked)
  useEffect(() => {
    const read = (): void => setWords(picked())
    editor.on('selectionUpdate', read)
    return () => void editor.off('selectionUpdate', read)
  })
  const lines = linesFor(words, { edits: !reading })
  const only = lines.length === 1 ? lines[0] : null
  // ⌃⌘W does the one, as the click does.
  useEffect(() => {
    if (!only) return
    const run = (): void => helpWith(only.id, editor)
    addEventListener(opener(editor), run)
    return () => removeEventListener(opener(editor), run)
  }, [only, editor])
  if (!has) return null
  if (only) return (
    <BarButton type="button" variant="ghost" data-active-state="off" tabIndex={-1} aria-label="Writing help" data-help-only={only.id}
      tooltip={<>{only.label} <ShortcutDisplay shortcuts={['⌃⌘W']} /><span className="block text-muted-foreground">Hal AI on this Mac: {only.does}</span></>}
      onMouseDown={(event) => event.preventDefault()} onClick={() => helpWith(only.id, editor)}>
      <Sparkles className="tiptap-button-icon" />
      <span className="tiptap-button-text">Writing help</span>
    </BarButton>
  )
  return (
    <BarMenu label="Writing help" text="Writing help" icon={Sparkles} lit={false} column openOn={opener(editor)}
      tip={<>Writing help <ShortcutDisplay shortcuts={['⌃⌘W']} /><span className="block text-muted-foreground">Hal AI on this Mac: “Fix it”, “Make a question from it”, and “Pull the quote” from a sentence</span></>}>
      {(close) => {
        // Read as it opens: the words picked now, and what they are.
        const { from, to } = editor.state.selection
        const words = wordsBetween(editor.state.doc, from, to, ' ').trim()
        const rows = linesFor(words, { edits: !reading })
        const title = words.split(/\s+/).length === 1 ? 'Picked word' : 'Picked words'
        return <Rows rows={rows} title={title} close={close} pick={(id) => (close(), helpWith(id, editor, { from, to }))} />
      }}
    </BarMenu>
  )
}

/**
 * The rows, as every menu answers keys: opened by a key the first is lit, so ↵ picks it at once (opened by a click
 * none is, and the pointer lights the one it moves onto); ↑ ↓ move the light, 1 to 8 pick theirs, Esc closes the menu
 * and leaves the words picked. Taken before the note hears them, so ↵ never replaces the words.
 */
function Rows({ rows, title, pick, close }: { rows: Row[]; title: string; pick: (id: Help) => void; close: () => void }): React.JSX.Element {
  const [lit, setLit] = useState(() => (byKeys() ? 0 : -1))
  const shown = useRef<HTMLButtonElement | null>(null)
  // The lit row in sight, where a short window lets the menu show only some of them: the menu scrolls, nothing else.
  useEffect(() => {
    shown.current?.scrollIntoView({ block: 'nearest' })
  }, [lit])
  useEffect(() => {
    const keys = (event: KeyboardEvent): void => {
      const combo = comboOf(event)
      const step = combo === '↓' ? 1 : combo === '↑' ? -1 : 0
      const n = combo && /^[1-9]$/.test(combo) ? Number(combo) - 1 : -1
      if (!step && combo !== '↵' && combo !== 'Esc' && !rows[n]) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (step) return setLit((at) => (at < 0 ? (step > 0 ? 0 : rows.length - 1) : (at + step + rows.length) % rows.length))
      if (combo === 'Esc') return close()
      const one = rows[n >= 0 ? n : lit]
      if (one) pick(one.id)
    }
    addEventListener('keydown', keys, true)
    return () => removeEventListener('keydown', keys, true)
  })
  // One island named for what was picked: "Fix it" alone made an island of one row (no sparse menus).
  return (
    <div className={`flex w-60 flex-col p-1 ${POP_ISLANDS}`}>
      <Island compact title={title}>
        <div className="flex flex-col p-1">
          {rows.map((one, n) => {
            const Icon = menuIcon(one.label)
            return (
              <button key={one.id} ref={n === lit ? shown : undefined} type="button" role="menuitem" tabIndex={-1} data-help={one.id}
                data-highlighted={n === lit ? 'true' : undefined} onPointerMove={() => setLit(n)} onClick={() => pick(one.id)}
                className="flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-sm py-1 pr-2 pl-1.5 text-left text-control text-foreground transition-colors duration-80 data-[highlighted]:bg-accent">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{one.label}</span>
                {/* Its key as every menu shows one, a keycap, never a bare grey number. */}
                <Kbd className="shrink-0 tabular-nums">{n + 1}</Kbd>
              </button>
            )
          })}
        </div>
      </Island>
    </div>
  )
}

/** The same lines in the right click on picked words (turn-into/clicked.tsx): none on a Mac without Apple Intelligence. */
export function helpLines(editor: Editor, from: number, to: number): { label: string; hint: string; data: string; run: () => void }[] {
  if (!meets(capsNow(), 'ai')) return []
  return linesFor(wordsBetween(editor.state.doc, from, to, ' '), { edits: editor.isEditable })
    .map((one) => ({ label: one.label, hint: one.does, data: `help-${one.id}`, run: () => helpWith(one.id, editor, { from, to }) }))
}

// --- the card by the words -------------------------------------------------------

/**
 * Where a card sits by its words: under their paragraph, or over it when there is no room below, always inside the
 * window. Writing help's card, by picked words in a note.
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


const PRIMARY: Partial<Record<Help, string>> = { card: 'Make the card', ask: 'Hold this question', quote: 'Keep the line' }

/** By words picked in a reader: under them, or over them when there is no room below, always inside the window. */
function under(rect: Away['rect'], height: number): { left: number; top: number; origin: string } {
  const width = Math.min(360, innerWidth - 24)
  const left = Math.max(12, Math.min(innerWidth - width - 12, rect.left))
  const below = rect.bottom + 8
  const room = below + height <= innerHeight - 12 || rect.top - 8 - height < 12
  return { left, top: Math.max(12, Math.min(innerHeight - height - 12, room ? below : rect.top - 8 - height)), origin: room ? '0px 0px' : '0px 100%' }
}

function Card({ now }: { now: Asked }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(120)
  const [, redraw] = useState(0)
  // Measured once drawn, so a card that would run off the bottom opens above the words instead.
  useLayoutEffect(() => {
    const drawn = ref.current?.offsetHeight
    if (drawn && Math.abs(drawn - height) > 1) setHeight(drawn)
  })
  // By the words, it follows them as the note scrolls.
  useEffect(() => {
    const again = (): void => redraw((n) => n + 1)
    addEventListener('scroll', again, true)
    addEventListener('resize', again)
    return () => (removeEventListener('scroll', again, true), removeEventListener('resize', again))
  }, [])
  const spot = now.editor ? placeBy({ editor: now.editor, from: now.from, to: now.to }, height) : now.away ? under(now.away.rect, height) : null
  const { said, help } = now
  // Reached by a key it is simply there; by a click it comes and goes as every popover does (main.css mf-pop): grown
  // out of the side the words are on by a clip, whole from its first frame, never faded in over the words.
  const pop = usePop()
  const count = (text: string): number => text.split(/\s+/).filter(Boolean).length
  return (
    <div
      ref={ref}
      data-writing-help={help.id}
      data-help-state={said ? ('error' in said ? 'error' : 'ready') : 'working'}
      role="dialog"
      aria-label={`Writing help: ${help.label}`}
      {...pop}
      data-side={spot?.origin.endsWith('100%') ? 'top' : 'bottom'}
      className="mf-pop fixed z-[56] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 rounded-float border bg-popover p-3 text-popover-foreground shadow-(--mf-panel-shadow) data-[state=closed]:pointer-events-none"
      style={spot ? { left: spot.left, top: spot.top } : { left: -9999, top: -9999 }}
    >
      <div className="flex items-center gap-1.5 text-control font-medium text-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground">
        <Sparkles aria-hidden /> {help.label}
        <span className="ml-auto text-meta font-normal text-muted-foreground">Hal AI, on this Mac</span>
      </div>
      {!said && <Orb label={help.working} stop={() => leave()} />}
      {said && 'error' in said && <p data-help-error className="text-body text-foreground">{said.error}.{help.edits ? ' Your words are as they were.' : ''}</p>}
      {said && 'question' in said && (
        <div data-help-card className="flex flex-col gap-1 rounded-lg bg-accent/50 px-2.5 py-2 text-body">
          <span className="text-meta text-muted-foreground">Question</span>
          <span className="font-medium text-foreground">{said.question}</span>
          <span className="mt-1 text-meta text-muted-foreground">Answer</span>
          <span className="text-foreground">{said.answer}</span>
        </div>
      )}
      {said && 'text' in said && help.id === 'ask' && <p data-help-question className="text-body font-medium text-foreground">{said.text}</p>}
      {said && 'text' in said && help.id === 'quote' && (now.away
        ? <p data-help-quote className="font-serif text-body text-foreground">“{said.text}”<span className="mt-1 block font-sans text-meta text-muted-foreground">{now.away.where}</span></p>
        : <p data-help-quote className="text-body text-foreground">Lit in your note: the line worth keeping, as its author wrote it.</p>)}
      {said && 'text' in said && help.edits && <p data-help-new-said className="text-body text-foreground">Shown in your note after your words: {num(count(now.words))} words become {num(count(said.text))}.</p>}
      {/* No row of buttons while it writes (the orb has its own Stop): an empty one left a gap under the orb. */}
      {said && (
        <div className="flex items-center justify-end gap-1">
          {!('error' in said) ? (
            <>
              <Button variant="ghost" size="sm" className="text-muted-foreground" data-help-leave onClick={() => leave()}>
                {help.edits ? 'Keep mine' : 'Not now'} <Kbd className="ml-1">Esc</Kbd>
              </Button>
              <Button size="sm" data-help-use onClick={() => void use()}>
                {PRIMARY[help.id] ?? 'Use this'} <Kbd className="ml-1 border-primary-foreground/30 bg-transparent text-primary-foreground">↵</Kbd>
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" className="text-muted-foreground" data-help-leave onClick={() => leave()}>
              Close <Kbd className="ml-1">Esc</Kbd>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function Layer(): React.JSX.Element {
  const now = useSyncExternalStore((tell) => (told.add(tell), () => void told.delete(tell)), () => asked)
  return <AnimatePresence>{now && <Card key={now.turn} now={now} />}</AnimatePresence>
}

let mounted = false
/** Drawn in a layer of its own, the same in every window. */
function mount(): void {
  if (mounted) return
  mounted = true
  const root = document.createElement('div')
  root.id = 'haligtree-writing-help'
  document.body.append(root)
  createRoot(root).render(<Layer />)
}
