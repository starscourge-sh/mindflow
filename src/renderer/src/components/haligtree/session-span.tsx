import type { CSSProperties } from 'react'
import { chime } from '@/lib/sound'
import { useLive, haligtree, type Overrun, type SpanSession } from '@/lib/haligtree'
import { TIME_COLUMN, clock } from '@/lib/clock'
import { RowMenu, type RowItem } from './row-menu'
import { Tip, toast } from './ui'
import { OverDraft } from './over-draft'
import { howLong } from '../../../../main/dates'
import { spanWords, spentWords } from '@/lib/session-words'

/**
 * A focus session in time: when it began and when it ends. A running one
 * ends when its time left runs out from now, so a pause, ten more minutes
 * or a break moves it; an ended one ended when it did, at the last of the
 * minutes past its time once those are counted. Null with no length.
 */
export const sessionEnd = (one: { startedAt: string; plannedMs?: number | null; pausedMs: number; pausedAt?: string | null; endedAt?: string | null } & Overrun, now = Date.now()): number | null => {
  if (one.endedAt) return Date.parse((one.overState === 'counted' && one.overTo) || one.endedAt)
  if (!one.plannedMs) return null
  const worked = now - Date.parse(one.startedAt) - one.pausedMs - (one.pausedAt ? now - Date.parse(one.pausedAt) : 0)
  return now + one.plannedMs - worked
}

/** "21:24 → 21:49", in the clock you read: a session's start and end, under its time. */
export function SpanPill({ from, to, className = '' }: { from: number; to: number | null; className?: string }): React.JSX.Element {
  const said = `${clock(from)} → ${to === null ? 'no end set' : clock(to)}`
  return (
    <Tip label={to === null ? `Started at ${clock(from)}, with no end set` : `From ${clock(from)} to ${clock(to)}`}>
      <span data-span-pill className={`inline-flex h-6 shrink-0 items-center rounded-full bg-accent px-2.5 text-[0.7059rem] font-semibold whitespace-nowrap text-foreground tabular-nums ${className}`}>
        {said}
      </span>
    </Tip>
  )
}

/** The focus sessions that touch a stretch of time, running or ended; read again as anything changes. */
export const useSessionsSpan = (from: number, to: number): SpanSession[] =>
  useLive(() => haligtree.sessionsSpan(new Date(from).toISOString(), new Date(to).toISOString()), [] as SpanSession[], [from, to])

/**
 * A session's block: running, in the accent's diagonal stripes (the time
 * still ahead of it); ended, a plain faint block. Right-click opens it or,
 * while it runs, ends it early.
 */
// Soft stripes, the words over them in full ink and a step bolder: at 34% against 10% the stripes' dark bands ran through
// the block's second line ("Focus session · 14:10 to 14:11 · Now") and it read faint (13 Dec frames).
const STRIPES: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(135deg, color-mix(in oklab, var(--tt-brand-color-400) 20%, var(--background)) 0 5px, color-mix(in oklab, var(--tt-brand-color-400) 8%, var(--background)) 5px 10px)'
}
const FAINT: CSSProperties = { background: 'color-mix(in oklab, var(--tt-brand-color-400) 9%, var(--background))' }

const sessionMenu = (one: SpanSession): RowItem[] => [
  { label: 'Open the session', hint: 'Its task, with this session in its log', run: () => (chime('open'), window.api.openInHome('task', one.taskId)) },
  !one.endedAt && {
    label: 'End it early', hint: 'Ends it now and counts the time so far',
    run: () => void haligtree.endSession(one.id, '', false).then(() => {
      chime('done')
      toast('Session ended early, its time counted', () => void haligtree.unendSession(one.id).then((back) => (back ? (chime('back'), window.api.showFocus(true)) : chime('nope'))))
    })
  }
]

