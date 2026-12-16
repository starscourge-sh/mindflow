import type { ComponentType, CSSProperties } from 'react'
import { chime } from './sound'
import { CAPTURES, call, landing, liveAll, useLive, type Item } from './haligtree'
import { toast, refuse } from '@/components/haligtree/ui'
import type { MenuItem } from '@/components/haligtree/row-menu'
import { num } from '../../../main/dates'
import { clip } from '../../../main/clip'
import type { QueueRow } from '../../../main/reading-queue'
import { CAPTURE_TYPES } from '@/components/capture-kinds/capture-kind-picker'
import { FileText, Gem, Orbit } from '@/components/ui/icons'
export type { QueueRow }

/**
 * The reading queue, as the windows see it: what you mean to read next, in
 * order, Spotify's way. Add to queue puts something at the end, Read next at
 * the front. The table is src/main/reading-queue.ts; the page is
 * components/haligtree/queue-view.tsx.
 */

export type Queue = { queue: QueueRow[]; read: QueueRow[] }
type Kept = { id: string; item_type: string; item_id: string; position: number; added_at: string; done_at: string | null }

export const readingQueue = {
  list: () => call<Queue>('queue'),
  add: (ids: string[], next = false) => call<{ added: number; before: Kept[] }>('queue:add', ids, next),
  put: (rows: Kept[]) => call<boolean>('queue:put', rows),
  move: (id: string, target: string, after: boolean) => call<boolean>('queue:move', id, target, after),
  remove: (id: string) => call<Kept | null>('queue:remove', id),
  restore: (row: Kept) => call<boolean>('queue:restore', row),
  done: (id: string, at?: string) => call<boolean>('queue:done', id, at),
  /** Back on the queue: at the front, or `inPlace` where it was (an undo). */
  undone: (id: string, inPlace = false) => call<boolean>('queue:undone', id, inPlace),
  forget: () => call<boolean>('queue:forget')
}

/** The queue and what was read from it, read again whenever anything is written. */
export function useQueue(): Queue {
  return useLive(readingQueue.list, { queue: [], read: [] } as Queue)
}

/** Add to queue (the end) or Read next (the front), said in a toast with an Undo. */
export async function enqueue(ids: string[], next = false): Promise<void> {
  if (!ids.length) return
  // In the queue (and its count in the sidebar) in the frame it is let go, for each one a list has said what it is
  // (haligtree.ts `landing`); the book catches up behind it.
  const { added, before } = await landing(queueLands(ids, next), () => readingQueue.add(ids, next), (one) => one.added > 0)
  if (!added) return refuse('Only notes, gems and writing can wait in the queue')
  chime(next ? 'stick' : 'tuck')
  const what = added === 1 ? 'It' : `${added} notes`
  toast(next ? `${what} ${added === 1 ? 'plays' : 'play'} next in your queue` : `${what} ${added === 1 ? 'is' : 'are'} in your queue`, () => void readingQueue.put(before).then(() => chime('undo')))
}

/** How adding these shows on the queue: each known one at the end (or the front), moved there if it waits already. */
function queueLands(ids: string[], next: boolean): [typeof readingQueue.list, (queue: Queue) => Queue][] {
  const at = new Date().toISOString()
  const notes = liveAll<{ id: string; label: string; kind: string; private: number }[]>(CAPTURES).flat()
  const items = liveAll<Item[]>('items').flat()
  const rows: QueueRow[] = []
  for (const id of new Set(ids)) {
    const note = notes.find((one) => one?.id === id)
    const item = note ? undefined : items.find((one) => one?.id === id)
    if (note) rows.push({ id: `landing:${id}`, type: 'capture', itemId: id, title: note.label || 'Untitled', kind: note.kind, private: !!note.private, addedAt: at, doneAt: null, url: null, bare: false })
    else if (item && ['nugget', 'article', 'question'].includes(item.tier)) rows.push({ id: `landing:${id}`, type: item.tier as QueueRow['type'], itemId: id, title: item.title || 'Untitled', kind: item.kind, private: !!item.private, addedAt: at, doneAt: null, url: null, bare: false })
  }
  if (!rows.length) return []
  const moved = new Set(rows.map((one) => one.itemId))
  return [[readingQueue.list, (now: Queue) => {
    const kept = now.queue.filter((one) => moved.has(one.itemId))
    const going = rows.map((one) => kept.find((was) => was.itemId === one.itemId) ?? one)
    const rest = now.queue.filter((one) => !moved.has(one.itemId))
    return { ...now, queue: next ? [...going, ...rest] : [...rest, ...going] }
  }]]
}

/**
 * Taken out of the queue, one or several, with one notice and one Undo. Only
 * the queue's line goes: the note, gem or writing stays where it is.
 */
