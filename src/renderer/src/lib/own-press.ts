import { PointerSensor, type PointerSensorOptions } from '@dnd-kit/core'
import type { PointerEvent } from 'react'

/**
 * An open menu, submenu, popover or picker list (Radix draws each in a floating wrapper), not one fading out; the same
 * kinds a tip gives way to (ui/tooltip.tsx OPENED), kept to what floats, so a sheet or a pane beside a list never
 * stops its rows. A tip is not one.
 */
const FLOATING = '[data-radix-popper-content-wrapper] [data-state="open"]:is([role="menu"],[role="dialog"],[role="listbox"])'

/**
 * Whether a press may start carrying `row`. Never from inside a menu or popover: one opened from a row is drawn
 * elsewhere on the page but is the row's own in React, so a press and a move on its lines carried the task under it
 * over the menu (the owner, 9 Dec: "why the heck do task dragging work ON TOP of the context menu"). Never while a menu
 * or popover is open that the row is not inside: that press only closes it.
 */
export const mayCarry = (row: Element, target: Node | null): boolean => {
  if (!target || !row.contains(target)) return false
  for (const open of document.querySelectorAll(FLOATING)) if (!open.contains(row)) return false
  return true
}

/**
 * The drag library's press sensor, deaf to a press that belongs to something inside the row with presses or drags of
 * its own, marked `data-own-press` (a folder under Writing in the sidebar, a scale under the Journal): the row is
 * not carried away by it.
 *
 * Those places used to stop the press where it was (`stopPropagation`). That kept it from the row, and also from the
 * document, where every open popover listens for a press outside itself: a folder's icon picker stayed up when
 * another folder's icon was pressed, two pickers at once (12 Nov), and no popover anywhere closed on a press there.
 * The press now travels on like any other; only the row's own carry lets it be. Every list that drags uses this one
 * (mayCarry above), so no menu anywhere lets the row under it be carried.
 */
export class RowSensor extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (event: PointerEvent, options: PointerSensorOptions): boolean => {
        if (!mayCarry(event.currentTarget as Element, event.target as Node | null)) return false
        const own = (event.target as Element | null)?.closest?.('[data-own-press]')
        if (own && own !== event.currentTarget && (event.currentTarget as Element).contains(own)) return false
        return PointerSensor.activators[0].handler(event, options)
      }
    }
  ]
}
