import { useCallback, useEffect, useState } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, MoreHorizontal, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { EASING } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { projectSaid, addSection, linkFolder, newProjectHere, projectPath, projects, renameSection, ungroupTasks, useProjects, type Project, type TaskSection } from '@/lib/projects'
import { doneIn } from '@/lib/tasks'
import { openNote, sectionMenu, useFolderNotes, useProjectLook, useSectionNaming } from '@/lib/sections'
import { haligtree, unloaded, useLive, type Task } from '@/lib/haligtree'
import { LookMenu } from './kept-groups'
import { ICON_MENU } from '@/components/emoji/icon-menu'
import { NameInPlace } from './name-in-place'
import { RowMenu, openFromGrip, type RowItem } from './row-menu'
import { pathSaid, useFolders } from '@/lib/folders'
import { OnceHint } from './page-hint'
import { FolderIcon } from './kept-groups'
import { Sign } from '../capture-kinds/capture-kind-picker'
import { whenInLine } from '@/lib/haligtree'
import { DROP_LIT } from './sortable'
import { TabChips } from './tab-chips'
import { ProjectBoard } from './project-board'
import { ProjectsTree, projectMenu } from './side-projects'
import { ProjectMark } from './side-folder-section'
import { TasksTabs, TasksView } from './tasks-view'
import { Empty, NewButton, Island, Kbd, Page, Rolling, Tip, openTag, sayNow, typing, undoably } from './ui'
import { Example } from './example'
import { EXAMPLE } from '@/lib/examples'
import { num } from '../../../../main/dates'

/**
 * Tasks' "Projects" tab: every project as a tree, the rows the sidebar draws at the list's size, the archived ones in a
 * fold of their own under them, and "New project" in the head. A project opens on its own page (`ProjectView`).
 */
