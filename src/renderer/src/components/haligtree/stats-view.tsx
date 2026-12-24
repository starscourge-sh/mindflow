import { Children, useEffect, useState, type ReactNode } from 'react'

import { useFocusTools, useLive, haligtree, type Counts, type Stats } from '@/lib/haligtree'
import { nonZero } from '@/lib/nonzero'
import { ActivityHeatmap } from './activity-heatmap'
import { AddedCard, StudySection } from './study-stats'
import { WritingSection } from './writing-stats'
import { ReadingSections } from './reading-stats'
import { ForgottenSection, GoalStepsSection, TagSection, TaskTimingSection, UnsortedSection, UntouchedSection } from './more-stats'
import { ISLAND } from '@/lib/float'
import { Fades, FoldItem, MenuRows, Page, Rolling } from './ui'
import { Button } from '@/components/ui/button'
import { useFold } from './islands'
import { Activity, BookCheck, BookOpen, Brain, CalendarCheck, CalendarDays, CalendarRange, ChevronRight, Clock, FileText, Flag, Hourglass, ListChecks, Repeat, Search, ShieldBan, Split, Sprout, Sun, Target, Timer, type LucideIcon } from 'lucide-react'
import { Inbox, Quill, Tag } from '@/components/ui/icons'
import { WRAP_ROW, openWrap } from './digest-out'
import { warmReport } from './digest-page'
import { FocusSections, GoalSection, KeptUpSection } from './focus-stats'
import { PracticeStats } from './practices-view'
import { PageContents } from './page-contents'
import { UsageSections } from './usage-stats'
import { APP_NAME } from '../../../../main/name'
import { num, plural, wrapNow } from '../../../../main/dates'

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
  [/^Today$/, Sun], [/^This week$/, CalendarRange],
  [/^Writing$/, Quill], [/^Notes you never went back to$/, FileText], [/^Sorting the Inbox$/, Inbox], [/^The tags you use most$/, Tag],
  [/^Remembering$|^Cards you keep forgetting$/, Brain], [/^Articles you finished, or left$/, BookCheck], [/^What your reading turned into$/, Sprout],
  [/^Tasks, on time or late$/, CalendarCheck], [/^Focus$/, Timer], [/^How your focus sessions end$/, Flag], [/^When you focus$/, Clock],
  [/^Where your focus went$/, ListChecks], [/^How long each task took$/, Hourglass], [/^Sites the app kept you away from$/, ShieldBan],
  [/^Routines and runs$/, Repeat], [/^How your goals ended$|^Steps toward your goals$/, Target],
  [/^Days you opened /, CalendarDays], [/^Do your notes come back to you$/, Activity], [/^Pages you open most$/, FileText], [/^How you find things$/, Search],
  [/^Where your (gems came from|notes went)$/, Split], [/in your own words$/, BookOpen]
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
 * so nothing reads as a score. No targets. What stands here is what is so now
 * and what the last days and weeks came to; a week, a month and a year gone by
 * are their digests' to tell, and the Journal's pages of them hold what you
 * write (the owner, 23 Dec: "display similar stats for some reason"). One long
 * page in one order: what you wrote, what you read and remember, what you did,
 * then the app itself.
 */
export function StatsView({ recap: asked }: { recap?: string }): React.JSX.Element {
  const stats = useLive(haligtree.stats, null as Stats | null)
  // The focus timer turned off (Settings, Tasks): no focus sections.
  const focusTools = useFocusTools()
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
      <div ref={setColumn} className="list-edge max-w-[62ch] pb-20">
        <SpanSection title="Today" counts={stats.today} />
        <SpanSection title="This week" counts={stats.week} since="since Monday" lastWeek={stats.lastWeek} thoughts={stats.thoughts} />

        <WritingSection />
        <AddedCard />
        <UntouchedSection />
        <UnsortedSection />
        <TagSection />

        <StudySection />
        <ForgottenSection />
        {/* What reading in the reader really was: finished or left part way, and what it turned into. */}
        <ReadingSections />

        <TaskTimingSection focusTools={focusTools} />
        {focusTools && <FocusSections />}
        <KeptUpSection />
        <PracticeStats />
        <GoalSection />
        <GoalStepsSection />

        <OpenedSection days={stats.days} />
        <WorkingSection stats={stats} />
        <UsageSections />
      </div>
    </Page>
  )
}

