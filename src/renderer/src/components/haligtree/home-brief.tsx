import { useMemo, type ReactNode } from 'react'
import { useReading } from '@/lib/reads-in'
import { chime } from '@/lib/sound'
import { useLive, haligtree, type Settings, type Task } from '@/lib/haligtree'
import { onToday } from '@/lib/tasks'
import { useMacEvents } from '@/lib/mac-calendar'
import { clock, useMinute } from '@/lib/clock'
import { dayjs, dayKey, num } from '../../../../main/dates'
import { Scenery, SceneWash, sceneCredit, useDayScene } from './scenery'
import { GrainFill, useCover, useCoversRead } from './grain'
import { SectionHead } from './ui'
import { BookOpen, ListTodo } from '@/components/ui/icons'
import { CalendarDays as Calendar } from 'lucide-react'

/**
 * The top of Home, read as a morning brief: today's painting full width with
 * the date and the time standing in the margins, one italic line under it on
 * what the day holds, the painting's credit small at the right, and the day's
 * one thing to do as a single sticker in the accent. All from what is already
 * in the book; nothing is asked of anyone. Adapted from Dia's daily Brief
 * (Studio/research/dia-refs-26nov): the painting and the margins kept, its
 * loud colour title left to the sticker, the one accent on the screen.
 */

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const say = (n: number): string => WORDS[n] ?? num(n)
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
const list = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`)

/** The day's one thing to do, most pressing first: the cards due, the Inbox, today's tasks, else today's page. */
type Call = { title: string; text: string; go: string; run: () => void }

/** A starburst, as a sticker is cut: 14 points round a circle. */
const BURST = Array.from({ length: 28 }, (_, at) => {
  const angle = (Math.PI * at) / 14 - Math.PI / 2
  const r = at % 2 ? 41 : 50
  return `${(50 + r * Math.cos(angle)).toFixed(1)},${(50 + r * Math.sin(angle)).toFixed(1)}`
}).join(' ')

/** The sticker: the screen's one accent, tilted a few degrees, straightening as you point at it. */
function Sticker({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" data-brief-go aria-label={label} onClick={onClick}
      className="group/burst relative grid size-[5.5rem] shrink-0 cursor-pointer place-items-center text-primary-foreground outline-none transition-transform duration-300 ease-(--mf-ease) [transform:rotate(-9deg)] hover:[transform:rotate(-2deg)_scale(1.04)] focus-visible:[transform:rotate(-2deg)_scale(1.04)] active:[transform:rotate(-2deg)_scale(0.97)]">
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full drop-shadow-[0_6px_14px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)]">
        <polygon points={BURST} className="fill-primary" />
      </svg>
      <span className="relative text-center text-[1.0625rem] leading-[1.05] italic group-focus-visible/burst:underline" style={{ fontFamily: 'var(--mf-display)' }}>
        Let’s<br />go →
      </span>
    </button>
  )
}

export function HomeBrief({ onView, inbox }: { onView: (id: string, focus?: string) => void; /** Notes still open in the Inbox. */ inbox: number }): React.JSX.Element {
  const now = useMinute()
  const today = dayKey(now)
  const found = useDayScene(today)
  const looking = found === 'coming'
  const scene = looking ? undefined : found
  const grain = useCover(scene === null ? `day:${today}` : null)
  const coversRead = useCoversRead()
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const due = useLive(haligtree.dueCount, null as number | null, [], ['item'])
  const from = useMemo(() => dayjs(today).startOf('day').toDate(), [today])
  const to = useMemo(() => dayjs(today).add(1, 'day').startOf('day').toDate(), [today])
  const mac = useMacEvents(from, to)
  // Drawn once the painting (or that there is none) is known: the words sit over it, and never move under it.
  useReading(!looking && (scene === undefined || (!scene && !coversRead)))

  const open = tasks.filter(onToday)
  const reviews = due ?? 0
  const events = mac.events.filter((one) => Date.parse(one.end ?? one.start) > now.getTime())
  // One sentence on the day, two clauses at most, so it never runs past two lines.
  const parts = [
    reviews ? `${say(reviews)} ${reviews === 1 ? 'card comes' : 'cards come'} back today` : '',
    open.length ? `${say(open.length)} ${open.length === 1 ? 'task is' : 'tasks are'} on Today` : '',
    events.length ? `the next event is at ${clock(events[0].start)}` : '',
    inbox ? `${say(inbox)} ${inbox === 1 ? 'note waits' : 'notes wait'} in the Inbox` : ''
  ].filter(Boolean).slice(0, 2)
  const weekday = dayjs(now).format('dddd')
  const caption = parts.length ? `${cap(list(parts))}.` : `Nothing is due and nothing is waiting. ${weekday} is yours.`

  const call: Call = reviews
    ? { title: 'Go through today’s review', text: `${cap(say(reviews))} ${reviews === 1 ? 'card is' : 'cards are'} due. A few minutes now and they stay with you longer.`, go: 'Start the review', run: () => onView('review') }
    : inbox
      ? { title: 'Sort what you caught', text: `${cap(say(inbox))} ${inbox === 1 ? 'note is' : 'notes are'} still in the Inbox. Keep, file or let each one go.`, go: 'Open the Inbox', run: () => onView('inbox') }
      : open.length
        ? { title: 'Get on with today', text: `${cap(say(open.length))} ${open.length === 1 ? 'task is' : 'tasks are'} on Today, ${open[0].title ? `“${open[0].title.slice(0, 60)}” first` : 'in your order'}.`, go: 'Open Today', run: () => onView('today') }
        : { title: 'Write today’s page', text: 'Nothing is waiting on you. A line or two on today is the best way to remember it.', go: 'Open today’s page', run: () => onView('day') }

  const named = sceneCredit(scene)
  const picture = !!scene || !!grain || looking
  const time = clock(now)
  // Upright letters turned on their side, as a spine is lettered: the date reads up the left, the time down the right.
  const margin = 'pointer-events-none absolute top-1/2 hidden -translate-y-1/2 whitespace-nowrap text-[clamp(1.5rem,3.2cqi,2.25rem)] leading-none italic text-foreground tabular-nums [writing-mode:vertical-rl] @[48rem]/page:block'
  // Room for the date and time beside the column: the page's own side gutter where it is wide enough (a 1440 window
  // with the sidebar), and only what is missing taken from the column where it is not, keeping 0.75rem off the pane's
  // edge so the letters never touch it (they did at 1100 wide). The painting and Start here
  // step in together, so they keep one edge with each other (the owner, 26 Nov: the margins are the brief's signature).
  const room = '@[48rem]/page:mx-[max(0px,calc(clamp(1.5rem,3.2cqi,2.25rem)_+_2rem_-_(100cqw_-_min(100cqw,var(--mf-col-page)))_/_2_-_0.75rem))]'
  return (
    <section data-home-brief aria-label="Today" className="page-column relative w-full px-3 pt-3 pb-10">
      <div className={`relative ${room}`}>
        <p data-brief-date aria-hidden className={`${margin} right-full mr-5 rotate-180`} style={{ fontFamily: 'var(--mf-display)' }}>{dayjs(now).format('D MMM YYYY').toUpperCase()}</p>
        <figure className="min-w-0 flex-1">
          {/* One height with a painting or without: the painting can come a beat after the page, which never moves when it does. */}
          <div className="relative isolate aspect-[16/7] max-h-[38vh] min-h-32 w-full overflow-hidden rounded-xl bg-foreground/[0.04]">
            {picture && (scene
              ? <Scenery place="today" seed={`day:${today}`} mood={['day', 'dusk', 'night', 'interior']} className="absolute inset-0 -z-10" rounded="rounded-xl" soft />
              : looking ? <SceneWash className="absolute inset-0 -z-10" rounded="rounded-xl" />
              : grain && <GrainFill cover={grain} large shade="none" className="-z-10" />)}
          </div>
          <figcaption className="mt-2 flex items-start gap-6">
            <p data-brief-caption className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-pretty italic text-(--mf-muted-strong)" style={{ fontFamily: 'var(--mf-display)' }}>
              {caption}
              {/* Narrow, the margins fold away: the date and time go on the caption's line. */}
              <span className="not-italic @[48rem]/page:hidden"> {dayjs(now).format('D MMM')}, {time}.</span>
            </p>
            {named && <span data-brief-credit className="max-w-[40%] pt-1 text-right font-mono text-[0.625rem] leading-snug tracking-[0.02em] text-muted-foreground">{named}</span>}
          </figcaption>
        </figure>
        <p data-brief-time aria-hidden className={`${margin} left-full ml-5`} style={{ fontFamily: 'var(--mf-display)' }}>{time.toUpperCase()}</p>
      </div>
      {/* The day's one thing, with its sticker: the page's one accent. */}
      <div className={room}>
        <div data-brief-call className="relative mt-6 grid gap-x-8 gap-y-3 rounded-xl bg-foreground/[0.04] px-5 pt-4 pb-5 @[44rem]/page:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex items-start justify-between gap-4 @[44rem]/page:flex-col">
            <SectionHead chip="Today" title="Start here" />
            <span className="@[44rem]/page:-mb-9 @[44rem]/page:-ml-2"><Sticker label={call.go} onClick={() => (chime('open'), call.run())} /></span>
          </div>
          <button type="button" onClick={() => (chime('open'), call.run())} className="group/call min-w-0 cursor-pointer self-start text-left outline-none @[44rem]/page:mt-[1.875rem]">
            <span className="block text-[0.9375rem] font-semibold text-foreground underline-offset-4 group-hover/call:underline group-hover/call:decoration-foreground/30 group-focus-visible/call:underline">{call.title}</span>
            <span className="mt-1 block text-control leading-relaxed text-pretty text-muted-foreground">{call.text}</span>
          </button>
        </div>
      </div>
    </section>
  )
}

/** Home's last line: what the page was made from, counted, as a brief signs off. */
export function MadeFrom({ things }: { things: number }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  if (!things) return null
  const calendar = !!settings?.macCalendar
  const Source = ({ icon: Icon, children }: { icon: typeof BookOpen; children: ReactNode }): React.JSX.Element => (
    <span className="whitespace-nowrap text-foreground"><Icon aria-hidden className="mr-1 inline size-[0.85em] -translate-y-px" />{children}</span>
  )
  return (
    <p data-home-made className="mx-auto max-w-[34rem] px-5 pt-4 pb-12 text-center text-[1.1875rem] leading-snug text-balance text-muted-foreground" style={{ fontFamily: 'var(--mf-display)' }}>
      Made for you from {things > 20 ? 'about ' : ''}{num(things)} {things === 1 ? 'thing' : 'things'} in <em>your</em> <Source icon={BookOpen}>book</Source>{calendar ? ', ' : ' and '}{calendar && <><Source icon={Calendar}>calendar</Source> and </>}<Source icon={ListTodo}>tasks</Source>.
    </p>
  )
}
