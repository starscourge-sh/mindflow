import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen } from 'lucide-react'

import { useFocusTools, useLive, haligtree, type Stats } from '@/lib/haligtree'
import { andList, cap, times } from '@/lib/report-words'
import { useReading } from '@/lib/reads-in'
import { useWorn } from '@/lib/worn'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '../../../../main/name'
import { dated, dayjs, hourWords, howLong, num, plural, wrapNow } from '../../../../main/dates'
import type { Lists, Over, Reach } from '../../../../main/over-time'
import { ActivityHeatmap } from './activity-heatmap'
import { Web } from './digest-charts'
import { WRAP_ROW, openWrap } from './digest-out'
import { chartInks, paintNow, warmReport } from './digest-page'
import { Bars, KeptUpSection } from './focus-stats'
import { Switch } from './mono-card'
import { GoalStepsSection } from './more-stats'
import { PageContents } from './page-contents'
import { PracticeStats } from './practices-view'
import { ReadingSections } from './reading-stats'
import { besideSaid, counted, itemOf, Items, MeasureBox, wentOf, type Item, type Told } from './stats-measures'
import { SiteIcon } from './site-block-field'
import { Fact, Fold, N } from './stats-section'
import { StudySection } from './study-stats'
import { FoldItem, MenuRows, Page } from './ui'
import { UsageSections } from './usage-stats'
import { WordDays } from './writing-stats'

/**
 * Am I changing over time? Fourteen things, counted as the digest counts them (main/over-time.ts), over three months, a
 * year or everything, each beside the same length of time before and with what stands behind it folded under. What you
 * wrote and felt is the Journal's to tell, and what one week or month came to is its digest's: a bar opens it (the owner,
 * 25 Dec: "Stats should only show change over time").
 */
type Part = { name: string; start: string; of: Told[] }
const PARTS: Part[] = [
  { name: 'Writing', start: 'Write anything, and it is counted here.', of: [
    { id: 'words', name: 'Words you wrote', why: 'Typed or spoken, anywhere in the app.', says: ['wrote more', 'wrote less', 'wrote about as much'] },
    { id: 'added', name: 'Notes you added', why: 'Each counts once. Tasks are not notes.', says: ['added more notes', 'added fewer notes', 'added about as many notes'] },
    { id: 'sorted', name: 'Notes you sorted', why: 'Out of every 100 that came into your Inbox and are not in the Archive.', share: 'None came in', says: ['sorted more of them', 'sorted fewer of them', 'sorted about as many of them'] }] },
  { name: 'Coming back', start: 'Open a note from another day, and it is counted here.', of: [
    { id: 'older', name: 'Older notes you opened', why: 'Kept open for ten seconds, once a day each.', says: ['opened more older notes', 'opened fewer older notes', 'opened about as many older notes'] },
    { id: 'wait', name: 'How long a note waits', why: 'Days from adding it to the first time you use it. One never used is not in it.', mean: true, says: ['left notes waiting longer', 'came back to notes sooner', 'left notes waiting about as long'] },
    { id: 'gems', name: 'Gems you made', why: 'On the day each one became a gem.', says: ['made more gems', 'made fewer gems', 'made about as many gems'] }] },
  { name: 'Remembering', start: 'Answer a card in Review, and it is counted here.', of: [
    { id: 'cards', name: 'Cards you answered', why: 'Every answer counts, so a card can count twice in a day.', says: ['answered more cards', 'answered fewer cards', 'answered about as many cards'] },
    { id: 'right', name: 'How many you got right', why: 'Out of every 100 answers. Only “Again” is wrong.', share: 'No answers', says: ['got more of them right', 'got fewer of them right', 'got about as many right'] }] },
  { name: 'Reading', start: 'Open a book or a PDF, and its pages are counted here.', of: [
    { id: 'pages', name: 'Pages you read', why: 'Each page once, after three seconds on it.', says: ['read more pages', 'read fewer pages', 'read about as many pages'] }] },
  { name: 'Doing', start: 'Tick a task or start the timer, and it is counted here.', of: [
    { id: 'focus', name: 'Focus time', why: 'What the timer ran, without pauses and breaks.', time: true, says: ['focused for longer', 'focused for less time', 'focused for about as long'] },
    { id: 'tasks', name: 'Tasks you finished', why: 'Every tick, the ones that repeat too.', says: ['finished more tasks', 'finished fewer tasks', 'finished about as many tasks'] },
    { id: 'intime', name: 'Done by their day', why: 'Out of every 100 finished tasks that had a day. Repeating ones are left out.', share: 'None had a day', says: ['did more of them by their day', 'did fewer of them by their day', 'did about as many by their day'] }] },
  { name: 'Goals', start: 'Give a goal a practice or a checkpoint, and it is counted here.', of: [
    { id: 'goals', name: 'Time your goals got', why: 'Focus on their tasks, and practices you ticked.', time: true, says: ['gave your goals more time', 'gave your goals less time', 'gave your goals about as much time'] },
    { id: 'points', name: 'Checkpoints you reached', why: 'On the day you ticked each one.', says: ['reached more checkpoints', 'reached fewer checkpoints', 'reached about as many checkpoints'] }] }
]
const REACH: { id: Reach; label: string }[] = [{ id: '3', label: '3 months' }, { id: '12', label: 'A year' }, { id: 'all', label: 'Everything' }]
const KEPT = 'stats:reach'

