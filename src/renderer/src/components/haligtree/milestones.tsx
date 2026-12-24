import { Fragment, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { LOW, STROKE_INK, StrokeAxis, StrokeRule, StrokeTip, Strokes, TALL, placeNames, textWidth, useScreenScale, useStrokeRoom } from './time-strokes'
import { SWELL, shown, useSwell, useYearZoom } from './year-zoom'
import { bands as bandsOf, zoomed, type Places } from '@/lib/stroke-places'
import { useStill } from '@/lib/motion'
import { useReading } from '@/lib/reads-in'
import { FlagTriangleRight } from 'lucide-react'

import { chime } from '@/lib/sound'
import { NO_TASKS, call, unloaded, useLive, warmLive, haligtree, type Recent } from '@/lib/haligtree'
import { MOOD_INK, MOOD_WORD, type Mood } from './mood'
import { SKY_WORD, SkyMark } from './sky'
import type { DaySky } from '../../../../main/sky'
import { findCaptures, follow } from '@/lib/capture-links'
import { MARK_COLORS, MARK_ICONS, countdown, inkOf, markDay, marks, nextOf, onDay, openMark, readMilestones, useMilestones, type Milestone } from '@/lib/milestones'
import { Button } from '@/components/ui/button'
import { Swatch } from './dot'
import { RowMenu, type RowItem } from './row-menu'
import { DatePicker } from './date-picker'
import { AskKey, Grows, Island, PANEL_FIELD, POP_ISLANDS, PanelRow, Rolling, Tip, refuse, toast } from './ui'
import { cn } from '@/lib/cn'
import { dayKey, dayMonth, dayName, dayjs, noon, num, plural, weekNumber } from '../../../../main/dates'
import { daysBetween } from '../../../../main/goal-days'
import { MONTH_COLS, MonthNames, dayNumberLook } from './month-plan'

/**
 * Marked days on the page: the asker that sets one, the small flag a day
 * wears in a grid, the right-click that marks a day anywhere, the year as a
 * ruler with the marked days standing tall and named, and the countdown to the
 * next one. The data is lib/milestones.ts.
 */

// --- asking

type Asked = { answer: (value: (Partial<Milestone> & { day: string; title: string }) | 'drop' | null) => void; day: string; existing: Milestone | null }

/** The mark on a day, asked over the page: its name, the day, an emoji, a colour and a note it points at. */
/**
 * The last emoji typed in the Icon row's "Other", whole: a heart (two code points), a family (five joined) or a flag. Cut
 * by code points, the heart then a thumbs up left half the heart in front of the thumb.
 */
const lastEmoji = (text: string): string => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].at(-1)?.segment ?? ''

