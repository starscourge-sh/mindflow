import type { JSONContent } from "@tiptap/react"
import { READING_PACE } from "../../../../main/word-count"

/**
 * What the contents rail needs to be drawn from a stored note, before its editor is made (a long note's first
 * screen, first-screen.tsx), and what the editor's own rail takes over from it so the swap changes nothing seen.
 */

/** The app's one reading pace (word-count.ts), for "N min left": the rail's own 230 put a minute's gap between it and every "min read". */
export const WORDS_A_MINUTE = READING_PACE

/** Where the rail stands open beside the note, when there is room for it. */
export type Wide = { left: number; width: number }

/** The rail as a first screen drew it: what its editor's rail starts from. */
export type Stood = { wide: Wide | null; at: number; minutes: number }

/** One heading of a stored note, with the top-level block it is in. */
export type StoredHeading = { level: number; text: string; block: number }

const textOf = (node: JSONContent): string => (node.type === "text" ? node.text ?? "" : (node.content ?? []).map(textOf).join(""))

/**
 * Every heading in a stored note, in order, as headings.ts `headingsInDoc` finds them in an editor's: a heading, and
 * a folded one (a `details` whose content carries the rank), those inside other blocks too.
 */
export function storedHeadings(doc: JSONContent): StoredHeading[] {
  const out: StoredHeading[] = []
  const walk = (node: JSONContent, block: number): void => {
    const folded = node.type === "details"
    const rank = node.type === "heading" ? node.attrs?.level : folded && (node.content?.length ?? 0) > 1 ? node.content?.[1]?.attrs?.level : null
    if (typeof rank === "number") {
      const text = textOf(folded ? node.content![0] : node).trim()
      if (text) out.push({ level: rank, text, block })
      if (!folded) return
    }
    for (const child of node.content ?? []) walk(child, block)
  }
  ;(doc.content ?? []).forEach((one, index) => walk(one, index))
  return out
}

/** An element's left edge in the box it is laid in, whatever slides or zooms it on its way there. */
export const laidAt = (el: HTMLElement, box: HTMLElement): number => {
  let left = 0
  for (let at: HTMLElement | null = el; at && at !== box; at = at.offsetParent as HTMLElement | null) left += at.offsetLeft
  return left
}

/**
 * Where the rail goes beside the note at `page`: open at the right of the words when there is room for its words, else
 * the note's own right room grows to clear the rail's line (null: the rail peeks, the line alone until pointed at).
 * Measured with the rail at rest, never while it is open over the words.
 */
export function railRoom(nav: HTMLElement, page: HTMLElement, rail: boolean, stays: boolean): Wide | null {
  page.style.paddingRight = ""
  const words = page.getBoundingClientRect().right - parseFloat(getComputedStyle(page).paddingRight)
  // The rail, with room right of the words, stands open there, as uiarc's does: no fold to open, nothing moving.
  if (rail && stays) {
    // Where the note is laid, not where it is drawn this frame: read while the page was still sliding in, the rail was
    // placed by where the words had been and stood over them from then on (16 Dec).
    const holder = nav.offsetParent as HTMLElement | null
    const end = holder ? laidAt(page, holder) + page.offsetWidth - parseFloat(getComputedStyle(page).paddingRight) : 0
    // Only with room for its words (13 rem, so at every app size); short of it, it peeks: the line alone
    // until pointed at (the owner, 9 Dec: "if there isn't enough space rather default to peeking").
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 17
    const room = holder ? holder.clientWidth - end - 2 * rem : 0
    if (holder && room >= 13 * rem) return { left: Math.round(end + 1.5 * rem), width: Math.round(Math.min(17 * rem, room)) }
  }
  const over = words + 12 - nav.getBoundingClientRect().left
  if (over > 0) page.style.paddingRight = `${parseFloat(getComputedStyle(page).paddingRight) + over}px`
  return null
}

/** The rail a first screen drew, for the editor's rail that takes its place a moment later (and no longer than that). */
const stood = new Map<string, Stood & { when: number }>()
export const leaveStanding = (id: string, rail: Stood): void => void stood.set(id, { ...rail, when: Date.now() })
export function standing(id: string | number | null | undefined): Stood | null {
  const found = id == null ? undefined : stood.get(String(id))
  return found && Date.now() - found.when < 5000 ? found : null
}

/**
 * The rail's foot, as the editor's rail words it (its head, with the minutes rolling, is rail-head.tsx). Before the
 * first heading it is null: its room kept, empty, so the list centred beside the note never moves when it comes.
 */
export const railFoot = (text: string | undefined): React.ReactNode => (text === undefined ? null : <>Reading <b>{text}</b></>)
