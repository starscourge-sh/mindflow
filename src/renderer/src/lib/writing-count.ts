import type { Folder } from './folders'

/**
 * What Writing's count in the sidebar counts: its loose notes, and the notes kept in its folders, each once. Its
 * folders count everything they hold (side-folder-section.tsx `deepCount`), so Writing counting its pages alone said 4
 * over folders holding 6 once an import kept notes in one. Folders put away, and all inside them, count nothing.
 */
export function writingHolds(pages: number, all: Pick<Folder, 'archived' | 'notes'>[]): number {
  return all.reduce((sum, one) => sum + (one.archived ? 0 : one.notes), pages)
}
