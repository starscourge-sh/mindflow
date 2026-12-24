import { YearOfAnswers } from './journal'
import { Children, useEffect, useState, type ReactNode } from 'react'

import { byKind, kindOf } from '../capture-kinds/capture-kind-picker'
import { useFocusTools, useLive, haligtree, type Counts, type Stats } from '@/lib/haligtree'
import { nonZero, strongest } from '@/lib/nonzero'
import { ActivityHeatmap } from './activity-heatmap'
import { INK_FLOOR } from './mono-card'
import { KeptCard, StudySection } from './study-stats'
import { WritingSection } from './writing-stats'
import { ReadingSections } from './reading-stats'
import { ForgottenSection, GoalStepsSection, TaskTimingSection, UnsortedSection, UntouchedSection } from './more-stats'
import { ISLAND } from '@/lib/float'
import { Count, Fades, FoldItem, MenuRows, Page, Rolling } from './ui'
import { Button } from '@/components/ui/button'
import { useFold } from './islands'
import { Activity, BookCheck, BookOpen, Brain, CalendarCheck, CalendarDays, CalendarRange, ChevronRight, Clock, FileText, Flag, Hash, Hourglass, ListChecks, Repeat, Search, Shapes, ShieldBan, Split, Sprout, Sun, Target, Timer, Users, type LucideIcon } from 'lucide-react'
import { Quill } from '@/components/ui/icons'
import { Tip } from '@/components/haligtree/ui'
import { WRAP_ROW, openWrap } from './wrap-story'
import { warmReport } from './digest-page'
import { FocusSections, GoalSection, KeptUpSection, TagSection, hourSaid, timeSaid } from './focus-stats'
import { PracticeStats } from './practices-view'
import { PageContents } from './page-contents'
import { ReadsIn } from '@/lib/reads-in'
import { UsageSections } from './usage-stats'
import { NotesWent } from './kept-sections'
import { dayjs, monthName, num, plural, wrapNow } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'
import { keptSaid } from '../../../../main/counts'

const percent = (part: number, whole: number): string => (whole ? `${Math.round((part / whole) * 100)}%` : 'none')
/** Time spent: "40 minutes" under an hour, "1.5 hours" from one. */
// One way to say a length, as the focus sections do: "45 min", "9 h 30 min".
const spent = (minutes: number): string => (minutes < 0.5 ? 'under a minute' : timeSaid(minutes))
// Days said as Review says them: "under a day", "1 day", "3 days".
const daysSaid = (days: number): string => (days < 1 ? 'under a day' : days < 1.5 ? '1 day' : `${num(Math.round(days))} days`)

/** A number inside a sentence, set apart only by weight and even figures. It rolls into place. */
// Each figure is wrapped with the mark after it (whitespace-nowrap), so a comma never starts a line.
export function N({ children }: { children: ReactNode }): React.JSX.Element {
  return <strong className="font-semibold text-foreground proportional-nums">{typeof children === 'string' || typeof children === 'number' ? <Rolling text={children} /> : children}</strong>
}

/**
 * Each section's mark in its head, as the Inbox's kinds wear theirs: found by
 * its title, so every part of Stats (and Review's, the Journal's) gets one
 * from here. A title not listed has none.
 */
const SECTION_ICONS: [RegExp, LucideIcon][] = [
  [/^Writing$/, Quill], [/^Remembering/, Brain], [/^This week$|^The month, in the work$/, CalendarRange], [/^Days you opened it$/, CalendarCheck],
  [/^Pages you open most$/, FileText], [/^How you find things$/, Search], [/^Today$/, Sun], [/^Focus$/, Timer], [/^How sessions end$/, Flag],
  [/^When you focus$|^When you capture$/, Clock], [/^Sites it kept you off$/, ShieldBan], [/^Where your focus went$/, Hash], [/^How long each task took$/, Hourglass], [/^Kept up$/, Repeat],
  [/^Goals$/, Target], [/^The doing, this week$/, ListChecks], [/^Is it working$/, Activity], [/so far$/, CalendarDays],
  [/^Tasks, on time or late$/, CalendarCheck], [/^Sorting the Inbox$/, Shapes], [/^Cards you keep forgetting$/, Brain], [/^Pages left untouched$/, FileText], [/^People and sources$/, Users], [/^Steps toward your goals$/, Target], [/^Finished or left part way$/, BookCheck], [/^What reading turned into$/, Sprout], [/^What you capture$/, Shapes], [/^Where captures go$|^Where your (gems came from|notes went)$/, Split], [/^By tag$/, Hash], [/in your own words$/, BookOpen]
]
const iconOf = (title: string): LucideIcon | undefined => SECTION_ICONS.find(([test]) => test.test(title))?.[1]

