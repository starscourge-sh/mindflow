import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useLive } from '@/lib/haligtree'
import { notes, type NoteTable } from '@/lib/notes'
import { placeOf } from '@/lib/note-place'
import { LOOK_FIELD } from '@/lib/page-look-keys'
import { chime } from '@/lib/sound'
import type { PageWidth } from '@/lib/reading'
import { MARGIN_ASKED } from '@/extensions/margin-notes'
import { PAGE_LOOK } from '@/extensions/line-numbers'
import { toast } from './ui'
import './page-looks.css'

/**
 * How one note's page can look, from the owner's commonplace-book references (29 Nov: the Legacy and Heroine's Journey
 * pages). Each is a choice made on one note, in its ⋯ menu's “Look”, and off until asked for, as “Scrapbook look” is:
 *  - “Subject and date”: the head as a printed form, the date it was begun set as a rubber stamp (item 248).
 *  - “Margin”: a narrow column beside the words: where a quote or gem came from, in a hand, and a quote's opening mark
 *    hung out into it (item 249); and notes of your own beside a block (item 109, extensions/margin-notes.ts).
 *  - “Book furniture”: page numbers down a long note, its sections as printed tabs on the fore-edge, and a ribbon
 *    where you stopped reading (item 256).
 *  - “Pictures' palette”: every picture in the note drawn toward one palette, sepia, two inks or black and white (257).
 *  - “Dictionary entry”: a kept word set as a dictionary prints it (item 255).
 * Only the look: the words and pictures are as they were, and each is kept in the note's own hidden property, so it
 * travels with the note.
 */
export type Palette = 'sepia' | 'duotone' | 'mono'
export type PageLooks = { form: boolean; margin: boolean; furniture: boolean; palette: Palette | null; entry: boolean; width: PageWidth | null }
const FIELD = LOOK_FIELD
const PALETTES: { id: Palette; label: string; hint: string }[] = [
  { id: 'sepia', label: 'Sepia', hint: 'Warm browns, as old prints fade' },
  { id: 'duotone', label: 'Two inks', hint: 'Each picture in the page’s ink and paper' },
  { id: 'mono', label: 'Black and white', hint: 'Many sources made one set' }
]

