import { FoldTitle, useFolded } from './fold-title'
import { useState } from 'react'
import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { chime } from '@/lib/sound'
import { useLive } from '@/lib/haligtree'
import { notes, type Day, type DayEntry } from '@/lib/notes'
import { itemName } from '@/lib/tasks'
import { Tags } from './ui'
import { TIME_COLUMN, clock } from '@/lib/clock'
import { Brain, CheckCircle2, Gem, Inbox, ListTodo } from '@/components/ui/icons'
import { CalendarClock } from 'lucide-react'
import { num } from '../../../../main/dates'
import { DOT_IN_MARGIN, SessionDot, TaskSpent, useTaskTime } from './task-time'

/**
 * A day as a time log, built from what happened in it: every capture, every
 * capture dealt with, every card studied, every task done, and every task
 * dated for it, each at its time and in order. Nothing to fill in. On the
 * day's page, and beside the writing when you close the day.
 */

type What = 'captured' | 'resolved' | 'studied' | 'done' | 'dated'
const SAID: Record<What, { verb: string; icon: typeof Inbox }> = {
  captured: { verb: 'Captured', icon: Inbox },
  resolved: { verb: 'Done with', icon: CheckCircle2 },
  studied: { verb: 'Studied', icon: Brain },
  done: { verb: 'Done', icon: ListTodo },
  dated: { verb: 'Planned', icon: CalendarClock }
}

type LogRow = DayEntry & { what: What }

/** Every entry of a day in time order; one with no time (an all-day task, when asked for) goes first. */
function dayLog(day: Day, only?: What[]): LogRow[] {
  const all: LogRow[] = (['captured', 'resolved', 'studied', 'done', 'dated'] as What[])
    .filter((what) => !only || only.includes(what))
    .flatMap((what) => ((day[what] ?? []) as DayEntry[]).map((entry) => ({ ...entry, what })))
    // Caught and settled the same day, it stands once, as settled: two rows of the same words read as a fault.
    .filter((row, _, rows) => row.what !== 'captured' || !rows.some((other) => other.what === 'resolved' && other.id === row.id && other.type === row.type))
    // A task done that day already shows as done: not again as planned.
    .filter((row, _, rows) => row.what !== 'dated' || !rows.some((other) => other.what === 'done' && other.id === row.id))
    // A task dated for the day with no hour is a plan, not something that happened at a time: the day's own task list
    // holds it. Six "All day · Planned" lines ran ahead of what really happened (3 Dec pass). Asked for by name, kept.
    .filter((row) => !(row.what === 'dated' && row.allDay && !only?.includes('dated')))
  const time = (row: LogRow): number => (row.at && !(row.what === 'dated' && row.allDay) ? Date.parse(row.at) : -Infinity)
  return all.sort((a, b) => time(a) - time(b))
}

/** How many of a day's lines show before "Show all N". */
const FEW = 12

export function DayLog({ day, given, only, onOpen, lengths, title = 'The day, hour by hour', empty, shut = false, className = '' }: {
  /** Folded until opened (a past day's "What happened", under its writing): its fold kept apart from the rest. */
  shut?: boolean
  day: string
  /** The day already read by the page it is on: not read a second time (each write reads every page's day again, and two at once held up the next page). */
  given?: Day | null
  /** Each task's length, from the page it is on: a task's time is said against it, as on every other list (“40 min of 1 h”). */
  lengths?: ReadonlyMap<string, number | null>
  only?: What[]
  onOpen?: (type: string, id: string) => void
  title?: string
  /** Said when the day has nothing in it; nothing at all is shown without it. */
  empty?: string
  className?: string
}): React.JSX.Element | null {
  const own = useLive(() => (given === undefined ? notes.day(day) : Promise.resolve(null)), null as Day | null, [day, given === undefined])
  const read = given === undefined ? own : given
  // A busy day (an import, a hundred captures) shows its latest few, the rest a click away: a list of hundreds made every page opened from here wait.
  const [all, setAll] = useState(false)
  // The time on the day's tasks and the session running on one (task-time.tsx).
  const time = useTaskTime()
  // Folded by whoever would rather not see the day's hours here (the owner, 27 Nov), kept from day to day.
  const [folded, fold] = useFolded(shut ? 'journal-happened' : 'journal-hours', shut)
  if (!read || read.day !== day) return null
  const every = dayLog(read, only)
  const rows = all ? every : every.slice(-FEW)
  if (!rows.length && !empty) return null
  return (
    <section data-day-log aria-label={title} className={className}>
      <h3 className="mb-1 text-control font-semibold tracking-[0.01em] text-foreground"><FoldTitle folded={folded} onToggle={fold}>{title}</FoldTitle></h3>
      {folded ? null : !rows.length ? <p className="text-body text-muted-foreground">{empty}</p> : (
        <ol className="flex flex-col">
          {rows.map((row) => {
            const kind = row.type === 'capture' ? CAPTURE_TYPES.find((type) => type.id === row.kind) : undefined
            const Icon = row.what === 'captured' && kind ? kind.icon : row.type === 'nugget' && row.what === 'studied' ? Gem : SAID[row.what].icon
            const name = itemName(row.type, row.title)
            const timed = row.at && !(row.what === 'dated' && row.allDay)
            return (
              <li key={`${row.what}:${row.id}`} data-log-row={row.what} data-private={row.private ? '' : undefined} className="relative">
                {/* A focus session running on a task: the dot in the page's margin, level with its line. */}
                {row.type === 'task' && <SessionDot id={row.id} time={time} className={`${DOT_IN_MARGIN} top-1 h-6`} />}
                <button type="button" disabled={!onOpen} onClick={() => onOpen && (chime('open'), onOpen(row.type, row.id))}
                  className="flex w-full items-baseline gap-3 rounded-md px-1 py-1 text-left enabled:hover:bg-accent/50">
                  <span className={`${TIME_COLUMN} shrink-0 text-right text-control text-muted-foreground tabular-nums`}>{timed ? clock(row.at!) : 'All day'}</span>
                  <Icon className="size-3.5 shrink-0 translate-y-0.5" style={kind && row.what === 'captured' ? { color: kind.tint } : { color: 'var(--muted-foreground)' }} />
                  <span className="min-w-0 flex-1 text-body text-foreground">
                    <span className="mr-1.5 text-control font-medium text-muted-foreground">{SAID[row.what].verb}</span>
                    <span className="private-text hyphens-auto [overflow-wrap:break-word]">{name.text || 'New note'}</span>
                    {!!name.tags.length && <span className="ml-1.5 inline-flex align-middle"><Tags tags={name.tags} go={false} /></span>}
                  </span>
                  {/* The time spent on a task, last in its line. */}
                  {row.type === 'task' && <span className="flex shrink-0 self-center"><TaskSpent task={{ id: row.id, estimate: lengths?.get(row.id) ?? null, status: row.what === 'done' || row.status === 'done' ? 'done' : 'open' }} time={time} className="text-xs text-muted-foreground" /></span>}
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {every.length > rows.length && (
        <button type="button" data-log-more onClick={() => (chime('slide'), setAll(true))}
          className="mt-1 rounded-md px-1 py-1 text-control text-muted-foreground hover:bg-accent/50 hover:text-foreground">
          Show all {num(every.length)}, the earlier ones above
        </button>
      )}
    </section>
  )
}
