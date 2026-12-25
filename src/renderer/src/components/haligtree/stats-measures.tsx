import { useRef, useState, type ReactNode } from 'react'

import { TIP } from '@/lib/float'
import { PRIVATE, leftOut } from '@/lib/report-words'
import { chime } from '@/lib/sound'
import { taskName } from '@/lib/tasks'
import { haligtree, useLive, type Task } from '@/lib/haligtree'
import { dated, dayjs, dayKey, howLong, num, plural } from '../../../../main/dates'
import type { Measure, Over, Reach, Sum } from '../../../../main/over-time'
import { openWrap } from './digest-out'
import { RowMenu } from './row-menu'
import { taskMenu, useTaskNow } from './tasks-view'
import { Rolling, VirtualList } from './ui'

/**
 * One thing Stats counts: what it is called, what makes it count, and which way it went in the words of its part's
 * sentence (more, less, about as much). `share`: out of every 100, and what there was none of; `mean`: an average of days.
 */
export type Told = { id: Measure; name: string; why: string; time?: boolean; mean?: boolean; share?: string; says: [more: string, less: string, same: string] }

const NOW: Record<Reach, string> = { 3: 'the 3 months before', 12: 'the year before', all: 'your first year' }
export const besideSaid = (over: Over): string => NOW[over.reach]

/** The number to show: a count, minutes, a share out of 100 or an average. Null where there was nothing to take it from. */
const valueOf = (m: Told, sum: Sum): number | null => (m.share || m.mean ? (sum.of ? (sum.n / sum.of) * (m.share ? 100 : 1) : null) : sum.n)
export const said = (m: Told, sum: Sum): string => {
  const n = valueOf(m, sum)
  return n === null ? m.share ?? 'No notes' : m.time ? howLong(n) : m.share ? `${num(Math.round(n))}%` : m.mean ? (n < 1 ? 'Under a day' : plural(Math.round(n), 'day')) : num(Math.round(n))
}
export const counted = (over: Over, m: Told): boolean => { const { all, was } = over.of[m.id]; return m.share || m.mean ? !!all.of : !!(all.n || was?.n) }

/** 1 up, -1 down, 0 within a twentieth of what it was; null with nothing to set it beside. */
export function wentOf(over: Over, m: Told): 1 | 0 | -1 | null {
  const { now, was } = over.of[m.id]
  const [a, b] = [valueOf(m, now), was && valueOf(m, was)]
  if (a === null || b === null) return null
  // A share or an average of a handful swings on one answer: it goes no way until there are twenty on each side.
  if ((m.share || m.mean) && Math.min(now.of ?? 0, was?.of ?? 0) < 20) return null
  const by = m.share ? (a - b) / 100 : b ? a / b - 1 : a ? 1 : 0
  return Math.abs(by) < 0.05 ? 0 : by > 0 ? 1 : -1
}
/** Beside the span before it, the change first; or why there is nothing to set it beside. */
function against(over: Over, m: Told): [lead: string, rest: string] {
  const { now, was, since } = over.of[m.id]
  const [a, b] = [valueOf(m, now), was && valueOf(m, was)]
  if (!was) return ['Nothing to compare yet', since > over.from ? `Counted since ${dated(since)}.` : over.reach === 'all' ? 'This needs two years of counting.' : 'The time before this was not counted.']
  const then = `${said(m, was)} in ${besideSaid(over)}${over.reach === 'all' ? `, ${said(m, now)} in the last one` : ''}`
  if (a === null || b === null) return [b === null ? 'Nothing to compare' : 'None this time', then]
  if (!m.share && !m.mean && !b) return [a ? 'None before' : 'The same', then]
  const gap = Math.round(m.share || m.mean ? a - b : (a / b - 1) * 100)
  const n = m.share ? plural(Math.abs(gap), 'point') : m.mean ? plural(Math.abs(gap), 'day') : `${num(Math.abs(gap))}%`
  return [!gap ? 'The same' : `${n} ${m.share ? (gap > 0 ? 'up' : 'down') : m.mean ? (gap > 0 ? 'longer' : 'shorter') : gap > 0 ? 'more' : 'less'}`, then]
}

const named = ({ from, id }: Over['cols'][number]): string => (id.startsWith('week:') ? `Week of ${dated(dayjs(id.slice(5)))}` : dayjs(from).format('MMMM YYYY'))
/** What stands under the bars: the months the weeks fall in, the months by their first letters, or the years. */
function marksOf(cols: Over['cols']): string[] {
  const months = cols[0].id.startsWith('month:')
  return cols.map(({ from }, i) => {
    const [at, before] = [dayjs(from), i ? dayjs(cols[i - 1].from) : null]
    // The first one's own mark only where the next is not right beside it: “Sept” ran into “Oct”.
    const next = cols.findIndex((one) => (months && cols.length > 14 ? dayjs(one.from).year() !== at.year() : dayjs(one.from).month() !== at.month()))
    if (!i && next > 0 && next <= cols.length / 12 && (cols.length > 14 || !months)) return ''
    if (months) return cols.length > 14 ? (!before || at.year() !== before.year() ? String(at.year()) : '') : at.format('MMM').slice(0, cols.length > 8 ? 1 : 3)
    return cols.length < 6 ? at.format('D MMM') : !before || at.month() !== before.month() ? at.format('MMM') : ''
  })
}