export function ProjectsView({ onOpen }: { onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const all = useProjects()
  const [archivedOpen, setArchivedOpen] = useState(false)
  const live = all.filter((one) => !one.archived)
  const archived = all.length - live.length
  const open = (id: string): void => onOpen('project', id)
  // Every project that holds others folds or opens in one press, as ⌥ on one fold does (side-projects.tsx `foldAll`).
  const holders = live.filter((one) => live.some((kid) => kid.parent === one.id))
  const anyOpen = holders.some((one) => !one.folded)
  const foldAll = (): void => (chime(anyOpen ? 'fold' : 'slide'), void Promise.all(holders.filter((one) => !one.folded === anyOpen).map((one) => projects.set(one.id, { folded: anyOpen }))))
  return (
    <Page title="projects" count={live.length} unit={['project', 'projects']}
      actions={live.length > 0 && <>
        {holders.length > 0 && (
          <Tip label={anyOpen ? 'Fold every project that holds others' : 'Open every project that holds others'}>
            <Button variant="ghost" size="sm" data-projects-fold-all={anyOpen ? 'fold' : 'open'} onClick={foldAll}>{anyOpen ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}{anyOpen ? 'Fold all' : 'Open all'}</Button>
          </Tip>
        )}
        <NewButton data-projects-new="" onClick={() => void newProjectHere(null)}>New project</NewButton>
      </>}>
      <TasksTabs mode="projects" onOpen={onOpen} />
      {/* None ever made: the tab as it will look, a few made-up projects drawn by its own tree (one holding a
          sub-project), as every list shows itself; the one thing to do is a button in its line. */}
      {/* None on show, as after Start fresh too: the same example, not a second plain empty page beside it. */}
      {!unloaded(all) && !live.length && (
        <Example acts={[{ label: 'New project', run: () => void newProjectHere(null), attrs: { 'data-projects-first': '' } }]} tryIt={<><strong>start a project for one goal: a course, a move, a paper.</strong> Its tasks are kept together, and a big one holds smaller ones inside it.{archived > 0 && ' Yours are under “Archived” below, nothing lost.'}</>}>
          <div className="list-edge flex flex-col"><ProjectsTree page rows={exampleProjects()} onOpen={() => undefined} /></div>
        </Example>
      )}
      <div data-projects-page="" className="list-edge mb-6 flex flex-col">
        <ProjectsTree page onOpen={open} />
        {archived > 0 && (
          <>
            <h2 className="list-ink mt-6 mb-1 border-b pb-1.5 text-meta font-medium text-muted-foreground">
              <button type="button" data-projects-archived="" aria-expanded={archivedOpen} onClick={() => (chime(archivedOpen ? 'fold' : 'slide'), setArchivedOpen(!archivedOpen))} className="flex w-full cursor-pointer items-center gap-1 text-left">
                Archived <span className="font-normal"><Rolling text={archived} /></span>
                <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${archivedOpen ? 'rotate-90' : ''}`} style={{ transitionTimingFunction: EASING }} />
              </button>
            </h2>
            {archivedOpen && <ProjectsTree page archived onOpen={open} />}
          </>
        )}
      </div>
    </Page>
  )
}

/** A made-up project for the empty tab's example: never saved, its id an example's. */
const exampleProject = (n: number, name: string, color: string | null, open: number, parent: number | null = null): Project => ({
  id: `${EXAMPLE}project-${n}`, name, icon: null, color, parent: parent === null ? null : `${EXAMPLE}project-${parent}`, starred: 0, archived: 0,
  folded: 0, open, maybe: 0, done: 0, dropped: 0, folder: null, gathers: null
})
/** A course with an essay inside it, a trip and a reading year: what people keep projects for. */
const exampleProjects = (): Project[] => [
  exampleProject(1, 'Shakespeare course, spring term', 'purple', 4),
  exampleProject(2, 'Essay: Why Hamlet waits', 'purple', 3, 1),
  exampleProject(3, 'Austen weekend in Bath', 'green', 5),
  exampleProject(4, 'Read the Gothic novels', 'orange', 2)
]

/**
 * One project's page: its tasks as every Tasks list has them (the same rows, keys, menus, drag and sections by day),
 * new ones landing in it, its groups heading the list. Over the list, the project itself, apart: its path, its icon and
 * its name large (renamed in place), its menu, and the projects inside it.
 */
export function ProjectView({ id, focus, onOpen }: { id: string; focus?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const all = useProjects()
  const project = all.find((one) => one.id === id)
  const keep = useCallback((task: Task) => task.projectId === id, [id])
  const [look, setLook] = useProjectLook(id)
  // Gone: the project's own mark, as every other place draws a project (work list 279), never a book.
  if (!project) return <Page title="project"><TasksTabs mode="projects" again onOpen={onOpen} /><Empty title="This project is gone">It was deleted. Its tasks stayed in Tasks.</Empty></Page>
  // List or Board, as Todoist offers both for every project: small, at the line's right, kept for each project.
  const looks = <TabChips name={`project-look-${id}`} data="project-look" tabs={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }]} value={look} onChange={setLook} />
  // "Projects" lit, as the page is one of them; pressed, it goes back to the list of them (the owner, 30 Nov).
  const lead = <TasksTabs mode="projects" again onOpen={onOpen} />
  if (look === 'board' && !focus) return <ProjectBoard key={id} id={id} name={project.name} folder={project.folder} lead={lead} said={<ProjectHead id={id} board onOpen={onOpen} />} actions={looks} onOpen={onOpen} />
  return <TasksView key={id} mode="alltasks" project={id} keep={keep} focus={focus} onOpen={onOpen} lead={lead} said={<ProjectHead id={id} onOpen={onOpen} />} more={looks} />
}

/**
 * A project's way back up, drawn as a folder's (folder-view.tsx `FolderPath`, its classes and its left edge): "Projects ›"
 * then each project above this one, each a press back to it. ⌘↑ goes up one step, as Finder's does. The project's own
 * name is the large title under it, so the path ends at the step above.
 */
function ProjectPath({ trail, onOpen }: { trail: Project[]; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const step = 'min-w-0 truncate cursor-pointer rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground'
  const up = trail.at(-1)
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'ArrowUp' || !event.metaKey || event.shiftKey || event.altKey || event.ctrlKey || typing() || document.querySelector('[data-cursor]')) return
      event.preventDefault()
      chime('page')
      onOpen(up ? 'project' : 'view', up ? up.id : 'projects')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [up, onOpen])
  return (
    <nav aria-label="Where this project is" data-project-path="" className="-ml-1.5 mb-1 flex min-h-7 min-w-0 items-center gap-x-1 text-control text-muted-foreground">
      <Tip label={up ? 'Back to Projects' : <>Back to Projects <Kbd>⌘↑</Kbd></>}>
        <button type="button" data-path-top="" onClick={() => (chime('page'), onOpen('view', 'projects'))} className={step}>Projects</button>
      </Tip>
      {trail.map((one) => (
        <span key={one.id} className="flex min-w-0 items-center gap-1">
          <ChevronRight className="size-3 shrink-0" />
          <Tip label={one === up ? <>Up to {one.name} <Kbd>⌘↑</Kbd></> : `Up to ${one.name}`}>
            <button type="button" data-project-parent={one.id} onClick={() => (chime('page'), onOpen('project', one.id))} className={`${step} flex items-center gap-1`}>
              <ProjectMark project={one} className="size-3" /><span className="min-w-0 truncate">{one.name}</span>
            </button>
          </Tip>
        </span>
      ))}
      <ChevronRight className="size-3 shrink-0" />
    </nav>
  )
}

function ProjectHead({ id, board = false, onOpen }: { id: string; /** On the board, which shows the folder's notes itself, to carry onto its columns. */ board?: boolean; onOpen: (type: string, id: string) => void }): React.JSX.Element | null {
  const all = useProjects()
  const allFolders = useFolders()
  const project = all.find((one) => one.id === id)
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const [naming, setNaming] = useState(false)
  const [picking, setPicking] = useState(false)
  // F2 renames the project you are on, as Finder renames what is picked.
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'F2' || event.metaKey || event.ctrlKey || event.altKey || typing() || document.querySelector('[data-cursor]')) return
      event.preventDefault()
      setNaming(true)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  if (!project) return null
  const path = projectPath(all, id).slice(0, -1)
  const name = (words: string | null): void => {
    setNaming(false)
    const next = words?.trim()
    if (!next || next === project.name) return
    chime('tap')
    sayNow(projects.set(id, { name: next }), `Renamed ${project.name} to ${next}`, () => void projects.set(id, { name: project.name }))
  }
  const pick = (icon: string | null): void => {
    if (icon === project.icon) return
    chime('tap')
    sayNow(projects.set(id, { icon }), `Changed ${project.name}’s icon`, () => void projects.set(id, { icon: project.icon }))
  }
  const folder = allFolders.find((one) => one.id === project.folder)
  // Its working folder, picked from Writing's folders (one per project), or let go; the folder itself is never touched.
  const folderItems = (): RowItem[] => [
    { label: folder ? 'Link another folder…' : 'Link a folder…', alone: 'Link', items: allFolders.filter((one) => !one.archived && one.id !== folder?.id).map((one): RowItem => ({ label: pathSaid(allFolders, one.id), run: () => linkFolder(project, one) })) },
    !!folder && { label: `Unlink ${folder.name}`, hint: 'Its notes stay in the folder', run: () => linkFolder(project, null) }
  ]
  const menu = (): RowItem[] => [...projectMenu([project], all, { onRename: () => setNaming(true), onIcon: () => setPicking(true) }), 'separator', ...folderItems()]
  // What it holds, said as Things says it under a project's name: open now, and done since Monday.
  const monday = new Date()
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const week = monday.toISOString()
  const done = tasks.filter(doneIn(tasks)).filter((task) => task.projectId === id && task.completedAt! >= week).length
  // How many are still to go is the page's own count, on the line above (List's and Board's alike): said here as well, the
  // page read "2 to go" over "2 open" (13 Dec frames). Here only what the line does not say.
  // With nothing open and nothing done this week, what it does hold, in the words its row in the list uses: "No tasks
  // yet" stood over a project of done, Maybe or binned tasks.
  const counts = done > 0 ? `${num(done)} done this week` : project.open > 0 ? '' : projectSaid(project)
  return (
    <div data-project-head={id} className="@container/head flex flex-col">
      <ProjectPath trail={path} onOpen={onOpen} />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center @max-[30rem]/head:grid-cols-[minmax(0,1fr)]">
        {/* The project itself, apart from its list and larger: its mark (a press changes it), its name (a press renames it). */}
        <Popover open={picking} onOpenChange={setPicking}>
          <RowMenu items={menu}>
            <div className="group/head -ml-1.5 flex min-w-0 items-center gap-1.5">
              <PopoverAnchor asChild>
                <button type="button" data-project-mark="" aria-label="Change its icon and colour" onClick={() => (chime('open'), setPicking(true))} className="flex size-8 shrink-0 cursor-pointer items-center justify-start rounded-md px-1.5 hover:bg-accent">
                  <ProjectMark project={project} className="size-5" />
                </button>
              </PopoverAnchor>
              {naming ? (
                <NameInPlace initial={project.name} data-project-title-name="" label="Project name" placeholder="Name the project" onDone={name}
                  className="min-w-0 flex-1 bg-transparent p-0 text-title font-semibold text-foreground outline-none" />
              ) : (
                <h1 data-project-title="" className="min-w-0 truncate text-title font-semibold text-foreground">
                  {/* Plain title text at rest, as a page's title is: a press puts the field in its place. */}
                  <button type="button" onClick={() => setNaming(true)} className="max-w-full cursor-pointer truncate text-left">{project.name}</button>
                </h1>
              )}
              {project.archived ? <span className="shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-control font-medium text-foreground">Archived</span> : null}
              <Tip label="More">
                <button type="button" data-project-head-more="" aria-label={`${project.name} menu`} onClick={openFromGrip} className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
                  <MoreHorizontal className="size-4" />
                </button>
              </Tip>
            </div>
          </RowMenu>
          <PopoverContent align="start" className={ICON_MENU} onFocusOutside={(event) => event.preventDefault()}>
            <LookMenu group={project} none={{ name: 'The drawers', drawn: <ProjectMark project={{ ...project, icon: null }} className="size-4" /> }} onDone={() => setPicking(false)} onIcon={pick} onColor={(color) => { const was = project.color ?? null; void undoably(projects.set(id, { color }), () => void projects.set(id, { color: was })) }} />
          </PopoverContent>
        </Popover>
        {/* A project holds sub-projects; a sub-project holds none (PROJECT_DEPTH), so it has no such button. In a narrow
            column (a task open beside its list) they stand on a line of their own, on the page's left edge and wrapping
            when even that is too narrow: beside the name they left it no room, and the last was cut at the column's edge. */}
        {!project.archived && (
          <span data-project-adds="" className="-mr-2 flex items-center gap-1 @max-[30rem]/head:order-last @max-[30rem]/head:mt-1 @max-[30rem]/head:-ml-2 @max-[30rem]/head:flex-wrap">
            <Button variant="ghost" size="sm" data-section-new="" className="text-muted-foreground" onClick={() => void addSection(id)}>
              <Plus className="size-3.5" />Add section
            </Button>
            {!project.parent && (
              <Button variant="ghost" size="sm" data-sub-project-new="" className="text-muted-foreground" onClick={() => void newProjectHere(id)}>
                <Plus className="size-3.5" />New sub-project
              </Button>
            )}
          </span>
        )}
        {/* Under its name, on the name's edge: where it sits (a way back up) and what it holds, quieter and smaller. */}
        <p data-project-said="" className="mf-facts col-span-full mt-0.5 ml-8 min-w-0 text-meta text-muted-foreground tabular-nums">
          {counts && <span data-project-counts="">{counts}</span>}
          {/* Why tasks come here on their own: the tag it gathers (work list 278), a way to that tag's page. */}
          {project.gathers && (
            <span data-project-gathers={project.gathers} className="flex items-center gap-1">
              Gathers
              <button type="button" onClick={() => (chime('page'), openTag(project.gathers!))}
                className="-mx-1 cursor-pointer rounded px-1 text-(--mf-muted-strong) hover:bg-accent hover:text-foreground">#{project.gathers}</button>
            </span>
          )}
          {/* Its working folder: a way to it, or the one way to link one, on the same quiet line. */}
          {folder ? (
            <span data-project-folder={folder.id} className="flex items-center gap-1">
              Folder:
              <button type="button" onClick={() => (chime('page'), onOpen('folder', `writing:${folder.id}`))}
                className="-mx-1 flex cursor-pointer items-center gap-1 rounded px-1 text-(--mf-muted-strong) hover:bg-accent hover:text-foreground">
                <FolderIcon folder={folder} className="size-3" />{folder.name}
              </button>
            </span>
          ) : (
            // In a fact of its own, as the two above: the button's own room put the dot nearer the words before it.
            <span>
              <RowMenu items={folderItems}>
                <button type="button" data-project-link-folder="" onClick={openFromGrip} className="-mx-1 cursor-pointer rounded px-1 hover:bg-accent hover:text-foreground">Link a folder…</button>
              </RowMenu>
            </span>
          )}
        </p>
      </div>
      {/* The projects inside it, rows of their own kind, before its own tasks. */}
      <SubProjects id={id} onOpen={(one) => onOpen('project', one)} />
      {/* Its folder's notes beside its tasks; on the board they are carried onto its columns from there instead. */}
      {folder && !board && <FolderNotes folder={folder} onOpen={onOpen} />}
      {/* The first project: how it differs from a folder, once, where it was made. */}
      <div data-project-hint="" className="mt-2 -mb-2 empty:hidden @max-[46rem]/head:hidden" style={{ marginInline: 'calc(var(--list-edge) - var(--list-ink))' }}><OnceHint name="projects-folders" when plain /></div>
    </div>
  )
}

/** A project's sub-projects, in an island under its head: each its mark, its name and what is open in it. */
function SubProjects({ id, onOpen }: { id: string; onOpen: (id: string) => void }): React.JSX.Element | null {
  const all = useProjects()
  const subs = all.filter((one) => one.parent === id && !one.archived)
  const [naming, setNaming] = useState<string | null>(null)
  // "New sub-project": named in place on its row, as Finder names a new folder.
  useEffect(() => {
    const name = (event: Event): void => setNaming((event as CustomEvent<{ id: string }>).detail.id)
    window.addEventListener('haligtree:project-name', name)
    return () => window.removeEventListener('haligtree:project-name', name)
  }, [])
  if (!subs.length) return null
  const rename = (one: Project, words: string | null): void => {
    setNaming(null)
    const next = words?.trim()
    if (!next || next === one.name) return
    const was = one.name
    void undoably(projects.set(one.id, { name: next }), () => void projects.set(one.id, { name: was }))
  }
  return (
    // Marked data-sub-projects, so a new one is named here and not in the sidebar (side-projects.tsx).
    <div data-sub-projects="" className="-mx-[calc(var(--list-ink)-var(--list-edge))] mt-5">
      <Island>
        {subs.map((one) => naming === one.id ? (
          <div key={one.id} className="flex items-center gap-2.5 py-2 pr-3 pl-[calc(var(--list-ink)-var(--list-edge)-1px)]">
            <ProjectMark project={one} className="size-4" />
            <NameInPlace initial={one.name} data-sub-project-name={one.id} label="Sub-project name" placeholder="Name the sub-project" onDone={(words) => rename(one, words)}
              className="min-w-0 flex-1 rounded-[4px] bg-background px-1 text-control text-foreground outline-none ring-2 ring-ring/45" />
          </div>
        ) : (
          <RowMenu key={one.id} items={() => projectMenu([one], all, { onRename: () => setNaming(one.id), onIcon: () => onOpen(one.id) })}>
            <button type="button" data-sub-project={one.id} data-project-drop={one.id} data-folder-name={one.name} onClick={() => (chime('page'), onOpen(one.id))}
              className="group/sub flex w-full cursor-pointer items-center gap-2.5 py-2 pr-3 pl-[calc(var(--list-ink)-var(--list-edge)-1px)] text-left mf-drop-place hover:bg-accent/60">
              <ProjectMark project={one} className="size-4" />
              <span className="min-w-0 flex-1 truncate text-control text-foreground">{one.name}</span>
              <span className="shrink-0 text-meta text-muted-foreground tabular-nums">{projectSaid(one)}</span>
              <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground/70" />
            </button>
          </RowMenu>
        ))}
      </Island>
    </div>
  )
}

/**
 * A group's heading in a project's list: a press folds it (kept on the group), F2 or its menu renames it in place, and
 * its menu lets its tasks out of it (⇧⌘G).
 */
export function GroupHeading({ id, name, count, folded, naming, fresh = false, members, onNaming }: { id: string; name: string; count: number; folded: boolean; naming: boolean
  /** Just made by ⌘G or a drop: its first name is no step of its own, so ⌘Z takes back the group itself. */
  fresh?: boolean; members: string[]; onNaming: (on: boolean) => void }): React.JSX.Element {
  const rename = (words: string | null): void => {
    onNaming(false)
    const next = words?.trim()
    if (!next || next === name) return
    chime('tap')
    if (fresh) return void projects.set(id, { name: next })
    sayNow(projects.set(id, { name: next }), `Renamed the group ${next}`, () => void projects.set(id, { name }))
  }
  return (
    <RowMenu items={() => [
      { label: folded ? 'Unfold' : 'Fold', run: () => (chime(folded ? 'slide' : 'fold'), void projects.set(id, { folded: !folded })) },
      { label: 'Rename…', keys: 'F2', run: () => onNaming(true) },
      'separator',
      { label: `Take ${count === 1 ? 'its task' : `its ${num(count)} tasks`} out of the group`, hint: 'They stay in the project; the group goes', keys: '⇧⌘G', run: () => void ungroupTasks(members) }
    ]}>
      <h2 data-task-group={id} className="list-ink mt-6 mb-1 border-b pb-1.5 text-meta font-medium text-muted-foreground">
        {naming ? (
          <NameInPlace initial={name} data-task-group-name={id} label="Group name" placeholder="Name the group" onDone={rename}
            className="w-full rounded-md bg-accent/60 px-1 text-meta font-medium text-foreground outline-none ring-1 ring-ring/40" />
        ) : (
          <button type="button" data-task-group-fold={id} aria-expanded={!folded} onClick={() => (chime(folded ? 'slide' : 'fold'), void projects.set(id, { folded: !folded }))}
            onKeyDown={(event) => event.key === 'F2' && (event.preventDefault(), onNaming(true))}
            className="mf-hit relative flex w-full cursor-pointer items-center gap-1 text-left">
            {name} <span className="font-normal"><Rolling text={count} /></span>
            <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${folded ? '' : 'rotate-90'}`} style={{ transitionTimingFunction: EASING }} />
          </button>
        )}
      </h2>
    </RowMenu>
  )
}