export const usePageLooks = (table: NoteTable | undefined, id: string): PageLooks => {
  const fields = useLive<Record<string, unknown>>(() => (table ? notes.fields(table, id) : Promise.resolve({})), {}, [table, id], undefined, `pagelooks:${table}:${id}`)
  const palette = fields[FIELD.palette]
  return {
    form: !!fields[FIELD.form],
    margin: !!fields[FIELD.margin],
    furniture: !!fields[FIELD.furniture],
    palette: palette === 'sepia' || palette === 'duotone' || palette === 'mono' ? palette : null,
    entry: !!fields[FIELD.entry],
    width: fields[FIELD.width] === 'narrow' || fields[FIELD.width] === 'wide' || fields[FIELD.width] === 'full' ? (fields[FIELD.width] as PageWidth) : null
  }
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
export function pageLookLines(table: NoteTable, id: string, looks: PageLooks, has: { source: boolean; word: boolean }): (Line | { label: string; items: Line[] })[] {
  const line = (key: 'form' | 'margin' | 'furniture' | 'entry', label: string, hint: string, on: string | (() => string), off: string): Line => ({
    label, hint, on: looks[key], run: () => flip(table, id, key, looks[key] || null, !looks[key] || null, looks[key] ? off : typeof on === 'string' ? on : on())
  })
  // Said only when true: on a page too narrow for the column, the source stays under the words until it is wider.
  const marginSaid = (): string => (marginFits(id) ? (has.source ? 'The margin is on: its source sits in it now' : 'The margin is on: write in it from a line’s “⋮⋮” menu') : 'The margin is on: it shows when the page is wider')
  return [
    line('form', 'Subject and date', 'Its head as a printed form, the day it was begun stamped', 'Subject and date on, for this note only', 'The plain head is back'),
    line('margin', 'Margin', 'A column beside the words for your own notes and where it came from', marginSaid, 'The margin is put away'),
    line('furniture', 'Book furniture', 'Page numbers, tabs for its sections, a ribbon where you stopped', 'Book furniture on, for this note only', 'Book furniture put away'),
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
export const PAGE_LOOK_LABELS = /^(Subject and date|Margin|Book furniture|Dictionary entry|Pictures’ palette)$/

/** The two shared filters (the stamp's uneven ink, the two-ink pictures), drawn once in the window. */
function useFilters(): void {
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
export function PageLooksMark({ looks, own }: { looks: PageLooks; own?: { table: NoteTable; id: string } }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  useFilters()
  // A note asked for in this page's margin (extensions/margin-notes.ts): the margin has to be drawn for it to stand in.
  useEffect(() => {
    if (!own || looks.margin) return
    const asked = (event: Event): void => {
      if (mark.current?.closest('[data-open]')?.contains((event as CustomEvent<Node>).detail)) void notes.setField(own.table, own.id, FIELD.margin, true)
    }
    window.addEventListener(MARGIN_ASKED, asked)
    return () => window.removeEventListener(MARGIN_ASKED, asked)
  }, [own?.table, own?.id, looks.margin]) // eslint-disable-line react-hooks/exhaustive-deps
  // The note's own page width, over the one in Settings, on the pane that holds it: the columns the pane's own width
  // draws (split.css). A split pane that was given a width of its own keeps that one (the pane's own attribute).
  useLayoutEffect(() => {
    const holder = mark.current?.closest<HTMLElement>('[data-pane]')
    if (!holder || !looks.width || holder.hasAttribute('data-width')) return
    holder.dataset.width = looks.width === 'narrow' ? 'page' : looks.width
    return () => holder.removeAttribute('data-width')
  }, [looks.width])
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-open]')
    if (!pane) return
    pane.toggleAttribute('data-look-form', looks.form)
    pane.toggleAttribute('data-look-margin', looks.margin)
    pane.toggleAttribute('data-look-furniture', looks.furniture)
    if (looks.palette) pane.dataset.lookPalette = looks.palette
    else delete pane.dataset.lookPalette
    // What stands beside the words and measures them (the line numbers) is told the page changed under it.
    const told = (): void => pane.querySelectorAll('.tiptap').forEach((one) => one.dispatchEvent(new CustomEvent(PAGE_LOOK)))
    told()
    return () => {
      for (const name of ['data-look-form', 'data-look-margin', 'data-look-furniture', 'data-look-palette']) pane.removeAttribute(name)
      told()
    }
  }, [looks.form, looks.margin, looks.furniture, looks.palette])
  return <span ref={mark} hidden />
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
/** "OCT 09 2025", as a date stamp sets it. */
export const stamped = (iso: string): string => {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? '' : `${MONTHS[at.getMonth()]} ${String(at.getDate()).padStart(2, '0')} ${at.getFullYear()}`
}

/**
 * The head as a form (item 248): “subject :” over the note's own title (the first line of its words, under this), and
 * “date :” with the day it was begun stamped beside it, inked a little unevenly. Printed labels are the app's; the
 * subject is the person's own title, untouched. A note begun the day after the last reads on from it, as stamped
 * pages do.
 */
export function FormHead({ begun }: { begun: string }): React.JSX.Element {
  const date = stamped(begun)
  // “subject :” stands over the title: with the title scrolled up out of sight, the label goes with it, never left over
  // nothing (13 Dec sheets). Asked of the title's own place on each scroll, whichever box scrolls (the words' own, or
  // the whole pane in a narrow window, where the words' box has nothing to scroll and a scroll timeline faded the label
  // at the very top).
  // The note's own words, the first editor after the head, never another in the pane: with the window narrow, the
  // details drawn in it bring their own (“Type @ and a name…”), and its first line, out of sight, read as the title gone.
  const NOTE_WORDS = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain):not([data-first-screen])'
  const head = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = head.current
    const pane = el?.closest<HTMLElement>('[data-open]')
    if (!el || !pane) return
    let frame = 0
    const look = (): void => {
      frame = 0
      // The title: the first line of words, never a widget the page puts before it. A page with a title of its own (its field over the words, which does not scroll) keeps the label over it.
      const title = pane.querySelector('[data-page-title]') ? null : [...([...pane.querySelectorAll(NOTE_WORDS)].find((one) => el.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING)?.children ?? [])].find((one) => /^(P|H[1-6])$/.test(one.tagName) && one.textContent?.trim())
      el.toggleAttribute('data-gone', !!title && title.getBoundingClientRect().bottom < el.getBoundingClientRect().bottom)
    }
    const ask = (): void => void (frame ||= requestAnimationFrame(look))
    look()
    pane.addEventListener('scroll', ask, { capture: true, passive: true })
    // And when the pane changes size: a window made narrow can put the words back at the top with no scroll to say so.
    const sized = new ResizeObserver(ask)
    sized.observe(pane)
    return () => (pane.removeEventListener('scroll', ask, { capture: true }), sized.disconnect(), cancelAnimationFrame(frame))
  }, [])
  // Ends where the words' page begins: pulled 4px into it, the words scrolled up under the stamp (together-looks, 12 Dec).
  return (
    <div ref={head} data-form-head aria-label={`Begun ${date}`} className="note-column mt-3 flex items-end justify-between gap-4 select-none">
      <span data-form-label>subject :</span>
      <span className="flex items-end gap-2">
        <span data-form-label>date :</span>
        <span data-stamp>{date}</span>
      </span>
    </div>
  )
}

