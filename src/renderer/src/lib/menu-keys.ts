import { keySaid } from './keys'
import type { Press } from '../../../main/key-press'

/**
 * Which way a key moves through a list.
 *
 * The arrows, plus the Ctrl chords cmdk answers to, so every menu here moves
 * the same way whether it is built on cmdk, on a suggestion popup or on a
 * Radix dropdown. Without this the `/` menu and the handle menu were the two
 * places where `Ctrl-j` typed a letter instead.
 */
export function listDirection(event: Press & { ctrlKey: boolean; metaKey: boolean; altKey: boolean }): "up" | "down" | null {
  if (event.key === "ArrowDown") return "down"
  if (event.key === "ArrowUp") return "up"
  if (!event.ctrlKey || event.metaKey || event.altKey) return null

  // Emacs's Ctrl-N and Ctrl-P alongside vim's Ctrl-J and Ctrl-K.
  const key = keySaid(event).toLowerCase()
  if (key === "n" || key === "j") return "down"
  if (key === "k" || key === "p") return "up"
  return null
}

/** The next index in that direction, wrapping at either end. */
export function step(current: number, direction: "up" | "down", length: number): number {
  if (!length) return 0
  return direction === "down"
    ? (current + 1) % length
    : (current + length - 1) % length
}

/**
 * Whether a menu or an editor's suggestion popup shows over the page now. Not
 * just in it: a suggestion popup stays in the page, empty, after it closes, and
 * keys checked for it then went dead.
 */
export function menuShowing(selector = '[cmdk-root], [role=menu], [role=listbox], .tiptap-suggestion-popup'): boolean {
  return [...document.querySelectorAll(selector)].some((one) => one.checkVisibility() && one.getBoundingClientRect().width > 0)
}

/** Whether a menu (a dropdown or a right-click menu) is open now: the one check every list's Escape asks first. */
export function menuOpen(): boolean {
  return menuShowing('[role=menu]')
}

/**
 * A menu open when a key brings up a layer of its own (⌘K's search over a row's right-click menu): the menu goes first,
 * as Esc pressed where the keys are puts it away, so one layer shows at a time. A key never clicks outside the menu,
 * the way the pointer would, so nothing else closed it and the search stood over it (break-pages, 18 Dec).
 */
export function menuAway(): void {
  if (!menuOpen()) return
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}

/**
 * Whether something over the page holds the keys: a menu, a dialog, a popover
 * or an editor's suggestions, shown now. A list drawn into the page itself (a
 * task's "Blocked by" picker, a cmdk list in a form) counts only while you are
 * in it, so a page that has one still hears Escape. `also` adds more that always count.
 */
export function layerOpen(also = ''): boolean {
  const shown = (one: Element): boolean => one.checkVisibility() && one.getBoundingClientRect().width > 0
  const always = `[role=menu], [role=dialog], [role=alertdialog], .tiptap-suggestion-popup${also ? `, ${also}` : ''}`
  if ([...document.querySelectorAll(always)].some(shown)) return true
  // A picker that floats (a popover's list) always counts; a tip, though it floats too, never does.
  return [...document.querySelectorAll('[role=listbox], [cmdk-root]')].some((one) => shown(one) && (one.contains(document.activeElement) || !!one.closest('[data-radix-popper-content-wrapper]')))
}

/**
 * Whether an Escape was pressed where words are written (a note, a field): there it is the writing's, to leave Vim's
 * Insert or a field, never a notice's in a corner. The "100 captures kept" card took it first, so a Vim user's Escape
 * never left Insert while the card stood (editor-abuse, 19 Dec).
 */
export const escapeIsWriting = (event: KeyboardEvent): boolean =>
  event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches('input, textarea, select'))

/**
 * Whether the caret is in a block that spends Escape itself (`data-takes-escape`,
 * such as a diagram's words, where Escape steps out below it): that Escape is
 * the block's, never the note's or the window's.
 */
export function caretTakesEscape(): boolean {
  const at = window.getSelection()?.anchorNode
  const element = at instanceof Element ? at : at?.parentElement
  return !!element?.closest('[data-takes-escape]')
}

/**
 * Bring a menu's chosen row into view as the keys move it, its group's heading with it: moved onto the first row
 * of a group (wrapping from the bottom back to the top, above all), the heading above it shows too, and the very
 * first or last row takes the list right to its top or foot. `scrollIntoView({ block: "nearest" })` alone left the
 * list a heading short of its top after a wrap, so it looked as if it had not scrolled with the row.
 */
export function revealRow(row: Element | null | undefined): void {
  if (!row) return
  let box = row.parentElement
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
  if (!box) return void row.scrollIntoView({ block: 'nearest' })
  // An island's own buttons, its head and “Show more”, are no rows: counted as one, ⌘K's first head made its first row
  // the second, and the list stopped with "Actions and places" half under the chips (22 Dec).
  const rows = [...box.querySelectorAll(row.tagName)].filter((one) => one.getClientRects().length && !one.matches('[data-island-head], [data-island-more]'))
  const at = rows.indexOf(row)
  if (at === 0) return void (box.scrollTop = 0)
  if (at === rows.length - 1) return void (box.scrollTop = box.scrollHeight)
  // A heading just above the row (a group's first row): the heading is what must show at the top.
  const island = row.closest('[data-island]')
  const before = island && rows.find((one) => island.contains(one)) === row ? island.querySelector('[data-island-head]') : row.previousElementSibling
  const top = before && (before.tagName !== row.tagName || before.matches('[data-island-head]')) ? before : row
  const [area, from, to] = [box.getBoundingClientRect(), top.getBoundingClientRect(), row.getBoundingClientRect()]
  // Clear of the list's edge fades (its scroll-padding, main.css .mf-more): stopped flush with the edge, the row sat
  // in the fade's shadow (the slash menu, 6 Nov).
  const style = getComputedStyle(box)
  const [above, below] = [parseFloat(style.scrollPaddingTop) || 0, parseFloat(style.scrollPaddingBottom) || 0]
  if (from.top < area.top + above) box.scrollTop -= area.top + above - from.top
  else if (to.bottom > area.bottom - below) box.scrollTop += to.bottom - (area.bottom - below)
}

/**
 * Esc in a submenu closes that submenu alone, the keys back on its row, as ← does: Radix closes the whole menu.
 * Handed to every SubContent's onEscapeKeyDown; the menu under it takes the next Esc.
 */
export function escOneLayer(event: KeyboardEvent): void {
  // Told to the submenu itself, never to what has the keys in it: a search field over its rows (row-menu.tsx `FoundLines`)
  // keeps ← for its own words, so Esc did nothing in a menu with one.
  const menu = document.activeElement?.closest('[data-slot$="sub-content"]')
  if (!menu) return
  event.preventDefault()
  menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }))
}
