import { haligtree, useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { useState } from 'react'
import { Ends, Funnel, MonoCard, PillBars, Spline, Switch, ToneBar, Chip, useHover } from './mono-card'
import { inkShade } from '@/lib/heat-days'
import { Later, N, Section } from './stats-view'
import { ActivityHeatmap } from './activity-heatmap'
import { DotRule, SQUARE } from './time-dots'
import { dayMonth, dayjs, num, plural } from '../../../../main/dates'

/** What `study:stats` hands back (haligtree.ts). */
type Studied = { streak: { current: number; longest: number; /** Rest days in hand: one for each week in a row, three at most. */ banked?: number }; average: number; month: { day: string; reviews: number }[]; year: Record<string, number>; checked: number; recalled: number; due: number[]; known: number; cards: number; seconds: number | null; days: { reviewed: number; of: number }
  minutes: number[]; stages: { new: number; learning: number; learnt: number }; sources: { name: string; n: number }[]; growth: { end: string; known: number; made: number }[]; kept: { month: string; notes: number; gems: number }[] }

/**
 * Remembering, as sentences first and then the charts behind them: how many
 * cards you reviewed in 30 days, how often you remembered one you had seen
 * before, how many fall due in the next two weeks, and a year of review days.
 * Each chart says in a line what it shows, its bars named in their tips.
 */
/** Remembering, on the Stats page: the number, its sentence and every chart of your cards (Review has no "Stats" of its own: cut list #71). */
export function StudySection(): React.JSX.Element | null {
  const studied = useLive(() => window.api.haligtree('study:stats') as Promise<Studied>, null as Studied | null, [], ['item'])
  // Days reviewed of the last seven, today included: the week first, which one day off cannot break.
  const today = useLive(haligtree.reviewToday, null as Awaited<ReturnType<typeof haligtree.reviewToday>> | null, [], ['item'])
  const week = today?.week ?? 0
  useReading(!studied)
  if (!studied) return null
  // Nothing to tell of before the first card: one quiet line on Stats, where the rest of the page is real.
  if (!studied.cards) return <Later title="Remembering" when="shows once you make cards" />
  const reviews = studied.month.reduce((sum, one) => sum + one.reviews, 0)
  const retention = studied.checked ? Math.round((studied.recalled / studied.checked) * 100) : null
  return (
    <>
    <Section title="Remembering" big={{ value: retention === null ? '–' : `${retention}%`, label: 'of cards remembered, last 30 days' }}>
      {/* One sentence under the number. The cards below say what is due, what is known and how long a card takes, so it
          says none of them again (it said each twice, the owner's "text vomit" kind, 13 Dec). */}
      <p data-study-said data-reviews={reviews}>
        {retention === null ? 'Nothing to measure yet: every card you reviewed in the last 30 days was new.' : <>Remembered {num(studied.recalled)} of {num(studied.checked)} cards you had seen before.</>}
        {week > 0 && <>{' '}<N>{`${num(week)} of the last 7 days`}</N> reviewed.</>}
      </p>
    </Section>
    {/* The cards on the page itself, under the sentences, never a box inside a box. */}
    <div className="mt-3"><StudyCards studied={studied} /></div>
    </>
  )
}

const dayWords = (day: string): string => dayjs(day).format('ddd D MMM')
/** Days with something on them before a day chart draws: fewer and the chart is mostly empty frame. */
const DRAW_DAYS = 3

/** Today: a ring drawn inside its own square, so no edge of the grid can clip it. */
// Today in the theme's accent, so it never reads as the ink ring a pointed day wears.
const TODAY_RING = 'inset 0 0 0 1.5px var(--primary), inset 0 0 0 2.5px var(--background)'
/** The square pointed at: one hairline of ink inside it. */
const HOVER_RING = 'inset 0 0 0 1px color-mix(in oklab, var(--foreground) 85%, transparent)'
const stepOf = (n: number, most: number): number => (n ? Math.min(4, 1 + Math.floor((n / Math.max(1, most)) * 3.999)) : 0)
const shadeOf = inkShade

/** The last 30 days as one row of square cells 3 px apart, in the year's five steps of ink, today the last; a faint tick under each Monday. The year is the app's one heatmap (activity-heatmap.tsx). */
function DayCells({ days, say, onHover, cell, left, right }: { days: { day: string; n: number }[]; say: (day: { day: string; n: number }) => string; onHover: (said: string | null) => void; cell: number; left: string; right: string }): React.JSX.Element {
  const most = Math.max(1, ...days.map((one) => one.n))
  const today = dayjs().format('YYYY-MM-DD')
  const [on, setOn] = useState<string | null>(null)
  // Oldest on the left, today the last, the cells the year's own size, packed tight (never widened to fill the well:
  // spaced-out cells read as low effort, memory compact-dots).
  const columns = { gridTemplateColumns: `repeat(${days.length}, ${cell}px)` }
  return (
    <div className="-m-1 flex justify-start overflow-hidden p-1">
      {/* The labels share the cells' width, so "30 days ago" sits under the first cell and "today" under the last. */}
      <div className="grid shrink-0 gap-1">
        <div data-day-cells className="grid" style={{ ...columns, gridTemplateRows: `${cell}px`, gap: 3 }} onPointerLeave={() => (setOn(null), onHover(null))}>
          {days.map((one) => <span key={one.day} data-day={one.day} data-n={one.n} {...(on === one.day ? { 'data-day-on': '' } : {})} onPointerEnter={() => (setOn(one.day), onHover(say(one)))}
            className={`rounded-[2px] ${on === one.day ? 'transition-none' : 'transition-[box-shadow] duration-[120ms]'}`} style={{ background: shadeOf(stepOf(one.n, most)), boxShadow: ringOf(one.day === today, on === one.day) }} />)}
        </div>
        <div aria-hidden data-day-mondays className="grid h-1" style={{ ...columns, gap: 3 }}>{days.map((day) => <span key={day.day} className={`mx-auto h-1 w-px ${dayjs(day.day).day() === 1 ? 'bg-foreground/35' : ''}`} />)}</div>
        <Ends left={left} right={right} />
      </div>
    </div>
  )
}

/** A day's square: today ringed (two rings, ink inside the page's colour), the one pointed at with one hairline of ink; both drawn inside the square, so nothing can clip them. */
const ringOf = (today: boolean, pointed: boolean): string | undefined =>
  [today ? TODAY_RING : '', pointed ? HOVER_RING : ''].filter(Boolean).join(', ') || undefined

/**
 * The study numbers as cards, in the look of Amicro's Mono Charts: each
 * leads with its number, says its point in one line, and shows the value of
 * the mark under the pointer.
 */
function StudyCards({ studied }: { studied: Studied }): React.JSX.Element {
  const [span, setSpan] = useState<'month' | 'year'>('month')
  const [onReviews, sayReviews] = useHover()
  const [onMinutes, sayMinutes] = useHover()
  const [onDue, sayDue] = useHover()
  const [onKnown, sayKnown] = useHover()
  const [onSources, saySources] = useHover()
  const reviews = studied.month.reduce((sum, one) => sum + one.reviews, 0)
  const yearDays = Array.from({ length: 52 * 7 }, (_, at) => { const day = dayjs().subtract(52 * 7 - 1 - at, 'day').format('YYYY-MM-DD'); return { day, n: studied.year[day] ?? 0 } })
  const days = span === 'month' ? studied.month.map((one) => ({ day: one.day, n: one.reviews })) : yearDays
  const yearTotal = yearDays.reduce((sum, one) => sum + one.n, 0)
  const [range, setRange] = useState<'week' | 'month'>('month')
  const shownMinutes = studied.minutes.map((n, at) => ({ day: studied.month[at].day, n })).slice(range === 'week' ? -7 : 0)
  const studiedDays = shownMinutes.filter((one) => one.n).length
  const coming = studied.due.reduce((sum, one) => sum + one, 0)
  const last = studied.growth[studied.growth.length - 1]
  const firstKnown = studied.growth[0]?.known ?? 0
  const reviewsSaid = (one: { day: string; n: number }): string => `${plural(one.n, 'review', 'reviews')}, ${dayWords(one.day)}`
  // Enough to draw: each chart shows once it has this much, and says its number and one sentence before then.
  const reviewDays = days.filter((one) => one.n).length
  const dueDays = studied.due.filter(Boolean).length
  const grew = new Set(studied.growth.map((one) => one.made)).size >= 2 || studied.growth.some((one) => one.known)
  return (
    <div className="grid gap-3 @[40rem]/page:grid-cols-2">
      <div data-study-month className="@[40rem]/page:col-span-2" {...(span === 'year' ? { 'data-study-year': '' } : {})}>
        <MonoCard name="reviews" title={span === 'month' ? 'Cards reviewed each day' : 'Days you reviewed'} value={span === 'month' ? reviews : yearTotal} unit={`${(span === 'month' ? reviews : yearTotal) === 1 ? 'review' : 'reviews'} in ${span === 'month' ? '30 days' : 'a year'}`}
          side={<Switch options={[{ id: 'month', label: '30 days' }, { id: 'year', label: 'Year' }]} value={span} pick={setSpan} />}
          hovered={onReviews} point="A square a day: the bolder, the more cards." enough={reviewDays >= DRAW_DAYS}
          sparse={reviewDays ? `Reviewed on ${plural(reviewDays, 'day', 'days')} so far. Review on ${DRAW_DAYS} days to see each day here.` : `No reviews ${span === 'month' ? 'in 30 days' : 'this year'} yet: a review in Review shows here.`}>
          {span === 'month' ? <DayCells days={days} say={reviewsSaid} onHover={sayReviews} cell={SQUARE} left="30 days ago" right="today" />
            : <ActivityHeatmap amount={Object.fromEntries(days.map((one) => [one.day, one.n]))} unit={['review', 'reviews']} label="Cards reviewed each day" />}
        </MonoCard>
      </div>
      <MonoCard name="minutes" title="Minutes reviewing each day" value={Math.round(shownMinutes.reduce((sum, one) => sum + one.n, 0))} unit={`${Math.round(shownMinutes.reduce((sum, one) => sum + one.n, 0)) === 1 ? 'minute' : 'minutes'} in ${range === 'week' ? '7' : '30'} days`} chips={studiedDays ? <Chip>{`${num(studiedDays)} of ${range === 'week' ? '7' : '30'} days studied`}</Chip> : undefined}
        side={<Switch options={[{ id: 'week', label: '7 days' }, { id: 'month', label: '30 days' }]} value={range} pick={setRange} />}
        hovered={onMinutes} point={studied.seconds !== null ? `About ${plural(studied.seconds, 'second', 'seconds')} a card.` : 'Counted from your next review on.'} enough={studiedDays >= DRAW_DAYS}
        sparse={studiedDays ? `Time spent on ${plural(studiedDays, 'day', 'days')} so far. Review on ${DRAW_DAYS} days to see each day here.` : 'No time spent reviewing in these days yet.'}>
        <PillBars values={shownMinutes.map((one) => one.n)} keys={shownMinutes.map((one) => one.day)} say={(at) => `${shownMinutes[at].n ? `${num(Math.round(shownMinutes[at].n))} min` : 'No reviews'}, ${dayWords(shownMinutes[at].day)}`} onHover={sayMinutes} className="h-16" unit="min" />
        <Ends left={range === 'week' ? '7 days ago' : '30 days ago'} right="today" />
      </MonoCard>
      <MonoCard name="known" title="Cards you know" value={studied.known} unit={`of ${plural(studied.cards, 'card', 'cards')}`}
        hovered={onKnown} trend={last && last.known > firstKnown ? 'up' : undefined} point={last && last.known > firstKnown ? `Up ${num(last.known - firstKnown)} known in 12 weeks` : 'Known: remembered after 15 days or more'}
        note={last && last.known > firstKnown ? 'Known: remembered after 15 days or more. Dashed: every card made.' : 'Dashed: every card made.'} enough={grew}
        sparse={studied.cards ? 'Your cards have not changed in 12 weeks: the line starts once they grow.' : 'No cards yet: make one from any note and it counts here.'}>
        <Spline lines={[{ name: 'cards known', values: studied.growth.map((one) => one.known) }, { name: 'cards made', values: studied.growth.map((one) => one.made), dashed: true }]}
          say={(at) => `${num(studied.growth[at].known)} known of ${num(studied.growth[at].made)} made, week to ${dayWords(studied.growth[at].end)}`} onHover={sayKnown} />
        <Ends left="12 weeks ago" right="this week" />
      </MonoCard>
      <MonoCard name="stages" title="Where your cards stand" value={studied.cards} unit={studied.cards === 1 ? 'card' : 'cards'}
        point={studied.stages.learnt ? `${num(studied.stages.learnt)} learnt so far.` : 'Every card starts new, and is learnt once it sticks.'} enough={studied.cards > 0} sparse="No cards yet: each one starts new and is learnt once it sticks.">
        <ToneBar parts={[{ name: 'Learnt', n: studied.stages.learnt }, { name: 'Learning', n: studied.stages.learning }, { name: 'Not studied yet', n: studied.stages.new }]} />
      </MonoCard>
      <MonoCard name="sources" title="Cards by where they came from" value={studied.sources.length} unit={studied.sources.length === 1 ? 'source' : 'sources'}
        hovered={onSources} point={studied.sources[0] ? `Most from ${studied.sources[0].name}.` : 'Cards made from a book or a note show here.'} enough={studied.sources.length >= 2}
        sparse={studied.sources[0] ? `All from ${studied.sources[0].name}.` : 'Cards made from a book or a note show here.'}>
        <Funnel rows={studied.sources} say={(one) => `${plural(one.n, 'card', 'cards')} from ${one.name}`} onHover={saySources} />
      </MonoCard>
      <div data-study-due className="@[40rem]/page:col-span-2">
        <MonoCard name="due" title="Cards coming due" value={coming} unit="in two weeks" chips={<Chip>{`${num(studied.due[0])} today`}</Chip>}
          hovered={onDue} point={`${plural(studied.due[0], 'card is', 'cards are')} due today.`} enough={dueDays >= DRAW_DAYS}
          sparse={!coming ? 'Nothing falls due in the next two weeks.' : dueDays === 1 && studied.due[0] ? `${coming === 1 ? 'It is' : 'All are'} due today.` : `Due on ${plural(dueDays, 'day', 'days')} in the next two weeks.`}>
          <PillBars values={studied.due} say={(at) => `${plural(studied.due[at], 'card', 'cards')} due ${at === 0 ? 'today' : at === 1 ? 'tomorrow' : dayMonth(new Date(Date.now() + at * 86400000))}`} onHover={sayDue} className="h-16" />
          <Ends left="today" right="in two weeks" />
        </MonoCard>
      </div>
    </div>
  )
}

/**
 * Notes and gems kept, month by month: writing, not remembering, so it lives
 * on the Stats page beside the writing, never in Review.
 */
export function KeptCard(): React.JSX.Element | null {
  const studied = useLive(() => window.api.haligtree('study:stats') as Promise<Studied>, null as Studied | null, [], ['item'])
  const [onKept, sayKept] = useHover()
  // Stats waits for it: drawn late, it pushed Remembering and all under it down a card's height.
  useReading(!studied)
  if (!studied) return null
  const keptNow = studied.kept[studied.kept.length - 1]
  const keptMonths = studied.kept.filter((one) => one.notes + one.gems).length
  const keptBefore = studied.kept[studied.kept.length - 2]
  // This month against the last, said as shadcn's footer says it ("Up 12% on last month") with its arrow.
  const keptAll = (one: { notes: number; gems: number } | undefined): number => (one ? one.notes + one.gems : 0)
  const keptChange = keptBefore && keptAll(keptBefore) ? Math.round(((keptAll(keptNow) - keptAll(keptBefore)) / keptAll(keptBefore)) * 100) : null
  const keptTrend = keptChange ? (keptChange > 0 ? 'up' : 'down') : undefined
  return (
    <div data-kept-card className="mt-8">
      <MonoCard name="kept" title="Notes and gems kept" value={keptNow ? keptNow.notes + keptNow.gems : 0} unit="this month" chips={keptNow ? <><Chip>{plural(keptNow.notes, 'note', 'notes')}</Chip><Chip>{plural(keptNow.gems, 'gem', 'gems')}</Chip></> : undefined}
        hovered={onKept} trend={keptTrend} point={keptChange ? `${keptChange > 0 ? 'Up' : 'Down'} ${Math.abs(keptChange)}% on last month` : keptChange === 0 ? 'The same as last month' : 'Notes and gems, month by month'} note="Full line: notes. Dashed: gems." enough={keptMonths >= 2}
        sparse={keptMonths ? 'Only this month so far: the line starts with a second.' : 'Nothing kept in six months yet.'}>
        <Spline lines={[{ name: 'notes', values: studied.kept.map((one) => one.notes) }, { name: 'gems', values: studied.kept.map((one) => one.gems), dashed: true }]}
          say={(at) => `${dayjs(`${studied.kept[at].month}-01`).format('MMMM')}: ${plural(studied.kept[at].notes, 'note', 'notes')}, ${plural(studied.kept[at].gems, 'gem', 'gems')}`} onHover={sayKept} />
        <Ends left="six months ago" right="this month" />
      </MonoCard>
    </div>
  )
}

/**
 * The year under the decks, as every Anki heatmap in the videos sits: a
 * square a day, close together, the darker the more cards, the months named
 * along the top and Monday, Wednesday and Friday down the side, today ringed.
 * Above it the four numbers people quote (Ray's frame), set as a row: the
 * days in a row now (with the rest days in hand, so a day off is never a
 * loss), your longest run, cards on an average day, and the share of days
 * studied. The squares are the app's one heatmap (activity-heatmap.tsx).
 */
export function StudyYear({ compact = false }: { /** Above the decks: the same year, its squares a little smaller. */ compact?: boolean }): React.JSX.Element {
  const studied = useLive(() => window.api.haligtree('study:stats') as Promise<Studied>, null as Studied | null, [], ['item'])
  // Its numbers come with the page, never "0 days" a beat before the real count.
  useReading(!studied)
  const share = studied && studied.days.of ? Math.round((studied.days.reviewed / studied.days.of) * 100) : 0
  // A book reviewed for under two weeks: a run, an average and a share of days are figures of one or two days, and the
  // year is a field of empty squares (3 Dec critique: "1 day in a row · 1 day longest run · 50%"). It says what there is
  // instead (days and reviews so far), and the year's squares wait until there are two weeks to draw.
  const young = !!studied && studied.days.of < 14
  const reviews = Object.values(studied?.year ?? {}).reduce((sum, n) => sum + n, 0)
  const numbers: [string, string][] = young ? [
    [`${num(studied!.days.reviewed)} of ${plural(studied!.days.of, 'day', 'days')}`, 'reviewed since you began'],
    [plural(reviews, 'review', 'reviews'), 'so far']
  ] : [
    // Days in a row, as Review's end counts them: a week in a row banks a rest day, so a day off is never a loss.
    [plural(studied?.streak.current ?? 0, 'day', 'days'), studied?.streak.banked ? `in a row, ${plural(studied.streak.banked, 'rest day', 'rest days')} in hand` : 'in a row now'],
    [plural(studied?.streak.longest ?? 0, 'day', 'days'), 'longest run'],
    [plural(studied?.average ?? 0, 'card', 'cards'), 'a day when studying'],
    // Counted from the first review (at most a year), so it says so: "50% of days studied" over a year's grid with one
    // square filled read as a wrong number (3 Dec, a book whose first review was yesterday).
    [`${share}%`, 'of days since you began']
  ]
  const total = plural(Object.values(studied?.year ?? {}).reduce((sum, n) => sum + n, 0), 'review', 'reviews')
  return (
    <section data-study-year-map {...(compact ? { 'data-compact': '' } : {})} aria-label="A year of study" className="grid gap-3 rounded-[6px] mf-metal px-4 py-3">
      {/* Four across when they fit, else two and two: never three and one left alone. */}
      <div className="@container"><div data-year-numbers className="grid grid-cols-2 gap-x-4 gap-y-2 @[38rem]:grid-cols-4">
        {numbers.map(([value, label]) => (
          <p key={label} data-year-number={label} className="grid min-w-0 content-start">
            <span className="mf-big-number text-xl leading-tight text-foreground">{value}</span>
            <span className="text-sm text-muted-foreground">{label}</span>
          </p>
        ))}
      </div></div>
      {young ? (
        <p data-year-said className="text-sm text-muted-foreground">Your year of review squares starts after two weeks.</p>
      ) : <>
      {/* What a square is, in one line; the key under the squares says which ink is more. */}
      <DotRule>Each square is a day, the bolder the more cards you reviewed</DotRule>
      <div data-year-grid-line><ActivityHeatmap amount={studied?.year ?? {}} unit={['review', 'reviews']} label="Cards reviewed each day" /></div>
      <p data-year-said className="flex h-5 items-center gap-3 text-sm text-muted-foreground tabular-nums">
        <span className="min-w-0 truncate">{`${total} this year`}</span>
      </p>
      </>}
    </section>
  )
}
