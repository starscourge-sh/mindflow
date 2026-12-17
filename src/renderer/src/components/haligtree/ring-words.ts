import { useEffect } from 'react'
import { chime } from '@/lib/sound'
import type { RingWords } from '../../../../main/goal-glance'

/** A card's ring in the notch (notch.tsx), told what it reads now: said by the card itself, so the two never disagree. */
export function useRingWords(words: RingWords | null): void {
  const said = JSON.stringify(words)
  useEffect(() => void (words && window.api.ringWords(words)), [said]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** A card's “–”: back into its ring, whether it stands in a window of its own or is open in the notch. */
export const foldThis = (): void => {
  chime('fold')
  if (document.documentElement.hasAttribute('data-notch-window')) window.api.notchPress(null)
  else window.api.pinSticky(false)
}
