import { useEffect, useMemo, useRef, useState } from 'react'
import { folders, usePassages, type Folder } from '@/lib/folders'
import { isKey } from '@/lib/keys'
import { ArchiveRestore, BookOpen, ChevronsDownUp, ChevronsUpDown, FileText, HelpCircle, Highlighter, ListChecks, Trash2, User, Users, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { splitTags, unloaded, useLive } from '@/lib/haligtree'
import { archived, bringBack, type ArchiveFolder, type ArchiveList, type ArchiveMarks, type ArchivePerson, type Item, type Thing } from '@/lib/archive'
import { useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { useHere } from '@/lib/split'
import { useOpened } from '@/lib/nav'
import { menuOpen } from '@/lib/menu-keys'
import { Button } from '@/components/ui/button'
import { Gem, Layers } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { followPdfLink } from '@/components/pdf/pdf-reader'
import { Avatar } from './avatar'
import { Branches } from './branches'
import { GroupTile } from './kept-groups'
import { type MenuItem } from './row-menu'
import { pickLines } from '@/lib/one-or-many'
import { EntryRow, ListSearch, type Entry } from './note-list'
import { Example } from './example'
import { FolderRow } from './side-folder-section'
import { CaptureWindow, ItemWindow } from './note-window'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { moveToBin } from '@/lib/to-bin'
import { ROW_TILE } from './row-shape'
import { kindOf, signOf } from '../capture-kinds/capture-kind-picker'
import { BesideContext } from '@/lib/show-in-list'
import { FoldItem, MenuRows, NoMatch, Page, Stepper, Tip, refuse, toast, typing, useListKeys, VirtualList } from './ui'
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
// A page, a gem and a question are notes (kept things, 19 Dec); a card is a card.
const OPENS: Record<string, string> = { page: 'capture', gem: 'capture', question: 'capture', card: 'card', note: 'capture' }
/** What Archive holds when nothing is archived yet, as an example: a note, a page and a gem, each put away a while ago. */
const EXAMPLES = (): Entry[] => [
  { id: 'example:arch-note', type: 'capture', title: 'Notes from last spring’s conference', tags: [], icon: signOf('capture', 'note'), tint: kindOf('note').tint, sub: 'Archived 3 months ago' },
  { id: 'example:arch-page', type: 'capture', title: 'Packing list for the walk to Santiago', tags: [], icon: signOf('capture', 'note'), tint: kindOf('note').tint, sub: 'Archived 5 weeks ago' },
  { id: 'example:arch-gem', type: 'capture', title: 'The map is not the territory', tags: [], icon: Gem, tint: kindOf('note').tint, sub: 'Archived 2 weeks ago' }
]
/** Past this many, a folder's rows are drawn only near the screen (VirtualList), as Writing's big groups are. */
const DRAWN = 40
const LOOSE = 'loose'
/** The group of people and works whose notes are all archived (main/archive.ts archivedPeople). */
const PEOPLE = 'people'
/** The group of highlights Start fresh put away, a row a book (main/fresh-marks.ts). */
const MARKS = 'marks'

const thingKey = (one: Thing): string => `t:${one.table}:${one.id}`
const personKey = (one: ArchivePerson): string => `p:${one.field}:${one.name}`
const marksKey = (one: ArchiveMarks): string => `m:${one.src}`
type Group = { key: string; kind: 'folder' | 'rest' | 'loose' | 'deck' | 'people' | 'marks'; name: string; folder?: ArchiveFolder; things: Thing[]; subs: Group[]; count: number
  /** The people group's rows: each person or work with every note archived. */
  people?: ArchivePerson[]
  /** The highlights group's rows: each book or article with highlights waiting. */
  marks?: ArchiveMarks[] }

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
    if (deck) (decks.get(deck) ?? decks.set(deck, []).get(deck)!).push(one)
    else if (!one.folder && one.rest) (rests.get(one.rest) ?? rests.set(one.rest, []).get(one.rest)!).push(one)
    else if (one.folder) (byFolder.get(one.folder) ?? byFolder.set(one.folder, []).get(one.folder)!).push(one)
    else loose.push(one)
  }
  const ids = new Set(list.folders.map((one) => one.id))
  const build = (folder: ArchiveFolder): Group => {
    const subs = list.folders.filter((one) => one.parent === folder.id).sort((a, b) => a.name.localeCompare(b.name)).map(build).filter((one) => one.count > 0 || (!words.length && one.folder?.archived))
    const things = byFolder.get(folder.id) ?? []
    return { key: `f:${folder.id}`, kind: 'folder', name: folder.name, folder, things, subs, count: things.length + subs.reduce((n, one) => n + one.count, 0) }
  }
  // A person or work with every note archived went into the Archive with them, off Sources (the owner, 6 Dec, "i want
  // to know why i see these sources?"), and is shown here, to bring back whole (13 Dec, "yes show them in the archive").
  const people = (list.people ?? []).filter((one) => words.every((word) => one.name.toLowerCase().includes(word)))
  const marks = (list.marks ?? []).filter((one) => words.every((word) => one.name.toLowerCase().includes(word)))
  const tops = list.folders.filter((one) => !one.parent || !ids.has(one.parent)).sort((a, b) => a.name.localeCompare(b.name)).map(build)
    .filter((one) => one.count > 0 || (!words.length && one.folder?.archived))
  return [
    ...tops,
    ...[...rests].sort(([a], [b]) => a.localeCompare(b)).map(([name, things]) => ({ key: `r:${name}`, kind: 'rest' as const, name, things, subs: [], count: things.length })),
    ...(loose.length ? [{ key: LOOSE, kind: 'loose' as const, name: 'Not in a folder', things: loose, subs: [], count: loose.length }] : []),
    ...(people.length ? [{ key: PEOPLE, kind: 'people' as const, name: 'People and works', things: [], people, subs: [], count: people.length }] : []),
    ...(marks.length ? [{ key: MARKS, kind: 'marks' as const, name: 'Highlights in books', things: [], marks, subs: [], count: marks.length }] : []),
    ...[...decks].sort(([a], [b]) => a.localeCompare(b)).map(([name, things]) => ({ key: `d:${name}`, kind: 'deck' as const, name, things, subs: [], count: things.length }))
  ]
}