/**
 * The note's words (the editor's own element), for a look that draws beside them, in their box (the editor's content,
 * which scrolls with them). The header is drawn before the editor; the editor lays its words into its box in an effect
 * of its own; and it can make its words afresh inside the same box when the note is read again. So the pane is watched,
 * and the words are taken again whenever the ones held have left the page: a look that held a box, or words no longer
 * on the page, measured nothing (Book furniture: 0 pages and no tabs, three runs, 2 and 3 Dec).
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
      // Where the margin rule starts: under the title, past the Properties strip (page-looks.css).
      box.style.setProperty('--mf-rule-top', `${underTitle(words)}px`)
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
  return blocks.slice(from + (titled ? 1 : 0)).find((one) => !one.matches('.ProseMirror-widget, [contenteditable="false"], .mf-property-holder'))
}

/**
 * How far down the words the body starts: its first line after the title, or, for a quote that is only its words (no
 * line after a title that spans the page over the margin), the title's foot. The source and the margin rule start
 * there, never over the words (the source lay across Walden's line, 6 Dec).
 */
function underTitle(words: HTMLElement): number {
  const first = bodyStart(words)
  if (first) return first.offsetTop
  const title = words.firstElementChild as HTMLElement | null
  return title ? title.offsetTop + title.offsetHeight : 0
}

/**
 * Where a quote or gem came from, in the margin column beside its first lines (item 249): “book, 2016 / from The
 * Revenge of Analog”, in the person's hand font, level with the words it belongs to. On a page too narrow for a
 * margin it is not drawn, and the source stays where it always is, under the words.
 */