/** A section's heading in a project's list: its name and count, renamed in place, its menu on a right click or ⋯. */
export function SectionHeading({ section, all, count }: { section: TaskSection | undefined; all: TaskSection[]; count: number }): React.JSX.Element | null {
  const [naming, setNaming] = useSectionNaming(section?.id)
  if (!section) return null
  return (
    <RowMenu items={() => sectionMenu(section, all, () => setNaming(true))}>
      <h2 data-row-part={`tsection:${section.id}`} data-task-section={section.id}
        className={`group/section list-ink mt-6 mb-1 flex items-center gap-1 border-b pb-1.5 text-meta font-medium text-foreground ${DROP_LIT} data-[drop-hot]:rounded-md data-[drop-hot]:border-transparent`}>
        {naming ? (
          <NameInPlace initial={section.name} data-task-section-name={section.id} label="Section name" placeholder="Name the section"
            onDone={(words) => (setNaming(false), renameSection(section, words))}
            className="w-full rounded-md bg-accent/60 px-1 text-meta font-medium text-foreground outline-none ring-1 ring-ring/40" />
        ) : (
          <>
            <button type="button" data-task-section-title={section.id} onDoubleClick={() => setNaming(true)} onKeyDown={(event) => event.key === 'F2' && (event.preventDefault(), setNaming(true))}
              className="min-w-0 cursor-pointer truncate text-left">
              {section.name} <span className="font-normal text-muted-foreground"><Rolling text={count} /></span>
            </button>
            <Tip label="More">
              <button type="button" data-task-section-more={section.id} aria-label={`${section.name} menu`} onClick={openFromGrip}
                className="-my-1 ml-auto flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/section:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100">
                <MoreHorizontal className="size-4" />
              </button>
            </Tip>
          </>
        )}
      </h2>
    </RowMenu>
  )
}