/** What a picked key brings back. */
const itemOf = (key: string): Item | null => {
  if (key.startsWith('f:')) return { kind: 'folder', id: key.slice(2) }
  if (key.startsWith('d:')) return { kind: 'deck', name: key.slice(2) }
  if (key.startsWith('p:')) { const field = key.slice(2, key.indexOf(':', 2)); return { kind: 'person', field: field as 'attribution' | 'medium', name: key.slice(key.indexOf(':', 2) + 1) } }
  if (key.startsWith('m:')) return { kind: 'marks', src: key.slice(2) }
  const [, table, ...id] = key.split(':')
  return key.startsWith('t:') ? { kind: 'thing', table: table as 'nuggets' | 'captures', id: id.join(':') } : null
}

/** A group drawn by Writing's folder row: what FolderRow reads of a folder. */
const asFolder = (group: Group): Folder => ({
  id: group.key, name: group.kind === 'deck' ? `Deck: ${group.name}` : group.name, icon: group.folder?.icon ?? null, color: group.folder?.color ?? null, parent: null, starred: 0, archived: 1,
  notes: 0, tasks: 0, hidden: 0, used: 0, lastUsed: null, edited: null, cover: null
} as unknown as Folder)

/** Something under it to unfold. */
const holdsAny = (group: Group): boolean => group.things.length + group.subs.length + (group.people?.length ?? 0) + (group.marks?.length ?? 0) > 0

/** Every folder's key, nested ones too. */
const allKeys = (groups: Group[]): string[] => groups.flatMap((group) => [group.key, ...allKeys(group.subs)])

