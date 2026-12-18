import { useMemo, useState } from 'react'
import { type CaptureMeta } from '../capture-list'
import { ThingRow, useOpenWalk } from './side-folder-section'
import { useFullMenu } from './side-menu'
import { NoteList, type Entry } from './note-list'
import { RoundRowsContext, fromCapture, useOwnRows } from './inside-folders'
import { showRow, typing } from './ui'
import type { Picking } from '@/lib/pick-range'

/**
 * Writing's loose notes, unfolded under its row as a folder's are under it (FolderThings' rows): every one, newest
 * edited first, the note open now lit. No "See all" after four: the sidebar scrolls (the owner, 6 Dec: "remove this limit").
 */
export function WritingPages({ pages, lit, onOpen }: { pages: CaptureMeta[]; lit?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const menu = useFullMenu()
  const ordered = useMemo(() => [...pages].sort((a, b) => (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt)), [pages])
  return <>{ordered.map((one) => <ThingRow key={one.id} thing={{ type: 'capture', id: one.id, title: one.label, private: one.private }} lit={lit === one.id} onOpen={onOpen} menu={menu} />)}</>
}

/**
 * Notes first's "List" for Writing (home.tsx `writingAsList`): its folders first, each folding open in place as a tree
 * (`under`), then Writing's loose notes as list rows, a line of their words under each name, newest edited first, the
 * one open lit. A note is the Inbox's own kind since 18 Dec, so these are the notes kept in Writing and in no folder.
 */
export function WritingList({ pages, lit, onOpen, under }: { pages: CaptureMeta[]; lit?: string; onOpen: (type: string, id: string) => void; under?: React.ReactNode }): React.JSX.Element {
  const [cursor, setCursor] = useState(-1)
  const ordered = useMemo(() => [...pages].sort((a, b) => (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt)), [pages])
  const loose = useMemo(() => ordered.map(fromCapture), [ordered])
  // One list, as the page's is: the rows hung in unfolded folders and the loose ones below them are picked together
  // (⌘-click, ⇧-click, ⌘A, Esc), share one menu among the picked and group with ⌘G. The folders' rows answered only
  // among themselves, so a ⌘-click on a loose row opened a tab and Esc let nothing go.
  const walkOpen = useOpenWalk('writing')
  const round = useOwnRows(true, (things) => [...walkOpen(things), ...loose], true, '[data-writing-list]')
  const byId = new Map(loose.map((one) => [one.id, one]))
  const groups: [string, Entry[]][] = [['', loose.map((one) => round.entry(one, () => onOpen('capture', one.id)))]]
  const picking: Picking = {
    click: (event, id) => round.click(event as React.MouseEvent, byId.get(id)!),
    extend: () => undefined,
    toggle: (id) => void round.click({ metaKey: true, shiftKey: false, altKey: false } as React.MouseEvent, byId.get(id)!)
  }
  // ↑ ↓ (j k) walk every row as it stands, folders, what hangs open under them and the loose notes alike, as the
  // sidebar's Gems list does (items-view.tsx `SideShell`).
  const walk = (event: React.KeyboardEvent): void => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing()) return
    const by = event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0
    if (!by) return
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button[data-folder-open], button[data-row][data-id]')]
    const next = rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(document.activeElement as HTMLElement) + by))]
    if (!next) return
    event.preventDefault()
    next.focus({ preventScroll: true })
    showRow(next, true)
  }
  return (
    // `data-side-list`: the sidebar's list, as Gems' (items-view.tsx `SideShell`), so its rows walk and read as that one does.
    <div data-side-list="" data-writing-list="" onKeyDown={walk} className="flex min-h-full min-w-0 flex-1 flex-col">
      {/* On the list's ink edge, as a list page's folders stand (items-view.tsx, `list-words`): bare, each folder's fold
          sat past the sidebar's edge, cut off where no press could reach it, and its tile left of the notes' tiles. */}
      {under && <div className="list-words"><RoundRowsContext.Provider value={round}>{under}</RoundRowsContext.Provider></div>}
      {ordered.length > 0 && <NoteList groups={groups} density="list" table="captures" cursor={cursor} onCursor={setCursor} selected={lit} onPick={(id) => onOpen('capture', id)}
        chosen={loose.filter((one) => round.picked(one)).map((one) => one.id)} picking={picking} />}
    </div>
  )
}
