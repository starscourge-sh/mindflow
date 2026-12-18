import { useSyncExternalStore } from 'react'

/**
 * Which notes and pages show as a board, for the rows that draw them: a board wears the board sign in every list
 * (capture-kind-picker.tsx `signOf`), the same one its menu rows wear. Read as the board view reads it
 * (board-view.tsx `boardNow`): the person's own switch on this Mac first, else the note's `kanban-plugin: board` field.
 */

/** Every note whose fields say board, read from the book once and again after any write. */
let fielded = new Set<string>()
let listening = false
const hearing = new Set<() => void>()
const tell = (): void => hearing.forEach((one) => one())

/** The person's own switch on this Mac, if they ever flipped it (board-view.tsx `useBoard`'s toggle). */
export function boardSaid(id: string): boolean | undefined {
  try {
    const said = localStorage.getItem(`board:${id}`)
    if (said !== null) return said === 'on'
  } catch {
    // Not remembered: the note decides.
  }
  return undefined
}

const read = (): void =>
  void window.api.haligtree<string[]>('notes:boards').then((ids) => {
    const next = new Set(ids)
    if (next.size === fielded.size && ids.every((id) => fielded.has(id))) return
    fielded = next
    tell()
  }, () => undefined)

const listen = (): void => {
  if (listening || typeof window === 'undefined' || !window.api) return
  listening = true
  read()
  window.api.captures.onChange(read)
}

/** Whether this note or page is drawn as a board. */
export function isBoard(id: string | null | undefined): boolean {
  if (!id) return false
  listen()
  return boardSaid(id) ?? fielded.has(id)
}

/** Known at once, before the book is read again: a board just made, or its switch just flipped. */
export function markBoard(id: string, on: boolean): void {
  if (on === fielded.has(id)) return tell()
  fielded = new Set(fielded)
  if (on) fielded.add(id)
  else fielded.delete(id)
  tell()
}

/** Boards just made, whose board opens with the caret in a new card under “To do”: taken once, as it is drawn. */
const fresh = new Set<string>()
export const isFresh = (id: string): boolean => fresh.has(id)
export const forgetFresh = (id: string): void => void fresh.delete(id)

/**
 * A page that is a board from its first frame (the owner, 18 Dec: "create a kanban note directly like that, instead
 * of page then view change"): three columns and no cards, its field set, named as the reference names one, nothing
 * else written in it. Every “New board” makes it here; each then places and opens it as its “New page” does.
 */
export async function newBoard(folder: string | null = null): Promise<string> {
  // A note kept in Writing (one kind of note since 18 Dec), in `folder` or at Writing's top, as “New note” makes one.
  const id = await window.api.haligtree<string>('article:new', folder)
  const column = (text: string): object => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] })
  await window.api.captures.save(id, { title: 'Untitled board', body: { type: 'doc', content: ['To do', 'Doing', 'Done'].map(column) } })
  await window.api.haligtree('notes:fields:set', 'captures', id, 'kanban-plugin', 'board')
  markBoard(id, true)
  fresh.add(id)
  return id
}

/** `isBoard`, drawn again the moment it changes: a row's sign turns with the board's switch. */
export function useIsBoard(id: string): boolean {
  return useSyncExternalStore((change) => (listen(), hearing.add(change), () => void hearing.delete(change)), () => isBoard(id))
}
