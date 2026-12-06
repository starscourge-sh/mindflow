/**
 * "Open over the page", as Arc's and Dia's peek: one thing (a note, a task, a goal, a PDF, a web page, a source, an
 * event) opened in a large panel floating over the page you are on, live and editable, drawn by the same parts as
 * its own tab. The page stays where it was under it; Esc or a click outside puts it away, and its bar hands it on to
 * a tab or to the side. Only things open there: the app's own pages (Home, Writing, Gems, Tasks, Settings) never do.
 * The panel itself is components/haligtree/over-page.tsx; this file is how the rest of the window reaches it.
 */

/** The kinds of thing that open over the page: a thing of its own, never a list or a page of the app. */
const KINDS = ['capture', 'article', 'nugget', 'question', 'goal', 'task', 'pdf', 'web', 'person', 'character', 'work', 'source', 'event']
export const fitsOver = (type: string): boolean => KINDS.includes(type)

export type OverAsk = { type: string; id: string; /** Where it grows from: the row or link it was opened on. */ from?: DOMRect | null; /** A PDF's page or an EPUB's place, a web page's mark. */ at?: string }
export const OVER = 'haligtree:over-page'

/** Open one thing over the page (the main window only), growing from `from` (an element or its box) when given. */
export function openOver(type: string, id: string, from?: Element | DOMRect | null, at?: string): void {
  if (!fitsOver(type)) return
  const box = from instanceof Element ? from.getBoundingClientRect() : from ?? null
  window.dispatchEvent(new CustomEvent<OverAsk>(OVER, { detail: { type, id, from: box, at } }))
}

/**
 * Whether the press or key being answered now was inside the panel: a link followed in what it holds stays in it,
 * a step on with Back, while the same link anywhere else opens in the page as it always has.
 */
let inside = false
if (typeof window !== 'undefined') {
  const note = (event: Event): void => void (inside = event.target instanceof Element && !!event.target.closest('[data-over-page]'))
  window.addEventListener('pointerdown', note, true)
  window.addEventListener('keydown', note, true)
}

type Take = (type: string, id: string, at?: string) => void
let taker: Take | null = null
/** Taken by the panel while it is open; given back as it closes. */
export const overTake = (take: Take): (() => void) => ((taker = take), () => void (taker === take && (taker = null)))
/** Asked first by every way a thing opens in the page (a PDF, a web page, a person, a link): taken here when it was asked from inside the panel. */
export function overTakes(type: string, id: string, at?: string): boolean {
  if (!taker || !inside || !fitsOver(type)) return false
  taker(type, id, at)
  return true
}