/**
 * Time worked in an ended session, the way you would say it (25 min, 1 h 20 min): its start to its end less its pauses,
 * plus the minutes past its end once counted (main/counts.ts sessionMs). The one wording for it: Today by the hour said
 * "Done" where the Sessions list under it said "1 min" for the same session (13 Dec frames).
 */
export const sessionSpent = (one: { startedAt: string; endedAt: string; pausedMs: number } & Overrun): string => {
  return spentWords(Date.parse(one.endedAt) - Date.parse(one.startedAt) - one.pausedMs + (one.overState === 'counted' ? one.overMs ?? 0 : 0))
}

/** What a block says under its name: from and to, and how it stands. */
const standing = (one: SpanSession, end: number | null, now: number): string => {
  const to = end === null ? 'no end set' : clock(end)
  if (one.endedAt) return spanWords(clock(one.startedAt), to, sessionSpent({ ...one, endedAt: one.endedAt }))
  if (one.pausedAt) return `${clock(one.startedAt)} to ${to} · Paused`
  // Past its end and still running: said as it is, never “14:10 to 14:11 · Now” at 14:35.
  if (end !== null && end <= now) return `${clock(one.startedAt)} to ${to} · Still going, ${howLong(Math.floor((now - end) / 60_000))} past its time`
  // Running on time: the red "Now" beside it says so, never the word twice.
  return `${clock(one.startedAt)} to ${to}`
}

/**
 * A session in Today's line by the hour: the time on the left, as an event's is, and its block. `current`: the one
 * running, which is now: its time column is the Now line's red "Now", in place of a line drawn under it.
 */
export function SessionRow({ one, now, current = false }: { one: SpanSession; now: number; current?: boolean }): React.JSX.Element {
  const end = sessionEnd(one, now)
  const running = !one.endedAt
  return (
    <RowMenu items={() => sessionMenu(one)}>
      <li data-line-session={one.id} data-running={running || undefined} data-now-line={current || undefined} className="flex items-start gap-3 py-1">
        {current
          ? <span aria-label={`Now, ${clock(now)}, running since ${clock(one.startedAt)}`} className={`${TIME_COLUMN} shrink-0 pt-1.5 text-right text-sm font-semibold tabular-nums`} style={{ color: 'var(--tt-color-text-red)' }}>Now</span>
          : <span className={`${TIME_COLUMN} shrink-0 pt-1.5 text-right text-sm text-muted-foreground tabular-nums`}>{clock(one.startedAt)}</span>}
        <div className="min-w-0 flex-1">
        <button type="button" onClick={() => (chime('open'), window.api.openInHome('task', one.taskId))}
          data-session-block style={running ? STRIPES : FAINT}
          className={`block w-full min-w-0 rounded-md px-2.5 py-1.5 text-left ring-1 ring-inset transition-[filter] hover:brightness-[0.98] ${running ? 'ring-[color-mix(in_oklab,var(--tt-brand-color-400)_45%,transparent)]' : 'ring-[color-mix(in_oklab,var(--tt-brand-color-400)_18%,transparent)]'}`}>
          {/* Full ink over the stripes: anything fainter falls under 4.5:1 on Paper's. A soft halo of the page's own
              colour lifts the words off the stripes without a box behind them. */}
          <span data-session-name className={`block truncate text-[0.9375rem] font-semibold ${running ? 'text-foreground [text-shadow:0_0_2px_var(--background),0_0_8px_var(--background)]' : 'text-(--mf-muted-strong)'}`}>{one.title || 'Focus'}</span>
          <span data-session-when className={`mt-0.5 block truncate text-sm text-foreground tabular-nums ${running ? 'font-medium [text-shadow:0_0_2px_var(--background),0_0_2px_var(--background),0_0_8px_var(--background)]' : ''}`}>Focus session · {standing(one, end, now)}</span>
        </button>
        {/* Kept going past its time: the minutes after, dashed, until counted or left out. */}
        <OverDraft session={one} className="mt-1" />
        </div>
      </li>
    </RowMenu>
  )
}