/** A section with too little in it yet, said in its own place in one quiet line: "Writing: shows after a few days of writing". */
export function Later({ title, when }: { title: string; when: string }): React.JSX.Element {
  return <p data-stats-later={title} className="mt-8 px-2 text-control text-muted-foreground">{title}: {when}</p>
}

/**
 * One island per section, the Inbox's: a small head with its icon, name and a
 * fold (kept between visits), then its one number set large, then each
 * sentence, chart or fact a row of its own under a hairline; a row left out
 * leaves no gap.
 */
export function Section({ title, big, icon, children }: { title: string; big?: { value: string | number; label: string }; icon?: LucideIcon; children: ReactNode }): React.JSX.Element {
  const fold = useFold(`stats:${title.replace(/\d{4}/, 'year')}`, { total: 0 })
  const Icon = icon ?? iconOf(title)
  const given = Children.toArray(children)
  // The big figure leads the first row; with no rows under it (Today with nothing else to count) it is a row of its own,
  // and with neither there is no island at all (the owner, 6 Dec, showed Today opening to a bare line).
  const rows = given.length ? given : big ? [null] : []
  return (
    <section data-group={title} data-folded={fold.folded || undefined} className="mt-8 first:mt-0">
      <h2 className="mb-2">
        <button type="button" data-island-head={title} aria-expanded={!fold.folded} onClick={() => fold.onFold()}
          className="group/head flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-control font-semibold text-foreground transition-colors hover:bg-accent/50">
          {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 truncate">{title}</span>
          <ChevronRight aria-hidden className={`ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-(--mf-ease) group-hover/head:text-foreground ${fold.folded ? '' : 'rotate-90'}`} />
        </button>
      </h2>
      {!fold.folded && rows.length > 0 && (
        <div className={`${ISLAND} rounded-xl`}>
          {rows.map((row, index) => (
            <div key={index} className="space-y-3 px-4 py-3 leading-relaxed text-muted-foreground">
              {index === 0 && big && (
                <p className="flex items-baseline gap-2 pt-1">
                  <span className="mf-big-number text-[2.25rem] leading-none text-foreground"><Rolling text={big.value} /></span>
                  {/* The unit in the body's size and full ink: in small grey it read as a footnote to its own number. */}
                  <span className="text-body text-foreground"><Fades>{big.label}</Fades></span>
                </p>
              )}
              {row}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * One fact in a section, a row of its own: what it counts on the left, in
 * the page's own words, and the number on the right in full ink; a quiet
 * line under the words says what to make of it.
 */
export function Fact({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }): React.JSX.Element {
  return (
    <div data-fact className="flex items-baseline justify-between gap-4">
      <div className="min-w-0">
        <p className="text-body text-foreground">{label}</p>
        {note && <p className="mt-0.5 text-control leading-snug text-muted-foreground">{note}</p>}
      </div>
      <span className="shrink-0 text-body font-semibold text-foreground tabular-nums">{typeof value === 'string' || typeof value === 'number' ? <Rolling text={value} /> : value}</span>
    </div>
  )
}

/**
 * The numbers, written as a scientist would and never as a judge: each card
 * leads with its one number, then sentences that set it beside something,
 * so nothing reads as a score. No streaks, no targets. The two the plan calls
 * load-bearing are here: days opened, the only one that notices the app being
 * abandoned, and time to first use, which says whether it works at all.
 */
type Part = 'now' | 'month' | 'year'

/** A list said as a sentence: "a, b and c". */
const sentence = (parts: ReactNode[]): ReactNode => parts.map((part, index) => (
  <span key={index}>{part}{index < parts.length - 2 ? ', ' : index === parts.length - 2 ? ' and ' : ''}</span>
))

/**
 * People and sources you met in a span (work list 310): new ones, who came back, and the most quoted, from the one
 * count (main/counts.ts). Left out with nobody in it.
 */
function MetSection({ counts, span }: { counts: Counts; span: string }): React.JSX.Element | null {
  const { people, sources } = counts
  // Where the span's kept quotes came from, in the digest's own words (main/counts.ts keptSaid, item 55: "You kept 4
  // quotes from Sol Hyde this month"); "Quoted most" is left out when it would name the same person again.
  const kept = keptSaid(counts.keptFrom, span)
  const sameWho = !!counts.keptFrom.who && kept.length > 0 && kept[0].startsWith('You kept') && people.most[0]?.name.toLowerCase() === counts.keptFrom.who.name.toLowerCase()
  if (!people.all && !sources.all && !kept.length) return null
  // Every name, up to six, then "and 2 more": the count beside a list always equals what it lists.
  const names = (list: { name: string; n: number }[]): ReactNode => sentence([...list.slice(0, 6).map((one) => <N key={one.name}>{one.name}</N>), ...(list.length > 6 ? [`${num(list.length - 6)} more`] : [])])
  const lead = strongest([
    { n: people.fresh.length, one: 'new person quoted', many: 'new people quoted' },
    { n: people.all, one: 'person quoted', many: 'people quoted' },
    { n: sources.fresh.length, one: 'new source', many: 'new sources' },
    { n: sources.all, one: 'source', many: 'sources' }
  ])
  return (
    <Section title="People and sources" big={lead ? { value: lead.n, label: `${lead.n === 1 ? lead.one : lead.many} ${span}` } : undefined}>
      {kept.map((line) => <p key={line} data-kept-from>{line}</p>)}
      {people.most[0] && !sameWho && <p>Quoted most: <N>{people.most[0].name}</N>, {people.most[0].n === 1 ? 'once' : people.most[0].n === 2 ? 'twice' : `${num(people.most[0].n)} times`}.</p>}
      {people.fresh.length > 0 && <Fact label="New to your book" value={num(people.fresh.length)} note={names(people.fresh)} />}
      {people.returning.length > 0 && <Fact label="Came back" value={num(people.returning.length)} note={<>{names(people.returning)}, quoted before and again {span}</>} />}
      {sources.fresh.length > 0 && <Fact label={sources.fresh.length === 1 ? 'New source' : 'New sources'} value={num(sources.fresh.length)} note={names(sources.fresh)} />}
      {sources.returning.length > 0 && <Fact label={sources.returning.length === 1 ? 'Source you went back to' : 'Sources you went back to'} value={num(sources.returning.length)} note={names(sources.returning)} />}
    </Section>
  )
}

/**
 * Stats is "At a glance" alone: today and this week. This calendar month's figures and this calendar year's are at the
 * foot of the Month and Year pages (SpanFigures), where the month and the year already are (cut list #68).
 */
export function StatsView({ recap: asked }: { recap?: string }): React.JSX.Element {
  const stats = useLive(haligtree.stats, null as Stats | null)
  // The column, for the contents beside it to read.
  const [column, setColumn] = useState<HTMLDivElement | null>(null)
  // The one recap of a span is its digest (work list 303): asked for a recap (⌘K, the menu), it opens over the window, once.
  useEffect(() => void ((asked === 'year' || asked === 'month') && openWrap(wrapNow(asked))), [asked])
  if (!stats) return <Page title="Stats" waiting><div /></Page>
  return (
    <Page title="Stats" beside={(box) => <PageContents page={column} scroller={box} label="Sections on this page" />} actions={(
      // The week's one recap, its digest, on the bar's right where every page keeps its own actions (work list 303).
      <span data-stats-recap className="flex items-center gap-1">
        <Button variant="ghost" size="sm" data-stats-digest={wrapNow('week')} onPointerEnter={() => warmReport(wrapNow('week'))} onClick={() => openWrap(wrapNow('week'))}><BookOpen className="size-3.5" /> {WRAP_ROW.week}</Button>
        <MenuRows><FoldItem icon={BookOpen} label={WRAP_ROW.week} onSelect={() => openWrap(wrapNow('week'))} /></MenuRows>
      </span>
    )}>
      <div ref={setColumn} className="list-edge max-w-[62ch] pb-20"><Figures part="now" stats={stats} /></div>
    </Page>
  )
}

/** This calendar month's or year's figures, at the foot of the Month or Year page (once Stats' "Your month" and "Your year"). */
export function SpanFigures({ span }: { span: 'month' | 'year' }): React.JSX.Element | null {
  const stats = useLive(haligtree.stats, null as Stats | null)
  if (!stats) return null
  return <div data-span-figures={span} className="list-out mt-10"><Figures part={span} stats={stats} /></div>
}

function Figures({ part, stats }: { part: Part; stats: Stats }): React.JSX.Element {
  // The focus timer turned off (Settings, Tasks): no focus sections.
  const focusTools = useFocusTools()

  const { today, week, month, year } = stats.spans
  const change = stats.lastWeek ? Math.round(((week.captures - stats.lastWeek) / stats.lastWeek) * 100) : null
  const hourCount = year.hours.map((n, hour) => ({ hour, n })).filter((one) => one.n > 0)
  const busiest = [...hourCount].sort((a, b) => b.n - a.n)[0]
  const maxHour = Math.max(1, ...year.hours)
  const opened = new Set(stats.days)
  // Only what happened today: the first figure leads, large; the rest under it, each a row of its own
  // (tasks closed count as much as captures caught), never the lead's figure again. Nothing, no card.
  const todayFigures = [
    { n: today.captures, one: 'note caught', many: 'notes caught', label: 'Notes caught' },
    { n: today.tasksDone, one: 'task closed', many: 'tasks closed', label: 'Tasks closed' },
    { n: today.reviews, one: 'card reviewed', many: 'cards reviewed', label: 'Reviews' },
    { n: today.gems, one: 'gem kept', many: 'gems kept', label: 'Gems kept' }
  ]
  const todayLead = strongest(todayFigures)
  const todayRest = todayFigures.filter((one) => one.n > 0 && one !== todayLead)
  const weekLead = strongest([{ n: week.captures, one: 'note caught', many: 'notes caught' }, { n: week.tasksDone, one: 'task closed', many: 'tasks closed' }, { n: week.reviews, one: 'card reviewed', many: 'cards reviewed' }])
  const doing = nonZero([
    { n: stats.lead.exits, one: 'thing from your Inbox dealt with', many: 'things from your Inbox dealt with', label: 'From your Inbox, dealt with' },
    { n: stats.lead.glosses, one: 'thought added to your notes', many: 'thoughts added to your notes', label: 'Thoughts added to your notes' },
    { n: week.reviewDays, one: 'day you reviewed cards', many: 'days you reviewed cards', label: 'Days you reviewed cards' },
    { n: week.pages, one: 'page started', many: 'pages started', label: 'Pages started' }
  ])
  const by = year.went
  // Everything caught, the Bin and what became tasks too: more than the notes caught, which leave both out (counts.ts).
  const yearTotal = Object.values(by).reduce((sum, n) => sum + n, 0)
  // Tones of the one ink in even steps from full down to the floor that still passes 3:1 on the card (mono-card INK_FLOOR).
  const toneAt = (at: number): number => 1 - (at * (1 - INK_FLOOR)) / 6
  const exits = nonZero([
    { status: 'promoted', label: 'became gems', n: by.promoted ?? 0 },
    { status: 'term', label: 'kept as terms', n: by.term ?? 0 },
    // Kept, in a folder or at Writing's top ('filed'; 'writing' is an old page's way there), and questions, which have a
    // place of their own ('asked'). Every status is one of these: left out, a kind goes missing from the split (38 of 238,
    // then the 9 questions of 177, 22 Dec).
    { status: 'filed', label: 'kept in Writing', n: (by.filed ?? 0) + (by.writing ?? 0) },
    { status: 'asked', label: by.asked === 1 ? 'kept as a question' : 'kept as questions', n: by.asked ?? 0 },
    { status: 'resolved', label: 'resolved', n: by.resolved ?? 0 },
    { status: 'discarded', label: 'moved to the Bin', n: by.discarded ?? 0 }
  ].map((one, at) => ({ ...one, tone: toneAt(at) })))
  const tags = Object.entries(stats.tagsMonth).sort((a, b) => b[1] - a[1]).slice(0, 3)
  const yearLead = strongest([{ n: year.captures, one: 'note caught', many: 'notes caught' }, { n: year.gems, one: 'gem kept', many: 'gems kept' }, { n: year.pages, one: 'page written', many: 'pages written' }])
  const yearParts = nonZero([{ n: year.captures, one: 'note caught', many: 'notes caught', label: 'Notes caught' }, { n: year.gems, one: 'gem kept', many: 'gems kept', label: 'Gems kept' }, { n: year.terms, one: 'term kept', many: 'terms kept', label: 'Terms kept' }, { n: year.pages, one: 'page written', many: 'pages written', label: 'Pages written' }, { n: year.reviews, one: 'card reviewed', many: 'cards reviewed', label: 'Reviews' }])

  return (
      <>
        {/* Each page of Stats drawn whole once its parts are read, never a part popping in after the rest. */}
        <ReadsIn key={part} className="contents">
        {part === 'now' ? <>
        {todayLead && (
          <Section title="Today" big={{ value: todayLead.n, label: todayLead.n === 1 ? todayLead.one : todayLead.many }}>
            {/* The rest, each a figure of its own, as every card's rows are (a sentence buried them). */}
            {todayRest.map((one) => <Fact key={one.label} label={one.label} value={num(one.n)} />)}
          </Section>
        )}

        {weekLead && (
          <Section title="This week" big={{ value: weekLead.n, label: `${weekLead.n === 1 ? weekLead.one : weekLead.many} since Monday` }}>
            {/* The figure above is said once: under it, figures first, each a row of its own (a sentence buried them). */}
            {week.captures > 0 && change !== null && <Fact label="Against the same days last week" value={change === 0 ? 'The same' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}%`} />}
            {week.tasksDone > 0 && weekLead.one !== 'task closed' && <Fact label="Tasks closed" value={num(week.tasksDone)} />}
          </Section>
        )}

        <WritingSection />
        <KeptCard />
        <StudySection />
        {/* What reading in the reader really was: finished or left part way, and what it turned into. */}
        <ReadingSections />

        {(doing.length > 0 || today.inbox > 0) && (
          <Section title="The doing, this week" big={doing[0] ? { value: doing[0].n, label: doing[0].n === 1 ? doing[0].one : doing[0].many } : undefined}>
            {doing.slice(1).map((one) => <Fact key={one.label} label={one.label} value={num(one.n)} />)}
            {today.inbox > 0 && <Fact label="Captures waiting in your Inbox" value={num(today.inbox)} note={stats.inboxWeekAgo ? `${num(stats.inboxWeekAgo)} a week ago` : undefined} />}
            {stats.leeches.length > 0 && (
              <Fact label="Cards forgotten four times or more" value={num(stats.leeches.length)}
                note={<>Worth rewriting: {stats.leeches.slice(0, 5).map((title, index) => <span key={title}>{index ? ', ' : ''}{quoted(title, 80)}</span>)}{stats.leeches.length > 5 ? ` and ${num(stats.leeches.length - 5)} more, under “Struggling” in Review` : ''}.</>} />
            )}
          </Section>
        )}

        {opened.size > 0 && (
          <Section title="Days you opened it" big={{ value: opened.size, label: 'of the last 84 days' }}>
            {/* Drawn once three days are in; before then the number and the sentence say it all. */}
            {opened.size >= 3 && <div data-chart="opened"><ActivityHeatmap amount={Object.fromEntries([...opened].map((day) => [day, 1]))} unit={['day', 'days']} label="Days you opened Haligtree" weeks={12} said={(n) => (n ? 'Opened' : 'Not opened')} scale={false} /></div>}
            <p>
              The one number that notices if the app stops being opened at all, so it is the one to watch.
            </p>
          </Section>
        )}

        <UsageSections />

        </> : part === 'month' ? <>
        {month.reviews > 0 && (
          <Section title="Remembering, this month" big={{ value: percent(month.recalled, month.reviews), label: 'remembered' }}>
            <Fact label="Reviews" value={num(month.reviews)} note={`On ${plural(month.reviewDays, 'day', 'days')}`} />
            <Fact label="What you aim to remember" value={`${Math.round(stats.retention * 100)}%`} />
          </Section>
        )}

        {/* Each read from what the book keeps (main/stats-more.ts), never guessed. */}
        <TaskTimingSection /><UnsortedSection /><ForgottenSection /><UntouchedSection /><GoalStepsSection />
        {/* Focus time has its own sections just below; this one is what the month gathered around. */}
        {(tags.length > 0 || (focusTools && stats.estimates.n > 0)) && (
          <Section title="The month, in the work">
            {tags.length > 0 && <p>What you captured gathered around {sentence(tags.map(([tag]) => <N key={tag}>#{tag}</N>))}.</p>}
            {focusTools && stats.estimates.n > 0 && stats.estimates.estimated ? (
              <Fact label="Estimated" value={spent(stats.estimates.estimated)} note={`For the ${plural(stats.estimates.n, 'task', 'tasks')} you estimated and worked on in sessions`} />
            ) : null}
            {focusTools && stats.estimates.n > 0 && stats.estimates.estimated ? (
              <Fact label="Took" value={spent(stats.estimates.spent ?? 0)} />
            ) : null}
          </Section>
        )}

        <MetSection counts={month} span="this month" />

        {focusTools && <FocusSections />}

        <KeptUpSection />

        <PracticeStats />

        <GoalSection />

        {(stats.firstUse !== null || stats.hints > 0 || month.gems > 0 || month.pages > 0) && (
          <Section title="Is it working" big={stats.firstUse === null ? undefined : { value: daysSaid(stats.firstUse).replace(/^u/, 'U'), label: 'to first use' }}>
            {stats.firstUse !== null && (
              <p>A capture this month waited <N>{daysSaid(stats.firstUse)}</N> on average before it was first opened, acted on or dealt with. If that falls over the months, the app is doing what it is for.</p>
            )}
            {stats.hints > 0 && (
              <Fact label="Hints that stopped you this month" value={percent(stats.stopped, stats.hints)}
                note={`Of ${plural(stats.hints, 'hint', 'hints')}: voted up, or kept on screen four seconds or more.`} />
            )}
            {month.gems > 0 && <Fact label="Gems kept this month" value={num(month.gems)} note={stats.recall ? `${num(stats.recall)} of your ${num(stats.gemsHeld)} gems have a question to test you on` : undefined} />}
            {month.pages > 0 && <Fact label="Pages written this month" value={num(month.pages)} />}
          </Section>
        )}

        </> : <>
        {yearLead && (
          <Section title={`${dayjs().year()} so far`} big={{ value: yearLead.n, label: yearLead.n === 1 ? yearLead.one : yearLead.many }}>
            {/* The lead's figure stands above; the rest each a row of its own, figure on the right ("139 captures" was
                said twice once, and then the rest were a sentence with their figures buried in it). */}
            {yearParts.filter((one) => one.one !== yearLead.one).map((one) => <Fact key={one.one} label={one.label} value={num(one.n)} />)}
            {stats.busiestMonth && <Fact label="Your busiest month" value={monthName(Number(stats.busiestMonth) - 1)} />}
          </Section>
        )}

        {busiest && (
          <Section title="When you capture" big={{ value: `Around ${hourSaid(busiest.hour)}`, label: `your busiest hour in ${dayjs().year()}` }}>
            {/* Pills of the one ink on the card's own surface; an hour with none draws nothing. */}
            <div data-chart="hours" className="flex h-16 items-end gap-[0.1765rem] border-b border-foreground/20 pt-5">
              {year.hours.map((n, hour) => (
                <Tip key={hour} label={`${hourSaid(hour)} · ${num(n)}`}>
                  <div className="flex h-full flex-1 items-end justify-center">
                    {n > 0 && <span data-mark className="relative block w-1.5 rounded-none bg-foreground" style={{ height: `max(6px, ${(n / maxHour) * 100}%)`, opacity: hour === busiest.hour ? 1 : INK_FLOOR }}>
                      {hour === busiest.hour && <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-control font-semibold text-foreground tabular-nums">{num(n)}</span>}
                    </span>}
                  </div>
                </Tip>
              ))}
            </div>
            <div className="flex justify-between text-control text-muted-foreground">
              {[0, 6, 12, 18, 23].map((hour) => <span key={hour}>{hourSaid(hour)}</span>)}
            </div>
            <p>Every note you caught in {dayjs().year()}, by the hour you caught it.</p>
          </Section>
        )}

        {year.kinds[0] && (
          <Section title="What you capture" big={{ value: year.kinds[0].n, label: `${plural(year.kinds[0].n, kindOf(year.kinds[0].name).label.toLowerCase()).replace(/^[\d,]+ /, '')} in ${dayjs().year()}, the most of any kind` }}>
            <div data-chart="kinds" className="space-y-2">
              {/* The bars in the one order of kinds, Note first (kindRank); the big number says which is most. */}
              {[...year.kinds].sort((a, b) => byKind(a.name, b.name)).map(({ name: kind, n }) => {
                const type = kindOf(kind)
                return (
                  <div key={kind} className="flex items-center gap-3 text-sm">
                    <type.icon className="size-4 shrink-0" style={{ color: type.tint }} />
                    <span className="w-24 text-foreground">{type.label}</span>
                    {/* The bar in the one ink; the kind's own colour stays on its icon, which names it. */}
                    <span className="h-1.5 flex-1">
                      <span data-mark className="block h-full min-w-1.5 rounded-none bg-foreground" style={{ width: percent(n, year.kinds[0].n) }} />
                    </span>
                    <span className="min-w-10 shrink-0 text-right font-semibold text-foreground"><Count n={n} /></span>
                  </div>
                )
              })}
            </div>
          </Section>
        )}
        <YearOfAnswers />

        {yearTotal > 0 && (
          <Section title="Where captures go" big={{ value: percent(yearTotal - (by.open ?? 0), yearTotal), label: `of ${dayjs().year()}'s captures dealt with` }}>
            {/* No bar until something has taken an exit: an empty one reads as a failing grade. */}
            {exits.length > 0 && (
              <div data-chart="exits">
                <div className="flex h-2.5 gap-0.5 overflow-hidden">
                  {/* Tones of the one ink, a 2 px gap between parts; what is still in the Inbox is the faint rest. */}
                  {exits.map((exit) => (
                    <div key={exit.status} data-mark style={{ flex: `${exit.n} 1 0`, minWidth: 6, background: 'var(--foreground)', opacity: exit.tone }} />
                  ))}
                  {!!by.open && <div style={{ flex: `${by.open} 1 0`, background: 'var(--foreground)', opacity: 0.1 }} />}
                </div>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-control">
                  {exits.map((exit) => <span key={exit.status} className="inline-flex items-center gap-1.5"><span className="size-2" style={{ background: 'var(--foreground)', opacity: exit.tone }} /><strong className="font-semibold text-foreground tabular-nums">{num(exit.n)}</strong> {exit.label}</span>)}
                  {!!by.open && <span className="inline-flex items-center gap-1.5"><span className="size-2" style={{ background: 'var(--foreground)', opacity: 0.1 }} /><strong className="font-semibold text-foreground tabular-nums">{num(by.open)}</strong> still in your Inbox</span>}
                </p>
              </div>
            )}
            {/* The whole the split adds up to, as a figure; the parts are counted in the key above. */}
            <Fact label={`Everything caught in ${dayjs().year()}, the Bin and tasks too`} value={num(yearTotal)} note="Letting one go counts as much as keeping it; the split says what you tend to capture." />
          </Section>
        )}

        <NotesWent />

        <MetSection counts={year} span={`in ${dayjs().year()}`} />

        <TagSection />

        </>}
        </ReadsIn>
      </>
  )
}
