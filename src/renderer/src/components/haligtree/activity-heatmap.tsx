import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FocusEvent, KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion
} from 'motion/react'

import { FLOAT } from '@/lib/float'
import { heatGrid, heatModel, heatMonths, inkShade, type HeatSpot } from '@/lib/heat-days'
import { dayjs, num } from '../../../../main/dates'
import { SQUARE as CELL, SQUARE_GAP as GAP } from './time-dots'
import { Fades } from './ui'
import styles from './activity-heatmap.module.css'

export type { HeatSpot }

/**
 * Every heatmap of days in the app (Stats › Writing, Stats' days opened, Review's year, Stats › Study's year, and a
 * goal's road on its page and its desktop card): a square a day (or a week), weeks as columns, Monday at the top,
 * today ringed, in the five steps of ink every chart uses (mono-card's inkShade). The squares wave in once when they
 * come into view; one tip glides from square to square under the pointer or the arrow keys; the key under it
 * (Less … More) lights the squares at a level while pointed at, and keeps them lit when clicked, saying how many sit
 * there (the owner, 20 Dec: "i want this for the heatmaps on the app … it just feels more polished in terms of styling
 * and interaction").
 *
 * Two shapes. Given no `spots`, the last `weeks` ending today. Given `spots` (a goal's road, laid out by goal-days'
 * journey), that range whole: days still to come drawn hollow, never as data. Either is one strip, never cut and never
 * wrapped: wider than its line, it scrolls sideways, opening on today, its hidden end faded.
 *
 * Adapted from uiarc's Activity heatmap (https://uiarc.dev/components/activity-heatmap), MIT License,
 * Copyright (c) uiarc. Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files, to deal in the Software without restriction, subject to the copyright notice and
 * this permission notice being included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED
 * "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */

type Said = { primary: string; secondary: string }
type Tip = Said & { key: string; anchor: HTMLElement }
type Spot = HeatSpot & { n: number }
const LEVELS = [0, 1, 2, 3, 4] as const
const EASE = [0.22, 1, 0.36, 1] as const
const SNAPPY = { type: 'spring', stiffness: 520, damping: 42, mass: 0.7 } as const
const STEP = CELL + GAP
/** The whole wave, corner to corner, however many weeks: kept short so the page is still soon. */
const WAVE = 420
/** The weekdays' column and its gap, taken off the line's width before weeks are fitted. */
const SIDE = 28
/** How far the tip stands off the month it is beside, how wide its words may run on one line, and the least a side is worth taking. */
const TIP_OFF = 8
const TIP_WIDE = 280
const TIP_LEAST = 150
/** A band's month names over it, and the room between two bands. */
const MONTHS_ROW = 14
const BAND_GAP = 12

/** How tall a grid of `rows` squares stands in `bands` bands, months over each: for a caller fitting it to a box. */
export const heatHeight = (rows: number, bands = 1): number =>
  bands * (rows * STEP - GAP + MONTHS_ROW) + (bands - 1) * BAND_GAP
/** How many columns a line of `room` pixels has room for, beside the weekday names when the rows are days. */
export const heatFits = (room: number, weekdays: boolean): number =>
  Math.max(1, Math.floor((room - (weekdays ? SIDE : 0) + GAP) / STEP))

/**
 * One square, drawn again only when something of its own changes. Written out in the grid, all 371 of a year were drawn
 * again, their dates worked out anew, for every square the pointer crossed: 33 ms each time (23 Dec).
 */