/** Its working folder's notes, quiet in an island under the head: each its name and when it was last changed. */
function FolderNotes({ folder, onOpen }: { folder: { id: string; name: string }; onOpen: (type: string, id: string) => void }): React.JSX.Element | null {
  const notes = useFolderNotes(folder.id)
  const [all, setAll] = useState(false)
  if (!notes.length) return null
  const shown = all ? notes : notes.slice(0, 6)
  return (
    <div data-folder-notes={folder.id} className="-mx-[calc(var(--list-ink)-var(--list-edge))] mt-5">
      <Island title={`Notes in ${folder.name}`}>
        {shown.map((one) => (
          <button key={one.id} type="button" data-folder-note={one.id} onClick={() => openNote(one.type, one.id, onOpen)}
            className="flex w-full cursor-pointer items-center gap-2.5 py-2 pr-3 pl-[calc(var(--list-ink)-var(--list-edge)-1px)] text-left transition-colors duration-80 hover:bg-accent/60">
            <Sign type={one.type} kind={one.kind} className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-control text-foreground">{one.title || 'New note'}</span>
            <span className="shrink-0 text-meta text-muted-foreground tabular-nums">{whenInLine(one.at)}</span>
          </button>
        ))}
        {notes.length > shown.length && (
          <button type="button" data-folder-notes-all="" onClick={() => (chime('slide'), setAll(true))}
            className="flex w-full cursor-pointer items-center py-2 pr-3 pl-[calc(var(--list-ink)-var(--list-edge)-1px)] text-left text-control text-muted-foreground hover:bg-accent/60 hover:text-foreground">
            Show all {num(notes.length)}
          </button>
        )}
      </Island>
    </div>
  )
}
