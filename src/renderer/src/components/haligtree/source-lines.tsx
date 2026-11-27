import { moveToBin } from '@/lib/to-bin'
import { chime } from '@/lib/sound'
import { sources, type SourceField } from '@/lib/sources'
import { copyLink } from './row-menu'
import { askSure, toast } from './ui'
import { plural } from '../../../../main/dates'

// Kept out of avatar.tsx, which much of the app loads early (ui.tsx and capture-links.tsx import it): these reach the
// Bin, the menus and the notices, which import ui.tsx and capture-links.tsx back, a loop of modules loaded at start.
// A person's menu loads this file only when one of its lines is chosen.

/**
 * A person's or a source's way to the Bin, as every kind's menu has one: their notes go (asked first when there
 * are several), and their page with them; one Undo brings back both. A page with no notes simply goes, with Undo.
 */
export async function binSource(field: SourceField, name: string): Promise<void> {
  const page = await sources.page(field, name)
  const items = page?.items ?? []
  if (!items.length) {
    const undo = await sources.dropAll([{ field, name }])
    chime('off')
    toast(`Removed ${name}’s page`, undo)
    return
  }
  if (items.length > 1 && !(await askSure(`Move everything from ${name} to the Bin?`, `Their ${plural(items.length, 'note')} go to the Bin, and their page with them. Undo, or the Bin, brings them back.`, 'Move to the Bin', { danger: true }))) return
  const undoPage = await sources.dropAll([{ field, name }])
  await moveToBin(items.map((one) => ({ type: one.type, id: one.id, status: one.status ?? undefined })), undoPage)
}

/** A person's or a source's link, as "Copy link" says it on every kind: paste it into any note to link to their page. */
export const copySourceLink = (field: SourceField, name: string): void => copyLink(`${field === 'attribution' ? 'person' : 'medium'}:${name}`, name)
