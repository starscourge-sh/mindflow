import type { DigestCall } from './wrap-story'
import { useRef, useState, type ReactNode } from 'react'
import { RowMenu, type RowItem } from './row-menu'
import { Grows, SectionHead, Tip, toast } from './ui'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useReading } from '@/lib/reads-in'
import { openInboxSort, sortDue } from '@/lib/sort-out'
import { chime } from '@/lib/sound'
import { unloaded, useLive, haligtree, type Settings, type Task } from '@/lib/haligtree'
import { onTodayIn, todayInOrder, topCount, topName } from '@/lib/tasks'
import { frogOn } from '@/lib/day-plan'
import { dayjs, dayKey, num } from '../../../../main/dates'
import { isMorning } from '../../../../main/day-parts'
import { clock, useMinute } from '@/lib/clock'

/**
 * The top of Home: the day's one thing to do, as a single sticker in the accent. All from what is already in the
 * book; nothing is asked of anyone. The day's painting and its line live on the Journal's page (day-brief.tsx).
 */

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const say = (n: number): string => WORDS[n] ?? num(n)
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** The day's one thing to do, most pressing first: the cards due, the Inbox, today's tasks, else today's page. */
type Call = { title: string; text: string; go: string; run: () => void }
/** The day "Start here" was put away with its ×. */
const AWAY = 'start-here:away'

/** A starburst, as a sticker is cut: 14 points round a circle. */
const BURST = Array.from({ length: 28 }, (_, at) => {
  const angle = (Math.PI * at) / 14 - Math.PI / 2
  const r = at % 2 ? 41 : 50
  return `${(50 + r * Math.cos(angle)).toFixed(1)},${(50 + r * Math.sin(angle)).toFixed(1)}`
}).join(' ')

/** The sticker: the screen's one accent, tilted a few degrees, straightening as you point at it. */
export function Sticker({ label, onClick, small = false, words, ...marks }: { label: string; onClick: () => void; /** A postcard's size, not the morning card's. */ small?: boolean; /** Its own words, for a sticker that says what it does (Close the day's “Carry the rest to tomorrow”); a wider burst holds them. */ words?: ReactNode } & Record<`data-${string}`, string | boolean>): React.JSX.Element {
  return (
    <button type="button" data-brief-go={small || words ? undefined : ''} {...marks} aria-label={label} onClick={onClick}
      className={`group/burst relative grid ${words ? 'size-[7rem]' : small ? 'size-[4.25rem]' : 'size-[5.5rem]'} shrink-0 cursor-pointer place-items-center text-primary-foreground outline-none transition-transform duration-300 ease-(--mf-ease) [transform:rotate(-9deg)] hover:[transform:rotate(-2deg)_scale(1.04)] focus-visible:[transform:rotate(-2deg)_scale(1.04)] active:[transform:rotate(-2deg)_scale(0.97)]`}>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full drop-shadow-[0_6px_14px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)]">
        {/* The theme's accent, richer: its own chroma raised (the owner, 27 Nov: "the dia yellow is richer"), so a pale accent still reads as a sticker's ink. */}
        <polygon points={BURST} style={{ fill: 'oklch(from var(--primary) calc(l * 0.98) min(calc(c * 1.7), 0.2) h)' }} />
      </svg>
      <span className={`relative text-center ${words ? 'text-[0.9375rem]' : small ? 'text-[0.875rem]' : 'text-[1.0625rem]'} leading-[1.05] italic group-focus-visible/burst:underline`} style={{ fontFamily: 'var(--mf-display)' }}>
        {words ?? <>Let’s<br />go →</>}
      </span>
    </button>
  )
}

