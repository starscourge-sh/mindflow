import { execFile } from 'child_process'
import { ipcMain, shell } from 'electron'
import { askFailed } from './mac-ask'

/**
 * Your Mac's calendar, read only: the events of a few days, for Today's brief
 * and the week. Read by way of EventKit, so macOS asks once, in its own words,
 * for access to Calendars (never Calendar.app itself, which is left closed),
 * and Haligtree only ever reads. Off until turned on in Settings; asked for only
 * then. HALIGTREE_QA_CALENDAR stands a list of events in, for tests.
 */
export type MacEvent = { title: string; start: string; end: string; allDay: boolean; calendar: string; color: string | null; people?: string[] }
/** `failed`: the calendar could not be asked at all, `why` in its own words; never said as a refusal. */
export type MacCalendar = { status: 'on' | 'denied' | 'unasked' | 'none' | 'failed'; why?: string; events: MacEvent[] }

// JavaScript for Automation over EventKit: asked (if `ask`) and then read.
const SCRIPT = `
ObjC.import('EventKit')
ObjC.import('Foundation')
function run(argv) {
  const [from, to, mode] = argv
  const status = () => Number($.EKEventStore.authorizationStatusForEntityType(0))
  const store = $.EKEventStore.alloc.init
  if (status() === 0 && mode === 'ask') {
    let done = false
    const answered = () => { done = true }
    if (store.respondsToSelector('requestFullAccessToEventsWithCompletion:')) store.requestFullAccessToEventsWithCompletion(answered)
    else store.requestAccessToEntityTypeCompletion(0, answered)
    const until = Date.now() + 120000
    while (!done && Date.now() < until) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.2))
  }
  const now = status()
  if (now !== 3) return JSON.stringify({ status: now === 0 ? 'unasked' : 'denied', events: [] })
  const date = (iso) => $.NSDate.dateWithTimeIntervalSince1970(new Date(iso).getTime() / 1000)
  const found = store.eventsMatchingPredicate(store.predicateForEventsWithStartDateEndDateCalendars(date(from), date(to), $()))
  const events = []
  for (let i = 0; i < Number(found.count) && i < 300; i++) {
    const one = found.objectAtIndex(i)
    const hex = (() => { try { const c = one.calendar.color; return '#' + [c.redComponent, c.greenComponent, c.blueComponent].map((v) => Math.round(Number(v) * 255).toString(16).padStart(2, '0')).join('') } catch (e) { return null } })()
    events.push({ title: ObjC.unwrap(one.title) || 'Busy', start: new Date(Number(one.startDate.timeIntervalSince1970) * 1000).toISOString(), end: new Date(Number(one.endDate.timeIntervalSince1970) * 1000).toISOString(), allDay: !!one.allDay, calendar: ObjC.unwrap(one.calendar.title) || '', color: hex, people: (() => { try { const list = one.attendees; const out = []; for (let j = 0; list && j < Number(list.count) && j < 30; j++) { const said = ObjC.unwrap(list.objectAtIndex(j).name); if (said) out.push(said) } return out } catch (e) { return [] } })() })
  }
  return JSON.stringify({ status: 'on', events })
}
`

// Kept five minutes so the views that show the same days share one read. A read
// asked for `fresh` (the window coming back to the front, where the person has
// often just changed something in Calendar) skips it, so a deleted or moved
// event never lingers. Reads of the same days already under way are shared.
const cache = new Map<string, { at: number; said: MacCalendar }>()
const reading = new Map<string, Promise<MacCalendar>>()

function read(from: string, to: string, ask: boolean, fresh = false): Promise<MacCalendar> {
  // A QA run can stand in a refusal too: HALIGTREE_QA_CALENDAR=denied.
  if (process.env.HALIGTREE_QA_CALENDAR === 'denied') return Promise.resolve({ status: 'denied', events: [] })
  if (process.env.HALIGTREE_QA_CALENDAR) {
    const events = (JSON.parse(process.env.HALIGTREE_QA_CALENDAR) as MacEvent[]).filter((one) => one.end > from && one.start < to)
    return Promise.resolve({ status: 'on', events })
  }
  if (process.platform !== 'darwin') return Promise.resolve({ status: 'none', events: [] })
  const key = `${from}|${to}`
  const kept = cache.get(key)
  if (!ask && !fresh && kept && Date.now() - kept.at < 5 * 60_000) return Promise.resolve(kept.said)
  const under = reading.get(key)
  if (under && !ask) return under
  const now = new Promise<MacCalendar>((done) => {
    execFile('osascript', ['-l', 'JavaScript', '-e', SCRIPT, from, to, ask ? 'ask' : 'read'], { timeout: ask ? 130_000 : 15_000 }, (error, out, err) => {
      // Each cause as it is: a helper that failed is no refusal, and an unreadable answer never an empty day.
      let said: MacCalendar = { status: 'failed', why: error ? askFailed(error, err) : 'its answer could not be read', events: [] }
      try {
        if (!error) said = JSON.parse(String(out).trim()) as MacCalendar
      } catch {
        // Kept as failed, with why.
      }
      said.events.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start))
      // A failure is not kept: the next look asks again.
      if (said.status === 'failed') cache.delete(key)
      else cache.set(key, { at: Date.now(), said })
      reading.delete(key)
      done(said)
    })
  })
  reading.set(key, now)
  return now
}

export function registerMacCalendar(): void {
  ipcMain.handle('haligtree:calendar:events', (_event, from: unknown, to: unknown, fresh: unknown) => read(String(from), String(to), false, fresh === true))
  // Turned on in Settings: macOS asks, once, in its own words.
  ipcMain.handle('haligtree:calendar:ask', (_event, from: unknown, to: unknown) => (cache.clear(), read(String(from), String(to), true)))
  ipcMain.handle('haligtree:calendar:privacy', () => void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Calendars'))
}
