import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { faceOf } from '@/lib/face-of'
import { still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { carryWindow } from '@/lib/carry'
import { useAppearance } from '@/lib/haligtree'
import { Rolling, Toaster } from './ui'
import { StampPicture } from './daily-gem'
import { GoalCard, GoalsCard } from './goal-beacon'
import { useToday } from './goals-view'
import { TODAY_TALL, TodayCard } from './today-card'
import { TimerHere } from './focus-pill'
import { StripRoom, type Strip } from './timer-shell'
import { nameLines, type NotchRing, type NotchState, type RingWords } from '../../../../main/goal-glance'
import { dayKey } from '../../../../main/dates'
import { holdsOut, NOTCH, NOTCH_WINDOW, notchSpan, notchTall, STEP, TIMER_ROOM } from '../../../../main/notch-place'

/** Quick away, settling at its end: the notch's one motion, as it swells, shuts and stretches. */
const GLIDE = { duration: 0.42, ease: [0.22, 1, 0.36, 1] } as const
/** The notch's middle is always its window's (main's placeNotch), so nothing in it moves as it is carried or swells. */
const MIDDLE = NOTCH_WINDOW.height / 2
/** How tall a goal's card is, open in the notch, and the goals' together; Today's says its own (today-card.tsx). */
const tallOf = (key: string): number => (key.startsWith('goals:') ? 380 : 396)
/** A ring's far side from the screen's edge, and its name's, from the ring's own edge side. */
const RING_IN = (NOTCH.wide - NOTCH.ring) / 2
const PILL_IN = NOTCH.wide + NOTCH.gap - RING_IN
/** A name is whole on one line up to this width, then takes a second. */
const NAME_MAX = 240

type Shape = { wide: number; top: number; bottom: number; round: number }
/** The glass's outline, flush with the screen's edge and flaring out along it: native/glass.mm NotchPath draws the blur to the same curves. */
function outline({ wide, top: t, bottom: b, round: r }: Shape, right: boolean): string {
  const f = NOTCH.flare
  const at = (inward: number, y: number): string => `${right ? NOTCH_WINDOW.width - inward : inward} ${y}`
  return `M${at(0, t - f)} C${at(0, t - f * 0.3)} ${at(f * 0.35, t)} ${at(f, t)} L${at(wide - r, t)} C${at(wide - r * 0.35, t)} ${at(wide, t + r * 0.35)} ${at(wide, t + r)} `
    + `L${at(wide, b - r)} C${at(wide, b - r * 0.35)} ${at(wide - r * 0.35, b)} ${at(wide - r, b)} L${at(f, b)} C${at(f * 0.35, b)} ${at(0, b + f * 0.3)} ${at(0, b + f)}`
}

/**
 * The notch: a strip of frosted glass that is part of the screen's edge, with a ring for each folded card and a “+” for
 * a new note (main's index.ts says what it holds and where it stands). Pointed at, a ring says its name beside it. A
 * goal or Today pressed swells the glass itself into its card, its ring staying where it was and turning gold; another
 * ring switches to its card; “–”, Esc or a click away folds it. A note comes out as the paper it is. Pressed and carried, the whole of it slides along the edge.
 * The session timer put on it stands at its top, over a faint line, and the glass swells round its card the same way; the
 * rings never move for it. Carried by its own ring, it comes off the strip as the floating pill (timer-shell.tsx).
 */
export function Notch(): React.JSX.Element | null {
  useAppearance()
  const [now, setNow] = useState<NotchState | null>(null)
  useEffect(() => window.api.onNotch(setNow), [])
  // Left, it keeps no focus: a ring still focused from its click showed its name by itself the next time the window came
  // to the front, as switching workspaces brings it (the owner, 18 Dec: "is there a reason it seems to open itself like
  // this, when i switch workspaces"). A key that reaches it later focuses afresh.
  useEffect(() => {
    const away = (): void => (document.activeElement as HTMLElement | null)?.blur()
    window.addEventListener('blur', away)
    return () => window.removeEventListener('blur', away)
  }, [])
  const [near, setNear] = useState(false)
  const [carried, setCarried] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const open = now?.open ?? null
  const rings = now?.rings ?? []
  const right = now?.side !== 'left'
  // The session timer on it, or carried over it now: its room at the top, and what it says it needs (timer-shell.tsx).
  const above = now?.timer ? TIMER_ROOM : 0
  const [timer, setTimer] = useState({ open: false, tall: 0, up: false })
  const swollen = open !== null || timer.open
  const [today, setToday] = useState(TODAY_TALL.least)
  const tall = !open ? 0 : open === 'today:today' ? today : tallOf(open)
  // The screen's ends, and never past the window's own.
  const ends: [number, number] | null = now && [Math.max(now.room[0], 0), Math.min(now.room[1], NOTCH_WINDOW.height)]
  const span = notchSpan(MIDDLE, rings.length, tall, swollen ? ends : null, above, timer.open ? timer.tall + 28 : 0)
  const shape: Shape = { wide: swollen ? NOTCH.wide + NOTCH.card : NOTCH.wide, ...span, round: open ? 26 : timer.open ? 22 : 20 }
  // One card at a time: the timer pressed open folds the goal's (and the timer folds for a goal, focus-pill.tsx).
  useEffect(() => void (timer.open && window.api.notchPress(null)), [timer.open])

  // The outline, drawn from wherever it now is: a change of mind midway turns round from there. Its shape is said on its
  // element too, for the Mac's blur to follow (lib/glass.ts). Carried, it keeps up with the hand.
  const drawn = useRef<Shape | null>(null)
  const was = useRef(right)
  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const draw = (one: Shape): void => {
      drawn.current = one
      for (const path of el.querySelectorAll(':scope > svg path')) path.setAttribute('d', outline(one, right))
      // The timer's lime paper is cut to the same shape (timer.css).
      el.style.setProperty('--strip-shape', `path("${outline(one, right)}Z")`)
      el.dataset.glassShape = [right ? NOTCH_WINDOW.width - one.wide : 0, one.top, one.wide, one.bottom - one.top, one.round, right ? NOTCH.flare : -NOTCH.flare].join(' ')
    }
    const from = drawn.current
    const turned = was.current !== right
    was.current = right
    if (!from || turned || carried || still()) return draw(shape)
    const between = (a: number, b: number, t: number): number => a + (b - a) * t
    const run = animate(0, 1, { ...GLIDE, onUpdate: (t) => draw({ wide: between(from.wide, shape.wide, t), top: between(from.top, shape.top, t), bottom: between(from.bottom, shape.bottom, t), round: between(from.round, shape.round, t) }) })
    return () => run.stop()
  }, [!now, shape.wide, shape.top, shape.bottom, shape.round, right, carried]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || !open) return
      event.preventDefault()
      // Its ring let go of as well, or its name would stay out beside the folded notch.
      ;(document.activeElement as HTMLElement | null)?.blur()
      chime('off')
      window.api.notchPress(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])

  // The pointer on it: told to the page even while clicks pass through its clear room (lib/clear-room.ts).
  useEffect(() => {
    const move = (event: PointerEvent): void => setNear((out) => holdsOut(out, right ? innerWidth - event.clientX : event.clientX, event.clientY - MIDDLE, rings.length, above))
    const gone = (event: PointerEvent): void => void (event.relatedTarget === null && setNear(false))
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerout', gone)
    return () => (document.removeEventListener('pointermove', move), document.removeEventListener('pointerout', gone))
  }, [right, rings.length, above])

  // Pressed on its glass or a ring and moved a little, the whole notch is carried (main's carryNotch); let go where it was, a ring is clicked.
  const press = useRef<PointerEvent | null>(null)
  const slid = useRef(false)
  const hands = {
    onPointerDown: (event: React.PointerEvent): void => {
      slid.current = false
      press.current = event.button === 0 && !(event.target as Element).closest('[data-notch-card], [data-timer]') ? event.nativeEvent : null
    },
    onPointerMove: (event: React.PointerEvent): void => {
      const down = press.current
      if (!down || slid.current || !(event.buttons & 1) || Math.hypot(event.screenX - down.screenX, event.screenY - down.screenY) < 4) return
      slid.current = true
      setCarried(true)
      carryWindow(down, down.target as Element)
    },
    onPointerUp: (): void => void ((press.current = null), setCarried(false)),
    onLostPointerCapture: (): void => void ((press.current = null), setCarried(false)),
    onClickCapture: (event: React.MouseEvent): void => void (slid.current && ((slid.current = false), event.stopPropagation()))
  }
  const edge = right ? 'right' : 'left'
  const first = MIDDLE - notchTall(rings.length) / 2 + NOTCH.pad
  const strip = useMemo<Strip>(() => ({ edge, first, top: span.top, bottom: span.bottom, open, tell: setTimer }), [edge, first, span.top, span.bottom, open])
  if (!now) return null
  const flat = wornStyle() === 'paper' ? '' : undefined
  return (
    <div ref={host} data-clear data-notch={now.side} data-open={open ?? (timer.open ? 'timer' : undefined)} data-carried={carried ? '' : undefined} data-flat={flat}
      data-tucked={now.fills && !near && !swollen && !carried && !timer.up && now.timer !== 'near' ? '' : undefined} {...hands} className="pointer-events-none fixed inset-0 font-sans">
      <svg aria-hidden data-clear width={NOTCH_WINDOW.width} height={NOTCH_WINDOW.height} className="absolute inset-0 overflow-visible">
        <defs>
          <clipPath id="notch-inside"><path /></clipPath>
          <mask id="notch-outside" maskUnits="userSpaceOnUse" x="-40" y="-40" width={NOTCH_WINDOW.width + 80} height={NOTCH_WINDOW.height + 80}>
            <rect x="-40" y="-40" width={NOTCH_WINDOW.width + 80} height={NOTCH_WINDOW.height + 80} fill="#fff" />
            <path />
          </mask>
          <linearGradient id="notch-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.08" stopOpacity={1} />
            <stop offset="0.4" stopOpacity={0} />
          </linearGradient>
        </defs>
        <g mask="url(#notch-outside)">
          <path data-notch-shade />
          <path data-notch-shade="near" />
        </g>
        <path data-notch-edge fill="none" />
        <path data-notch-glass fill="none" />
        <path data-notch-light fill="none" />
      </svg>
      <StripRoom.Provider value={strip}><TimerHere on="strip" /></StripRoom.Provider>
      {above > 0 && <span aria-hidden data-timer-parts className="pointer-events-none absolute h-px w-[26px] animate-in bg-foreground/20 duration-300 fade-in" style={{ [edge]: (NOTCH.wide - 26) / 2, top: first - 9 }} />}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key={open} data-clear data-notch-card={open} className="pointer-events-auto absolute"
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.22, delay: 0.14 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            // As tall as its own card, in the middle of a notch that its rings make taller.
            style={{ [edge]: NOTCH.wide, width: NOTCH.card, top: (span.top + span.bottom - tall) / 2, height: tall }}>
            {open === 'today:today' ? <TodayCard onTall={setToday} /> : open.startsWith('goals:') ? <GoalsCard /> : <OneGoal id={open.slice(5)} />}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {rings.map((ring, nth) => (
          <Ring key={ring.key} edge={edge} top={first + nth * STEP} ring={ring} open={ring.key === open}
            name={ring.more ? `${ring.more} more` : ring.words.words} said={ring.more ? undefined : ring.words.said}
            label={ring.more ? `${ring.more} more on the desk` : `${ring.words.words}${ring.words.said ? `, ${ring.words.said}` : ''}. Click to ${ring.key === open ? 'fold' : 'open'}`}
            onClick={(event) => {
              if (!ring.gem) chime(ring.more ? 'tap' : ring.key === open ? 'fold' : 'pin')
              const at = event.currentTarget.getBoundingClientRect()
              window.api.notchPress(ring.key, right ? at.left : at.right, at.bottom)
            }}
            onContextMenu={(event) => (event.preventDefault(), window.api.notchMenu(ring.key, event.clientX, event.clientY))}>
            {ring.gem ? <span data-gem-kept className={`transition-[opacity,scale] duration-200 ease-(--mf-ease) group-hover/gem:scale-[1.08] ${ring.coming ? 'opacity-0' : ''}`}><StampPicture gem={ring.gem} /></span> : ring.more ? <Count text={`+${ring.more}`} /> : <Mark words={ring.words} gold={ring.key === open} />}
          </Ring>
        ))}
        <Ring key="plus" edge={edge} top={first + rings.length * STEP} name="New note" label="New sticky note" onClick={() => (chime('pin'), window.api.newStickyNote())}>
          <Plus aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </Ring>
      </AnimatePresence>
      {/* A goal answered on its card says so here, beside the notch it has just left; with a card open (a task of Today's
          moved to another day), at that card's foot, off its rows. */}
      <div data-clear className="pointer-events-none absolute transition-[top,height] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ [edge]: NOTCH.wide, width: NOTCH.card, top: open ? (span.top + span.bottom - tall) / 2 : MIDDLE - 120, height: open ? tall : 240, transform: 'translateZ(0)' }}><Toaster /></div>
    </div>
  )
}