/**
 * What a day or a week came to, in the digest's own words: the first thing done leads, large, the rest under it, each a row
 * of its own (a sentence buried them), never the lead's figure again. Nothing done, no card.
 */
function SpanSection({ title, counts, since, lastWeek = 0, thoughts = 0 }: { title: string; counts: Counts; since?: string; /** Notes added by this day last week. */ lastWeek?: number; thoughts?: number }): React.JSX.Element | null {
  const { captures, pages, tasksDone, reviews, reviewDays, gems } = counts
  const change = captures && lastWeek ? Math.round(((captures - lastWeek) / lastWeek) * 100) : null
  const rows = nonZero([
    { n: captures, one: 'note you added', many: 'notes you added', label: 'Notes you added' },
    { n: tasksDone, one: 'task you finished', many: 'tasks you finished', label: 'Tasks you finished' },
    { n: reviews, one: 'card you answered', many: 'cards you answered', label: 'Cards you answered' },
    { n: gems, one: 'gem you made', many: 'gems you made', label: 'Gems you made' },
    { n: thoughts, one: 'thought you added to a note', many: 'thoughts you added to your notes', label: 'Thoughts you added to your notes' }
  ])
  const [lead] = rows
  if (!lead) return null
  // A day's cards are all on that day; a week's say on how many of its days.
  const note = (label: string): string | undefined => (since && label === 'Cards you answered' ? `On ${plural(reviewDays, 'day', 'days')}` : undefined)
  return (
    <Section title={title} big={{ value: lead.n, label: [lead.n === 1 ? lead.one : lead.many, since].filter(Boolean).join(' ') }}>
      {change !== null && <Fact label="Against the same days last week" value={change === 0 ? 'The same' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}%`} />}
      {pages > 0 && pages < captures && <Fact label="Of those notes, kept in Writing" value={num(pages)} />}
      {rows.slice(1).map((one) => <Fact key={one.label} label={one.label} value={num(one.n)} note={note(one.label)} />)}
    </Section>
  )
}

/** The days you opened the app: the one number that notices it being left alone. */
function OpenedSection({ days }: { days: string[] }): React.JSX.Element | null {
  if (!days.length) return null
  return (
    <Section title={`Days you opened ${APP_NAME}`} big={{ value: days.length, label: 'of the last 84 days' }}>
      {/* Drawn once three days are in; before then the number says it all. */}
      {days.length >= 3 && <div data-chart="opened"><ActivityHeatmap amount={Object.fromEntries(days.map((day) => [day, 1]))} unit={['day', 'days']} label={`Days you opened ${APP_NAME}`} weeks={12} said={(n) => (n ? 'Opened' : 'Not opened')} scale={false} /></div>}
    </Section>
  )
}

/** Whether what you write down comes back to you: how long a note waits to be used, hints you stopped at, gems that can ask you. */
function WorkingSection({ stats: { firstUse, hints, stopped, gems, asked } }: { stats: Stats }): React.JSX.Element | null {
  if (firstUse === null && !hints && !asked) return null
  return (
    <Section title="Do your notes come back to you" big={firstUse === null ? undefined : { value: daysSaid(firstUse).replace(/^u/, 'U'), label: 'from writing a note to using it' }}>
      {firstUse !== null && <p>On average, for notes you went back to for the first time in the last 30 days: opened again, made into something, or filed. If it falls over the months, {APP_NAME} is doing what it is for.</p>}
      {hints > 0 && <Fact label="Hints that stopped you, last 30 days" value={`${num(stopped)} of ${num(hints)}`} note="Voted up, or kept on screen four seconds or more" />}
      {asked > 0 && <Fact label="Gems with a question to test you on" value={`${num(asked)} of ${num(gems)}`} />}
    </Section>
  )
}
