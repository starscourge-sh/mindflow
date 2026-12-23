import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Clock, History, RotateCcw, type LucideIcon } from 'lucide-react'

import { Quill, Sun } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { ISLAND } from '@/lib/float'
import { glideWay } from '@/lib/motion'
import type { ChartSpan } from '@/lib/haligtree'
import { spanBefore } from '@/lib/span-before'
import type { View, WeekField } from '@/lib/week-field'
import { css, inks, ramp, useWorn } from '@/lib/worn'
import { dated, dayjs, dayKey, hourMark, hourSpan, hourWords, howLong, num, weekdayName } from '../../../../main/dates'
import type { HoursOf, WeekHours } from '../../../../main/book-charts'
import { TabChips } from './tab-chips'
import { Fades, Grows } from './ui'
import './week-chart.css'

/**
 * One thing the chart can show: what it is called, how its hours are said, and those hours. `extra` is the rule it is
 * counted by; `least`, the smallest amount that fills the height; `minutes`, a length of time and not a number of things.
 */
export type WeekChoice = {
  id: string; tab: string; short: string; icon: LucideIcon; one: string; many: string; say: string; none: string; extra: string; least: number; minutes?: true
  hours: HoursOf
}
/** What a book is counted by, each a line here and its hours in main/book-charts.ts. */
const COUNTED: (Omit<WeekChoice, 'hours'> & { id: keyof WeekHours })[] = [
  { id: 'added', tab: 'Notes you added', short: 'Added', icon: Quill as LucideIcon, one: 'note you added', many: 'notes you added', say: 'the more notes you added then', none: 'No notes added', extra: 'Every kind counts: notes, quotes, questions, links and saved words.', least: 4 },
  { id: 'focus', tab: 'Focus time', short: 'Focus', icon: Clock, one: 'of focus time', many: 'of focus time', say: 'the longer you focused then', none: 'No focus time', extra: 'Pauses and breaks don’t count.', least: 60, minutes: true },
  { id: 'opened', tab: 'Older notes you opened', short: 'Opened', icon: History, one: 'older note you opened', many: 'older notes you opened', say: 'the more older notes you opened then', none: 'No older notes opened', extra: 'A note counts once a day, after 10 seconds open.', least: 4 },
  { id: 'journal', tab: 'Journaling', short: 'Journaling', icon: Sun as LucideIcon, one: 'time you journaled', many: 'times you journaled', say: 'the more often you journaled then', none: 'No journaling', extra: 'An hour counts once, however much you wrote in it.', least: 4 }
]
/** A span's hours (`haligtree.weekHours`) as the chart's choices. */
export const weekChoices = (data: WeekHours): WeekChoice[] => COUNTED.map((one) => ({ ...one, hours: data[one.id] }))
const sum = (list: number[]): number => list.reduce((all, n) => all + n, 0)
const day = (at: number): string => weekdayName((Math.floor(at / 24) + 1) % 7)
const any = ({ hours }: WeekChoice): boolean => sum(hours.now) >= 0.5

/**
 * A week as a field of columns, one for each hour of each day, a span's days added up: how many notes were added, how
 * long the focus was, or whatever else it is handed. Turned by dragging or seen from above; a column pressed comes
 * close. It draws the choices there is anything in (one of them needs no tabs; none, and there is no chart) and knows
 * nothing of the page round it. The painter (lib/week-field.ts) is loaded as it is first shown, and let go with it.
 */
export function WeekChart({ span, choices }: { span: ChartSpan; choices: WeekChoice[] }): React.JSX.Element | null {
  return choices.some(any) ? <Week span={span} choices={choices} /> : null
}

