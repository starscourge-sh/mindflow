import { leaveFading } from '@/lib/room'
import { call, haligtree, landing, liveNow, useLive, type Landing, type Task } from '@/lib/haligtree'
import { useKept } from '@/lib/groups'
import { chime } from '@/lib/sound'
import { num } from '../../../main/dates'
import { news, quietly, refuse, sayNow, toast } from '@/components/haligtree/ui'
import type { BoardNote, Project, SectionWas, TaskGroup, TaskSection, Was } from '../../../main/project-shapes'
import type { Folder } from '@/lib/folders'

export type { BoardNote, Project, SectionWas, TaskGroup, TaskSection } from '../../../main/project-shapes'
export { PROJECT_DEPTH, TOO_DEEP } from '../../../main/project-shapes'

/**
 * Projects, where tasks live (src/main/projects.ts), as Todoist keeps them. Every way of moving a task into one (its
 * menu, right-click on several, ⇧⌘M, ⌘K, quick capture, a drag onto a project) ends in `moveToProject`, so each says
 * the same notice, plays the same sound and is undone the same way.
 */

type Removed = { row: Record<string, string | number | null>; was: Was[]; subs: string[] }
/** What a merge gives back for its Undo: the project as it was, its tasks and what it held. */
type Merged = { row: Record<string, string | number | null>; tasks: string[]; kept: string[] }
type NoteWas = { type: string; section: string | null; position: number }
type SectionGone = { row: Record<string, string | null>; order: string[]; tasks: string[] }
type Ungrouped ={ was: Was[]; gone: Record<string, string | number | null>[] }

export const projects = {
  list: () => call<Project[]>('projects'),
  /** How many projects the one-time lift moved up a level, said once: 0 after that. */
  lifted: () => call<number>('projects:lifted'),
  make: (name: string, parent: string | null = null) => call<string>('projects:make', name, parent),
  file: (ids: string[], project: string | null) => call<Was[]>('projects:file', ids, project),
  unfile: (was: Was[]) => call<void>('projects:unfile', was),
  set: (id: string, patch: { name?: string; icon?: string | null; color?: string | null; starred?: boolean; archived?: boolean; folded?: boolean; folder?: string | null; gathers?: string | null }) => call<boolean>('projects:set', id, patch),
  /** Open tasks carrying the tag outside the project; all of them moved in; gathering begun (the loose ones filed at once). */
  tagged: (id: string, tag: string) => call<number>('projects:tagged', id, tag),
  gather: (id: string, tag: string) => call<Was[]>('projects:gather', id, tag),
  gatherOn: (id: string, tag: string) => call<Was[]>('projects:gather-on', id, tag),
  nest: (id: string, parent: string | null) => call<true | string>('projects:nest', id, parent),
  place: (id: string, target: string, after: boolean) => call<{ ids: string[]; parent: string | null } | string | null>('projects:place', id, target, after),
  arrange: (id: string, was: { ids: string[]; parent: string | null }) => call<boolean>('projects:arrange', id, was),
  remove: (id: string) => call<Removed | null>('projects:remove', id),
  restore: (was: Removed) => call<boolean>('projects:restore', was),
  /** One project into another, everything it holds with it; null when either is gone. */
  merge: (id: string, into: string) => call<Merged | null>('projects:merge', id, into),
  unmerge: (back: Merged) => call<boolean>('projects:unmerge', back),
  groups: () => call<TaskGroup[]>('projects:groups'),
  group: (ids: string[], name: string) => call<{ id: string; was: Was[] }>('projects:group', ids, name),
  join: (ids: string[], group: string) => call<Was[]>('projects:join', ids, group),
  ungroup: (ids: string[]) => call<Ungrouped>('projects:ungroup', ids),
  regroup: (was: Ungrouped) => call<boolean>('projects:regroup', was),
  sections: () => call<TaskSection[]>('projects:sections'),
  makeSection: (project: string, name: string) => call<string>('projects:section-make', project, name),
  orderSections: (project: string, ids: string[]) => call<string[]>('projects:section-order', project, ids),
  removeSection: (id: string) => call<SectionGone | null>('projects:section-remove', id),
  restoreSection: (back: SectionGone) => call<boolean>('projects:section-restore', back),
  /** Into a section (null: none), each task of the project at its place in `order`; gives back what Undo needs. */
  putInSection: (ids: string[], section: string | null, order: string[] = []) => call<SectionWas[]>('projects:section-put', ids, section, order),
  unputSection: (was: SectionWas[]) => call<boolean>('projects:section-unput', was),
  boardNotes: (project: string) => call<BoardNote[]>('projects:board-notes', project),
  putNote: (project: string, item: string, type: string, section: string | null) => call<NoteWas | null>('projects:board-note-put', project, item, type, section),
  noteBack: (project: string, item: string, was: NoteWas | null) => call<boolean>('projects:board-note-back', project, item, was),
  moved: () => call<{ tasks: number; projects: number } | null>('projects:moved'),
  unmove: () => call<number>('projects:unmove')
}

