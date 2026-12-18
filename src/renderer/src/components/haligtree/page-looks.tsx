import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useLive } from '@/lib/haligtree'
import { heardLock, notes, type NoteTable } from '@/lib/notes'
import { LOOK_FIELD } from '@/lib/page-look-keys'
import { chime } from '@/lib/sound'
import type { PageWidth } from '@/lib/reading'
import { PAGE_LOOK } from '@/extensions/line-numbers'
import { toast } from './ui'
import './page-looks.css'

/**
 * How one note's page can look, from the owner's commonplace-book references (29 Nov: the Legacy and Heroine's Journey
 * pages). Each is a choice made on one note, in its ⋯ menu's “Look”, and off until asked for:
 *  - “Margin”: a narrow column beside the words for notes of your own beside a block (item 109,
 *    extensions/margin-notes.ts), and a quote's opening mark hung out into it (item 249).
 *  - “Pictures' palette”: every picture in the note drawn toward one palette, sepia, two inks or black and white (257).
 *  - “Dictionary entry”: a kept word set as a dictionary prints it (item 255).
 * Only the look: the words and pictures are as they were, and each is kept in the note's own hidden property, so it
 * travels with the note.
 */
export type Palette = 'sepia' | 'duotone' | 'mono'
export type PageLooks = { reading?: boolean; margin: boolean; palette: Palette | null; entry: boolean; width: PageWidth | null; /** Read only until unlocked (lib/notes.ts `setNoteLock`). */ locked: boolean }
const FIELD = LOOK_FIELD
const PALETTES: { id: Palette; label: string; hint: string }[] = [
  { id: 'sepia', label: 'Sepia', hint: 'Warm browns, as old prints fade' },
  { id: 'duotone', label: 'Two inks', hint: 'Each picture in the page’s ink and paper' },
  { id: 'mono', label: 'Black and white', hint: 'Grey, so pictures from many places match' }
]

export const usePageLooks = (table: NoteTable | undefined, id: string): PageLooks => {
  const read = useLive<{ of: string; values: Record<string, unknown> } | null>(() => (table ? notes.fields(table, id).catch(() => ({})) : Promise.resolve({})).then((values) => ({ of: `${table}:${id}`, values })), null, [table, id], undefined, 'pagelooks')
  const fields = read?.of === `${table}:${id}` ? read.values : {}
  const palette = fields[FIELD.palette]
  return {
    // Not yet read for this note: its words wait unseen (PageLooksMark), never drawn first without the note's look. A
    // read that fails answers as no looks, so the words are never kept unseen by it.
    reading: !!table && read?.of !== `${table}:${id}`,
    margin: !!fields[FIELD.margin],
    palette: palette === 'sepia' || palette === 'duotone' || palette === 'mono' ? palette : null,
    entry: !!fields[FIELD.entry],
    width: fields[FIELD.width] === 'narrow' || fields[FIELD.width] === 'wide' || fields[FIELD.width] === 'full' ? (fields[FIELD.width] as PageWidth) : null,
    locked: !!fields[FIELD.locked]
  }
}

/**
 * Whether a note is locked, read only until unlocked, kept with it: every surface that writes a note reads it here (its
 * page, a split, the side pane, a peek, quick capture), so a note locked in one window is locked in all. ⌘K is told too.
 */
export function useNoteLocked(table: NoteTable | undefined, id: string): boolean {
  const looks = usePageLooks(table, id)
  useEffect(() => void (table && !looks.reading && heardLock(table, id, looks.locked)), [table, id, looks.reading, looks.locked])
  return looks.locked
}

/** One note's own page width, kept with it (Settings keeps the width every other page has). */
export function setNoteWidth(table: NoteTable, id: string, now: PageWidth | null, next: PageWidth): void {
  chime('slide')
  void notes.setField(table, id, FIELD.width, next).then(() => toast('This note keeps its own width', () => void notes.setField(table, id, FIELD.width, now)))
}

type Line = { label: string; hint: string; run: () => void; on: boolean; keep?: boolean }

/** One look turned on or off, said with its Undo. */
function flip(table: NoteTable, id: string, key: keyof typeof FIELD, now: unknown, next: unknown, said: string): void {
  chime(next ? 'on' : 'off')
  void notes.setField(table, id, FIELD[key], (next ?? null) as string | boolean | null).then(() => toast(said, () => void notes.setField(table, id, FIELD[key], (now ?? null) as string | boolean | null)))
}

