import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { chime, binSound } from '@/lib/sound'
import { realMove } from '@/lib/real-move'
import { EASE, still as calm, useByKeys } from '@/lib/motion'
import { unloaded, useLive, haligtree, type PeriodPage, type Task } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { CloseBeside, Kbd, Tags, listEnd, toast, WRITE_BOX, writeHere } from './ui'
import { PlainField } from './presets'
import { onTodayIn, taskName, todayInOrder } from '@/lib/tasks'
import { shiftTo } from './tasks-view'
import { WeekFit } from './week-fit'
import { PlannedVsDid } from './planned-did'
import { dated, dayjs, dayKey, num } from '../../../../main/dates'
import { SeasonPart } from './season'
import { dueWraps, openWrap, worthWrapping } from './wrap-story'

export type Week = { caught: number; kept: number; reviewed: number; finished: number; /** Of those kept, the pages. */ pages?: number; /** Of those kept, the ones lifted out of notes in one go (main's digest): said apart. */ lifted?: { passages: number; notes: number } }
/** What was lifted in one go is not a week of keeping: out of "kept", in Close the week, on the week card and in the week before. */
export const keptApart = <T extends Week>(week: T | null): T | null => (week?.lifted?.passages ? { ...week, kept: week.kept - week.lifted.passages } : week)

/**
 * Closing the week, Close the day's Sunday-evening sibling, in three short
 * parts: what went well (the week's numbers, and a line kept as the week's
 * summary); what moves on (each task still open: Next week, Someday or Let
 * go, N, S, L); and the one thing for next week, kept as next week's theme.
 * Closing it closes the week's ring, with the season's chord.
 */

const DONE_KEY = 'close-week:done'
/** This week's Monday, the key its page and its closing go by. */
const mondayNow = (): string => dayKey(dayjs().startOf('week'))
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Open the pass, from ⌘K or the weekly digest on Home. */
export const openCloseWeek = (): void => void window.dispatchEvent(new CustomEvent('haligtree:close-week'))

/** Whether the week is offered for closing: Sunday from the evening hour, not closed yet. */
export function weekDue(eveningAt = '18:00', now = new Date()): boolean {
  const [h, m] = eveningAt.split(':').map(Number)
  return now.getDay() === 0 && now.getHours() * 60 + now.getMinutes() >= h * 60 + (m || 0) && !weekClosed()
}
const weekClosed = (): boolean => read(DONE_KEY) === mondayNow()

/** The pass, over the window, when asked for. */
export function CloseWeekSheet(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ask = (): void => (chime('season'), setOpen(true))
    window.addEventListener('haligtree:close-week', ask)
    return () => window.removeEventListener('haligtree:close-week', ask)
  }, [])
  if (!open) return null
  return <Pass onClose={() => setOpen(false)} />
}

type Choice = 'next' | 'someday' | 'bin'
const CHOICES: { id: Choice; label: string; key: string }[] = [
  { id: 'next', label: 'Next week', key: 'N' },
  { id: 'someday', label: 'Maybe', key: 'S' },
  { id: 'bin', label: 'To the Bin', key: 'B' }
]