/** Every project, drawn from the first frame from what it last said (as the sidebar's folders are). */
export const useProjects = (): Project[] => useKept('projects', projects.list, [] as Project[], [])
export const useTaskSections = (): TaskSection[] => useLive(projects.sections, [] as TaskSection[], [], undefined, 'projects:sections')
export const useTaskGroups =(): TaskGroup[] => useLive(projects.groups, [] as TaskGroup[], [], undefined, 'projects:groups')

/** Projects read as folders are, so the one picker and quick capture's ">name" match them the same way (lib/folders.ts `matchFolders`). */
export const asFolders = (all: Project[]): Folder[] => all.map((one) => ({ ...one, pages: 0, gems: 0, notes: 0, tasks: one.open, hidden: 0, used: 0, lastUsed: null, edited: null, cover: null, front: null, side: 'writing' as const }))

/** A project's path, outermost first. */
export function projectPath(all: Project[], id: string | null): Project[] {
  const byId = new Map(all.map((one) => [one.id, one]))
  const path: Project[] = []
  for (let at = id ? byId.get(id) : undefined, steps = 0; at && steps < 12; at = at.parent ? byId.get(at.parent) : undefined, steps++) path.unshift(at)
  return path
}

/** Open tasks in a project and every project inside it. */
export const openIn = (all: Project[], id: string): number => all.reduce((sum, one) => sum + (one.id === id ? one.open : one.parent === id ? openIn(all, one.id) : 0), 0)

const said = (n: number): string => (n === 1 ? 'the task' : `${num(n)} tasks`)

/** These tasks moved into a project (null: out of every project), with the notice, sound and Undo every move has. */
/**
 * Tasks moved into `project` as every task list shows them, for `landing`: in it from the frame they are let go, out of
 * the old one's groups and sections (main/projects.ts `putTasks`), their light subtasks with them.
 */
const tasksLand = (ids: string[], project: string | null): Landing[] => {
  const moving = new Set(ids)
  const move = (list: Task[] | null): Task[] | null => list && list.map((one) => (moving.has(one.id) || (one.stepOf && moving.has(one.stepOf) && one.projectId) ? { ...one, projectId: project, taskGroup: null, taskSection: null } : one))
  return [[haligtree.tasks, move], [haligtree.tasksWithHidden, move], ['everything-tasks', move]]
}