export function MilestoneAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<Asked | null>(null)
  const [title, setTitle] = useState('')
  const [day, setDay] = useState<string | null>(null)
  const [icon, setIcon] = useState('')
  const [color, setColor] = useState<string | null>(null)
  const [note, setNote] = useState<{ link: string; label: string } | null>(null)
  const [finding, setFinding] = useState('')
  const [found, setFound] = useState<{ id: string; label: string }[]>([])
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent<Asked>).detail
      chime('open')
      setTitle(detail.existing?.title ?? '')
      setDay(noon(detail.existing?.day ?? detail.day).toISOString())
      setIcon(detail.existing?.icon ?? '')
      setColor(detail.existing?.color ?? null)
      setNote(detail.existing?.note ? { link: detail.existing.note, label: 'A note' } : null)
      setFinding('')
      setFound([])
      setAsked(detail)
      // The linked note's name, read once it is known.
      if (detail.existing?.note) void window.api.haligtree('link:title', detail.existing.note).then((row) => {
        const named = row as { title?: string } | null
        if (named?.title) setNote({ link: detail.existing!.note!, label: named.title })
      })
    }
    window.addEventListener('haligtree:mark-day', onAsk)
    return () => window.removeEventListener('haligtree:mark-day', onAsk)
  }, [])
  // Notes to point at, as an @ link finds them; only notes, not people or tags.
  useEffect(() => {
    if (!finding.trim()) return setFound([])
    let live = true
    void findCaptures(finding).then((rows) => live && setFound(rows.filter((row) => !/^(person|tag|task):/.test(row.id)).slice(0, 5).map((row) => ({ id: row.id, label: row.label }))))
    return () => void (live = false)
  }, [finding])
  if (!asked) return null
  const done = (value: Parameters<Asked['answer']>[0]): void => {
    asked.answer(value)
    setAsked(null)
  }
  const keep = (): void => {
    if (!title.trim()) return refuse('Name the day first: what is it for?')
    if (!day) return refuse('Pick the day')
    done({ day: dayKey(day), title: title.trim(), icon: icon.trim() || null, color, note: note?.link ?? null })
  }
  const left = day ? daysBetween(dayKey(), dayKey(day)) : null
  // The list's Sort / View popover's anatomy (display.tsx): the name on top, then each group a small heading over an
  // island of its own rows, the buttons at the foot with their keys said quietly in them.
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[16vh]" onMouseDown={() => done(null)}>
      <div role="dialog" aria-modal="true" aria-label={asked.existing ? 'Change the marked day' : 'Mark a day'} className={`flex w-[min(24rem,90vw)] flex-col gap-3 rounded-float bg-popover p-3 text-control shadow-(--mf-panel-shadow) ${POP_ISLANDS}`}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') done(null)
          // Not the Return that picks a word in a Japanese or Chinese input: that one is the input method's, and it marked
          // the day with half a name.
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && !(event.target as HTMLElement).closest('[data-slot="popover-content"], [data-note-pick]')) (event.preventDefault(), keep())
        }}>
        <h2 className="flex items-center gap-2 px-1 text-body font-semibold text-foreground">
          <FlagTriangleRight aria-hidden className="size-4 shrink-0" style={{ color: inkOf({ color }) }} />
          {asked.existing ? 'The marked day' : 'Mark a day: what is it for?'}
        </h2>
        {/* Its name, with the icon picked under "Look" shown before it. A blank emoji box with a ✦ in it here read as a
            mystery button (the user, 23 Nov): any other emoji is typed in the Icon row's "Other". */}
        <div className="flex min-h-10 items-center rounded-lg border pl-1 focus-within:border-foreground/25">
          {icon && <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center text-body">{icon}</span>}
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Exam, Launch, Mum's birthday" aria-label="What the day is for" maxLength={60}
            className={cn('h-9 min-w-0 flex-1 bg-transparent pr-3 text-body text-foreground outline-none placeholder:text-muted-foreground', icon ? 'pl-0.5' : 'pl-2')} />
        </div>
        <Island compact title="When">
          <PanelRow label="On">
            <div className="flex min-w-0 items-center gap-2">
              <DatePicker value={day} onChange={setDay} placeholder="Pick the day" suggest={['tomorrow', 'next friday', 'in 1 month', 'in 3 months']}
                className={cn(PANEL_FIELD, 'flex-1 justify-start py-1 text-foreground hover:bg-accent/50 data-[state=open]:border-ring')} />
              {left !== null && <span data-mark-left className="shrink-0 font-medium text-foreground tabular-nums"><Rolling by="word" text={left === 0 ? 'today' : left > 0 ? `in ${plural(left, 'day')}` : `${num(-left)} ${left === -1 ? 'day' : 'days'} ago`} /></span>}
            </div>
          </PanelRow>
        </Island>
        <Island compact title="Look">
          <PanelRow label="Icon">
            <div role="group" aria-label="Its icon" className="flex flex-wrap items-center gap-0.5 gap-y-1">
              {MARK_ICONS.map((one) => (
                <button key={one} type="button" aria-pressed={icon === one} onClick={() => (chime('tap'), setIcon(icon === one ? '' : one))}
                  className={`grid size-7 shrink-0 place-items-center rounded-md text-[0.95rem] transition-colors duration-150 hover:bg-accent motion-reduce:transition-none ${icon === one ? 'bg-accent ring-1 ring-foreground/15' : ''}`}>{one}</button>
              ))}
              {/* Any other emoji, typed in: says what it is for. */}
              <input value={(MARK_ICONS as readonly string[]).includes(icon) ? '' : icon} onChange={(event) => setIcon(lastEmoji(event.target.value))} aria-label="Another emoji" placeholder="Other"
                className={cn(PANEL_FIELD, 'h-7 w-20 shrink-0 text-center text-control', !(MARK_ICONS as readonly string[]).includes(icon) && icon && 'border-ring')} />
            </div>
          </PanelRow>
          {/* The nine on one line, drawn as every row of colours is (the book menu's): a small square, the one worn ticked. */}
          <PanelRow label="Colour">
            <div role="group" aria-label="Its colour" className="flex flex-nowrap items-center gap-0.5">
              {MARK_COLORS.map((one) => (
                <Tip key={one} label={one[0].toUpperCase() + one.slice(1)}>
                  <button type="button" aria-label={one} aria-pressed={color === one} onClick={() => (chime('tap'), setColor(color === one ? null : one))}
                    className="grid size-6 shrink-0 place-items-center rounded-md transition-colors duration-150 hover:bg-accent motion-reduce:transition-none">
                    <Swatch color={`var(--tt-color-text-${one})`} on={color === one} />
                  </button>
                </Tip>
              ))}
            </div>
          </PanelRow>
        </Island>
        <Island compact title="Linked note">
          {note ? (
            <PanelRow label="Note">
              <div className={cn(PANEL_FIELD, 'py-1')}>
                <span className="private-text min-w-0 flex-1 truncate text-foreground">{note.label}</span>
                <button type="button" onClick={() => (chime('off'), setNote(null))} className="-mr-1 shrink-0 rounded px-1.5 py-0.5 text-(--mf-muted-strong) hover:bg-accent hover:text-foreground">Unlink</button>
              </div>
            </PanelRow>
          ) : (
            <div data-note-pick>
              <PanelRow label="Note">
                <input value={finding} onChange={(event) => setFinding(event.target.value)} placeholder="Find a note, if you want one" aria-label="Link a note"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing && found[0]) (event.preventDefault(), event.stopPropagation(), chime('tap'), setNote({ link: found[0].id, label: found[0].label }), setFinding(''))
                  }}
                  className={cn(PANEL_FIELD, 'bg-transparent text-foreground outline-none placeholder:text-muted-foreground hover:bg-accent/50 focus-visible:border-ring')} />
              </PanelRow>
              {/* The notes it finds, under the field inside the island; the island's height glides as they come and go. */}
              <Grows inner="flex flex-col px-1 pb-1 empty:p-0">
                {found.map((one) => (
                  <button key={one.id} type="button" onClick={() => (chime('tap'), setNote({ link: one.id, label: one.label }), setFinding(''))}
                    className="private-text truncate rounded-md py-1 pr-2 pl-[calc(4.75rem+0.75rem)] text-left text-foreground hover:bg-accent">{one.label}</button>
                ))}
              </Grows>
            </div>
          )}
        </Island>
        <div className="flex items-center gap-1">
          {asked.existing && <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => done('drop')}>Unmark</Button>}
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="text-(--mf-muted-strong) hover:text-foreground" onClick={() => done(null)}>Cancel<AskKey label="Escape">Esc</AskKey></Button>
          <Button size="sm" className="hover:bg-primary hover:brightness-110" onClick={keep} disabled={!title.trim() || !day}>{asked.existing ? 'Keep it' : 'Mark the day'}<AskKey label="Return">↵</AskKey></Button>
        </div>
      </div>
    </div>
  )
}

// --- a day, anywhere

/** A goal's checkpoint, on the day it is for. */
const isPoint = (one: Milestone): boolean => !!one.note?.startsWith('goal:')
/** What a right-click on a day offers: mark it, change or take away its mark, open its page. */
export function dayMenu(day: string, all: Milestone[], onOpenDay?: (day: string) => void): RowItem[] {
  const here = onDay(all, day)
  return [
    { heading: dayName(noon(day)) },
    ...here.map((one): RowItem => ({ label: one.exam ? `${one.title}: open the tag` : `Change ${one.title}…`, run: () => void markDay(day, one) })),
    { label: here.length ? 'Add another name…' : 'Name this day…', run: () => void markDay(day) },
    here.some((one) => !!one.note) && 'separator',
    ...here.filter((one) => !!one.note).map((one): RowItem => ({ label: `Open ${isPoint(one) ? 'the goal' : 'the note'} for ${one.title}`, run: () => follow(one.note!, (type, id) => window.api.openInHome(type, id)) })),
    onOpenDay && 'separator',
    onOpenDay && { label: "Open the day's page", run: () => onOpenDay(day) }
  ]
}

/** Right-click anything that stands for a day to mark it. */
function DayMarkMenu({ day, all, onOpenDay, children }: { day: string; all: Milestone[]; onOpenDay?: (day: string) => void; children: ReactElement }): React.JSX.Element {
  return <RowMenu items={dayMenu(day, all, onOpenDay)}>{children}</RowMenu>
}

/** The marks on a day, as small flags: in a week's or a month's grid. With `named`, the first one's name beside it. */
function DayFlags({ marks, named = false, className = '' }: { marks: Milestone[]; named?: boolean; className?: string }): React.JSX.Element | null {
  if (!marks.length) return null
  const first = marks[0]
  return (
    <Tip label={marks.map((one) => `${one.icon ? `${one.icon} ` : ''}${one.title} · ${countdown(one).replace(` to ${one.title}`, ' to go').replace(`${one.title} `, '')}`).join('\n')}>
      <span data-mark-flag className={`inline-flex min-w-0 items-center gap-1 ${className}`} style={{ color: inkOf(first) }}>
        {first.icon ? <span className="text-[0.8em] leading-none">{first.icon}</span> : <FlagTriangleRight className="size-3 shrink-0" fill="currentColor" strokeWidth={2} />}
        {named && <span className="truncate text-[0.6875rem] leading-tight font-medium">{first.title}</span>}
        {marks.length > 1 && <span className="text-[0.625rem] text-muted-foreground tabular-nums">+{num(marks.length - 1)}</span>}
      </span>
    </Tip>
  )
}