function Week({ span, choices }: { span: ChartSpan; choices: WeekChoice[] }): React.JSX.Element {
  const worn = useWorn()
  // Each keeps its colour whichever of the others are left out.
  const shown = inks(worn, choices.length).map((hue, i) => ({ ...choices[i], hue })).filter(any)
  const [asked, setAsked] = useState(shown[0].id)
  const said = shown.find((one) => one.id === asked) ?? shown[0]
  const { id: what, hue } = said
  const [above, setAbove] = useState(false)
  // The column under the pointer or the keys, or held close; `n` counts the card's openings.
  const [pick, setPick] = useState({ at: -1, held: false, last: 0, n: 0 })
  const [{ moved, small }, setView] = useState({ moved: false, small: false })
  const [field, setField] = useState<WeekField | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const seen = useRef<View | null>(null)
  const picked = useRef(-1)

  // The card stands beside its column's top, wherever that will be at rest; it comes up in its place and glides from column to column.
  const place = useRef(() => {
    const [box, view] = [card.current, seen.current]
    if (!box) return
    if (picked.current < 0) return void box.removeAttribute('data-on')
    if (!view?.top || view.at !== picked.current) return
    const shut = !box.hasAttribute('data-on')
    const fresh = shut && Number(getComputedStyle(box).opacity) < 0.05
    if (fresh) box.style.transition = 'none'
    if (view.W < 480) box.style.translate = '6px 6px'
    else {
      const [w, h] = [box.offsetWidth, box.offsetHeight]
      const right = view.top[0] + 22 + w < view.W - 6
      box.style.translate = `${Math.round(Math.max(6, Math.min(view.W - w - 6, right ? view.top[0] + 22 : view.top[0] - w - 22)))}px ${Math.round(Math.max(view.moved && right ? 48 : 6, Math.min(view.H - h - 6, view.top[1] - h * 0.35)))}px`
    }
    if (fresh) {
      void box.offsetWidth
      box.style.transition = ''
    }
    if (shut) box.setAttribute('data-on', '')
  })
  useLayoutEffect(() => {
    picked.current = pick.at
    place.current()
  }, [pick])

  useEffect(() => {
    let gone = false
    let made: WeekField | null = null
    void import('@/lib/week-field').then(({ weekField }) => {
      if (gone || !stage.current || !canvas.current) return
      made = weekField(stage.current, canvas.current, {
        dayName: (d) => day(d * 24), hourName: (h, tight) => (tight ? hourMark(h).replace(' ', '') : hourMark(h)),
        onPick: (at, held) => setPick((was) => ({ at, held, last: at < 0 ? was.last : at, n: was.at < 0 && at >= 0 ? was.n + 1 : was.n })),
        onView: (view) => {
          seen.current = view
          setView((was) => (was.moved === view.moved && was.small === view.W < 480 ? was : { moved: view.moved, small: view.W < 480 }))
          place.current()
        }
      })
      setField(made)
    })
    return () => {
      gone = true
      made?.stop()
    }
  }, [])
  const { now, before, since } = said.hours
  useEffect(() => field?.wear(hue, worn), [field, worn, what]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => field?.set(now, said.least), [field, now, said.least])

  const count = (n: number): string => (said.minutes ? howLong(Math.round(n)) : num(n))
  const all = Math.round(sum(now))
  const prior = spanBefore(span.period, span.from, span.to, dayKey())
  const whole = (from: string): string => (span.period === 'year' ? dayjs(from).format('YYYY') : span.period === 'month' ? dayjs(from).format('MMMM') : 'the week before')
  // The span before is read over as many days as this one has had, and says so.
  const then = prior.whole ? `In ${whole(prior.from)}` : `By ${dated(prior.till, 'D MMMM')}`
  const old = before && Math.round(sum(before))
  const way = (a: number, b: number): 'up' | 'down' | 'same' => (a > b ? 'up' : a < b ? 'down' : 'same')
  const less = said.minutes ? 'less' : 'fewer'
  const change = old ? Math.round(((all - old) / old) * 100) : 0
  const added = since ? `everything since ${dated(since, 'D MMMM')}` : span.period === 'week' ? 'the week' : dayKey() < span.to ? `${whole(span.from)} so far` : `all of ${whole(span.from)}`

  // Three hours at most and one day, and never one picked out of several that did the same.
  const fourth = Math.max(1, Math.round([...now].sort((a, b) => b - a)[3]))
  const peaks = now.map((n, at) => ({ n: Math.round(n), at })).filter(({ n }) => n > fourth).sort((a, b) => b.n - a.n || a.at - b.at)
  const days = Array.from({ length: 7 }, (_, d) => Math.round(sum(now.slice(d * 24, d * 24 + 24))))
  const best = days.indexOf(Math.max(...days))

  const at = pick.last
  const [here, had] = [Math.round(now[at]), before && Math.round(before[at])]
  const hours = now.slice(Math.floor(at / 24) * 24, Math.floor(at / 24) * 24 + 24)
  const [dayAll, dayMost] = [sum(hours), Math.max(1, ...hours)]
  const shade = ramp(hue, worn).hue

  return (
    <div data-chart="week" data-week-what={what} className={cn(ISLAND, 'mf-week divide-y divide-border/60 rounded-xl text-body leading-relaxed text-muted-foreground')} style={{ '--hi': css(hue) } as React.CSSProperties}>
      <Grows inner="px-4 py-3">
        <Fades className="w-full text-pretty">
          {`Each column is one hour of one day of the week, with ${added} added up. The taller it is, ${said.say}. ${said.extra}`}
        </Fades>
      </Grows>
      <div>
        <div className="flex flex-wrap justify-end gap-x-3 gap-y-1 px-2 pt-2.5">
          {shown.length > 1 && <TabChips className="mr-auto" name="week-what" data="week-tab" value={what} onChange={(next) => (setAsked(next), field?.home())}
            tabs={shown.map((one) => ({ value: one.id, label: small ? one.short : one.tab, tip: small ? one.tab : undefined, icon: one.icon, tint: css(one.hue) }))} />}
          <TabChips name="week-seen" data="week-seen" value={above ? 'above' : 'round'} onChange={(next) => (setAbove(next === 'above'), field?.above(next === 'above'))}
            tabs={[{ value: 'round', label: 'In 3D', tint: css(hue) }, { value: 'above', label: 'From above', tint: css(hue) }]} />
        </div>
        <div ref={stage} data-week-stage tabIndex={0} role="group" aria-roledescription="chart" className="mf-week-stage"
          aria-label={`${said.tab} by hour and day: ${count(all)} in all${peaks.length ? `, most on ${day(peaks[0].at)} from ${hourSpan(peaks[0].at % 24)}` : ''}. Arrow keys go from column to column, Return brings one close, Shift with the arrows turns it.`}>
          <canvas ref={canvas} aria-hidden className={above ? 'cursor-default' : 'cursor-grab'} />
          <Button variant="secondary" size="sm" data-week-back inert={!moved} onClick={() => field?.home()} className={cn('absolute top-2.5 right-3 transition-opacity duration-200 ease-(--mf-ease)', !moved && 'opacity-0')}>
            <RotateCcw className="size-3.5" /> Reset view
          </Button>
          <div ref={card} data-week-card aria-live="polite" aria-hidden={pick.at < 0} className="mf-week-card">
            {/* Shut, it is made ready unseen; open, only its words change, and they fade. */}
            <div key={pick.n}>
              <p className="flex justify-between gap-3"><strong><Fades>{day(at)}</Fades></strong><Fades>{hourSpan(at % 24)}</Fades></p>
              <p className="mf-week-lead"><Fades by={`${what}:${at}:${here}`}>{here ? <><b>{count(here)}</b> {here === 1 ? said.one : said.many}</> : <span className="text-body font-semibold text-foreground">{said.none}</span>}</Fades></p>
              {had !== null && (
                <>
                  <p className="flex justify-between gap-3">{then}<b><Fades>{had ? count(had) : 'None'}</Fades></b></p>
                  <p className="flex justify-between gap-3">Change<b><Fades by={`${here - had}`}><span data-way={way(here, had)}>{here === had ? 'The same' : `${count(Math.abs(here - had))} ${here > had ? 'more' : less}`}</span></Fades></b></p>
                </>
              )}
              <p className="flex justify-between gap-3"><Fades>{`Share of ${day(at)}`}</Fades><b><Fades>{dayAll >= 0.5 ? `${Math.round((now[at] / dayAll) * 100)}%` : 'Nothing that day'}</Fades></b></p>
              <div aria-hidden className="mf-week-day">{hours.map((n, h) => <i key={h} data-me={h === at % 24 || undefined} style={{ height: `${n ? Math.max(6, (n / dayMost) * 100) : h === at % 24 ? 4 : 0}%` }} />)}</div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-3 text-meta">
          <span className="flex items-center gap-[0.1875rem]"><Fades className="mr-1.5">{said.minutes ? 'Less' : 'Fewer'}</Fades>
            {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} aria-hidden className="mf-week-key" style={{ background: css(shade(i / 5)) }} />)}<span className="ml-1.5">More</span></span>
          <Fades>{above ? 'Press a square to see it close up.' : 'Drag to turn it. Press a column to see it close up.'}</Fades>
        </div>
      </div>
      <Grows inner="mf-week-facts text-meta">
        <div>
          <h3><Fades>{said.minutes ? said.tab : said.many[0].toUpperCase() + said.many.slice(1)}</Fades></h3>
          <b className="text-lead"><Fades>{count(all)}</Fades></b>
          <Fades by={`${what}:${change}:${old}:${since}`}>
            {old ? <><span data-way={way(all, old)} className="mf-week-moved">{all === old ? null : all > old ? <ArrowUpRight aria-hidden /> : <ArrowDownRight aria-hidden />}{change === 0 ? 'About the same' : change >= 200 ? `${num(Math.round(all / old))} times as ${said.minutes ? 'much' : 'many'}` : `${num(Math.abs(change))}% ${all > old ? 'more' : less}`}</span><span className="mt-1 block">{count(old)} {then.replace(/^[IB]/, (letter) => letter.toLowerCase())}</span></>
              : since ? `Since ${dated(since, 'D MMMM')}` : null}
          </Fades>
        </div>
        {peaks.length > 0 && (
          <div>
            <h3>Your {peaks.length > 1 ? `${num(peaks.length)} busiest hours` : 'busiest hour'} of the week</h3>
            {peaks.map((one, i) => {
              const close = pick.held && pick.at === one.at
              return (
                <button key={i} type="button" data-week-peak={one.at} aria-pressed={close} onClick={() => (close ? field?.home() : field?.fly(one.at), stage.current?.scrollIntoView({ block: 'nearest', behavior: glideWay() }))} className="mf-week-peak">
                  <Fades className="truncate">{`${day(one.at)}, ${hourWords(one.at % 24)}`}</Fades><Fades className="shrink-0 text-muted-foreground">{count(one.n)}</Fades>
                </button>
              )
            })}
          </div>
        )}
        {all >= 5 && days.filter((n) => n === days[best]).length === 1 && (
          <div>
            <h3>Your busiest day of the week</h3>
            <b className="text-body leading-normal"><Fades>{day(best * 24)}</Fades></b>
            <span className="block"><Fades>{`${count(days[best])}, ${Math.round((days[best] / all) * 100)}% of ${said.minutes ? 'all of it' : 'them all'}`}</Fades></span>
          </div>
        )}
      </Grows>
    </div>
  )
}
