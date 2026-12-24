import { useEffect, useState } from 'react'

import type { FutureNote } from '../../../main/future-notes'
import { dayjs, dayKey } from '../../../main/dates'
import type { Report } from '../../../main/report-shape'
import { haligtree } from './haligtree'

/**
 * The notes you write to the next week's, month's or year's you (main/future-notes.ts), read and told of in one way by
 * everything that shows them: where they are written, and Home, where they land.
 */

/** One side of a postcard holds this much (main/future-notes.ts MOST_WORDS). */
export const CARD_MOST = 280

/**
 * The day the next report of this kind comes out (a week's on its Sunday, a month's from its second to last day, a year's
 * from 20 December): the day a note written at the end of this one lands on Home.
 */
export const arrivesOn = ({ period, to }: Pick<Report, 'period' | 'to'>): string => {
  const next = dayjs(to).add(1, 'day')
  if (period === 'month') return dayKey(next.endOf('month').subtract(1, 'day'))
  if (period === 'year') return `${next.year()}-12-20`
  return dayKey(next.add((7 - next.day()) % 7, 'day'))
}

const TOLD = 'haligtree:letters'
/** Said once a note is written, taken off, or put away: whatever shows them reads them again. */
export const lettersChanged = (): void => void window.dispatchEvent(new Event(TOLD))

/** Every one written, those put away too; null until they are read. Read again at each change, and when the window is back. */
export function useLetters(): FutureNote[] | null {
  const [all, setAll] = useState<FutureNote[] | null>(null)
  useEffect(() => {
    let live = true
    const read = (): void => void haligtree.futureNotes().then((rows) => live && setAll(rows), () => live && setAll((had) => had ?? []))
    read()
    window.addEventListener(TOLD, read)
    window.addEventListener('focus', read)
    return () => {
      live = false
      window.removeEventListener(TOLD, read)
      window.removeEventListener('focus', read)
    }
  }, [])
  return all
}
