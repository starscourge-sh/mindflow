import { useEffect, useState, type ReactNode } from 'react'
import { Bookmark, ChevronRight } from 'lucide-react'
import { haligtree, landing } from '@/lib/haligtree'
import { cn } from '@/lib/cn'
import { OUT, RoomIn } from './carry'
import { num } from '../../../../main/dates'

/**
 * Favorites in the List sidebar takes a carried row as a group in a list does (kept-groups.tsx `GroupBlock`): its panel is
 * always there, faint, with its name; under the hand it deepens, a row's room opens where the row would land and what is
 * below makes way. A dashed “Add to Favorites” box used to stand over its own name there (the owner, 16 Dec: grouping
 * "would help you know the look and feel of what dropping into favorites should be").
 */

/** Where a carried row would land among the favorites; `held` once let go there, until its own row stands in the room. */
export type PinRoom = { at: number; held: string[]; /** Its row is in: shut with no glide, and so it stays until the next carry. */ done?: boolean }

/** The room under the hand, read against the rows as they lie with no room open, so it never moves what it is read from. */
export function usePinRoom(pins: { id: string }[]): { room: PinRoom | null; hold: (ids: string[]) => void } {
  const [room, setRoom] = useState<PinRoom | null>(null)
  useEffect(() => {
    const onOver = (event: Event): void => {
      const { y } = (event as CustomEvent<{ y: number }>).detail
      const list = document.querySelector<HTMLElement>('[data-pin-rooms]')
      if (!list) return
      let top = list.getBoundingClientRect().top
      let at = 0
      for (const row of list.querySelectorAll<HTMLElement>('[data-pin-row]')) {
        if (y < top + row.offsetHeight / 2) break
        top += row.offsetHeight
        at++
      }
      setRoom((was) => (was?.at === at && !was.held.length ? was : { at, held: [] }))
    }
    window.addEventListener('haligtree:side-over', onOver)
    return () => window.removeEventListener('haligtree:side-over', onOver)
  }, [])
  // Its row is in, so the room is done with: marked so, never let go. Kept open for the row, it opened again, empty, when
  // that row was later taken out of Favorites; let go (null), it glided shut under the row just drawn in its place, and
  // the panel stood a row taller for a frame and shrank back (folders, 19 Dec: 210, 267, then down to 212), as this
  // runs before the frame is drawn. Done, it stays shut with no glide until the next carry asks for a room.
  useEffect(() => {
    if (room && !room.done && room.held.some((id) => pins.some((pin) => pin.id === id))) setRoom({ at: room.at, held: [], done: true })
  }, [room, pins])
  return { room, hold: (ids) => setRoom((was) => ({ at: was?.at ?? 0, held: ids })) }
}

/** The order with these let go at `at`, shown at once and kept. */
export const keepPinOrder = (order: string[]): Promise<unknown> =>
  landing([[haligtree.settings, (was: Awaited<ReturnType<typeof haligtree.settings>>) => was && { ...was, pinOrder: order }]], () => haligtree.setSettings({ pinOrder: order }))

/** One place a row could land: shut, no height at all; the open one a row tall, gliding open and shut (main.css `data-pin-room`). */
export const PinPlace = ({ here, held, landed }: { here: boolean; held: boolean; /** Its row stands in it now: gone in that same frame. */ landed: boolean }): React.JSX.Element => (
  <div data-pin-room="" data-here={(here && !landed) || undefined} data-held={held || undefined} data-landed={landed || undefined}>
    <div className="min-h-0 overflow-hidden"><div data-pin-room-in="" className="relative h-13">{here && <RoomIn moves how="pin" />}</div></div>
  </div>
)

/** The panel and its title bar. `empty`: nothing in it yet, so it is only there while something it takes is carried. */
export function FavoritesPanel({ open, count, onFold, empty, menu, children }: { open: boolean; count: number; onFold: () => void; empty: boolean; /** Wraps the title bar in the section's own right-click. */ menu: (head: React.JSX.Element) => ReactNode; children: ReactNode }): React.JSX.Element {
  const panel = (
    <div data-pin-panel="" className="relative mx-(--list-edge) rounded-xl pb-1">
      {menu(
        <div data-side-heading="pinned">
          <button type="button" data-side-row data-side-section-handle="pinned" aria-expanded={open} onClick={onFold}
            className="group/head flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-foreground">
            <span className="flex size-9 shrink-0 items-center justify-center gap-0.5">
              <Bookmark className="size-3.5 text-muted-foreground" />
              <ChevronRight aria-hidden className={cn('size-3 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-90')} style={{ transitionTimingFunction: OUT }} />
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold">Favorites</span>
            {count > 0 && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{num(count)}</span>}
          </button>
        </div>
      )}
      {children}
    </div>
  )
  return empty ? <div data-pin-coming=""><div className="min-h-0 overflow-hidden">{panel}</div></div> : panel
}
