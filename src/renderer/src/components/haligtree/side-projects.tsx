import { useSideProjectFolds } from '@/lib/side-folds'
import { isKey } from '@/lib/keys'
import { useEffect, useRef, useState } from 'react'
import { Branches } from './branches'
import { FolderRow, useFolderMoves, type TreeKind } from './side-folder-section'
import type { Places } from './carry'
import { num } from '../../../../main/dates'
import { copyLinkItem, type RowItem } from './row-menu'
import { refuse, sayNow, toast, typing } from './ui'
import { askTag } from '@/lib/ask-tag'
import { SortableList, SortableRow } from './sortable'
import { cn } from '@/lib/cn'
import { landing as landAtOnce } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { openItems } from '@/lib/open-ways'
import { GROUP_COLORS, tintOf } from '@/lib/groups'
import { actsOn } from '@/lib/one-or-many'
import { runAt } from '@/lib/picked-run'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { projectSaid, PROJECT_DEPTH, TOO_DEEP, asFolders, askMergeFor, askProjectFor, gatherTag, newProjectHere, stopGathering, openIn, projectPath, projects, useProjects, type Project } from '@/lib/projects'

/**
 * Projects, where tasks live, as a tree: under Tasks in the sidebar (the starred ones, and the way down to the one you
 * are in), and whole on Tasks' "Projects" tab. The same tree as Writing's folders: its rows are `FolderRow` (the icon
 * giving way to its fold, the count, "…" and "+"), its moves `useFolderMoves` (by another's edge before or after it,
 * on its middle inside it, each said with Undo), both from side-folder-section.tsx; only what makes it a project is
 * here (`kindOf`). A task carried onto a row moves into that project (split-drop.tsx `data-project-drop`), and a
 * folded one springs open under it.
 */

/** Tasks' own row in the sidebar (home.tsx): a project carried onto it goes to the top, out of the one holding it. */
export const PROJECTS_TOP = 'projects-top'


/**
 * Which of the Projects page's two trees the keys are for: the one last pressed in, the open projects until then. The
 * page's ⌘A and Esc come from anywhere on it, as every list's do (lib/select-all.ts): its own keys on the tree's rows
 * worked only while a row had the focus, so ⌘A did nothing after a click elsewhere on the page and Esc did nothing once
 * the focus had left the rows (the owner, 18 Dec: "i selected all, and then cliciked esc, nothing happens").
 */
let archivedInFront = false
if (typeof window !== 'undefined')
  window.addEventListener('pointerdown', (event) => {
    const tree = event.target instanceof Element ? event.target.closest('[data-projects-tree]') : null
    if (tree?.closest('[data-projects-page]')) archivedInFront = tree.hasAttribute('data-archived')
  }, true)

/** A tree's row and where it stands in it: how deep, whether it is the last of what holds it. */
type Line = { one: Project; depth: number }