export function StatsView({ recap: asked }: { recap?: string }): React.JSX.Element {
  const [reach, setReach] = useState<Reach>(() => REACH.find((one) => one.id === localStorage.getItem(KEPT))?.id ?? '3')
  const over = useLive(() => window.api.haligtree('stats:over', reach) as Promise<Over>, null as Over | null, [reach], undefined, 'stats:over')
  // The column, for the contents beside it to read.
  const [column, setColumn] = useState<HTMLDivElement | null>(null)
  // The one recap of a span is its digest (work list 303): asked for a recap (⌘K, the menu), it opens over the window, once.
  useEffect(() => void ((asked === 'year' || asked === 'month') && openWrap(wrapNow(asked))), [asked])
  const pick = (next: Reach): void => (localStorage.setItem(KEPT, next), setReach(next))
  return (
    <Page title="Stats" waiting={!over} lead={<Switch options={REACH} value={reach} pick={pick} />} beside={(box) => <PageContents page={column} scroller={box} label="Sections on this page" />} actions={(
      // The week's one recap, its digest, on the bar's right where every page keeps its own actions (work list 303).
      <span data-stats-recap className="flex items-center gap-1">
        <Button variant="ghost" size="sm" data-stats-digest={wrapNow('week')} onPointerEnter={() => warmReport(wrapNow('week'))} onClick={() => openWrap(wrapNow('week'))}><BookOpen className="size-3.5" /> {WRAP_ROW.week}</Button>
        <MenuRows><FoldItem icon={BookOpen} label={WRAP_ROW.week} onSelect={() => openWrap(wrapNow('week'))} /></MenuRows>
      </span>
    )}>
      <div ref={setColumn} data-stats={over?.reach} className="mf-st list-edge">{over && <Whole over={over} />}</div>
    </Page>
  )
}

/** How many of the things counted went up, down, or neither; or why nothing is set beside anything yet. */
function sumOf(over: Over, told: Told[]): string {
  const went = told.filter((m) => counted(over, m)).map((m) => wentOf(over, m)).filter((one) => one !== null)
  if (!went.length) return over.reach === 'all' ? 'After two years this page compares your last year with your first.' : over.beside ? 'Nothing here can be compared yet.' : `Your book is too new to compare with ${besideSaid(over)}.`
  const ways = ([[1, 'went up'], [-1, 'went down'], [0, 'stayed about the same']] as const).map(([way, words]) => ({ n: went.filter((one) => one === way).length, words })).filter(({ n }) => n)
  return `Of the ${plural(went.length, 'thing')} compared here, ${andList(ways.map(({ n, words }) => `${num(n)} ${words}`))}, beside ${besideSaid(over)}.`
}
/** One plain sentence for a part: which way each thing in it went. */
function saysOf(over: Over, told: Told[]): string | null {
  const ways = told.map((m) => ({ m, way: wentOf(over, m) })).filter(({ way }) => way !== null)
  return ways.length ? `You ${andList(ways.map(({ m, way }) => m.says[way! > 0 ? 0 : way! < 0 ? 1 : 2]))}, beside ${besideSaid(over)}.` : null
}