function OneGoal({ id }: { id: string }): React.JSX.Element {
  return <GoalCard id={id} today={useToday()} />
}

/** One ring on the glass, with no disc of its own, and its name beside it: a piece of the same glass, out while it is pointed at (main.css). */
function Ring({ edge, top, name, said, label, ring, open = false, onClick, onContextMenu, children }: {
  edge: 'left' | 'right'
  top: number
  name: string
  said?: string
  label: string
  ring?: NotchRing
  open?: boolean
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void
  onContextMenu?: (event: React.MouseEvent) => void
  children: React.ReactNode
}): React.JSX.Element {
  const words = useRef<HTMLSpanElement>(null)
  const [lines, setLines] = useState([name])
  // The “+” pressed: its name goes, since the note comes out just where it was, and says itself again the next time it is pointed at.
  const [pressed, setPressed] = useState(false)
  // Measured in its own face, again once that has arrived: a name is whole on one line or two, cut only after a whole word.
  useLayoutEffect(() => {
    const pen = document.createElement('canvas').getContext('2d')
    const set = (): void => {
      if (!pen || !words.current) return
      pen.font = faceOf(words.current)
      setLines(nameLines(name, (text) => pen.measureText(text).width <= NAME_MAX))
    }
    set()
    document.fonts.addEventListener('loadingdone', set)
    return () => document.fonts.removeEventListener('loadingdone', set)
  }, [name])
  return (
    <motion.button type="button" data-notch-ring={ring?.key ?? 'plus'} aria-label={label} aria-expanded={ring && !ring.more ? open : undefined}
      data-pressed={pressed ? '' : undefined}
      onClick={(event) => (setPressed(!ring), onClick(event))} onPointerLeave={() => setPressed(false)} onFocus={() => setPressed(false)} onContextMenu={onContextMenu}
      initial={{ opacity: 0, y: top }} animate={{ opacity: 1, y: top }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={still() ? { duration: 0 } : GLIDE}
      style={{ [edge]: RING_IN, width: NOTCH.ring, height: NOTCH.ring }}
      className="group/gem pointer-events-auto absolute top-0 cursor-pointer rounded-full text-foreground outline-none">
      <span className="grid size-full place-items-center">{children}</span>
      <span data-notch-pill aria-hidden style={{ [edge]: PILL_IN }} className="pointer-events-none absolute top-0 flex h-[40px] items-center gap-[9px] rounded-[20px] px-[17px] whitespace-nowrap">
        <span ref={words} data-notch-name className="private-text flex flex-col items-start text-[15px] leading-[17px] font-medium">{lines.map((line, at) => <span key={at}>{line}</span>)}</span>
        {said && <span data-notch-said className="text-[14px] text-muted-foreground tabular-nums">{said}</span>}
      </span>
    </motion.button>
  )
}

/** A plain count where a ring would be: "+2" for the cards past the notch's end. */
function Count({ text }: { text: string }): React.JSX.Element {
  return <span data-ring-number className="font-heading text-[16px] leading-none font-semibold tabular-nums">{text}</span>
}

const R = 17
const ROUND = 2 * Math.PI * R

/**
 * A ring of how much is gone with the number in its middle (a goal's days left, Today's open tasks), or a note's paper
 * as a dot. The number is set by its length so three digits ("215") are as clear as two. Once a day, the first time it
 * is seen that day, the number rolls from yesterday's to today's and the ring draws forward to its place: the one move a
 * day that keeps it from turning into wallpaper. Otherwise it is still.
 */
function Mark({ words, gold }: { words: RingWords; gold: boolean }): React.JSX.Element {
  const { number = '', unit, ring, warm, needs, seenAs } = words
  // Yesterday's number until it has been seen today: then today's, rolled to.
  const today = dayKey()
  const days = /^\d{1,3}$/.test(number) && !unit ? Number(number) : null
  const [fresh, setFresh] = useState(() => {
    if (!seenAs || days === null) return false
    try {
      return localStorage.getItem(`glance-seen:${seenAs}`) !== today
    } catch {
      return false
    }
  })
  const roll = useRef(0)
  useEffect(() => {
    if (!fresh || !seenAs) return
    const seen = (): void => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', seen)
      try {
        localStorage.setItem(`glance-seen:${seenAs}`, today)
      } catch {
        // Nowhere to keep it: it rolls again next time, no more.
      }
      // A beat after it is on show, so the roll is seen from its start (Rolling takes a value in its first second as an arrival).
      roll.current = window.setTimeout(() => setFresh(false), 1100)
    }
    document.addEventListener('visibilitychange', seen)
    seen()
    return () => (document.removeEventListener('visibilitychange', seen), clearTimeout(roll.current))
  }, [fresh, seenAs, today])
  // A count with no ring (the goals past the third: "+2").
  if (!ring && number) return <Count text={number} />
  if (!ring) return (
    <svg aria-hidden data-ring-dot viewBox="0 0 18 18" className="size-[18px]">
      <circle cx="9" cy="9" r="7.75" style={{ fill: words.dot ?? 'var(--popover)' }} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
    </svg>
  )
  const shown = fresh && days !== null ? String(days + 1) : number
  const gone = Math.min(1, Math.max(0, ring.gone))
  const size = shown.length <= 2 ? (unit ? 14 : 17) : shown.length === 3 ? (unit ? 12 : 14.5) : 9.5
  return (
    <span data-ring-mark className="relative grid size-[40px] place-items-center">
      <svg aria-hidden data-ring viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90">
        <circle cx="20" cy="20" r={R} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={3} />
        <circle cx="20" cy="20" r={R} fill="none" strokeWidth={3} strokeLinecap="round"
          strokeDasharray={`${ROUND * (fresh ? Math.max(0, gone - 0.04) : gone)} ${ROUND}`}
          style={{ stroke: gold ? 'var(--notch-gold)' : (warm ?? ring.ink), transition: still() ? undefined : 'stroke 200ms var(--mf-ease), stroke-dasharray 900ms var(--mf-ease)' }} />
      </svg>
      <span data-ring-number className="relative flex flex-col items-center font-heading leading-none font-semibold tabular-nums" style={{ fontSize: size, letterSpacing: shown.length >= 3 ? '-0.02em' : undefined }}>
        {days !== null ? <Rolling text={shown} eager up={false} /> : shown}
        {unit && <span data-ring-unit className="mt-px text-[8.5px] leading-none font-medium text-muted-foreground">{unit}</span>}
      </span>
      {/* It needs you: one small still dot on the rim, as an unread mark, in the ink: a red one would read as an alarm. */}
      {needs && <span data-ring-needs aria-hidden className="absolute top-[3px] right-[3px] size-[7px] rounded-full bg-foreground" />}
    </span>
  )
}
