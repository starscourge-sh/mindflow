import { archiveFolders } from '@/lib/archive'
import { isKey } from '@/lib/keys'
import { runAt, runOf, type Run } from '@/lib/picked-run'
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { RoundRowsContext, SearchedContext, idsIn, named, onShowIn, useOwnRows, type Grouped, type Kept, type RoundRows } from './inside-folders'
import { useFullMenu } from './side-menu'
import { folderProjectItem, projects } from '@/lib/projects'
import { CalendarDays, Check, ChevronRight, CircleCheck, MoreHorizontal, Plus } from 'lucide-react'
import type { Places } from './carry'
import { Cabinet } from '@/components/ui/icons'
import { openItems } from '@/lib/open-ways'
import { Branches } from './branches'
import { glideInto } from '@/lib/fold-glide'
import { NameInPlace } from './name-in-place'
import { FolderMark, GroupBlock, GroupIcon, GroupTile, LookMenu } from './kept-groups'
import { ICON_MENU } from '@/components/emoji/icon-menu'
import type { Part } from './kept-groups'
import { PICKED, ROW_PAD, ROW_SHAPE, ROW_TILE, tileTint } from './row-shape'
import { cn } from '@/lib/cn'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { Unfold, Weighted } from './glide'
import { useTreeFolds } from '@/lib/side-folds'
import { RowMenu, copyLinkItem, openFromGrip, type RowItem } from './row-menu'
import { Count, Tip, askSure, quietly, refuse, showRow, toast, typing, undoably } from './ui'
import { GROUP_COLORS, tintOf } from '@/lib/groups'
import { SortableList, SortableRow, type NestCheck } from './sortable'
import { age, num, plural } from '../../../../main/dates'
import { actsOn } from '@/lib/one-or-many'
import { carrying, haligtree, landing, useLive } from '@/lib/haligtree'
import { newBoard } from '@/lib/boards'
import { EntryRow, type Entry } from './note-list'
import { signOf } from '../capture-kinds/capture-kind-picker'
import { chime } from '@/lib/sound'
import { APP_NAME } from '../../../../main/name'
import { FOLDER_DEPTH, askFolderFor, folders, gatherItem, writeFrom, pathOf, useFolders, usePassages, type Folder, type FolderItem, type FolderKind, type Side } from '@/lib/folders'
import { moveToBin } from '@/lib/to-bin'
import { deepSum } from '@/lib/deep-sum'
import { calendarInk, calendarsNow, events, type Calendar } from '@/lib/events'
import { InkDot } from './dot'

/** Folders shown under Writing in the sidebar before the rest fold behind "Show all". */
const SHOWN = 12

/** Where the sidebar sends a press: a folder's page, or Writing's own top level (null). */
export type FolderPlace = string | null

/**
 * A new folder (in `parent`, or at Writing's top), named in place where it appears, as Finder names one: on Writing's
 * page when the page shows that level (FolderRows takes it), else in Writing's tree in the sidebar (WritingFolders).
 */
export const newFolderHere = (parent: string | null = null): void => void folders.make('New folder', parent).then((id) => {
  chime('promote')
  quietly(() => void folders.remove(id))
  const detail = { id, parent }
  if (window.dispatchEvent(new CustomEvent('haligtree:folder-made', { cancelable: true, detail }))) window.dispatchEvent(new CustomEvent('haligtree:folder-name-side', { detail }))
})

/** What one folder holds, its folders' too: notes (tasks stay in Tasks), in sight. */
export const deepCount = deepSum<Folder>((one) => one.notes)

/**
 * What one folder holds right inside it, as Finder counts a folder: its notes, then its folders, on the
 * quiet line under its name ("3 notes · 1 folder"). "Empty" for none: a blank line read as a count
 * gone missing, and a "0" as something to see to.
 */
export const insideSaid = (all: Folder[], id: string): string => {
  const parts = ([[all.find((folder) => folder.id === id)?.notes ?? 0, 'note'], [all.filter((folder) => folder.parent === id).length, 'folder']] as const).filter(([n]) => n > 0)
  return parts.map(([n, word]) => plural(n, word)).join(' · ') || 'Empty'
}

/** Whether `inner` is `outer` or sits anywhere inside it. */
const within = (all: Folder[], inner: string | null, outer: string): boolean => {
  for (let at = inner, steps = 0; at && steps < 16; at = all.find((one) => one.id === at)?.parent ?? null, steps++) if (at === outer) return true
  return false
}

/** Where a folder is carried to besides its neighbours: Writing's own row or the path's "Writing" (the top), or a folder named in a path. */
export const TOP_DROP = 'folders-top'
/** The page every folder is on, for its path and its "Move to the top of …": Writing (Gems keeps groups, never folders). */
export const pageOf = (_side?: Side): string => 'Writing'
export const folderDrop = (id: string): string => `folder:${id}`

/**
 * Every move of a folder by the app's one drag (sortable.tsx), the same in Writing's sidebar tree and on its page:
 * beside another (its edge) reorders, rested on another's middle goes inside it, let go on Writing (its sidebar row,
 * or the path over the page) goes to the top, on a folder in the path goes in there. Never into itself or a folder
 * inside it: refused in words with the nope sound. Each move said with Undo.
 */
/** A folder with what hangs open under it, as one place a carried thing goes into: lit as one while it is under the hand, by a fine line round it (main.css `.mf-drop-place`). */
const FOLDER_PLACE = 'mf-drop-place flex flex-col rounded-md'

export function useFolderMoves(of?: { /** Another tree moved the same way: projects (side-projects.tsx). */ all: { id: string; name: string; parent: string | null }[]; /** Its list's name as it is read (`useKept`), where a move lands at once. */ list: string; api: { place: (id: string, target: string, after: boolean) => Promise<Awaited<ReturnType<typeof folders.place>> | string>; arrange: typeof folders.arrange; nest: typeof folders.nest }; word: string; top: string }):
  { epoch: number; place: (id: string, target: string, after: boolean) => void; nest: (id: string, target: string | null) => void; nests: NestCheck; places: Places; nestSays: (title: string) => string } {
  const folderAll = useFolders()
  const all = (of?.all ?? folderAll) as Folder[]
  const api = of?.api ?? folders
  const word = of?.word ?? 'folder'
  const inItself = `A ${word} can’t go inside itself or a ${word} inside it`
  // The list holds a dropped order until the saved one is read back (sortable.tsx `useHeld`); a drop refused here
  // changes nothing to read back, so the list starts afresh.
  const [epoch, setEpoch] = useState(0)
  const afresh = (): void => setEpoch((n) => n + 1)
  const named = (id: string | null, from?: string): string => (id ? `“${all.find((one) => one.id === id)?.name ?? `the ${word}`}”` : of?.top ?? `the top of ${pageOf(all.find((one) => one.id === from)?.side)}`)
  // A move lands in the tree in the frame it is let go, and the book catches up behind it (haligtree.ts `landing`).
  const list = of?.list ?? 'folders'
  const place = (id: string, target: string, after: boolean): void => {
    const moved = (rows: { id: string; parent: string | null }[]): { id: string; parent: string | null }[] => {
      const me = rows.find((one) => one.id === id)
      const by = rows.find((one) => one.id === target)
      if (!me || !by) return rows
      const rest = rows.filter((one) => one.id !== id)
      rest.splice(rest.indexOf(by) + (after ? 1 : 0), 0, { ...me, parent: by.parent })
      return rest
    }
    void landing([[list, moved]], () => api.place(id, target, after), (was) => !!was && typeof was !== 'string').then((was) => {
      if (!was) return (afresh(), refuse(inItself))
      // Refused with its own reason (a project too deep, main/projects.ts).
      if (typeof was === 'string') return (afresh(), refuse(was))
      chime('gather')
      toast(`Moved ${named(id)} ${after ? 'after' : 'before'} ${named(target)}`, () => void api.arrange(id, was).then(() => chime('undo')))
    })
  }
  const nest = (id: string, target: string | null): void => {
    const was = all.find((one) => one.id === id)
    if (!was) return
    if ((was.parent ?? null) === target) return (afresh(), refuse(target ? `Already in ${named(target)}` : `Already at ${named(null, id)}`))
    if (target && within(all, target, id)) return (afresh(), refuse(inItself))
    void landing([[list, (rows: { id: string; parent: string | null }[]) => rows.map((one) => (one.id === id ? { ...one, parent: target } : one))]], () => api.nest(id, target), (done) => done === true).then((done) => {
      if (done !== true) return (afresh(), refuse(done))
      chime('gather')
      toast(`Moved ${named(id)} ${target ? 'into' : 'to'} ${named(target, id)}`, () => void api.nest(id, was.parent ?? null).then(() => chime('undo')))
    })
  }
  const nests: NestCheck = (carried, target) => (within(all, target, carried) ? { refused: inItself } : true)
  const places: Places = {
    drop: (id, spot) => nest(id, spot === TOP_DROP ? null : spot.slice('folder:'.length)),
    said: (spot, id) => {
      const me = all.find((one) => one.id === id)
      // Only a folder is carried here: a page's row says nothing over these.
      if (!me) return null
      if (spot === TOP_DROP) return me.parent ? `Move to the top of ${pageOf(me.side)}` : null
      if (!spot.startsWith('folder:')) return null
      const to = spot.slice('folder:'.length)
      // In the tree each open folder is a place, its rows and all, so the pointer over them is never Writing's top
      // round them. Its own, the one it is in, one inside it, or one beside it (whose edges move it before or after and
      // whose middle takes it in, as the list's own rows do): nothing here or round it takes it.
      const beside = (all.find((one) => one.id === to)?.parent ?? null) === (me.parent ?? null)
      return to === (me.parent ?? null) || beside || within(all, to, id) ? false : `Move into ${named(to)}`
    }
  }
  return { epoch, place, nest, nests, places, nestSays: (title) => `Move into “${title}”` }
}