/** What a right-click on one mark offers: open what it belongs to, change it, unmark it, its day's page. */
function markMenu(one: Milestone, open: (type: string, id: string) => void, onOpenDay?: (day: string) => void): RowItem[] {
  return [
    { heading: `${one.icon ? `${one.icon} ` : ''}${one.title}` },
    { label: one.exam ? 'Open the tag' : isPoint(one) ? 'Open the goal' : one.note ? 'Open the note' : `Change ${one.title}…`, run: () => openMark(one, open) },
    !one.exam && !!one.note && { label: `Change ${one.title}…`, run: () => void markDay(one.day, one) },
    !one.exam && { label: 'Unmark', run: () => void marks.drop(one.id).then((was) => (chime('away'), toast(`${one.title} is no longer marked`, was ? () => void marks.set(was) : undefined))) },
    onOpenDay && 'separator',
    onOpenDay && { label: "Open the day's page", run: () => onOpenDay(one.day) }
  ]
}

/** What a mark's tip says: its countdown, and what a click on it does. */
const markTip = (one: Milestone): string =>
  `${one.icon ? `${one.icon} ` : ''}${one.title} · ${countdown(one).replace(` to ${one.title}`, ' to go').replace(`${one.title} `, '')}\n${one.exam ? 'Click to open the tag' : isPoint(one) ? 'Click to open its goal' : one.note ? 'Click to open its note' : 'Click to change it'}`

/**
 * One mark on a day as a chip, the way a task's chip is in a calendar: one
 * line with its emoji, clicked to open what it belongs to, right-clicked for
 * its menu. Anything else given (a drag's listeners, a ref) goes on the button.
 */
export function MarkChip({ one, open, onOpenDay, className = '', ...rest }: { one: Milestone; open: (type: string, id: string) => void; onOpenDay?: (day: string) => void; className?: string } & Omit<React.ComponentPropsWithRef<'button'>, 'className'>): React.JSX.Element {
  return (
    <RowMenu items={() => markMenu(one, open, onOpenDay)}>
      <span className="flex min-w-0 max-w-full shrink-0">
        <Tip label={markTip(one)}>
          <button type="button" data-mark-flag={one.id} {...rest} onClick={(event) => (event.stopPropagation(), openMark(one, open))}
            className={`mf-hit relative flex h-5 min-w-0 max-w-full items-center gap-1 rounded-sm px-1 text-left text-control leading-snug font-medium transition-colors hover:bg-accent ${className}`}
            style={{ color: inkOf(one) }}>
            {one.icon ? <span className="shrink-0 text-[0.8em] leading-none">{one.icon}</span> : <FlagTriangleRight className="size-3 shrink-0" fill="currentColor" strokeWidth={2} />}
            <span className="truncate">{one.title}</span>
          </button>
        </Tip>
      </span>
    </RowMenu>
  )
}

/** The mark on a day's page, under its date: each one a chip that opens it to change. */
export function DayMarks({ day, className = 'mt-2' }: { day: string; className?: string }): React.JSX.Element | null {
  const all = useMilestones(day, day)
  if (!all.length) return null
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {all.map((one) => (
        <button key={one.id} type="button" data-day-mark onClick={() => (chime('open'), void markDay(day, one))}
          className="flex h-6 items-center gap-1.5 rounded-full px-2.5 text-control font-medium transition-colors"
          style={{ color: inkOf(one), background: `color-mix(in oklab, ${inkOf(one)} 12%, transparent)` }}>
          {one.icon ? <span className="leading-none">{one.icon}</span> : <FlagTriangleRight className="size-3.5" fill="currentColor" />}
          {one.title}
        </button>
      ))}
    </div>
  )
}

// --- a month or a week as a grid

// Two letters, so Tuesday and Thursday, Saturday and Sunday are never the same mark.
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/**
 * Days in rows of seven, Monday first: a month (with the days before its first
 * left blank) or a week. Each day wears its flag; a click opens a day gone by
 * (or marks one ahead), a right-click marks it.
 *
 * As the month's calendar (`calendar`), each day also says what it held, read
 * by the key under it: a dot for a page written, a tint for reviews done (the
 * more, the deeper), a ring for a marked day, a flag for an exam, and ahead of
 * today, how many cards fall due.
 */
/** A week's number at the start of its row, as the Calendar's month has it. */
function WeekNo({ week }: { week: { key: string; no: number } }): React.JSX.Element {
  return <span data-week-number={week.key} className="flex justify-center bg-background pt-1.5 text-control text-muted-foreground tabular-nums">{week.no}</span>
}

/** What each day gone by caught, for DayGrid's counts: the days it reads and the read, shared with `warmDayGrid`. */
const madeDeps = (days: string[]): string[] => [days[0], days[days.length - 1] < dayKey() ? days[days.length - 1] : dayKey()]
const readMade = (days: string[]) => (): Promise<Recent[]> => {
  const [first, last] = madeDeps(days)
  return first > dayKey() ? Promise.resolve([]) : haligtree.recent(daysBetween(first, last) + 1, noon(last).endOf('day').toISOString())
}
/**
 * The reads a grid of these days holds its page for, made ahead (the Day page warms its week's), so the page they are
 * on is drawn at once when opened: each kept by name, as DayGrid reads them (useLive). Not the Calendar's own marks.
 */
export function warmDayGrid(days: string[]): void {
  warmLive(readMilestones(days[0], days[days.length - 1]), [days[0], days[days.length - 1]], 'milestones')
  warmLive(readMade(days), madeDeps(days), 'day-grid:made')
  warmLive(() => Promise.resolve({ pages: [] as string[], reviews: {} as Record<string, number> }), [false, days[0], days[days.length - 1]], 'day-grid:marks')
  warmLive(() => Promise.resolve([] as number[]), [false, days[days.length - 1] >= dayKey() ? daysBetween(dayKey(), days[days.length - 1]) + 1 : 0], 'day-grid:load')
}

