import { useEffect, useRef, useState } from 'react'

import { watchInView } from '@/lib/in-view'
import { arrivesOn } from '@/lib/letters'
import { paper } from '@/lib/sound'
import { useStill } from '@/lib/motion'
import { dayjs, dayKey } from '../../../../main/dates'
import type { Report } from '../../../../main/report-shape'
import type { Desk } from './ring-desk'
import { Tip } from './ui'
import './ring-calendar.css'

/**
 * The day the next report comes, on a black desk calendar with steel rings (ring-desk.ts draws it). It keeps the colours
 * of the picture it is after in every theme. Under the pointer it turns to face you; pressed, its pages go over from
 * today to that day. Beside a note just sent (digest-postcard.tsx) they go over by themselves, once, as the plane flies.
 */

/** Made when nothing else is going on. No calendar at all on a machine that cannot draw one: the day is said beside it. */
const make = async (from: string, to: string, written: string | null): Promise<Desk | null> => {
  const { deskOf } = await import('./ring-desk')
  await new Promise((done) => requestIdleCallback(done, { timeout: 1500 }))
  try {
    return deskOf(from, to, written)
  } catch (error) {
    console.error('The calendar could not be drawn', error)
    return null
  }
}
/** True once `el` is nearly in view, and from then on: no calendar is made for somebody who never comes that far down the page. `on`: it is there to be looked for. */
export function useReached(el: React.RefObject<Element | null>, on: boolean): boolean {
  const [reached, setReached] = useState(false)
  useEffect(() => (on && !reached ? watchInView(el.current!, (seen) => seen && setReached(true), { ahead: '600px' }) : undefined), [on, reached]) // eslint-disable-line react-hooks/exhaustive-deps
  return reached
}
type Made = React.RefObject<Promise<Desk | null> | null>
/** Its pages take a moment to draw, so it is made ahead, a page at a time while nothing else is going on: while a note is being written, never as it is sent. */
export function useDesk(from: string, to: string, written: string | null, wanted: boolean): Made {
  const desk: Made = useRef(null)
  useEffect(() => {
    if (!wanted) return
    desk.current ??= make(from, to, written)
    return () => {
      void desk.current?.then((made) => made?.close())
      desk.current = null
    }
  }, [from, to, written, wanted])
  return desk
}

/** How long its pages take, pressed. */
const TURN = 2.3
/** `turning`: how many seconds the pages take to go over by themselves, `delay` seconds from now; none, and it already stands at the day. */
export function RingCalendar({ report, desk: given, written = null, turning = 0, delay = 0 }: { report: Report; /** One made ahead (`useDesk`). */ desk?: Made; /** The day of the note it holds the day for. */ written?: string | null; turning?: number; delay?: number }): React.JSX.Element | null {
  const [today, day] = [dayKey(), arrivesOn(report)]
  const host = useRef<HTMLDivElement>(null)
  const ready = useReached(host, !given && day > today) || !!given
  const own = useDesk(today, day, written, !given && ready)
  const desk = given ?? own
  const on = useRef<ReturnType<Desk['start']> | null>(null)
  const calm = useStill()
  useEffect(() => {
    const el = host.current
    if (!el || !ready) return
    let live = true
    const at = performance.now() + delay * 1000
    desk.current ??= make(today, day, written)
    void desk.current.then((made) => { if (live && made) on.current = made.start(el, calm ? 0 : turning, at) })
    return () => {
      live = false
      on.current?.stop()
      on.current = null
    }
  }, [day, calm, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  if (day <= today) return null
  const said = dayjs(day).format('dddd D MMMM YYYY')
  return (
    <div ref={host} data-ring-calendar={day} role={calm ? 'img' : undefined} aria-label={calm ? said : undefined} className="rc">
      {!calm && (
        <Tip label="Turn the pages">
          <button type="button" data-calendar-turn data-own-focus aria-label={`${said}. Turn the pages`} className="rc-turn"
            onClick={() => (paper('tap'), on.current?.turn(TURN))} onFocus={(event) => event.currentTarget.matches(':focus-visible') && on.current?.face(true)} onBlur={() => on.current?.face(false)} />
        </Tip>
      )}
    </div>
  )
}
