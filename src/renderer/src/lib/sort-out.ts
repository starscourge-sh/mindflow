import { isMorning } from '../../../main/day-parts'
/**
 * "Sort this out": a pasted or written page, line by line, into what each
 * line is best kept as (components/haligtree/sort-out.tsx). From any window: the
 * main window opens the sheet; another window asks it to.
 */
export function openSort(text: string, origin: string | null = null): void {
  const detail = { text, origin }
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail }))
  else window.api.openInHome('sort', JSON.stringify(detail))
}

/** A brain dump: everything on your mind, said or pasted, split into tasks to check before any is made. */
export function openDump(text = ''): void {
  const detail = { text, origin: null, dump: true }
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail }))
  else window.api.openInHome('sort', JSON.stringify(detail))
}

const SORTED_KEY ='morning-sort:done'
const today = (): string => new Date().toLocaleDateString('en-CA')
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Offered again, then.
  }
}

/** The morning sort: "Sort this out" over the Inbox, with a ten-minute clock. */
export function openInboxSort(): void {
  const detail = { text: '', origin: null, inbox: true }
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail }))
  else window.api.openInHome('sort', JSON.stringify(detail))
}
/** Started today: the morning offer is not made again until tomorrow. */
export const markSorted = (): void => (write(SORTED_KEY, today()), void window.dispatchEvent(new CustomEvent('haligtree:morning-sorted')))
/** Whether the morning offer is due: on, in the morning (from 4 until noon, main/day-parts.ts), and not started today. */
export function sortDue(on: boolean | undefined, now = new Date()): boolean {
  return on !== false && isMorning(now.getHours()) && read(SORTED_KEY) !== today()
}