export function ProjectsTree({ here, onOpen, page = false, archived = false, under, rows: madeUp }: { here?: string; onOpen: (id: string) => void
  /** Made-up projects drawn in place of the book's (an empty Projects tab's example, example.tsx): never saved. */
  rows?: Project[]
  /** On a project's page: the projects inside it. */
  under?: string
  /** On Tasks' "Projects" tab: every project, at the list's row size. */
  page?: boolean
  /** The archived ones only (the "Projects" tab's fold of them). */
  archived?: boolean }): React.JSX.Element | null {
  // A move let go is drawn where it lands from the frame it is let go in, until the saved order is read back: the row
  // never stands a frame at its old depth (sortable.tsx holds the order, not the level; haligtree.ts `landing` the level).
  const kept = useProjects()
  const all = madeUp ?? kept
  const [naming, setNaming] = useState<string | null>(null)
  // Projects picked together (⌘-click, ⇧-click, ⌘A), as Writing's folders are: right-clicked, one menu for them all.
  const [picked, setPicked] = useState<string[]>([])
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (archived || madeUp) return
    // A new project, named where it appears: on the page when a page shows projects, else in the sidebar.
    const name = (event: Event): void => void ((page || !document.querySelector('[data-projects-page], [data-sub-projects]')) && setNaming((event as CustomEvent<{ id: string }>).detail.id))
    window.addEventListener('haligtree:project-name', name)
    return () => window.removeEventListener('haligtree:project-name', name)
  }, [page, archived, madeUp])
  // F2 renames the project whose row has the keys.
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'F2' || event.metaKey || event.ctrlKey || event.altKey || typing()) return
      const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-project-row]')?.dataset.projectRow
      if (!id) return
      event.preventDefault()
      setNaming(id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const shown = all.filter((one) => !!one.archived === archived)
  const byId = new Map(shown.map((one) => [one.id, one]))
  const moves = useFolderMoves({ all: shown, list: 'projects', api: projects, word: 'project', top: 'the top of Projects' })
  const path = here ? projectPath(shown, here).map((one) => one.id) : []
  const starredAbove = (one: Project): boolean => projectPath(shown, one.parent).some((up) => up.starred)
  // The sidebar: starred ones, and the way down to the one you are in. The page: every top-level one.
  const tops = under ? shown.filter((one) => one.parent === under) : page ? shown.filter((one) => !one.parent || !byId.has(one.parent))
    : shown.filter((one) => (one.starred && !starredAbove(one)) || (one.id === path[0] && !one.starred))
  const inside = (id: string): Project[] => shown.filter((one) => one.parent === id)
  const holdsProjects = (id: string): boolean => shown.some((one) => one.parent === id)
  const named = (id: string | null): string => `“${(id && byId.get(id)?.name) || 'the project'}”`
  // One level only (PROJECT_DEPTH): refused while carried, before it is let go, as main refuses it too.
  const tooDeep = (carried: string, target: string | null): boolean => !!target && projectPath(shown, target).length + (holdsProjects(carried) ? 2 : 1) > PROJECT_DEPTH
  const refusedIn = (carried: string): string => (holdsProjects(carried) ? `${byId.get(carried)?.name ?? 'It'} holds projects of its own, so it can’t go inside another` : TOO_DEEP)
  // Folded where it is drawn: the sidebar keeps its own folds (lib/side-folds.ts), the Projects page the project's own.
  // One fold used to be both, so folding a project in the sidebar folded it on the page (the owner, 1 Dec).
  const [sideShut, setSideShut] = useSideProjectFolds()
  const own = page || !!under
  const isShut = (one: Project): boolean => (own ? !!one.folded : sideShut.has(one.id))
  const setShut = (ids: string[], shut: boolean): void => {
    if (own) return void Promise.all(ids.map((id) => projects.set(id, { folded: shut })))
    const next = new Set(sideShut)
    for (const id of ids) (shut ? next.add(id) : next.delete(id))
    setSideShut(next)
  }
  const fold = (one: Project): void => (chime(isShut(one) ? 'slide' : 'fold'), setShut([one.id], !isShut(one)))
  // ⌥ on a fold, as Finder's: every project folds or opens with it.
  const foldAll = (one: Project): void => {
    const opening = isShut(one)
    chime(opening ? 'slide' : 'fold')
    setShut(shown.filter((p) => holdsProjects(p.id) && isShut(p) === opening).map((p) => p.id), !opening)
  }
  // The whole tree as one list, every level in it (each project, then what it holds while open, or the way down to the
  // one you are in), carried by the app's one drag: a project goes beside any row of any level, or inside one.
  const lines: Line[] = []
  const walk = (list: Project[], depth: number): void => list.forEach((one) => {
    lines.push({ one, depth })
    const kids = inside(one.id)
    walk(kids.length && !isShut(one) ? kids : kids.filter((kid) => path.includes(kid.id)), depth + 1)
  })
  walk(tops, 0)
  const keys = lines.map((line) => line.one.id)
  // Let go by a row's edge: where it lands. After a project whose own hang open under it, it goes in, first of them
  // (the line is drawn there, between the project and its first); else beside the row, in what holds that one.
  const landing = (id: string, target: string, after: boolean): { target: string; after: boolean; parent: string | null } => {
    const next = keys[keys.indexOf(target) + 1]
    if (after && next && next !== id && byId.get(next)?.parent === target) return { target: next, after: false, parent: target }
    return { target, after, parent: byId.get(target)?.parent ?? null }
  }
  // The line where it lands sits in at that level, as its row will.
  const step = page ? 24 : 20
  const moveSays = (id: string, target: string, after: boolean): { says: string; indent?: number } | { refused: string } => {
    const me = byId.get(id)
    const to = landing(id, target, after).parent
    const indent = to ? projectPath(shown, to).length * step : 0
    if (!me || (me.parent ?? null) === to) return { says: 'Move here', indent }
    if (to && (to === id || projectPath(shown, to).some((up) => up.id === id))) return { refused: 'A project can’t go inside itself or a project inside it' }
    if (tooDeep(id, to)) return { refused: refusedIn(id) }
    return { says: to ? `Move into ${named(to)}` : `Move out of ${named(me.parent)}`, indent }
  }
  const place = (id: string, target: string, after: boolean): void => {
    const me = byId.get(id)
    if (!me) return
    const to = landing(id, target, after)
    const from = me.parent ?? null
    // Drawn where it lands at once: the same order main writes (main/projects.ts `projects:place`).
    const moved = (rows: Project[]): Project[] => {
      const order = rows.filter((one) => one.id !== id)
      order.splice(order.findIndex((one) => one.id === to.target) + (to.after ? 1 : 0), 0, { ...(rows.find((one) => one.id === id) ?? me), parent: to.parent })
      return order
    }
    void landAtOnce([['projects', moved]], () => projects.place(id, to.target, to.after), (was) => !!was && typeof was !== 'string').then((was) => {
      if (!was || typeof was === 'string') return refuse(typeof was === 'string' ? was : 'A project can’t go inside itself or a project inside it')
      chime('gather')
      const said = to.parent === from ? `Moved ${named(id)} ${to.after ? 'after' : 'before'} ${named(to.target)}` : to.parent ? `Moved ${named(id)} into ${named(to.parent)}` : `Moved ${named(id)} out of ${named(from)}`
      toast(said, () => void projects.arrange(id, was).then(() => chime('undo')))
    })
  }
  // Onto Tasks' own row: to the top, out of the one holding it.
  const places: Places = {
    drop: (id, spot) => {
      const from = byId.get(id)?.parent
      if (spot !== PROJECTS_TOP || !from) return
      void landAtOnce([['projects', (rows: Project[]) => rows.map((one) => (one.id === id ? { ...one, parent: null } : one))]], () => projects.nest(id, null), (done) => done === true).then((done) => done === true ? (chime('gather'), toast(`Moved ${named(id)} out of ${named(from)}`, () => void projects.nest(id, from).then(() => chime('undo')))) : refuse(done))
    },
    said: (spot, id) => (spot === PROJECTS_TOP && byId.get(id)?.parent ? `Move out of ${named(byId.get(id)!.parent)}` : null)
  }
  // Picked with others: a press with ⌘ or ⇧ picks rather than opens.
  const pick = (id: string, event: React.MouseEvent): boolean => {
    if ((!event.metaKey && !event.shiftKey) || event.altKey) return (picked.length > 0 && setPicked([]), false)
    chime('tick')
    if (event.shiftKey && last.current) {
      const [a, b] = [keys.indexOf(last.current), keys.indexOf(id)].sort((x, y) => x - y)
      setPicked([...new Set([...picked, ...keys.slice(Math.max(0, a), b + 1)])])
    } else setPicked(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id])
    last.current = id
    return true
  }
  // On the Projects page, ⌘A and Esc from anywhere on it, by the code every list picks with; in the sidebar, on its rows.
  const onPage = page && !madeUp
  const inFront = (): boolean => onPage && archivedInFront === archived && !!document.querySelector('[data-projects-page]')
  useSelectAll(() => keys, picked, setPicked, { enabled: onPage, here: inFront })
  // The archived tree folded away: the keys go back to the open projects.
  useEffect(() => (onPage && archived ? () => void (archivedInFront = false) : undefined), [onPage, archived])
  const pickedNow = useRef(picked)
  pickedNow.current = picked
  useEffect(() => {
    if (!onPage) return
    const onKey = (event: KeyboardEvent): void => {
      if (!inFront() || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      escapeLetsGo(event, pickedNow.current.length, () => (chime('off'), setPicked([])), { stop: true })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onPage, archived]) // eslint-disable-line react-hooks/exhaustive-deps
  // Keys on the rows, as on every list: ⌘A picks them all, Esc lets go.
  const keysOn = (event: React.KeyboardEvent): void => {
    if (onPage || typing()) return
    if (isKey(event, '⌘A')) return (event.preventDefault(), event.stopPropagation(), chime('tick'), setPicked(keys))
    if (event.key === 'Escape' && picked.length) return (event.preventDefault(), event.stopPropagation(), chime('off'), setPicked([]))
  }
  const asRows = asFolders(shown)
  const rows = (
    <SortableList key={moves.epoch} items={lines} keyOf={(line) => line.one.id} onMove={place} moveSays={moveSays} places={page ? undefined : places}
      onNest={(id, target) => (moves.nest(id, target), setShut([target], false))}
      nests={(carried, target) => (tooDeep(carried, target) ? { refused: byId.get(target)?.parent ? TOO_DEEP : refusedIn(carried) } : moves.nests(carried, target))} nestSays={moves.nestSays}>{(items) => items.map(({ one, depth }, at) => {
      const kids = inside(one.id)
      const open = kids.length > 0 && !isShut(one)
      const n = openIn(shown, one.id)
      const row = (
        <FolderRow folder={asRows.find((row) => row.id === one.id)!} all={asRows} page={page} here={here === one.id} n={n || null} naming={naming === one.id}
          onNamed={() => setNaming(null)} onRename={() => setNaming(one.id)} onOpen={() => (setPicked([]), onOpen(one.id))} onAdd={() => undefined}
          picked={picked.includes(one.id)} run={runAt(items, at, (line) => picked.includes(line.one.id))} onPick={(event) => pick(one.id, event)}
          open={open} onFold={kids.length ? (event) => (event?.altKey ? foldAll(one) : fold(one)) : undefined} kind={kindOf(one, shown, n, { onRename: () => setNaming(one.id), spring: isShut(one) ? () => setShut([one.id], false) : undefined,
            // One menu for one project and for several picked (lib/one-or-many.ts `actsOn`).
            acts: () => actsOn(one.id, picked).flatMap((id) => byId.get(id) ?? []), after: () => setPicked([]) })} />
      )
      return (
        <SortableRow key={one.id} id={one.id} grip={!!page} glide={`${page ? 'page' : under ? 'sub' : 'side'}-project-${one.id}`} className={depth ? 'mf-sub-row' : undefined}>
          {/* A row one level in hangs off its project's own trunk, drawn with the rest of the tree's lines (Branches). */}
          <div data-twig-id={one.id} data-twig-of={depth ? one.parent ?? undefined : undefined} data-project-twig={depth ? '' : undefined} style={depth ? { marginLeft: depth * (page ? 24 : 20) } : undefined}>{row}</div>
        </SortableRow>
      )
    })}</SortableList>
  )
  if (!tops.length) return null
  return page
    // On the Projects tab the rows sit on the list's own edges (ROW_SHAPE); inside a project's head, on its words' edge.
    ? <div data-projects-tree="" data-archived={archived ? '' : undefined} onKeyDown={keysOn} className={cn(under && '-mx-2')}><Branches kids className="flex flex-col">{rows}</Branches></div>
    : <div data-projects-tree="" onKeyDown={keysOn}><Branches className="ml-5 flex flex-col gap-px">{rows}</Branches></div>
}

/** What makes the shared tree row (side-folder-section.tsx `FolderRow`) a project's. */
const kindOf = (project: Project, all: Project[], n: number, { onRename, spring, acts, after }: { onRename: () => void; spring?: () => void
  /** What its menu acts on: it, or every project picked with it. */
  acts: () => Project[]; after: () => void }): TreeKind => ({
  set: projects.set,
  menu: (onIcon) => projectMenu(acts(), all, { onRename, onIcon, after }),
  held: projectSaid({ ...project, open: n }),
  marks: { 'data-project-row': project.id, 'data-project-drop': project.id },
  add: projectPath(all, project.id).length < PROJECT_DEPTH ? { label: 'New sub-project', run: () => void newProjectHere(project.id) } : null,
  spring
})

/**
 * A project's lines in a menu: the same in the sidebar, on the Projects tab and on its own page, for one project or for
 * every one picked with it (`these`), in the same order, said with the count for several (the owner, 12 Dec: "why the
 * inconsistency"). A line about one project (where else it opens, naming it, moving it) is left out for several here.
 */
export function projectMenu(these: Project[], all: Project[], { onRename, onIcon, after }: { onRename: () => void; onIcon: () => void
  /** Several acted on: the picks are let go. */
  after?: () => void }): RowItem[] {
  const project = these[0]
  const alone = these.length === 1
  const n = num(these.length)
  const level = projectPath(all, project.id).length
  const parent = all.find((one) => one.id === project.parent)
  // One or several, said once with one Undo for them all; Undo puts back what each had.
  const set = (patch: Parameters<typeof projects.set>[1], said: string, cue: Parameters<typeof chime>[0]): void => {
    const was = these.map((one) => ({ id: one.id, color: one.color ?? null, starred: !!one.starred, archived: !!one.archived }))
    if (!alone) after?.()
    chime(cue)
    sayNow(Promise.all(these.map((one) => projects.set(one.id, patch))), said, () => void Promise.all(was.map(({ id, ...back }) => projects.set(id, back))).then(() => chime('undo')))
  }
  const starred = these.every((one) => !!one.starred)
  const archived = these.every((one) => !!one.archived)
  const colored = (color: string): boolean => these.every((one) => one.color === color)
  const Color = (color: string): string => color[0].toUpperCase() + color.slice(1)
  return [
    // Its colour first, as a folder's menu and Arc's group menu have it.
    { swatches: GROUP_COLORS.map((color) => ({ color: tintOf(color)!, label: Color(color), on: colored(color), run: () =>
      set({ color: colored(color) ? null : color }, colored(color) ? 'No colour' : alone ? Color(color) : `Coloured ${n} projects ${color}`, 'tap') })) },
    // In the islands a folder's menu has (side-folder-section.tsx `folderMenu`, item 183): where else it opens (a click
    // or ↵ opens it, so no plain “Open”), arranging it; deleting it last, alone.
    alone && { island: 'Elsewhere', rows: [
      ...openItems('project', project.id),
      copyLinkItem(`project:${project.id}`, project.name)
    ] },
    { island: 'Arrange', rows: [
      alone && { label: 'Rename…', keys: 'F2', run: onRename },
      alone && { label: 'Change icon…', run: onIcon },
      // A favorite, in the words Folders' menu uses for the same star (side-folder-section.tsx `folderMenu`). One in the archive is off the sidebar already.
      !archived && { label: starred ? (alone ? 'Remove from the sidebar' : `Remove ${n} projects from the sidebar`) : alone ? 'Show in the sidebar' : `Show ${n} projects in the sidebar`, hint: starred ? 'Unstar it' : 'Star it',
        run: () => set({ starred: !starred }, starred ? (alone ? `Took ${project.name} off the sidebar` : `Took ${n} projects off the sidebar`) : alone ? `Starred ${project.name}` : `Starred ${n} projects`, starred ? 'off' : 'on') },
      alone && { label: 'Move to…', run: () => askProjectFor(project) },
      alone && !!parent && { label: `Move out of ${parent.name}`, run: () => void projects.nest(project.id, parent.parent).then((done) => done === true && (chime('gather'), toast(`Moved ${project.name} out of ${parent.name}`, () => void projects.nest(project.id, parent.id)))) },
      alone && level < PROJECT_DEPTH && { label: 'New sub-project', run: () => void newProjectHere(project.id) },
      // Two projects that are one: its tasks, groups, sections and sub-projects into the one picked, with Undo.
      alone && all.some((one) => one.id !== project.id && !one.archived) && { label: 'Merge into…', hint: 'Its tasks go with it', run: () => askMergeFor(project) },
      { label: archived ? (alone ? 'Bring back from the archive' : `Bring back ${n} projects`) : alone ? 'Archive project' : `Archive ${n} projects`, hint: archived ? undefined : alone ? 'Kept with its tasks, out of sight' : 'Kept with their tasks, out of sight',
        run: () => set({ archived: !archived }, archived ? (alone ? `Brought back ${project.name}` : `Brought back ${n} projects`) : alone ? `Archived ${project.name}: kept, out of sight` : `Archived ${n} projects: kept, out of sight`, 'tuck') },
      // A tag it gathers (work list 278): every open task in no project carrying it files itself here, now and later.
      alone && (project.gathers
        ? { label: `Stop gathering #${project.gathers}`, hint: 'Its tasks stay', run: () => stopGathering(project) }
        : { label: 'Gathers a tag…', hint: 'Tasks with it file themselves here', run: () => void askTag(`Tasks with this tag file themselves in ${project.name}.`).then((tag) => void (tag && gatherTag(project, tag))) })
    ] },
    alone ? { label: 'Delete project, keep its tasks', hint: parent ? `They move to ${parent.name}` : 'They stay in Tasks', danger: true,
      run: () => void projects.remove(project.id).then((was) => was && (chime('separate'), toast(`Deleted ${project.name}: its tasks stay`, () => void projects.restore(was)))) }
      : { label: `Delete ${n} projects, keep their tasks`, hint: 'Their tasks stay', danger: true,
        run: () => (after?.(), void Promise.all(these.map((one) => projects.remove(one.id))).then((done) => {
          const was = done.filter((one): one is NonNullable<typeof one> => !!one)
          if (was.length) (chime('separate'), toast(`Deleted ${num(was.length)} projects: their tasks stay`, () => void Promise.all(was.map((one) => projects.restore(one))).then(() => chime('undo'))))
        })) }
  ]
}
