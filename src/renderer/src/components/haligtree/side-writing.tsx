import { useMemo, useRef, useState } from 'react'
import { type CaptureMeta } from '../capture-list'
import { ThingRow } from './side-folder-section'
import { useFullMenu } from './side-menu'
import { NoteList, type Entry } from './note-list'
import { fromCapture, keptEntry } from './inside-folders'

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
  const menu = useFullMenu()
  const menuNow = useRef(menu)
  menuNow.current = menu
  const [cursor, setCursor] = useState(-1)
  const ordered = useMemo(() => [...pages].sort((a, b) => (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt)), [pages])
  const groups = useMemo((): [string, Entry[]][] => [['', ordered.map((one) => keptEntry(fromCapture(one), () => menuNow.current('capture', one.id, () => onOpen('capture', one.id)) ?? []))]], [ordered]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // `data-side-list`: the sidebar's list, as Gems' (items-view.tsx `SideShell`), so its rows walk and read as that one does.
    <div data-side-list="" data-writing-list="" className="flex min-h-full min-w-0 flex-1 flex-col">
      {/* On the list's ink edge, as a list page's folders stand (items-view.tsx, `list-words`): bare, each folder's fold
          sat past the sidebar's edge, cut off where no press could reach it, and its tile left of the notes' tiles. */}
      {under && <div className="list-words">{under}</div>}
      {ordered.length > 0 && <NoteList groups={groups} density="list" table="captures" cursor={cursor} onCursor={setCursor} selected={lit} onPick={(id) => onOpen('capture', id)} />}
    </div>
  )
}
