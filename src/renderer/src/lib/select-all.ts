import { useEffect, useRef } from 'react'
import { chime } from './sound'
import { ownKeys, refuse, toast, typing, untoast } from '@/components/haligtree/ui'
import { num } from '../../../main/dates'
import { listInFront } from './list-front'
import { menuOpen } from './menu-keys'
import { heirAt } from './room'

// What was last used to reach a row. A pointer resting on one row while the arrow keys walk another must not lose the row in front of the keys.
let pointing = false
let [pointerX, pointerY] = [0, 0]
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (event) => void ((pointerX = event.clientX), (pointerY = event.clientY), (event.movementX || event.movementY) && (pointing = true)), { capture: true, passive: true })
  window.addEventListener('keydown', (event) => void (/^(ArrowUp|ArrowDown|j|k|g|G|Home|End|PageUp|PageDown)$/.test(event.key) && (pointing = false)), true)
}

/**
 * The row of this list the pointer is on, by its key in `keys`: never a pinned or recent row in the sidebar that names the same note.
 * Where a row has just left (lib/room.ts) the list is closing up, and what is drawn under a pointer at rest is the
 * open room, or a row mid-glide: the row meant is then the one that takes the place, by the order the list was
 * drawn in. Null: the pointer is in a place nothing takes, and nothing is meant (never the keyboard's row instead).
 */
/** The last click landed on an open note's page (its words' scroller, outside any row), and no ↑ or ↓ moved a list since. */
let onPage = false
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (event) => {
    const at = event.target instanceof Element ? event.target : null
    onPage = !!at && !at.closest('[data-row], [data-id], [data-pick], [data-side-list], [data-folder-rows]') && [...document.querySelectorAll('.tiptap.ProseMirror:not(.is-line):not(.is-plain)')].some((ed) => {
      for (let box = ed.parentElement; box && box !== document.body; box = box.parentElement) if (/(auto|scroll)/.test(getComputedStyle(box).overflowY)) return box.contains(at)
      return false
    })
  }, true)
  window.addEventListener('keydown', (event) => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') onPage = false }, true)
}

function pointedRow(keys: string[]): string | null | undefined {
  if (!pointing) return undefined
  const rows = [...document.querySelectorAll<HTMLElement>('[data-id]:hover')].filter((row) => !row.closest('[data-side-row], [role="menu"]'))
  const heir = heirAt(pointerX, pointerY, rows.at(-1))
  if (heir === null) return null
  const row = heir ?? rows.at(-1)
  // A queue's row is keyed by its place in the queue, and names the note it holds as data-id.
  const id = row?.dataset.queueRow ?? row?.dataset.id
  return (id ? keys.find((key) => key === id || key.endsWith(`:${id}`)) : undefined) ?? (heir ? null : undefined)
}

/**
 * Escape lets go of what is picked in a list, and only that, the way Linear's does: the one way every list takes it.
 * An open menu takes its own Escape (closing it keeps what is picked). Taken (default prevented, and with `stop` not
 * passed on to the page) so the list does not also close what is open. True when it took the key.
 */
export function escapeLetsGo(event: KeyboardEvent, picked: number, letGo: () => void, { stop = false }: { stop?: boolean } = {}): boolean {
  if (event.key !== 'Escape' || !picked || menuOpen()) return false
  event.preventDefault()
  if (stop) event.stopPropagation()
  letGo()
  return true
}

/**
 * ⌘A in a list you can pick from: every row on show is picked, the way
 * Finder and Mail do it. Not while writing in a field or a note, where ⌘A
 * stays the words' own select-all. Gives back the same select-all, for the
 * selection bar and the right-click menu.
 *
 * `shown` is what the list draws now (filters and search applied), so only
 * what you can see is picked. `here` says the list is the one in front (a
 * split window answers only there).
 */