/**
 * The note's lines for its “Look”: each a tick that says what it does. The source line only on a note that names a
 * source, the dictionary line only on a word: never a choice that would change nothing.
 */
export function pageLookLines(table: NoteTable, id: string, looks: PageLooks, has: { word: boolean }): (Line | { label: string; items: Line[] })[] {
  const line = (key: 'margin' | 'entry', label: string, hint: string, on: string | (() => string), off: string): Line => ({
    label, hint, on: looks[key], run: () => flip(table, id, key, looks[key] || null, !looks[key] || null, looks[key] ? off : typeof on === 'string' ? on : on())
  })
  // Said only when true: on a page too narrow for the column, it shows once the page is wider.
  const marginSaid = (): string => (marginFits(id) ? 'The margin is on: click beside a line to write in it' : 'The margin is on: it shows when the page is wider')
  return [
    line('margin', 'Margin', 'A column for your own notes', marginSaid, 'The margin is put away'),
    ...(has.word ? [line('entry', 'Dictionary entry', 'The word as a dictionary prints it', 'Set as a dictionary entry', 'The plain word is back')] : []),
    {
      label: 'Pictures’ palette',
      items: [
        { label: 'As taken', hint: 'Each picture in its own colours', on: !looks.palette, run: () => looks.palette && flip(table, id, 'palette', looks.palette, null, 'Its pictures are back in their own colours') },
        ...PALETTES.map((one) => ({ ...one, on: looks.palette === one.id, run: () => looks.palette !== one.id && flip(table, id, 'palette', looks.palette, one.id, `Its pictures in ${one.label.toLowerCase()}, for this note only`) }))
      ]
    }
  ]
}

/** The width a note's page needs for the margin column (page-looks.css, `@container note (min-width: 46rem)`). */
const MARGIN_FROM_REM = 46
/** Whether this note's page, as it stands now, is wide enough for the margin column. */
function marginFits(id: string): boolean {
  const page = document.querySelector(`[data-open="${CSS.escape(id)}"].note-pane > :first-child`)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  return !!page && page.getBoundingClientRect().width >= MARGIN_FROM_REM * rem
}

/** Every look's own label, for the ⋯ menu to place them under “Look” (note-extras.tsx). */
export const PAGE_LOOK_LABELS = /^(Margin|Dictionary entry|Pictures’ palette)$/

/** The two shared filters (the stamp's uneven ink, the two-ink pictures), drawn once in the window; Review's cards stamp with the same ink. */
export function useFilters(): void {
  useEffect(() => {
    if (document.getElementById('mf-page-filters')) return
    const holder = document.createElement('div')
    holder.id = 'mf-page-filters'
    holder.setAttribute('aria-hidden', 'true')
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'
    holder.innerHTML = `<svg width="0" height="0"><defs>
      <filter id="mf-stamp-ink" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="holes"/>
        <feComposite in="SourceGraphic" in2="holes" operator="in" result="inked"/><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="1" seed="3" result="m"/>
        <feDisplacementMap in="inked" in2="m" scale="1.4"/></filter>
      <filter id="mf-two-inks" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/>
        <feComponentTransfer><feFuncR type="table" tableValues=".16 .93"/><feFuncG type="table" tableValues=".13 .89"/><feFuncB type="table" tableValues=".2 .8"/></feComponentTransfer></filter>
    </defs></svg>`
    document.body.append(holder)
  }, [])
}