export async function moveToProject(ids: string[], project: { id: string; name: string } | null, { away = false }: { /** From quick capture as it goes: said in the main window too. */ away?: boolean } = {}): Promise<void> {
  if (!ids.length) return
  // Where it leaves (a project's page), its row fades as the rows after it close up (room.ts `leaveFading`).
  leaveFading(ids)
  const was = await landing(tasksLand(ids, project?.id ?? null), () => projects.file(ids, project?.id ?? null), (was) => was.some((one) => one.project !== (project?.id ?? null))).catch((error: unknown) => {
    refuse(`Not moved: ${error instanceof Error ? error.message : String(error)}`)
    return null
  })
  if (!was) return
  const moved = was.filter((one) => one.project !== (project?.id ?? null))
  if (!moved.length) return refuse(project ? `Already in ${project.name}` : 'Already in no project')
  chime(project ? 'gather' : 'separate')
  // Out of a project, the project named: "Taken out of “work”", one notice whichever way it was asked (the owner, 30 Nov).
  const from = project ? [] : [...new Set(moved.map((one) => one.project))]
  const fromName = from.length === 1 ? (liveNow<Project[]>('projects') ?? (await projects.list())).find((one) => one.id === from[0])?.name : undefined
  const text = project ? `Moved ${said(moved.length)} to ${project.name}` : fromName ? `${moved.length === 1 ? 'Taken' : `Took ${num(moved.length)}`} out of “${fromName}”` : `Took ${said(moved.length)} out of ${moved.length === 1 ? 'its project' : 'their projects'}`
  toast(text, () => void projects.unfile(was).then(() => chime(project ? 'separate' : 'gather')))
  if (away) window.api.sayInHome({ text, moved: was, undo: [], open: null })
}

/** A new project named `name` (in `parent`), these tasks moved into it: one step, one notice, one Undo for both. */
export async function moveToNewProject(ids: string[], name: string, parent: string | null = null): Promise<string> {
  const id = await projects.make(name, parent)
  chime('promote')
  if (!ids.length) {
    toast(`Made the project ${name}`, () => void projects.remove(id))
    return id
  }
  leaveFading(ids)
  const was = await landing(tasksLand(ids, id), () => projects.file(ids, id))
  toast(`Moved ${said(ids.length)} to the new project ${name}`, () => void projects.unfile(was).then(() => projects.remove(id)))
  return id
}

/** Asks the one picker (folder-picker.tsx) to open for these tasks: "Move to project…". */
export const askProject = (ids: string[], at?: Element | null): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: ids.map((id) => ({ type: 'task', id })), at } }))
/** The picker asked to move a project into another (its "Move to…"). */
/** "Merge into…": the one picker, its projects the places this one can be merged into. */
export const askMergeFor = (project: Project, at?: Element | null): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: [], merging: project, at } }))
export const askProjectFor = (project: Project, at?: Element | null): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: [], movingProject: project, at } }))

/** A new project (in `parent`, opened to show it), named in place where it appears, as Finder names a new folder; ⌘Z takes it back. */
export async function newProjectHere(parent: string | null = null): Promise<void> {
  if (parent) void projects.set(parent, { folded: false })
  const id = await projects.make('New project', parent)
  chime('promote')
  quietly(() => void projects.remove(id))
  window.dispatchEvent(new CustomEvent('haligtree:project-name', { detail: { id } }))
}

/** Picked tasks gathered in a new group (⌘G, or a task dropped on a task), named in place on its heading. */
export async function groupTasks(ids: string[]): Promise<string | null> {
  if (ids.length < 2) return (refuse('Pick two tasks or more to group them'), null)
  const made = await projects.group(ids, 'New group')
  chime('gather')
  toast(`Grouped ${said(ids.length)}`, () => void projects.ungroup(ids).then(() => chime('separate')))
  window.dispatchEvent(new CustomEvent('haligtree:task-group-name', { detail: { id: made.id } }))
  return made.id
}

/** A task dropped on one in a group: into that group, said with Undo. */
export async function joinGroup(ids: string[], group: TaskGroup): Promise<void> {
  const was = await projects.join(ids, group.id)
  if (!was.length) return refuse('That group is gone')
  chime('gather')
  toast(`Moved ${said(ids.length)} into ${group.name}`, () => void projects.unfile(was).then(() => chime('separate')))
}

/** Picked tasks out of their groups (⇧⌘G); a group left empty goes, and Undo brings it back. */
export async function ungroupTasks(ids: string[]): Promise<void> {
  const was = await projects.ungroup(ids)
  if (!was.was.length) return refuse('None of these is in a group')
  chime('separate')
  toast(`Took ${said(was.was.length)} out of ${was.was.length === 1 ? 'its group' : 'their groups'}`, () => void projects.regroup(was).then(() => chime('gather')))
}