export function ArchiveView({ onOpen, focus }: { onOpen: (type: string, id: string) => void; /** The thing open beside the list (the step's focus, as Writing keeps it). */ focus?: string }): React.JSX.Element {
  const list = useLive(archived, { folders: [], things: [], people: [], marks: [] } as ArchiveList)
  const [typed, setTyped] = useState('')
  // The app's own Passages folder is in Writing only where its switch shows it.
  const passages = usePassages()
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
      for (const one of group.people ?? []) out.push(personKey(one))
      for (const one of group.marks ?? []) out.push(marksKey(one))
    }
    groups.forEach(walk)
    return out
  }, [groups, unfolded, typed]) // eslint-disable-line react-hooks/exhaustive-deps
  const titles = useMemo(() => {
    const out = new Map<string, string>()
    const walk = (group: Group): void => (out.set(group.key, group.name), group.subs.forEach(walk), group.things.forEach((one) => out.set(thingKey(one), one.title)), group.people?.forEach((one) => out.set(personKey(one), one.name)), group.marks?.forEach((one) => out.set(marksKey(one), one.name)))
    groups.forEach(walk)
    return out
  }, [groups])
  const byId = useMemo(() => new Map(list.things.map((one) => [one.id, one])), [list])
  const byKey = useMemo(() => new Map(list.things.map((one) => [thingKey(one), one])), [list])
  const byPerson = useMemo(() => new Map((list.people ?? []).map((one) => [personKey(one), one])), [list])
  /** A person's archived notes, as the Archive lists them, the latest archived first. */
  const theirs = (one: ArchivePerson | undefined): Thing[] => (one?.things ?? []).map((at) => byKey.get(`t:${at.table}:${at.id}`)).filter((it): it is Thing => !!it).sort((a, b) => b.at.localeCompare(a.at))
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
  // Only one this list has held: one put away a moment ago, opened from ⌘K, was taken for brought back since the list, as
  // last read, had not heard of it, and closed as it opened (24 Dec).
  const [held, setHeld] = useState<string | null>(null)
  if (openId && byId.has(openId)) held !== openId && setHeld(openId)
  else if (openId && held === openId) (hush(), setOpenId(null))

  const groupOf = (key: string, list: Group[] = groups): Group | undefined => { for (const one of list) { const hit = one.key === key ? one : groupOf(key, one.subs); if (hit) return hit } return undefined }
  const toggle = (key: string): void => {
    const open = !isFolded(key)
    chime(open ? 'fold' : 'slide')
    setUnfolded(open ? unfolded.filter((one) => one !== key) : [...unfolded, key])
  }
  // Every folder at once, shut if any is open: the button by the count, or ⌥ on any fold, as in the sidebar.
  const holders = allKeys(groups).filter((key) => { const group = groupOf(key); return !!group && holdsAny(group) })
  const anyOpen = holders.some((key) => !isFolded(key))
  const foldAll = (): void => (chime(anyOpen ? 'fold' : 'slide'), setUnfolded(anyOpen ? [] : holders))
  // ↵ or a press: a thing opens beside the list, a folder folds open or shut (it has no page of its own here).
  const openRow = (key: string): void => {
    if (key.startsWith('t:')) return show(key.slice(key.indexOf(':', 2) + 1))
    // A person: their latest archived note, beside the list, still archived.
    if (key.startsWith('p:')) { const first = theirs(byPerson.get(key))[0]; return void (first && show(first.id)) }
    // Highlights: the book they were made in, read as it is now.
    if (key.startsWith('m:')) { const src = key.slice(2); return void followPdfLink(/^https?:/i.test(src) ? `haligtree://article?href=${encodeURIComponent(src)}` : src) }
    const group = groupOf(key)
    if (group && holdsAny(group)) toggle(key)
  }
  const back = (picked: string[]): void => {
    // A folder of Archive's own (Older captures) brings back each thing in it.
    // The people group brings back each person in it, every note of theirs; the highlights group, each book's.
    const keys = picked.flatMap((key) => (key.startsWith('r:') ? (groupOf(key)?.things ?? []).map(thingKey) : key === PEOPLE ? (groupOf(key)?.people ?? []).map(personKey) : key === MARKS ? (groupOf(key)?.marks ?? []).map(marksKey) : [key]))
    const items = keys.map(itemOf).filter((one): one is Item => !!one)
    if (!items.length) return
    setPicked([])
    const person = keys.length === 1 && keys[0].startsWith('p:') ? byPerson.get(keys[0]) : undefined
    const marks = keys.length === 1 && keys[0].startsWith('m:') ? list.marks.find((one) => marksKey(one) === keys[0]) : undefined
    const said = marks ? `${plural(marks.n, 'highlight')} in ${quoted(marks.name, 48)}` : person ? `${plural(person.things.length, 'note')} from ${quoted(person.name, 48)}, on Sources again`
      : picked.length === 1 ? (byKey.get(picked[0])?.private ? 'a private note' : quoted(titles.get(picked[0]) ?? 'it', 48)) : `${num(keys.length)} things, each where it came from`
    void bringBack(items, said)
  }
  // ⌫, as on every list: to the Bin, said in the same moment the rows leave, with Undo that puts them back in
  // Archive. A folder, deck or Older captures picked sends the archived things in it, and the folder itself goes
  // (folders.remove), an empty one too.
  const under = (group: Group): Thing[] => [...group.things, ...(group.people ?? []).flatMap(theirs), ...group.subs.flatMap(under)]
  // The things the picked rows are: a row's own, and every one in a picked folder, each once.
  // Each row found by its key, never by walking every archived thing per picked row: with 846 picked, that walk ran once
  // per row drawn for its menu's count, and "846 selected" came up seconds after ⌘A (13 Dec, the owner's book).
  const thingsOf = (picked: string[]): Thing[] => [...new Map(picked.flatMap((key) => (key.startsWith('t:') ? [byKey.get(key)].filter((one): one is Thing => !!one) : key.startsWith('p:') ? theirs(byPerson.get(key)) : under(groupOf(key) ?? { things: [], subs: [] } as unknown as Group))).map((one) => [thingKey(one), one])).values()]
  /** The books whose highlights are picked, on their own row or by the group's. */
  const marksOf = (picked: string[]): string[] => [...new Set(picked.flatMap((key) => (key === MARKS ? (groupOf(key)?.marks ?? []).map(marksKey) : key.startsWith('m:') ? [key] : [])))]
  // Said as the things they are, as the page's count and the Bin's notice say them: ⌘A with two folders shut read
  // "850 selected" over "846 things", and ⌫ said "Moved 846 to the Bin" (13 Dec). Only empty folders: the folders.
  const countOf = (picked: string[]): number => thingsOf(picked).length + marksOf(picked).length || picked.length
  const toBin = (picked: string[]): void => {
    const things = thingsOf(picked)
    // Only a folder that is itself archived goes: one still in Writing (it holds some archived things) stays there.
    const folderIds = picked.filter((key) => key.startsWith('f:') && groupOf(key)?.folder?.archived).map((key) => key.slice(2))
    // A highlight has no place in the Bin: it is taken off in its book.
    if (!things.length && !folderIds.length) return void (marksOf(picked).length && refuse('Highlights stay in Archive. Bring them back to take one off in its book'))
    setPicked([])
    const removeFolders = (): Promise<Awaited<ReturnType<typeof folders.remove>>[]> => Promise.all(folderIds.map((id) => folders.remove(id)))
    // Put back as they were: a folder comes back whole, archived as it was, in Archive (main/folder-gone.ts).
    const putBack = (was: Awaited<ReturnType<typeof folders.remove>>[]): Promise<unknown> =>
      Promise.all(was.filter((one): one is NonNullable<typeof one> => !!one).map((one) => folders.restore(one)))
    if (!things.length) {
      chime('away')
      void removeFolders().then((was) => toast(folderIds.length === 1 ? 'Folder moved to the Bin' : `${num(folderIds.length)} folders moved to the Bin`, () => void putBack(was).then(() => chime('undo'))))
      return
    }
    // The one way to the Bin (lib/to-bin.ts), as from every other list: it says so if some could not go, and an Archive
    // emptied by it says where the last ones went, not the first-timer's example. A folder goes once all it held is in.
    const gone: Promise<Awaited<ReturnType<typeof folders.remove>>[]> = moveToBin(things.map((one) => ({ type: one.table === 'captures' ? 'capture' : OPENS[one.type], id: one.id })), () => void gone.then(putBack))
      .then((n) => (n === things.length ? removeFolders() : []))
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
      if (isKey(event, 'X') && row) (event.preventDefault(), picking.toggle(row))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const total = list.things.length + (list.marks?.length ?? 0)
  // Searched, it counts what is found, as every list's count does: “3 things” stood over the one it had found.
  const counted = words.length ? groups.reduce((sum, one) => sum + (one.kind === 'people' ? 0 : one.count), 0) : total
  const empty = !unloaded(list) && !total && !list.folders.some((one) => one.archived)
  /** Anything but highlights picked: they are the one thing here the Bin does not take. */
  const binnable = (keys: string[]): boolean => keys.some((key) => key !== MARKS && !key.startsWith('m:'))
  // A row's right-click menu: one builder for one row and for several picked (the owner, 12 Dec: "the same job written
  // twice, and the copies disagree"). `own`: the row's own lines (its "Bring back"; a press or ↵ opens it, so no "Open"), for it alone; among several
  // picked, one "Bring back" for all of them, then the same picking lines and the Bin, said with the count.
  const menuFor = (key: string, own: MenuItem[]): MenuItem[] => {
    const on = isChosen(key) ? chosen : [key]
    const one = on.length === 1
    return [
      ...(one ? own : [{ label: `Bring back ${num(countOf(on))}`, hint: 'Each where it came from', run: () => back(on) }]),
      'separator',
      ...pickLines(on.length, { picked: isChosen(key), all: allPicked, toggle: () => picking.toggle(key), selectAll, clear }),
      ...(binnable(on) ? ['separator' as const, { label: one ? 'Move to the Bin' : `Move ${num(thingsOf(on).length || on.length)} to the Bin`, keys: '⌫', danger: true, run: () => toBin(on) }] : [])
    ]
  }
  // "Bring back", shown on the row under the pointer or the keys, left of a folder row's own "…" (FolderRow). One column
  // for the whole list, whatever a row's depth: every row's ends where the folder rows' does, never further right on the
  // rows the tree indents (the owner, 19 Dec: "align the 'bring backs'"). The tree indents on the left only, so one right
  // edge lines them all up.
  const backButton = (keys: string[]): React.JSX.Element => (
    <span className="absolute top-1/2 right-8 flex -translate-y-1/2 items-center opacity-0 transition-opacity duration-80 group-hover/arch:opacity-100 group-focus-within/arch:opacity-100">
      <Tip label="Back where it came from">
        <Button size="sm" variant="ghost" data-archive-back className="h-7 cursor-pointer gap-1.5 px-2.5 hover:bg-accent"
          onClick={(event) => (event.stopPropagation(), back(keys))}><ArchiveRestore className="size-3.5" /> Bring back</Button>
      </Tip>
    </span>
  )
  // Picked, or under the keys: the fills every list's rows take.
  const lit = (key: string, index: number): string => (isChosen(key) ? PICKED : index === cursor ? 'bg-accent/50' : '')
  // Where a picked row stands among the picked ones next to it (lib/picked-run.ts).
  const runOfKey = (index: number): ReturnType<typeof runAt> => runAt(order, index, isChosen)
  // A thing: the very row Writing and Gems draw it with (note-list.tsx EntryRow), its sign, its words, and under them
  // when it was archived. A press opens it beside the list, as in Writing; ⌘ or ⇧ with it picks.
  const thingRow = (one: Thing): React.JSX.Element => {
    const key = thingKey(one)
    const index = order.indexOf(key)
    const { text, tags } = splitTags(one.title)
    const when = age(one.at)
    const entry: Entry = {
      id: one.id, type: OPENS[one.type], title: text || 'New note', tags, private: !!one.private, icon: ICON[one.type] ?? signOf(OPENS[one.type], one.kind, one.id),
      tint: one.type === 'gem' || one.type === 'note' ? kindOf(one.kind ?? 'note').tint : undefined,
      sub: when === 'now' ? 'Archived just now' : `Archived ${when} ago`,
      menu: () => menuFor(key, [
        { label: 'Bring back', hint: one.folder ? 'Into the folder it came from' : 'Back where it was', run: () => back([key]) }
      ])
    }
    return (
      <div key={key} data-archive-row={one.type} data-id={one.id} data-picked={isChosen(key) || undefined} data-run={runOfKey(index)} data-cursor={index === cursor || undefined}
        onClickCapture={(event) => void ((event.metaKey || event.shiftKey) && !event.altKey && !(event.target as Element).closest('[data-archive-back]') && (event.preventDefault(), event.stopPropagation(), press(key, event)))}
        // Pointed at, its words end short of "Bring back", never under it (a narrow list beside the open one).
        // Beside the open one the list is narrow: its rows keep their names whole and leave "Bring back" to the open one's
        // head and the row's menu, as the Bin leaves Restore (bin-view.tsx `narrow`); there "Floren… Bring back" (R1, 13 Dec).
        className={cn('group/arch relative rounded-md', !opened && '[&:hover_button[data-row]]:pr-40 [&:focus-within_button[data-row]]:pr-40', lit(key, index))}>
        <EntryRow entry={entry} open={one.id === openId} onPick={() => press(key, { metaKey: false, shiftKey: false, altKey: false })} />
        {!opened && backButton([key])}
      </div>
    )
  }
  // A row that is no note of its own (a person, a book's highlights): never the one open beside the list.
  const besideRow = (key: string, marks: Record<string, string>, entry: Entry): React.JSX.Element => {
    const index = order.indexOf(key)
    return (
      <div key={key} {...marks} data-picked={isChosen(key) || undefined} data-run={runOfKey(index)} data-cursor={index === cursor || undefined}
        onClickCapture={(event) => void ((event.metaKey || event.shiftKey) && !event.altKey && !(event.target as Element).closest('[data-archive-back]') && (event.preventDefault(), event.stopPropagation(), press(key, event)))}
        className={cn('group/arch relative rounded-md', !opened && '[&:hover_button[data-row]]:pr-40 [&:focus-within_button[data-row]]:pr-40', lit(key, index))}>
        <EntryRow entry={entry} open={false} onPick={() => press(key, { metaKey: false, shiftKey: false, altKey: false })} />
        {!opened && backButton([key])}
      </div>
    )
  }
  // A person or work with every note archived: the row Sources lists them with (their face, their name), and under it
  // how many notes of theirs are here. A press opens their latest archived note beside the list; "Bring back" brings every one
  // back at once, and them onto Sources with it.
  const personRow = (one: ArchivePerson): React.JSX.Element => {
    const key = personKey(one)
    const n = one.things.length
    return besideRow(key, { 'data-archive-person': one.name, 'data-field': one.field }, {
      id: key, type: 'source', title: one.name, tags: [], icon: one.field === 'attribution' ? User : BookOpen,
      face: one.field === 'attribution' ? <Avatar name={one.name} size={36} /> : undefined,
      sub: `${plural(n, 'note')} archived`,
      menu: () => menuFor(key, [
        { label: 'Bring back', hint: n === 1 ? 'Their note, and them on Sources again' : `All ${num(n)} notes, and them on Sources again`, run: () => back([key]) }
      ])
    })
  }
  // A book whose highlights Start fresh put away: its name, and how many wait. A press opens the book as it is now;
  // "Bring back" puts each where it stood in it, and the passages kept from them back in Writing.
  const marksRow = (one: ArchiveMarks): React.JSX.Element => {
    const key = marksKey(one)
    return besideRow(key, { 'data-archive-marks': one.src }, {
      // Opened apart with ⌥⌘, it is the book, by the book's own id.
      ...(/^https?:/i.test(one.src) ? { type: 'web', id: one.src } : { type: 'pdf', id: `${one.src}|${one.name}` }), title: one.name, tags: [], icon: Highlighter, tint: 'var(--tt-color-text-yellow)',
      sub: `${plural(one.n, 'highlight')}${one.kept ? `, ${num(one.kept)} kept as ${one.kept === 1 ? 'a passage' : 'passages'}` : ''}`,
      menu: () => menuFor(key, [
        { label: 'Bring back', hint: one.kept ? 'Where they stood in it, and their passages' : 'Where they stood in it', run: () => back([key]) }
      ])
    })
  }
  // A folder (or Older captures, a deck, what was in no folder): Writing's own folder row (FolderRow), its drawn tile,
  // its name, and under it the quiet line of what it holds here; its fold's chevron in the margin at the top, with its
  // "…" inside another. What it holds hangs under it on the tree's lines, a long folder drawn only near the screen.
  const groupBlock = (group: Group, depth: number): React.JSX.Element => {
    const open = !isFolded(group.key)
    const index = order.indexOf(group.key)
    const people = group.people ?? []
    const holds = holdsAny(group)
    const own: MenuItem[] = [
      group.kind !== 'loose' && { label: group.kind === 'deck' ? 'Bring back the deck' : group.kind === 'rest' || group.kind === 'people' || group.kind === 'marks' ? `Bring back all ${num(group.count)}` : 'Bring back the folder',
        hint: group.kind === 'deck' ? 'Every card in it, back in Review' : group.kind === 'rest' ? 'Each back in the Inbox' : group.kind === 'people' ? 'Every note of theirs, and them on Sources again' : group.kind === 'marks' ? 'Each where it stood in its book, and the passages kept from them' : 'With all it holds, back where it was', run: () => back([group.key]) },
      holds && { label: open ? 'Fold' : 'Unfold', run: () => toggle(group.key) }
    ]
    // An archived folder with nothing in it says so, never "0 things archived".
    const held = group.kind === 'people' ? `${group.count === 1 ? '1 person or work' : `${num(group.count)} people and works`}, every note of theirs archived`
      : group.kind === 'marks' ? `${plural((group.marks ?? []).reduce((n, one) => n + one.n, 0), 'highlight')} in ${plural(group.count, 'book or article', 'books and articles')}`
      : `${group.count ? `${plural(group.count, 'thing')} archived` : 'An empty folder'}${group.kind === 'folder' && !group.folder?.archived && (group.folder?.id !== passages.id || passages.shown) ? ' · the folder is still in Writing' : ''}`
    const tile = group.kind === 'folder' || group.kind === 'rest'
      ? <GroupTile group={{ icon: group.folder?.icon ?? null, color: group.folder?.color ?? null }} empty={!group.count} />
      : <span data-row-mark="" className={cn(ROW_TILE, 'bg-accent/60 text-muted-foreground')}>{group.kind === 'deck' ? <Layers className="size-[1.125rem]" /> : group.kind === 'people' ? <Users className="size-[1.125rem]" /> : group.kind === 'marks' ? <Highlighter className="size-[1.125rem]" /> : <FileText className="size-[1.125rem]" />}</span>
    // The cursor inside this folder's own rows, for its long list to bring into view.
    const at = cursor >= 0 && order[cursor]?.startsWith('t:') ? group.things.findIndex((one) => thingKey(one) === order[cursor]) : -1
    return (
      <section key={group.key} data-archive-section={group.key} className="flex flex-col">
        <div className={cn('group/arch relative rounded-md', index >= 0 && index === cursor && !isChosen(group.key) ? 'bg-accent/50' : '')} data-cursor={index >= 0 && index === cursor ? '' : undefined}>
          <FolderRow page folder={asFolder(group)} all={[]} here={false} n={group.count || null} naming={false} open={open && holds}
            onNamed={() => undefined} onRename={() => undefined} onAdd={() => undefined}
            // The row's own press already sounds ("page"): the fold it opens or shuts says nothing more.
            onOpen={() => (setCursor(index), holds && setUnfolded(open ? unfolded.filter((one) => one !== group.key) : [...unfolded, group.key]))} onFold={holds ? (event?: { altKey?: boolean }) => (event?.altKey ? foldAll() : toggle(group.key)) : undefined}
            picked={isChosen(group.key)} run={runOfKey(index)} onPick={group.kind === 'loose' ? undefined : (event) => (setCursor(index), picking.click(event, group.key))}
            kind={{ set: () => Promise.resolve(), menu: () => menuFor(group.key, own), held, add: null, tile,
              marks: { 'data-folder-open': group.key, 'data-archive-group': group.kind, 'data-name': group.name } }} />
          {group.kind !== 'loose' && !opened && backButton([group.key])}
        </div>
        {open && holds && (
          <div data-no-twig="" data-folder-step="">
            <Branches rows="[data-folder-open], [data-row]" reach className="ml-[calc(1.875rem+var(--list-step,0px))] flex flex-col gap-px [--pick-join:1px]">
              {group.subs.map((sub) => groupBlock(sub, depth + 1))}
              {group.things.length > DRAWN ? (
                <VirtualList items={group.things} keyOf={thingKey} cursor={at >= 0 ? at : undefined} estimate={53} rowClass="pb-px">{thingRow}</VirtualList>
              ) : group.things.map(thingRow)}
              {people.length > DRAWN ? (
                <VirtualList items={people} keyOf={personKey} cursor={(() => { const i = people.findIndex((one) => personKey(one) === order[cursor]); return i >= 0 ? i : undefined })()} estimate={53} rowClass="pb-px">{personRow}</VirtualList>
              ) : people.map(personRow)}
              {(group.marks ?? []).map(marksRow)}
            </Branches>
          </div>
        )}
      </section>
    )
  }
  // The open one's head, as Writing's: ↓ ↑ through what is archived, and its way back out of Archive.
  const top = opened && (
    // Neither part of it can shrink, so it keeps its whole width: let shrink, its ↓ ↑ ran over the note's size beside it.
    <div className="flex shrink-0 items-center gap-2">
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
    ) : undefined} count={unloaded(list) || empty ? undefined : (chosen.length && countOf(chosen)) || counted || undefined} unit={chosen.length ? ['selected', 'selected'] : ['thing', 'things']}
      search={!unloaded(list) && total > 0 && !chosen.length && <ListSearch fold value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find in Archive" />}
      actions={chosen.length ? (
        <span className="flex items-center gap-1">
          <Tip label="Each back where it came from"><Button size="sm" variant="secondary" className="cursor-pointer" data-archive-back-picked onClick={() => back(chosen)}>{countOf(chosen) === 1 ? 'Bring back' : `Bring back ${num(countOf(chosen))}`}</Button></Tip>
          {binnable(chosen) && <Tip label={`Into the Bin, where ${chosen.length === 1 ? 'it' : 'they'} can come back  ⌫`}><Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => toBin(chosen)}>Move to the Bin</Button></Tip>}
          {!allPicked && <Tip label="Everything on show  ⌘A"><Button size="sm" variant="ghost" className="cursor-pointer" onClick={selectAll}>Select all</Button></Tip>}
          <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" className="cursor-pointer" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
          <MenuRows>
            <FoldItem icon={ArchiveRestore} label={countOf(chosen) === 1 ? 'Bring back' : `Bring back ${num(countOf(chosen))}`} onSelect={() => back(chosen)} />
            {binnable(chosen) && <FoldItem icon={Trash2} label={countOf(chosen) === 1 ? 'Move to the Bin' : `Move ${num(countOf(chosen))} to the Bin`} keys="⌫" onSelect={() => toBin(chosen)} />}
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
      <div data-archive className="w-full pb-16">
        {unloaded(list) ? null : empty ? (
          // Nothing archived yet: as the Bin does, a few made-up ones show what waits here, faded and out of reach,
          // drawn by the very row the page's own things take (EntryRow), never a bare page under a lone line.
          <Example tryIt={<>right-click any note and choose “Archive”. It is kept here, out of sight, never in the Bin.</>}>
            <div className="list-edge flex flex-col gap-px">{EXAMPLES().map((entry) => <EntryRow key={entry.id} entry={entry} open={false} onPick={() => undefined} />)}</div>
          </Example>
        ) : !groups.length ? (
          <NoMatch typed={typed} what="Nothing archived" />
        ) : (
          // On the box edge (list-edge), so each tile stands on the ink edge where Writing's folder tiles and its heading's words start.
          <div data-archive-list="" className="list-edge flex flex-col gap-px [--pick-join:1px]">{groups.map((group) => groupBlock(group, 0))}</div>
        )}
      </div>
    </Page>
    {/* Open beside the list, as Writing's pages are: its own page, still archived until "Bring back". */}
    {opened && <BesideContext.Provider value={{ close: () => setOpenId(null) }}>{opened.table === 'captures'
      ? <CaptureWindow key={opened.id} id={opened.id} pane={{ top, onOpen }} />
      : <ItemWindow key={opened.id} id={opened.id} pane={{ top, onOpen }} />}</BesideContext.Provider>}
    </>
  )
}
