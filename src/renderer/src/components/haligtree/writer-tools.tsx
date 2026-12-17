import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

import { chime } from '@/lib/sound'
import { num, plural } from '../../../../main/dates'
import { WritingSound } from './writing-sound'
import { SlidersHorizontal } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Island, POP_ISLANDS, toast } from './ui'
import { askProofread, checkingLive, grammarSentence, setCheckingLive } from '@/lib/grammar'
import { quoted } from '../../../../main/clip'
import { minutesToRead, sizeOf } from '@/lib/note-size'

/**
 * Writer's tools, as iA Writer and Scrivener have them: "Dim all but…" the line, sentence or paragraph you are on
 * (one choice, here and in Settings; cut list #51 folded "Focus on" and "Dim all but the current line" into it), an aim for the words
 * (word-aim.tsx: a thin line that fills, a soft chime at the aim), and a
 * short report on the prose in plain sentences. In the quiet room's foot,
 * and in a piece of Writing's own menu.
 */

/**
 * "Dim all but…": the line (every block but the caret's fades, everywhere you write: extensions/dim-lines.ts), or the
 * sentence or paragraph (the focus band below, in the quiet room). One store; the old `dim-line` flag is not read.
 */
export type Focus = 'off' | 'line' | 'sentence' | 'paragraph'
const FOCUS_KEY = 'writing-focus'
const readFocus = (): Focus => { try { const one = localStorage.getItem(FOCUS_KEY); return one === 'line' || one === 'sentence' || one === 'paragraph' ? one : 'off' } catch { return 'off' } }
/** Off at first; the choice is kept for every page you write on. */
export const setFocus = (to: Focus): void => {
  try { localStorage.setItem(FOCUS_KEY, to) } catch { /* only a nicety */ }
  chime(to === 'off' ? 'off' : 'on')
  window.dispatchEvent(new CustomEvent('haligtree:focus-band'))
}
export function useFocus(): Focus {
  const [focus, set] = useState(readFocus)
  useEffect(() => {
    const changed = (): void => set(readFocus())
    window.addEventListener('haligtree:focus-band', changed)
    return () => window.removeEventListener('haligtree:focus-band', changed)
  }, [])
  return focus
}

