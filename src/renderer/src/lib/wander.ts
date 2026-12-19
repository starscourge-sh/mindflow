import { haligtree } from './haligtree'
import { chime } from './sound'
import { followedLink } from './nav'
import { toast } from '@/components/haligtree/ui'

/**
 * A random note (⌥⌘J, or ⌘K's "Open a random note"): a page or a gem by chance, never one archived or in the Bin.
 * Its notice then offers the way on: "Follow a link" goes to one of the notes it links to, by chance too, and so on
 * from there; a note that links nowhere offers "Another" instead. Each step is a step of the pane, so Back retraces
 * the walk, and "How I got here" (came-by.tsx) shows it.
 */
type Open = (type: string, id: string) => void

const linksIn = (body: unknown): string[] => {
  const found: string[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const one = node as { type?: string; attrs?: { id?: string }; content?: unknown[] }
    if (one.type === 'noteLink' && one.attrs?.id) found.push(one.attrs.id)
    one.content?.forEach(walk)
  }
  try {
    walk(typeof body === 'string' ? JSON.parse(body) : body)
  } catch {
    return []
  }
  return found
}
const pickOne = <T,>(all: T[]): T | undefined => all[Math.floor(Math.random() * all.length)]
const nameOf = (item: { title?: string | null; line?: string | null }): string => (item.title?.trim() && item.title.trim() !== 'Untitled' ? item.title.trim() : item.line?.trim() || 'Untitled')

/** Where a note leads: the notes its links point at that are still there, as type and id. */
async function onwards(id: string): Promise<{ type: string; id: string; title: string }[]> {
  const item = await haligtree.item(id)
  const links = [...new Set(linksIn(item?.body))]
  const found = await Promise.all(links.slice(0, 40).map((link) => haligtree.linkTitle(link).catch(() => null)))
  return found.flatMap((one) => (one && one.id !== id && !one.private ? [{ type: one.type, id: one.id, title: one.title }] : []))
}

async function arrive(open: Open, type: string, id: string, title: string, steps: number): Promise<void> {
  chime('page')
  // A link followed from the random note is a step of "How I got here", as a click on it would be.
  if (steps) followedLink()
  open(type, id)
  // A gem's links lead on (haligtree.item reads a gem whole, a plain note not at all, so its list is empty).
  const next = await onwards(id)
  const said = steps ? `Followed a link to “${title}”` : `A random note: “${title}”`
  if (next.length) {
    toast(`${said}. It links to ${next.length === 1 ? 'one more' : `${next.length} more`}`, undefined, 'info', {
      label: 'Follow a link', key: 'F',
      run: () => { const to = pickOne(next)!; void arrive(open, to.type, to.id, to.title, steps + 1) }
    })
  } else toast(`${said}. It links nowhere${steps ? ' more' : ''}`, undefined, 'info', { label: 'Another', key: 'A', run: () => void wander(open) })
}

export async function wander(open: Open): Promise<void> {
  const notes = await window.api.captures.list()
  // Writing's notes (kept, filed) and gems (notes marked to remember, kept things): what is yours to wander through.
  const kept = notes.filter((one) => one.status !== 'discarded' && (one.status === 'filed' || !!one.rememberedAt)).map((one) => ({ id: one.id, title: one.label, archivedAt: one.archivedAt, private: one.private }))
    .filter((one) => !(one as { archivedAt?: string | null }).archivedAt && !(one as { binnedAt?: string | null }).binnedAt && !one.private)
  const one = pickOne(kept)
  if (!one) return void toast('No notes in Writing or gems yet to pick from', undefined, 'info')
  await arrive(open, 'capture', one.id, nameOf(one), 0)
}
