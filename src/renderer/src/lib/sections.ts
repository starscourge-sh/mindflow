import { useEffect, useState } from 'react'
import { deleteSection, moveSection, takeSectionName, type TaskSection } from '@/lib/projects'
import type { RowItem } from '@/components/haligtree/row-menu'
import { folders, type FolderItem } from '@/lib/folders'
import { useLive } from '@/lib/haligtree'
import { canSplit, openAside } from '@/lib/split'
import { chime } from '@/lib/sound'

/**
 * A project's sections as its page shows them (projects-view.tsx's headings, project-board.tsx's columns): the one menu
 * both have, the name typed in place as one is made, and List or Board, kept for each project.
 */

/** A section named in place as it is made: taken by the heading or column that draws it, and by F2 or its menu after. */
export function useSectionNaming(id: string | undefined): [boolean, (on: boolean) => void] {
  const [naming, setNaming] = useState(() => !!id && takeSectionName(id))
  useEffect(() => {
    const name = (event: Event): void => {
      if (id && (event as CustomEvent<{ id: string }>).detail.id === id && takeSectionName(id)) setNaming(true)
    }
    window.addEventListener('haligtree:section-name', name)
    return () => window.removeEventListener('haligtree:section-name', name)
  }, [id])
  return [naming, setNaming]
}

/** A section's one menu, on its heading in the list and its column on the board. */
export const sectionMenu = (section: TaskSection, all: TaskSection[], onRename: () => void, extra: RowItem[] = []): RowItem[] => {
  const mine = all.filter((one) => one.project === section.project)
  const at = mine.findIndex((one) => one.id === section.id)
  return [
    ...extra,
    { label: 'Rename…', keys: 'F2', run: onRename },
    'separator',
    at > 0 && { label: 'Move up', hint: 'Left, on the board', run: () => moveSection(all, section, -1) },
    at < mine.length - 1 && { label: 'Move down', hint: 'Right, on the board', run: () => moveSection(all, section, 1) },
    'separator',
    { label: 'Delete section', hint: 'Its tasks stay in the project, in no section; Undo brings it back', danger: true, run: () => deleteSection(section) }
  ]
}

const readLook = (id: string): 'list' | 'board' => {
  try {
    return localStorage.getItem(`project.look.${id}`) === 'board' ? 'board' : 'list'
  } catch {
    return 'list'
  }
}
/** List or Board, kept for each project. */
export function useProjectLook(id: string): ['list' | 'board', (look: 'list' | 'board') => void] {
  const [look, setLook] = useState(() => ({ id, look: readLook(id) }))
  const now = look.id === id ? look.look : readLook(id)
  const set = (next: 'list' | 'board'): void => {
    setLook({ id, look: next })
    try {
      localStorage.setItem(`project.look.${id}`, next)
    } catch {
      // Not kept: fine.
    }
  }
  return [now, set]
}

/** A folder's notes and pages, newest first: what a project's page shows of its working folder. */
export function useFolderNotes(folder: string | null | undefined): FolderItem[] {
  const items = useLive(() => (folder ? folders.items(folder) : Promise.resolve([] as FolderItem[])), [] as FolderItem[], [folder], undefined, `folders:items:${folder ?? ''}`)
  return items.filter((one) => !one.archived && (one.type === 'capture' || one.type === 'article')).sort((a, b) => b.at.localeCompare(a.at))
}
/** Opened beside the page, as a note opens from any list; on its own where there is no room to split. */
export const openNote = (type: string, id: string, onOpen?: (type: string, id: string) => void): void => (chime('open'), canSplit() ? openAside(type, id) : onOpen?.(type, id))

