import { call } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { toast } from '@/components/haligtree/ui'
import { num } from '../../../main/dates'
import { quoted } from '../../../main/clip'
import type { ArchiveList, Item, Was } from '../../../main/archive'

export type { ArchiveFolder, ArchiveList, ArchiveMarks, ArchivePerson, Item, Thing, Was } from '../../../main/archive'

/** The one Archive (main/archive.ts): what is archived, and the folders it came from. */
export const archived = (): Promise<ArchiveList> => call<ArchiveList>('archive:list')

const openArchive = { label: 'Open Archive', key: 'V', run: () => window.api.openInHome('view', 'archived') }

/** Folders archived with all they hold, said with Undo that puts back exactly what changed. */
export async function archiveFolders(ids: string[], name: string): Promise<void> {
  const was = await call<Was[]>('archive:folders', ids)
  chime('tuck')
  toast(`Archived ${ids.length === 1 ? name : `${num(ids.length)} folders`}, with all ${ids.length === 1 ? 'it holds' : 'they hold'}: only in Archive now`, () => void call('archive:restore', was).then(() => chime('undo')), 'success', openArchive)
}

/**
 * Back from the Archive, where each came from, its folder with it, with Undo (⌘Z takes the newest toast's Undo). The one
 * way anything leaves the Archive: “Bring back” on every menu, button and ⌘K, and `archive(…, false)` too. `quiet`: no
 * sound or notice (an Undo of archiving); `onUndo`: what the place it was done from puts back as well.
 */
export async function bringBack(items: Item[], said: string, { quiet = false, onUndo }: { quiet?: boolean; onUndo?: () => void } = {}): Promise<void> {
  const was = await call<Was[]>('archive:back', items)
  if (!was.length || quiet) return
  chime('unshelve')
  toast(`Brought back: ${said}`, () => void call('archive:restore', was).then(() => (chime('shelve'), onUndo?.())))
}

/**
 * “Bring back”, on an archived note's every menu (its “…”, its place chip, its details, ⌘K): what the Archive's own
 * button does, back where it came from, its folder with it. An archived note is put away: this and the Bin are what it
 * is offered, with reading it (the owner, 19 Dec: "why am i getting such options on an archived item?").
 */
export const bringBackLine = (table: 'captures' | 'nuggets', id: string, title?: string): { id: string; label: string; hint: string; run: () => void } =>
  ({ id: 'back', label: 'Bring back', hint: 'Back where it came from', run: () => void bringBack([{ kind: 'thing', table, id }], title?.trim() ? quoted(title, 48) : 'this note') })