/** The pane's marks for the looks on, read by page-looks.css; a hidden span, nothing drawn of its own. */
export function PageLooksMark({ looks }: { looks: PageLooks }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  const waited = useRef(false)
  useFilters()
  // The note's own page width, over the one in Settings, on the note's own place in its pane (page-swap.tsx): the
  // columns a pane's own width draws (split.css). A split pane that was given a width of its own keeps that one (the
  // pane's own attribute). Never on the pane itself: the pane is shared with the page gone to next, which is made
  // while this note is still up, so it was laid out at this note's width and then glided to its own once the note was
  // taken down (the owner, 16 Dec, going from a Wide note to Goals: "i can see the goals page contract back to a
  // narrow screen").
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-pane]')
    const holder = mark.current?.closest<HTMLElement>('[data-page-place]') ?? pane
    if (!holder || !looks.width || pane?.hasAttribute('data-width')) return
    holder.dataset.width = looks.width === 'narrow' ? 'page' : looks.width
    return () => holder.removeAttribute('data-width')
  }, [looks.width])
  // The words wait unseen while the note's looks are read, then come in already wearing them, at their width at once:
  // a note with the “Margin” look first drew without its column, then glided wider and moved its words over (the
  // owner, 16 Dec: "why do i keep watching pages expand after opening them"). Its page's own wait (reads-in.tsx) is
  // not round a note opened beside its list, so it is held here.
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-open]')
    if (!pane) return
    if (looks.reading) {
      waited.current = true
      pane.setAttribute('data-looks-reading', '')
      return () => pane.removeAttribute('data-looks-reading')
    }
    if (!waited.current) return
    waited.current = false
    pane.setAttribute('data-looks-settling', '')
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => pane.removeAttribute('data-looks-settling')))
    return () => (cancelAnimationFrame(frame), pane.removeAttribute('data-looks-settling'))
  }, [looks.reading])
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-open]')
    if (!pane) return
    pane.toggleAttribute('data-look-margin', looks.margin)
    if (looks.palette) pane.dataset.lookPalette = looks.palette
    else delete pane.dataset.lookPalette
    // What stands beside the words and measures them (the line numbers) is told the page changed under it.
    const told = (): void => pane.querySelectorAll('.tiptap').forEach((one) => one.dispatchEvent(new CustomEvent(PAGE_LOOK)))
    told()
    return () => {
      for (const name of ['data-look-margin', 'data-look-palette']) pane.removeAttribute(name)
      told()
    }
  }, [looks.margin, looks.palette])
  return <span ref={mark} hidden />
}

/**
 * The note's words (the editor's own element), for a look that draws beside them, in their box (the editor's content,
 * which scrolls with them). The header is drawn before the editor; the editor lays its words into its box in an effect
 * of its own; and it can make its words afresh inside the same box when the note is read again. So the pane is watched,
 * and the words are taken again whenever the ones held have left the page: a look that held a box, or words no longer
 * on the page, measured nothing (three runs, 2 and 3 Dec).
 */
/** A note's own words in its pane: the editor's element in its box, not the first screen's copy. */
const WORDS = '.tiptap.ProseMirror:not([data-first-screen])'

function useWords(on: boolean, mark: React.RefObject<HTMLSpanElement | null>): { words: HTMLElement; box: HTMLElement } | null {
  const [found, setFound] = useState<{ words: HTMLElement; box: HTMLElement } | null>(null)
  useLayoutEffect(() => {
    const pane = on ? mark.current?.closest<HTMLElement>('[data-open]') : null
    if (!pane) return setFound(null)
    let held: HTMLElement | null = null
    // The editor's own words, never the first screen's drawn copy of them (first-screen.tsx, `data-first-screen`),
    // which wears the same classes and can stay in the pane beside the editor: held, it measured the copy's one
    // screen and called a 5,405px note "short" (3 Dec).
    // The pane can hold more than one editor (a note kept alive behind the open one, a small one in its header): the
    // note's own words are the one on show, the tallest of those (3 Dec: two editors, the first a short one, so a
    // 5,405px note read as "short").
    const shown = (one: HTMLElement): boolean => one.getClientRects().length > 0 && !one.closest('[hidden], [inert]')
    // Chosen again whenever the pane changes, never kept from the first look: the note's editor can still be empty
    // and smaller than a header's one-line editor when the look first runs (3 Dec: it held a 22px editor for good).
    const look = (): void => {
      const best = [...pane.querySelectorAll<HTMLElement>(WORDS)].filter(shown).sort((a, b) => b.scrollHeight - a.scrollHeight)[0] ?? null
      if (best === held) return
      held = best
      setFound(held?.parentElement ? { words: held, box: held.parentElement } : null)
    }
    look()
    // At most once a frame, and only for nodes coming or going (not each letter typed): a burst of changes is one look.
    let frame = 0
    const watch = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(() => ((frame = 0), look())) })
    watch.observe(pane, { childList: true, subtree: true })
    return () => (watch.disconnect(), cancelAnimationFrame(frame))
  }, [on, mark])
  return found
}

