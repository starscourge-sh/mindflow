import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { chime, binSound } from '@/lib/sound'
import { isKey, keySaid } from '@/lib/keys'
import { EASE, still as calm, useByKeys } from '@/lib/motion'
import { useLive, haligtree, type Counts, type PeriodPage, type Task } from '@/lib/haligtree'
import { nonZero } from '@/lib/nonzero'
import { Kbd, Tags, listEnd, toast, writeHere } from './ui'
import { PlainField, type PlainHandle } from './presets'
import { tellTyped } from '@/lib/same-words'
import { onTodayIn, taskName, todayInOrder } from '@/lib/tasks'
import { shiftTo } from './tasks-view'
import { ClosingRows, useClosing } from './closing-rows'
import { WeekFit } from './week-fit'
import { PlannedVsDid } from './planned-did'
import { MANY, Sheet, SheetKey, SheetKeys } from './sheet'
import { dated, dayjs, dayKey, num } from '../../../../main/dates'
import { SeasonPart } from './season'
import { dueWraps, openWrap, worthWrapping } from './digest-out'

/**
 * Closing the week, Close the day's Sunday-evening sibling, in three short
 * parts: what went well (the week's numbers, and a line kept as the week's
 * summary); what moves on (each task still open: Next week, Maybe or the
 * Bin, N, S, B); and the one thing for next week, kept as next week's theme.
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
  { id: 'bin', label: 'Bin', key: 'B' }
]

function Pass({ onClose }: { onClose: () => void }): React.JSX.Element {
  // Opened by a key it is simply there, read once: a click inside never plays the entrance after.
  const keyed = useByKeys(true)
  const monday = mondayNow()
  const nextMonday = dayKey(dayjs(monday).add(7, 'day'))
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const week = useLive(() => window.api.haligtree<Counts>('digest:week'), null as Counts | null)
  const page = useLive(() => haligtree.period(`week:${monday}`), null as PeriodPage | null, [monday])
  const ahead = useLive(() => haligtree.period(`week:${nextMonday}`), null as PeriodPage | null, [nextMonday])
  // Monday is day 1: the days of this week gone by, today counted.
  const gone = ((new Date().getDay() + 6) % 7) + 1
  // In Today's own order (lib/tasks.ts todayInOrder), as Tasks › Today lists them; those waiting on someone after.
  const pass = useClosing<Choice>(tasks, (all) => {
    const place = new Map(todayInOrder(all, { frog: null, open: () => true }).tasks.map((task, at) => [task.id, at]))
    return all.filter(onTodayIn(all)).sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity))
  // “Next week” is next Monday, at the time it had.
  }, (task, choice) => (choice === 'bin' ? { status: 'dropped' } : choice === 'someday' ? { due: null, plan: 'someday' } : { due: shiftTo(8 - gone, task.dueAt) }))
  const { open, chosen } = pass
  const [well, setWell] = useState<string | null>(null)
  const [one, setOne] = useState<string | null>(null)
  const wellField = useRef<PlainHandle>(null)
  const oneField = useRef<PlainHandle>(null)
  const [closing, setClosing] = useState(false)
  const ringClosed = useRef<(() => void) | null>(null)
  const choose = (task: Task, choice: Choice): Promise<unknown> => pass.choose(task, choice).then((lot) => lot.length && (choice === 'bin' ? binSound() : chime(choice === 'someday' ? 'later' : 'move')))
  /** All of them sent to one place at once; pressed again, all put back as they were. */
  const every = (choice: Choice): boolean => open.length > 0 && open.every((task) => chosen[task.id] === choice)
  const sendAll = (choice: Choice): void => {
    if (every(choice)) return void pass.put(open, null).then(() => chime('undo'))
    void pass.put(open, choice).then(() => (choice === 'bin' ? binSound() : chime(choice === 'someday' ? 'later' : 'move')))
  }
  const save = (period: string, key: string, text: string | null): Promise<unknown> | null =>
    text === null ? null : haligtree.savePeriod(period, { fields: { [key]: text.trim() || null } })
  const finish = (): void => {
    if (closing) return
    // The sheet goes once the ring has closed (its own animation's end, WeekRing onClosed) and the week is saved, both.
    const ring = new Promise<void>((done) => void (ringClosed.current = done))
    setClosing(true)
    tellTyped('period', `week:${monday}`, wellField.current?.typed() ?? '')
    tellTyped('period', `week:${nextMonday}`, oneField.current?.typed() ?? '')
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
      const task = pass.on
      const end = listEnd(event)
      if (end) (event.preventDefault(), pass.end(end === 'last'))
      else if (isKey(event, 'J') || event.key === 'ArrowDown') (event.preventDefault(), pass.down())
      else if (isKey(event, 'K') || event.key === 'ArrowUp') (event.preventDefault(), pass.up())
      else if (task && ['n', 's', 'b', 'd'].includes(keySaid(event).toLowerCase())) (event.preventDefault(), void choose(task, ({ n: 'next', s: 'someday', b: 'bin', d: 'bin' } as const)[keySaid(event).toLowerCase() as 'n' | 's' | 'b' | 'd']))
      else return
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // A figure with nothing in it is left out, never a 0 (work list 311).
  const parts = week ? nonZero([
    { n: week.captures, said: week.captures === 1 ? 'note added' : 'notes added' }, { n: week.gems, said: week.gems === 1 ? 'gem made' : 'gems made' },
    { n: week.reviews, said: week.reviews === 1 ? 'card answered' : 'cards answered' }, { n: week.tasksDone, said: week.tasksDone === 1 ? 'task finished' : 'tasks finished' }
  ]) : []
  const decided = open.filter((task) => chosen[task.id]).length
  const [from, to] = [dayjs(monday), dayjs(monday).add(6, 'day')]
  const meant = page?.fields.theme?.trim()
  return (
    <Sheet label="Close the week" width={540} keyed={keyed} onClose={close} mark={{ 'data-close-week': '' }}>
      <div className="flex items-start gap-3">
        <h2 className="min-w-0 flex-1">Close the week</h2>
        <WeekRing gone={gone} closed={closing} onClosed={() => ringClosed.current?.()} />
      </div>
      {/* What this week was meant to be (its theme, set by last week's close): said first, to close the week against. */}
      <p className="sht-say -mt-0.5! pr-9">{from.month() === to.month() ? from.date() : dated(monday, 'D MMMM')} to {dated(to, 'D MMMM')}.{meant && <span data-close-meant className="whitespace-pre-line"> What you meant to do: <span className="text-foreground">{meant}</span></span>}</p>
      <div className="sht-body mf-more">
        {/* Once a quarter: the season's part first. */}
        <SeasonPart />
        {/* 1. What went well: the week in figures, and the line kept of it. */}
        <section data-close-well>
          {parts.length > 0 && (
            <div className="sht-week">
              {parts.map(({ n, said }) => <div key={said} data-week-count={n}><div className={`sht-big mf-worn ${n > 9999 ? 'text-[30px]' : 'text-[42px]'}`}>{num(n)}</div><small>{said}</small></div>)}
            </div>
          )}
          <h3 className="sht-q">What went well</h3>
          {/* A line to write on, as the brain dump's was (the owner, 24 Dec): no box, a dashed line under the words, which grows. */}
          <div data-write-box data-close-field="well" className="sht-ruled" onMouseDown={writeHere}>
            <PlainField handle={wellField} line journal vimStart="insert" value={well ?? page?.fields.summary ?? ''} onChange={setWell} placeholder="What went well, in a line" label="What went well" className="text-foreground" />
          </div>
          <p className="sht-say">Kept as the week’s summary, on its page.</p>
        </section>

        {/* The plan held against the week: the biggest gaps between a task's length and its focus time. */}
        <PlannedVsDid monday={monday} heading="sht-q" />

        {/* 2. What moves on: a choice for each, or one for all of them where there are many. */}
        <section data-close-moves>
          {open.length ? (
            <>
              <div className="sht-q">
                <h3>{num(open.length)} still to do</h3>
                <small className="tabular-nums">{num(decided)} of {num(open.length)} decided</small>
                {open.length > MANY && (
                  <span data-close-all role="group" aria-label="All of them" className="ml-auto flex items-center gap-2">
                    <small className="font-normal text-(--soft)">All of them:</small>
                    <span className="sht-seg my-0!">
                      {CHOICES.map((choice) => <button key={choice.id} type="button" aria-pressed={every(choice.id)} title={every(choice.id) ? 'Put them all back' : undefined} onClick={() => sendAll(choice.id)}>{choice.label}</button>)}
                    </span>
                  </span>
                )}
              </div>
              <ClosingRows long closing={pass} row="sht-row">
                {({ task, rides, fold }) => (
                  <>
                    <span className={`sht-name private-text ${chosen[task.id] === 'bin' || task.status === 'done' ? 'text-(--soft) line-through' : rides ? 'text-(--soft)' : ''}`}>{taskName(task.title).text}</span>
                    <Tags tags={taskName(task.title).tags} go={false} />
                    {fold}
                    {rides ? <span className="sht-soft shrink-0">{rides}</span> : (
                      <span className="sht-seg">
                        {CHOICES.map((choice) => <button key={choice.id} type="button" aria-pressed={chosen[task.id] === choice.id} title={choice.key} onClick={() => void choose(task, choice.id)}>{choice.label}</button>)}
                      </span>
                    )}
                  </>
                )}
              </ClosingRows>
            </>
          ) : pass.loaded && <><h3 className="sht-q">Still to do</h3><p className="sht-say">Nothing left open this week. A clean finish.</p></>}
        </section>

        {/* Does next week fit: each day's meetings and tasks against the working day. */}
        <div className="mt-[17px]"><WeekFit monday={nextMonday} /></div>

        {/* 3. The one thing for next week. */}
        <section data-close-one>
          <h3 className="sht-q">The one thing for next week</h3>
          {/* ↵ closes the week, never the ↵ that picks a word in a Japanese or Chinese input (the editor waits for it). */}
          <div data-write-box data-close-field="one" className="sht-ruled" onMouseDown={writeHere}>
            <PlainField handle={oneField} line journal vimStart="insert" value={one ?? ahead?.fields.theme ?? ''} onChange={setOne} placeholder="If only one thing gets done, it is…" label="The one thing for next week"
              onKey={(event) => void (event.key === 'Enter' && !event.shiftKey && (event.preventDefault(), finish()))} className="text-foreground" />
          </div>
          <p className="sht-say">It heads next week’s page.</p>
        </section>
      </div>
      <div className="sht-foot">
        {open.length > 0 && <span className="sht-left"><Kbd>N</Kbd> <Kbd>S</Kbd> <Kbd>B</Kbd> choose for the lit one</span>}
        <SheetKeys>
          <SheetKey bare data-close-beside="" cap="Esc" capSaid="Escape" onClick={close}>Not yet</SheetKey>
          <SheetKey main cap="⌘↵" capSaid="Command Return" onClick={finish} disabled={closing}>Close the week</SheetKey>
        </SheetKeys>
      </div>
    </Sheet>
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