/** The one-time move of tasks out of folders into projects, said once with Undo (projects.ts `moveTasksToProjects`). */
export async function sayProjectMove(onShow: () => void): Promise<void> {
  const said_ = await projects.moved()
  if (!said_?.tasks) return
  news(`Tasks live in projects now: ${said_.tasks === 1 ? 'the task' : `${num(said_.tasks)} tasks`} kept in folders moved into ${said_.projects === 1 ? 'a project' : `${num(said_.projects)} projects`} of the same name. Nothing was lost.`,
    () => void projects.unmove().then((n) => (chime('separate'), toast(`Put ${said(n)} back in their folders`))), 'info', { label: 'Show me', key: 'S', run: onShow })
}

/**
 * A project's sections, every way in (the page's "Add section", a heading's or a column's menu, the board's last
 * column) ending here: one sound, one notice, one Undo (⌘Z) for each.
 */
export async function addSection(project: string): Promise<string> {
  const id = await projects.makeSection(project, 'New section')
  chime('promote')
  // Seen being made and named where it stands: no notice, but ⌘Z takes it back.
  quietly(() => void projects.removeSection(id))
  naming = id
  fresh.add(id)
  window.dispatchEvent(new CustomEvent('haligtree:section-name', { detail: { id } }))
  return id
}
/** The section just made, named in place by whichever heading or column draws it first (it is drawn after it is made). */
let naming: string | null = null
/** Sections made and not yet named: their first name is how they are added, said as "Added", never "Renamed" (week-walk, 13 Dec). */
const fresh = new Set<string>()
export const takeSectionName = (id: string): boolean => (naming === id ? ((naming = null), true) : false)
export function renameSection(section: TaskSection, name: string | null): void {
  const next = name?.trim()
  const made = fresh.delete(section.id)
  if (!next || next === section.name) return
  chime('tap')
  const saved = projects.set(section.id, { name: next })
  if (made) toast(`Added the section ${next}`, () => void saved.then(() => projects.removeSection(section.id)))
  else toast(`Renamed the section ${next}`, () => void saved.then(() => projects.set(section.id, { name: section.name })))
}
/** A section a place along among its project's (-1: up or left). */
export function moveSection(all: TaskSection[], section: TaskSection, by: -1 | 1): void {
  const ids = all.filter((one) => one.project === section.project).map((one) => one.id)
  const at = ids.indexOf(section.id)
  const to = at + by
  if (at < 0 || to < 0 || to >= ids.length) return void chime('nope')
  const next = [...ids]
  next.splice(at, 1)
  next.splice(to, 0, section.id)
  chime('shift')
  const saved = projects.orderSections(section.project, next)
  toast(`Moved the section ${section.name}`, () => void saved.then((was) => projects.orderSections(section.project, was)))
}
/** A section deleted: its tasks stay in the project, in no section; Undo brings both back. */
export function deleteSection(section: TaskSection): void {
  chime('away')
  void projects.removeSection(section.id).then((back) => {
    if (!back) return
    const n = back.tasks.length
    toast(`Deleted the section ${section.name}${n ? `; ${n === 1 ? 'its task is' : `its ${num(n)} tasks are`} in no section now` : ''}`, () => void projects.restoreSection(back).then(() => chime('undo')))
  })
}

/** A project's working folder linked (null: let go), said with Undo; the folder and its notes are never moved. */
export function linkFolder(project: Project, folder: { id: string; name: string } | null): void {
  const was = project.folder
  chime(folder ? 'gather' : 'off')
  const saved = projects.set(project.id, { folder: folder?.id ?? null })
  sayNow(saved, folder ? `${project.name} works from the folder ${folder.name}` : `${project.name} has no folder now`, () => void projects.set(project.id, { folder: was }))
}

