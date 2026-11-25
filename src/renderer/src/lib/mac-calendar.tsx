import { useEffect, useState } from 'react'
import { unread, useLive, haligtree, type Settings } from './haligtree'
import type { MacEvent, MacCalendar } from '../../../main/mac-calendar'
export type { MacEvent, MacCalendar }

/**
 * Your Mac's calendar, read only (src/main/mac-calendar.ts): the events of a
 * span of days, when Settings has it on. Read again every five minutes, and
 * afresh whenever the window comes back to the front: an event just deleted or
 * moved in Calendar is gone or moved here by the time you look.
 */
const NONE: MacCalendar = { status: 'none', events: [] }

export const calendar = {
  events: (from: string, to: string, fresh = false) => window.api.haligtree<MacCalendar>('calendar:events', from, to, fresh),
  ask: (from: string, to: string) => window.api.haligtree<MacCalendar>('calendar:ask', from, to)
}

export function useMacEvents(from: Date, to: Date): MacCalendar {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const on = !!settings?.macCalendar
  // Not read yet until the settings say whether it is on, and if on, until it answers (`unloaded` says so).
  // Already known to be off: nothing to wait for, from the first frame.
  const [said, setSaid] = useState<MacCalendar>(() => (settings && !settings.macCalendar ? NONE : unread({ ...NONE })))
  const [a, b] = [from.toISOString(), to.toISOString()]
  useEffect(() => {
    if (!settings) return
    if (!on) return void setSaid(NONE)
    let live = true
    const read = (fresh = false): void => void calendar.events(a, b, fresh).then((got) => live && setSaid(got), () => undefined)
    const back = (): void => read(true)
    read()
    const every = setInterval(read, 5 * 60_000)
    window.addEventListener('focus', back)
    return () => ((live = false), clearInterval(every), window.removeEventListener('focus', back))
  }, [!!settings, on, a, b])
  return said
}
