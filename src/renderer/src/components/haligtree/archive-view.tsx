import { useEffect, useMemo, useRef, useState } from 'react'
import { folders, type Folder } from '@/lib/folders'
import { ArchiveRestore, ChevronsDownUp, ChevronsUpDown, FileText, HelpCircle, ListChecks, Trash2, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree, splitTags, unloaded, useLive } from '@/lib/haligtree'
import { archived, bringBack, type ArchiveFolder, type ArchiveList, type Item, type Thing } from '@/lib/archive'
import { useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { useHere } from '@/lib/split'
import { useOpened } from '@/lib/nav'
import { menuOpen } from '@/lib/menu-keys'
import { Button } from '@/components/ui/button'
import { Gem, Layers } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { Branches } from './branches'
import { GroupTile } from './kept-groups'
import { type MenuItem } from './row-menu'
import { pickLines } from '@/lib/one-or-many'
import { EntryRow, ListSearch, type Entry } from './note-list'
import { Example } from './example'
import { FolderRow } from './side-folder-section'
import { CaptureWindow, ItemWindow } from './note-window'
import { PICKED_ROW } from './task-pick'
import { ROW_TILE } from './row-shape'
import { kindOf, signOf } from '../capture-kinds/capture-kind-picker'
import { FoldItem, MenuRows, Page, Stepper, Tip, toast, typing, useListKeys, VirtualList } from './ui'
import { age, num, plural } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

/**
 * The one Archive (24 Nov 2026): everything archived, out of sight everywhere else, grouped by the folder it came
 * from, then what was in no folder, then each deck with its cards. It works as Writing does (the owner, 27 Nov: "not
 * even sure why you felt the need to deviate from how the 'Writing' page works"): Writing's folder rows (FolderRow) on
 * the tree's lines, Writing's rows (EntryRow), a press opens one beside the list where it stays archived, the keys and
 * picking of every list. "Bring back" on a row, a folder (the folder and all it holds) or a deck returns it where it
 * came from, with Undo and ⌘Z.
 */

/** Each kind's own sign, as its rows show it in Writing, Gems and the folders' trees: a note's and a page's by `signOf`, the rest here. */
const ICON: Partial<Record<Thing['type'], Entry['icon']>> = { gem: Gem, question: HelpCircle, card: Layers }
const OPENS: Record<Thing['type'], string> = { page: 'article', gem: 'nugget', question: 'question', card: 'card', note: 'capture' }
/** What Archive holds when nothing is archived yet, as an example: a note, a page and a gem, each put away a while ago. */
const EXAMPLES = (): Entry[] => [
  { id: 'example:arch-note', type: 'capture', title: 'Notes from last spring’s conference', tags: [], icon: signOf('capture', 'note'), tint: kindOf('note').tint, sub: 'Archived 3 months ago' },
  { id: 'example:arch-page', type: 'article', title: 'Packing list for the walk to Santiago', tags: [], icon: signOf('article'), sub: 'Archived 5 weeks ago' },
  { id: 'example:arch-gem', type: 'nugget', title: 'The map is not the territory', tags: [], icon: Gem, tint: kindOf('note').tint, sub: 'Archived 2 weeks ago' }
]
/** Past this many, a folder's rows are drawn only near the screen (VirtualList), as Writing's big groups are. */
const DRAWN = 40
const LOOSE = 'loose'

const thingKey = (one: Thing): string => `t:${one.table}:${one.id}`
type Group = { key: string; kind: 'folder' | 'rest' | 'loose' | 'deck'; name: string; folder?: ArchiveFolder; things: Thing[]; subs: Group[]; count: number }

/** The tree: each folder with its things and its folders under it, counted at every depth; loose things; decks. */
function groupsOf(list: ArchiveList, words: string[]): Group[] {
  const match = (one: Thing): boolean => words.every((word) => one.title.toLowerCase().includes(word))
  const decked = (one: Thing): string | null => (one.type === 'card' && one.deck ? one.deck.split('::')[0].trim() : null)
  const byFolder = new Map<string, Thing[]>()
  const loose: Thing[] = []
  const decks = new Map<string, Thing[]>()
  // Put away on their own by the Inbox's runs: a folder of Archive's own ("Older captures"), never one of Writing's.
  const rests = new Map<string, Thing[]>()
  for (const one of list.things) {
    if (!match(one)) continue
    const deck = decked(one)
    if (deck) decks.set(deck, [...(decks.get(deck) ?? []), one])
    else if (!one.folder && one.rest) rests.set(one.rest, [...(rests.get(one.rest) ?? []), one])
    else if (one.folder) byFolder.set(one.folder, [...(byFolder.get(one.folder) ?? []), one])
    else loose.push(one)
  }
  const ids = new Set(list.folders.map((one) => one.id))
  const build = (folder: ArchiveFolder): Group => {
    const subs = list.folders.filter((one) => one.parent === folder.id).sort((a, b) => a.name.localeCompare(b.name)).map(build).filter((one) => one.count > 0 || (!words.length && one.folder?.archived))
    const things = byFolder.get(folder.id) ?? []
    return { key: `f:${folder.id}`, kind: 'folder', name: folder.name, folder, things, subs, count: things.length + subs.reduce((n, one) => n + one.count, 0) }
  }
  const tops = list.folders.filter((one) => !one.parent || !ids.has(one.parent)).sort((a, b) => a.name.localeCompare(b.name)).map(build)
    .filter((one) => one.count > 0 || (!words.length && one.folder?.archived))
  return [
    ...tops,
    ...[...rests].sort(([a], [b]) => a.localeCompare(b)).map(([name, things]) => ({ key: `r:${name}`, kind: 'rest' as const, name, things, subs: [], count: things.length })),
    ...(loose.length ? [{ key: LOOSE, kind: 'loose' as const, name: 'Not in a folder', things: loose, subs: [], count: loose.length }] : []),
    ...[...decks].sort(([a], [b]) => a.localeCompare(b)).map(([name, things]) => ({ key: `d:${name}`, kind: 'deck' as const, name, things, subs: [], count: things.length }))
  ]
}

/** What a picked key brings back. */
const itemOf = (key: string): Item | null => {
  if (key.startsWith('f:')) return { kind: 'folder', id: key.slice(2) }
  if (key.startsWith('d:')) return { kind: 'deck', name: key.slice(2) }
  const [, table, ...id] = key.split(':')
  return key.startsWith('t:') ? { kind: 'thing', table: table as 'nuggets' | 'captures', id: id.join(':') } : null
}

/** A group drawn by Writing's folder row: what FolderRow reads of a folder. */
const asFolder = (group: Group): Folder => ({
  id: group.key, name: group.kind === 'deck' ? `Deck: ${group.name}` : group.name, icon: group.folder?.icon ?? null, color: group.folder?.color ?? null, parent: null, starred: 0, archived: 1,
  pages: 0, gems: 0, notes: 0, tasks: 0, hidden: 0, used: 0, edited: null, cover: null
} as unknown as Folder)

/** Every folder's key, nested ones too. */
const allKeys = (groups: Group[]): string[] => groups.flatMap((group) => [group.key, ...allKeys(group.subs)])

export function ArchiveView({ onOpen, focus }: { onOpen: (type: string, id: string) => void; /** The thing open beside the list (the step's focus, as Writing keeps it). */ focus?: string }): React.JSX.Element {
  const list = useLive(archived, { folders: [], things: [] } as ArchiveList)
  const [typed, setTyped] = useState('')
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const groups = useMemo(() => groupsOf(list, words), [list, typed]) // eslint-disable-line react-hooks/exhaustive-deps
  // Every folder starts shut, and you open the ones you want (the owner, 29 Nov: "everything must start collapsed"). While
  // finding, every folder with a match is open, or the match would be hidden.
  const [unfolded, setUnfolded] = useState<string[]>([])
  const isFolded = (key: string): boolean => !words.length && !unfolded.includes(key)
  // Every row on show in the order drawn, folders too: what the keys step through and a ⇧-click runs over.
  const order = useMemo(() => {
    const out: string[] = []
    const walk = (group: Group): void => {
      if (group.kind !== 'loose') out.push(group.key)
      if (isFolded(group.key)) return
      group.subs.forEach(walk)
      for (const one of group.things) out.push(thingKey(one))
    }
    groups.forEach(walk)
    return out
  }, [groups, unfolded, typed]) // eslint-disable-line react-hooks/exhaustive-deps
  const titles = useMemo(() => {
    const out = new Map<string, string>()
    const walk = (group: Group): void => (out.set(group.key, group.name), group.subs.forEach(walk), group.things.forEach((one) => out.set(thingKey(one), one.title)))
    groups.forEach(walk)
    return out
  }, [groups])
  const byId = useMemo(() => new Map(list.things.map((one) => [one.id, one])), [list])
  const byKey = useMemo(() => new Map(list.things.map((one) => [thingKey(one), one])), [list])
  // Only the things, in the order drawn: what the open one's ↓ ↑ step through.
  const things = useMemo(() => order.filter((key) => key.startsWith('t:')).map((key) => key.slice(key.indexOf(':', 2) + 1)), [order])
  const [picked, setPicked] = useState<string[]>([])
  const shown = useMemo(() => new Set(order), [order])
  const chosen = useMemo(() => picked.filter((key) => shown.has(key)), [picked, shown])
  // Looked up by every row as it is drawn: a set, so ⌘A over 846 rows is not 846 walks of 846 keys each.
  const isChosen = useMemo(() => { const all = new Set(chosen); return (key: string): boolean => all.has(key) }, [chosen])
  const here = useHere()

  // The one open beside the list, as Writing opens a page: a step Back returns from, and it stays archived.
  const [openId, setOpenId] = useState<string | null>(focus ?? null)
  const opened = openId ? byId.get(openId) : undefined
  const show = (id: string): void => void (id !== openId && (chime('open'), setOpenId(id)))
  const hush = useOpened(openId ?? undefined, focus, (id) => setOpenId(id), () => setOpenId(null), { shown: things, kind: opened?.table === 'captures' ? 'capture' : 'item' })
  // Brought back (here, or by "Unarchive" on its page), it is no longer in Archive: the pane goes with it, quietly. As a
  // step of its own it wiped Forward, and the first Back after it landed on the same list (the owner, 29 Nov: "backs and
  // forwards dont make sense").
  if (openId && !unloaded(list) && !byId.has(openId)) (hush(), setOpenId(null))

  const groupOf = (key: string, list: Group[] = groups): Group | undefined => { for (const one of list) { const hit = one.key === key ? one : groupOf(key, one.subs); if (hit) return hit } return undefined }
  const toggle = (key: string): void => {
    const open = !isFolded(key)
    chime(open ? 'fold' : 'slide')
    setUnfolded(open ? unfolded.filter((one) => one !== key) : [...unfolded, key])
  }
  // Every folder at once, shut if any is open: the button by the count, or ⌥ on any fold, as in the sidebar.
  const holders = allKeys(groups).filter((key) => { const group = groupOf(key); return !!group && group.things.length + group.subs.length > 0 })
  const anyOpen = holders.some((key) => !isFolded(key))
  const foldAll = (): void => (chime(anyOpen ? 'fold' : 'slide'), setUnfolded(anyOpen ? [] : holders))
  // ↵ or a press: a thing opens beside the list, a folder folds open or shut (it has no page of its own here).
  const openRow = (key: string): void => {
    if (key.startsWith('t:')) return show(key.slice(key.indexOf(':', 2) + 1))
    const group = groupOf(key)
    if (group && (group.things.length || group.subs.length)) toggle(key)
  }
  const back = (picked: string[]): void => {
    // A folder of Archive's own (Older captures) brings back each thing in it.
    const keys = picked.flatMap((key) => (key.startsWith('r:') ? (groupOf(key)?.things ?? []).map(thingKey) : [key]))
    const items = keys.map(itemOf).filter((one): one is Item => !!one)
    if (!items.length) return
    setPicked([])
    const said = picked.length === 1 ? quoted(titles.get(picked[0]) ?? 'it', 48) : `${num(keys.length)} things, each where it came from`
    void bringBack(items, said)
  }
  // ⌫, as on every list: to the Bin, said in the same moment the rows leave, with Undo that puts them back in
  // Archive. A folder, deck or Older captures picked sends the archived things in it, and the folder itself goes
  // (folders.remove), an empty one too.
  const under = (group: Group): Thing[] => [...group.things, ...group.subs.flatMap(under)]
  // The things the picked rows are: a row's own, and every one in a picked folder, each once.
  // Each row found by its key, never by walking every archived thing per picked row: with 846 picked, that walk ran once
  // per row drawn for its menu's count, and "846 selected" came up seconds after ⌘A (13 Dec, the owner's book).
  const thingsOf = (picked: string[]): Thing[] => [...new Map(picked.flatMap((key) => (key.startsWith('t:') ? [byKey.get(key)].filter((one): one is Thing => !!one) : under(groupOf(key) ?? { things: [], subs: [] } as unknown as Group))).map((one) => [thingKey(one), one])).values()]
  // Said as the things they are, as the page's count and the Bin's notice say them: ⌘A with two folders shut read
  // "850 selected" over "846 things", and ⌫ said "Moved 846 to the Bin" (13 Dec). Only empty folders: the folders.
  const countOf = (picked: string[]): number => thingsOf(picked).length || picked.length
  const toBin = (picked: string[]): void => {
    const things = thingsOf(picked)
    // Only a folder that is itself archived goes: one still in Writing (it holds some archived things) stays there.
    const folderIds = picked.filter((key) => key.startsWith('f:') && groupOf(key)?.folder?.archived).map((key) => key.slice(2))
    if (!things.length && !folderIds.length) return
    setPicked([])
    chime('away')
    const removeFolders = (): Promise<Awaited<ReturnType<typeof folders.remove>>[]> => Promise.all(folderIds.map((id) => folders.remove(id)))
    // Put back as they were: a folder comes back whole, archived as it was, in Archive (main/folder-gone.ts).
    const putBack = (was: Awaited<ReturnType<typeof folders.remove>>[]): Promise<unknown> =>
      Promise.all(was.filter((one): one is NonNullable<typeof one> => !!one).map((one) => folders.restore(one)))
    if (!things.length) {
      void removeFolders().then((was) => toast(folderIds.length === 1 ? 'Folder moved to the Bin' : `${num(folderIds.length)} folders moved to the Bin`, () => void putBack(was).then(() => chime('undo'))))
      return
    }
    const gems = things.filter((one) => one.table === 'nuggets').map((one) => one.id)
    const notes = things.filter((one) => one.table === 'captures').map((one) => one.id)
    let was: Awaited<ReturnType<typeof folders.remove>>[] = []
    toast(things.length === 1 ? `Moved ${quoted(things[0].title, 41)} to the Bin` : `Moved ${num(things.length)} to the Bin`,
      () => void Promise.all([putBack(was), haligtree.restoreMany(things.map((one) => ({ type: one.table === 'captures' ? 'capture' : OPENS[one.type], id: one.id })))]).then(() => chime('undo')))
    void Promise.all([gems.length ? haligtree.toBinMany(gems) : null, notes.length ? window.api.captures.saveMany(notes.map((id) => ({ id, patch: { status: 'discarded', bin: true } }))) : null])
      .then(removeFolders).then((done) => void (was = done))
  }
  const openAt = openId ? order.indexOf(opened ? thingKey(opened) : '') : -1
  const [cursor, setCursor] = useListKeys(order.length, { onOpen: (index) => openRow(order[index]), opened: openAt, onExtend: (from, to) => picking.extend(order[from], order[to]) })
  const picking = usePicking(order, chosen, setPicked)
  const clear = (): void => (chime('off'), setPicked([]))
  const selectAll = useSelectAll(() => order, chosen, setPicked, { here, onDelete: toBin, current: () => order[cursor] ?? null, titleOf: (key) => titles.get(key), countOf })
  const allPicked = order.length > 0 && order.every(isChosen)
  // A press as Writing's rows take one: ⌘ or ⇧ with it picks, a plain one lets the picked go and opens the row.
  const press = (key: string, event: { metaKey: boolean; shiftKey: boolean; altKey: boolean }): boolean => {
    setCursor(order.indexOf(key))
    if (picking.click(event, key)) return true
    openRow(key)
    return false
  }
  // X picks the row the keys are on; Esc lets the picked rows go, and only that, as in Writing.
  const now = useRef({ chosen, order, cursor })
  now.current = { chosen, order, cursor }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || menuOpen() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape' && now.current.chosen.length) return void (event.preventDefault(), event.stopPropagation(), clear())
      const row = now.current.order[now.current.cursor]
      if (event.key === 'x' && row) (event.preventDefault(), picking.toggle(row))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const total = list.things.length
  const empty = !unloaded(list) && !total && !list.folders.some((one) => one.archived)
  // A row's right-click menu: one builder for one row and for several picked (the owner, 12 Dec: "the same job written
  // twice, and the copies disagree"). `own`: the row's own lines (Open, its "Bring back"), for it alone; among several
  // picked, one "Bring back" for all of them, then the same picking lines and the Bin, said with the count.
  const menuFor = (key: string, own: MenuItem[]): MenuItem[] => {
    const on = isChosen(key) ? chosen : [key]
    const one = on.length === 1
    return [
      ...(one ? own : [{ label: `Bring back ${num(countOf(on))}`, hint: 'Each where it came from', run: () => back(on) }]),
      'separator',
      ...pickLines(on.length, { picked: isChosen(key), all: allPicked, toggle: () => picking.toggle(key), selectAll, clear }),
      'separator',
      { label: one ? 'Move to the Bin' : `Move ${num(countOf(on))} to the Bin`, keys: '⌫', danger: true, run: () => toBin(on) }
    ]
  }
  // "Bring back", shown on the row under the pointer or the keys, left of a folder row's own "…" (FolderRow).
  const backButton = (keys: string[], right = 'right-2'): React.JSX.Element => (
    <span className={cn('absolute top-1/2 flex -translate-y-1/2 items-center opacity-0 transition-opacity duration-80 group-hover/arch:opacity-100 group-focus-within/arch:opacity-100', right)}>
      <Tip label="Back where it came from">
        <Button size="sm" variant="ghost" data-archive-back className="h-7 cursor-pointer gap-1.5 px-2.5 hover:bg-accent"
          onClick={(event) => (event.stopPropagation(), back(keys))}><ArchiveRestore className="size-3.5" /> Bring back</Button>
      </Tip>
    </span>
  )
  // Picked, or under the keys: the fills every list's rows take.
  const lit = (key: string, index: number): string => (isChosen(key) ? PICKED_ROW : index === cursor ? 'bg-accent/50' : '')
  // A thing: the very row Writing and Gems draw it with (note-list.tsx EntryRow), its sign, its words, and under them
  // when it was archived. A press opens it beside the list, as in Writing; ⌘ or ⇧ with it picks.
  const thingRow = (one: Thing): React.JSX.Element => {
    const key = thingKey(one)
    const index = order.indexOf(key)
    const { text, tags } = splitTags(one.title)
    const when = age(one.at)
    const entry: Entry = {
      id: one.id, type: OPENS[one.type], title: text || 'New note', tags, icon: ICON[one.type] ?? signOf(OPENS[one.type], one.kind),
      tint: one.type === 'gem' || one.type === 'note' ? kindOf(one.kind ?? 'note').tint : undefined,
      sub: when === 'now' ? 'Archived just now' : `Archived ${when} ago`,
      // Built as the menu opens, never as the row is drawn (note-list.tsx menuOf): ⌘A redraws every row on show.
      get menu() {
        return menuFor(key, [
          { label: 'Open', hint: 'Beside the list, still archived', keys: '↵', run: () => press(key, { metaKey: false, shiftKey: false, altKey: false }) },
          { label: 'Bring back', hint: one.folder ? 'Into the folder it came from' : 'Back where it was', run: () => back([key]) }
        ])
      }
    }
    return (
      <div key={key} data-archive-row={one.type} data-id={one.id} data-picked={isChosen(key) || undefined} data-cursor={index === cursor || undefined}
        onClickCapture={(event) => void ((event.metaKey || event.shiftKey) && !event.altKey && !(event.target as Element).closest('[data-archive-back]') && (event.preventDefault(), event.stopPropagation(), press(key, event)))}
        // Pointed at, its words end short of "Bring back", never under it (a narrow list beside the open one).
        // Beside the open one the list is narrow: its rows keep their names whole and leave "Bring back" to the open one's
        // head and the row's menu, as the Bin leaves Restore (bin-view.tsx `narrow`); there "Floren… Bring back" (R1, 13 Dec).
        className={cn('group/arch relative rounded-md', !opened && '[&:hover_button[data-row]]:pr-32 [&:focus-within_button[data-row]]:pr-32', lit(key, index))}>
        <EntryRow entry={entry} open={one.id === openId} onPick={() => press(key, { metaKey: false, shiftKey: false, altKey: false })} />
        {!opened && backButton([key])}
      </div>
    )
  }
  // A folder (or Older captures, a deck, what was in no folder): Writing's own folder row (FolderRow), its drawn tile,
  // its name, and under it the quiet line of what it holds here; its fold's chevron in the margin at the top, with its
  // "…" inside another. What it holds hangs under it on the tree's lines, a long folder drawn only near the screen.
  const groupBlock = (group: Group, depth: number): React.JSX.Element => {
    const open = !isFolded(group.key)
    const index = order.indexOf(group.key)
    const holds = group.things.length + group.subs.length > 0
    const own: MenuItem[] = [
      group.kind !== 'loose' && { label: group.kind === 'deck' ? 'Bring back the deck' : group.kind === 'rest' ? `Bring back all ${num(group.count)}` : 'Bring back the folder', hint: group.kind === 'deck' ? 'Every card in it, back in Review' : group.kind === 'rest' ? 'Each back in the Inbox' : 'With all it holds, back where it was', run: () => back([group.key]) },
      holds && { label: open ? 'Fold' : 'Unfold', run: () => toggle(group.key) }
    ]
    // An archived folder with nothing in it says so, never "0 things archived".
    const held = `${group.count ? `${plural(group.count, 'thing')} archived` : 'An empty folder'}${group.kind === 'folder' && !group.folder?.archived ? ' · the folder is still in Writing' : ''}`
    const tile = group.kind === 'folder' || group.kind === 'rest'
      ? <GroupTile group={{ icon: group.folder?.icon ?? null, color: group.folder?.color ?? null }} empty={!group.count} />
      : <span data-row-mark="" className={cn(ROW_TILE, 'bg-accent/60 text-muted-foreground')}>{group.kind === 'deck' ? <Layers className="size-[1.125rem]" /> : <FileText className="size-[1.125rem]" />}</span>
    // The cursor inside this folder's own rows, for its long list to bring into view.
    const at = cursor >= 0 && order[cursor]?.startsWith('t:') ? group.things.findIndex((one) => thingKey(one) === order[cursor]) : -1
    return (
      <section key={group.key} data-archive-section={group.key} className="flex flex-col">
        <div className={cn('group/arch relative rounded-md', index >= 0 ? lit(group.key, index) : '')} data-cursor={index >= 0 && index === cursor ? '' : undefined}>
          <FolderRow page inner={depth > 0} folder={asFolder(group)} all={[]} here={false} n={group.count || null} naming={false} open={open && holds}
            onNamed={() => undefined} onRename={() => undefined} onAdd={() => undefined}
            // The row's own press already sounds ("page"): the fold it opens or shuts says nothing more.
            onOpen={() => (setCursor(index), holds && setUnfolded(open ? unfolded.filter((one) => one !== group.key) : [...unfolded, group.key]))} onFold={holds ? (event?: { altKey?: boolean }) => (event?.altKey ? foldAll() : toggle(group.key)) : undefined}
            picked={isChosen(group.key)} onPick={group.kind === 'loose' ? undefined : (event) => (setCursor(index), picking.click(event, group.key))}
            kind={{ set: () => Promise.resolve(), menu: () => menuFor(group.key, own), held, add: null, tile,
              marks: { 'data-folder-open': group.key, 'data-archive-group': group.kind, 'data-name': group.name } }} />
          {group.kind !== 'loose' && !opened && backButton([group.key], depth > 0 ? 'right-14' : 'right-8')}
        </div>
        {open && holds && (
          <div data-no-twig="">
            <Branches rows="[data-folder-open], [data-row]" reach className="ml-[1.875rem] flex flex-col gap-px">
              {group.subs.map((sub) => groupBlock(sub, depth + 1))}
              {group.things.length > DRAWN ? (
                <VirtualList items={group.things} keyOf={thingKey} cursor={at >= 0 ? at : undefined} estimate={53} rowClass="pb-px">{thingRow}</VirtualList>
              ) : group.things.map(thingRow)}
            </Branches>
          </div>
        )}
      </section>
    )
  }
  // The open one's head, as Writing's: ↓ ↑ through what is archived, and its way back out of Archive.
  const top = opened && (
    // Neither part of it can shrink, so it keeps its whole width: let shrink, its ↓ ↑ ran over the note's size beside it.
    <div data-head-left className="flex shrink-0 items-center gap-2">
      <Stepper turns at={things.indexOf(opened.id)} total={things.length} onStep={(to) => things[to] && show(things[to])} />
      <Tip label="Back where it came from">
        <Button size="sm" variant="secondary" data-archive-open-back className="h-7 cursor-pointer gap-1.5 px-2.5" onClick={() => back([thingKey(opened)])}><ArchiveRestore className="size-3.5" /> Bring back</Button>
      </Tip>
    </div>
  )
  return (
    <>
    <Page aside={!!opened} waiting={unloaded(list)} title="Archive" lead={empty && !chosen.length ? (
      // Nothing archived yet: said once, where the line opens on the left, as the Bin's count does (the shared column).
      <span data-archive-empty className="whitespace-nowrap">Nothing archived yet</span>
    ) : undefined} count={unloaded(list) || empty ? undefined : (chosen.length && countOf(chosen)) || total} unit={chosen.length ? ['selected', 'selected'] : ['thing', 'things']}
      search={!unloaded(list) && total > 0 && !chosen.length && <ListSearch value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find in Archive" />}
      actions={chosen.length ? (
        <span className="flex items-center gap-1">
          <Tip label="Each back where it came from"><Button size="sm" variant="secondary" className="cursor-pointer" data-archive-back-picked onClick={() => back(chosen)}>{countOf(chosen) === 1 ? 'Bring back' : `Bring back ${num(countOf(chosen))}`}</Button></Tip>
          <Tip label={`Into the Bin, where ${chosen.length === 1 ? 'it' : 'they'} can come back  ⌫`}><Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => toBin(chosen)}>Move to the Bin</Button></Tip>
          {!allPicked && <Tip label="Everything on show  ⌘A"><Button size="sm" variant="ghost" className="cursor-pointer" onClick={selectAll}>Select all</Button></Tip>}
          <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" className="cursor-pointer" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
          <MenuRows>
            <FoldItem icon={ArchiveRestore} label={countOf(chosen) === 1 ? 'Bring back' : `Bring back ${num(countOf(chosen))}`} onSelect={() => back(chosen)} />
            <FoldItem icon={Trash2} label={countOf(chosen) === 1 ? 'Move to the Bin' : `Move ${num(countOf(chosen))} to the Bin`} keys="⌫" onSelect={() => toBin(chosen)} />
          </MenuRows>
          <MenuRows group="select">
            {!allPicked && <FoldItem icon={ListChecks} label="Select all" keys="⌘A" onSelect={selectAll} />}
            <FoldItem icon={X} label="Clear the selection" keys="Esc" onSelect={clear} />
          </MenuRows>
        </span>
      ) : holders.length > 0 && !words.length ? (
        <Tip label={anyOpen ? 'Fold every folder  ⌥-click a fold' : 'Open every folder  ⌥-click a fold'}>
          <Button variant="ghost" size="sm" className="cursor-pointer" data-archive-fold-all={anyOpen ? 'fold' : 'open'} onClick={foldAll}>{anyOpen ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}{anyOpen ? 'Fold all' : 'Open all'}</Button>
        </Tip>
      ) : null}>
      <div data-archive className="w-full pt-8 pb-16">
        {unloaded(list) ? null : empty ? (
          // Nothing archived yet: as the Bin does, a few made-up ones show what waits here, faded and out of reach,
          // drawn by the very row the page's own things take (EntryRow), never a bare page under a lone line.
          <Example tryIt={<>right-click any note and choose “Archive”, or press A while deciding.</>}>
            <div className="list-edge flex flex-col gap-px">{EXAMPLES().map((entry) => <EntryRow key={entry.id} entry={entry} open={false} onPick={() => undefined} />)}</div>
          </Example>
        ) : !groups.length ? (
          <p className="list-words text-body text-foreground">Nothing archived matches “{typed}”.</p>
        ) : (
          // On the box edge (list-edge), so each tile stands on the ink edge where Writing's folder tiles and its heading's words start.
          <div data-archive-list="" className="list-edge flex flex-col gap-px">{groups.map((group) => groupBlock(group, 0))}</div>
        )}
      </div>
    </Page>
    {/* Open beside the list, as Writing's pages are: its own page, still archived until "Bring back". */}
    {opened && (opened.table === 'captures'
      ? <CaptureWindow key={opened.id} id={opened.id} pane={{ top, onOpen }} />
      : <ItemWindow key={opened.id} id={opened.id} pane={{ top, onOpen }} />)}
    </>
  )
}
