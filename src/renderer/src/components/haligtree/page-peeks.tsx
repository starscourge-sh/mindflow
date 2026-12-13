import type { ReactNode } from 'react'
import { Archive, Bell, BookOpen, FileText, Flag, Gem, GripVertical, Hash, Lock, Orbit, Sparkles, Trash2 } from 'lucide-react'
import { kindOf } from '@/components/capture-kinds/capture-kind-picker'
import { exampleCard, exampleGoals, exampleIdeas, exampleInbox, exampleMonth, exampleQuestions, exampleTags, exampleTasks, exampleWriting } from '@/lib/examples'
import { MCard, MChip, MLabel, MLines, MRow, MTitle, Peek, tinted } from './peek'
import { PRIORITY_TINT, taskName } from '@/lib/tasks'
import dayjs from 'dayjs'
import isoWeek from 'dayjs/plugin/isoWeek.js'
import { APP_NAME } from '../../../../main/name'

dayjs.extend(isoWeek)

/**
 * What each sidebar row's preview shows: a small picture of the page with
 * made-up rows from lib/examples.ts, and one line on what the page is for,
 * its name first. Kinds are `kind:quote` and so on, as the sidebar names them.
 */
type PagePeek = { text: string; art: () => ReactNode }

const Capture = ({ kind, children, meta }: { kind: string; children: ReactNode; meta?: ReactNode }): React.JSX.Element => {
  const type = kindOf(kind)
  return <MRow icon={type.icon} tint={type.tint} meta={meta}>{children}</MRow>
}
/** This week's Monday to Sunday, "12 to 18 Oct", or "28 Sept to 4 Oct" across a month: read when the preview opens, so it is never a week gone by. */
const thisWeekSpan = (): string => {
  const monday = dayjs().startOf('isoWeek')
  const sunday = monday.add(6, 'day')
  return `${monday.format(monday.month() === sunday.month() ? 'D' : 'D MMM')} to ${sunday.format('D MMM')}`
}
const days = (at: string | null): number => (at ? Math.round((new Date(`${at.slice(0, 10)}T12:00`).getTime() - Date.now()) / 86_400_000) : 0)

const tasks = (): ReturnType<typeof exampleTasks> => exampleTasks()
const ideas = (): ReturnType<typeof exampleIdeas> => exampleIdeas()

/** Today's tasks, the way the Today page lists them. */
function TaskRows({ ids, metas }: { ids: number[]; metas: string[] }): React.JSX.Element {
  const all = tasks()
  return <>{ids.map((id, n) => {
    const task = all[id - 1]
    const tint = PRIORITY_TINT[task.priority ?? 0] ?? 'gray'
    return <MRow key={id} check tint={tint} meta={metas[n]}>{taskName(task.title).text}</MRow>
  })}</>
}

