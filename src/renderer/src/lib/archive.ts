import { call } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { toast } from '@/components/haligtree/ui'
import { num } from '../../../main/dates'
import type { ArchiveList, Item, Was } from '../../../main/archive'

export type { ArchiveFolder, ArchiveList, ArchivePerson, Item, Thing, Was } from '../../../main/archive'

/** The one Archive (main/archive.ts): what is archived, and the folders it came from. */
export const archived = (): Promise<ArchiveList> => call<ArchiveList>('archive:list')

const openArchive = { label: 'Open Archive', key: 'V', run: () => window.api.openInHome('view', 'archived') }

/** Folders archived with all they hold, said with Undo that puts back exactly what changed. */
export async function archiveFolders(ids: string[], name: string): Promise<void> {
  const was = await call<Was[]>('archive:folders', ids)
  chime('tuck')
  toast(`Archived ${ids.length === 1 ? name : `${num(ids.length)} folders`}, with all ${ids.length === 1 ? 'it holds' : 'they hold'}: only in Archive now`, () => void call('archive:restore', was).then(() => chime('undo')), 'success', openArchive)
}

/** Back from the Archive, where each came from, with Undo (⌘Z takes the newest toast's Undo). */
export async function bringBack(items: Item[], said: string): Promise<void> {
  const was = await call<Was[]>('archive:back', items)
  if (!was.length) return
  chime('unshelve')
  toast(`Brought back: ${said}`, () => void call('archive:restore', was).then(() => chime('shelve')))
}