function Whole({ over }: { over: Over }): React.JSX.Element {
  const focusTools = useFocusTools()
  const lists = useLive(() => window.api.haligtree('stats:lists', over.from, over.till) as Promise<Lists>, null as Lists | null, [over.from, over.till], undefined, 'stats:lists')
  const stats = useLive(haligtree.stats, null as Stats | null)
  useReading(!lists || !stats)
  if (!lists || !stats) return <></>
  // The focus timer turned off (Settings, Tasks): nothing of the timer's.
  const parts = PARTS.map((part) => ({ ...part, of: part.of.filter((m) => focusTools || m.id !== 'focus') }))
  const began = Object.values(over.of).map((one) => one.since).sort()[0]
  return (
    <>
      <p className="mf-st-sum" data-stats-sum>{sumOf(over, parts.flatMap((part) => part.of))}</p>
      <p className="mf-st-when">
        {dayjs(over.from).format('D MMMM YYYY')} to today, {over.cols[0].id.startsWith('week:') ? 'by week' : 'by month'}. {over.from === began ? 'Nothing before that is counted. ' : ''}The striped bar is still running. Press a bar for its digest.
      </p>
      {parts.map((part) => {
        const [lead, ...rest] = part.of.filter((m) => counted(over, m))
        const says = lead && saysOf(over, [lead, ...rest])
        return (
          <section key={part.name} data-group={part.name} className="mf-st-part">
            <h2>{part.name}</h2>
            {says && <p className="mf-st-say">{says}</p>}
            {!lead && <div className="mf-st-box"><p className="mf-st-none"><strong>Nothing to count yet.</strong> {part.start}</p></div>}
            {lead && <MeasureBox over={over} m={lead}>{behind(lead.id, lists)}</MeasureBox>}
            {rest.length > 0 && <div className="mf-st-pair">{rest.map((m) => <MeasureBox key={m.id} over={over} m={m}>{behind(m.id, lists)}</MeasureBox>)}</div>}
            {part.name === 'Writing' && <Clock hours={over.hours} />}
            <More part={part.name} over={over} stats={stats} />
          </section>
        )
      })}
    </>
  )
}

/** The hours new notes came in, laid out like a clock, as a week's digest lays them out: the hour each was added, never the hour of its words, which is not kept. */
function Clock({ hours: { weekdays, weekend } }: { hours: Over['hours'] }): React.JSX.Element | null {
  const worn = useWorn()
  const threes = (list: number[]): number[] => Array.from({ length: 8 }, (_, i) => list.slice(i * 3, i * 3 + 3).reduce((all, n) => all + n, 0))
  const [five, two] = [threes(weekdays), threes(weekend)]
  const both = five.map((n, i) => n + two[i])
  const all = both.reduce((sum, n) => sum + n, 0)
  // Under eight notes a shape is one or two of them.
  if (all < 8) return null
  return (
    <div className="mf-st-box" data-measure="hours">
      <div className="mf-st-in"><h3>When your ideas come</h3><p className="mf-st-why">Your {num(all)} new notes by the hour each was added. Midnight is at the top, noon at the bottom. Further out is more notes.</p></div>
      <div className="mf-dg" data-paint={paintNow()} style={chartInks(worn)}>
        <Web side corners={both.map((_, i) => ({ name: cap(hourWords(i * 3)), full: `${cap(hourWords(i * 3))} to ${hourWords((i * 3 + 3) % 24)}`, says: [plural(five[i], 'note'), plural(two[i], 'note')] }))}
          shapes={[{ name: 'Monday to Friday', values: five }, { name: 'Weekend', values: two }]} most={Math.max(...five, ...two)} rest={both.indexOf(Math.max(...both))} why="The most notes in three hours" />
      </div>
    </div>
  )
}

const waitedSaid = ({ days, of }: Lists['waited']['tasks'], what: string): string | null =>
  // "Half" only of four or more ("half of 3 within 134 days" read as nonsense).
  days === null || of < 4 ? null : `Half of the ${num(of)} ${what} ${days < 1 ? 'within a day' : `within ${plural(Math.round(days), 'day')}`}.`
