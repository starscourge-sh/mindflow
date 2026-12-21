import { createContext, useContext, useEffect, useRef } from 'react'
import { glideWay } from './motion'
import { useHere } from './split'
import { refuse } from '@/components/haligtree/ui'

type ShowLine = { label: string; keys?: string; run: () => void }
/**
 * What a page gives the thing open beside its list, for the head over it to draw, whatever the thing is (a note, a
 * question, a gem, a task, a goal): “Show in list” in its ⋯ menu (never a line's right-click menu, which is about the
 * line), and the ✕ that puts it away. Given by the page, so no head can be without one (the owner, 20 Dec, of a goal
 * beside Goals: "does not have an x for close like" a task). A page that stands alone, in a window of its own or over
 * the page, is given nothing and draws neither.
 */
export const BesideContext = createContext<{ show?: ShowLine; close: () => void } | null>(null)
export const useShowLine = (): ShowLine | null => useContext(BesideContext)?.show ?? null
export const useCloseBeside = (): (() => void) | null => useContext(BesideContext)?.close ?? null

/** The key for “Show in list”: free everywhere in the app. */
const SHOW_KEY = '⌥⌘L'
const isShowKey = (event: KeyboardEvent): boolean => event.metaKey && event.altKey && !event.shiftKey && event.code === 'KeyL'

/**
 * The open one's row in the list beside it, as Finder's “Show in Enclosing
 * Folder” does: a long list scrolls to its place first (VirtualList hears
 * `haligtree:show-row`, so a row not drawn yet is drawn), then it is centred
 * and lit once with the arrival flash. Said plainly when it is not there.
 */
export function showInList(id: string, tries = 6): void {
  window.dispatchEvent(new CustomEvent('haligtree:show-row', { detail: id }))
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const page = document.activeElement?.closest('[data-page]') ?? document.querySelector('[data-page]')
    const row = page?.querySelector<HTMLElement>(`[data-row][data-id="${CSS.escape(id)}"], [data-task-row][data-id="${CSS.escape(id)}"]`)
    if (!row) return void (tries > 0 ? setTimeout(() => showInList(id, tries - 1), 80) : refuse('It is not in this list'))
    row.scrollIntoView({ block: 'center', behavior: glideWay() })
    row.classList.remove('mf-arrive')
    void row.offsetWidth
    row.classList.add('mf-arrive')
    setTimeout(() => row.classList.remove('mf-arrive'), 1200)
  }))
}

/**
 * “Show in list” for a page with one open beside its list: `bringOut` shows
 * whatever hides the row (the list folded away, a filter, a search, a folded
 * group), then its row is shown. ⌥⌘L does it from the page in front. Gives
 * back the line for the open one's menus.
 */
export function useShowInList(id: string | undefined, bringOut: () => void): ShowLine {
  const here = useHere()
  const now = useRef({ id, bringOut })
  now.current = { id, bringOut }
  const run = (): void => {
    const { id, bringOut } = now.current
    if (!id) return
    bringOut()
    // A frame for what was brought out to be drawn.
    requestAnimationFrame(() => showInList(id))
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => void (isShowKey(event) && now.current.id && here() && (event.preventDefault(), run()))
    // ⌘K's “Show in list” asks the page in front the same way.
    const onAsk = (): void => void (now.current.id && here() && run())
    window.addEventListener('keydown', onKey)
    window.addEventListener('haligtree:show-in-list', onAsk)
    return () => (window.removeEventListener('keydown', onKey), window.removeEventListener('haligtree:show-in-list', onAsk))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return { label: 'Show in list', keys: SHOW_KEY, run }
}
