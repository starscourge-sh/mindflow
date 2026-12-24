import { tryCelebration } from '@/components/haligtree/celebrate'
import { haligtree, type Settings } from '@/lib/haligtree'
import { chime } from '@/lib/sound'

export type Cheer = Settings['goalCheer']
const OPTIONS: { id: Cheer; label: string }[] = [{ id: 'confetti', label: 'Confetti' }, { id: 'card', label: 'A small card' }, { id: 'none', label: 'Nothing' }]
/** What plays once a goal, or a checkpoint of one, is reached: chosen in Goals' Display and in Settings, one list for both. */
export const CHEERS: { id: 'goalCheer' | 'checkpointCheer'; label: string; options: typeof OPTIONS }[] = [
  { id: 'goalCheer', label: 'A goal', options: OPTIONS },
  { id: 'checkpointCheer', label: 'A checkpoint', options: OPTIONS }
]
/** Chosen, it plays once, so nobody has to reach a goal to see it. */
export function setCheer(id: 'goalCheer' | 'checkpointCheer', plays: Cheer): void {
  void haligtree.setSettings({ [id]: plays })
  if (plays === 'confetti') (chime('cheer'), void haligtree.tryConfetti())
  else if (plays === 'card') tryCelebration(id === 'goalCheer' ? 'goalMade' : 'checkpoint')
  else chime('off')
}