const more = (title: string, rows: Item[], note?: ReactNode): React.JSX.Element | null => (rows.length || note ? <Fold bare title={title} count={rows.length || undefined}><Items rows={rows} note={note} /></Fold> : null)

/** What stands behind a number, folded under it: every one of them, over the span picked. */
function behind(id: Told['id'], of: Lists): ReactNode {
  if (id === 'words') return more('The notes you wrote most in', [
    ...(of.wrote.journal ? [{ key: 'journal', name: 'Your Journal', value: plural(of.wrote.journal, 'word'), n: of.wrote.journal }] : []), ...of.wrote.rows.map((one) => ({ ...itemOf('capture', one, plural(one.n, 'word')), n: one.n })),
    ...(of.wrote.gone ? [{ key: 'gone', name: 'Notes since deleted or put away', value: plural(of.wrote.gone, 'word'), n: of.wrote.gone }] : [])
  ].sort((a, b) => b.n - a.n))
  if (id === 'added') return (
    <>
      {more('Your top tags', of.tags.map((one) => ({ key: one.name, name: `#${one.name}`, value: plural(one.n, 'note'), type: 'tag', id: one.name })))}
      {more('Notes you never went back to', of.untouched.rows.map((one) => itemOf('capture', one, dated(one.day))), of.untouched.rows.length > 0 && `Started in Writing two weeks ago or more, and not changed after that day: ${num(of.untouched.rows.length)} of ${num(of.untouched.of)}.`)}
    </>
  )
  if (id === 'sorted') {
    const said = [waitedSaid(of.waited.inbox, 'you sorted left the Inbox'), of.inbox.now ? `${num(of.inbox.now)} in the Inbox now, for when you want them${of.inbox.weekAgo ? `. A week ago, ${num(of.inbox.weekAgo)}.` : '.'}` : null].filter(Boolean).join(' ')
    return more('Your Inbox', [], `${said} Sorted: filed in Writing, made a gem, a task or a question, resolved, or moved to the Bin.`.trim())
  }
  if (id === 'cards') return more('By deck', of.decks.map((one) => ({ key: `${one.kind} ${one.name}`, name: one.kind === 'deck' ? one.name : one.kind === 'none' ? 'Cards with no deck' : 'Cards since deleted', what: `${Math.round((one.right / one.n) * 100)}% right`, value: plural(one.n, 'answer') })))
  if (id === 'right') return more('Cards you keep forgetting', of.forgot.map((one) => itemOf('card', one, `“Again” ${times(one.n)}`)))
  if (id === 'pages') return more('What you read', of.books.map((one) => ({ key: one.src, name: one.name, value: plural(one.n, 'page'), type: 'pdf', id: one.src })))
  if (id === 'focus') return <Sessions of={of} />
  if (id === 'tasks') {
    const [given, took] = [of.took.reduce((sum, one) => sum + one.given, 0), of.took.reduce((sum, one) => sum + one.took, 0)]
    const waited = waitedSaid(of.waited.tasks, 'you finished were done')
    return (
      <>
        {more('How long your tasks took', of.took.map((one) => itemOf('task', one, howLong(one.took), `${howLong(one.given)} planned`)), of.took.length ? `${howLong(given)} planned and ${howLong(took)} taken, over the tasks you gave a time and ran the timer on. ${waited ?? ''}` : waited)}
        {more('Open tasks you moved most', of.moved.map((one) => itemOf('task', one, times(one.changed + one.carried), [one.changed && `Its day changed ${times(one.changed)}`, one.carried && `${one.changed ? 'carried' : 'Carried'} over ${plural(one.carried, 'day')}`].filter(Boolean).join(', '))))}
      </>
    )
  }
  if (id === 'intime') return more('Done after their day', of.late.map((one) => itemOf('task', one, `${plural(one.days, 'day')} late`)))
  if (id === 'goals') return more('By goal', of.goals.map((one) => itemOf('goal', one, howLong(one.minutes))))
  if (id === 'points') return more('How your goals ended', of.ended.map((one) => itemOf('goal', one, dated(one.day), ENDED[one.how] ?? cap(one.how))))
  return null
}
const ENDED: Record<string, string> = { 'made it': 'You made it', missed: 'Missed', 'let go': 'Given up' }