export function DayGrid({ days, onOpenDay, label, calendar = false }: { days: string[]; onOpenDay?: (day: string) => void; label: string; calendar?: boolean }): React.JSX.Element {
  const all = useMilestones(days[0], days[days.length - 1])
  const today = dayKey()
  // Each day's date, name and week worked out once for the month, never per cell on every render (a freeze in the
  // owner's dev app, 26 Nov, stood in `noon` called three times a day as the Month page drew).
  const facts = useMemo(() => days.map((day) => {
    const at = noon(day)
    const monday = at.startOf('week')
    return { date: at.date(), monday: at.day() === 1, name: dayName(at), week: { key: dayKey(monday), no: weekNumber(monday) } }
  }), [days[0], days.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const lead = (noon(days[0]).day() + 6) % 7
  // What you caught on each day gone by (captures and notes, not tasks), counted in its cell: "caught", the word the
  // week's "Caught this week" and its earlier weeks' cards use for the same count (UI pass, 3 Dec), never "kept" beside them.
  const made = useLive(readMade(days), [] as Recent[], madeDeps(days), ['capture', 'item'], 'day-grid:made')
  const kept = new Map<string, number>()
  for (const one of made) if (one.type !== 'task') kept.set(dayKey(one.at), (kept.get(dayKey(one.at)) ?? 0) + 1)
  // The calendar's own marks: pages and reviews on the days gone, cards due on the days ahead.
  const marked = useLive(() => (calendar ? haligtree.dayMarks(days[0], days[days.length - 1]) : Promise.resolve({ pages: [] as string[], reviews: {} as Record<string, number> })),
    { pages: [] as string[], reviews: {} as Record<string, number> }, [calendar, days[0], days[days.length - 1]], undefined, 'day-grid:marks')
  const ahead = days[days.length - 1] >= today ? daysBetween(today, days[days.length - 1]) + 1 : 0
  const load = useLive(() => (calendar && ahead > 0 ? haligtree.reviewLoad(1) : Promise.resolve([] as number[])), [] as number[], [calendar, ahead], NO_TASKS, 'day-grid:load')
  // Its page waits for these (lib/reads-in.tsx): before, each day's "6 kept" and its marks came a beat after the days.
  useReading(unloaded(all) || unloaded(made) || unloaded(marked) || unloaded(load))
  const pages = new Set(marked.pages)
  const most = Math.max(1, ...Object.values(marked.reviews))
  // Each day's mood (main/day-moods.ts), a small dot by its date: the day's own cell, never a second strip of days.
  const moods = useLive(() => call<Mood[]>('mood:span', days[0], days[days.length - 1]), [] as Mood[], [days[0], days[days.length - 1]])
  const moodOn = new Map(moods.map((one) => [one.day, one]))
  // Each day's weather (main/day-sky.ts), drawn small in the corner of a Calendar day: yours, else the first a capture kept.
  const skies = useLive(() => (calendar ? call<DaySky[]>('sky:span', days[0], days[days.length - 1]) : Promise.resolve([] as DaySky[])), [] as DaySky[], [calendar, days[0], days[days.length - 1]], ['capture'])
  const skyOn = new Map(skies.map((one) => [one.day, one]))
  return (
    <div role="grid" aria-label={label} className="select-none">
      {/* A month is the Calendar's month (month-plan.tsx): fine lines, "Wk" and its numbers, "Mon" to "Sun". Two month
          grids, rounded tiles here and lines there, read as two kinds of thing (the user, 23 Nov). */}
      {calendar ? <div className="overflow-hidden rounded-t-xl border bg-border"><MonthNames /></div> : (
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[0.6875rem] text-muted-foreground">
        {WEEKDAYS.map((one, at) => <span key={at}>{one}</span>)}
      </div>
      )}
      <div className={calendar ? `${MONTH_COLS} -mt-px overflow-hidden rounded-b-xl border border-t-0 bg-border` : 'grid grid-cols-7 gap-1'}>
        {calendar && <WeekNo week={facts[0].week} />}
        {Array.from({ length: lead }, (_, at) => <span key={`lead-${at}`} data-day-out={calendar || undefined} className={calendar ? 'bg-background' : undefined} />)}
        {days.map((day, at) => {
          const here = onDay(all, day)
          const now = day === today
          const gone = day < today
          const exams = here.filter((one) => one.exam)
          const own = here.filter((one) => !one.exam)
          const reviews = calendar ? (marked.reviews[day] ?? 0) : 0
          // Cards due, said on today only: a forecast in every cell read as a ledger of debts, and "27 due" beside a task's
          // day left open what was due (3 Dec pass). Today's is the one a person can act on.
          const due = calendar && day === today ? (load[0] ?? 0) : 0
          const page = calendar && pages.has(day)
          const mood = moodOn.get(day)
          const sky = skyOn.get(day)
          // A calendar day: reviews done tint it, a marked day rings it; elsewhere a mark tints it, as before. Every day
          // has its cell, quiet when empty and today's stronger, so the row reads as one even strip: with a box only on
          // the day something was kept, the other days were bare numbers and the row looked broken (the user's "when
          // no box, it looks broken").
          const style: React.CSSProperties | undefined = calendar
            ? {
                // Mixed into the day's own paper, not into nothing: see-through, the grid's dark lines showed through and a
                // reviewed day went near black under its words in Brutal.
                background: reviews ? `color-mix(in oklab, var(--tt-color-text-purple) ${Math.round(6 + (reviews / most) * 16)}%, var(--background))` : undefined,
                // A marked day wears its colour as a wash over the reviews', never a rectangle drawn round it (the rule: no
                // outline round a shaped thing; a red box read as selected, 3 Dec pass). Its name in its ink says which.
                ...(own.length ? { background: `color-mix(in oklab, ${inkOf(own[0])} 16%, var(--background))` } : {})
              }
            : here.length ? { background: `color-mix(in oklab, ${inkOf(here[0])} ${now ? 16 : 9}%, transparent)` } : undefined
          const said = [
            here.length && here.map((one) => one.title).join(', '),
            !calendar && kept.get(day) && `${kept.get(day)} caught`,
            page && 'a page written',
            reviews && `${plural(reviews, 'review')} done`,
            due && `${plural(due, 'card')} due`,
            sky && `${SKY_WORD[sky.sky]}${sky.own ? ', set by you' : ''}`,
            mood && `felt ${MOOD_WORD[mood.mood - 1]}${mood.word ? ` (${mood.word})` : ''}${mood.own ? ', set by you' : ', as ' + (mood.by === 'words' ? 'your Mac' : 'Hal AI') + ' read it'}`
          ].filter(Boolean)
          // Each new week starts with its number, as in the Calendar's month.
          const fact = facts[at]
          const monday = calendar && at > 0 && fact.monday
          return (
            <Fragment key={day}>
            {monday && <WeekNo week={fact.week} />}
            <DayMarkMenu day={day} all={all} onOpenDay={onOpenDay}>
              <button type="button" data-grid-day={day} data-day-in={calendar || undefined} data-page={page || undefined} data-reviews={reviews || undefined} data-due={due || undefined} aria-current={now ? 'date' : undefined}
                aria-label={`${fact.name}${said.length ? `, ${said.join(', ')}` : ''}`}
                onClick={() => (chime('tap'), onOpenDay ? onOpenDay(day) : void markDay(day, here[0]))}
                className={calendar
                  ? 'group/day @container relative flex min-h-16 min-w-0 cursor-pointer flex-col items-start gap-0.5 bg-background p-1.5 text-left transition-colors hover:bg-accent/40'
                  : `@container relative flex min-h-12 min-w-0 flex-col items-start gap-0.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-accent/60 ${now ? 'bg-accent' : 'bg-foreground/[0.04]'}`}
                style={style}>
                {/* A day's quiet words sit on its fill (a marked day's colour, today's wash): the strong quiet ink reads at 4.5:1 on each, where Faded Ink fell to 3.8:1. */}
                <span className={`flex w-full items-baseline gap-1 ${calendar ? '' : 'flex-wrap'}`}>
                  {calendar
                    ? <span data-day-number aria-current={now ? 'date' : undefined} className={dayNumberLook(now, false, false)}>{fact.date}</span>
                    : <span className={`text-xs tabular-nums ${now ? 'font-semibold text-(--mf-accent-words)' : gone ? 'text-(--mf-muted-strong)' : 'text-foreground'}`}>{fact.date}</span>}
                  {/* The day's mood, low to bright, by its date; its words are in the day's label, said on pointing. */}
                  {mood && (
                    <Tip label={`Felt ${MOOD_WORD[mood.mood - 1]}${mood.word ? `, ${mood.word}` : ''}${mood.own ? ' (yours)' : ' (' + (mood.by === 'words' ? 'your Mac’s read' : 'Hal AI’s read') + ')'}`}>
                      <span data-mood-dot={day} data-mood={mood.mood} className="size-[0.4118rem] shrink-0 self-center rounded-full" style={{ background: MOOD_INK[mood.mood - 1] }} />
                    </Tip>
                  )}
                  {/* What was caught, as a dot each (a number past seven), small and tight: "6 caught" in tiny grey type in a
                      row of mostly empty cells read as a table, not a week (3 Dec pass). The words are in its label.
                      Past seven, one dot "×9": a bare "9" beside the date read as a second date ("8 •9  9 •9", 13 Dec).
                      In a narrow window they go under the date, never on over the next day's. */}
                  {!calendar && !!kept.get(day) && (
                    <span data-caught-dots aria-hidden className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-[0.1765rem] self-center">
                      {kept.get(day)! > 7
                        ? <><span className="size-[0.3529rem] rounded-full bg-[var(--tt-brand-color-400)]" /><span className="text-[0.6875rem] text-(--mf-muted-strong) tabular-nums">×{num(kept.get(day)!)}</span></>
                        : Array.from({ length: kept.get(day)! }, (_, n) => <span key={n} className="size-[0.3529rem] rounded-full bg-[var(--tt-brand-color-400)]" />)}
                    </span>
                  )}
                  {due > 0 && <span data-due-count className="ml-auto shrink-0 text-[0.6875rem] text-foreground tabular-nums">{plural(due, 'card')}</span>}
                  {/* The day's weather on the date's own row, after the cards due: laid over the corner, it stood on "5 cards" (the owner, 16 Dec: "ui bug"). */}
                  {calendar && sky && <Tip label={`${SKY_WORD[sky.sky][0].toUpperCase()}${SKY_WORD[sky.sky].slice(1)}${sky.said ? `: ${sky.said}` : ', set by you'}`}><span data-day-weather={sky.sky} className={`grid shrink-0 self-center ${due > 0 ? '' : 'ml-auto'}`}><SkyMark sky={sky.sky} size={14} /></span></Tip>}
                </span>
                {calendar ? (
                  <>
                    {exams.length > 0 && <DayFlags marks={exams} named className="max-w-full" />}
                    {own.length > 0 && <span className="max-w-full truncate text-[0.6875rem] leading-tight font-medium" style={{ color: inkOf(own[0]) }}>{own[0].icon ? `${own[0].icon} ` : ''}{own[0].title}</span>}
                    {page && <span data-page-dot aria-hidden className="absolute bottom-1.5 left-1.5 size-[0.2941rem] rounded-full" style={{ background: 'color-mix(in oklab, var(--foreground) 55%, transparent)' }} />}
                  </>
                ) : <DayFlags marks={here} named className="max-w-full" />}
              </button>
            </DayMarkMenu>
            </Fragment>
          )
        })}
        {/* The last week filled out to its Sunday, so the lines close round it. */}
        {calendar && Array.from({ length: (7 - ((lead + days.length) % 7)) % 7 }, (_, at) => <span key={`tail-${at}`} data-day-out className="bg-background" />)}
      </div>
      {calendar && <CalendarKey weather={skies.length > 0} />}
      {/* The mood dots' key, only once a day here has one. */}
      {moods.length > 0 && (
        <div data-mood-key className="list-ink mt-2 flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
          <span>Mood: low</span>
          {MOOD_INK.map((ink) => <span key={ink} aria-hidden className="size-[0.3529rem] rounded-full" style={{ background: ink }} />)}
          <span>bright, read on this Mac or yours</span>
        </div>
      )}
    </div>
  )
}

/** What the month's marks mean, small, under the days: loose words, so on the word edge, in from the days' box edge. */
function CalendarKey({ weather }: { weather: boolean }): React.JSX.Element {
  const item = 'flex items-center gap-1.5'
  return (
    <div data-month-legend className="list-ink mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.75rem] text-muted-foreground">
      <span className={item}><span aria-hidden className="size-[0.3529rem] rounded-full" style={{ background: 'color-mix(in oklab, var(--foreground) 55%, transparent)' }} />A page written</span>
      <span className={item}><span aria-hidden className="h-3 w-4 rounded-[3px]" style={{ background: 'color-mix(in oklab, var(--tt-color-text-purple) 18%, transparent)' }} />Reviews done</span>
      <span className={item}><span aria-hidden className="h-3 w-4 rounded-[3px]" style={{ background: 'color-mix(in oklab, var(--tt-brand-color-400) 22%, transparent)' }} />A marked day</span>
      <span className={item}><FlagTriangleRight aria-hidden className="size-3 text-(--mf-accent-words)" fill="currentColor" />An exam</span>
      <span className={item}><span aria-hidden className="font-medium text-foreground">N cards</span>Due for review, on today</span>
      {weather && <span className={item}><SkyMark sky="sun" size={12} />The day’s weather, from a capture or set by you</span>}
      <span>Click a day to open it</span>
    </div>
  )
}

// --- the year as strokes

/** A mark's name as it is drawn over its stroke: its icon, then its title. */
const markName = (one: Milestone): string => `${one.icon ? `${one.icon} ` : ''}${one.title}`
/** The height of one line of names over the strokes. */
const NAME_LINE = 16
/**
 * The months told apart the quiet way, as a printed year planner does: a space between two months, an empty place and
 * whatever the card has left over (lib/stroke-places.ts `fit`), and every other month a shade lighter. Twelve filled
 * bars read as tacky (owner, 6 Dec); the hairline a day stays.
 */
const SOFT_INK = {
  gone: 'color-mix(in oklab, var(--foreground) 56%, transparent)',
  ahead: 'color-mix(in oklab, var(--foreground) 11%, transparent)'
} as const
/** The strokes' own height: room for the swell to stand up under the names without touching them. */
const ROOM = LOW + SWELL + 2

/**
 * The year as strokes (time-strokes.tsx): a hairline a day, January at the
 * left. The days gone in solid ink, the days ahead faint, today a taller
 * stroke in the accent, and each marked day a taller stroke in its own colour
 * reaching up to its name, which never sits on another name or runs past the
 * chart; a name with no room is said under the year. The months are named
 * under their first strokes, a little apart from each other, every other one
 * a shade lighter. A window too narrow for the whole year draws it in two,
 * three or four bands of months, never squeezing a day. Pointed at, a day
 * says which it is; clicked, it opens or is marked; right-clicked, it can be marked.
 */
/** A year's months as the Journal's Year knows them: each one's story, and the way into its page. */
export type YearMonths = { said: Record<string, { season?: string }>; onOpen: (month: string) => void }

export function YearMarks({ year, onOpenDay, months }: { year: string; onOpenDay?: (day: string) => void; /** Given, each month's word under the strokes opens its page and says its name (the Journal's Year). */ months?: YearMonths }): React.JSX.Element {
  const all = useMilestones(`${year}-01-01`, `${year}-12-31`)
  useReading(unloaded(all))
  const box = useRef<HTMLDivElement>(null)
  // The card's width, and the whole screen pixels in it the strokes are laid on (time-strokes.tsx useStrokeRoom).
  const { width: w, room } = useStrokeRoom(box, true)
  // Where the pointer is: which band of the year, and how far along it in px from its left edge. The day pointed at is
  // read from this every time the year is drawn: a pinch or a swipe along moves the days under a pointer that has not
  // moved, and the line under the strokes stayed with the day pointed at before (12 Nov; a book's page strip the same).
  const [aim, setAim] = useState<{ band: number; px: number } | null>(null)
  const [aimed, setAimed] = useState<string>(`${year}-01-01`)
  const start = dayjs(`${year}-01-01`).hour(12)
  const days = start.endOf('year').diff(start.startOf('day'), 'day') + 1
  const today = dayKey()
  const at = today.startsWith(year) ? daysBetween(`${year}-01-01`, today) : today < year ? -1 : days
  // Each day's words worked out once a year, not on every frame of a pinch.
  const said = useMemo(() => Array.from({ length: 366 }, (_, d) => {
    const one = dayjs(`${year}-01-01`).hour(12).add(d, 'day')
    return { key: dayKey(one), month: one.month(), monday: one.day() === 1, date: one.format('D'), name: one.format('ddd D MMM') }
  }), [year])
  const dayAt = (d: number): string => said[d]?.key ?? dayKey(start.add(d, 'day'))
  const indexOf = (day: string): number => daysBetween(`${year}-01-01`, day)
  // Where each month starts, worked out once a year: every stroke asks.
  const starts = useMemo(() => Array.from({ length: 13 }, (_, m) => (m >= 12 ? days : daysBetween(`${year}-01-01`, dayKey(dayjs(`${year}-01-01`).hour(12).add(m, 'month').startOf('month'))))), [year, days])
  const monthStart = (m: number): number => starts[Math.min(12, m)]
  const monthOf = (d: number): number => said[d]?.month ?? 11
  // The whole year in one band when it fits, else two, three or four bands of whole months. Where each day of a band
  // stands is its `rest` row (lib/stroke-places.ts): whole screen pixels, one pitch for every band, the card's remainder
  // between the months.
  const scale = useScreenScale()
  const bands = bandsOf(Array.from({ length: 12 }, (_, m) => monthStart(m + 1) - monthStart(m)), room, scale).reduce<{ from: number; to: number; firstMonth: number; months: number; rest: Places }[]>((sofar, rest) => {
    const firstMonth = sofar.reduce((sum, one) => sum + one.months, 0)
    return [...sofar, { from: monthStart(firstMonth), to: monthStart(firstMonth + rest.groups.length), firstMonth, months: rest.groups.length, rest }]
  }, [])
  type Band = (typeof bands)[number]
  const sorted = [...all].sort((a, b) => a.day.localeCompare(b.day))
  const markOn = new Map<number, Milestone>()
  for (const one of sorted) if (!markOn.has(indexOf(one.day))) markOn.set(indexOf(one.day), one)
  // Each band's names over its marked strokes, on up to three lines; the rest are said under the year.
  const placed = bands.map((band) => {
    const marks = [...markOn.entries()].filter(([d]) => d >= band.from && d < band.to).map(([d, one]) => ({ one, d, x: band.rest.x(d - band.from), w: textWidth(markName(one), 11, 500) + 2 }))
    // Names may run on past the band's last day, up to the chart's own edge.
    return placeNames(marks, Math.max(band.rest.width, w), 3)
  })
  const named = new Set(placed.flat().filter((one) => one.row !== null).map((one) => one.one.id))
  // Pinched, the year spreads wider inside its card (year-zoom.ts); each band keeps the room it has at the whole year.
  const clipOf = (band: Band): number => Math.max(band.rest.width, w)
  const { view, whole } = useYearZoom(box, bands.map((band) => ({ base: band.rest.step, wide: (z: number) => zoomed(band.rest, z).width, clip: clipOf(band), scale })))
  const pinched = view.z > 1.001
  const calm = useStill()
  useSwell(box, () => bands[0]?.rest.step ?? 2)
  // The day under the pointer, asked of the row as it is drawn; in the space between two months, the nearer month's day.
  const hover = ((): number | null => {
    const band = aim ? bands[aim.band] : undefined
    if (!aim || !band) return null
    const place = zoomed(band.rest, view.z).at(aim.px + (view.pans[aim.band] ?? 0))
    return place === null ? null : band.from + place
  })()
  // The marked day the pointer is on, or within two days of: a stroke is a pixel or two wide, too thin to land on.
  const near = hover === null ? null : [0, -1, 1, -2, 2].map((by) => markOn.get(hover + by)).find(Boolean) ?? null
  // The day the tip names: the one pointed at, or, once the pointer leaves, the last one, so the tip fades out saying it.
  const [tip, setTip] = useState<{ day: number; band: number; near: typeof near } | null>(null)
  if (hover !== null && aim && (tip?.day !== hover || tip.band !== aim.band || tip.near !== near)) setTip({ day: hover, band: aim.band, near })
  const gone = Math.max(0, Math.min(days, at))
  const open = (): void => {
    if (hover === null) return
    const day = dayAt(hover)
    const one = markOn.get(hover) ?? onDay(all, day)[0]
    chime('tap')
    if (one) void markDay(one.day, one)
    else if (onOpenDay) onOpenDay(day)
    else void markDay(day)
  }
  return (
    <DayMarkMenu day={aimed} all={all} onOpenDay={onOpenDay}>
      <figure data-year-marks aria-label={`${year}, with ${num(all.length)} marked ${all.length === 1 ? 'day' : 'days'}`} className="mf-chart relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2"
        onContextMenuCapture={() => setAimed(dayAt(hover ?? Math.max(0, Math.min(days - 1, at))))}>
        <p data-year-marks-said className="text-control font-medium text-foreground tabular-nums">
          {at < 0 ? `${year} is ahead` : at >= days ? `${year} is gone` : `Day ${num(at + 1)} of ${num(days)}`}{all.length ? `, ${plural(all.length, 'day', 'days')} marked` : ''}{pinched && <span data-year-zoom-hint className="font-normal text-muted-foreground"> · Esc or a double-click for the whole year</span>}
        </p>
        <StrokeRule>Each stroke is a day, dark once gone; a tall coloured one is a day you marked</StrokeRule>
        <div ref={box} data-swipe-own data-year-zoom={Math.round(view.z * 100) / 100} className="grid w-full min-w-0 gap-3" onDoubleClick={whole}>
          {bands.map((band, b) => {
            const row = zoomed(band.rest, view.z)
            const step = row.step
            const width = row.width
            const xOf = (d: number): number => row.x(d - band.from)
            const clip = clipOf(band)
            const pan = view.pans[b] ?? 0
            // The lines of names are kept from the whole year, so a pinch never moves the page under it.
            const lines = Math.max(0, ...placed[b].map((one) => (one.row ?? -1) + 1))
            const names = pinched
              ? placeNames(placed[b].map(({ one, d, w: wide }) => ({ one, d, x: xOf(d), w: wide })), Math.max(width, clip), Math.max(1, lines))
              : placed[b]
            const rowOf = new Map(names.map((one) => [one.d, one.row]))
            // Detail by level, as there is room: the months, then each week's Monday, then every day by name.
            const weeks = shown(step, 6, 9)
            const daily = shown(step, 60, 76)
            // A plain day's ink: dark once gone, faint ahead, every other month a shade lighter so the months part.
            const plainInk = (d: number): string => (monthOf(d) % 2 ? (d < at ? SOFT_INK.gone : SOFT_INK.ahead) : d < at ? STROKE_INK.gone : STROKE_INK.ahead)
            const ticks = [
              // The months as words in the axis, unless each is its own way in, in the row of months under the strokes.
              ...(months ? [] : Array.from({ length: band.months }, (_, m) => ({ x: xOf(monthStart(band.firstMonth + m)), text: start.add(band.firstMonth + m, 'month').format('MMM'), rank: 0 }))),
              ...(weeks > 0 ? said.slice(band.from, band.to).flatMap((day, i) => (day.monday ? [{ x: xOf(band.from + i), text: day.date, rank: 1, fade: weeks }] : [])) : [])
            ]
            const sight = { from: pan - 90, to: pan + clip + 10 }
            const dayTicks = daily > 0 ? said.slice(band.from, band.to).flatMap((day, i) => { const x = xOf(band.from + i); return x >= sight.from && x <= sight.to ? [{ x, text: day.name }] : [] }) : []
            return (
              <div key={band.from} data-year-band={b} data-zoom-band={b} className="relative" style={{ width: clip }}>
                <div data-year-clip data-zoom-clip className="overflow-hidden pb-0.5 [contain:layout_paint]" style={{ width: clip }}>
                  <div data-year-track data-year-pan={pan} style={{ width: clip }}>
                    {lines > 0 && (
                      <div data-year-names className="relative" style={{ height: lines * NAME_LINE, width, transform: pan ? `translateX(${-pan}px)` : undefined }}>
                        {names.filter((one) => one.row !== null).map(({ one, row, left, d }) => (
                          // Quiet until its stroke is pointed at, or the year is spread wide enough to read them: the year reads first.
                          <span key={one.id} data-mark-label data-mark-day={dayAt(d)} data-mark-lit={near?.id === one.id || undefined} className="absolute text-[0.6471rem] leading-4 font-medium whitespace-nowrap transition-opacity duration-150"
                            style={{ left, top: (lines - 1 - (row ?? 0)) * NAME_LINE, color: inkOf(one) }}>{markName(one)}</span>
                        ))}
                      </div>
                    )}
                    <Strokes row={row} shift={pan} view={clip} height={ROOM} role="img" aria-label={b === 0 ? `${num(gone)} of ${num(days)} days gone` : undefined} className="cursor-pointer"
                      ink={(i) => { const d = band.from + i; const one = markOn.get(d); return one ? inkOf(one) : d === at ? STROKE_INK.here : plainInk(d) }}
                      // A marked stroke reaches up past the swell's room to its name; with no swell, the pointed-at stroke stands up.
                      tall={(i) => { const d = band.from + i; const line = rowOf.get(d); return line !== undefined ? (line === null ? true : line * NAME_LINE + NAME_LINE / 2 + ROOM - TALL) : d === at || (calm && hover === d) }}
                      attrs={(i) => { const d = band.from + i; const one = markOn.get(d); return { 'data-year-day': dayAt(d), 'data-year-marked': one?.title, 'data-stroke-mark': one ? dayAt(d) : undefined } }}
                      onPointerMove={(event) => { const px = event.clientX - event.currentTarget.getBoundingClientRect().left; setAim((was) => (was && was.band === b && was.px === px ? was : { band: b, px })) }} onPointerLeave={() => setAim(null)} onClick={open} />
                    {months && <MonthWays year={year} first={band.firstMonth} count={band.months} xOf={(m) => xOf(monthStart(m))} endOf={(m) => xOf(monthStart(m + 1) - 1) + row.wide} width={width} pan={pan} months={months} />}
                    {/* With the months their own row, the axis is only the weeks' and days' words as a pinch spreads the year: it grows in under them. */}
                    {months ? (
                      <Grows>
                        {(weeks > 0 || daily > 0) && (
                          <div data-year-months className="relative" style={{ width, transform: pan ? `translateX(${-pan}px)` : undefined }}>
                            <StrokeAxis ticks={daily < 1 ? ticks : []} width={width} from={sight.from} to={sight.to} style={daily ? { opacity: 1 - daily } : undefined} />
                            {daily > 0 && <StrokeAxis ticks={dayTicks} width={width} className="!absolute inset-x-0 top-0" style={{ opacity: daily }} />}
                          </div>
                        )}
                      </Grows>
                    ) : (
                      <div data-year-months className="relative" style={{ width, transform: pan ? `translateX(${-pan}px)` : undefined }}>
                        <StrokeAxis ticks={daily < 1 ? ticks : []} width={width} from={sight.from} to={sight.to} style={daily ? { opacity: 1 - daily } : undefined} />
                        {daily > 0 && <StrokeAxis ticks={dayTicks} width={width} className="!absolute inset-x-0 top-0" style={{ opacity: daily }} />}
                      </div>
                    )}
                  </div>
                </div>
                {tip !== null && tip.band === b && (
                  <StrokeTip glide shown={hover !== null} x={xOf(tip.day) - pan} width={clip}>
                    <span className="font-medium">{dayMonth(`${dayAt(tip.day)}T12:00`)}</span>
                    <span className="text-muted-foreground"> · {tip.near ? markName(tip.near) : onOpenDay ? 'click for its page' : 'click to mark it'}</span>
                  </StrokeTip>
                )}
              </div>
            )
          })}
          {/* The marks with no room over their strokes, named here, in date order: none is left to a hover alone. */}
          {all.length > named.size && (
            <p data-year-also className="flex flex-wrap gap-x-3 gap-y-0.5 text-[0.6471rem] leading-4 text-muted-foreground">
              <span>Also marked:</span>
              {sorted.filter((one) => !named.has(one.id)).map((one) => (
                <span key={one.id} data-mark-label className="font-medium whitespace-nowrap" style={{ color: inkOf(one) }}>{markName(one)} <span className="font-normal text-muted-foreground">{dayMonth(`${one.day}T12:00`)}</span></span>
              ))}
            </p>
          )}
        </div>
      </figure>
    </DayMarkMenu>
  )
}

/**
 * A band's months under its strokes, each the way into its page: its word at its first stroke, and under it the name
 * the person gave it ("The month of the move"), whole while the row has room for it: it runs on under the months after it
 * that have no name of their own, and a name with no such room (the year's last months) ends at its month's end and
 * starts under the month before, when that one has none. Cut to its own month it read "The mo…" under December with an
 * empty row beside it. The whole of it is in the tip either way. The month you
 * are in stands apart: a step larger, in full ink, the accent's dot, and "Name it" while it has no name. Months not
 * come yet are words only. This row took the place of a list of twelve rows under the year that said each month again.
 */
function MonthWays({ year, first, count, xOf, endOf, width, pan, months }: {
  year: string; first: number; count: number; xOf: (m: number) => number; endOf: (m: number) => number; width: number; pan: number; months: YearMonths
}): React.JSX.Element {
  const thisMonth = dayjs().format('YYYY-MM')
  const keyOf = (m: number): string => `${year}-${String(m + 1).padStart(2, '0')}`
  /** Whether a month's second line is taken: by its name, or by "Name it" on the month you are in. */
  const lineTaken = (m: number): boolean => keyOf(m) <= thisMonth && (!!months.said[keyOf(m)]?.season || keyOf(m) === thisMonth)
  return (
    <div data-year-month-row className="relative mt-1 h-9" style={{ width, transform: pan ? `translateX(${-pan}px)` : undefined }}>
      {Array.from({ length: count }, (_, k) => {
        const m = first + k
        const month = `${year}-${String(m + 1).padStart(2, '0')}`
        const left = xOf(m)
        const room = Math.max(24, endOf(m) - left)
        const full = dayjs(`${month}-01`).format('MMMM')
        const short = dayjs(`${month}-01`).format('MMM')
        const said = months.said[month]
        const now = month === thisMonth
        // The name's room: on to the next month whose second line is taken, else to the row's end.
        let next = m + 1
        while (next < first + count && !lineTaken(next)) next++
        const onward = (next < first + count ? xOf(next) - 8 : width) - left
        const back = onward < 110 && m > first && !lineTaken(m - 1)
        // Back as far as the months before it have no name of their own: one month back was 2px short of "The month of the move".
        let free = m - 1
        while (back && free > first && !lineTaken(free - 1)) free--
        const nameRoom: React.CSSProperties = back ? { right: 0, maxWidth: endOf(m) - xOf(free), textAlign: 'right' } : { left: 0, maxWidth: Math.max(room, onward) }
        if (month > thisMonth) {
          return <span key={month} data-year-month={month} data-year-month-ahead className="absolute top-0 text-[0.6471rem] leading-4 text-muted-foreground" style={{ left }}>{short}</span>
        }
        const tip = `${said?.season ? `${full}: ${said.season}` : now ? `${full}: open it to give it a name` : `Open ${full}'s page`}`
        return (
          <Tip key={month} label={tip}>
            <button type="button" data-year-month={month} data-year-month-named={said?.season ? '' : undefined} aria-current={now ? 'date' : undefined}
              onClick={() => months.onOpen(month)}
              className="group/month absolute top-0 flex h-9 cursor-pointer flex-col items-start rounded-sm text-left outline-none transition-colors duration-150 focus-visible:bg-accent/60"
              style={{ left, width: room }}>
              <span className={`flex items-center gap-1 leading-4 transition-colors duration-150 group-hover/month:text-foreground ${now ? 'text-meta font-medium text-foreground' : 'text-[0.6471rem] text-muted-foreground'}`}>
                {short}
                {now && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[var(--tt-brand-color-400)]" />}
              </span>
              {said?.season
                ? <span data-year-month-name className="absolute top-4 block truncate text-meta text-foreground/85 transition-colors duration-150 group-hover/month:text-foreground" style={nameRoom}>{said.season}</span>
                : now && <span className="block text-meta text-muted-foreground transition-colors duration-150 group-hover/month:text-foreground">Name it</span>}
            </button>
          </Tip>
        )
      })}
    </div>
  )
}

// --- the countdown

/** The next marked day, counted down: "3 days to Exam", a click to change it. Nothing when none is ahead. */
export function NextMark({ className = '', withinDays = 365 }: { className?: string; withinDays?: number }): React.JSX.Element | null {
  const today = dayKey()
  const all = useMilestones(today, dayKey(noon(today).add(withinDays, 'day')))
  const next = nextOf(all, today)
  useReading(unloaded(all))
  if (!next) return null
  return (
    <button type="button" data-next-mark onClick={() => (chime('open'), void markDay(next.day, next))}
      className={`group/mark flex min-w-0 items-center gap-2 rounded-md text-left text-control transition-colors ${className}`}>
      <span className="grid size-[1.125rem] shrink-0 place-items-center" style={{ color: inkOf(next) }}>
        {next.icon ? <span className="text-[0.9rem] leading-none">{next.icon}</span> : <FlagTriangleRight className="size-4" fill="currentColor" />}
      </span>
      <span className="min-w-0 truncate">
        <span className="font-semibold text-foreground underline-offset-4 group-hover/mark:underline group-hover/mark:decoration-foreground/30">{countdown(next, today)}</span>
        <span className="text-muted-foreground"> · {dayName(noon(next.day))}</span>
      </span>
    </button>
  )
}