export function MarginSource({ on, who, where, year }: { on: boolean; who?: string | null; where?: string | null; year?: string | null }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  const held = useWords(on, mark)
  const box = held?.box ?? null
  // Level with the words it belongs to: the first line after the title, in the margin column's own left edge (the
  // words' column is centred on a wide page, so both are read from it as it is, when its size changes).
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  useEffect(() => {
    const words = held?.words
    if (!words || !box) return setAt(null)
    const measure = (): void => {
      const style = getComputedStyle(words)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      // The margin column and the gap after it (where the block handle stands), in rem (page-looks.css).
      const column = ((parseFloat(style.getPropertyValue('--mf-margin-col')) || 0) + (parseFloat(style.getPropertyValue('--mf-margin-gap')) || 0)) * rem
      const from = underTitle(words)
      setAt({ left: words.offsetLeft + parseFloat(style.paddingLeft) - column, top: words.offsetTop + from })
      // The margin rule starts there, under the title, never through it.
      box.style.setProperty('--mf-rule-top', `${from}px`)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(words)
    return () => watch.disconnect()
  }, [held]) // eslint-disable-line react-hooks/exhaustive-deps
  const first = [who, year].filter(Boolean).join(', ')
  return (
    <>
      <span ref={mark} hidden />
      {box && at && (who || where) && createPortal(
        <aside data-margin-source aria-label="Source" style={{ left: at.left, top: at.top }}>
          {first && <span>{first}</span>}
          {where && <span>from {where}</span>}
        </aside>,
        box
      )}
    </>
  )
}

/** A page of a long note: as tall as a notebook's page is for its width (1 : 1.41). */
const PAGE_RATIO = 1.41

/**
 * Book furniture (item 256), each only where it says something true: a page number at the foot of each page of a
 * note longer than a page and a half; a printed tab on the fore-edge for each section (a heading after the title),
 * level with it, opening it on a click; and, in a note you have read into before, the ribbon laid where you stopped.
 * Measured when the words' box changes size (a ResizeObserver), never on each render.
 */
/**
 * A heading's own words, as written: the editor lays its own marks inside a heading (its level, "H2", its fold), which
 * are not editable and are not the heading's words, so they are left out (the tab read "H2The ice", 3 Dec).
 */
function wordsOf(head: HTMLElement): string {
  const walk = document.createTreeWalker(head, NodeFilter.SHOW_TEXT, {
    acceptNode: (text) => (text.parentElement?.closest('[contenteditable="false"], .ProseMirror-widget') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  })
  let words = ''
  for (let text = walk.nextNode(); text; text = walk.nextNode()) words += text.textContent ?? ''
  return words.replace(/\s+/g, ' ').trim()
}

export function Furniture({ on, place }: { on: boolean; /** The note's kept place's name (its documentId). */ place: string }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  const held = useWords(on, mark)
  const box = held?.box ?? null
  const [laid, setLaid] = useState<{ pages: number; page: number; edge: number; tabs: { top: number; label: string; at: number }[] }>({ pages: 0, page: 0, edge: 0, tabs: [] })
  // Read once as the note opens: where you stopped last time, before this visit moves it.
  const [ribbon] = useState(() => {
    const kept = placeOf(place)
    return kept && !kept.done && kept.top > 400 ? kept.top : null
  })
  // What the look is doing, on the pane for a probe to read: off, waiting (no words on the page yet), short (under a
  // page and a half and fewer than two sections: nothing true to draw), drawn.
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-open]')
    if (!pane) return
    pane.dataset.furnitureState = !on ? 'off' : !held ? 'waiting' : laid.pages || laid.tabs.length ? 'drawn' : 'short'
    return () => void delete pane.dataset.furnitureState
  }, [on, held, laid])
  useEffect(() => {
    const words = held?.words
    if (!box || !words) return
    const measure = (): void => {
      // A page is the words' own measure at a notebook's proportion, its gutters left out.
      const style = getComputedStyle(words)
      const page = Math.round((words.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) * PAGE_RATIO)
      const tall = words.getBoundingClientRect().height
      // The box is the note's own scroller, and the tabs stand in it, scrolling with the words: measured from its top
      // as seen, a look turned on scrolled down to "Day 7" laid that tab where Day 7 then stood, so it showed beside
      // "Birds" at the top of the note (13 Dec, the long run). From the top of what it scrolls instead.
      const top = box.getBoundingClientRect().top + box.clientTop - box.scrollTop
      const heads = [...words.querySelectorAll<HTMLElement>(':scope > h1, :scope > h2')].filter((head, at) => !(at === 0 && head === words.firstElementChild))
      // The fore-edge is the words' own right edge, just past their last letters: the pane's far right is where the
      // page's contents rail and its scroller's edge sit, and a tab there was under them and could not be clicked.
      const rect = words.getBoundingClientRect()
      const edge = Math.round(rect.right - parseFloat(getComputedStyle(words).paddingRight) - box.getBoundingClientRect().left + 16)
      // What it measured, on the pane for a probe to read when it draws nothing (data-furniture-measure).
      words.closest<HTMLElement>('[data-open]')?.setAttribute('data-furniture-measure', JSON.stringify({ page, tall: Math.round(tall), heads: heads.length, held: Math.round(words.getBoundingClientRect().height) }))
      setLaid({
        page,
        edge,
        pages: page > 0 && tall > page * 1.5 ? Math.floor(tall / page) : 0,
        tabs: heads.length >= 2 ? heads.slice(0, 12).map((head, at) => ({ top: Math.round(head.getBoundingClientRect().top - top), label: wordsOf(head).slice(0, 18), at })) : []
      })
    }
    const watch = new ResizeObserver(measure)
    watch.observe(words)
    return () => watch.disconnect()
  }, [held]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (at: number): void => {
    const words = held?.words
    const heads = words ? [...words.querySelectorAll<HTMLElement>(':scope > h1, :scope > h2')].filter((head, n) => !(n === 0 && head === words.firstElementChild)) : []
    chime('tap')
    heads[at]?.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth', block: 'start' })
  }
  return (
    <>
      <span ref={mark} hidden />
      {box && createPortal(
        <div data-furniture aria-hidden={laid.tabs.length ? undefined : true}>
          {Array.from({ length: laid.pages }, (_, n) => (
            <span key={n} data-page-number style={{ top: `${(n + 1) * laid.page}px` }}>{n + 1}</span>
          ))}
          {laid.tabs.map((tab) => (
            <button key={tab.at} type="button" data-fore-tab aria-label={`Go to ${tab.label}`} style={{ top: `${tab.top}px`, left: `${laid.edge}px` }} onClick={() => open(tab.at)}>{tab.label}</button>
          ))}
          {/* Hung just past the words' own edge, beside the tabs, never at a set distance from the pane's right: a narrow
              column (the quiet room's) ran its lines under it (13 Dec, the long run). */}
          {ribbon !== null && <span data-ribbon-mark title="Where you stopped" style={{ top: `${ribbon}px`, ...(laid.edge ? { left: `${laid.edge - 12}px`, right: 'auto' } : {}) }} />}
        </div>,
        box
      )}
    </>
  )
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

