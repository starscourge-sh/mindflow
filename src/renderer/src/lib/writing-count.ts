import type { Folder } from './folders'

/**
 * What Writing's count in the sidebar counts: its pages, and the notes and gems kept in its folders, each once. Its
 * folders count everything they hold (side-folder-section.tsx `deepCount`), so Writing counting its pages alone said 4
 * over folders holding 6 once an import kept notes in one. Folders put away, and all inside them, count nothing. Every
 * folder is Writing's (kept things, 19 Dec): a gem in one is a note there, counted once.
 */
export function writingHolds(pages: number, all: Pick<Folder, 'id' | 'parent' | 'archived' | 'notes' | 'gems'>[]): number {
  const live = all.filter((one) => !one.archived)
  const ids = new Set(live.map((one) => one.id))
  const deep = (id: string): number => live.reduce((sum, one) => sum + (one.id === id ? one.notes + one.gems : one.parent === id ? deep(one.id) : 0), 0)
  return pages + live.filter((one) => !one.parent || !ids.has(one.parent)).reduce((sum, one) => sum + deep(one.id), 0)
}
