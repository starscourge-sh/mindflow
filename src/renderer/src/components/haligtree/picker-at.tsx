import { useMemo, useRef } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { cn } from '@/lib/cn'
import { PEEK_SURFACE } from './peek'
import { ISLAND } from '@/lib/float'
import { Pressed } from './ui'

/**
 * A picker that answers one question (which folder, which note), drawn as the sidebar's own cards are (peek.tsx: the
 * same width, corners, padding and material, beside what it is about): to the right of what asked it, its top level
 * with that row, flipped to the left only where there is no room. Never a sheet over a dimmed window (the gate's
 * first rule), never a wide box under a row (the user, 19 Nov: "does not feel like same app"). Where it is asked
 * from is read as the press happens (`pressedAt`), since a menu's line is gone by the time its choice runs.
 */
let pressed: { el: Element; box: DOMRect | null; x: number | null } | null = null
/**
 * Where what was pressed stands, as the browser reports it after its next layout: never read in the press itself,
 * where it made the browser lay out the whole window first on every press (a freeze beside a 300-minute article,
 * 20 Nov). Wanted only if it is gone by the time a picker asks; while it is there, its place is read then.
 */
const where = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((seen) => {
  for (const one of seen) if (pressed?.el === one.target) pressed.box = one.boundingClientRect
  where?.disconnect()
})
const note = (event: Event): void => {
  const at = event.target as Element | null
  // Right-clicked, whatever stands there is the place: its menu opened there (a card on Home is no row and no button).
  const el = at?.closest?.('[data-row], [data-side-row], [data-place-chip], [data-folder-item], [data-all-folder], [data-folder-open], button, [role="button"]') ?? (event.type === 'contextmenu' ? at : null)
  // A line of a menu goes as its choice runs: what opened the menu stays the place.
  if (!el || el.closest('[role="menu"], [data-slot="dropdown-menu-content"], [data-slot="context-menu-content"]')) return
  pressed = { el, box: null, x: event instanceof MouseEvent ? event.clientX : null }
  where?.disconnect()
  where?.observe(el)
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', note, true)
  window.addEventListener('contextmenu', note, true)
}

/** A wide row (a list's, the whole page across) is stood beside where it was pressed, or beside its first words. */
const besideOf = (box: DOMRect, x: number | null): DOMRect =>
  box.width <= 360 ? box : new DOMRect(x ?? box.left + 280, box.top, 1, box.height)

/** Where a picker asked for now should stand: what was given, else what was last pressed, else the open page's place chip. */
export function placeFor(given?: Element | null): DOMRect {
  // One on a page since left is still in the window but has no place there: read as the place, it put the picker in the corner.
  const el = [given, pressed?.el].find((one) => one?.checkVisibility())
  if (el) return besideOf(el.getBoundingClientRect(), el === pressed?.el ? pressed.x : null)
  if (pressed?.box) return besideOf(pressed.box, pressed.x)
  const chip = document.querySelector('[data-place-chip]')
  if (chip) return chip.getBoundingClientRect()
  return new DOMRect(innerWidth / 2 - 136, 96, 1, 1)
}

export function PickerAt({ at, label, onClose, children }: { at: DOMRect; label: string; onClose: () => void; children: React.ReactNode }): React.JSX.Element {
  const anchor = useMemo(() => ({ current: { getBoundingClientRect: () => at } }), [at])
  const box = useRef<HTMLDivElement>(null)
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={anchor} />
      {/* The sidebar card's own placing too (peek.tsx `Peek`): to the right, 10px off, clear of the title bar. */}
      <PopoverContent ref={box} role="dialog" aria-label={label} side="right" align="start" sideOffset={10} className={`${PEEK_SURFACE} gap-0 overflow-hidden [&_[data-slot=command]]:bg-transparent`} onCloseAutoFocus={(event) => event.preventDefault()}
        // The menu it was chosen from hands the keys back to its row as it shuts, after the picker took them: that is
        // no leaving (a press outside still is), so the keys come straight back to the picker's own field.
        onFocusOutside={(event) => (event.preventDefault(), box.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }))}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A picker's list: about seven rows of cmdk's height show, then it scrolls. A style, as a height given by class loses to the list's own (ui/command.tsx). */
export const PICK_LIST = { maxHeight: 'calc(7 * 1.875rem)' }

/** A labelled island of a picker's rows (“Used lately”, “All folders”, “All tags”). `said` false: its name is only read aloud. */
export function PickIsland({ title, said = true, children }: { title: string; said?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div role="group" aria-label={title} data-menu-group={title} className="mt-1.5 first:mt-0">
      {said && <div data-menu-island-label className="px-2 pt-0.5 pb-1 text-meta font-semibold text-muted-foreground select-none">{title}</div>}
      <div className={cn(ISLAND, 'divide-y-0 rounded-sm p-0.5')}>{children}</div>
    </div>
  )
}

/** A picker's foot, as the sidebar card's is (peek.tsx `PeekCard`): what it is for, those words bold first, and its key. */
export function PickFoot({ what, children }: { what: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-end gap-2 px-1.5 pt-2 pb-1">
      <p className="min-w-0 flex-1 text-[0.7647rem] leading-snug text-muted-foreground"><strong className="font-semibold text-foreground">{what}</strong> {children}</p>
      <span className="flex shrink-0 gap-0.5 pb-px"><Pressed keys="↵" /></span>
    </div>
  )
}