const Square = memo(function Square({ index, day, n, ahead, level, now, ringed, picked, on, inMonth, tab, says, picks, wave, col, row }: {
  index: number; day: string; n: number; ahead: boolean; level: number; now: boolean; ringed: string | undefined; picked: boolean
  on: boolean; inMonth: boolean; tab: boolean; says: string; picks: boolean; wave: number; col: number; row: number
}): React.JSX.Element {
  return (
    <span
      role="gridcell"
      data-index={index}
      data-day={day}
      data-n={n}
      data-level={level}
      {...(now ? { 'data-today': '' } : {})}
      {...(ahead ? { 'data-ahead': '' } : {})}
      {...(ringed ? { 'data-ring': '' } : {})}
      {...(picked ? { 'data-picked': '' } : {})}
      {...(on ? { 'data-on': '' } : {})}
      {...(inMonth ? { 'data-in-month': '' } : {})}
      tabIndex={tab ? 0 : -1}
      aria-label={says}
      aria-selected={picks ? picked : undefined}
      className={styles.cell}
      style={{
        '--wave': `${wave}ms`,
        ...(ringed ? { '--ring': ringed } : {}),
        gridColumn: col + 1,
        gridRow: row + 1,
        width: CELL,
        height: CELL,
        background: ahead ? 'transparent' : inkShade(level)
      } as CSSProperties}
    />
  )
})

