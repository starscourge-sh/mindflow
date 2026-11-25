import { haligtree } from './haligtree'

/**
 * The one "What" note: a page of the few things you must remember, one key away (⌥⌘W, lib/shortcuts.ts). The first
 * press makes it, a page in Writing called "What", pinned in the sidebar; after that the same page opens, and if it
 * went to the Bin or was deleted, a new one is made. Its id is kept in Settings (`whatNote`).
 */
export async function whatNote(): Promise<{ id: string; made: boolean }> {
  const kept = (await haligtree.settings()).whatNote
  const there = kept ? await haligtree.item(kept) : null
  if (kept && there && !(there as { binnedAt?: string | null }).binnedAt) return { id: kept, made: false }
  const id = await haligtree.newArticle()
  await haligtree.saveItem(id, { title: 'What' })
  await haligtree.pin('nuggets', id, true)
  await haligtree.setSettings({ whatNote: id })
  return { id, made: true }
}