export async function dequeue(rows: QueueRow | QueueRow[]): Promise<void> {
  const list = Array.isArray(rows) ? rows : [rows]
  const was = (await Promise.all(list.map((row) => readingQueue.remove(row.id)))).filter((one) => !!one)
  chime('away')
  toast(list.length === 1 ? 'Out of the queue: it stays where it was' : `Took ${num(list.length)} out of the queue: they stay where they were`,
    was.length ? () => void Promise.all(was.map((one) => readingQueue.restore(one))).then(() => chime('undo')) : undefined)
}

/** A row dropped at a new place among `ids` (the queue as shown): said, with Undo back to where it stood (`back`: anything else to put back). */
export function moveSaid(ids: string[], id: string, target: string, after: boolean, back?: () => void): void {
  const at = ids.indexOf(id)
  const [before, next] = [ids[at - 1], ids[at + 1]]
  const saved = readingQueue.move(id, target, after).then(() => chime('settled'))
  toast('Moved', () => void saved.then(() => (back?.(), before ? readingQueue.move(id, before, true) : next ? readingQueue.move(id, next, false) : false)).then(() => chime('undo')))
}

/** Several marked read at once: into Read, with one notice and one Undo. */
export async function finishAll(rows: QueueRow[]): Promise<void> {
  await Promise.all(rows.map((row) => readingQueue.done(row.id)))
  chime('done')
  toast(`Moved ${num(rows.length)} to Read`, () => void Promise.all(rows.map((row) => readingQueue.undone(row.id, true))).then(() => chime('undo')))
}

/** Read: off the queue and into Read, with an Undo. */
export async function finish(row: QueueRow, quiet = false): Promise<void> {
  await readingQueue.done(row.id)
  if (quiet) return
  chime('done')
  toast(`Read: ${clip(row.title, 40)}`, () => void readingQueue.undone(row.id, true).then(() => chime('undo')))
}

/** The two verbs, for any row's or note's menu: Add to queue and Read next. For several picked, the same two with the count. */
export const queueItems = (picked: string | string[]): MenuItem[] => {
  const ids = Array.isArray(picked) ? picked : [picked]
  const n = ids.length > 1 ? ` ${num(ids.length)}` : ''
  return [
    { label: `Add${n} to queue`, run: () => void enqueue(ids) },
    { label: `Read${n} next`, run: () => void enqueue(ids, true) }
  ]
}

/** The queue's two lines as one submenu, so a long menu stays short. */
export const queueMenu = (picked: string | string[]): { label: string; items: MenuItem[] } => ({ label: 'Reading queue', items: queueItems(picked) })

/** Read the queue from `start`, in read mode, wherever the main window is. */
export const readQueue = (start = 0): void => void window.dispatchEvent(new CustomEvent('haligtree:queue-read', { detail: { start } }))

/**
 * A link that is only a link: its page in the browser, and once you come
 * back to Haligtree it counts as read (with an Undo). `then` runs on the way back.
 */
export function openLink(row: QueueRow, then?: () => void): void {
  if (!row.url) return
  chime('open')
  window.open(row.url, '_blank')
  let left = false
  const away = (): void => void (left = true)
  const back = (): void => {
    if (!left) return
    window.removeEventListener('blur', away)
    window.removeEventListener('focus', back)
    void finish(row).then(() => then?.())
  }
  window.addEventListener('blur', away)
  window.addEventListener('focus', back)
  // Never left (the browser opened behind): given up after a while, nothing marked.
  setTimeout(() => (window.removeEventListener('blur', away), left || window.removeEventListener('focus', back)), 10 * 60_000)
}

const TIER: Record<string, string> = { nugget: 'Gem', article: 'Page', question: 'Question' }
/** What it is, in a word: its kind for a capture, its tier for a kept thing. */
/**
 * Its drawing: a capture's kind, or its tier's own (a gem's gem, a page's page, a question's orbit), as the sidebar,
 * Recent and the history draw them. A gem used to borrow its kind's note drawing, so a gem and a note in the queue looked alike.
 */
const TIER_MARK: Record<string, { icon: ComponentType<{ className?: string; style?: CSSProperties }>; tint: string }> = {
  nugget: { icon: Gem, tint: 'var(--tt-color-text-pink)' },
  article: { icon: FileText, tint: 'var(--tt-color-text-brown)' },
  question: { icon: Orbit, tint: 'var(--tt-color-text-gray)' }
}
export const kindOf = (row: QueueRow): { icon: ComponentType<{ className?: string; style?: CSSProperties }>; tint: string } | undefined =>
  row.type === 'capture' ? CAPTURE_TYPES.find((one) => one.id === row.kind) : TIER_MARK[row.type]
export const saidOf = (row: QueueRow): string => (row.bare && row.url ? hostOf(row.url) : row.type === 'capture' ? CAPTURE_TYPES.find((one) => one.id === row.kind)?.label ?? 'Note' : TIER[row.type] ?? 'Note')
const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'A link'
  }
}

