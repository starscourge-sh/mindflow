import { chime } from '@/lib/sound'
import { CAPTURES, landing, liveAll, useLive, haligtree, type Item, type Landing, type Pin, type Task } from '@/lib/haligtree'
import { captureMenu, useCaptures, type CaptureMeta } from '../capture-list'
import { gemMenu } from './items-view'
import { taskMenu, type TaskNow } from './tasks-view'
import { copyLinkItem, type RowItem } from './row-menu'
import { pin, quietly, renameHere } from './ui'
import { openItems } from '@/lib/open-ways'
import { exit } from '@/lib/capture-links'
import { makeTask } from '@/lib/tasks'
import { binItem } from '@/lib/to-bin'
import { moveOneToBookItem } from '@/lib/books'
import { useBookMenu } from './reading/use-reading'
import { readLibrary, type Book } from '@/components/pdf/book-head'
import { showBook } from '@/lib/reading-shelf'

/**
 * A note's own full right-click menu, wherever its row or card shows (a tag
 * page, Home, search, the Recent panel, Pinned): a capture's as the Inbox has
 * it, a gem's or a piece of writing's as its page has it. Null for anything
 * else, which keeps the shorter `sideMenu`. A book's is book-menu.tsx `bookMenu`.
 */
export function useFullMenu(): (type: string, id: string, open: () => void, shown?: () => void) => RowItem[] | null {
  const captures = useCaptures(true)
  const gems = useLive(() => Promise.all([haligtree.items('nugget'), haligtree.items('article')]).then((both) => both.flat()), [] as Item[], [], ['item'], 'items:gems-and-writing')
  const library = useLive(readLibrary, [] as Book[])
  const bookMenu = useBookMenu()
  return (type, id, open, shown) => {
    // A book (`src|name`): its one menu, as the Books page and Home have it.
    const book = type === 'pdf' ? library.find((one) => one.src === id.split('|')[0]) : undefined
    // "Book details" goes to the Books page; `shown` lets a caller that floats over the page (search) put itself away.
    if (book) return bookMenu(book, shown ? { details: () => (chime('open'), shown(), showBook(book.src)) } : undefined)
    const capture = type === 'capture' ? captures.find((one) => one.id === id) : undefined
    if (capture) return captureMenu(capture, { onPick: open })
    const gem = type === 'nugget' || type === 'article' ? gems.find((one) => one.id === id) : undefined
    return gem ? gemMenu(gem, open) : null
  }
}

/** Pinned or a note's table, for pinning one from here. */
const tableOf = (type: string): 'captures' | 'nuggets' => (type === 'capture' ? 'captures' : 'nuggets')

/**
 * What a right click on a note offers, the same under Pinned and in every list
 * that borrows it: open it (here, to the side, in a window), what its kind can
 * do next, pin it, copy a link, and the Bin.
 */
export function sideMenu(type: string, id: string, title: string, { onOpen, pinned, kind, status, task, now }: {
  onOpen: (type: string, id: string) => void
  /** A task: the menu it has on Today, with the sidebar's own moves after it. */
  task?: Task
  now?: TaskNow
  pinned: boolean
  /** A capture's kind and where it stands, for "Mark done" and "Make it a task". */
  kind?: string
  status?: string
}): RowItem[] {
  const capture = type === 'capture'
  const waiting = capture && (status ?? 'open') === 'open'
  if (type === 'task' && task)
    return taskMenu(task, { open: () => onOpen(type, id), now })
  return [
    { label: 'Open', run: () => onOpen(type, id) },
    ...openItems(type, id),
    'separator',
    waiting && kind === 'todo' && { label: 'Mark it done', run: () => void exit(id, 'resolved') },
    waiting && kind !== 'todo' && { label: 'Make it a task', run: () => void makeTask({ capture: id }) },
    // A gem (or a question) is named by its first line (items-view.tsx onChange), and its page's own menu (gemMenu) has
    // no "Rename…": renamed here, its tab said the new name while its page still began with the old line (R2, 13 Dec).
    // Its name changes where it is written. Writing has a title of its own, and keeps it.
    !capture && type !== 'nugget' && {
      label: 'Rename…',
      // Renamed where its name is, in the row right-clicked.
      run: () => void renameHere(title, 'New name').then((name) => {
        const next = name?.trim()
        if (!next || next === title) return
        void haligtree.saveItem(id, { title: next }).then(() => (chime('noted'), quietly(() => void haligtree.saveItem(id, { title }))))
      })
    },
    copyLinkItem(capture ? id : `${type}:${id}`, title),
    // Into another of your books, with its pictures and files (Move to book ▸).
    moveOneToBookItem(type, id, status),
    'separator',
    pinned
      ? { label: 'Remove from Favorites', run: () => pin(tableOf(type), id, false) }
      : { label: 'Add to Favorites', run: () => void pinFromSide(type, id) },
    'separator',
    status !== 'discarded' && binItem([{ type, id, status }])
  ]
}

/**
 * ⌫ or Delete on a sidebar row: the menu line named `label` runs, as Finder's
 * ⌫ does what its File menu says. Nothing else hears the key.
 */
export function onRemoveKey(event: React.KeyboardEvent, items: RowItem[], label: string): void {
  if ((event.key !== 'Backspace' && event.key !== 'Delete') || event.altKey || event.ctrlKey || event.shiftKey) return
  const line = items.find((one) => !!one && one !== 'separator' && 'run' in one && one.label === label)
  if (!line || line === 'separator' || !('run' in line)) return
  event.preventDefault()
  event.stopPropagation()
  line.run()
}

/** Pin a note from the sidebar. */
export async function pinFromSide(type: string, id: string): Promise<boolean> {
  // In Favorites from the frame it is let go, newest first as main lists them, when Writing's or Gems' list has said
  // what it is (haligtree.ts `landing`); the book catches up behind it.
  // A note from the captures' list (capture-list.tsx `useCaptures`), which shows its pin too.
  const at = new Date().toISOString()
  const note = type === 'capture' ? liveAll<CaptureMeta[]>(CAPTURES).flat().find((one) => one?.id === id) : undefined
  const known = type === 'capture' ? undefined : liveAll<Item[]>('items').flat().find((one) => one?.id === id)
  const pin: Pin | null = note ? { id, type: 'capture', kind: note.kind, title: note.label, pinnedAt: at, private: note.private }
    : known ? { id, type: known.tier as Pin['type'], kind: known.kind, title: known.title, pinnedAt: at, private: known.private } : null
  const lands: Landing[] = pin ? [[haligtree.pins, (list: Pin[]) => (list.some((one) => one.id === id) ? list : [pin, ...list])]] : []
  if (note && !note.pinnedAt) lands.push([CAPTURES, (list: CaptureMeta[]) => list.map((one) => (one.id === id && !one.pinnedAt ? { ...one, pinnedAt: at } : one))])
  await landing(lands, () => haligtree.pin(tableOf(type), id, true))
  chime('pin')
  return true
}
