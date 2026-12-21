import { useEffect, useRef } from 'react'
import { chime } from './sound'

/** How a list picks with the mouse and keys, the same in every list. */
export type Picking = {
  /** A row clicked: ⌘ and ⇧ pick and say true; a plain click lets the picked ones go and says false, so the row opens. */
  click: (event: { metaKey: boolean; shiftKey: boolean; altKey: boolean }, id: string) => boolean
  /** ⇧↑ ⇧↓ or ⇧K ⇧J: from the anchor (or the row the cursor left) to the row it reached. */
  extend: (from: string | undefined, to: string) => void
  /** x, or a menu's "Select": one row in or out, the anchor moved to it. */
  toggle: (id: string) => void
}

/** The lists showing now, each asked what is picked with a row (`pickedWith`). */
const lists = new Set<(id: string, letGo: boolean) => string[] | null>()
/**
 * Every row picked with this one, itself among them, in whichever list it is picked in: those scrolled out of sight too,
 * which the page does not draw. None when it is not one of several. `letGo`: they are going, so the list picks nothing any
 * more. A drop onto the sidebar asks it (components/haligtree/split-drop.tsx), from every list there is: it read the rows
 * drawn on the page, so of 200 picked notes only the 20 in sight went.
 */
export const pickedWith = (id: string, letGo = false): string[] => {
  for (const list of lists) {
    const picked = list(id, letGo)
    if (picked) return picked
  }
  return []
}

/**
 * Picking as Finder does it. ⌘-click puts one row in or takes it out, keeping
 * the rest. ⇧-click picks every row from the anchor (the last row clicked) to
 * this one, on top of what ⌘ picked before, and a second ⇧-click redraws that
 * run rather than adding another. ⇧↑ and ⇧↓ grow or shrink the run the same
 * way. A plain click picks just that row: the others let go, and it opens.
 * `order` is the rows as shown, top to bottom, or how to read them as they stand.
 */
export function usePicking(order: string[] | (() => string[]), chosen: string[], setChosen: (ids: string[]) => void, { can = () => true }: { can?: (id: string) => boolean } = {}): Picking {
  const read = typeof order === 'function' ? order : () => order
  const now = useRef({ read, chosen, setChosen, can })
  now.current = { read, chosen, setChosen, can }
  useEffect(() => {
    const answer = (id: string, letGo: boolean): string[] | null => {
      const { chosen, setChosen } = now.current
      if (chosen.length < 2 || !chosen.includes(id)) return null
      if (letGo) setChosen([])
      return chosen
    }
    lists.add(answer)
    return () => void lists.delete(answer)
  }, [])
  // Where a run starts, and what was picked before the run, which it never takes away.
  const anchor = useRef<string | null>(null)
  const base = useRef<string[]>([])
  // The row the last run reached: a key run goes on from it, and from anywhere else starts again.
  const end = useRef<string | null>(null)
  const span = (a: string, b: string): string[] => {
    const { read, can } = now.current
    const order = read()
    const i = order.indexOf(a)
    const j = order.indexOf(b)
    if (i < 0 || j < 0) return can(b) ? [b] : []
    return order.slice(Math.min(i, j), Math.max(i, j) + 1).filter(can)
  }
  const toggle = (id: string): void => {
    const { chosen, setChosen, can } = now.current
    if (!can(id)) return
    const next = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id]
    chime(chosen.includes(id) ? 'off' : 'on')
    anchor.current = id
    base.current = next
    setChosen(next)
  }
  const run = (from: string | undefined, to: string): void => {
    const { read, chosen, setChosen } = now.current
    const order = read()
    // The keys moved on since the run's last step (plain J, a click), or its picks were let go (Esc): the run starts
    // again from the row the cursor is on, on top of what is picked, as Finder's ⇧↓ does from the row last picked.
    if (from && order.includes(from) && (from !== end.current || (now.current.can(from) && !chosen.includes(from)))) {
      anchor.current = from
      base.current = chosen
    } else if (!anchor.current || !order.includes(anchor.current)) {
      anchor.current = from && order.includes(from) ? from : to
      base.current = chosen
    }
    end.current = to
    const next = [...new Set([...base.current, ...span(anchor.current, to)])]
    chime(next.length >= chosen.length ? 'on' : 'off')
    setChosen(next)
  }
  const click: Picking['click'] = (event, id) => {
    if (event.metaKey && !event.altKey) return (toggle(id), true)
    // ⇧⌥-click is not a pick: it opens the row over the page (lib/over-page.ts).
    if (event.shiftKey && !event.altKey) return (run(undefined, id), true)
    anchor.current = id
    base.current = []
    if (now.current.chosen.length) now.current.setChosen([])
    return false
  }
  return { click, extend: run, toggle }
}