export function ActivityHeatmap({
  amount,
  unit,
  label,
  weeks: most = 53,
  said,
  scale = true,
  onHover,
  className = '',
  spots: given,
  each = ['day', 'days'],
  today: frozen,
  ink,
  ring,
  tip: tipSaid,
  picked = null,
  onPick,
  names = []
}: {
  /** YYYY-MM-DD to how much that day holds. */
  amount: Record<string, number>
  /** The count's noun: ['word', 'words']. */
  unit: [string, string]
  /** What the grid is, for VoiceOver: "Words written each day". */
  label: string
  weeks?: number
  /** What a day's count reads as in its tip, when not "N words": a day opened is "Opened". */
  said?: (n: number) => string
  /** The Less … More key under it: off for a chart of yes or no (a day opened or not), where there is no more or less. */
  scale?: boolean
  /** The day pointed at, said for a readout line beside the chart, or null when the pointer leaves. */
  onHover?: (said: string | null) => void
  className?: string
  /** A range of its own, laid out by the caller (a goal's road), instead of the last weeks ending today. */
  spots?: HeatSpot[]
  /** What a square is, for the key's count: ['week', 'weeks'] on a road of weeks. */
  each?: [string, string]
  /** The day the grid stands on, when not the calendar's: a goal on ice stops on the day it went on ice. */
  today?: string
  /** The ink of its lit squares, when not the app's: a goal's own colour. */
  ink?: string
  /** A square's ring, in a colour: a goal's day, its milestones and its marked days. Today is ringed by itself. */
  ring?: (spot: HeatSpot) => string | undefined
  /** A square's tip, when not its count and its date. */
  tip?: (spot: Spot) => Said
  /** The square picked (its first day): the others step back. */
  picked?: string | null
  /** Clicking a square, or Return on it, picks it; again, or Esc, lets it go. */
  onPick?: (spot: HeatSpot | null) => void
  /** Words under the squares they name, first ones first: one that would run into another goes on the line under it, and past that is left to its tip. */
  names?: { day: string; word: string; ink: string; /** Its square is ringed in its ink, only where the word fits on the first line. */ ring?: boolean }[]
}): React.JSX.Element {
  const reduced = !!useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLSpanElement>(null)
  const inView = useInView(gridRef, { once: true, amount: 0.35 })

  const today = frozen ?? dayjs().format('YYYY-MM-DD')
  // Every grid is one strip of its whole range, never cut to its line nor wrapped into bands: wider than the line, it
  // scrolls sideways, opening on today, its hidden end faded (the owner, 20 Dec: "dont like the waisted space on the right.
  // im even fine with allowing it to elgantly overflow", "and all similar instances in the app").
  // A year at least; on a line wider than a year, as many weeks back as fill it to its right edge (the owner, 20 Dec,
  // Review's year left a fifth of its card empty). Read from the content box the grid sits in, which a shrink-to-fit
  // box makes exactly the grid's own width: the count it gives is the count drawn, so it settles at once.
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const box = root.current?.parentElement
    if (!box || given) return
    const watch = new ResizeObserver(([one]) => setRoom(Math.floor(one.contentRect.width)))
    watch.observe(box)
    return () => watch.disconnect()
  }, [given])
  const weeks = given ? most : Math.max(most, heatFits(room, true))
  const model = useMemo(
    () => (given ? heatModel(given, amount) : heatGrid(amount, today, weeks)),
    [given, amount, today, weeks]
  )
  const weekdays = model.rows === 7
  const single = model.rows === 1
  // One band, its columns the whole range.
  const bands = 1
  const per = model.cols
  // The strip's scroller: which ends hold more than is shown, for the fade on that side.
  const scroller = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })
  const readMore = (): void => {
    const box = scroller.current
    if (!box) return
    const next = { left: box.scrollLeft > 1, right: box.scrollLeft + box.clientWidth < box.scrollWidth - 1 }
    setMore((was) => (was.left === next.left && was.right === next.right ? was : next))
  }
  // Opened on today, a third of the way in, so the days behind it show too.
  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    let landed = 0
    const land = (): void => {
      const now = box.querySelector<HTMLElement>('[data-today]')
      if (now) box.scrollLeft = Math.max(0, now.offsetLeft - box.clientWidth / 3)
      landed = box.scrollLeft
      readMore()
    }
    land()
    // Narrowed or widened, it opens on today again, unless it was scrolled by hand: the newest months slid out past the
    // right edge as the window narrowed (22 Dec).
    const watch = new ResizeObserver(() => (Math.abs(box.scrollLeft - Math.min(landed, box.scrollWidth - box.clientWidth)) < 2 ? land() : readMore()))
    watch.observe(box)
    return () => watch.disconnect()
  }, [model])
  const at = useMemo(() => new Map(model.spots.map((one, index) => [`${one.col},${one.row}`, index])), [model])
  const noun = (n: number): string => (n === 1 ? unit[0] : unit[1])
  const isToday = (one: HeatSpot): boolean => one.day <= today && today <= one.last

  const [reveal, setReveal] = useState<'hidden' | 'revealing' | 'done'>('hidden')
  useEffect(() => {
    if (reveal !== 'hidden' || !(inView || reduced)) return
    const frame = requestAnimationFrame(() => setReveal(reduced ? 'done' : 'revealing'))
    return () => cancelAnimationFrame(frame)
  }, [inView, reduced, reveal])
  useEffect(() => {
    if (reveal !== 'revealing') return
    const done = window.setTimeout(() => setReveal('done'), WAVE + 400)
    return () => window.clearTimeout(done)
  }, [reveal])

  // The key: pointed at, a level lights its squares; clicked, it stays lit until clicked again.
  const [preview, setPreview] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const lit = preview ?? pinned
  const [a, b, c] = model.bounds
  const ranges = [
    `no ${unit[1]}`,
    a === 1 ? `1 ${unit[0]}` : `1 to ${num(a)} ${unit[1]}`,
    `${num(a + 1)} to ${num(b)} ${unit[1]}`,
    `${num(b + 1)} to ${num(c)} ${unit[1]}`,
    `${num(c + 1)} or more ${unit[1]}`
  ]
  const caption =
    lit === null
      ? ''
      : `${num(model.perLevel[lit])} ${model.perLevel[lit] === 1 ? each[0] : each[1]} with ${ranges[lit]}`

  // One tip for the whole grid: it opens where it is, then glides on a spring from square to square.
  const [tip, setTip] = useState<Tip | null>(null)
  const [open, setOpen] = useState(false)
  // The square pointed at, by its day and never its place: the window narrowed, or another range, lays the squares out
  // again, and a place past the new last one stopped the whole window (23 Dec).
  const [onDay, setOnDay] = useState<string | null>(null)
  const found = onDay === null ? -1 : model.spots.findIndex((one) => one.day === onDay)
  const on = found < 0 ? null : found
  // The tip's words are there at once when it opens, and fade from day to day while it is already open.
  const [opening, setOpening] = useState(0)
  const wasOpen = useRef(false)
  const keyed = useRef(false)
  const hide = useRef(0)
  const tipX = useMotionValue(0)
  const tipY = useMotionValue(0)
  const tipWidth = useMotionValue<number | 'auto'>('auto')
  const tipHeight = useMotionValue<number | 'auto'>('auto')
  const [side, setSide] = useState<'left' | 'right' | 'under'>('right')
  /** The width its words are set in: theirs from the first frame, so they never wrap again as the tip glides to it. */
  const [wrap, setWrap] = useState<number>()
  const face = useRef<HTMLDivElement>(null)
  useEffect(() => () => window.clearTimeout(hide.current), [])

  const sayOf = (one: Spot): Said =>
    tipSaid
      ? tipSaid(one)
      : {
          primary: said ? said(one.n) : one.n ? `${num(one.n)} ${noun(one.n)}` : `No ${unit[1]}`,
          secondary: `${dayjs(one.day).format('ddd D MMM YYYY')}${one.day === today ? ', today' : ''}`
        }
  // What each square says, worked out once for the days drawn, not again for every square the pointer crosses.
  const says = useMemo(() => model.spots.map((one) => `${sayOf(one).primary}, ${sayOf(one).secondary}`), [model, tipSaid, said, unit[0], unit[1], today]) // eslint-disable-line react-hooks/exhaustive-deps
  const show = (index: number, anchor: HTMLElement): void => {
    window.clearTimeout(hide.current)
    const one = model.spots[index]
    const next = { ...sayOf(one), key: one.day, anchor }
    if (!open) setOpening((n) => n + 1)
    setTip(next)
    setOpen(true)
    setOnDay(one.day)
    onHover?.(`${next.primary}, ${next.secondary}`)
  }
  const hideSoon = (delay = 110): void => {
    window.clearTimeout(hide.current)
    hide.current = window.setTimeout(() => (setOpen(false), setOnDay(null), onHover?.(null)), delay)
  }

  // Where the tip stands: level with its square, beside the square's whole month, so none of that month's days are under
  // it (the owner, 20 Dec: "maybe left or right, that way the other blocks of current month arent covered"), and always
  // inside the line the grid stands on (a card's face, a page's column). On the right where its words fit there, else on
  // the left where they do, else on the side with more room, its words wrapped to it. Days in a single row (a short
  // goal's) have it under them, where it covers none, and so has a month with room for words on neither side. It took the left whenever the right
  // was too narrow, never asking what the left had: a goal's log on the desk ran off its window (the owner, 23 Dec).
  useLayoutEffect(() => {
    const box = root.current
    const words = measure.current
    const grid = gridRef.current
    if (!tip || !box || !words || !grid || !face.current) return
    words.style.width = ''
    words.style.whiteSpace = ''
    const whole = Math.min(Math.ceil(words.getBoundingClientRect().width), TIP_WIDE)
    if (!whole) return
    const pad = getComputedStyle(face.current)
    const across = parseFloat(pad.paddingLeft) + parseFloat(pad.paddingRight)
    const down = parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom)
    const frame = box.getBoundingClientRect()
    const line = box.parentElement?.getBoundingClientRect() ?? frame
    const cell = tip.anchor.getBoundingClientRect()
    const month = [...grid.querySelectorAll(`[data-day^="${tip.key.slice(0, 7)}"]`)].map((one) => one.getBoundingClientRect())
    const left = Math.max(line.left, Math.min(...month.map((one) => one.left)))
    const right = Math.min(line.right, Math.max(...month.map((one) => one.right)))
    const room = { left: left - line.left - TIP_OFF, right: line.right - right - TIP_OFF, under: line.width }
    const wide = whole + across
    const more = room.right >= room.left ? 'right' : 'left'
    const at = single ? 'under' : room.right >= wide ? 'right' : room.left >= wide ? 'left' : room[more] >= TIP_LEAST ? more : 'under'
    const fit = Math.floor(Math.min(whole, room[at] - across))
    words.style.width = `${fit}px`
    words.style.whiteSpace = 'normal'
    const high = Math.ceil(words.getBoundingClientRect().height)
    const middle = cell.left + cell.width / 2 - (fit + across) / 2
    const x = at === 'right' ? right + TIP_OFF : at === 'left' ? left - TIP_OFF - fit - across : Math.max(line.left, Math.min(middle, line.right - fit - across))
    // Beside, it stays off the lines over the grid, where it has the height to: no higher than the months' names.
    const y = at === 'under' ? Math.max(...month.map((one) => one.bottom)) + TIP_OFF : Math.max(grid.getBoundingClientRect().top, cell.top + cell.height / 2 - (high + down) / 2)
    setSide(at)
    setWrap(fit)
    const glides = open && wasOpen.current && !reduced && !keyed.current
    for (const [value, to] of [[tipX, x - frame.left], [tipY, y - frame.top], [tipWidth, fit], [tipHeight, high]] as const)
      if (glides) animate(value as typeof tipX, to, SNAPPY)
      else value.jump(to)
    wasOpen.current = open
  }, [tip, open, reduced, single, tipX, tipY, tipWidth, tipHeight])

  const hit = (element: EventTarget | null): { cell: HTMLElement; index: number } | null => {
    const cell = (element as Element | null)?.closest?.<HTMLElement>('[data-index]')
    return cell && gridRef.current?.contains(cell)
      ? { cell, index: Number(cell.dataset.index) }
      : null
  }
  // Keys start on today's square, else the last one.
  const last = model.spots.length - 1
  const todayAt = model.spots.findIndex(isToday)
  const [focusAt, setFocusAt] = useState<number | null>(null)
  const tabAt = focusAt !== null && focusAt <= last ? focusAt : todayAt >= 0 ? todayAt : last
  const pick = (index: number): void => {
    const one = model.spots[index]
    onPick?.(picked === one.day ? null : one)
  }

  const onPointerOver = (event: PointerEvent<HTMLDivElement>): void => {
    const hitAt = hit(event.target)
    keyed.current = false
    if (hitAt) show(hitAt.index, hitAt.cell)
  }
  const onPointerLeave = (): void => {
    const focused = hit(document.activeElement)
    if (focused?.cell.matches(':focus-visible')) show(focused.index, focused.cell)
    else hideSoon()
  }
  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    const hitAt = hit(event.target)
    if (!hitAt) return
    setFocusAt(hitAt.index)
    show(hitAt.index, hitAt.cell)
  }
  const onBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (!gridRef.current?.contains(event.relatedTarget as Node | null)) hideSoon(0)
  }
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    const hitAt = hit(event.target)
    if (hitAt && onPick) pick(hitAt.index)
  }
  // Up and down a row, left and right a column, Home and End to the ends, Return picks; Esc puts the tip away, then
  // lets the picked square go.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const hitAt = hit(event.target)
    if (!hitAt) return
    const { col, row } = model.spots[hitAt.index]
    const moves: Record<string, number | undefined> = {
      ArrowUp: at.get(`${col},${row - 1}`),
      ArrowDown: at.get(`${col},${row + 1}`),
      ArrowLeft: at.get(`${col - 1},${row}`),
      ArrowRight: at.get(`${col + 1},${row}`),
      Home: 0,
      End: last
    }
    if (event.key in moves) {
      event.preventDefault()
      const to = moves[event.key]
      if (to === undefined) return
      keyed.current = true
      gridRef.current?.querySelector<HTMLElement>(`[data-index="${to}"]`)?.focus()
    } else if ((event.key === 'Enter' || event.key === ' ') && onPick) {
      event.preventDefault()
      pick(hitAt.index)
    } else if (event.key === 'Escape' && (open || picked)) {
      event.preventDefault()
      if (open) setOpen(false)
      else onPick?.(null)
    }
  }

  const step = Math.min(12, WAVE / Math.max(1, per + 5))
  const monthName = (month: number): string => dayjs().month(month).format('MMM')
  const onBand = on === null ? -1 : Math.floor(model.spots[on].col / per)
  const onCol = on === null ? -1 : model.spots[on].col % per
  // The month under the pointer: its squares stay lit and the rest dim, as its name lights over them (the owner, 20 Dec).
  const onMonthOf = on === null ? null : model.spots[on].day.slice(0, 7)

  // Each band: its columns, the first day of each (for the month names), and its squares.
  const shown = Array.from({ length: bands }, (_, band) => {
    const cols = Math.min(per, model.cols - band * per)
    const firstDays: string[] = []
    model.spots.forEach((one) => {
      const col = one.col - band * per
      if (col >= 0 && col < cols && (!firstDays[col] || one.day < firstDays[col])) firstDays[col] = one.day
    })
    // A heatGrid column always has its Monday; a road's first column may start mid-week, so fill any gap forward.
    for (let col = 0; col < cols; col++) firstDays[col] ??= firstDays[col - 1] ?? ''
    return { band, cols, months: heatMonths(firstDays) }
  })
  // The names under each band, where they fit: right-aligned to their square at the band's right edge.
  const namesUnder = (band: number, cols: number): { line: number; left?: number; right?: number; word: string; ink: string; ringed?: string }[] => {
    const width = cols * STEP - GAP
    const placed: { from: number; to: number; line: number; left?: number; right?: number; word: string; ink: string; ringed?: string }[] = []
    for (const one of names) {
      const spot = model.spots.find((s) => s.day <= one.day && one.day <= s.last)
      if (!spot || Math.floor(spot.col / per) !== band) continue
      const x = (spot.col % per) * STEP
      const wide = one.word.length * 6.2 + 4
      const end = x + wide > width
      const from = end ? x + CELL - wide : x
      const line = from < 0 ? undefined : (one.ring ? [0] : [0, 1]).find((at) => !placed.some((was) => was.line === at && from < was.to + 8 && from + wide > was.from - 8))
      if (line === undefined) continue
      placed.push({ from, to: from + wide, line, word: one.word, ink: one.ink, ringed: one.ring ? spot.day : undefined, ...(end ? { right: width - x - CELL } : { left: x }) })
    }
    return placed
  }

  return (
    <div
      ref={root}
      data-activity-heatmap
      data-weeks={model.cols}
      className={`relative grid w-fit max-w-full gap-y-1.5 text-[0.6471rem] leading-none text-muted-foreground ${className}`}
      style={ink ? ({ '--mf-heat': ink } as CSSProperties) : undefined}
    >
      {/* The one strip, scrolling sideways where it is wider than its line. */}
      <div ref={scroller} data-heat-scroll onScroll={readMore}
        className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: `linear-gradient(to right, ${more.left ? 'transparent, black 32px' : 'black, black'}, ${more.right ? 'black calc(100% - 48px), transparent' : 'black, black'})` }}>
        <div
          ref={gridRef}
          role="grid"
          aria-label={label}
          aria-readonly="true"
          data-heat-grid
          className={`${styles.grid} grid`}
          style={{ rowGap: BAND_GAP }}
          data-reveal={reveal}
          data-highlight={lit ?? undefined}
          data-picking={picked ? '' : undefined}
          data-month-on={onMonthOf ?? undefined}
          onPointerOver={onPointerOver}
          onPointerLeave={onPointerLeave}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onClick={onPick ? onClick : undefined}
        >
          {shown.map(({ band, cols, months }) => {
            const columns = { gridTemplateColumns: `repeat(${cols}, ${CELL}px)`, columnGap: GAP }
            const under = names.length ? namesUnder(band, cols) : []
            const onMonth = band === onBand ? months.filter((one) => one.col <= onCol).at(-1)?.col : undefined
            return (
              <div key={band} data-heat-band={band} className={`grid gap-x-1.5 gap-y-1 ${weekdays ? 'grid-cols-[auto_auto]' : ''}`}>
                {weekdays && <span />}
                <div aria-hidden data-heat-months className="grid" style={columns}>
                  {Array.from({ length: cols }, (_, col) => {
                    const named = months.find((one) => one.col === col)
                    return (
                      <span
                        key={col}
                        className={`overflow-visible whitespace-nowrap transition-colors duration-150 ${named && onMonth === col ? 'text-foreground' : ''}`}
                      >
                        {named ? monthName(named.month) : ''}
                      </span>
                    )
                  })}
                </div>
                {weekdays && (
                  <div aria-hidden className="grid" style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP }}>
                    {['Mon', '', 'Wed', '', 'Fri', '', ''].map((name, row) => (
                      <span
                        key={row}
                        className={`flex items-center transition-colors duration-150 ${on !== null && model.spots[on].row === row ? 'text-foreground' : ''}`}
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
                <div className="grid" style={{ ...columns, gridTemplateRows: `repeat(${model.rows}, ${CELL}px)`, rowGap: GAP }}>
                  {Array.from({ length: model.rows }, (_, row) => (
                    <div key={row} role="row" className="contents">
                      {model.spots.map((one, index) => {
                        if (one.row !== row || Math.floor(one.col / per) !== band) return null
                        const col = one.col % per
                        const now = isToday(one)
                        const ringed = ring?.(one) ?? under.find((named) => named.ringed === one.day)?.ink ?? (now ? 'var(--primary)' : undefined)
                        return (
                          <Square key={one.day} index={index} day={one.day} n={one.n} ahead={!!one.ahead} level={model.levels[index]} now={now} ringed={ringed}
                            picked={picked === one.day} on={on === index} inMonth={!!onMonthOf && one.day.slice(0, 7) === onMonthOf} tab={index === tabAt} says={says[index]}
                            picks={!!onPick} wave={Math.round((col + row + band * 3) * step)} col={col} row={row} />
                        )
                      })}
                    </div>
                  ))}
                </div>
                {under.length > 0 && (
                  <>
                    {weekdays && <span />}
                    <div aria-hidden data-heat-names className="relative font-medium" style={{ width: cols * STEP - GAP, height: `${Math.max(...under.map((one) => one.line)) + 0.75}rem` }}>
                      {under.map((one) => (
                        <span key={one.word} data-heat-name className="absolute whitespace-nowrap" style={{ color: one.ink, top: `${one.line}rem`, left: one.left, right: one.right }}>
                          {one.word}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* The key, on the right; what a level holds, said on its left while one is pointed at or picked. */}
      {scale && (
        <div data-heat-key className="flex h-4 items-center justify-end gap-3 text-xs">
          <span className="min-w-0 flex-1 truncate text-right" aria-live="polite">
            <Fades>{caption}</Fades>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden>Less</span>
            <span
              role="group"
              aria-label="Light the squares at a level"
              className="flex items-center gap-[3px]"
            >
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  data-heat-level={level}
                  aria-pressed={pinned === level}
                  aria-label={`Light the ${each[1]} with ${ranges[level]}`}
                  className={styles.swatch}
                  style={{ width: CELL, height: CELL, background: inkShade(level) }}
                  onClick={() => setPinned((was) => (was === level ? null : level))}
                  onPointerEnter={() => setPreview(level)}
                  onPointerLeave={() => setPreview(null)}
                  onFocus={() => setPreview(level)}
                  onBlur={() => setPreview(null)}
                />
              ))}
            </span>
            <span aria-hidden>More</span>
          </span>
        </div>
      )}

      {/* The tip's words laid out unseen, so the tip can glide to the size of the next ones. */}
      <span ref={measure} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 grid w-max gap-0.5 text-xs whitespace-nowrap [overflow-wrap:anywhere]">
        {tip && <TipWords said={tip} />}
      </span>
      {/* The one tip, beside the month of the square it is about. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-[60]"
        style={{ x: tipX, y: tipY }}
      >
        <motion.div
          ref={face}
          data-heat-tip={side}
          className={`${FLOAT} absolute top-0 left-0 overflow-hidden rounded-tip px-2.5 py-1.5 text-xs`}
          initial={false}
          animate={
            open && tip ? { opacity: 1, scale: 1 } : { opacity: 0, scale: reduced ? 1 : 0.96 }
          }
          transition={
            open ? { ...SNAPPY, opacity: { duration: 0.12, ease: EASE } } : { duration: 0.1 }
          }
        >
          <motion.span
            className="relative block overflow-hidden"
            style={{ width: tipWidth, height: tipHeight }}
          >
            {tip && (
              <Fades key={opening} by={tip.key}>
                <span className="grid gap-0.5 [overflow-wrap:anywhere]" style={{ width: wrap }}>
                  <TipWords said={tip} />
                </span>
              </Fades>
            )}
          </motion.span>
        </motion.div>
      </motion.div>
    </div>
  )
}

/** A tip's two lines, each going on to a second or a third where the room beside the month is narrow. */
const TipWords = ({ said }: { said: Said }): React.JSX.Element => (
  <>
    <span className="line-clamp-3 font-medium text-foreground">{said.primary}</span>
    <span className="line-clamp-3 text-muted-foreground">{said.secondary}</span>
  </>
)
