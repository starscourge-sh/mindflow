import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FocusEvent, KeyboardEvent, PointerEvent } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion
} from 'motion/react'

import { FLOAT } from '@/lib/float'
import { heatGrid } from '@/lib/heat-days'
import { dayjs, num } from '../../../../main/dates'
import { inkShade } from './mono-card'
import { SQUARE as CELL, SQUARE_GAP as GAP } from './time-dots'
import styles from './activity-heatmap.module.css'

/**
 * Every year-of-days heatmap in the app (Stats › Writing, Stats' days opened, Review's year, Stats › Study's year): a
 * square a day, weeks as columns, Monday at the top, the newest week last and today ringed, in the five steps of ink
 * every chart uses (mono-card's inkShade). The squares wave in once when they come into view; one tip glides from
 * square to square under the pointer or the arrow keys; the key under it (Less … More) lights the days at a level while
 * pointed at, and keeps them lit when clicked, saying how many days sit there (the owner, 20 Dec: "i want this for the
 * heatmaps on the app … it just feels more polished in terms of styling and interaction").
 *
 * As many whole weeks as its line has room for, up to `weeks`: on a narrow window the oldest go, never the newest.
 *
 * Adapted from uiarc's Activity heatmap (https://uiarc.dev/components/activity-heatmap), MIT License,
 * Copyright (c) uiarc. Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files, to deal in the Software without restriction, subject to the copyright notice and
 * this permission notice being included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED
 * "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */

type Tip = { key: string; primary: string; secondary: string; n: number; anchor: HTMLElement }
const LEVELS = [0, 1, 2, 3, 4] as const
const EASE = [0.22, 1, 0.36, 1] as const
const SNAPPY = { type: 'spring', stiffness: 520, damping: 42, mass: 0.7 } as const
/** The whole wave, corner to corner, however many weeks: kept short so the page is still soon. */
const WAVE = 420
/** The weekdays' column and its gap, taken off the line's width before weeks are fitted. */
const SIDE = 28

