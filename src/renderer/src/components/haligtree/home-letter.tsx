import { useEffect, useRef, useState } from 'react'

import { chime } from '@/lib/sound'
import { still } from '@/lib/motion'
import { haligtree } from '@/lib/haligtree'
import { dayjs, dayKey } from '../../../../main/dates'
import type { FutureNote } from '../../../../main/future-notes'
import { CARD_SHADOW, PlaneRun, PostcardFace, H as CARD_H, W as CARD_W, type Run } from './postcard'
import { SectionHead, toast } from './ui'

/**
 * A message you wrote to yourself (work list 71): from the day the next digest comes, the postcard you wrote at the end
 * of the last one is at the top of Home. It lands as the plane it was sent as, opens its wings, unfolds and lies down
 * flat, showing the words and the day you wrote them. Put away, it is gone from Home (kept in the book; Undo brings it
 * back). Reduce motion: it is simply there. It lands once for each postcard, the first time Home is on show.
 */

/** The postcards that have come and not been put away, the first to come first. Read again when one is put away and when the window is back. */
const useArrived = (): FutureNote[] => {
  const [all, setAll] = useState<FutureNote[]>([])
  useEffect(() => {
    let live = true
    const read = (): void => void haligtree.futureNotes().then((rows) => live && setAll(rows), () => undefined)
    read()
    window.addEventListener('haligtree:letters', read)
    window.addEventListener('focus', read)
    return () => {
      live = false
      window.removeEventListener('haligtree:letters', read)
      window.removeEventListener('focus', read)
    }
  }, [])
  const today = dayKey()
  return all.filter((one) => one.arrivesOn <= today && !one.openedAt).sort((a, b) => a.arrivesOn.localeCompare(b.arrivesOn))
}

/** The ones that have landed already this session, so coming back to Home lays the card down at once. */
const landedIds = new Set<string>()

export function HomeLetter(): React.JSX.Element | null {
  const one = useArrived()[0]
  const slot = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState<Run | null>(null)
  const id = one?.id
  // Begun once its card is on the page to be measured: the plane comes in from over the page's top left to where the card lies.
  useEffect(() => {
    if (!id || landedIds.has(id)) return
    landedIds.add(id)
    const card = slot.current
    if (still() || !card) return
    const em = parseFloat(getComputedStyle(card).fontSize)
    chime('post')
    // Measured from the card's own middle, where it lies down: in over the page's top left, and round onto it.
    setRun({ mode: 'in', from: [-em * 34, -em * 20], via: [[-em * 17, -em * 9.5]], to: [0, 0], em })
  }, [id])
  if (!one) return null
  const written = dayjs(one.writtenAt)
  const when = one.arrivesOn === dayKey() ? 'to be read today' : `to be read on ${dayjs(one.arrivesOn).format('dddd D MMMM')}`
  const putAway = (): void => {
    chime('fold')
    void haligtree.putAwayFutureNote(one.id).then(() => window.dispatchEvent(new Event('haligtree:letters')))
    toast('Put away: it will not come up again', () => void haligtree.putAwayFutureNote(one.id, false).then(() => window.dispatchEvent(new Event('haligtree:letters'))))
  }
  const issue = one.stamp ?? { period: 'week' as const, from: dayKey(written.startOf('week')) }
  const face = <PostcardFace day={one.writtenAt} lands={one.arrivesOn} issue={issue}><p data-letter-text className="m-0 text-pretty break-words whitespace-pre-wrap">{one.body}</p></PostcardFace>
  return (
    <section data-home-letter={one.id} aria-label="A note from you" className="page-column relative w-full px-3 pt-3">
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl bg-foreground/[0.04] px-5 py-5">
        {/* Its card is 12px to the em: the words on it are as readable as a printed postcard's. */}
        <div ref={slot} data-letter-card className="relative shrink-0" style={{ fontSize: 12, width: `${CARD_W}em`, height: `${CARD_H}em`, zIndex: run ? 10 : undefined }}>
          <div className="absolute inset-0" style={{ ...CARD_SHADOW, visibility: run ? 'hidden' : 'visible' }}>{face}</div>
          {run && <div className="absolute top-1/2 left-1/2 size-0"><PlaneRun run={run} face={face} issue={issue} onDone={() => setRun(null)} /></div>}
        </div>
        <div className="min-w-[13rem] flex-1 self-center">
          <SectionHead chip="Postcard" title="A note from you" />
          <p className="m-0 mt-1 text-control leading-relaxed text-pretty text-muted-foreground">You wrote it on {written.format('dddd D MMMM')}, {when}.</p>
          <button type="button" data-letter-put-away onClick={putAway} className="mt-3 cursor-pointer text-control font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground/70">Put it away</button>
        </div>
      </div>
    </section>
  )
}
