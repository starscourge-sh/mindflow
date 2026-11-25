/**
 * What a project is, and how deep they go: pure, so the windows read it too (lib/projects.ts) without pulling the main
 * process into their bundle. Kept by src/main/projects.ts.
 */

export const LIST = 'projects'
export const GROUPS = 'task-groups'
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
}
export type TaskGroup = { id: string; name: string; project: string | null; folded: number }

/** Where a task was, for Undo: its project and its group. */
export type Was = { id: string; project: string | null; group: string | null }
