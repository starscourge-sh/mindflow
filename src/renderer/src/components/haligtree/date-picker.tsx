import { chime } from '@/lib/sound'
import { detent } from '@/lib/haptics'
import { clock } from '@/lib/clock'
import { useMemo, useState, type ReactNode } from 'react'
import { datesIn } from '../../../../main/task-words'
import { CalendarArrowUp, CalendarDays, CalendarRange, CalendarX2, Clock, Cloud, Sun, Sunrise } from 'lucide-react'

import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { ISLAND, Island, Tip } from './ui'
import { cn } from '@/lib/cn'
import { Chips } from './display'
import { TimeField } from './time-field'
import { dayMonth, dayjs } from '../../../../main/dates'
import { spanWords } from '@/lib/tasks'

/** What it holds, worked out only when it is drawn: inside a closed popover, never. */
function Later({ children }: { children: () => ReactNode }): ReactNode {
  return children()
}

/** A day said in words, "in 3 months" or "next friday", or null; "3 months" alone means from now. */
const said = (words: string): Date | null =>
  words.trim() ? (datesIn(/^\d+ \w+$/.test(words.trim()) ? `in ${words}` : words)[0]?.date ?? null) : null

/** The month at a menu's size (the owner, 9 Dec: "padding and spacing is maybe excessive"): days at a menu row's height, weeks a hair apart, the caption close over them. */
const CALENDAR_TIGHT = 'p-0 [--cell-size:1.75rem] [&_.rdp-month]:gap-1.5 [&_.rdp-week]:mt-0.5'

/**
 * A date, picked from shadcn's calendar in a popover rather than the
 * system's own picker, which ignores the theme. With `time`, a time under
 * it. The value goes in and out as an ISO string, or null for none. With
 * `suggest`, it can be said in words too, and those ways are offered first.
 */
