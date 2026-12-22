import { useEffect, useMemo, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { chime } from '@/lib/sound'
import { isKey } from '@/lib/keys'
import { useView } from './display'
import { RowMenu, type RowItem } from './row-menu'
import { type CaptureMeta } from '../capture-list'
import { ThingRow, useOpenWalk } from './side-folder-section'
import { useFullMenu } from './side-menu'
import { ListSearch, NoteList, matches, type Entry } from './note-list'
import { RoundRowsContext, fromCapture, useFoundUnder, useOwnRows } from './inside-folders'
import { NoMatch, focusField, pickStep, showRow, typing } from './ui'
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
export function WritingList({ pages, lit, onOpen, under, made = [], room = [] }: {
  pages: CaptureMeta[]; lit?: string; onOpen: (type: string, id: string) => void; under?: React.ReactNode
  /** Its menu's "New" lines (a note, a folder), and what the sidebar's own menu adds after the list's. */
  made?: RowItem[]; room?: RowItem[]
}): React.JSX.Element {
  const [cursor, setCursor] = useState(-1)
  // Its order, kept as the list's own (Display's sort, as the Gems list in the sidebar keeps its).
  const [view, setView] = useView('side-writing', { sort: 'edited', group: 'none' })
  // "Search in Writing", from its menu: a field over the list, the notes in folders searched too.
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const asked = query.trim()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => void (searching && focusField(() => box.current?.querySelector('[data-list-search] input'))), [searching])
  const ordered = useMemo(() => [...pages].filter((one) => !asked || matches(one.label, asked, one.fields)).sort((a, b) =>
    view.sort === 'title' ? a.label.localeCompare(b.label) : view.sort === 'newest' ? b.capturedAt.localeCompare(a.capturedAt) : (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt)), [pages, asked, view.sort])
  const loose = useMemo(() => ordered.map(fromCapture), [ordered])
  // One list, as the page's is: the rows hung in unfolded folders and the loose ones below them are picked together
  // (⌘-click, ⇧-click, ⌘A, Esc), share one menu among the picked and group with ⌘G. The folders' rows answered only
  // among themselves, so a ⌘-click on a loose row opened a tab and Esc let nothing go.
  const walkOpen = useOpenWalk()
  // The loose notes in Writing's groups, as its page draws them (captures-view.tsx `folds`): ⌘G's panels here too, and
  // a row carried as the page's rows are. Searched, the plain matches.
  const round = useOwnRows(true, (things) => [...walkOpen(things), ...loose], true, '[data-writing-list]', asked, asked ? null : loose)
  const inFolders = useFoundUnder(null, asked)
  const byId = new Map(loose.map((one) => [one.id, one]))
  const entryOf = (one: (typeof loose)[number]): Entry => round.entry(one, () => onOpen('capture', one.id))
  const rows = round.top?.rows ? round.top.rows.flatMap((one) => byId.get(one.id) ?? []) : loose
  const groups: [string, Entry[]][] = [['', rows.map(entryOf)]]
  const folds = round.top?.rows ? { ...round.top.folds((item) => entryOf(byId.get(item.id)!)), onNewNote: (id: string) => onOpen('capture', id) } : undefined
  const picking: Picking = {
    click: (event, id) => round.click(event as React.MouseEvent, byId.get(id)!),
    extend: (from, to) => round.extend?.(from, to),
    toggle: (id) => void round.click({ metaKey: true, shiftKey: false, altKey: false } as React.MouseEvent, byId.get(id)!)
  }
  // ↑ ↓ (j k) walk every row as it stands, folders, what hangs open under them and the loose notes alike.
  const walk = (event: React.KeyboardEvent): void => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing()) return
    // ⇧J ⇧K (⇧↓ ⇧↑) pick as they go, as the page's list does.
    const picks = pickStep(event.nativeEvent)
    const by = picks || (event.key === 'ArrowDown' || isKey(event, 'J') ? 1 : event.key === 'ArrowUp' || isKey(event, 'K') ? -1 : 0)
    if (!by) return
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button[data-folder-open], button[data-row][data-id]')]
    const from = rows.indexOf(document.activeElement as HTMLElement)
    const next = rows[Math.max(0, Math.min(rows.length - 1, from + by))]
    if (!next) return
    event.preventDefault()
    next.focus({ preventScroll: true })
    showRow(next, true)
    if (picks && next.dataset.id) round.extend?.(rows[from]?.dataset.id, next.dataset.id)
  }
  const sorts = [['edited', 'Edited'], ['newest', 'Made'], ['title', 'Title']] as const
  // The list's own menu, on its empty space, as the sidebar's Gems list has it (items-view.tsx `listMenu`).
  const menu: RowItem[] = [
    made.length > 0 && { island: 'New', rows: made },
    { island: 'This list', rows: [
      { label: 'Sort', items: sorts.map(([id, label]) => ({ label, trail: view.sort === id ? <Check className="size-3.5" /> : undefined, run: () => (chime('tap'), setView({ ...view, sort: id })) })) },
      { label: 'Search in Writing', run: () => (chime('tap'), setSearching(true)) }
    ] },
    ...room
  ]
  const leave = (): void => (setQuery(''), setSearching(false))
  return (
    <RowMenu list items={menu}>
    {/* `data-side-list`: the sidebar's list, so its rows walk and read as every list's do. */}
    <div ref={box} data-side-list="" data-writing-list="" onKeyDown={walk} className="flex min-h-full min-w-0 flex-1 flex-col">
      {(searching || !!query) && (
        <div data-side-list-line="" data-takes-keys="" onBlur={(event) => !(event.target as HTMLInputElement).value && leave()} className="flex h-8 min-w-0 items-center px-1 [&>[data-list-search]]:min-w-0 [&>[data-list-search]]:flex-1">
          <ListSearch className="w-full" value={query} onChange={(words) => (setQuery(words), setCursor(-1))} onDone={() => box.current?.querySelector<HTMLElement>('button[data-row][data-id]')?.focus()} placeholder="Search in Writing" />
        </div>
      )}
      {/* On the list's ink edge, as a list page's folders stand (items-view.tsx, `list-words`): bare, each folder's fold
          sat past the sidebar's edge, cut off where no press could reach it, and its tile left of the notes' tiles. */}
      {under && <div className="list-words"><RoundRowsContext.Provider value={round}>{under}</RoundRowsContext.Provider></div>}
      {/* The room under its last row is the list's own, as the Gems list's is (items-view.tsx `data-list-space`): a right-click
          there is the list's menu. With none, the last row ran to the sidebar's foot and every right-click was a note's. The
          rows on the list's edge (`list-edge`), as there: bare, their tiles stood 13px left of the folders' and Favorites'. */}
      <div data-list-space="" className="flex-1 pb-6">
        {asked && !ordered.length && !inFolders.notes && !inFolders.folders && <NoMatch typed={asked} what="No title here" />}
        {(ordered.length > 0 || !!folds) && <NoteList groups={groups} density="list" table="captures" cursor={cursor} onCursor={setCursor} selected={lit} onPick={(id) => onOpen('capture', id)}
          chosen={loose.filter((one) => round.picked(one)).map((one) => one.id)} picking={picking} folds={folds} className="list-edge my-2" />}
      </div>
    </div>
    </RowMenu>
  )
}