export function useSelectAll(
  shown: () => string[],
  chosen: string[],
  setChosen: (ids: string[]) => void,
  { enabled = true, here = () => true, onDelete, current, titleOf, deleteSaid = '⌫ moves them to the Bin', scoped = false, countOf = (ids) => ids.length }: {
    enabled?: boolean
    here?: () => boolean
    /**
     * The list marks its own box (lib/list-front.ts) and says in `here` when it
     * is in front. Left out, it is the page's own list, which steps aside while
     * a marked list (the Recent panel, the Queue's Read) is under the pointer or
     * was last clicked.
     */
    scoped?: boolean
    /**
     * ⌫, Delete or ⌘⌫ on what is picked (or, with nothing picked, the row
     * the pointer is on, else the row under the cursor): in a list that is a move to the Bin, at once, with
     * an Undo. Lists you only pick from leave it out, and the keys do nothing.
     */
    onDelete?: (ids: string[]) => void
    /** The row under the keyboard's cursor, for ⌫ with nothing picked. */
    current?: () => string | null | undefined
    /** What ⌫ does here, said with the count when ⌘A picks: the Bin's own list deletes for good. */
    deleteSaid?: string
    /** A row's words, for ⌘C on what is picked: one line each. */
    titleOf?: (id: string) => string | undefined
    /** How many things the picked rows are, where a row can hold several (Archive's folders): said as "N selected". */
    countOf?: (ids: string[]) => number
  } = {}
): () => void {
  const now = useRef({ shown, chosen, setChosen, here: () => here() && (scoped || !listInFront()), onDelete, current, titleOf, deleteSaid })
  now.current = { shown, chosen, setChosen, here: () => here() && (scoped || !listInFront()), onDelete, current, titleOf, deleteSaid }
  // The "N selected" notice goes with the selection: let go of (Esc, a click, ⌫), or the list left for another page.
  // Left up, it followed the person to a page where nothing was picked, saying ⌫ would bin what they could not see.
  const said = useRef<string | null>(null)
  const letGo = (): void => void (said.current && (untoast(said.current), (said.current = null)))
  useEffect(() => void (!chosen.length && letGo()), [chosen.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (enabled ? letGo : (letGo(), undefined)), [enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  const selectAll = (): void => {
    const { shown, chosen, setChosen, onDelete, deleteSaid } = now.current
    const ids = shown()
    // Nothing to pick, or every one picked already: said, so the key is never ignored.
    const had = new Set(chosen)
    if (!ids.length || ids.every((id) => had.has(id))) return chime('nope')
    chime('on')
    const all = [...new Set([...chosen, ...ids])]
    setChosen(all)
    // How many, and what the next keys do with them.
    said.current = `${num(countOf(all))} selected${onDelete ? `: ${deleteSaid}, Esc clears` : ': Esc clears'}`
    toast(said.current, undefined, 'info')
  }
  const run = useRef(selectAll)
  run.current = selectAll
  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.code !== 'KeyA') return
      if (event.defaultPrevented || typing() || !now.current.here() || ownKeys()) return
      // An open menu or picker keeps its own keys.
      if (document.querySelector('[role="menu"], [role="listbox"]')) return
      event.preventDefault()
      event.stopPropagation()
      run.current()
    }
    // The menu bar's Select All, if it hears ⌘A before the page: taken the same way (preload).
    const onMenu = (event: Event): void => {
      if (event.defaultPrevented || typing() || !now.current.here() || document.querySelector('[role="menu"], [role="listbox"]')) return
      event.preventDefault()
      run.current()
    }
    // ⌫, Delete or ⌘⌫, as Finder and Mail take them: what is picked goes to the Bin.
    const onDeleteKey = (event: KeyboardEvent): void => {
      const { onDelete, chosen, current, here, shown } = now.current
      if (!onDelete || (event.key !== 'Backspace' && event.key !== 'Delete')) return
      if (event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented || typing() || !here()) return
      if (document.querySelector('[role="menu"], [role="listbox"]')) return
      // A page with its own ⌫ (a note seen as a board deletes its card) keeps it: the open note was binned behind it.
      if (ownKeys()) return
      // A sidebar row in focus takes its own ⌫ (off the sidebar, or unpin): the page's row is not binned behind it.
      if ((document.activeElement as HTMLElement | null)?.closest?.('[data-side-row]')) return
      // The pointer resting on a sidebar row: nothing picked, so nothing here is meant, not even the row with the ring.
      if (!chosen.length && pointing && document.querySelector('[data-side-row]:hover')) return
      const pointed = chosen.length ? undefined : pointedRow(shown())
      // Pressed again where a row just left, with no row to take its place: the key is taken, and nothing goes.
      if (pointed === null) return void (event.preventDefault(), event.stopPropagation())
      // The cursor's row only while the list holds the keys: not after a click on a note's page (just past its words),
      // where the cursor's row is that note and ⌫ meant for the words put the whole note in the Bin.
      const writing = onPage
      const ids = chosen.length ? chosen : [pointed ?? (writing ? undefined : current?.())].filter((id): id is string => !!id)
      if (!ids.length) return
      event.preventDefault()
      event.stopPropagation()
      onDelete(ids)
    }
    // ⌘C on what is picked: their words, one line each, when no words are selected on the page.
    const onCopy = (event: KeyboardEvent): void => {
      const { titleOf, chosen, here } = now.current
      if (!titleOf || !chosen.length || !event.metaKey || event.shiftKey || event.altKey || event.ctrlKey || event.code !== 'KeyC') return
      if (event.defaultPrevented || typing() || !here() || !(window.getSelection()?.isCollapsed ?? true)) return
      if (document.querySelector('[role="menu"], [role="listbox"]')) return
      event.preventDefault()
      const lines = chosen.map((id) => titleOf(id)).filter((one): one is string => !!one)
      void navigator.clipboard.writeText(lines.join('\n')).then(() => {
        chime('copy')
        toast(lines.length === 1 ? 'Copied its words' : `Copied ${num(lines.length)}, one to a line`)
      }, () => refuse('Could not copy it', 'error'))
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keydown', onDeleteKey, true)
    window.addEventListener('keydown', onCopy, true)
    window.addEventListener('haligtree:select-all', onMenu)
    return () => {
      window.removeEventListener('keydown', onDeleteKey, true)
      window.removeEventListener('keydown', onCopy, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('haligtree:select-all', onMenu)
    }
  }, [enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  return selectAll
}