const band = new PluginKey('focus-band')
/** The sentence around the caret in its line: from the last stop before it to the next one after. */
const sentenceAt = (text: string, at: number): [number, number] => {
  let from = 0
  for (const stop of text.slice(0, at).matchAll(/[.!?…]["'’”)]*\s+/g)) from = stop.index + stop[0].length
  const next = /[.!?…]["'’”)]*(\s|$)/.exec(text.slice(at))
  return [from, next ? at + next.index + next[0].trimEnd().length : text.length]
}
/**
 * What is lit: the sentence with the caret, or its block (a list item when it is in a list, else the whole block,
 * whatever kind: a heading, a code block, a quote, a table, a picture). Everything else is faded with opacity, never
 * a text colour: code blocks, headings and bold lead lines carry colours of their own and stayed bright under one.
 * Blocks wholly outside are faded whole; inside the block that holds the lit part, the words around it are faded,
 * and so are the list markers and pictures there.
 */
const focusPlugin = (focus: 'sentence' | 'paragraph'): Plugin => new Plugin({
  key: band,
  props: {
    attributes: { 'data-focus-band': focus },
    decorations: (state) => {
      const { doc } = state
      const { $head } = state.selection
      if ($head.depth < 1) return null
      const top = $head.before(1)
      const topNode = doc.nodeAt(top)
      if (!topNode) return null
      const topEnd = top + topNode.nodeSize
      let from = top
      let to = topEnd
      const lit: Decoration[] = []
      if (focus === 'sentence' && $head.parent.isTextblock) {
        // One character for each inline leaf, so offsets in the text are offsets in the block.
        const [a, z] = sentenceAt($head.parent.textBetween(0, $head.parent.content.size, undefined, '￼'), $head.parentOffset)
        from = $head.start() + a
        to = $head.start() + Math.max(a + 1, z)
        lit.push(Decoration.inline(from, to, { class: 'mf-in-focus' }))
      } else {
        // In a list, the item the caret is in; anywhere else, the block.
        for (let depth = $head.depth; depth > 1; depth--) {
          if (/item/i.test($head.node(depth).type.name)) { from = $head.before(depth); to = $head.after(depth); break }
        }
        lit.push(Decoration.node(from, to, { class: 'mf-in-focus' }))
      }
      const out: Decoration[] = []
      doc.forEach((node, at) => { if (at !== top) out.push(Decoration.node(at, at + node.nodeSize, { class: 'mf-out-focus' })) })
      if (from > top || to < topEnd) {
        for (const [a, z] of [[top + 1, from], [to, topEnd - 1]]) if (z > a) out.push(Decoration.inline(a, z, { class: 'mf-out-focus' }))
        topNode.descendants((node, offset) => {
          const at = top + 1 + offset
          const end = at + node.nodeSize
          if (end <= from || at >= to) {
            // A list item or a picture wholly outside the lit part: its marker or its image fades too.
            if (/item/i.test(node.type.name)) out.push(Decoration.node(at, end, { class: 'mf-out-marker' }))
            else if (node.isAtom && !node.isText) out.push(Decoration.node(at, end, { class: 'mf-out-focus' }))
          }
          return true
        })
      }
      return DecorationSet.create(doc, [...out, ...lit])
    }
  }
})

/** The focus band on this editor, for a sentence or paragraph, and only in the quiet room (`on`): it never dims a page read or written outside it. */
export function useFocusBand(editor: Editor | null, on: boolean): void {
  const focus = useFocus()
  useEffect(() => {
    if (!editor || editor.isDestroyed || (focus !== 'sentence' && focus !== 'paragraph') || !on) return
    editor.registerPlugin(focusPlugin(focus))
    return () => void (!editor.isDestroyed && editor.unregisterPlugin(band))
  }, [editor, focus, on])
}

const STOP = new Set('the and that this with from have were they them their there then than what when which while would could should about into your just like been some will said over also more only very much even well back after before because where being other those these here something nothing really still'.split(' '))
const NOT_ADVERBS = new Set('only early likely family reply apply supply july italy holy ugly friendly lonely lovely silly belly jelly fly rely ally bully daily weekly monthly yearly holly lily emily sally'.split(' '))
const quote = (word: string): string => `${quoted(word, 80)}`
const list = (words: string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/**
 * A short report on the prose, in plain sentences: its length and reading time, then only what was found (long sentences,
 * words used a lot, adverbs). Each "none found" was said too, four sentences over the top bar for one finding (13 Dec).
 */
function proseReport(editor: Editor): string {
  const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n', ' ')
  const words = text.match(/[\p{L}\p{M}'’]+/gu) ?? []
  if (!words.length) return 'Nothing written yet.'
  // Its length as the page's bar says it (lib/note-size.ts): one count for a note, wherever it is told.
  const size = sizeOf(editor.state.doc)
  const out = [`${num(size.words)} words, about ${plural(minutesToRead(size.words), 'minute')} to read.`]
  const sentences = text.split(/(?<=[.!?…])\s+|\n+/).map((one) => (one.match(/[\p{L}\p{M}'’]+/gu) ?? []).length).filter(Boolean)
  const long = sentences.filter((n) => n > 30)
  if (long.length) out.push(`${long.length === 1 ? 'One sentence runs' : `${num(long.length)} sentences run`} past 30 words.`)
  const counts = new Map<string, number>()
  for (const word of words) { const one = word.toLowerCase(); if (one.length > 3 && !STOP.has(one)) counts.set(one, (counts.get(one) ?? 0) + 1) }
  const often = [...counts].filter(([, n]) => n >= Math.max(3, words.length / 150)).sort((a, b) => b[1] - a[1]).slice(0, 3)
  if (often.length) out.push(`You come back to ${list(often.map(([word, n]) => `${quote(word)} ${n} times`))}.`)
  const adverbs = [...new Set(words.map((word) => word.toLowerCase()).filter((word) => word.length > 4 && word.endsWith('ly') && !NOT_ADVERBS.has(word)))]
  if (adverbs.length) out.push(`${plural(adverbs.length, 'adverb')}: ${list(adverbs.slice(0, 3).map(quote))}${adverbs.length > 3 ? ' and more' : ''}.`)
  return out.join(' ')
}

/** Ask for a word aim for the page in front (word-aim.tsx answers it). */
const askAim = (): void => void window.dispatchEvent(new CustomEvent('haligtree:aim'))

/**
 * The tools as rows for a note's own menu, its one “Writing tools” line. Proofread lives here only, never also as a line
 * of the “…” itself (the owner, 17 Dec: "“Proofread” sits in both the note's “⋯” and Writing tools"). A page of Writing
 * has them all; any other note (an Inbox note, a gem, a question) the two that act on it (`writing` false), as word aims
 * and marking as you write are Writing's.
 */
export function writerMenu(editor: Editor | null, report: (text: string) => void, writing = true): { label: string; run: () => void }[] {
  return [
    // Focusing on a sentence or paragraph is the quiet room's own: it is chosen there, where it shows.
    ...(writing ? [{ label: 'Set a word aim', run: askAim }] : []),
    ...(editor ? [
      // The prose lines answer at once, as the quiet room's card does; the grammar checker loads on first use, so its
      // count follows as a notice of its own, only when it found something. Waiting for it left the row silent a beat.
      { label: 'How it reads', run: () => (report(proseReport(editor)), void grammarSentence(editor.state.doc).then((line) => line && report(line), () => {})) },
      { label: 'Proofread', run: askProofread },
      ...(writing ? [{ label: checkingLive() ? 'Stop marking mistakes as I write' : 'Mark mistakes as I write', run: () => markLive(!checkingLive()) }] : [])
    ] : [])
  ]
}

/**
 * Marking mistakes as you write turned on or off from the page's menu: the menu closes, so its notice says what changed,
 * with Undo (the switch in the tools panel shows its own state and needs none).
 */
const markLive = (on: boolean): void => {
  setCheckingLive(on)
  chime(on ? 'on' : 'off')
  toast(on ? 'Mistakes are marked as you write' : 'Mistakes are no longer marked as you write', () => (setCheckingLive(!on), chime(on ? 'off' : 'on')))
}


/** The tools in the quiet room's foot: Dim all but (off, line, sentence, paragraph), Aim, and the report over the foot. */
export function WriterTools({ editor, proof = false, live = proof, reads = true }: { editor: Editor | null; /** "How it reads": Writing's, never the Journal's (the owner, 6 Dec: "remoive 'how it reads' from journal"); a day's pages are not marked for style. */ reads?: boolean; /** Proofread and the grammar line in the report: Writing and the Journal. */ proof?: boolean; /** "Check as I write" too: Writing only, so a day's pages are never marked up as they are written. */ live?: boolean }): React.JSX.Element {
  const focus = useFocus()
  const [report, setReport] = useState<string | null>(null)
  const [checking, setChecking] = useState(checkingLive)
  // How many Proofread found ("Proofread · 7", "Proofread · 0"), while it runs (proofread.tsx says).
  const [found, setFound] = useState<number | null>(null)
  useEffect(() => {
    const heard = (event: Event): void => setFound((event as CustomEvent<number | null>).detail)
    window.addEventListener('haligtree:proofread-count', heard)
    return () => window.removeEventListener('haligtree:proofread-count', heard)
  }, [])
  // The prose lines show at once; the grammar line (Writing and the Journal) has its own line kept under them from the
  // start, said as being read until it is. It grew in above the prose lines once read, so the card jumped as it opened.
  const [grammar, setGrammar] = useState<string | null>(null)
  const asked = useRef(0)
  const ask = (): void => {
    asked.current += 1
    if (report || !editor) return void (chime('fold'), setReport(null), editor?.commands.focus())
    chime('open')
    editor.commands.focus()
    setGrammar(null)
    setReport(proseReport(editor))
    if (!proof) return
    const mine = asked.current
    void grammarSentence(editor.state.doc).then((line) => asked.current === mine && setGrammar(line), () => asked.current === mine && setGrammar(''))
  }
  // One quiet bar, as Dia or Apple would draw it: the one thing asked for most ("How it reads") said in words, and the
  // rest (Focus, Word aim, Proofread, marking mistakes, a sound) behind one "Tools" control. It was a wall of nine
  // outlined pills across the foot, every tool as loud as the next.
  // On one line always: in a narrow window "How it reads" broke into three stacked words over the bar.
  const quiet = 'cursor-pointer rounded-md px-2 py-1 whitespace-nowrap text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground data-on:text-foreground data-[state=open]:bg-foreground/[0.05] data-[state=open]:text-foreground'
  // The panel is built as Display's Sort and View popover is: a small heading over each group, its rows in an island.
  const row = 'flex w-full cursor-pointer items-center justify-between gap-3 px-2 py-1.5 text-left text-control text-foreground transition-colors hover:bg-accent/50'
  // Focus's three as tiles, the way Display's "View as" draws its choices.
  const tile = 'flex cursor-pointer items-center justify-center rounded-md px-1 py-1.5 whitespace-nowrap text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground data-on:bg-accent data-on:text-foreground'
  // A tool that opens something of its own (Word aim's question, Proofread) closes the panel first.
  const [open, setOpen] = useState(false)
  const lit = focus !== 'off' || checking
  return (
    <span data-writer-tools className="flex items-center gap-1">
      {report && (
        <span data-prose-report aria-busy={(proof && grammar === null) || undefined} className="mf-report-in absolute inset-x-0 bottom-full mx-auto mb-2 max-w-[40rem] px-6 text-center text-body text-(--mf-muted-strong) text-pretty">
          {report}
          {proof && grammar !== '' && <span data-grammar-line className={`block min-h-[1lh] transition-opacity duration-300 ${grammar === null ? 'text-muted-foreground' : 'mf-report-in'}`}>{grammar ?? 'Reading it through for grammar…'}</span>}
        </span>
      )}
      {reads && <button type="button" data-report-ask data-on={!!report || undefined} className={quiet} onClick={ask}>How it reads</button>}
      {/* Proofread at work stays in sight with its count, where it is clicked again to stop, never hidden in Tools. */}
      {proof && found !== null && <button type="button" data-proofread-ask data-on className={quiet} onClick={() => (setReport(null), askProofread())}>Proofread<span data-proof-count className="tabular-nums"> · {found}</span></button>}
      <Popover modal={false} open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" data-room-tools data-on={lit || undefined} className={`${quiet} inline-flex items-center gap-1.5`}>
            <SlidersHorizontal className="size-3.5" />Tools{lit && <span aria-hidden className="size-1.5 rounded-full shrink-0 bg-primary" />}
          </button>
        </PopoverTrigger>
        <PopoverContent data-room-tools-panel side="top" align="end" className={`z-[70] w-72 gap-0 p-2 text-control ${POP_ISLANDS}`} onCloseAutoFocus={(event) => (event.preventDefault(), !document.querySelector('[data-ask]') && editor?.commands.focus())}>
          {/* Each says what it does; pressed again, it is off. */}
          <Island compact name="Dim all but" title={<span data-focus-label>Dim all but…</span>}>
            <div className="grid grid-cols-[repeat(2,minmax(min-content,1fr))] gap-1 p-1">
              {([['off', 'Whole page'], ['line', 'Line'], ['sentence', 'Sentence'], ['paragraph', 'Paragraph']] as const).map(([to, label]) => (
                <button key={to} type="button" data-focus={to} data-on={focus === to || undefined} aria-pressed={focus === to} className={tile} onClick={() => setFocus(to === 'off' || focus === to ? 'off' : to)}>{label}</button>
              ))}
            </div>
          </Island>
          <Island compact title="While you write">
            <button type="button" data-aim-ask className={row} onClick={() => (setOpen(false), askAim())}>Word aim…</button>
            {proof && found === null && <button type="button" data-proofread-ask className={row} onClick={() => (setOpen(false), setReport(null), askProofread())}>Proofread</button>}
            {proof && live && (
              // The words name the switch and press it too, as Customize sidebar's "Show counts" row does.
              <label className="flex w-full cursor-pointer items-center justify-between gap-3 px-2 py-1.5 text-control text-foreground transition-colors hover:bg-accent/50">
                <span>Mark mistakes as I write</span>
                <Switch data-grammar-live checked={checking} onCheckedChange={(on) => (setCheckingLive(on), setChecking(on), chime(on ? 'on' : 'off'))} />
              </label>
            )}
            <WritingSound className={`${row} justify-start`} />
          </Island>
        </PopoverContent>
      </Popover>
    </span>
  )
}