const PEEKS: Record<string, PagePeek> = {
  home: {
    text: "**Home: what's coming back to you today.** Under it, shelves of what you kept.",
    art: () => (<>
      {/* Said for the hour it is: "Good morning" stood there at night (the owner, 1 Dec). */}
      <MTitle>{dayjs().hour() < 12 ? 'Good morning' : dayjs().hour() < 18 ? 'Good afternoon' : 'Good evening'}</MTitle>
      <MCard className="mb-2"><div className="mb-0.5 text-[0.5294rem] text-muted-foreground">Coming back today</div><div className="truncate font-medium">{ideas()[2].title}</div></MCard>
      <div className="grid grid-cols-3 gap-1.5">
        {[['Gems', 'pink', '18'], ['Questions', 'gray', '4'], ['Writing', 'brown', '3']].map(([name, tint, count]) => (
          <MCard key={name} className="px-1.5 py-1"><div className="text-[0.5588rem] font-medium" style={tinted(tint)}>{name}</div><div className="text-[0.7647rem] font-semibold tabular-nums">{count}</div></MCard>
        ))}
      </div>
    </>)
  },
  inbox: {
    text: '**Inbox: everything you catch lands here first.** Come back to each one when you have a minute: keep it, act on it, or move it to the Bin.',
    art: () => (<>
      <MTitle count={7}>Inbox</MTitle>
      {exampleInbox().slice(0, 5).map((one) => <Capture key={one.id} kind={one.kind}>{one.label.replace(/\s#\w+/g, '')}</Capture>)}
    </>)
  },
  review: {
    text: '**Review: cards come back as you start to forget them.** Turn one over, then say how well you knew it.',
    art: () => (<>
      <MTitle count="9 due">Review</MTitle>
      <MCard className="mb-1.5">
        <div className="font-medium">{exampleCard.prompt}</div>
        <div className="my-1 border-t border-dashed border-foreground/15" />
        <div className="line-clamp-2 text-muted-foreground">{exampleCard.answer}</div>
      </MCard>
      <div className="grid grid-cols-2 gap-1">
        {[['Forgot', 'red', 1], ['Got it', 'green', 3]].map(([word, tint, key]) => (
          <span key={word} className="flex items-center justify-center gap-1 rounded border border-foreground/10 py-0.5 text-[0.5294rem]"><span style={tinted(String(tint))}>{key}</span>{word}</span>
        ))}
      </div>
    </>)
  },
  day: {
    text: "**Journal: the day's writing, then its tasks.** Write a line in the box; today's tasks are under it, and what you caught and finished gathers below.",
    art: () => (<>
      <MTitle>{dayjs().format('dddd, D MMMM')}</MTitle>
      <p className="mb-1 font-serif text-[0.6471rem]">Finished Frankenstein on the train. The creature is the one who reads Milton.</p>
      <MLabel>Caught</MLabel>
      <Capture kind="quote">It is a truth universally acknowledged…</Capture>
      <Capture kind="word">Soliloquy</Capture>
      <MLabel>Done</MLabel>
      <MRow check="done" tint="green" struck>Call Mum about Sunday lunch</MRow>
    </>)
  },
  weekpage: {
    text: "**Week's page: one page a week.** What matters this week, and how it went.",
    art: () => (<>
      <MTitle count={thisWeekSpan()}>Week {dayjs().isoWeek()}</MTitle>
      <MLabel>What matters</MLabel>
      <p className="font-serif text-[0.6471rem]">Finish the Frankenstein essay. Read Act 3 before Thursday.</p>
      <MLabel>How it went</MLabel>
      <p className="font-serif text-[0.6471rem] text-muted-foreground">Slow start, strong finish. The essay found its ending.</p>
      <div className="mt-1.5 flex gap-1">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, n) => <span key={n} className={`grid size-4 place-items-center rounded text-[0.4706rem] ${n < 5 ? 'bg-foreground/10' : 'border border-foreground/10'}`}>{day}</span>)}</div>
    </>)
  },
  monthpage: {
    text: "**Month's page: one page a month.** What to aim for, and a name for it looking back.",
    art: () => (<>
      <MTitle>{dayjs().format('MMMM')}</MTitle>
      <MLabel>This month was</MLabel>
      <p className="font-serif text-[0.6765rem] italic">{exampleMonth.season}</p>
      <MLabel>Aiming for</MLabel>
      <p className="font-serif text-[0.6471rem]">{exampleMonth.focus}</p>
    </>)
  },
  today: {
    text: "**Tasks: today's first, then Upcoming, Later and Routines.** Type one the way you would say it, like 'call Mum friday 6pm'.",
    art: () => (<>
      <MTitle count={3}>Tasks</MTitle>
      <div className="mb-1.5 rounded border border-foreground/10 px-1.5 py-0.5 text-muted-foreground">Call Mum <span className="rounded bg-[color-mix(in_oklab,var(--tt-color-text-blue)_16%,transparent)] px-0.5" style={tinted('blue')}>friday 6pm</span></div>
      <TaskRows ids={[1, 2, 3]} metas={['Yesterday', '18:00', '1 of 3']} />
    </>)
  },
  calendar: {
    text: '**Calendar: your tasks and events on their days.** Double-click a day to add to it, or drag a task from “Unscheduled”, in the left panel, onto a day or an hour.',
    art: () => (
      <div className="grid grid-cols-4 gap-1">
        {[['Mon', 4], ['Tue', 0], ['Wed', 9], ['Thu', 5]].map(([day, id]) => (
          <MCard key={day as string} className="min-h-10 px-1 py-0.5">
            <div className="text-[0.5294rem] font-semibold">{day as string}</div>
            {id ? <div className="line-clamp-2 text-[0.5294rem] leading-tight">{tasks()[(id as number) - 1].title.replace(/\s#\w+/g, '')}</div> : null}
          </MCard>
        ))}
      </div>
    )
  },
  lookups: {
    text: '**Lookups: words and terms answered at once.** Each with its meaning from the dictionary or Wikipedia; for one that falls short, “Keep asking” makes an open question.',
    art: () => (<>
      <MTitle count={2}>Lookups</MTitle>
      <Capture kind="word">Palimpsest</Capture>
      <Capture kind="word">Why is the sea salty?</Capture>
    </>)
  },
  sources: {
    text: '**Sources: the people and works your notes come from.** Open one to see every quote and note from it together.',
    art: () => (<>
      <MTitle count={3}>Sources</MTitle>
      {[['Jane Austen', '4 quotes'], ['Frank Herbert', '3 notes'], ['Mary Shelley', '2 quotes']].map(([who, meta]) => <MRow key={who} icon={FileText} meta={meta}>{who}</MRow>)}
    </>)
  },
  nuggets: {
    // One gem, read top to bottom as a story: your words, the question Review
    // asks you about them, and when it comes back. Nothing to decode.
    text: '**Gems: the ideas you want to keep, in your own words.** Give one a question, and Review asks it as you start to forget.',
    art: () => (<>
      <MTitle count={18}>Gems</MTitle>
      <MCard className="flex flex-col gap-1">
        <div className="flex items-start gap-1.5">
          <Gem className="mt-[2px] size-3 shrink-0" style={tinted('pink')} strokeWidth={2.2} />
          <span className="line-clamp-2 font-serif text-[0.6471rem] leading-snug">Soliloquy: a speech made alone, so we hear what a character really thinks.</span>
        </div>
        <div className="border-t border-dashed border-foreground/15" />
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 text-[0.5294rem] font-semibold" style={tinted('purple')}>Review asks</span>
          <span className="min-w-0 truncate font-medium">What is a soliloquy?</span>
        </div>
        <div className="flex items-center gap-1.5 text-[0.5588rem] text-muted-foreground">
          <MChip tint="blue">Back in 3 days</MChip>
          <span>then less often, as it sticks</span>
        </div>
      </MCard>
      <MRow icon={Gem} tint="pink" meta="no question: a hint">Naming a fear makes it smaller</MRow>
    </>)
  },
  articles: {
    text: '**Writing: pages in your own words, one idea each.** Start one blank with “New page”, or pick a few gems with X and choose “Start a page”.',
    art: () => (<>
      <MTitle count={3}>Pages</MTitle>
      {exampleWriting().map((one) => <MRow key={one.id} icon={FileText} tint="brown" meta={one.attribution ?? ''}>{one.title}</MRow>)}
      <MCard className="mt-2"><div className="mb-1 font-serif text-[0.6765rem] font-semibold">Why Hamlet waits</div><MLines widths={[95, 88, 70]} /></MCard>
    </>)
  },
  questions: {
    text: '**Questions: what you keep wondering about.** Each one gathers clues as they come, until you press “Answered” and they become a page.',
    art: () => (<>
      <MTitle count={4}>Questions</MTitle>
      {exampleQuestions().slice(0, 3).map((one) => <MRow key={one.id} icon={Orbit} tint="blue" meta={one.closedAt ? 'Answered' : 'No answer yet'}>{one.title}</MRow>)}
    </>)
  },
  goals: {
    text: "**Goals: a day you're aiming for, and the road there.** Log what you did, and the days count down.",
    art: () => (<>
      <MTitle count={3}>Goals</MTitle>
      {exampleGoals().slice(0, 3).map((one) => {
        const total = Math.max(1, days(one.goalAt) - days(one.goalFrom))
        const gone = Math.min(1, Math.max(0, -days(one.goalFrom) / total))
        return (
          <div key={one.id} className="mb-1.5">
            <div className="flex items-center gap-1.5"><Flag className="size-3 shrink-0" style={tinted('orange')} /><span className="min-w-0 flex-1 truncate">{one.title}</span><span className="text-[0.5588rem] text-muted-foreground">in {days(one.goalAt)} days</span></div>
            <div className="mt-0.5 ml-[1.0588rem] h-1 overflow-hidden rounded-[2px] bg-foreground/10"><div className="h-full rounded-[2px]" style={{ width: `${gone * 100}%`, backgroundColor: 'var(--tt-color-text-orange)' }} /></div>
          </div>
        )
      })}
    </>)
  },
  queue: {
    text: '**Queue: what you mean to read or watch next, in order.** Drag a note onto “Queue” in the sidebar, or add it from its right-click menu; “Start reading” goes through them in turn.',
    art: () => (<>
      <MTitle count={4}>Queue</MTitle>
      {[['The Rosetta Stone, found in 1799', 'Website', '6 min'], ['Dune, chapter 1', 'Book', '40 min'], ['Hamlet at the Globe', 'Video', '2 h'], ['How Mary Shelley wrote Frankenstein', 'Website', '9 min']].map(([title, medium, time], n) => (
        <div key={title} className="flex items-center gap-1.5 border-b border-foreground/[0.06] py-[0.1765rem] last:border-b-0">
          <GripVertical className="size-3 text-muted-foreground/60" />
          <span className="w-2.5 text-[0.5588rem] text-muted-foreground tabular-nums">{n + 1}</span>
          <span className="min-w-0 flex-1 truncate">{title}</span>
          <span className="text-[0.5588rem] text-muted-foreground">{medium}, {time}</span>
        </div>
      ))}
    </>)
  },
  tags: {
    text: '**Tags: every #tag has its own page.** Give one a colour, or a date to be ready by.',
    art: () => (<>
      <MTitle count={7}>Tags</MTitle>
      <div className="flex flex-wrap gap-1">
        {exampleTags().map((one) => <MChip key={one.tag} tint={one.color ?? 'gray'} className="text-[0.5882rem]"><Hash className="size-2.5" />{one.tag}<span className="ml-0.5">{one.count}</span></MChip>)}
      </div>
      <MCard className="mt-2"><div className="mb-0.5 font-medium" style={tinted('brown')}>#book</div><MLines widths={[90, 72]} /></MCard>
    </>)
  },
  stats: {
    text: `**Stats: how you've been using ${APP_NAME}, in plain figures.** Your month and your year, played back.`,
    art: () => (<>
      <MTitle>Stats</MTitle>
      <div className="flex items-baseline gap-1.5"><span className="text-[1.2941rem] leading-none font-semibold tabular-nums">23</span><span className="text-muted-foreground">things captured this week, 4 more than last</span></div>
      <div className="mt-2 flex h-12 items-end gap-[0.1765rem]">
        {[2, 4, 3, 6, 5, 7, 3, 2, 5, 8, 6, 4, 7, 9].map((height, n) => <span key={n} className="flex-1 rounded-sm" style={{ height: `${height * 10}%`, backgroundColor: n === 13 ? 'var(--tt-brand-color-400)' : 'color-mix(in oklab, var(--foreground) 22%, transparent)' }} />)}
      </div>
      <div className="mt-1 text-[0.5588rem] text-muted-foreground">You remember 86% of what comes back.</div>
    </>)
  },
  map: {
    text: '**Map: every note you linked, as dots joined by lines.** Type @ in a note to link it.',
    art: () => {
      const dots: [number, number, string, number, string?][] = [[40, 40, 'brown', 9, 'Austen'], [92, 22, 'pink', 6], [78, 70, 'brown', 6], [150, 48, 'purple', 9, 'Hamlet'], [200, 24, 'purple', 5], [196, 82, 'gray', 5], [118, 100, 'orange', 7, 'Dune'], [60, 104, 'pink', 5], [168, 112, 'blue', 5]]
      const links = [[0, 1], [0, 2], [1, 2], [1, 3], [3, 4], [3, 5], [2, 6], [6, 7], [6, 8], [5, 8]]
      return (
        <svg viewBox="0 0 240 124" className="h-full w-full">
          {links.map(([a, b]) => <line key={`${a}-${b}`} x1={dots[a][0]} y1={dots[a][1]} x2={dots[b][0]} y2={dots[b][1]} stroke="currentColor" strokeOpacity={0.18} strokeWidth={1.2} />)}
          {dots.map(([x, y, tint, r, name], n) => (
            <g key={n}>
              <circle cx={x} cy={y} r={r} fill={`var(--tt-color-text-${tint})`} fillOpacity={0.85} stroke="var(--background)" strokeWidth={1.5} />
              {name && <text x={x} y={y + r + 9} textAnchor="middle" fontSize={9} fill="currentColor" fillOpacity={0.75}>{name}</text>}
            </g>
          ))}
        </svg>
      )
    }
  },
  feed: {
    text: "**Feed: today's twenty or so of your own things, as posts.** Each signed by whoever said it, or you. It ends: at the bottom you're caught up until tomorrow.",
    art: () => (<>
      <MTitle>Feed</MTitle>
      {[['You', '2d', ideas()[0].title], ['Seneca', '1w', 'We suffer more in imagination than in reality.']].map(([who, when, line]) => (
        <MCard key={who} className="mb-1.5"><div className="mb-0.5 flex justify-between text-[0.5294rem] text-muted-foreground"><span className="font-medium text-(--mf-muted-strong)">{who}</span><span>{when}</span></div><div className="line-clamp-2 leading-snug">{line}</div></MCard>
      ))}
    </>)
  },
  discarded: {
    text: '**Bin: everything you moved to the Bin.** Restore puts one back; nothing is deleted until you say so.',
    art: () => (<>
      <MTitle count={3}>Bin</MTitle>
      {[["A long black coat, like Neo's?", '2 h ago'], ['Rename the cat Mr Darcy?', 'Yesterday'], ['Ten facts about sandworms', 'Mon']].map(([title, when]) => <MRow key={title} icon={Trash2} meta={when} faded struck>{title}</MRow>)}
    </>)
  },
  archived: {
    text: '**Archived: kept, out of sight.** Not in the Bin, never deleted. Bring one back any time.',
    art: () => (<>
      <MTitle count={2}>Archived</MTitle>
      <MRow icon={Archive} meta="Spring">Reading notes from the Hamlet course</MRow>
      <MRow icon={Archive} meta="Last year">To be, or not to be, that is the question</MRow>
    </>)
  },
  powers: {
    text: `**What ${APP_NAME} can do: every quiet power, a card each.** Try one right there on its card.`,
    art: () => (
      <div className="grid grid-cols-2 gap-1.5">
        {[[Sparkles, 'green', 'Hints', 'An old gem, as you write'], [Lock, 'purple', 'Private', 'Blurred until you look'], [Bell, 'orange', 'Reminders', "'in 2 hours' just works"], [BookOpen, 'blue', 'Reader', 'Read a link without the clutter']].map(([Icon, tint, name, line]) => {
          const Drawn = Icon as typeof Sparkles
          return <MCard key={name as string} className="px-1.5 py-1"><Drawn className="mb-0.5 size-3.5" style={tinted(tint as string)} /><div className="text-[0.5882rem] font-semibold">{name as string}</div><div className="text-[0.5294rem] leading-tight text-muted-foreground">{line as string}</div></MCard>
        })}
      </div>
    )
  }
}

/** A sidebar row with its page's preview, and its keys folded into it. */
export function SidePeek({ id, keys, children }: { id: string; keys?: string; children: React.ReactElement }): React.JSX.Element {
  const peek = PEEKS[id]
  return peek ? <Peek art={peek.art} text={peek.text} keys={keys}>{children}</Peek> : children
}
