/**
 * What a project is, and how deep they go: pure, so the windows read it too (lib/projects.ts) without pulling the main
 * process into their bundle. Kept by src/main/projects.ts.
 */

export const LIST = 'projects'
export const GROUPS = 'task-groups'
/** A project's sections (Todoist's): rows of note_groups under the project, ordered in note_order under this list; a task names its own in `task_section`. */
export const SECTIONS = 'task-sections'
/**
 * How deep projects go: a project and the sub-projects inside it, one level and no more (the owner, 25 Nov: "should i have
 * projects in projects?"). A deeper tree of tasks reads as a filing system, not a list of things to finish.
 */
export const PROJECT_DEPTH = 2
/** Said wherever a project would go deeper than that. */
export const TOO_DEEP = 'A sub-project can’t hold projects of its own'

export type Project = {
  id: string; name: string; icon: string | null; color: string | null; parent: string | null; starred: number; archived: number; folded: number
  /** Its own open tasks (not its projects'), out of the Bin. */
  open: number
  /** Its own tasks in Maybe (not counted as open). */
  maybe: number
  /** Its own tasks done. */
  done: number
  /** Its own tasks in the Bin: said when nothing else is there, so a project with only those never reads as unused. */
  dropped: number
  /** Its working folder (a Writing folder), whose notes its page shows; null for none. */
  folder: string | null
  /** The tag it gathers, bare ("health"): every open task in no project carrying it files itself here. Null: none. */
  gathers: string | null
}
export type TaskGroup = { id: string; name: string; project: string | null; folded: number }
export type TaskSection = { id: string; name: string; project: string }
/** Where a task stood in a project's sections, for Undo: its section and its place. */
export type SectionWas = { id: string; section: string | null; sortOrder: number | null; status?: string }

/** Where a task was, for Undo: its project and its group. */
export type Was = { id: string; project: string | null; group: string | null; section?: string | null }
/** A note of the project's folder put on its board: its column (a section; null: "No section"). */
export type BoardNote = { id: string; type: string; section: string | null }