/**
 * The page's two gutters as they are drawn, measured from the words (their padding, which changes with the page's
 * width, the pane's and the margin look), set on the words' box for a picture run “Across the margin” to reach exactly
 * to them and never past (page-looks.css). Measured when the words change size, never on each render.
 */
export function Gutters(): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  const held = useWords(true, mark)
  useEffect(() => {
    if (!held) return
    const { words, box } = held
    // The picture's own width and its step left, in pixels, from the words as drawn: their whole width (gutters in)
    // less 1rem a side. Pixels, so no other rule's margin or percentage (a centred picture's auto margins, a frame's
    // padding) can widen it past the page (3 Dec: the variables never reached it and it ran 190px past the edge).
    const measure = (): void => {
      const style = getComputedStyle(words)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      box.style.setProperty('--mf-bleed-width', `${Math.max(0, words.clientWidth - 2 * rem)}px`)
      box.style.setProperty('--mf-bleed-left', `${Math.min(0, rem - parseFloat(style.paddingLeft))}px`)
      // Where the margin rule starts: at the first line of the words, past the Properties strip (page-looks.css).
      box.style.setProperty('--mf-rule-top', `${wordsTop(words)}px`)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(words)
    return () => watch.disconnect()
  }, [held])
  return <span ref={mark} hidden />
}

/** The first block of the body: after the title (the first line, words or a heading), past the Properties strip and
 * any other widget the editor lays there. */
export function bodyStart(words: HTMLElement): HTMLElement | undefined {
  const blocks = [...words.children] as HTMLElement[]
  // In Writing the Properties stand before the first line (property-lines.ts, `top`): the title is the line after them.
  const from = blocks[0]?.matches('.mf-property-holder') ? 1 : 0
  const titled = /^(P|H1|H2|H3)$/.test(blocks[from]?.tagName ?? '')
  return blocks.slice(from + (titled ? 1 : 0)).find((one) => !one.matches(NOT_WORDS))
}

/** What the editor lays among the words that is not the person's writing: the Properties strip, a widget. */
const NOT_WORDS = '.ProseMirror-widget, [contenteditable="false"], .mf-property-holder'

/** Where the words begin: their first line, past the Properties strip. The margin and its rule start there. */
function wordsTop(words: HTMLElement): number {
  return ([...words.children] as HTMLElement[]).find((one) => !one.matches(NOT_WORDS))?.offsetTop ?? 0
}

/**
 * The margin's rule runs beside every line of the words, from the first: no line is pulled out over the column as "the
 * title" any more (the owner, 16 Dec: "what is the title?"). The source no longer stands in the margin (cut list #4): it
 * showed twice, beside the words and as "said by" under them; the margin is for the person's own notes.
 */
export function MarginRule({ on }: { on: boolean }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  const held = useWords(on, mark)
  useEffect(() => {
    const words = held?.words, box = held?.box
    if (!words || !box) return
    // The margin rule runs beside every line of the words, the first included.
    const measure = (): void => void box.style.setProperty('--mf-rule-top', `${wordsTop(words)}px`)
    const watch = new ResizeObserver(measure)
    watch.observe(words)
    return () => watch.disconnect()
  }, [held])
  return <span ref={mark} hidden />
}

/**
 * A kept word as a dictionary prints it (item 255, the "love / [luv] noun" card on the oxblood wall): the word large in
 * a serif, its sound and part of speech under it, the meaning in small serif, on a panel a shade from the page. Made by
 * the app from the word's own fields, so it is a panel of its own, apart from the person's words under it.
 */
export function DictionaryEntry({ word, phonetic, part, meaning }: { word: string; phonetic?: string; part?: string; meaning?: string }): React.JSX.Element {
  const sound = phonetic ? (/^[[/]/.test(phonetic) ? phonetic : `[${phonetic}]`) : ''
  return (
    <section data-dictionary-entry aria-label={`${word}, as a dictionary entry`} className="note-column mt-3 mb-1">
      <div data-entry-panel>
        <span data-entry-word>{word}</span>
        {(sound || part) && <span data-entry-said>{[sound, part].filter(Boolean).join(' ')}</span>}
        {meaning ? <p data-entry-meaning>{meaning}</p> : <p data-entry-meaning data-entry-none>No meaning kept yet: write it in its details.</p>}
      </div>
    </section>
  )
}