/**
 * Writing's folders in the sidebar, hung under its row as Finder's sidebar hangs a disk's: every folder at the top,
 * each with the folders inside it under it on a trunk, then (unfolded) what it holds. A row takes anything dropped on
 * it (split-drop.tsx `keepDrop`); carried, a folder reorders, goes inside another, or out onto Writing (useFolderMoves).
 */
export function WritingFolders({ open: unfoldedHere, here, counted, onOpen, onOpenItem, lit: litItem, onUnfold, noteIn, noteLit, noteKey }: { /** Writing's fold in the sidebar: always mounted, so a new folder can be named in it, drawn only while open. */ open: boolean
  here: FolderPlace | undefined; counted: boolean; onOpen: (place: FolderPlace) => void
  /** A page, note or gem in a folder unfolded here: opened in that folder (`folder`), so ↓↑ step through what it
   *  holds, as a press on its row in the folder's own list does. */
  onOpenItem: (type: string, id: string, folder?: string) => void
  /** The thing open now, lit where it shows under its folder. */
  lit?: string
  /** Opens Writing's fold, for a folder named in place or a note in one come to the front. */
  onUnfold: () => void
  /** The folder the note in front lives in, whether that note is the one lit, and which note it is. A note in a folder
   *  folded away lights the folder's row: it never hangs alone under it, which read as the folder holding one note. */
  noteIn?: string; noteLit?: boolean; noteKey?: string }): React.JSX.Element | null {
  const all = useFolders()
  // Folded by hand, it stays folded until focus next comes to something in a folder: then it opens on it.
  useEffect(() => void (noteKey && noteIn && onUnfold()), [noteKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [naming, setNaming] = useState<string | null>(null)
  // Folders unfolded in the tree, Notion's way: what each holds hangs under it. Kept across launches.
  const [unfolded, setUnfolded] = useTreeFolds()
  const unfoldedRef = useRef(unfolded)
  unfoldedRef.current = unfolded
  // A note come to the front in a folder opens the folder (and those holding it) on all it holds, the note lit among
  // them, as a file tree reveals the file (the owner, 7 Dec: the sidebar showed agentic-work with one note of its seven).
  const allRef = useRef(all)
  allRef.current = all
  useEffect(() => {
    if (!noteKey || !noteIn) return
    const way = pathOf(allRef.current.filter((one) => !one.archived), noteIn).map((one) => one.id)
    if (way.some((id) => !unfoldedRef.current.has(id))) setUnfolded(new Set([...unfoldedRef.current, ...way]))
  }, [noteKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const foldOne = (id: string): void => {
    const next = new Set(unfolded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    chime(next.has(id) ? 'slide' : 'fold')
    setUnfolded(next)
  }
  useEffect(() => {
    // A new folder Writing's page does not show (newFolderHere): named here, Writing's fold (and the folder it goes in) opened on it first.
    const make = (event: Event): void => {
      const { id, parent } = (event as CustomEvent<{ id: string; parent: string | null }>).detail
      onUnfold()
      if (parent && !unfoldedRef.current.has(parent)) setUnfolded(new Set([...unfoldedRef.current, parent]))
      setNaming(id)
    }
    // ⌃⌘N anywhere a list has not taken it for its picked rows (items-view.tsx): a new, empty folder.
    const key = (event: KeyboardEvent): void => {
      // One folder for one press, however many trees of this page are mounted (a row and the top tab's panel).
      if (event.defaultPrevented || !isKey(event, '⌃⌘N') || typing()) return
      event.preventDefault()
      newFolderHere(null)
    }
    window.addEventListener('haligtree:folder-name-side', make)
    window.addEventListener('keydown', key)
    return () => (window.removeEventListener('haligtree:folder-name-side', make), window.removeEventListener('keydown', key))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const live = all.filter((one) => !one.archived)
  const ids = new Set(live.map((one) => one.id))
  // The way down to the folder you are in, or to the one holding the note in front: shown open to it.
  const at = typeof here === 'string' ? here : noteIn
  const path = at ? pathOf(live, at).map((one) => one.id) : []
  const inside = (id: string): Folder[] => live.filter((one) => one.parent === id)
  const moves = useFolderMoves()
  // One level of folders, carried by the app's one drag: beside each other, into each other, or out onto Writing.
  const level = (rows: Folder[], depth: number): React.JSX.Element => (
    <SortableList key={moves.epoch} items={rows} keyOf={(one) => one.id} onMove={moves.place} onNest={(id, target) => moves.nest(id, target)} nests={moves.nests} nestSays={moves.nestSays} places={moves.places}>{(items) => items.map((one) => (
      <SortableRow key={one.id} id={one.id} grip={false} glide={`side-folder-${one.id}`}>
        {/* The folder and what hangs open under it are one place for a carried page (split-drop.tsx `queueAt`): held over
            any row inside it, it goes into this folder, the folder and its rows lit as one. Over a row in an open folder
            the whole of Writing lit and the card said "Move to the top of Writing" (the owner, 13 Dec). The deepest open
            folder round the pointer is the one meant; its own row still answers for itself. A folder carried is the same
            (`data-row-drop`, useFolderMoves' places): with no place of their own, an open folder's rows were Writing's
            top round them, and a folder inside another, carried anywhere, lit the whole tree. */}
        <div data-folder-group={one.id} data-keep-drop={one.id} data-row-drop={folderDrop(one.id)} data-folder-name={one.name} className={cn('gap-px', FOLDER_PLACE)}>{row(one, depth)}</div>
      </SortableRow>
    ))}</SortableList>
  )
  const row = (one: Folder, depth: number): React.JSX.Element[] => {
    // Unfolded, a folder shows what it holds: its folders, then its pages and notes (Notion's way). Folded, only the
    // way down to the folder you are in. Holding nothing and no folder: nothing to fold open.
    const holds = deepCount(live, one.id) > 0 || inside(one.id).length > 0
    const open = holds && unfolded.has(one.id)
    const kids = open ? inside(one.id) : inside(one.id).filter((kid) => path.includes(kid.id))
    return [
      // One light: the note lit among the things unfolded under it, or, the folder folded, the folder itself.
      <FolderRow key={one.id} folder={one} all={live} foldsOnClick here={(here === one.id && !(noteLit && noteIn === one.id)) || (!!noteLit && noteIn === one.id && !open)} n={counted ? deepCount(live, one.id) : null} naming={naming === one.id} onNamed={() => setNaming(null)} onRename={() => setNaming(one.id)} onOpen={() => onOpen(one.id)}
        // Drawn open whenever something shows under it: unfolded, or the way down to where you are (the owner, 8 Dec).
        open={open} holds={holds} looksOpen={open || kids.length > 0} onFold={holds ? () => foldOne(one.id) : undefined} onAdd={(board) => void addPageIn(one, onOpenItem, board)} />,
      // Its own presses (lib/own-press.ts): a page carried from under it is that page, never the folder above it.
      ...(kids.length || open ? [<div key={`${one.id}:in`} data-no-twig="" data-own-press="">
        <Branches className="ml-5 flex flex-col gap-px">
          {kids.length > 0 && level(kids, depth + 1)}
          {open && <FolderThings key={`${one.id}:things`} folder={one} lit={litItem} onOpen={(type, id) => onOpenItem(type, id, one.id)} />}
        </Branches>
      </div>] : []),
    ]
  }
  // Many folders: the first 12, and the one you are in, the rest a press away, so they never push the sidebar long.
  const [every, setEvery] = useState(false)
  const tops = live.filter((one) => !one.parent || !ids.has(one.parent))
  const rows = every || tops.length <= SHOWN ? tops : tops.filter((one, n) => n < SHOWN || one.id === here || path.includes(one.id))
  // F2 renames the folder whose row has the keys, or the one you are in, in place (Finder's way).
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'F2' || event.metaKey || event.ctrlKey || event.altKey) return
      const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-side-folder]')
      const id = row?.dataset.sideFolder ?? (!typing() && typeof here === 'string' && ids.has(here) ? here : null)
      if (!id) return
      event.preventDefault()
      setNaming(id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  if (!rows.length) return null
  return (
    <Unfold open={unfoldedHere} className="contents">
      {/* Hung off Writing's trunk, as its groups and loose pages under them are (children look like children). */}
      <div data-side-folders-section="" className="contents"><Branches join className="flex flex-col gap-px">
        {level(rows, 0)}
        {tops.length > SHOWN && (
          <button type="button" data-side-row data-folders-more={tops.length} onClick={() => (chime(every ? 'fold' : 'slide'), setEvery(!every))}
            className="flex w-full min-w-0 cursor-pointer items-baseline gap-2 rounded-md py-1 pr-2 pl-2 text-muted-foreground hover:text-foreground">
            <span className="size-4 shrink-0" />
            <span className="flex-1 text-left">{every ? 'Show fewer folders' : `Show all ${num(tops.length)} folders`}</span>
          </button>
        )}
      </Branches></div>
    </Unfold>
  )
}

/**
 * Folders deleted, one or several together, what each held moving up a level, said once with one Undo for all (the
 * folder menu's own delete). Passages are lines kept from somewhere else, so they go with their folder: asked first,
 * then to the Bin, each taking its gem (it is the same note) and, once deleted for good, its mark where it came from.
 */
const removeFolders = async (ids: string[], all: Folder[], after?: () => void): Promise<void> => {
  if (!ids.length) return
  const one = all.find((f) => f.id === ids[0])
  const named = ids.length === 1 ? `“${one?.name ?? 'the folder'}”` : `${num(ids.length)} folders`
  const passages = [...new Set((await Promise.all(ids.map((id) => folders.passages(id)))).flat())]
  if (passages.length && !(await askSure(`Delete ${named}?`, `It takes ${plural(passages.length, 'passage')} and their gems to the Bin. Anything else in it moves up a level.`, 'Delete', { danger: true }))) return
  after?.()
  const was = (await Promise.all(ids.map((id) => folders.remove(id)))).filter((row): row is NonNullable<typeof row> => !!row)
  if (!was.length) return
  const restore = (): void => void Promise.all(was.map((row) => folders.restore(row))).then(() => chime('undo'))
  if (passages.length) return void moveToBin(passages.map((id) => ({ type: 'capture', id })), restore, `Deleted ${named}, and ${plural(passages.length, 'passage')} went to the Bin with their gems`)
  chime('separate')
  toast(ids.length === 1 ? `Deleted ${named}: what it held stays` : `Deleted ${named}: what they held stays`, restore)
}

/**
 * A folder's lines in a menu, the same in the sidebar and on the All folders page, for one folder or for every one picked
 * with it (`these`), in the same order, said with the count for several (the owner, 12 Dec: "why the inconsistency").
 * A line about one folder (opening it, naming it, moving it, working from it) is left out for several here.
 */
export function folderMenu(these: Folder[], all: Folder[], onOpen: () => void, onRename: () => void, cals: Calendar[] = calendarsNow(), onIcon?: () => void, openLabel?: string, after?: () => void, onAdd?: (board?: boolean) => void): RowItem[] {
  const folder = these[0]
  const alone = these.length === 1
  const n = num(these.length)
  const level = pathOf(all, folder.id).length
  const tied = cals.filter((one) => one.folder === folder.id)
  // A calendar's event notes kept here, and its events on this folder's page: the calendar's own menu ties it too.
  const tie = (cal: Calendar, to: string | null, said: string): void =>
    void events.setCalendar({ id: cal.id, folder: to }).then((done) => done && (chime('tap'), toast(said, () => void events.setCalendar({ id: cal.id, folder: done.was?.folder ?? null }).then(() => chime('undo')))))
  return [
    // Its colour first, a row of swatches at the menu's top, as Arc's group menu has them (the user, 24 Nov): one press,
    // the one in use pressed again takes it off.
    { swatches: GROUP_COLORS.map((color) => ({ color: tintOf(color)!, label: color[0].toUpperCase() + color.slice(1), on: these.every((one) => one.color === color), run: () => {
      const was = these.map((one) => [one.id, one.color ?? null] as const)
      const next = these.every((one) => one.color === color) ? null : color
      chime('tap')
      void undoably(Promise.all(these.map((one) => folders.set(one.id, { color: next }))), () => void Promise.all(was.map(([id, color]) => folders.set(id, { color }))))
    } })) },
    // Then in islands by what the person is doing (item 183), as a note's menu has them: where else it opens, arranging
    // it, working from it; deleting it last, alone. No plain “Open”: a click opens it (the owner, 19 Dec). Where a click
    // folds it instead, `openLabel` names its one way in ("Show as a list").
    alone && { island: 'Elsewhere', rows: [
      !!openLabel && { label: openLabel, run: onOpen },
      ...openItems('folder', `folders:${folder.id}`),
      copyLinkItem(`folder:${folder.id}`, folder.name)
    ] },
    { island: 'Arrange', rows: [
      alone && { label: 'Rename…', run: onRename },
      alone && onIcon && { label: 'Change icon…', run: onIcon },
      // Into another folder, found in the one folder picker (folder-picker.tsx), as things are kept in one.
      alone && { label: 'Move to…', run: () => askFolderFor(folder) },
      alone && folder.parent ? { label: `Move to the top of ${pageOf(folder.side)}`, run: () => void folders.nest(folder.id, null).then(() => (chime('gather'), toast(`Moved “${folder.name}” to the top of ${pageOf(folder.side)}`, () => void folders.nest(folder.id, folder.parent).then(() => chime('undo'))))) } : null,
      // With all it holds, out of sight everywhere but the Archive page, where it is brought back (lib/archive.ts).
      alone ? { label: 'Archive folder', hint: 'With all it holds, only in Archive', run: () => void archiveFolders([folder.id], folder.name) }
        : { label: `Archive ${n} folders`, hint: 'With all they hold, only in Archive', run: () => (after?.(), void archiveFolders(these.map((one) => one.id), '')) }
    ] },
    // Making things in it is no arranging of it: a group of its own (24 Dec).
    alone && { island: 'New in it', rows: [
      // The folder's own “+” (addPageIn), from its menu too: a blank page made in it and opened there. The “+” shows
      // only under the pointer (the owner, 14 Dec: "so i cant create a new page from here?").
      alone && onAdd && { label: 'New note inside', run: () => onAdd() },
      // Beside it, a note already a board (lib/boards.ts), made and opened in the folder the same way.
      alone && onAdd && { label: 'New board inside', run: () => onAdd(true) },
      alone && level < FOLDER_DEPTH && { label: 'New folder inside', run: () => newFolderHere(folder.id) }
    ] },
    alone && { island: 'Work from it', rows: [
      // A page in Writing with the folder's gems and highlights beside it; the folder stays a folder.
      { label: 'Write from this folder', run: () => void writeFrom(folder) },
      // The project that works from this folder, as the folder's own page offers it (lib/projects.ts folderProjectItem).
      { label: 'Make a project for this folder', hint: 'Or open the one already working from it', run: () => void projects.list().then((all) => folderProjectItem(folder, all, (id) => window.api.openInHome('project', id)).run()) },
      // Everything carrying a tag picked here moves in, as the tag page's "Keep all in a folder…" does (lib/folders.ts).
      gatherItem(folder),
      // A calendar whose event notes are kept here, its events on this folder's page (the calendar's own menu ties it too).
      cals.length > 0 && { label: tied.length ? `Notes of ${tied.map((one) => one.name).join(', ')}` : 'Keep a calendar’s notes here', icon: <CalendarDays />, items: cals.map((cal) => ({
        label: cal.name, icon: <InkDot ink={calendarInk(cal)} />, trail: cal.folder === folder.id ? <Check className="size-3.5" /> : undefined,
        run: () => cal.folder === folder.id ? tie(cal, null, `Notes for ${cal.name}'s events stay in the Inbox`) : tie(cal, folder.id, `A note for an event on ${cal.name} now goes to ${folder.name}, and ${folder.name} shows its events`)
      })) }
    ] },
    alone ? { label: 'Delete folder, keep what’s in it', hint: 'It moves up a level', danger: true, run: () => void removeFolders([folder.id], all) }
      : { label: `Delete ${n} folders, keep what’s in them`, hint: 'What they hold moves up a level', danger: true, run: () => void removeFolders(these.map((one) => one.id), all, after) },
    alone && folder.edited ? { heading: age(folder.edited) === 'now' ? 'Edited just now' : `Edited ${age(folder.edited)} ago` } : null
  ]
}

/**
 * What makes a tree's row a folder's or a project's (side-projects.tsx): the one row below draws both. Left out, a
 * folder's: its store, its menu (with "Change icon…"), what it holds in words, its drop and its "+" for a page.
 */
/**
 * A sidebar tree row's own drawing: the icon you gave it, or else what it is, so a folder and a project never look
 * alike ("why would both look the same", 25 Nov): a folder is the app's folder (FolderMark), a project a checklist.
 */
function TreeIcon({ folder, project, empty, open }: { folder: { icon: string | null; color: string | null }; project: boolean; empty: boolean; open: boolean }): React.JSX.Element {
  if (project) return <ProjectMark project={folder} />
  if (folder.icon) return <GroupIcon icon={folder.icon} color={folder.color} className="size-3.5" />
  return <FolderMark icon={null} color={folder.color} empty={empty} open={open} className="h-[0.6875rem] w-3.5" />
}

/** A project's own mark, wherever it shows (the sidebar, the Projects tab, its page's head, its sub-project rows): the
 * icon you gave it, else a cabinet of two drawers in its colour (the owner's example, 26 Nov); never a folder's drawing. */
export function ProjectMark({ project, className = 'size-3.5' }: { project: { icon: string | null; color: string | null; id?: string }; className?: string }): React.JSX.Element {
  if (project.icon) return <span data-project-own="" className="contents"><GroupIcon icon={project.icon} color={project.color} className={className} /></span>
  const color = projectColor(project)
  return <Cabinet aria-hidden className={cn(className, 'shrink-0', !tintOf(color) && 'text-muted-foreground')} style={{ color: tintOf(color) }} />
}

/** The colours a project is given when none was picked: every one but gray, which is the one nothing is told apart by. */
const AUTO_COLORS = GROUP_COLORS.filter((one) => one !== 'gray')
/**
 * A project's colour: the one you picked, else one of the app's own, kept for it by its id, so ten projects with no icon
 * are ten colours and not ten grey cabinets (3 Dec). A mark with no id (an empty page's art) stays grey.
 */
export function projectColor(project: { color: string | null; id?: string }): string | null {
  if (project.color || !project.id) return project.color
  let hash = 0
  for (const char of project.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return AUTO_COLORS[hash % AUTO_COLORS.length]
}

/**
 * A project's mark as an icon component, for the places that take one (a tab, its menu of tabs): the same drawing as
 * `ProjectMark`, one component per look so a tab's icon never remounts on a redraw (work list 279: a project's tab wore
 * Tasks' green tick).
 */
const marks = new Map<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>>()
export function projectIcon(project: { icon: string | null; color: string | null; id?: string }): React.ComponentType<{ className?: string; style?: React.CSSProperties }> {
  const color = project.icon ? project.color : projectColor(project)
  const key = `${project.icon ?? ''}|${color ?? ''}`
  let mark = marks.get(key)
  if (!mark) {
    const look = { icon: project.icon, color }
    mark = ({ className }) => <ProjectMark project={look} className={className} />
    marks.set(key, mark)
  }
  return mark
}

export type TreeKind = {
  set: (id: string, patch: { name?: string; icon?: string | null }) => Promise<unknown>
  /** Its whole menu, "Change icon…" in it. */
  menu: (onIcon: () => void) => RowItem[]
  /** On a page's row: what it holds, in words, on the right. */
  held: string
  /** Its row's marks: what it is (`data-project-row`) and what it takes dropped on it (`data-project-drop`). */
  marks: Record<`data-${string}`, string>
  /** The "+" at its right, or none. */
  add: { label: string; run: () => void } | null
  /** Folded, with rows inside: a carried thing rested on it opens it. */
  spring?: () => void
  /** On a page's row, its drawing when it is not a project's: Archive's folders, decks and loose things (archive-view.tsx). */
  tile?: React.ReactNode
}

/** How long a carried thing rests on a folded row before it springs open, as Finder's folders do. */
const SPRING_MS = 600

export function FolderRow({ folder, all, here, n, holds, naming, open, looksOpen, onNamed, onRename, onOpen, onFold, onAdd, foldsOnClick = false, page = false, picked = false, run, onPick, acts, after, kind }: { folder: Folder; all: Folder[]; here: boolean; n: number | null; naming: boolean; open: boolean; /** Something shows under it, unfolded or not: its drawing is the open folder. */ looksOpen?: boolean; /** It holds something, said apart from `n`, which is blank when the sidebar hides its numbers. */ holds?: boolean; onNamed: () => void; onRename: () => void; onOpen: () => void; /** ⌥ with it, a tree may fold or open every row (side-projects.tsx). */ onFold?: (event?: React.MouseEvent) => void; /** `board`: “New board inside”, a page already a board. */ onAdd: (board?: boolean) => void; /** On a folder's page, at the list's row size, as its list's first rows (FolderRows). */ page?: boolean
  /** In the sidebar's notes tree, a press on the row folds it open or shut, as a file tree's does, and opens nothing in the window; ⌘-click, or "Show as a list" in its menu, opens the folder's own page. */
  foldsOnClick?: boolean
  /** Picked with others (⌘-click, ⇧-click, ⌘A), and what a press with ⌘ or ⇧ does: true when it picked rather than opened. */
  picked?: boolean; /** Its place among the picked rows over and under it. */ run?: Run; onPick?: (event: React.MouseEvent) => boolean
  /** What its menu acts on: it, or every folder picked with it (lib/one-or-many.ts `actsOn`); `after` lets the picks go. */
  acts?: Folder[]; after?: () => void
  /** Another kind of thing in a tree drawn the same way: a project (side-projects.tsx). */
  kind?: TreeKind }): React.JSX.Element {
  const [picking, setPicking] = useState(false)
  const spring = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(spring.current), [])
  const store = kind ?? folders
  // The book's Passages folder is the app's, not the person's (main/kept-things.ts): drawn muted wherever it shows, its
  // own note inside saying what it holds (the owner, 19 Dec: "graying the folder out").
  const appKept = !kind && usePassages().id === folder.id
  const name = (words: string | null): void => {
    onNamed()
    const next = words?.trim()
    if (!next || next === folder.name) return
    const was = folder.name
    void undoably(store.set(folder.id, { name: next }), () => void store.set(folder.id, { name: was }))
  }
  if (naming)
    return (
      <div className={page ? cn(ROW_SHAPE, ROW_PAD) : 'flex w-full min-w-0 items-center gap-2 py-1 pr-2 pl-2'}>
        {page ? (kind ? <span data-row-mark="" className={ROW_TILE} style={tileTint(tintOf(projectColor(folder)))}><ProjectMark project={folder} className="size-[1.125rem]" /></span> : <GroupTile group={folder} empty={holds === undefined ? !n : !holds} />) :<span className="flex size-4 shrink-0 items-center justify-center"><TreeIcon folder={folder} project={!!kind} empty={holds === undefined ? !n : !holds} open={looksOpen ?? open} /></span>}
        <NameInPlace initial={folder.name} data-folder-name={folder.id} label="Folder name" placeholder="Name the folder" onDone={name}
          // As Finder names a new folder: a field as wide as the name, a fine ring round it, never a bar across the row (23 Nov).
          className={cn('min-w-[5rem] max-w-full rounded-[4px] bg-background px-1 text-foreground outline-none ring-2 ring-ring/45 [field-sizing:content]', page && 'text-control font-medium')} />
      </div>
    )
  // The app's one chooser for its icon (emoji, icons, a picture of your own), from its menu: pointed at, the icon
  // gives way to the fold, as Notion's does, so the icon is no longer the button that changes it (02ddf7144).
  const pick = (icon: string | null): void => {
    const was = folder.icon
    if (icon === was) return
    chime('tap')
    void store.set(folder.id, { icon }).then(() => toast(`Changed ${folder.name}’s icon`, () => void store.set(folder.id, { icon: was })))
  }
  const menu = (): RowItem[] => (kind ? kind.menu(() => setPicking(true)) : folderMenu(acts ?? [folder], all, onOpen, onRename, undefined, () => setPicking(true), foldsOnClick ? 'Show as a list' : undefined, after, onAdd))
  const adds = kind ? !!kind.add : true
  // The room the buttons at the right take while they show (each 20px, 2px apart, off the row's edge, and 4px clear):
  // the name ends short of them then, never under them ("Words worth know…" under its chevron, "…" and "+", 25 Nov).
  const tools = (onFold && !page ? 1 : 0) + 1 + (adds ? 1 : 0)
  const toolsRoom = `${tools * 20 + (tools - 1) * 2 + (page ? 8 : 6) + 4}px`
  // Only while they show: pointed at, or reached by keys. The row itself pressed kept their room with nothing in it, its
  // count left standing in the middle of the row (22 Dec).
  const roomy = 'group-hover/fold:pr-(--tools) group-has-[[data-fold-tools]:focus-within]/fold:pr-(--tools) [:root:is([data-dragging],[data-split-drag])_&]:!pr-2'
  // A button at the row's right wears the app's hover fill when reached by keys too, never a ring drawn round it.
  const tool = 'mf-hit relative flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:!outline-none focus-visible:bg-accent focus-visible:text-foreground'
  // Writing's own row in the sidebar, copied (home.tsx): the icon gives way to its fold on pointing, and its "…" and
  // "+" take the count's place at the right; while anything is carried, the icon and count stay.
  return (
    <Popover open={picking} onOpenChange={setPicking}>
      <PopoverAnchor asChild>
        <div>
    <RowMenu items={menu}>
      <div className="group/fold relative flex flex-col" style={{ '--tools': toolsRoom } as React.CSSProperties}
        onPointerEnter={() => kind?.spring && carrying() && (spring.current = setTimeout(kind.spring, SPRING_MS))}
        onPointerLeave={() => clearTimeout(spring.current)}>
        <button type="button" data-side-row={page ? undefined : ''} data-side-folder={page || kind ? undefined : folder.id} data-folder-open={page && !kind ? folder.id : undefined} data-keep-drop={kind ? undefined : folder.id} {...kind?.marks} data-folder-name={folder.name} data-app-kept={appKept ? '' : undefined} title={appKept ? `${folder.name}: the lines you kept, kept by ${APP_NAME}` : folder.name} aria-label={folder.name} aria-current={here ? 'page' : undefined} aria-expanded={foldsOnClick && onFold ? open : undefined}
          data-folder-picked={picked ? '' : undefined} data-run={run} aria-selected={onPick ? picked : undefined}
          onClick={(event) => onPick?.(event) || (foldsOnClick && !event.metaKey && !event.ctrlKey ? onFold?.() : (chime('page'), onOpen()))}
          style={appKept ? { opacity: 0.6 } : undefined}
          className={page
            ? cn(ROW_SHAPE, ROW_PAD, roomy, 'mf-drop-place cursor-pointer', picked ? PICKED : 'hover:bg-accent/60')
            : `flex w-full min-w-0 items-baseline gap-2 rounded-md pr-2 pl-2 py-1 ${roomy} ${here ? 'text-foreground' : 'text-(--mf-muted-strong)'} ${picked ? PICKED : ''} mf-drop-place data-[queue-hot]:text-foreground`}>
          {page ? (
            // On a folder's page, Writing's folder row from before Folders (kept-groups.tsx `GroupTile`): the drawn folder
            // with its icon in a page thumbnail's box, the name on the titles' line, what it holds in words on the right.
            <>
              {/* Finder's list view: the fold's chevron hangs in the margin left of the drawing (below), so every folder's
                  drawing stands on the page's one left edge, as a page's thumbnail does. */}
              {kind?.tile ?? (kind ? <span data-row-mark="" className={ROW_TILE} style={tileTint(tintOf(projectColor(folder)))}><ProjectMark project={folder} className="size-[1.125rem]" /></span> : <GroupTile group={folder} empty={holds === undefined ? !n : !holds} />)}
              {/* A page's two lines (note-list.tsx ListRow): its name, and under it the quiet line saying what it holds
                  ("3 pages · 1 folder", "Empty"), where a page says its age. The sidebar's numbers stay blank for none. */}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span data-folder-row-name="" data-title="" className="min-w-0 truncate text-foreground">{folder.name}</span>
                <span data-folder-held="" className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">{kind ? kind.held : insideSaid(all, folder.id)}</span>
              </span>
            </>
          ) : (
            <>
              {/* Its drawing stays put when pointed at: the fold sits with the row's other controls at the right. */}
              <span className="flex h-[1lh] w-4 shrink-0 items-center justify-center"><TreeIcon folder={folder} project={!!kind} empty={holds === undefined ? !n : !holds} open={looksOpen ?? open} /></span>
              {/* Its name is what its carried card says (carry.tsx `titleOf`), never its emoji. */}
              <span data-title="" className="flex min-w-0 flex-1"><Weighted on={here} className="flex-1 text-left truncate">{folder.name}</Weighted></span>
              {/* An empty folder shows no count: a "0" reads as something to see to. */}
              {!!n && <span className="transition-opacity duration-80 group-hover/fold:opacity-0 group-has-[[data-fold-tools]:focus-within]/fold:opacity-0 [:root:is([data-dragging],[data-split-drag])_&]:!opacity-100"><Count n={n} className="text-xs text-muted-foreground" /></span>}
            </>
          )}
        </button>
        {/* On a page, Finder's disclosure: always there on a folder that holds something, opening what it holds in place
            under it on the tree's lines. A press on the row itself still opens the folder's page. */}
        {onFold && page && <button type="button" data-folder-page-fold={folder.id} data-twig-stop="" aria-label={open ? `Fold ${folder.name} away` : `Show what ${folder.name} holds`} aria-expanded={open} onClick={onFold}
          // Every level alike, as Finder's list: just left of the drawing, its right edge on the tile's left (the row's ink
          // edge less its own 20px). At the top that is the row's margin, never past the column's edge, where it was cut
          // to a tick ("✓ Renaissance", 25 Nov); a level hung under a folder keeps that room between its trunk and its
          // tiles (--list-step), so the twig ends at the fold (data-twig-stop). A folder inside a folder wore it on the
          // right beside "···" (the owner, 16 Dec).
          style={{ left: 'calc(var(--list-ink) - var(--list-edge) + var(--list-step, 0px) - 1.25rem)' }}
          className="absolute top-1/2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors duration-80 hover:text-foreground focus-visible:!outline-none focus-visible:text-foreground">
          <ChevronRight className={cn('size-3.5 transition-transform duration-150 ease-in-out motion-reduce:transition-none', open && 'rotate-90')} />
        </button>}
        <span data-fold-tools="" className={`absolute ${page ? 'top-1/2 right-2 -translate-y-1/2' : 'top-[0.1875rem] right-1.5'} flex items-center gap-0.5 opacity-0 transition-opacity duration-80 group-hover/fold:opacity-100 focus-within:opacity-100 [:root:is([data-dragging],[data-split-drag])_&]:!opacity-0`}>
          {onFold && !page && <button type="button" data-folder-fold={folder.id} aria-label={open ? `Fold ${folder.name} away` : `Show what ${folder.name} holds`} aria-expanded={open} onClick={onFold}
            className={tool}>
            <ChevronRight className={`size-3.5 transition-transform duration-80 ${open ? 'rotate-90' : ''}`} />
          </button>}
          <Tip label="More">
            <button type="button" data-folder-more={folder.id} aria-label={`${folder.name} menu`} onClick={openFromGrip}
              className={tool}>
              <MoreHorizontal className="size-3.5" />
            </button>
          </Tip>
          {adds && (
            <Tip label={kind?.add?.label ?? 'Add a page inside'}>
              <button type="button" data-folder-add={folder.id} aria-label={`${kind?.add?.label ?? 'Add a page inside'} ${folder.name}`} onClick={kind?.add?.run ?? (() => onAdd())}
                className={tool}>
                <Plus className="size-3.5" />
              </button>
            </Tip>
          )}
        </span>
      </div>
    </RowMenu>
        </div>
      </PopoverAnchor>
      <PopoverContent align="start" className={ICON_MENU} onFocusOutside={(event) => event.preventDefault()}>
        <LookMenu group={folder} none={kind ? { name: 'The drawers', drawn: <ProjectMark project={{ ...folder, icon: null }} className="size-4" /> } : { name: 'The folder', drawn: <FolderMark icon={null} color={folder.color} className="h-[0.6875rem] w-3.5" /> }} onDone={() => setPicking(false)} onIcon={pick} onColor={(color) => { const was = folder.color ?? null; void undoably(store.set(folder.id, { color }), () => void store.set(folder.id, { color: was })) }} />
      </PopoverContent>
    </Popover>
  )
}

/**
 * The folders at one level of Writing's page (the top, or inside a folder), as the first rows of its list: the
 * sidebar tree's own rows (icon, name, count, the fold over the icon, the menu and + at the right), at the list's row
 * size; unfolded, what each holds hangs under it on a trunk, as in the sidebar. Carried by the app's one drag, as in
 * the sidebar (useFolderMoves). Never a card of their own (the user, 20 Nov: "Renaissance ... 3" in one wide island).
 */
export function FolderRows({ parent, onPlace, onOpenItem, listOf, lit, noteIn }: { parent: string | null; onPlace: (id: string) => void; onOpenItem: (type: string, id: string, folder?: string) => void
  /** The list these rows head (a folder's id, or Writing's top, 'unfiled'): a page opened from under an unfolded folder
   *  opens beside this list, which stays as it is (the owner, 26 Nov: "less jarring if it opens in place"). Left out in
   *  the sidebar, where no list stands beside: each note opens in its own folder. */
  listOf?: string
  /** The page open beside the list: its row lit where it hangs. */
  lit?: string
  /** The folder the open note lives in (the sidebar): unfolded, and those holding it, as the note comes to the front. */
  noteIn?: string }): React.JSX.Element | null {
  const all = useFolders()
  const live = all.filter((one) => !one.archived)
  const [naming, setNaming] = useState<string | null>(null)
  const unfolded = useSyncExternalStore(PAGE_FOLDS.hear, () => PAGE_FOLDS.open)
  // A note come to the front opens its folder, and those holding it, so its own row shows, as the sidebar's tree does
  // (WritingFolders). Only the tree did: in the List a note opened from anywhere else showed nowhere (the owner, 16 Dec).
  // Only as it comes to the front: the note in front moved into a folder (carried there, or by its menu) leaves the
  // folder as it was, the notice saying where it went (the owner, 19 Dec: "dont expand the folder just because i dropped
  // an item in it").
  const noteInNow = useRef(noteIn)
  noteInNow.current = noteIn
  useEffect(() => {
    if (!lit || !noteInNow.current) return
    const way = pathOf(live, noteInNow.current).map((one) => one.id)
    if (way.some((id) => !PAGE_FOLDS.open.has(id))) PAGE_FOLDS.set(new Set([...PAGE_FOLDS.open, ...way]))
  }, [lit, all.length > 0]) // eslint-disable-line react-hooks/exhaustive-deps
  const moves = useFolderMoves()
  // Searched, only folders with something that matches (or whose own name does) stand, open on it.
  const about = useContext(RoundRowsContext)
  const hits = (one: Folder, round: RoundRows): boolean => round.things(one.id).length > 0 || named(one, round.query) || live.some((sub) => sub.parent === one.id && hits(sub, round))
  const isOpen = (one: Folder, round: Pick<RoundRows, 'query'>): boolean => !!round.query || unfolded.has(one.id)
  const under = (id: string | null, round: Pick<RoundRows, 'query' | 'things'>): Folder[] => live.filter((one) => (one.parent ?? null) === id && (!round.query || hits(one, round as RoundRows)))
  // The rows hanging open now, top to bottom, as they are drawn: folders first, then what each holds.
  const walk = (round: Pick<RoundRows, 'query' | 'things'>, id = parent): Kept[] => under(id, round).flatMap((one) => (isOpen(one, round) ? [...walk(round, one.id), ...round.things(one.id)] : []))
  // Over Writing's own list (or a folder's), its search is theirs too: they stood whole over the matches, and a note kept
  // in a folder was “No title here”, while the sidebar's list and Gems found it.
  const asked = useContext(SearchedContext)
  const own = useOwnRows(!about, (things) => walk({ query: asked, things }), true, undefined, asked)
  const round = about ?? own
  // In the list's own groups (⌘G), each where the first of its pages stands; searched, plain rows as the list's are.
  const inGroups = (ids: string[]): Grouped[] => (round.query ? ids : round.grouped?.(ids) ?? ids)
  const order = inGroups(walk(round).map((one) => one.id)).flatMap(onShowIn)
  useEffect(() => void (round.drawn.current = order))
  useEffect(() => () => void (round.drawn.current = []), []) // eslint-disable-line react-hooks/exhaustive-deps
  useLitShown(lit, order)
  // Folders picked together (⌘-click, ⇧-click, ⌘A), as a list's rows are: ⌫ deletes them, keeping what they hold, with one Undo.
  const [picked, setPicked] = useState<string[]>([])
  const last = useRef<string | null>(null)
  // A folder made at this level ("New folder" over the page, ⌃⌘N at the top) is named here, where it appears, not in the sidebar.
  useEffect(() => {
    const made = (event: Event): void => {
      const detail = (event as CustomEvent<{ id: string; parent: string | null }>).detail
      if (detail.parent !== parent) return
      event.preventDefault()
      setNaming(detail.id)
    }
    window.addEventListener('haligtree:folder-made', made)
    return () => window.removeEventListener('haligtree:folder-made', made)
  }, [parent])
  const fold = (id: string): void => {
    const next = new Set(PAGE_FOLDS.open)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    chime(next.has(id) ? 'slide' : 'fold')
    PAGE_FOLDS.set(next)
  }
  const rows = (one: Folder, top: boolean): React.JSX.Element[] => {
    const n = deepCount(live, one.id)
    // Nothing in it and no folder under it: nothing to fold open (the user, 22 Nov: "then don't be collapsible"), its
    // icon stays put and no "Nothing in it yet" hangs under it.
    const holds = n > 0 || live.some((sub) => sub.parent === one.id)
    const open = holds && isOpen(one, round)
    const kids = under(one.id, round)
    return [
      // Every level at the page's row size, as Finder's list view draws a folder's folders under it.
      <FolderRow key={one.id} page folder={one} all={live} here={false} n={n || null} naming={naming === one.id} onNamed={() => setNaming(null)} onRename={() => setNaming(one.id)}
        // Unfolded, what it holds glides from under it into its own page (fold-glide.ts); folded, it simply opens.
        onOpen={() => (open ? glideInto(one.id, () => onPlace(one.id)) : onPlace(one.id))} open={open} onFold={holds ? () => fold(one.id) : undefined} onAdd={(board) => void addPageIn(one, onOpenItem, board)}
        picked={top && picked.includes(one.id)} run={top ? runHere(one) : undefined} onPick={top ? (event) => pick(one.id, event) : undefined} acts={top ? actsOn(one.id, picked).flatMap((id) => live.find((each) => each.id === id) ?? []) : undefined} after={() => setPicked([])} />,
      // Unfolded, what it holds hangs under it on the tree's lines: its folders (carried as these are), then its pages
      // and notes, each the very row a loose page has (note-list.tsx EntryRow), one step in. The trunk drops from under
      // the folder's tile and each twig runs on to its row's tile, meeting its middle. Its own presses (lib/own-press.ts):
      // a folder carried from in here is that one, never the one above.
      // Each level's box starts 10px nearer its trunk, the trunk where it was, and a level with no folder in it keeps no
      // room for a fold: every twig is short and the titles have the room (the owner, 16 Dec: "those horizontal strokes
      // are maybe too long", "still too long"). A folder's twig ends at its fold, as short as a page's.
      ...(open ? [<div key={`${one.id}:in`} data-no-twig="" data-own-press="" data-folder-page-in={one.id} {...(kids.length ? { 'data-folder-step': '' } : { style: { '--list-step': '0px' } as React.CSSProperties })}>
        {/* In the sidebar each level steps in less (main.css, "Folders in the sidebar's List"): a name three folders down had no room. */}
        <Branches rows="[data-folder-open], [data-group-row], [data-row]:not([data-group-block] *)" reach trunkAt={5.5} className={cn('flex flex-col gap-px [--pick-join:1px]', listOf && 'ml-[calc(3.125rem_-_5.5px)]')}>
          {kids.length > 0 && level(kids, false)}
          {/* With no list beside it (the sidebar), opened in its own folder, so its note takes the page there as any of the
              folder's does: a saved note (a capture) opened with no folder went to the Inbox, its 57 notes beside it (the
              owner, 16 Dec: "very confusing"). */}
          {/* Each the very row, menu and picks the list round it gives (inside-folders.tsx). */}
          {(() => {
          const held = new Map(round.things(one.id).map((each) => [each.id, each]))
          const heldIds = [...held.keys()]
          const openOf = (each: Kept) => (): void => (chime('page'), onOpenItem('capture', each.id, listOf ?? one.id))
          const row = (id: string): React.JSX.Element => {
            const each = held.get(id)!
            const open = openOf(each)
            return <EntryRow key={each.id} entry={round.entry(each, open)} open={lit === each.id} picked={round.picked(each)} run={runAt(heldIds, heldIds.indexOf(id), (other) => !!other && round.picked(held.get(other)!))} onPress={(event) => round.click(event, each)} onPick={open}
              attrs={{ 'data-folder-thing': each.id, 'data-drag-open': `capture:${each.id}`, 'data-drag-kind': 'capture', 'data-drag-folder': one.id }} />
          }
          // A group in the folder: the very panel the list draws, its pages inside it.
          const entriesOf = (ids: string[]): Entry[] => ids.map((id) => round.entry(held.get(id)!, openOf(held.get(id)!)))
          const partOf = (part: Grouped): Part => (typeof part === 'string' ? { entry: entriesOf([part])[0] } : { group: part.group, entries: entriesOf(idsIn(part)), parts: part.parts.map(partOf) })
          const block = ({ group, entries, parts }: Extract<Part, { group: unknown }>, inner = false): React.JSX.Element => (
            <GroupBlock key={group.id} group={group} entries={entries} parts={parts} inner={inner} start={0} cursor={-1} estimate={40} carried={false} row={(entry) => row(entry.id)}
              sub={(sub) => block(sub, true)} renaming={round.folds?.renaming === group.id} born={round.folds?.born === group.id} suggested={round.folds?.suggested?.id === group.id ? round.folds.suggested.name : null}
              onRenaming={(on) => round.folds?.onRenaming(on ? group.id : null)} onFold={(open) => round.folds?.onFold(group, open)} onNewNote={(id) => onOpenItem('capture', id, listOf ?? one.id)} noun={round.folds?.noun} />
          )
          return inGroups([...held.keys()]).map((part) => (typeof part === 'string' ? row(part) : block(partOf(part) as Extract<Part, { group: unknown }>)))
          })()}
        </Branches>
      </div>] : [])
    ]
  }
  // One level of folders, carried by the app's one drag (sortable.tsx) with the sidebar's moves (useFolderMoves): by
  // another's edge before or after it, rested on its middle inside it, onto the path's "Writing" or a folder in it.
  const level = (list: Folder[], top: boolean): React.JSX.Element => (
    <SortableList key={moves.epoch} items={list} keyOf={(one) => one.id} onMove={moves.place} onNest={(id, target) => moves.nest(id, target)} nests={moves.nests} nestSays={moves.nestSays} places={moves.places}>{(items) => items.map((one) => (
      <SortableRow key={one.id} id={one.id} glide={`page-folder-${one.id}`}>
        {/* The folder and what hangs open under it are one place for a carried row, as in the sidebar's tree (WritingFolders
            `level`): held over a note in an open folder, it goes into that folder, lit with its rows as one, and the nearest
            folder round the pointer is the one meant. Only the folder's own row took it, and over its notes nothing lit
            (the owner, 19 Dec: "why cant i drop in here"). */}
        <div data-folder-group={one.id} data-keep-drop={one.id} data-row-drop={folderDrop(one.id)} data-folder-name={one.name} className={FOLDER_PLACE}>{rows(one, top)}</div>
      </SortableRow>
    ))}</SortableList>
  )
  const here = under(parent, round)
  const pick = (id: string, event: React.MouseEvent): boolean => {
    if (!event.metaKey && !event.shiftKey) return (setPicked([]), false)
    chime('tick')
    if (event.shiftKey && last.current) {
      const [a, b] = [here.findIndex((one) => one.id === last.current), here.findIndex((one) => one.id === id)].sort((x, y) => x - y)
      setPicked([...new Set([...picked, ...here.slice(Math.max(0, a), b + 1).map((one) => one.id)])])
    } else setPicked(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id])
    last.current = id
    return true
  }
  const removeAll = (ids: string[]): void => void removeFolders(ids, live, () => setPicked([]))
  // Picked folders one under another are one run, as a list's rows are; what hangs open under one stands between them.
  const runHere = (one: Folder): Run | undefined => {
    const at = here.indexOf(one), on = (each?: Folder): boolean => !!each && picked.includes(each.id)
    return runOf(on(one), on(here[at - 1]) && !isOpen(here[at - 1], round), on(here[at + 1]) && !isOpen(one, round))
  }
  // Keys on the rows, as on every list: ⌘A picks them all, ⌫ deletes what is picked (or the row with the keys), Esc lets go.
  const keys = (event: React.KeyboardEvent): void => {
    if (typing()) return
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-folder-open]')?.dataset.folderOpen
    if (isKey(event, '⌘A')) return (event.preventDefault(), event.stopPropagation(), chime('tick'), setPicked(here.map((one) => one.id)))
    if ((event.key === 'Backspace' || event.key === 'Delete') && (picked.length || row)) return (event.preventDefault(), event.stopPropagation(), removeAll(picked.length ? picked : [row!]))
    if (event.key === 'Escape' && picked.length) return (event.preventDefault(), event.stopPropagation(), chime('off'), setPicked([]))
  }
  if (!here.length) return null
  return (
    <div data-folder-rows="" onKeyDown={keys} className="-mx-2 mb-2 flex flex-col">
      {level(here, true)}
    </div>
  )
}

/**
 * Which folders stand unfolded on Writing's pages: one set for every page, so a folder opened from its row keeps the
 * folds its folders had where you came from, and coming back finds them as left (the owner, 26 Nov: Leonardo unfolded
 * under Renaissance on History's page, folded again on Renaissance's own).
 */
const PAGE_FOLDS = (() => {
  const heard = new Set<() => void>()
  const store = {
    open: new Set<string>(),
    hear: (one: () => void): (() => void) => (heard.add(one), () => void heard.delete(one)),
    set: (next: Set<string>): void => ((store.open = next), heard.forEach((one) => one()))
  }
  return store
})()

/** Writing's folders of pages, folded or unfolded at once by the sidebar's fold-all button (home.tsx everyFold): it
 *  reached every fold but these, so “Films and books” and “History” stayed open (the owner, 16 Dec: "does not work"). */
/**
 * The rows hanging open under Writing's top-level folders (FolderRows), folders first then what each holds, as they are
 * drawn: for a list holding those rows and its own loose ones as one (side-writing.tsx `WritingList`).
 */
export function useOpenWalk(): (things: (folder: string) => Kept[]) => Kept[] {
  const live = useFolders().filter((one) => !one.archived)
  const open = useSyncExternalStore(PAGE_FOLDS.hear, () => PAGE_FOLDS.open)
  const walk = (things: (folder: string) => Kept[], id: string | null = null): Kept[] =>
    live.filter((one) => (one.parent ?? null) === id).flatMap((one) => (open.has(one.id) ? [...walk(things, one.id), ...things(one.id)] : []))
  return walk
}

export function usePageFolds(): { anyOpen: boolean; set: (open: boolean, ids: string[]) => void } {
  const open = useSyncExternalStore(PAGE_FOLDS.hear, () => PAGE_FOLDS.open)
  return { anyOpen: open.size > 0, set: (to, ids) => PAGE_FOLDS.set(to ? new Set(ids) : new Set()) }
}

/** A new note in Writing, kept in this folder, opened: the folder's "+" (Notion's "Add a page inside"); `board`, one already a board. */
async function addPageIn(folder: Folder, open: (type: string, id: string, folder?: string) => void, board = false): Promise<void> {
  const id = await (board ? newBoard(folder.id) : haligtree.newPage(folder.id))
  chime('promote')
  // Opened in the folder's own page, where it is listed (Writing's top lists only the notes in no folder).
  open('capture', id, folder.id)
  // Undone, the note goes to the Bin, as one made by hand and left would.
  quietly(() => void moveToBin([{ type: 'capture', id, status: 'filed' }]))
}

/** Each thing's own sign, as its rows show it elsewhere: a note's by its kind and a page's (`signOf`), the rest here. */
const KIND_ICON: Partial<Record<FolderKind, React.ComponentType<{ className?: string }>>> = { task: CircleCheck }
const signFor = (one: { type: FolderKind; id: string; kind?: string }): React.ComponentType<{ className?: string }> => KIND_ICON[one.type] ?? signOf(one.type, one.kind, one.id)
/**
 * What an unfolded folder holds, under its folders on the same trunk: its pages, notes, gems and tasks, each with its
 * own sign, newest first, every one: the sidebar scrolls, and a "See all" after four hid the rest (the owner, 6 Dec: "remove this limit").
 */
/**
 * The open note's row brought into view where it hangs under its folder: once for each note, the moment the row is there
 * (a folder just unfolded has its things a moment later). A row in view already never moves.
 */
function useLitShown(lit: string | undefined, things: string[]): void {
  const there = !!lit && things.includes(lit)
  useEffect(() => {
    if (there) showRow(document.querySelector(`aside :is([data-folder-thing], [data-side-thing])[data-drag-open$=":${CSS.escape(lit!)}"]`), true)
  }, [lit, there])
}

function FolderThings({ folder, lit, onOpen }: { folder: Folder; lit?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element | null {
  const things = useLive(() => folders.items(folder.id), null as FolderItem[] | null, [folder.id], undefined, `folders:items:${folder.id}`)
  useLitShown(lit, (things ?? []).map((one) => one.id))
  const menu = useFullMenu()
  if (!things) return null
  // Writing's kinds: a task kept in a folder stays in Tasks, not here.
  // Archived and put away ones out of sight until brought back; a folder with nothing on show shows nothing under it: a
  // bare "Nothing in it yet" with no icon read as one more thing (24 Nov).
  const shown = things.filter((one) => !one.archived && one.type !== 'task')
  if (!shown.length) return null
  return (
    <>
      {shown.map((one) => <ThingRow key={one.id} thing={one} lit={lit === one.id} onOpen={onOpen} menu={menu} inFolder={folder.id} />)}
    </>
  )
}

/**
 * One thing under a fold in the sidebar, with its own sign: a folder's page, note, gem or task, or one of Writing's
 * pages (side-writing.tsx). Lit while it is the one open.
 */
export function ThingRow({ thing: one, lit: here, onOpen, menu, inFolder }: { /** Its own full menu, the same as in its list (side-menu.tsx). */ menu: ReturnType<typeof useFullMenu>; /** The folder's id it sits under, carried with it (split-drop.tsx) so it opens there. */ inFolder?: string; thing: { type: FolderKind; id: string; title: string; kind?: string; private?: number | boolean }; lit: boolean; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const Icon = signFor(one)
  return (
    <RowMenu items={() => menu(one.type, one.id, () => onOpen(one.type, one.id)) ?? []}>
      {/* Carried as a pin is (split-drop.tsx `data-drag-open`): onto another folder, into the page beside, the one card. */}
      <button type="button" data-side-row data-side-thing={one.id} data-type={one.type} data-drag-open={`${one.type}:${one.id}`} data-drag-kind={one.type} data-drag-folder={inFolder} data-private={one.private ? '' : undefined} aria-current={here ? 'page' : undefined} title={one.private ? undefined : one.title}
        onClick={() => (chime('page'), onOpen(one.type, one.id))}
        className={`flex w-full min-w-0 items-center gap-2 rounded-md py-1 pr-2 pl-2 ${here ? 'text-foreground' : 'text-(--mf-muted-strong)'}`}>
        <span className="flex w-4 shrink-0 items-center justify-center"><Icon className="size-3.5 text-muted-foreground" /></span>
        <span className="private-text min-w-0 flex-1 truncate text-left">{one.title.trim() || 'New note'}</span>
      </button>
    </RowMenu>
  )
}

