import { useEffect, useMemo, useRef, useState } from 'react'
import { folders } from '@/lib/folders'
import { openApart } from '@/lib/apart'
import { hoverNote } from './note-preview'
import { ArchiveRestore, ListChecks, Trash2, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree, unloaded, useLive } from '@/lib/haligtree'
import { archived, bringBack, type ArchiveFolder, type ArchiveList, type Item, type Thing } from '@/lib/archive'
import { useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { Button } from '@/components/ui/button'
import { FileText, HelpCircle, StickyNote } from 'lucide-react'
import { ChevronRight, Gem, Layers } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { splitTags } from '@/lib/haligtree'
import { Branches } from './branches'
import { GroupTile } from './kept-groups'
import { RowMenu, type MenuItem } from './row-menu'
import { EntryRow, ListSearch, type Entry } from './note-list'
import { PICKED_ROW } from './task-pick'
import { ROW_PAD, ROW_SHAPE, ROW_TILE } from './row-shape'
import { kindOf } from '../capture-kinds/capture-kind-picker'
import { FoldItem, MenuRows, Page, Tip, toast, typing, useListKeys } from './ui'
import { age, num, plural } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

/**
 * The one Archive (24 Nov 2026): everything archived, out of sight everywhere else, grouped by the folder it came
 * from (a tree, as the sidebar's folders), then what was in no folder, then each deck with its cards. "Bring back" on
 * a row, a folder's heading (the folder and all it holds) or a deck's returns it where it came from, with Undo and ⌘Z.
 * Rows pick as every list's do: click, ⇧-click, ⌘-click, X, ⌘A; ↵ brings back what is picked, ⌫ moves it to the Bin.
 */

/** Each kind's own sign, as its rows show it in Writing, Gems and the folders' trees (side-folder-section.tsx). */
const ICON: Record<Thing['type'], Entry['icon']> = { page: FileText, gem: Gem, question: HelpCircle, card: Layers, note: StickyNote }
const OPENS: Record<Thing['type'], string> = { page: 'article', gem: 'nugget', question: 'question', card: 'card', note: 'capture' }
/** Rows a group draws before the rest wait for a search: 5,000 gems never draw at once. */
const SHOWN = 100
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

export function ArchiveView(_: { onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const list = useLive(archived, { folders: [], things: [] } as ArchiveList)
  const [typed, setTyped] = useState('')
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const groups = useMemo(() => groupsOf(list, words), [list, typed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [folded, setFolded] = useState<string[]>([])
  // Every row on show in the order drawn, headings too: what the keys step through and a ⇧-click runs over.
  const order = useMemo(() => {
    const out: string[] = []
    const walk = (group: Group): void => {
      if (group.kind !== 'loose') out.push(group.key)
      if (folded.includes(group.key)) return
      group.subs.forEach(walk)
      for (const one of group.things.slice(0, SHOWN)) out.push(thingKey(one))
    }
    groups.forEach(walk)
    return out
  }, [groups, folded])
  const titles = useMemo(() => {
    const out = new Map<string, string>()
    const walk = (group: Group): void => (out.set(group.key, group.name), group.subs.forEach(walk), group.things.forEach((one) => out.set(thingKey(one), one.title)))
    groups.forEach(walk)
    return out
  }, [groups])
  const [picked, setPicked] = useState<string[]>([])
  const chosen = picked.filter((key) => order.includes(key))
  const here = useHere()
  const back = (picked: string[]): void => {
    // A folder of Archive's own (Older captures) brings back each thing in it.
    const keys = picked.flatMap((key) => (key.startsWith('r:') ? (groups.find((one) => one.key === key)?.things ?? []).map(thingKey) : [key]))
    const items = keys.map(itemOf).filter((one): one is Item => !!one)
    if (!items.length) return
    setPicked([])
    const said = picked.length === 1 ? quoted(titles.get(picked[0]) ?? 'it', 48) : `${num(keys.length)} things, each where it came from`
    void bringBack(items, said)
  }
  // ⌫, as on every list (26 Nov): to the Bin, said in the same moment the rows leave, with Undo that puts them back in
  // Archive. A folder, deck or Older captures picked sends the archived things in it.
  const toBin = (picked: string[]): void => {
    const under = (group: Group): Thing[] => [...group.things, ...group.subs.flatMap(under)]
    const find = (key: string, list: Group[]): Group | undefined => { for (const one of list) { const hit = one.key === key ? one : find(key, one.subs); if (hit) return hit } return undefined }
    const things = [...new Map(picked.flatMap((key) => (key.startsWith('t:') ? list.things.filter((one) => thingKey(one) === key) : under(find(key, groups) ?? { things: [], subs: [] } as unknown as Group))).map((one) => [thingKey(one), one])).values()]
    // The folders picked go too, after what they held (the owner, 27 Nov: "delete folder" did nothing: an empty folder
    // had no things, so the line returned, and a full one left its folder behind, empty).
    const folderIds = picked.filter((key) => key.startsWith('f:')).map((key) => key.slice(2))
    if (!things.length && !folderIds.length) return
    setPicked([])
    if (!things.length) {
      chime('away')
      void Promise.all(folderIds.map((id) => folders.remove(id))).then((was) => {
        const kept = was.filter((one): one is NonNullable<typeof one> => !!one)
        toast(folderIds.length === 1 ? 'Folder moved to the Bin' : `${num(folderIds.length)} folders moved to the Bin`, () => void Promise.all(kept.map((one) => folders.restore(one))).then(() => chime('undo')))
      })
      return
    }
    const gems = things.filter((one) => one.table === 'nuggets').map((one) => one.id)
    const notes = things.filter((one) => one.table === 'captures').map((one) => one.id)
    chime('away')
    toast(things.length === 1 ? `Moved ${quoted(things[0].title, 41)} to the Bin` : `Moved ${num(things.length)} to the Bin`,
      () => void haligtree.restoreMany(things.map((one) => ({ type: one.table === 'captures' ? 'capture' : OPENS[one.type], id: one.id }))).then(() => chime('undo')))
    void Promise.all([gems.length ? haligtree.toBinMany(gems) : null, notes.length ? window.api.captures.saveMany(notes.map((id) => ({ id, patch: { status: 'discarded', bin: true } }))) : null])
      .then(() => Promise.all(folderIds.map((id) => folders.remove(id))))
  }
  const [cursor, setCursor] = useListKeys(order.length, { onOpen: (index) => back(chosen.length ? chosen : [order[index]]), onExtend: (from, to) => picking.extend(order[from], order[to]) })
  const picking = usePicking(order, chosen, setPicked)
  const clear = (): void => (chime('off'), setPicked([]))
  const selectAll = useSelectAll(() => order, chosen, setPicked, { here, onDelete: toBin, current: () => order[cursor] ?? null, titleOf: (key) => titles.get(key) })
  const allPicked = order.length > 0 && order.every((key) => chosen.includes(key))
  const click = (key: string, event: React.MouseEvent): void => {
    setCursor(order.indexOf(key))
    if (picking.click(event, key)) return
    chime('tap')
    setPicked(chosen.length === 1 && chosen[0] === key ? [] : [key])
  }
  // X picks the row the keys are on; Esc lets the picked rows go.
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
  // Right-clicked among several picked, the menu speaks for all of them.
  const menuFor = (key: string, own: MenuItem[]): MenuItem[] => chosen.includes(key) && chosen.length > 1 ? [
    { label: `Bring back ${num(chosen.length)}`, keys: '↵', run: () => back(chosen) },
    'separator',
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll },
    { label: 'Clear the selection', keys: 'esc', run: clear },
    'separator',
    { label: `Move ${num(chosen.length)} to the Bin`, keys: '⌫', danger: true, run: () => toBin(chosen) }
  ] : [
    ...own,
    'separator',
    { label: chosen.includes(key) ? 'Unselect' : 'Select', about: 'list', keys: 'X', run: () => picking.toggle(key) },
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll },
    'separator',
    { label: 'Move to the Bin', keys: '⌫', danger: true, run: () => toBin([key]) }
  ]
  // "Bring back", shown on the row under the pointer or the keys, where a folder row's "…" and "+" sit (FolderRow).
  const backButton = (keys: string[], right = 'right-2'): React.JSX.Element => (
    <span className={cn('absolute top-1/2 flex -translate-y-1/2 items-center opacity-0 transition-opacity duration-80 group-hover/arch:opacity-100 group-focus-within/arch:opacity-100 group-data-[cursor]/arch:opacity-100', right)}>
      <Tip label="Back where it came from  ↵">
        <Button size="sm" variant="ghost" data-archive-back className="h-7 cursor-pointer gap-1.5 px-2.5 hover:bg-accent"
          onClick={(event) => (event.stopPropagation(), back(keys))}><ArchiveRestore className="size-3.5" /> Bring back</Button>
      </Tip>
    </span>
  )
  // Picked, or under the keys: the fills every list's rows take.
  const lit = (key: string, index: number): string => (chosen.includes(key) ? PICKED_ROW : index === cursor ? 'bg-accent/50' : '')
  // A thing: the very row Writing and Gems draw it with (note-list.tsx EntryRow), its sign, its words, and under them
  // when it was archived. A press picks it, as the Bin's rows do; ⌘ or ⇧ with it picks several; a double press opens it.
  const thingRow = (one: Thing): React.JSX.Element => {
    const key = thingKey(one)
    const index = order.indexOf(key)
    const { text, tags } = splitTags(one.title)
    const when = age(one.at)
    const entry: Entry = {
      id: one.id, type: OPENS[one.type], title: text || 'Untitled', tags, icon: ICON[one.type],
      tint: one.type === 'gem' || one.type === 'note' ? kindOf(one.kind ?? 'note').tint : undefined,
      sub: when === 'now' ? 'Archived just now' : `Archived ${when} ago`,
      menu: menuFor(key, [
        { label: 'Bring back', hint: one.folder ? 'Into the folder it came from' : 'Back where it was', keys: '↵', run: () => back([key]) },
        // In a window of its own, which reads it by itself: opened in the page, an archived note is in no list, and the
        // window fell through to another page (the owner, 27 Nov: "open somehow lands me in settings").
        { label: 'Open', hint: 'In a window of its own, still archived', run: () => openApart(OPENS[one.type], one.id) }
      ])
    }
    return (
      <div key={key} data-archive-row={one.type} data-id={one.id} data-picked={chosen.includes(key) || undefined} data-cursor={index === cursor || undefined}
        onClickCapture={(event) => void ((event.metaKey || event.shiftKey) && !(event.target as Element).closest('[data-archive-back]') && (event.preventDefault(), event.stopPropagation(), click(key, event)))}
        onDoubleClick={() => openApart(OPENS[one.type], one.id)}
        className={cn('group/arch relative rounded-md', lit(key, index))}>
        {/* Seen before acting on it: the card an @ link shows, tied to the row (a box of its own, so the card is placed by it), as the Bin has it. */}
        <div {...hoverNote(OPENS[one.type], one.id, { kind: one.kind })}><EntryRow entry={entry} onPick={() => click(key, { metaKey: false, shiftKey: false, altKey: false, ctrlKey: false } as React.MouseEvent)} /></div>
        {backButton([key])}
      </div>
    )
  }
  // A folder (or Older captures, a deck, what was in no folder): the folder row a folder's page draws (FolderRow, page):
  // its drawn tile, its name, and under it the quiet line of what it holds here; the fold's chevron in the margin left of
  // the tile at the top, at the right beside "Bring back" inside another. What it holds hangs under it on the tree's lines.
  const groupBlock = (group: Group, depth: number): React.JSX.Element => {
    const open = !folded.includes(group.key)
    const index = order.indexOf(group.key)
    const toggle = (): void => (chime(open ? 'fold' : 'slide'), setFolded(open ? [...folded, group.key] : folded.filter((key) => key !== group.key)))
    const more = group.things.length - SHOWN
    const own: MenuItem[] = group.kind === 'loose' ? [] : [
      { label: group.kind === 'deck' ? 'Bring back the deck' : group.kind === 'rest' ? `Bring back all ${num(group.count)}` : 'Bring back the folder', hint: group.kind === 'deck' ? 'Every card in it, back in Review' : group.kind === 'rest' ? 'Each back in the Inbox' : 'With all it holds, back where it was', keys: '↵', run: () => back([group.key]) }
    ]
    const held = `${plural(group.count, 'thing')} archived${group.kind === 'folder' && !group.folder?.archived ? ' · the folder is still in Writing' : ''}`
    const tile = group.kind === 'folder' || group.kind === 'rest'
      ? <GroupTile group={{ icon: group.folder?.icon ?? null, color: group.folder?.color ?? null }} />
      : <span data-row-mark="" className={cn(ROW_TILE, 'bg-accent/60 text-muted-foreground')}>{group.kind === 'deck' ? <Layers className="size-[1.125rem]" /> : <FileText className="size-[1.125rem]" />}</span>
    const chevron = (
      <button type="button" data-archive-fold={group.key} aria-label={open ? `Fold ${group.name} away` : `Show what ${group.name} holds`} aria-expanded={open} onClick={(event) => (event.stopPropagation(), toggle())}
        className={cn('flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors duration-80 hover:bg-accent hover:text-foreground focus-visible:!outline-none focus-visible:bg-accent',
          depth === 0 ? 'absolute top-1/2 -left-3 -translate-y-1/2' : 'absolute top-1/2 right-2 -translate-y-1/2 opacity-0 group-hover/arch:opacity-100')}>
        <ChevronRight className={cn('size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none', open && 'rotate-90')} />
      </button>
    )
    const heading = (
      <div className="group/arch relative flex flex-col">
        <div role="button" tabIndex={0} data-folder-open={group.key} data-archive-group={group.kind} data-name={group.name} data-picked={chosen.includes(group.key) || undefined} data-cursor={index >= 0 && index === cursor ? '' : undefined}
          onClick={(event) => (group.kind === 'loose' ? toggle() : click(group.key, event))}
          className={cn(ROW_SHAPE, ROW_PAD, 'cursor-pointer pr-2 hover:bg-accent/60', index >= 0 ? lit(group.key, index) : '')}>
          {tile}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span data-title="" className="min-w-0 truncate text-foreground">{group.kind === 'deck' ? `Deck: ${group.name}` : group.name}</span>
            <span data-archive-count="" className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">{held}</span>
          </span>
        </div>
        {chevron}
        {group.kind !== 'loose' && backButton([group.key], depth === 0 ? 'right-2' : 'right-8')}
      </div>
    )
    return (
      <section key={group.key} data-archive-section={group.key} className="flex flex-col">
        {group.kind === 'loose' ? heading : <RowMenu items={menuFor(group.key, [...own, { label: open ? 'Fold' : 'Unfold', run: toggle }])}>{heading}</RowMenu>}
        {open && (group.subs.length > 0 || group.things.length > 0) && (
          <div data-no-twig="">
            <Branches rows="[data-folder-open], [data-row]" reach className="ml-[1.875rem] flex flex-col gap-px">
              {group.subs.map((sub) => groupBlock(sub, depth + 1))}
              {group.things.slice(0, SHOWN).map(thingRow)}
              {more > 0 && <p data-no-twig className="px-2 py-1 text-body text-muted-foreground">{num(more)} more: search to find one.</p>}
            </Branches>
          </div>
        )}
      </section>
    )
  }
  return (
    <Page waiting={unloaded(list)} title="Archive" lead={empty && !chosen.length ? (
      // Nothing archived yet: said once, where the line opens on the left, as the Bin's count does (the shared column).
      <span data-archive-empty className="whitespace-nowrap">Nothing archived yet</span>
    ) : undefined} count={unloaded(list) || empty ? undefined : chosen.length || total} unit={chosen.length ? ['selected', 'selected'] : ['thing', 'things']}
      search={!unloaded(list) && total > 0 && <ListSearch value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find in Archive" />}
      actions={chosen.length ? (
        <span className="flex items-center gap-1">
          <Tip label="Each back where it came from  ↵"><Button size="sm" variant="secondary" className="cursor-pointer" data-archive-back-picked onClick={() => back(chosen)}>{chosen.length === 1 ? 'Bring back' : `Bring back ${num(chosen.length)}`}</Button></Tip>
          {!allPicked && <Tip label="Everything on show  ⌘A"><Button size="sm" variant="ghost" className="cursor-pointer" onClick={selectAll}>Select all</Button></Tip>}
          <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" className="cursor-pointer" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
          <MenuRows>
            <FoldItem icon={ArchiveRestore} label={chosen.length === 1 ? 'Bring back' : `Bring back ${num(chosen.length)}`} keys="↵" onSelect={() => back(chosen)} />
            <FoldItem icon={Trash2} label={chosen.length === 1 ? 'Move to the Bin' : `Move ${num(chosen.length)} to the Bin`} keys="⌫" onSelect={() => toBin(chosen)} />
          </MenuRows>
          <MenuRows group="select">
            {!allPicked && <FoldItem icon={ListChecks} label="Select all" keys="⌘A" onSelect={selectAll} />}
            <FoldItem icon={X} label="Clear the selection" keys="Esc" onSelect={clear} />
          </MenuRows>
        </span>
      ) : null}>
      <div data-archive className="w-full pt-8 pb-16">
        {unloaded(list) || empty ? null : !groups.length ? (
          <p className="list-words text-body text-foreground">Nothing archived matches “{typed}”.</p>
        ) : (
          // On the box edge (list-edge), so each tile stands on the ink edge where Writing's folder tiles and its heading's words start (measured, 26 Nov).
          <div data-archive-list="" className="list-edge flex flex-col gap-px">{groups.map((group) => groupBlock(group, 0))}</div>
        )}
      </div>
    </Page>
  )
}
