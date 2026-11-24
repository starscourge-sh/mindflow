import { useEffect, useMemo, useRef, useState } from 'react'
import { ArchiveRestore, ListChecks, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { unloaded, useLive } from '@/lib/haligtree'
import { archived, bringBack, type ArchiveFolder, type ArchiveList, type Item, type Thing } from '@/lib/archive'
import { useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { Button } from '@/components/ui/button'
import { ChevronRight } from '@/components/ui/icons'
import { Branches } from './branches'
import { FolderMark } from './kept-groups'
import { RowMenu, type MenuItem } from './row-menu'
import { ListSearch } from './note-list'
import { PICKED_ROW } from './task-pick'
import { TABLE_CURSOR, TABLE_LEAD, TABLE_NAME, TABLE_ROW, TABLE_WHEN } from './table-look'
import { FoldItem, MenuRows, Page, Tip, typing, useListKeys } from './ui'
import { whenInLine } from '@/lib/haligtree'
import { num } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

/**
 * The one Archive (24 Nov 2026): everything archived, out of sight everywhere else, grouped by the folder it came
 * from (a tree, as the sidebar's folders), then what was in no folder, then each deck with its cards. "Bring back" on
 * a row, a folder's heading (the folder and all it holds) or a deck's returns it where it came from, with Undo and ⌘Z.
 * Rows pick as every list's do: click, ⇧-click, ⌘-click, X, ⌘A; ⌫ or ↵ brings back what is picked.
 */

const SAID: Record<Thing['type'], string> = { page: 'Page', gem: 'Gem', question: 'Question', card: 'Card', note: 'Note' }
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

export function ArchiveView({ onOpen }: { onOpen?: (type: string, id: string) => void }): React.JSX.Element {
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
  const [cursor, setCursor] = useListKeys(order.length, { onOpen: (index) => back(chosen.length ? chosen : [order[index]]), onExtend: (from, to) => picking.extend(order[from], order[to]) })
  const picking = usePicking(order, chosen, setPicked)
  const clear = (): void => (chime('off'), setPicked([]))
  const selectAll = useSelectAll(() => order, chosen, setPicked, { here, onDelete: back, deleteSaid: '⌫ brings them back', current: () => order[cursor] ?? null, titleOf: (key) => titles.get(key) })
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
    { label: `Bring back ${num(chosen.length)}`, keys: '⌫', run: () => back(chosen) },
    'separator',
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll },
    { label: 'Clear the selection', keys: 'esc', run: clear }
  ] : [
    ...own,
    'separator',
    { label: chosen.includes(key) ? 'Unselect' : 'Select', about: 'list', keys: 'X', run: () => picking.toggle(key) },
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll }
  ]
  const backButton = (keys: string[], label = 'Bring back'): React.JSX.Element => (
    <Button size="sm" variant="ghost" data-archive-back className="h-7 shrink-0 cursor-pointer px-2.5 opacity-0 transition-opacity duration-100 group-hover/row:opacity-100 group-data-[picked]/row:opacity-100 group-data-[cursor]/row:opacity-100 focus-visible:opacity-100"
      onClick={(event) => (event.stopPropagation(), back(keys))}><ArchiveRestore className="size-3.5" /> {label}</Button>
  )
  const thingRow = (one: Thing): React.JSX.Element => {
    const key = thingKey(one)
    const index = order.indexOf(key)
    return (
      <RowMenu key={key} items={menuFor(key, [
        { label: 'Bring back', hint: one.folder ? 'Into the folder it came from' : 'Back where it was', keys: '↵', run: () => back([key]) },
        !!onOpen && { label: 'Open', run: () => onOpen(OPENS[one.type], one.id) }
      ])}>
        <li data-row data-archive-row={one.type} data-id={one.id} data-picked={chosen.includes(key) || undefined} data-cursor={index === cursor || undefined}
          onClick={(event) => click(key, event)} onDoubleClick={() => onOpen?.(OPENS[one.type], one.id)}
          className={`group/row ${TABLE_ROW} ${chosen.includes(key) ? PICKED_ROW : index === cursor ? TABLE_CURSOR : ''}`}>
          <span className={TABLE_LEAD}>{SAID[one.type]}</span>
          <span className={`${TABLE_NAME} private-text`}>{one.title}</span>
          <span className={TABLE_WHEN}>{whenInLine(one.at)}</span>
          {backButton([key])}
        </li>
      </RowMenu>
    )
  }
  const groupBlock = (group: Group, depth: number): React.JSX.Element => {
    const open = !folded.includes(group.key)
    const index = order.indexOf(group.key)
    const toggle = (): void => (chime(open ? 'fold' : 'slide'), setFolded(open ? [...folded, group.key] : folded.filter((key) => key !== group.key)))
    const more = group.things.length - SHOWN
    const own: MenuItem[] = group.kind === 'loose' ? [] : [
      { label: group.kind === 'deck' ? 'Bring back the deck' : group.kind === 'rest' ? `Bring back all ${num(group.count)}` : 'Bring back the folder', hint: group.kind === 'deck' ? 'Every card in it, back in Review' : group.kind === 'rest' ? 'Each back in the Inbox' : 'With all it holds, back where it was', keys: '↵', run: () => back([group.key]) },
      { label: open ? 'Fold' : 'Unfold', run: toggle }
    ]
    const heading = (
      <div data-row={group.kind !== 'loose' || undefined} data-archive-group={group.kind} data-name={group.name} data-picked={chosen.includes(group.key) || undefined} data-cursor={index >= 0 && index === cursor ? '' : undefined}
        onClick={(event) => (group.kind === 'loose' ? toggle() : click(group.key, event))}
        className={`group/row ${TABLE_ROW} ${chosen.includes(group.key) ? PICKED_ROW : index >= 0 && index === cursor ? TABLE_CURSOR : ''}`}>
        <button type="button" aria-label={open ? `Fold ${group.name}` : `Unfold ${group.name}`} aria-expanded={open} onClick={(event) => (event.stopPropagation(), toggle())}
          className="-ml-1 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground">
          <ChevronRight className={`size-3.5 transition-transform duration-150 ${open ? 'rotate-90' : ''}`} />
        </button>
        {(group.kind === 'folder' || group.kind === 'rest') && <FolderMark icon={group.folder?.icon ?? null} color={group.folder?.color ?? null} className="size-4 shrink-0" />}
        <span className="min-w-0 flex-1 truncate text-body font-medium text-foreground">
          {group.kind === 'deck' ? `Deck: ${group.name}` : group.name}
          {group.kind === 'folder' && !group.folder?.archived && <span className="ml-2 text-control font-normal text-muted-foreground">still in Writing</span>}
        </span>
        <span data-archive-count className="shrink-0 text-control text-muted-foreground tabular-nums">{num(group.count)}</span>
        {group.kind !== 'loose' && backButton([group.key])}
      </div>
    )
    return (
      <section key={group.key} data-archive-section={group.key} data-twig-top="20" className={depth === 0 ? 'mt-4 first:mt-0' : ''}>
        {group.kind === 'loose' ? heading : <RowMenu items={menuFor(group.key, own)}>{heading}</RowMenu>}
        {open && (group.subs.length > 0 || group.things.length > 0) && (
          <Branches className="ml-5 flex flex-col gap-px">
            {group.subs.map((sub) => groupBlock(sub, depth + 1))}
            {group.things.slice(0, SHOWN).map(thingRow)}
            {more > 0 && <p data-no-twig className="px-2 py-1 text-body text-foreground">{num(more)} more: search to find one.</p>}
          </Branches>
        )}
      </section>
    )
  }
  return (
    <Page waiting={unloaded(list)} title="Archive" lead={empty && !chosen.length ? (
      // Nothing archived yet: said once, where the line opens on the left, as the Bin's count does (the shared column).
      <span data-archive-empty className="whitespace-nowrap" style={{ marginLeft: 'calc(var(--list-edge) - var(--list-ink) - 3px)' }}>Nothing archived yet</span>
    ) : undefined} count={unloaded(list) || empty ? undefined : chosen.length || total} unit={chosen.length ? ['selected', 'selected'] : ['thing', 'things']}
      search={!unloaded(list) && total > 0 && <ListSearch value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find in Archive" />}
      actions={chosen.length ? (
        <span className="flex items-center gap-1">
          <Tip label="Each back where it came from  ⌫"><Button size="sm" variant="secondary" className="cursor-pointer" data-archive-back-picked onClick={() => back(chosen)}>{chosen.length === 1 ? 'Bring back' : `Bring back ${num(chosen.length)}`}</Button></Tip>
          {!allPicked && <Tip label="Everything on show  ⌘A"><Button size="sm" variant="ghost" className="cursor-pointer" onClick={selectAll}>Select all</Button></Tip>}
          <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" className="cursor-pointer" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
          <MenuRows>
            <FoldItem icon={ArchiveRestore} label={chosen.length === 1 ? 'Bring back' : `Bring back ${num(chosen.length)}`} keys="⌫" onSelect={() => back(chosen)} />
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
          <div className="list-edge flex flex-col">{groups.map((group) => groupBlock(group, 0))}</div>
        )}
      </div>
    </Page>
  )
}
