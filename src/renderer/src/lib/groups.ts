import { useEffect, useMemo, useState } from 'react'
import { call, unloaded, useLive } from '@/lib/haligtree'
import type { Layout } from '@/lib/group-layout'

/**
 * The main process's `groups:` channels, typed: a kept list's groups, each
 * with its notes in order, and the few things done to one.
 */

/** The name Gems' own groups are kept under, the list's stored name ('nugget', from before gems were notes); Questions' is 'question', Writing's 'writing'. */
export const GEM_LIST = 'nugget'

export type NoteGroup = { id: string; name: string; icon: string | null; color: string | null; folded: number; members: string[]; /** The group a subgroup sits in. */ parent: string | null; /** 1: a folder, a place that opens; 0: a group, a panel of notes in the list it is in. */ folder: number }
type Separated = { group: Record<string, string | number | null>; ids: string[]; subs?: string[]; position?: number | null }

export const groups = {
  list: (list: string) => call<NoteGroup[]>('groups', list),
  arrange: (list: string, layout: Layout) => call<boolean>('groups:arrange', list, layout),
  set: (id: string, patch: { name?: string; icon?: string | null; color?: string | null; folded?: boolean; folder?: boolean; ifName?: string }) => call<boolean>('groups:set', id, patch),
  separate: (id: string) => call<Separated | null>('groups:separate', id),
  restore: (was: Separated) => call<boolean>('groups:restore', was),
  holds: (id: string) => call<{ notes: { type: string; id: string }[]; groups: string[] }>('groups:holds', id),
  links: (id: string | string[]) => call<string[]>('groups:links', id),
  clone: (list: string, ids: string[]) => call<string[]>('groups:clone', list, ids),
  unclone: (ids: string[]) => call<boolean>('groups:unclone', ids),
  note: (id: string | null) => call<string | null>('groups:note', id),
  make: (list: string, name: string, parent: string | null = null, folder = true) => call<string>('groups:make', list, name, parent, folder),
  remove: (id: string) => call<boolean>('groups:delete', id),
  /** `list`: whose group a note leaves when taken out of every one (`group` null): Writing's, or Gems' ('nugget'). */
  place: (moves: { id: string; group: string | null; order?: number | null }[], list?: string) => call<{ id: string; group: string | null; order: number | null }[]>('groups:place', moves, list),
  nest: (id: string, parent: string | null) => call<boolean>('groups:nest', id, parent)
}

// Opened cold (the window coming up), a read starts on what it last said in this book, kept on disk, so the sidebar's
// folders are drawn from the first frame, in their order, instead of pushing the rows under them down a beat later
// (qa/no-flash.mjs). Kept per book, so another book's folders never show.
export function useKept<T>(name: string, read: () => Promise<T>, initial: T, deps: unknown[]): T {
  const key = useMemo(() => {
    try {
      return `kept:${window.api.book()}:${name}:${JSON.stringify(deps)}`
    } catch {
      return null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, ...deps])
  const [kept] = useState(() => {
    try {
      return key ? (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) : null
    } catch {
      return null
    }
  })
  const value = useLive(read, kept ?? initial, deps, undefined, name)
  useEffect(() => {
    if (!key || unloaded(value)) return
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Drawn a beat later next time, at worst.
    }
  }, [key, value])
  return value
}
/** Kept by name, so a page opened again starts on its groups, not on a plain list that sorts itself a beat later. */
export const useGroups = (list: string): NoteGroup[] => useKept('groups', () => groups.list(list), [] as NoteGroup[], [list])
/** A folder, not a group: older kept copies (before the column) count as folders. */
export const isFolder = (group: Pick<NoteGroup, 'folder'> | undefined): boolean => !!group && group.folder !== 0

/** The colours a group can take: the editor's own, light and dark. */
export const GROUP_COLORS = ['gray', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const
export const tintOf = (color: string | null | undefined): string | undefined => (color ? `var(--tt-color-text-${color})` : undefined)