/**
 * A project for a folder: named after it and linked to it, then opened; where one is linked already, that one opened.
 * The folder's menu offers it (side-folder-section.tsx `folderMenu`, through `folderProjectItem`).
 */
export async function projectForFolder(folder: { id: string; name: string }, open: (id: string) => void): Promise<void> {
  const have = (await projects.list()).find((one) => one.folder === folder.id)
  if (have) return (chime('page'), open(have.id))
  const id = await projects.make(folder.name, null)
  await projects.set(id, { folder: folder.id })
  chime('promote')
  toast(`Made the project ${folder.name}, working from its folder`, () => void projects.remove(id))
  open(id)
}
/** The folder menu's line for it: "Make a project for this folder", or "Open its project" once one is linked. */
export const folderProjectItem = (folder: { id: string; name: string }, all: Project[], open: (id: string) => void): { label: string; hint?: string; run: () => void } =>
  all.some((one) => one.folder === folder.id)
    ? { label: 'Open its project', run: () => void projectForFolder(folder, open) }
    : { label: 'Make a project for this folder', hint: 'Its tasks, beside these notes', run: () => void projectForFolder(folder, open) }

/**
 * A project gathers a tag (work list 278): every open task in no project that carries it files itself there, now and
 * whenever one is tagged later (src/main/projects.ts `gatherTagged`), its tag kept. Begun from the project's "…" menu,
 * said with one Undo for the setting and the tasks it took in; tasks with the tag already in other projects are
 * offered, never taken unasked: "4 tasks with #health are in other projects · Gather them".
 */
export async function gatherTag(project: Project, tag: string): Promise<void> {
  const bare = tag.trim().replace(/^#+/, '').toLowerCase()
  if (!bare) return
  const was = await projects.gatherOn(project.id, bare)
  const away = await projects.tagged(project.id, bare)
  const back = (): void => void projects.set(project.id, { gathers: project.gathers }).then(() => projects.unfile(was)).then(() => chime('separate'))
  chime('gather')
  const took = was.length ? `; took in ${said(was.length)}` : ''
  if (!away) return toast(`${project.name} gathers #${bare}${took}`, back)
  toast(`${project.name} gathers #${bare}${took}. ${away === 1 ? '1 task with it is' : `${num(away)} tasks with it are`} in other projects`, back, 'success', {
    label: 'Gather them', key: 'G',
    run: () => void projects.gather(project.id, bare).then((moved) => (chime('gather'), toast(`Moved ${said(moved.length)} with #${bare} to ${project.name}`, () => void projects.unfile(moved).then(() => chime('separate')))))
  })
}

/** Gathering stopped: the tasks it took in stay; Undo starts it again. */
export function stopGathering(project: Project): void {
  if (!project.gathers) return
  chime('off')
  sayNow(projects.set(project.id, { gathers: null }), `${project.name} no longer gathers #${project.gathers}; its tasks stay`, () => void projects.set(project.id, { gathers: project.gathers }))
}

/**
 * What a project holds, said so it never feels wrong: "12 open · 3 maybe", "3 in Maybe" (nothing to do yet, but not
 * empty), "All done" (finished, not empty), or "Nothing yet" (the owner, 30 Nov: "'no open tasks' even though it has
 * items is right but FEELS wrong").
 */
// Tasks in the Bin are said when nothing else is: "3 in the Bin", "All done · 1 in the Bin". Said "Nothing yet", a
// project whose tasks were all binned read as never used (the owner, 18 Dec: "these projects are not honestly empty").
export const projectSaid = (one: { open: number; maybe?: number; done?: number; dropped?: number }): string => {
  const binned = one.dropped ? `${num(one.dropped)} in the Bin` : ''
  return one.open ? `${num(one.open)} open${one.maybe ? ` · ${num(one.maybe)} maybe` : ''}` : one.maybe ? `${num(one.maybe)} in Maybe` : one.done ? `All done${binned ? ` · ${binned}` : ''}` : binned || 'Nothing yet'
}