export function HomeBrief({ onView, inbox, more, digest }: { onView: (id: string, focus?: string) => void; /** Notes still open in the Inbox. */ inbox: number; /** Quiet lines under the day's one thing: the Inbox, the Feed. */ more?: ReactNode; /** A digest out and not yet opened: the day's one thing while it is (wrap-story.tsx useDigestCall). */ digest?: DigestCall | null }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // In the morning, sorting the Inbox is the ten-minute sort (sort-out.tsx), as the morning notice offered before it was folded in here.
  const morning = !!settings && sortDue(settings.morningSort)
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const due = useLive(haligtree.dueCount, null as number | null, [], ['item'])
  // Of them, the new ones: counted from today's queue, as Review's own line counts them (said here only: the Journal's
  // day said the review again in a look of its own, 3 Dec pass).
  const fresh = useLive(haligtree.newToday, null as number | null, [], ['item'])
  // Drawn once what it speaks of is read, so its words never change a moment after they show.
  useReading(unloaded(tasks) || due === null || fresh === null)
  const open = tasks.filter(onTodayIn(tasks))
  // The same three Tasks › Today keeps for the day (lib/tasks.ts threeOf: your picks, else the late ones then today's),
  // never the first three read in (the owner, 3 Dec: "why do task lists disagree").
  const ordered = todayInOrder(tasks, { frog: frogOn(settings), notify: settings?.notify, top: topCount(settings) })
  const three = ordered.three.map((id) => tasks.find((task) => task.id === id)).filter((task): task is Task => !!task)
  // The one named first is first on Today: Tasks › Today's own order (lib/tasks.ts todayInOrder), not the order read in.
  const first = ordered.tasks.find((task) => task.status === 'open')
  const reviews = due ?? 0
  const [away, setAway] = useState(() => { try { return localStorage.getItem(AWAY) === dayKey(new Date()) } catch { return false } })
  // The digest's card handing back to the day's own (or arriving) while Home is on show fades in place and its height
  // glides (Grows), never a swap in one frame. Opened, the hand-back happens unseen under the pages' full cover; this is
  // for where they never covered Home (Reduce motion, an arrival skipped early: wrap-story.tsx Story's `tell`).
  const drawnWith = useRef(digest?.id ?? null)
  const swapped = (digest?.id ?? null) !== drawnWith.current
  const call: Call = reviews
    ? { title: 'Go through today’s review', text: `${cap(say(reviews))} ${reviews === 1 ? 'card is' : 'cards are'} due, ${fresh ? (fresh === reviews ? (reviews === 1 ? 'a new one' : 'all of them new') : `${say(fresh)} of them new`) : 'no new ones'}. A few minutes now and they stay with you longer.`, go: 'Start the review', run: () => onView('review', ':today') }
    : inbox
      ? morning
        ? { title: 'Sort what you caught', text: `${cap(say(inbox))} ${inbox === 1 ? 'note waits' : 'notes wait'} in the Inbox. Sort them in about ten minutes, then get on with the day.`, go: 'Sort them now', run: () => openInboxSort() }
        : { title: 'Sort what you caught', text: `${cap(say(inbox))} ${inbox === 1 ? 'note is' : 'notes are'} still in the Inbox. Keep, file or let each one go.`, go: 'Open the Inbox', run: () => onView('inbox') }
      : open.length
        ? { title: 'Get on with today', text: `${cap(say(open.length))} ${open.length === 1 ? 'task is' : 'tasks are'} on Today, ${first?.title ? `“${first.title.slice(0, 60)}” first` : 'in your order'}.`, go: 'Open Today', run: () => onView('today') }
        : { title: 'Write today’s page', text: 'Nothing is waiting on you. A line or two on today is the best way to remember it.', go: 'Open today’s page', run: () => onView('day') }
  // Hidden for today with its ×, or for good from its menu or Settings (the owner, 27 Nov: "what if a person wants to remove + maybe option for never show again").
  // A digest out shows even where Start here was put away: it is advertised on Home until it is opened.
  if (!digest && (away || settings?.homeStartHere === false)) return <></>
  const hideToday = (): void => {
    chime('fold')
    try { localStorage.setItem(AWAY, dayKey(new Date())) } catch { /* shown again, then */ }
    setAway(true)
    toast('“Start here” is hidden until tomorrow', () => { try { localStorage.removeItem(AWAY) } catch { /* kept hidden */ } setAway(false) })
  }
  const never = (): void => {
    chime('fold')
    void haligtree.setSettings({ homeStartHere: false })
    toast('“Start here” is off. Turn it on again in Settings', () => void haligtree.setSettings({ homeStartHere: true }))
  }
  // No painting here (the owner, 27 Nov: "remove the home banner"): the day's painting is the Journal's, so Home opens on the day's one thing.
  return (
    <section data-home-brief aria-label="Today" className="page-column relative w-full px-3 pt-3 pb-6">
      {/* The day's one thing, with its sticker: the page's one accent. */}
      {/* While a digest has the card, nothing here hides it: it stays until it is opened, so neither offer is made. */}
      {/* Clipped only past the section's own padding: the ticket's tilt and shadow stay whole. */}
      <Grows className="[overflow-clip-margin:12px]">
      <MenuUnless off={!!digest} items={() => [{ label: 'Hide until tomorrow', run: hideToday }, { label: 'Don’t show “Start here”', hint: 'Turn it on again in Settings', run: never }]}>
      {/* Wide, the heading and its sticker take only their own width and the day's lines the rest: two fifths for them
          left about 400px of bare card between the sticker and the words (3 Dec pass). */}
      <div key={digest?.id ?? 'day'} data-brief-call className={cn(swapped && 'animate-in fade-in duration-300', 'group/card relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-12 gap-y-3 rounded-xl bg-foreground/[0.04] px-5 pt-4 pb-5 @[44rem]/page:grid-cols-[auto_minmax(0,1fr)]')}>
        {/* The heading, the day's greeting and the art share the card's top. Narrow (a split, a small window), the art
            sits top right beside the heading and the greeting under it, in the room the art leaves beside them (kept
            clear of the × that shows there on pointing, the owner, 29 Nov). Wide, the art sits under the heading and the
            greeting on the heading's line, over the day's one thing: the greeting costs the page no height either way. */}
        <SectionHead title="Start here" className="col-start-1 row-start-1" />
        {/* Narrow with the digest's ticket, the greeting goes under the ticket, across the card: beside a ticket some
            150px wide it was squeezed to a column of one or two words a line (13 Dec, read in a test's frames). */}
        <HomeGreeting className={cn(digest ? 'col-span-2 col-start-1 row-start-2' : 'col-start-1 row-start-2', 'self-start @[44rem]/page:col-span-1 @[44rem]/page:col-start-2 @[44rem]/page:row-start-1 @[44rem]/page:self-center')} />
        <span className={cn('col-start-2 row-start-1 pr-9 @[44rem]/page:col-start-1 @[44rem]/page:row-start-2 @[44rem]/page:pr-0', digest ? 'row-span-1 @[44rem]/page:row-span-2' : 'row-span-2')}>
          {digest
            ? <span data-brief-ticket className="block @[44rem]/page:mt-1">{digest.ticket}</span>
            : <span className="block @[44rem]/page:-mb-9 @[44rem]/page:-ml-2"><Sticker label={call.go} onClick={() => (chime('open'), call.run())} /></span>}
        </span>
        {digest ? (
          <div className="col-span-2 min-w-0 self-start @[44rem]/page:col-span-1 @[44rem]/page:col-start-2 @[44rem]/page:row-start-2">
            <button type="button" onClick={digest.run} className="block cursor-pointer text-left text-[0.9375rem] font-semibold text-foreground underline-offset-4 outline-none hover:underline hover:decoration-foreground/30 focus-visible:underline">{digest.title}</button>
            <div className="mt-1 text-control leading-relaxed text-pretty text-muted-foreground">{digest.text}</div>
          </div>
        ) : (
          // The call, and beside it the top of Today, as Dia's brief sets its "Top to-dos" beside its push (Studio ui
          // references R159): the card's right half held nothing beside one sentence (3 Dec pass). Only when the call is
          // not Today itself, so nothing is said twice; each row opens its task on Today.
          <div className="col-span-2 grid min-w-0 gap-x-10 gap-y-4 self-start @[44rem]/page:col-span-1 @[44rem]/page:col-start-2 @[44rem]/page:row-start-2 @[60rem]/page:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
            <button type="button" onClick={() => (chime('open'), call.run())} className="group/call min-w-0 cursor-pointer self-start text-left outline-none">
              <span className="block text-[0.9375rem] font-semibold text-foreground underline-offset-4 group-hover/call:underline group-hover/call:decoration-foreground/30 group-focus-visible/call:underline">{call.title}</span>
              <span className="mt-1 block text-control leading-relaxed text-pretty text-muted-foreground">{call.text}</span>
            </button>
            {call.go !== 'Open Today' && open.length > 0 && (
              <div data-brief-today className="min-w-0">
                <button type="button" onClick={() => (chime('open'), onView('today'))} className="mb-1 flex w-full cursor-pointer items-baseline gap-2 text-left text-control outline-none">
                  <span className="font-heading text-[0.9375rem] text-foreground italic">{topName(topCount(settings))}</span>
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">{`${num(three.length)} of ${num(open.length)}`}</span>
                </button>
                <ul className="flex flex-col">
                  {three.map((task) => (
                    <li key={task.id}>
                      <button type="button" data-brief-task={task.id} onClick={() => (chime('open'), onView('today', task.id))}
                        className="-mx-1.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left text-control text-foreground transition-colors hover:bg-foreground/[0.05]">
                        <span aria-hidden className="size-3 shrink-0 rounded-full border-[1.5px] border-muted-foreground/60" />
                        <span className="min-w-0 truncate">{task.title || 'A task with no name'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {!digest && <Tip label="Hide until tomorrow"><button type="button" data-brief-away aria-label="Hide until tomorrow" onClick={hideToday} className="absolute top-3 right-3 grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/card:opacity-100 hover:bg-foreground/[0.06] hover:text-foreground focus-visible:opacity-100"><X className="size-3.5" /></button></Tip>}
        {(more || digest) && (
          <div data-brief-more className="col-span-2 flex flex-col gap-1.5 border-t border-foreground/[0.06] pt-3 empty:hidden @[44rem]/page:col-span-1 @[44rem]/page:col-start-2">
            {/* The day's own thing, while the digest has the card: one line, still one click. */}
            {digest && <p className="text-control text-(--mf-muted-strong)"><span className="font-semibold text-foreground">Also today</span> <button type="button" data-brief-also onClick={() => (chime('open'), call.run())} className="cursor-pointer underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">{call.title}</button></p>}
            {more}
          </div>
        )}
      </div>
      </MenuUnless>
      </Grows>
    </section>
  )
}

/** When a task is for: the day it is due, else its deadline's. */
const dueDay = (task: Task): string | null => (task.dueAt ? dayKey(task.dueAt) : task.deadline ? dayKey(task.deadline) : null)

/**
 * Home's greeting, in "Start here"'s card: the day said to you, and how its time stands. "Happy Sunday. Your morning is free,
 * the first thing due at 12:00." It stood on the Journal's page with what waits to be tidied, and the owner (6 Dec) moved all of that here:
 * a journal page is about your day, and status is Home's. What is in the Inbox and the review are said once, by "Start
 * here" and its Inbox line under it; the greeting says only the day and its tasks' times, which nothing else on Home does.
 */
function HomeGreeting({ className }: { className?: string }): React.JSX.Element | null {
  const now = useMinute()
  const tasks = useLive(haligtree.tasks, [] as Task[])
  // Said once everything it speaks of is read, never typed again longer a moment later.
  useReading(unloaded(tasks))
  if (unloaded(tasks)) return null
  const today = dayKey(now)
  // On Today by the one rule the sidebar and Tasks › Today count by: late ones in, "Waiting on" out.
  const open = tasks.filter(onTodayIn(tasks))
  const late = open.filter((task) => (dueDay(task) ?? '') < today)
  const due = open.filter((task) => dueDay(task) === today)
  const timed = due.filter((task) => task.dueAt && !task.allDay && Date.parse(task.dueAt) > now.getTime())
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
  const parts: string[] = []
  // From 4 (main/day-parts.ts): before it, it is still the night before.
  if (due.length && timed.length && isMorning(now.getHours()) && dayjs(timed[0].dueAt!).hour() >= 12) parts.push(`your morning is free, the first thing due at ${clock(timed[0].dueAt!)}`)
  else if (due.length && timed.length) parts.push(`${say(due.length)} ${due.length === 1 ? 'thing is' : 'things are'} due, the next at ${clock(timed[0].dueAt!)}`)
  else if (due.length) parts.push(`${say(due.length)} ${due.length === 1 ? 'thing is' : 'things are'} due today`)
  if (late.length) parts.push(`${late.length === 1 ? 'one from before is' : 'a few from before are'} still to do`)
  const said = parts.length ? ` ${cap(parts.join(parts[0].includes(',') ? ', and ' : ' and '))}.` : ''
  return (
    // In the display face's italic, as it stood under the Journal's painting.
    <p data-home-greeting className={cn('min-w-0 text-[0.9375rem] leading-snug text-pretty text-(--mf-muted-strong) italic', className)} style={{ fontFamily: 'var(--mf-display)' }}>
      {`Happy ${dayjs(now).format('dddd')}.${said}`}
    </p>
  )
}

/** A row menu, or just what it holds when there is nothing to offer. */
const MenuUnless = ({ off, items, children }: { off: boolean; items: () => RowItem[]; children: React.ReactElement }): React.JSX.Element => (off ? children : <RowMenu items={items}>{children}</RowMenu>)

/** Home's last line: what the page was made from, counted, as a brief signs off. */
export function MadeFrom({ things }: { things: number }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  if (!things) return null
  const calendar = !!settings?.macCalendar
  // An exact count (home-view.tsx counts each thing once, by id), so no "about"; words alone, no icons mid-sentence
  // (3 Dec pass: a book, a calendar and a tick inside one sentence read busy).
  return (
    <p data-home-made className="mx-auto max-w-[34rem] px-5 pt-20 pb-12 text-center text-[1.1875rem] leading-snug text-balance text-muted-foreground" style={{ fontFamily: 'var(--mf-display)' }}>
      Made for you from <span className="tabular-nums text-foreground">{num(things)}</span> {things === 1 ? 'thing' : 'things'} in <em>your</em> book{calendar ? ', calendar and tasks' : ' and tasks'}.
    </p>
  )
}