export function DatePicker({ value, onChange, time = false, allDay = false, placeholder = 'Pick a date', suggest, children, lead, className = '', startOpen = false, chip = false, quick = false, later, beside = false, tip, span, place, onClose }: {
  value: string | null
  /** `timed`: the time was set, so the day now has an hour (no longer all day). */
  onChange: (iso: string | null, timed?: boolean) => void
  time?: boolean
  /** A day with no hour yet: no time is shown until one is set. */
  allDay?: boolean
  placeholder?: string
  /** Ways to say a day, each shown with the date it lands on: "in 3 months". */
  suggest?: string[]
  /** What the button shows in place of the date, if anything. */
  children?: ReactNode
  /** A quiet word before the date saying what it is ("Caught"). */
  lead?: string
  className?: string
  /** Open as it first shows: "Pick a date…" from a menu lands here with the calendar up. */
  startOpen?: boolean
  /**
   * The children are a date shown inside something else (a task row, a card
   * you drag): pressable in place, with only `className` for its look, and a
   * press never reaches what it sits in.
   */
  chip?: boolean
  /** Today, Tomorrow, Next week and No date on top, one press each. */
  quick?: boolean
  /** With `quick`: no day yet, one of the later lists (This month, Maybe…), two by two under the moves; `on` is lit. */
  later?: { label: string; on: boolean; pick: () => void }[]
  /** Opened beside the field, not under it: in a side column the window's whole height is free there, so the picker
   *  shows whole and never scrolls (the owner, 6 Dec: "would apple be happy with a scrollable date select...?"). */
  beside?: boolean
  /** Said on hover, over the date. */
  tip?: ReactNode
  /** A task's days (item 307): from its day to `last` ("2026-12-11", or null for one day), picked on the calendar itself:
   *  "Several days", then the first day and the last (the owner, 4 Dec: "this should not be this complicated"). */
  span?: { last: string | null; onLast: (day: string | null, first?: string) => void; /** Offered as one quiet row once the days run past two weeks. */ goal?: () => void }
  /** No button of its own: open at once, stood beside this place (picker-at.tsx `placeFor`), as "More…" in a task's
   *  menu asks for it on the row (the owner, 6 Dec: it opened the task and its calendar flashed). Gone once shut. */
  place?: DOMRect
  onClose?: () => void
}): React.JSX.Element {
  const [open, setOpen] = useState(startOpen || !!place)
  const placed = useMemo(() => (place ? { current: { getBoundingClientRect: () => place } } : null), [place])
  // Shut by a choice or a press away: a picker stood at a place (`place`) is gone with it.
  const close = (): void => (setOpen(false), onClose?.())
  const [words, setWords] = useState('')
  // With words to say when, they and the month are two tabs of one small panel: side by side they took twice the room.
  const [pane, setPane] = useState<'say' | 'day'>('say')
  // Several days, as Apple Calendar and Fantastical do it: press on the first day and drag to the last (or ⇧-click the
  // last), the days between filling in. A plain click is one day. No mode to switch (the owner, 4 Dec: "still overcomplicated").
  const [picking, setPicking] = useState<Date | null>(null)
  // shadcn's range calendar: the first click is the day (saved at once), a second click on a later day stretches it there.
  const [anchor, setAnchor] = useState<Date | null>(null)
  const typed = said(words)
  const date = value ? new Date(value) : undefined
  const hhmm24 = date ? dayjs(date).format('HH:mm') : '09:00'
  const at = (day: Date, hhmm = hhmm24): string => {
    const [hours, minutes] = hhmm.split(':').map(Number)
    return dayjs(day).startOf('day').hour(time ? hours : 12).minute(time ? minutes : 0).toISOString()
  }
  // A last day on or before the first is one day, as lib/tasks.ts spanOf reads it: never "11 to 11 Dec".
  const last = span?.last && date && dayjs(span.last).isAfter(date, 'day') ? dayjs(span.last).toDate() : undefined
  const shown = date ? (last ? spanWords(date, last) : `${dayMonth(date)}${time && !allDay ? `, ${clock(date)}` : ''}`) : placeholder
  const key = (day: Date): string => dayjs(day).format('YYYY-MM-DD')
  /** More than 14 days, the first and last counted: bigger than a task, so a goal is offered. */
  const longer = (first: Date, end: Date): boolean => dayjs(end).startOf('day').diff(dayjs(first).startOf('day'), 'day') + 1 > 14
  const [over, setOver] = useState<Date | null>(null)
  const dayAt = (target: EventTarget | null): Date | null => {
    const iso = (target as HTMLElement | null)?.closest?.('td[data-day]')?.getAttribute('data-day')
    return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dayjs(iso).toDate() : null
  }
  // One day: the day picked, and a task that ran over days runs over one again.
  const pickOne = (day: Date): void => {
    chime('tap')
    setAnchor(day)
    // One save, never two: the day's own save moved the old days along with it (9 to 11 Dec after a click on the 9th).
    // Left open, for a second click to stretch it over days.
    if (span?.last) return span.onLast(null, key(day))
    onChange(at(day))
  }
  const pickDays = (from: Date, to: Date): void => {
    const [first, end] = from <= to ? [from, to] : [to, from]
    if (key(first) === key(end)) return pickOne(first)
    span?.onLast(key(end), key(first))
    setAnchor(null)
    // Past two weeks with a goal to offer: left open, so "Make it a goal" is seen under the month.
    if (!(span?.goal && longer(first, end))) close()
  }
  const range = !picking && anchor && over && over > anchor ? { from: anchor, to: over } : picking ? { from: over && over < picking ? over : picking, to: over && over > picking ? over : picking } : date ? { from: date, to: last ?? date } : undefined
  // The quick moves as the task menu's tiles: the days, Maybe and No date first; the later lists under them.
  type Tile = { word: string; icon: React.ReactNode; on: boolean; run: () => void; tip?: string; off?: boolean; /** Sounds its own move. */ later?: boolean }
  const onDay = (days: number): boolean => !!date && !last && dayjs(date).isSame(dayjs().add(days, 'day'), 'day')
  const later_ = (word: string): NonNullable<typeof later>[number] | undefined => later?.find((one) => one.label === word)
  const maybe = later_('Maybe')
  const days: Tile[] = !quick ? [] : [
    { word: 'Today', icon: <Sun className="size-4" style={{ color: 'var(--tt-color-text-green)' }} />, on: onDay(0), run: () => onChange(at(dayjs().toDate())), tip: dayjs().format('ddd D MMM') },
    { word: 'Tomorrow', icon: <Sunrise className="size-4" style={{ color: 'var(--tt-color-text-orange)' }} />, on: onDay(1), run: () => onChange(at(dayjs().add(1, 'day').toDate())), tip: dayjs().add(1, 'day').format('ddd D MMM') },
    { word: 'Next week', icon: <CalendarArrowUp className="size-4" style={{ color: 'var(--tt-color-text-purple)' }} />, on: onDay(7), run: () => onChange(at(dayjs().add(7, 'day').toDate())), tip: dayjs().add(7, 'day').format('ddd D MMM') },
  ]
  const tiles: Tile[] = !quick ? [] : [
    ...days,
    ...(later ?? []).filter((one) => one !== maybe).map((one) => ({ word: one.label, icon: <CalendarRange className="size-4 text-muted-foreground" />, on: one.on, run: one.pick, later: true })),
    ...(maybe ? [{ word: 'Maybe', icon: <Cloud className="size-4" style={{ color: 'var(--tt-color-text-blue)' }} />, on: maybe.on, run: maybe.pick, later: true }] : []),
    // Kept in its place with no day to clear, quiet and not pressable, so the grid never loses a cell.
    { word: 'No date', icon: <CalendarX2 className="size-4 text-muted-foreground" />, on: false, off: !value, run: () => onChange(null) }
  ]
  return (
    <Popover open={open} onOpenChange={(next) => (chip && next && chime('open'), setAnchor(null), setOver(null), next ? setOpen(true) : close())}>
      {placed ? <PopoverAnchor virtualRef={placed} /> : chip ? (
        <Tip label={open ? '' : tip ?? ''}>
          <PopoverTrigger asChild>
            {/* A span, not a button: it sits inside rows that are buttons. Held to itself, so the row never opens or starts a drag under it. */}
            <span role="button" tabIndex={0} aria-label={typeof tip === 'string' ? tip : 'Change the date'} data-date-chip
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                event.stopPropagation()
                if (!open) chime('open')
                setOpen(!open)
              }}
              // Merged, so a caller's own look (a button among buttons) wins over the chip's in-line spacing and fill (24 Nov).
              className={cn('-mx-1 -my-1 cursor-pointer rounded px-1 py-1 transition-colors hover:bg-accent/70 data-[state=open]:bg-accent', className)}>
              {children}
            </span>
          </PopoverTrigger>
        </Tip>
      ) : (
      <PopoverTrigger asChild>
        {/* A caller's own look wins where it says otherwise (a popover's panel field). */}
        <button type="button" data-date-picker className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-control hover:bg-accent hover:text-foreground', !date && 'text-muted-foreground', className)}>
          {children ?? (
            <>
              <CalendarDays className="size-4 shrink-0" />
              <span className="truncate">{lead && <span className="mr-1.5 text-muted-foreground">{lead}</span>}{shown}</span>
            </>
          )}
        </button>
      </PopoverTrigger>
      )}
      {/* The day and the time each an island, the way Settings groups its rows. */}
      <PopoverContent align="start" {...(place ? {
        // Beside the row, as every picker asked from a menu stands (picker-at.tsx `PickerAt`); the menu handing its keys
        // back to the row as it shuts is no leaving.
        side: 'right' as const, sideOffset: 10, onFocusOutside: (event: Event) => event.preventDefault(), onCloseAutoFocus: (event: Event) => event.preventDefault()
      } : beside ? { side: 'left' as const, align: 'center' as const, sideOffset: 10 } : {})} onOpenAutoFocus={(event) => { if (quick) return void event.preventDefault(); if (!suggest) return; event.preventDefault(); (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>('input[aria-label="When, in words"]')?.focus() }} className="w-auto max-h-[var(--radix-popover-content-available-height)] gap-0 overflow-y-auto overscroll-contain p-1.5" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
        {quick && (
          // The usual moves first, one press each, the way Todoist puts them over its calendar: chips in labelled islands,
          // as every menu here groups its rows and as "Time" sits below (the owner, 6 Dec: loose rows looked first draft).
          // Each chip's tip says the day it lands on.
          // The task menu's own "When" island (row-menu.tsx `swatches`): each move a tile, its mark over its word, the one
          // it is on lit; Maybe and No date beside the days, the later lists a row under them, one island, as narrow as
          // the month (the owner, 6 Dec: "no date and maybe can be grouped together").
          <div data-quick-moves role="group" aria-label={lead ?? 'When'} className="mb-1">
            <p className="px-2 pt-0 pb-0.5 text-meta font-semibold text-muted-foreground">{lead ?? 'When'}</p>
            <div className={cn(ISLAND, 'divide-y-0 rounded-sm p-0.5')}>
              {/* One even grid, four across, in time order: the days, the later lists, then Maybe and No date side by side. */}
              {/* Each column as wide as the longest word needs, never cut ("Tomorr…", work list 118); the panel grows to hold them. */}
              <div className="grid grid-cols-[repeat(4,minmax(max-content,1fr))] gap-0.5">
                {tiles.map((one) => (
                  <Tip key={one.word} label={one.tip ?? ''}>
                    <button type="button" aria-label={one.word} aria-pressed={one.on} disabled={one.off} onClick={() => { if (!one.later) chime('tap'); one.run(); close() }}
                      className={cn('flex h-9 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-1 transition-colors hover:bg-accent focus-visible:bg-accent disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent', one.on && 'bg-accent')}>
                      {one.icon}
                      <span className={cn('text-[0.65rem] leading-none whitespace-nowrap', one.on ? 'font-medium text-foreground' : 'text-muted-foreground')}>{one.word}</span>
                    </button>
                  </Tip>
                ))}
              </div>
            </div>
          </div>
        )}
        {suggest && <Chips className="mb-2" options={[{ id: 'say', label: 'Say when' }, { id: 'day', label: 'Pick a day' }]} on={(id) => id === pane} pick={(id) => (chime('tap'), setPane(id as 'say' | 'day'))} />}
        {/* Both drawn in one cell, the other one hidden: the panel keeps the taller one's height, so the tabs never move under the pointer. */}
        <div data-when-panes className={suggest ? 'grid w-56 [&>*]:col-start-1 [&>*]:row-start-1' : 'contents'}>
        {suggest && (
          // Linear's way: say when, or take one of a few, each with the day it lands on.
          <Island compact className={pane === 'say' ? undefined : 'invisible'}>
            <input
              autoFocus
              value={words}
              onChange={(event) => setWords(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || !typed) return
                chime('tap')
                onChange(at(typed))
                setWords('')
                close()
              }}
              placeholder="Try: in 3 months, next friday…"
              aria-label="When, in words"
              className="w-full bg-transparent px-2.5 py-1.5 text-control outline-none placeholder:text-muted-foreground"
            />
            {/* Worked out only once it is open: read from the words on every draw of a closed picker, they held up the page it is on. */}
            <Later>{() => (words.trim() ? (typed ? [[words.trim(), typed] as const] : []) : suggest.flatMap((one) => { const day = said(one); return day ? [[one, day] as const] : [] })).map(([label, day]) => (
              <button key={label} type="button" onClick={() => { chime('tap'); onChange(at(day)); setWords(''); close() }}
                className="flex w-full items-center justify-between gap-4 rounded-md px-2.5 py-1.5 text-left text-control hover:bg-accent">
                <span className="first-letter:uppercase">{label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{dayMonth(day)}</span>
              </button>
            ))}</Later>
            {words.trim() && !typed && <p className="px-2.5 py-1.5 text-xs text-muted-foreground">No day in that yet</p>}
          </Island>
        )}
        {/* The month straight in the popover, as shadcn's calendar is: no box in a box, no heading over it (the owner, 4 Dec:
            "use the above"). */}
        <div className={suggest ? `!mt-0 flex justify-center ${pane === 'day' ? '' : 'invisible'}` : 'flex justify-center px-0.5 pt-0.5'}>
        {span ? (
          // Pressed on a day and let go on another: those days. Let go on the same day: that day.
          <div data-span-calendar
            onPointerDown={(event) => { const day = dayAt(event.target); if (day && event.button === 0 && !event.shiftKey) (setPicking(day), setOver(day)) }}
            onPointerOver={(event) => {
              if (!picking && !anchor) return
              const day = dayAt(event.target)
              if (!day || key(day) === (over && key(over))) return
              setOver(day)
              if (picking) (chime('tick'), detent())
            }}
            onPointerUp={(event) => {
              const day = dayAt(event.target)
              if (event.shiftKey && day && date) return pickDays(date, day)
              const from = picking
              setPicking(null)
              if (!from || !day) return
              // Dragged: those days. A click: a later day after a first click stretches to it; otherwise it is the day.
              if (key(from) !== key(day)) return pickDays(from, day)
              if (anchor && day > anchor) return pickDays(anchor, day)
              pickOne(day)
            }}
            onPointerLeave={() => setOver(picking)}>
            <Calendar
              className={CALENDAR_TIGHT}
              mode="range"
              selected={range}
              defaultMonth={date}
              onSelect={() => {}}
              // Keys: Enter on a day is that one day.
              onDayClick={(day, _modifiers, event) => { if (event.detail === 0) pickOne(day) }}
            />
          </div>
        ) : (
        <Calendar
          // In the tabbed panel the month fills its pane, its padding a step tighter, so neither tab sits in empty room.
          className={suggest ? `p-1 ${CALENDAR_TIGHT}` : CALENDAR_TIGHT}
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(day) => {
            if (!day) return
            chime('tap')
            onChange(at(day))
            if (!time) close()
          }}
        />
        )}
        </div>
        </div>
        {/* A task over several days runs whole days: no hour to set. */}
        {time && !last && (
          // Under a hairline, its name over its field, a clock in the field: shadcn's date and time picker.
          <div className="-mx-1.5 mt-1.5 border-t border-border px-3 pt-1.5">
            <p className="mb-1 text-meta font-semibold text-muted-foreground">Time</p>
            {/* One field: the clock inside it, the time's own box let go (a box in a box, 4 Dec). */}
            <label className="flex h-8 cursor-text items-center gap-2 rounded-md border border-border px-2.5 text-control transition-colors focus-within:border-ring">
              <Clock className="size-4 shrink-0 text-muted-foreground" />
              <TimeField label="Time" className="h-7 w-full flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent" value={allDay ? '' : hhmm24} onChange={(hhmm) => date && onChange(at(date, hhmm), true)} />
            </label>
          </div>
        )}
        {/* With the quick moves on top, Today and No date are there already. */}
        {/* With words to say when, Today is not offered here (it sat under an empty half of the words' tab); Clear stays while there is a day to clear. */}
        {!quick && (!suggest || value) && (
        <div className="mt-2 flex items-center gap-2">
          {!suggest && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => (chime('tap'), onChange(at(new Date())))}>
              Today
            </Button>
          )}
          {value && (
            <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground" onClick={() => { chime('off'); onChange(null); close() }}>
              Clear
            </Button>
          )}
        </div>
        )}
        {/* Days past two weeks: one quiet row offers a goal (the owner, 6 Dec: goals stay for bigger things). Never by itself.
            Last, under its own hairline, as the quick moves sit over theirs: never pressed against Today and Clear. */}
        {span?.goal && date && last && longer(date, last) && (
          <div data-span-goal-row className="-mx-2 mt-2 border-t border-border px-2 pt-2">
            <button type="button" data-span-goal onClick={() => (close(), span.goal?.())}
              className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-2.5 py-1.5 text-left text-control hover:bg-accent focus-visible:bg-accent">
              <span>Make it a goal</span>
              <span className="text-xs text-muted-foreground">More than two weeks</span>
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