/** Its bars, one a week or a month: pointed at, or walked to with ← and →, one says its number; pressed, it opens that week's or month's digest. */
function Bars({ over, m }: { over: Over; m: Told }): React.JSX.Element {
  const { by, since } = over.of[m.id]
  const [on, setOn] = useState(-1)
  const { cols } = over
  const today = dayKey()
  const values = by.map((one) => valueOf(m, one) ?? 0)
  const top = m.share ? 100 : Math.max(...values, 1e-9)
  // The last one pointed at stays put as its words fade out.
  const last = useRef(0)
  if (on >= 0) last.current = on
  const at = Math.min(last.current, cols.length - 1)
  const share = (at + 0.5) / cols.length
  const open = (i: number): void => (chime('open'), openWrap(cols[i].id))
  const words = (i: number): string => `${named(cols[i])}${cols[i].to >= today ? ', so far' : ''}`
  return (
    <div className="mf-st-chart" data-chart={m.id} role="group" tabIndex={0} aria-label={`${m.name}, ${cols[0].id.startsWith('week:') ? 'by week' : 'by month'}. Arrow keys go from one to the next, Return opens its digest.`}
      onPointerLeave={() => setOn(-1)} onBlur={() => setOn(-1)}
      onKeyDown={(event) => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
        if (step) (event.preventDefault(), event.stopPropagation(), setOn((was) => (was < 0 ? cols.length - 1 : Math.max(0, Math.min(cols.length - 1, was + step)))))
        else if (event.key === 'Enter' && on >= 0) (event.preventDefault(), event.stopPropagation(), open(on))
      }}>
      <div className="mf-st-bars">
        {cols.map((col, i) => (
          <button key={col.id} type="button" tabIndex={-1} data-bar={col.id} data-n={values[i]} data-now={col.to >= today || undefined} data-on={i === on || undefined} data-none={(!values[i] && col.to >= since) || undefined}
            aria-label={`${words(i)}: ${said(m, by[i])}`} style={{ '--h': `${(values[i] / top) * 100}%` } as React.CSSProperties} onPointerEnter={() => setOn(i)} onClick={() => open(i)}><i /></button>
        ))}
      </div>
      <div aria-hidden className="mf-st-ends">{marksOf(cols).map((one, i) => one && <span key={i} style={{ left: `${((i + 0.5) / cols.length) * 100}%` }}>{one}</span>)}</div>
      <div aria-hidden className={`mf-st-tell ${TIP}`} data-on={on >= 0 || undefined} style={{ left: `${share * 100}%`, translate: `-${share * 100}% 0` }}><b>{said(m, by[at])}</b>{words(at)}</div>
    </div>
  )
}

/** One thing counted, in a box of its own: its number, what it stood at before, its bars, and what stands behind it folded under. */
export function MeasureBox({ over, m, children }: { over: Over; m: Told; children?: ReactNode }): React.JSX.Element {
  const [lead, rest] = against(over, m)
  return (
    <div className="mf-st-box" data-measure={m.id} data-all={over.of[m.id].all.n}>
      <div className="mf-st-in">
        <h3>{m.name}</h3>
        <p className="mf-st-why">{m.why}{m.id === 'words' && ` ${leftOut([over.from, over.of.words.since].sort()[1])}`}</p>
        <div className="mf-st-figure">
          <span className="mf-st-big mf-worn"><Rolling text={said(m, over.of[m.id].all)} /></span>
          <p><strong>{lead}</strong>{rest}</p>
        </div>
        <Bars over={over} m={m} />
      </div>
      <div>{children}</div>
    </div>
  )
}

export type Item = { key: string; name: ReactNode; /** Under its name. */ what?: string; value: string; /** Before its name. */ face?: ReactNode; /** What it opens. */ type?: string; id?: string }
/** What a thing in a list is called, and what it opens. Named as anything private is, when it is. */
export const itemOf = (type: string, { id, name }: { id: string; name: string | null }, value: string, what?: string): Item =>
  ({ key: id || name || value, name: name === null ? PRIVATE : (type === 'task' ? taskName(name).text : name) || (type === 'capture' ? 'A note with no words' : 'No name'), what, value, ...(id && { type, id }) })

const LONG = 12
/** A list behind a number: each thing opens. A long one scrolls in its own box, drawn as you go. */
export function Items({ rows, note }: { rows: Item[]; note?: ReactNode }): React.JSX.Element {
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const now = useTaskNow()
  const row = (one: Item): React.JSX.Element => {
    const inside = <>{one.face}<span className="private-text">{one.name}{one.what && <small>{one.what}</small>}</span><b>{one.value}</b></>
    if (!one.id) return <div className="mf-st-row">{inside}</div>
    const open = (): void => (chime('open'), window.api.openInHome(one.type as 'task', one.id!))
    const button = <button type="button" className="mf-st-row" data-stats-opens={`${one.type}:${one.id}`} onClick={open}>{inside}</button>
    const task = one.type === 'task' ? tasks.find(({ id }) => id === one.id) : undefined
    return task ? <RowMenu items={taskMenu(task, { open, now })}>{button}</RowMenu> : button
  }
  return (
    <>
      {note && <p className="mf-st-note">{note}</p>}
      {rows.length > LONG
        ? <div className="mf-st-long mf-more"><VirtualList items={rows} keyOf={(one) => one.key} estimate={34} rowClass="">{row}</VirtualList></div>
        : <div className="mf-st-rows">{rows.map((one) => <div key={one.key}>{row(one)}</div>)}</div>}
    </>
  )
}