function Pass({ onClose }: { onClose: () => void }): React.JSX.Element {
  // Opened by a key it is simply there, read once: a click inside never plays the entrance after.
  const keyed = useByKeys(true)
  const monday = mondayNow()
  const nextMonday = dayKey(dayjs(monday).add(7, 'day'))
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const week = keptApart(useLive(() => window.api.haligtree<Week>('digest:week'), null as Week | null))
  const page = useLive(() => haligtree.period(`week:${monday}`), null as PeriodPage | null, [monday])
  const ahead = useLive(() => haligtree.period(`week:${nextMonday}`), null as PeriodPage | null, [nextMonday])
  // What was open when the pass opened: the list stays put as you choose.
  const [still, setStill] = useState<Task[] | null>(null)
  useEffect(() => {
    if (still || unloaded(tasks)) return
    // In Today's own order (lib/tasks.ts todayInOrder), as Tasks › Today lists them; those waiting on someone after.
    const place = new Map(todayInOrder(tasks, { frog: null, open: () => true }).tasks.map((task, at) => [task.id, at]))
    setStill(tasks.filter(onTodayIn(tasks)).sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity)))
  }, [tasks, still])
  const open = useMemo(() => still ?? [], [still])
  const [chosen, setChosen] = useState<Record<string, Choice>>({})
  const [cursor, setCursor] = useState(0)
  const [well, setWell] = useState<string | null>(null)
  const [one, setOne] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const ringClosed = useRef<(() => void) | null>(null)
  // Monday is day 1: the days of this week gone by, today counted.
  const gone = ((new Date().getDay() + 6) % 7) + 1

  const choose = async (task: Task, choice: Choice): Promise<void> => {
    const was = chosen[task.id]
    if (was === choice) return chime('nope')
    if (was) await haligtree.saveTask(task.id, { status: 'open', due: task.dueAt, plan: task.planFor })
    if (choice === 'bin') await haligtree.saveTask(task.id, { status: 'dropped' })
    else if (choice === 'someday') await haligtree.saveTask(task.id, { due: null, plan: 'someday' })
    // Next Monday, at the time it had.
    else await haligtree.saveTask(task.id, { due: shiftTo(8 - gone, task.dueAt) })
    choice === 'bin' ? binSound() : chime(choice === 'someday' ? 'later' : 'move')
    setChosen((all) => ({ ...all, [task.id]: choice }))
    const next = open.findIndex((other, at) => at > open.indexOf(task) && !chosen[other.id] && other.id !== task.id)
    if (next >= 0) setCursor(next)
  }
  const save = (period: string, key: string, text: string | null): Promise<unknown> | null =>
    text === null ? null : haligtree.savePeriod(period, { fields: { [key]: text.trim() || null } })
  const finish = (): void => {
    if (closing) return
    // The sheet goes once the ring has closed (its own animation's end, WeekRing onClosed) and the week is saved, both.
    const ring = new Promise<void>((done) => void (ringClosed.current = done))
    setClosing(true)
    void Promise.all([save(`week:${monday}`, 'summary', well), save(`week:${nextMonday}`, 'theme', one)]).then(() => {
      try {
        localStorage.setItem(DONE_KEY, monday)
      } catch {
        // Offered again, then.
      }
      window.dispatchEvent(new CustomEvent('haligtree:week-closed'))
      // The ring closes first, with the season's chord; then the sheet goes.
      chime('season')
      const thing = (one ?? ahead?.fields.theme ?? '').trim()
      // Closing the week and reading it back are one evening (the 18 Dec board): its digest opens next, when it is out
      // and has enough in it to tell.
      const digest = `week:${monday}`
      const worth = dueWraps().includes(digest) ? worthWrapping(digest) : Promise.resolve(false)
      void ring.then(() => (onClose(), toast(thing ? `Week closed. Next week: ${thing}` : 'Week closed'), void worth.then((yes) => yes && openWrap(digest))))
    })
  }
  const close = (): void => (chime('fold'), onClose())
  // Its two lines typed and the sheet gone without “Close the week” (Esc, its ×, a page key): kept, as Close the day keeps
  // its line however the page is left. Read off the last render, as the sheet is already gone.
  const typed = useRef({ well, one, closing })
  typed.current = { well, one, closing }
  const keeping = useRef(() => undefined as void)
  keeping.current = () => {
    if (typed.current.closing) return
    void save(`week:${monday}`, 'summary', typed.current.well)
    void save(`week:${nextMonday}`, 'theme', typed.current.one)
  }
  useEffect(() => () => keeping.current(), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') return void (event.preventDefault(), event.stopImmediatePropagation(), close())
      if (event.key === 'Enter' && event.metaKey) return void (event.preventDefault(), finish())
      const field = (document.activeElement as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]')
      if (field || event.metaKey || event.ctrlKey || event.altKey) return
      const task = open[cursor]
      const end = listEnd(event)
      if (end) (event.preventDefault(), setCursor(end === 'last' ? Math.max(0, open.length - 1) : 0))
      else if (event.key === 'j' || event.key === 'ArrowDown') (event.preventDefault(), setCursor((at) => Math.min(open.length - 1, at + 1)))
      else if (event.key === 'k' || event.key === 'ArrowUp') (event.preventDefault(), setCursor((at) => Math.max(0, at - 1)))
      else if (task && ['n', 's', 'b', 'd'].includes(event.key.toLowerCase())) (event.preventDefault(), void choose(task, ({ n: 'next', s: 'someday', b: 'bin', d: 'bin' } as const)[event.key.toLowerCase() as 'n' | 's' | 'b' | 'd']))
      else return
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const heading = 'text-control font-semibold tracking-[0.01em] text-foreground'
  // A figure with nothing in it is left out, never a 0 (work list 311).
  const parts: [string, number][] = week ? ([['caught', week.caught], ['kept', week.kept], ['reviewed', week.reviewed], ['finished', week.finished]] as [string, number][]).filter(([, n]) => n > 0) : []
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[6vh]" onMouseDown={close}>
      <div
        role="dialog"
        aria-label="Close the week"
        data-close-week
        className={`flex max-h-[86vh] w-[min(36rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-(--mf-panel-shadow) ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b px-5 py-3">
          <WeekRing gone={gone} closed={closing} onClosed={() => ringClosed.current?.()} />
          <h2 className="font-heading text-heading font-semibold text-foreground">Close the week</h2>
          <span className="text-meta text-muted-foreground">{dated(monday)} to {dated(dayjs(monday).add(6, 'day'))}</span>
          <span className="flex-1" />
          <CloseBeside label="Leave, the week still open" onClose={onClose} className="-mr-2" />
        </div>
        <div className="flex flex-col gap-6 overflow-y-auto px-5 py-4">
          {/* Once a quarter: the season's part first. */}
          <SeasonPart />
          {/* What this week was meant to be (its Theme, set by last week's close): said first, to close the week against. */}
          {!!page?.fields.theme?.trim() && (
            <section data-close-meant>
              <h3 className={heading}>What you meant to do this week</h3>
              <p className="mt-1 text-body whitespace-pre-line text-foreground">{page.fields.theme}</p>
            </section>
          )}
          {/* 1. What went well. */}
          <section data-close-well>
            <h3 className={heading}>What went well</h3>
            {parts.length > 0 && (
              <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                {parts.map(([label, n]) => (
                  <span key={label} className="flex items-baseline gap-1.5">
                    <span className="font-heading text-[1.375rem] leading-none font-semibold text-foreground tabular-nums">{num(n)}</span>
                    <span className="text-control text-muted-foreground">{label}</span>
                  </span>
                ))}
              </p>
            )}
            {/* The Journal's one place to write (WRITE_BOX), as the Week's own "Summary" it is kept as: a ruled line here was
                a third kind of input for the same words. Its name is the part's heading above it. */}
            <div data-write-box data-close-field="well" className={`mt-2.5 flex flex-col ${WRITE_BOX}`} onMouseDown={writeHere}>
              <PlainField line journal vimStart="insert" value={well ?? page?.fields.summary ?? ''} onChange={setWell} placeholder="What went well, in a line" label="What went well" className="text-foreground" />
            </div>
            <p className="mt-1 text-control text-muted-foreground">Kept as the week's summary, on its page.</p>
          </section>

          {/* The plan held against the week: the biggest gaps between a task's length and its focus time. */}
          <PlannedVsDid monday={monday} heading={heading} />

          {/* 2. What moves on. */}
          <section data-close-moves>
            <h3 className={heading}>What moves on <span className="font-normal text-muted-foreground">{open.length ? `${num(Object.keys(chosen).length)} of ${num(open.length)} decided` : ''}</span></h3>
            {open.length ? (
              <ul className="mt-1.5 flex flex-col">
                {open.map((task, at) => (
                  <li key={task.id} data-close-task={task.id} data-cursor={at === cursor || undefined} onMouseMove={(event) => realMove(event) && setCursor(at)}
                    className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${at === cursor ? 'bg-accent/50' : ''}`}>
                    <span className={`line-clamp-2 min-w-0 flex-auto text-body hyphens-auto [overflow-wrap:break-word] ${chosen[task.id] === 'bin' ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{taskName(task.title).text}</span>
                    <Tags tags={taskName(task.title).tags} go={false} />
                    <span className="flex shrink-0 items-center gap-1">
                      {CHOICES.map((choice) => (
                        <button key={choice.id} type="button" aria-pressed={chosen[task.id] === choice.id} onClick={() => void choose(task, choice.id)}
                          className={`flex h-6 items-center gap-1 rounded-md px-2 text-control transition-colors ${chosen[task.id] === choice.id ? 'bg-foreground text-background' : `${at === cursor ? 'text-foreground' : 'text-muted-foreground'} hover:bg-accent hover:text-foreground`}`}>
                          {choice.label}<kbd className={`font-sans text-[0.6875rem] ${chosen[task.id] === choice.id ? '' : at === cursor ? 'text-(--mf-muted-strong)' : 'text-muted-foreground'}`}>{choice.key}</kbd>
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : still && <p className="mt-1 text-body text-muted-foreground">Nothing left open this week. A clean finish.</p>}
          </section>

          {/* Does next week fit: each day's meetings and tasks against the working day. */}
          <WeekFit monday={nextMonday} />

          {/* 3. The one thing for next week. */}
          <section data-close-one>
            <h3 className={heading}>The one thing for next week</h3>
            {/* ↵ closes the week, never the ↵ that picks a word in a Japanese or Chinese input (the editor waits for it). */}
            <div data-write-box data-close-field="one" className={`mt-1.5 flex flex-col ${WRITE_BOX}`} onMouseDown={writeHere}>
              <PlainField line journal vimStart="insert" value={one ?? ahead?.fields.theme ?? ''} onChange={setOne} placeholder="If only one thing gets done, it is…" label="The one thing for next week"
                onKey={(event) => void (event.key === 'Enter' && !event.shiftKey && (event.preventDefault(), finish()))} className="text-foreground" />
            </div>
            <p className="mt-1 text-control text-muted-foreground">It heads next week's page.</p>
          </section>
        </div>
        <div className="flex items-center gap-2 border-t px-5 py-3">
          <span className="flex-1" />
          <Button size="sm" onClick={finish} disabled={closing}>Close the week <Kbd>⌘↵</Kbd></Button>
        </div>
      </div>
    </div>
  )
}

/** The week as a ring: a seventh a day, the days gone by drawn, closed all the way round once the week is. */
function WeekRing({ gone, closed, onClosed }: { gone: number; closed: boolean; /** Its closing drawn to the end. */ onClosed?: () => void }): React.JSX.Element {
  const r = 9
  const around = 2 * Math.PI * r
  return (
    <svg data-week-ring={closed ? 'closed' : 'open'} viewBox="0 0 24 24" className="size-6 shrink-0 -rotate-90" aria-hidden>
      <circle cx="12" cy="12" r={r} fill="none" stroke="var(--border)" strokeWidth="2.5" />
      <motion.circle cx="12" cy="12" r={r} fill="none" stroke="var(--tt-brand-color-400)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={around}
        initial={false} animate={{ strokeDashoffset: around * (1 - (closed ? 1 : Math.min(gone, 6.4) / 7)) }}
        transition={{ duration: calm() ? 0 : 0.7, ease: EASE }} onAnimationComplete={() => closed && onClosed?.()} />
    </svg>
  )
}
