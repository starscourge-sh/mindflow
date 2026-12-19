import { call, isNote, type AnyKept } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { refuse, toast } from './ui'

/**
 * A gem or a study card, one click either way and nothing lost. A gem is a note marked to remember (kept things, 19
 * Dec): it comes back in the Feed, Home and hints and lives in Gems, and may be tested too. "Study only" takes the mark
 * off and asks it as a card; "Keep as a gem" marks the card's note (a card made in Review is given one, taken back on
 * Undo). A card a note's own "question :: answer" line keeps cannot move: the note owns it.
 */
export const canMoveTier = (item: AnyKept): boolean => (isNote(item) ? item.kind !== 'question' : item.tier === 'card' && !item.lineOf)

/** Kept as a gem now: a note marked to remember, or a card whose note is. */
export const isGemNow = (item: AnyKept): boolean => (isNote(item) ? !!item.rememberedAt : !!item.gem)

/** The row-menu line that moves it: "Keep as a gem" for a study card, "Study only" for a tested gem. */
export const tierItem = (item: AnyKept, then?: () => void): { label: string; hint: string; run: () => void } | null =>
  canMoveTier(item)
    ? !isGemNow(item)
      ? { label: 'Keep as a gem', hint: 'In Gems, the Feed and Home too, and still in Review', run: () => moveTier(item.id, 'gem', then) }
      : { label: 'Study only', hint: 'In Review only: out of Gems, the Feed and Home', run: () => moveTier(item.id, 'card', then) }
    : null

/** Moved, said, and taken back with Undo. */
export function moveTier(id: string, to: 'card' | 'gem', then?: () => void): void {
  void call<string | null>('item:tier', id, to).then((was) => {
    if (!was) return refuse('This card is kept by a line in its note')
    chime(to === 'gem' ? 'saved' : 'off')
    then?.()
    toast(to === 'gem' ? 'Kept as a gem: in Gems, the Feed and Home, and still in Review' : 'Study only: in Review, out of Gems, the Feed and Home', () =>
      void call('item:tier', id, was).then(() => chime('undo')))
  })
}
