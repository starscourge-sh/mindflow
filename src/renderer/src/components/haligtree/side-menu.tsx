import { chime } from '@/lib/sound'
import { CAPTURES, landing, liveAll, useLive, haligtree, type Landing, type Pin, type Task } from '@/lib/haligtree'
import { type CaptureMeta } from '../capture-list'
import { listOfKept, noteMenu, placeLines, useKept } from './inside-folders'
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
 * it, a gem's, a page's or a question's as its own list has it. Null for anything
 * else, which keeps the shorter `sideMenu`. A book's is book-menu.tsx `bookMenu`.
 */
export function useFullMenu(): (type: string, id: string, open: () => void, shown?: () => void) => RowItem[] | null {
  const { byId, homes, folders, inView } = useKept()
  const library = useLive(readLibrary, [] as Book[])
  const bookMenu = useBookMenu()
  return (type, id, open, shown) => {
    // A book (`src|name`): its one menu, as the Books page and Home have it.
    const book = type === 'pdf' ? library.find((one) => one.src === id.split('|')[0]) : undefined
    // "Book details" goes to the Books page; `shown` lets a caller that floats over the page (search) put itself away.
    if (book) return bookMenu(book, shown ? { details: () => (chime('open'), shown(), showBook(book.src)) } : undefined)
    // A gem and a question are notes ('question' names the Questions page a question opens on).
    const note = type === 'capture' || type === 'question' ? byId.get(id) : undefined
    return note ? noteMenu([note], { open, shown: inView.has(id), keep: placeLines([{ type: 'capture', id, list: listOfKept(note) }], homes, folders) }) : null
  }
}

/** Pinned or a note's table, for pinning one from here: a note (a gem and a question too) in captures, a card or goal in nuggets. */
const tableOf = (type: string): 'captures' | 'nuggets' => (type === 'capture' || type === 'question' ? 'captures' : 'nuggets')

/**
 * What a right click on a note offers, the same under Pinned and in every list
 * that borrows it: the other ways to open it (to the side, in a window: a click opens it), what its kind can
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
  // In islands, as every menu groups its rows (a task's When, Do, Elsewhere; a folder's Elsewhere, Arrange): what to
  // do with it, then where else it goes. The Bin is the last line of the last island (lib/menu-fold.ts).
  return [
    { island: 'Do', rows: [
      waiting && kind === 'todo' && { label: 'Mark it done', run: () => void exit(id, 'resolved') },
      waiting && kind !== 'todo' && { label: 'Make it a task', run: () => void makeTask({ capture: id }) },
      // A note (a gem and a question too) is renamed on its page, where its name is written: renamed here, its tab said
      // the new name while its page still began with the old line (R2, 13 Dec). A card or a goal is renamed here.
      !capture && type !== 'question' && {
        label: 'Rename…',
        // Renamed where its name is, in the row right-clicked.
        run: () => void renameHere(title, 'New name').then((name) => {
          const next = name?.trim()
          if (!next || next === title) return
          void haligtree.saveItem(id, { title: next }).then(() => (chime('noted'), quietly(() => void haligtree.saveItem(id, { title }))))
        })
      },
      pinned
        ? { label: 'Remove from Favorites', run: () => pin(tableOf(type), id, false) }
        : { label: 'Add to Favorites', run: () => void pinFromSide(type, id) }
    ] },
    { island: 'Elsewhere', rows: [
      ...openItems(type, id),
      copyLinkItem(capture ? id : `${type}:${id}`, title),
      // Into another of your books, with its pictures and files (Move to book ▸).
      moveOneToBookItem(type, id, status)
    ] },
    status !== 'discarded' && binItem([{ type, id, status }])
  ]
}

/** Every line of a menu, its islands' too: what a key on a row looks a line up in. */
const linesOf = (items: RowItem[]): RowItem[] => items.flatMap((one) => (one && one !== 'separator' && 'island' in one ? linesOf(one.rows) : [one]))

/**
 * ⌫ or Delete on a sidebar row: the menu line named `label` runs, as Finder's
 * ⌫ does what its File menu says. Nothing else hears the key.
 */
export function onRemoveKey(event: React.KeyboardEvent, items: RowItem[], label: string): void {
  if ((event.key !== 'Backspace' && event.key !== 'Delete') || event.altKey || event.ctrlKey || event.shiftKey) return
  const line = linesOf(items).find((one) => !!one && one !== 'separator' && 'run' in one && one.label === label)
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
  const pin: Pin | null = note ? { id, type: 'capture', kind: note.kind, title: note.label, pinnedAt: at, private: note.private } : null
  const lands: Landing[] = pin ? [[haligtree.pins, (list: Pin[]) => (list.some((one) => one.id === id) ? list : [pin, ...list])]] : []
  if (note && !note.pinnedAt) lands.push([CAPTURES, (list: CaptureMeta[]) => list.map((one) => (one.id === id && !one.pinnedAt ? { ...one, pinnedAt: at } : one))])
  await landing(lands, () => haligtree.pin(tableOf(type), id, true))
  chime('pin')
  return true
}