/** The timer's own: what it was on, how its sessions ended, when they were, and what it kept you off. */
function Sessions({ of: { focus, sessions, sites } }: { of: Lists }): React.JSX.Element {
  const { outcomes: { finished, early, abandoned }, pauses, breaks, hours, average, longest, run } = sessions
  const ran = finished + early + abandoned
  return (
    <>
      {more('Where your focus went', focus.map((one) => itemOf('task', { ...one, name: one.name || (one.name === null ? null : 'No task') }, howLong(one.minutes),
        one.sessions > 1 && one.last > one.first ? `${plural(one.sessions, 'session')}, the first ${howLong(one.first)}, the latest ${howLong(one.last)}` : plural(one.sessions, 'session'))))}
      {ran > 0 && (
        <Fold title="How your sessions went">
          <Fact label="An average session" value={howLong(average)} note={longest > average ? `The longest: ${howLong(longest)}` : undefined} />
          {run > 1 && <Fact label="Most days in a row with one" value={num(run)} />}
          <Fact label="Ran as long as you planned" value={`${num(finished)} of ${num(ran)}`} />
          {early > 0 && <Fact label="Ended early" value={num(early)} note="They still count as focus" />}
          {abandoned > 0 && <Fact label="Abandoned" value={num(abandoned)} note="They count in no total" />}
          {breaks.n > 0 && <Fact label="Breaks you took" value={num(breaks.n)} note={howLong(breaks.minutes)} />}
          {pauses.sessions > 0 && <Fact label="Sessions you paused" value={num(pauses.sessions)} note={howLong(pauses.minutes)} />}
        </Fold>
      )}
      {sessions.sessions > 0 && (
        <Fold title="When you focused">
          <div data-focus-hours>
            <Bars className="h-14" values={hours} tips={hours.map((n, hour) => `${hourWords(hour)} · ${n ? howLong(n) : 'none'}`)} highlight={hours.indexOf(Math.max(...hours))} peak={howLong} />
            <div className="mt-1.5 flex justify-between text-xs">{[0, 6, 12, 18, 23].map((hour) => <span key={hour}>{hourWords(hour)}</span>)}</div>
          </div>
          <p>Each bar is an hour of the day: the focus in sessions that started in it, all days added up.</p>
        </Fold>
      )}
      {more('Sites it kept you away from', sites.map((one) => ({ key: one.site, name: one.site, value: cap(times(one.n)), face: <SiteIcon site={one.site} /> })))}
    </>
  )
}

/** What else each part has to tell, none of it one of its numbers. */
function More({ part, over, stats }: { part: string; over: Over; stats: Stats }): React.JSX.Element | null {
  const { days, hints, stopped, gems, asked } = stats
  const inside =
    part === 'Writing' ? <WordDays />
    : part === 'Coming back' ? (
      <>
        {(hints > 0 || asked > 0) && (
          <Fold title="Hints and questions">
            {hints > 0 && <Fact label="Hints that stopped you, last 30 days" value={`${num(stopped)} of ${num(hints)}`} note="Voted up, or kept on screen four seconds or more" />}
            {asked > 0 && <Fact label="Gems with a question to test you on" value={`${num(asked)} of ${num(gems)}`} />}
          </Fold>
        )}
        <UsageSections />
        {days.length > 0 && (
          <Fold title={`Days you opened ${APP_NAME}`}>
            <p><N>{num(days.length)}</N> of the last 84 days.</p>
            {days.length >= 3 && <div data-chart="opened"><ActivityHeatmap amount={Object.fromEntries(days.map((day) => [day, 1]))} unit={['day', 'days']} label={`Days you opened ${APP_NAME}`} weeks={12} said={(n) => (n ? 'Opened' : 'Not opened')} scale={false} /></div>}
          </Fold>
        )}
      </>
    )
    : part === 'Remembering' ? <StudySection />
    : part === 'Reading' ? <ReadingSections from={dayjs(over.from).startOf('day').toISOString()} />
    : part === 'Doing' ? <KeptUpSection />
    : <><PracticeStats /><GoalStepsSection /></>
  return <div className="mf-st-box mf-st-folds">{inside}</div>
}
