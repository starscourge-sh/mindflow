import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { chime } from '@/lib/sound'
import type { MacEvent } from '@/lib/mac-calendar'
import { recordMeeting } from '@/lib/meeting'
import { Users } from 'lucide-react'
import { Tip } from './ui'
import { TIME_COLUMN, clock } from '@/lib/clock'
import { SessionRow } from './session-span'
import type { SpanSession } from '@/lib/haligtree'
import { num } from '../../../../main/dates'

const RED = 'var(--tt-color-text-red)'

/**
 * Today by the hour, at the top of today's Journal page: the day's calendar events and its focus sessions in one line,
 * in order, with a line where now is. An event has its calendar's colour and is read only. Today's tasks are not in it:
 * they live in Tasks › Today (the owner, 5 Dec).
 */
export function DayTimeline({ events, sessions, now }: {
  events: MacEvent[]
  /** Today's focus sessions, running or done: blocks in the line at the time they began. */
  sessions: SpanSession[]
  now: Date
}): React.JSX.Element {
  const [everything, setEverything] = useState(false)
  const kept = everything ? events : fewEvents(events, now.getTime())
  const hidden = events.length - kept.length
  type One = { kind: 'event'; one: MacEvent } | { kind: 'session'; one: SpanSession }
  const startOf = (one: One): number => (one.kind === 'event' ? (one.one.allDay ? -Infinity : Date.parse(one.one.start)) : Date.parse(one.one.startedAt))
  // Each session at the time it began, after an event that starts at the same minute (the sort keeps ties in order).
  const line: One[] = [...kept.map((one) => ({ kind: 'event' as const, one })), ...sessions.map((one) => ({ kind: 'session' as const, one }))].sort((a, b) => startOf(a) - startOf(b))
  // A focus session running is now: its row carries the red "Now" in the time column, and no second line is drawn
  // under it (the owner, 14 Dec: the block said "Now" with the Now line under it). One runs at a time (main's startOne
  // ends the one before), so it is the newest one not ended. With none running, the now line goes before the first
  // thing still to start.
  const current = sessions.filter((one) => !one.endedAt).at(-1)?.id
  const next = line.findIndex((one) => startOf(one) > now.getTime())
  const nowAt = current ? -1 : next < 0 ? line.length : next
  const nowLine = (
    <li key="now" data-now-line aria-label={`Now, ${clock(now)}`} className="flex items-center gap-3 py-0.5">
      <span className={`${TIME_COLUMN} shrink-0 text-right text-xs font-semibold tabular-nums`} style={{ color: RED }}>Now</span>
      <span aria-hidden className="relative flex h-px flex-1 items-center" style={{ background: RED }}>
        <span className="absolute -left-1 size-2 rounded-full shrink-0" style={{ background: RED }} />
      </span>
    </li>
  )
  return (
    <section data-day-timeline data-brief-calendar aria-label="Today by the hour" className="mt-5">
      <p className="mb-1.5 text-sm font-semibold text-foreground">Today by the hour</p>
      <ul className="flex flex-col">
        {line.map((one, at) => {
          const row = one.kind === 'session'
            ? <SessionRow key={`s:${one.one.id}`} one={one.one} now={now.getTime()} current={one.one.id === current} />
            : <EventRow key={`e:${one.one.start}:${one.one.title}:${at}`} event={one.one} past={!one.one.allDay && Date.parse(one.one.end) <= now.getTime()} />
          return at === nowAt ? [nowLine, row] : row
        })}
        {nowAt === line.length && nowLine}
      </ul>
      {/* A crowded day keeps to the next dozen events, and says how many more there are. */}
      {(hidden > 0 || everything) && events.length > EVENTS_SHOWN && (
        <button type="button" data-more-events onClick={() => (chime(everything ? 'fold' : 'open'), setEverything(!everything))}
          className="mt-0.5 flex w-full items-center gap-3 py-1.5 text-left text-sm font-medium text-muted-foreground hover:text-foreground">
          <span aria-hidden className={`${TIME_COLUMN} shrink-0`} />
          {everything ? 'Show fewer events' : `And ${num(hidden)} more ${hidden === 1 ? 'event' : 'events'}`}
          {everything ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      )}
    </section>
  )
}

const EVENTS_SHOWN = 12
/**
 * The dozen events worth showing on a crowded day: all-day ones, then those
 * not over yet in time order; any room left goes to the latest ones gone by.
 */
function fewEvents(events: MacEvent[], now: number, room = EVENTS_SHOWN): MacEvent[] {
  if (events.length <= room) return events
  const timed = events.filter((one) => !one.allDay).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  const allDay = events.filter((one) => one.allDay).slice(0, room)
  const ahead = timed.filter((one) => Date.parse(one.end) > now).slice(0, room - allDay.length)
  const past = timed.filter((one) => Date.parse(one.end) <= now)
  const spare = room - allDay.length - ahead.length
  return [...allDay, ...(spare > 0 ? past.slice(-spare) : []), ...ahead]
}

/** A calendar event in the line: its calendar's colour down the side, read only; gone by, it steps back. */
function EventRow({ event, past }: { event: MacEvent; past: boolean }): React.JSX.Element {
  const color = event.color ?? 'var(--tt-color-text-blue)'
  return (
    <Tip label={`${event.title}. From your Mac's calendar${event.calendar ? `, ${event.calendar}` : ''}: change it there`}>
      <li data-line-event data-mac-event data-set-aside={past ? '' : undefined} className="flex items-start gap-3 py-1.5">
        <span className={`${TIME_COLUMN} shrink-0 pt-px text-right text-sm text-muted-foreground tabular-nums`}>{event.allDay ? 'All day' : clock(event.start)}</span>
        <span aria-hidden className="mt-[0.1875rem] flex size-[1.125rem] shrink-0 justify-center">
          <span className="h-full w-[4px] rounded-full" style={{ background: color }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[0.9375rem] font-medium text-foreground hyphens-auto [overflow-wrap:break-word]">{event.title}</span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">
            {[event.allDay ? 'All day' : `${clock(event.start)} to ${clock(event.end)}`, event.calendar || 'Calendar'].join(' · ')}
          </span>
        </span>
        {/* On now (or about to start): recorded in one move, its name and people coming with it. */}
        {!event.allDay && Date.parse(event.start) - 10 * 60_000 <= Date.now() && Date.now() < Date.parse(event.end) && (
          <button type="button" data-record-event onClick={() => void recordMeeting({ title: event.title, start: event.start, end: event.end, people: event.people ?? [] })}
            className="flex h-7 shrink-0 cursor-pointer items-center gap-1.5 self-center rounded-full border px-2.5 text-control text-foreground transition-[background-color,scale] hover:bg-accent active:scale-[0.97]">
            <Users className="size-3.5" />Record this meeting
          </button>
        )}
      </li>
    </Tip>
  )
}