export function ActivityHeatmap({
  amount,
  unit,
  label,
  weeks: most = 53,
  said,
  scale = true,
  onHover,
  className = ''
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
}): React.JSX.Element {
  const reduced = !!useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLSpanElement>(null)
  const inView = useInView(gridRef, { once: true, amount: 0.35 })

  // Whole weeks that fit the line it stands on, measured on the parent, which keeps its width whatever this shows.
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const line = root.current?.parentElement
    if (!line) return
    const read = (): void => setRoom(line.clientWidth)
    const watch = new ResizeObserver(read)
    watch.observe(line)
    read()
    return () => watch.disconnect()
  }, [])
  const weeks = room
    ? Math.max(8, Math.min(most, Math.floor((room - SIDE + GAP) / (CELL + GAP))))
    : most
  const today = dayjs().format('YYYY-MM-DD')
  const model = useMemo(() => heatGrid(amount, today, weeks), [amount, today, weeks])
  const noun = (n: number): string => (n === 1 ? unit[0] : unit[1])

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

  // The key: pointed at, a level lights its days; clicked, it stays lit until clicked again.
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
      : `${num(model.perLevel[lit])} ${model.perLevel[lit] === 1 ? 'day' : 'days'} with ${ranges[lit]}`

  // One tip for the whole grid: it opens where it is, then glides on a spring from square to square.
  const [tip, setTip] = useState<Tip | null>(null)
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState<number | null>(null)
  // The tip's words appear at once when it opens, and roll from day to day only while it is already open.
  const [fresh, setFresh] = useState(true)
  const wasOpen = useRef(false)
  const keyed = useRef(false)
  const hide = useRef(0)
  const tipX = useMotionValue(0)
  const tipY = useMotionValue(0)
  const tipWidth = useMotionValue<number | 'auto'>('auto')
  useEffect(() => () => window.clearTimeout(hide.current), [])

  const tipFor = (index: number, anchor: HTMLElement): Tip => {
    const one = model.days[index]
    return {
      key: one.day,
      primary: said ? said(one.n) : one.n ? `${num(one.n)} ${noun(one.n)}` : `No ${unit[1]}`,
      secondary: `${dayjs(one.day).format('ddd D MMM YYYY')}${one.day === today ? ', today' : ''}`,
      n: one.n,
      anchor
    }
  }
  const show = (index: number, anchor: HTMLElement): void => {
    window.clearTimeout(hide.current)
    const next = tipFor(index, anchor)
    setFresh(!open)
    setTip(next)
    setOpen(true)
    setOn(index)
    onHover?.(`${next.primary}, ${next.secondary}`)
  }
  const hideSoon = (delay = 110): void => {
    window.clearTimeout(hide.current)
    hide.current = window.setTimeout(() => (setOpen(false), setOn(null), onHover?.(null)), delay)
  }

  useLayoutEffect(() => {
    const box = root.current
    const width = measure.current?.getBoundingClientRect().width
    if (!tip || !box || !width) return
    const frame = box.getBoundingClientRect()
    const cell = tip.anchor.getBoundingClientRect()
    const half = width / 2 + 10
    const x = Math.min(Math.max(cell.left - frame.left + cell.width / 2, half), frame.width - half)
    const y = cell.top - frame.top
    if (open && wasOpen.current && !reduced && !keyed.current) {
      animate(tipX, x, SNAPPY)
      animate(tipY, y, SNAPPY)
      animate(tipWidth, Math.ceil(width), SNAPPY)
    } else {
      tipX.jump(x)
      tipY.jump(y)
      tipWidth.jump(Math.ceil(width))
    }
    wasOpen.current = open
  }, [tip, open, reduced, tipX, tipY, tipWidth])

  const hit = (element: EventTarget | null): { cell: HTMLElement; index: number } | null => {
    const cell = (element as Element | null)?.closest?.<HTMLElement>('[data-index]')
    return cell && gridRef.current?.contains(cell)
      ? { cell, index: Number(cell.dataset.index) }
      : null
  }
  const last = model.days.findLastIndex((one) => !one.later)
  const [focusAt, setFocusAt] = useState<number | null>(null)
  const tabAt = focusAt !== null && focusAt <= last ? focusAt : last

  const onPointerOver = (event: PointerEvent<HTMLDivElement>): void => {
    const at = hit(event.target)
    keyed.current = false
    if (at) show(at.index, at.cell)
  }
  const onPointerLeave = (): void => {
    const focused = hit(document.activeElement)
    if (focused?.cell.matches(':focus-visible')) show(focused.index, focused.cell)
    else hideSoon()
  }
  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    const at = hit(event.target)
    if (!at) return
    setFocusAt(at.index)
    show(at.index, at.cell)
  }
  const onBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (!gridRef.current?.contains(event.relatedTarget as Node | null)) hideSoon(0)
  }
  // Up and down a day, left and right a week, Home and End to the ends; Esc puts the tip away.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const at = hit(event.target)
    if (!at) return
    const moves: Record<string, number> = {
      ArrowUp: at.index - 1,
      ArrowDown: at.index + 1,
      ArrowLeft: at.index - 7,
      ArrowRight: at.index + 7,
      Home: 0,
      End: last
    }
    if (event.key in moves) {
      event.preventDefault()
      keyed.current = true
      gridRef.current
        ?.querySelector<HTMLElement>(
          `[data-index="${Math.min(Math.max(moves[event.key], 0), last)}"]`
        )
        ?.focus()
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  const step = Math.min(12, WAVE / Math.max(1, weeks + 5))
  const cells = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: weeks }, (_, week) => {
      const index = week * 7 + row
      const one = model.days[index]
      const wave = {
        '--wave': `${Math.round((week + row) * step)}ms`,
        width: CELL,
        height: CELL
      } as CSSProperties
      if (one.later) return <span key={week} className={styles.cell} style={wave} aria-hidden />
      return (
        <span
          key={week}
          role="gridcell"
          data-index={index}
          data-day={one.day}
          data-n={one.n}
          data-level={model.levels[index]}
          {...(one.day === today ? { 'data-today': '' } : {})}
          {...(on === index ? { 'data-on': '' } : {})}
          tabIndex={index === tabAt ? 0 : -1}
          aria-label={`${said ? said(one.n) : `${one.n ? num(one.n) : 'No'} ${noun(one.n)}`}, ${dayjs(one.day).format('dddd D MMMM YYYY')}`}
          className={styles.cell}
          style={{ ...wave, background: inkShade(model.levels[index]) }}
        />
      )
    })
  )
  const columns = { gridTemplateColumns: `repeat(${weeks}, ${CELL}px)`, columnGap: GAP }
  const monthName = (month: number): string => dayjs().month(month).format('MMM')

  return (
    <div
      ref={root}
      data-activity-heatmap
      data-weeks={weeks}
      className={`relative grid w-fit max-w-full gap-y-1.5 text-[0.6471rem] leading-none text-muted-foreground ${className}`}
    >
      <div className="grid grid-cols-[auto_auto] gap-x-1.5 gap-y-1">
        <span />
        <div aria-hidden data-heat-months className="grid" style={columns}>
          {Array.from({ length: weeks }, (_, week) => {
            const named = model.months.find((one) => one.week === week)
            return (
              <span
                key={week}
                className={`overflow-visible whitespace-nowrap transition-colors duration-150 ${on !== null && Math.floor(on / 7) >= week && named && !model.months.some((one) => one.week > week && one.week <= Math.floor(on / 7)) ? 'text-foreground' : ''}`}
              >
                {named ? monthName(named.month) : ''}
              </span>
            )
          })}
        </div>
        <div
          aria-hidden
          className="grid"
          style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP }}
        >
          {['Mon', '', 'Wed', '', 'Fri', '', ''].map((name, row) => (
            <span
              key={row}
              className={`flex items-center transition-colors duration-150 ${on !== null && on % 7 === row ? 'text-foreground' : ''}`}
            >
              {name}
            </span>
          ))}
        </div>
        <div
          ref={gridRef}
          role="grid"
          aria-label={label}
          aria-readonly="true"
          data-heat-grid
          className={`${styles.grid} grid`}
          data-reveal={reveal}
          data-highlight={lit ?? undefined}
          style={{ ...columns, gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP }}
          onPointerOver={onPointerOver}
          onPointerLeave={onPointerLeave}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        >
          {cells.map((row, at) => (
            <div key={at} role="row" className="contents">
              {row}
            </div>
          ))}
        </div>
      </div>

      {/* The key, on the right; what a level holds, said on its left while one is pointed at or picked. */}
      {scale && (
        <div data-heat-key className="flex h-4 items-center justify-end gap-3 text-xs">
          <span className="min-w-0 flex-1 truncate text-right" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              {caption && (
                <motion.span
                  key={caption}
                  className="inline-block"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={
                    reduced
                      ? { opacity: 0, transition: { duration: 0 } }
                      : { opacity: 0, y: -4, filter: 'blur(1px)', transition: { duration: 0.1 } }
                  }
                  transition={{ duration: 0.2, ease: EASE }}
                >
                  {caption}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden>Less</span>
            <span
              role="group"
              aria-label="Light the days at a level"
              className="flex items-center gap-[3px]"
            >
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  data-heat-level={level}
                  aria-pressed={pinned === level}
                  aria-label={`Light the days with ${ranges[level]}`}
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

      {/* The tip's words laid out unseen, at their full width, so the tip can glide to the size of the next ones. */}
      <span ref={measure} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 grid w-max gap-0.5 text-xs whitespace-nowrap">
        <span className="font-medium">{tip?.primary}</span>
        <span>{tip?.secondary}</span>
      </span>
      {/* The one tip, above the square it is about. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-[60]"
        style={{ x: tipX, y: tipY }}
      >
        <motion.div
          className={`${FLOAT} absolute bottom-[6px] overflow-hidden rounded-tip px-2.5 py-1.5 text-xs`}
          style={{ x: '-50%' }}
          initial={false}
          animate={
            open && tip ? { opacity: 1, scale: 1 } : { opacity: 0, scale: reduced ? 1 : 0.96 }
          }
          transition={
            open ? { ...SNAPPY, opacity: { duration: 0.12, ease: EASE } } : { duration: 0.1 }
          }
        >
          <motion.span
            className="relative grid overflow-hidden whitespace-nowrap"
            style={{ width: tipWidth }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {tip && (
                <motion.span
                  key={tip.key}
                  className="grid gap-0.5"
                  initial={
                    reduced || fresh ? { opacity: 1 } : { opacity: 0, y: 3, filter: 'blur(2px)' }
                  }
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={
                    reduced
                      ? { opacity: 0, transition: { duration: 0 } }
                      : { opacity: 0, y: -3, filter: 'blur(1px)', transition: { duration: 0.08 } }
                  }
                  transition={{ duration: 0.18, ease: EASE }}
                >
                  <span className="font-medium text-foreground">{tip.primary}</span>
                  <span className="text-muted-foreground">{tip.secondary}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.span>
        </motion.div>
      </motion.div>
    </div>
  )
}
