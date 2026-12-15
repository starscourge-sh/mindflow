import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { motion, useAnimationControls, type TargetAndTransition, type Transition } from 'motion/react'
import { CornerDownLeft, Hash, Mic, MousePointer2, Paperclip, Search } from 'lucide-react'
import { still } from '@/lib/motion'

/**
 * Settings' pictures of quick capture: a small true drawing of the box with its real parts (the field and its words,
 * the kind chip, the buttons along its foot, the tabs), showing just what a setting changes. Each is still, in the
 * setting's state, until it plays: every time the pointer comes onto its setting's row, and once when its switch
 * turns on, showing the change happen. With Reduce motion (or Motion off) it never plays: it shows the state it is in.
 */

/**
 * Calls `enter` each time the pointer comes onto the setting's whole row (`[data-setting]`), not only onto the small
 * picture: pointing at the row's words or its switch played nothing, so a picture seemed to play only sometimes (the
 * owner, 15 Dec: "neither works every time just sometimes"). Every example in Settings that plays on pointing uses this.
 */
export function useRowEnter(own: RefObject<HTMLElement | null>, enter: () => void): void {
  const latest = useRef(enter)
  latest.current = enter
  useEffect(() => {
    const row = own.current?.closest<HTMLElement>('[data-setting]') ?? own.current
    if (!row) return
    const go = (): void => latest.current()
    row.addEventListener('pointerenter', go)
    return () => row.removeEventListener('pointerenter', go)
  }, [own])
}

/**
 * A round of play: a number that goes up on each pointing and when the switch turns on. Each round is started by
 * hand (`usePart`), so a new round always plays from where the drawing is, whatever the last one did. It used to be a
 * flag cleared when the animation said it had finished; an animation cut short never says so, the flag stayed up,
 * and every later pointing did nothing.
 */
function usePlay(on: boolean, can = true): { round: number; desk: RefObject<HTMLSpanElement | null> } {
  const [round, setRound] = useState(0)
  const desk = useRef<HTMLSpanElement>(null)
  const was = useRef(on)
  useEffect(() => {
    if (on && !was.current && !still()) setRound((n) => n + 1)
    was.current = on
  }, [on])
  useRowEnter(desk, () => void (can && !still() && setRound((n) => n + 1)))
  return { round, desk }
}

type Values = Record<string, number>
/**
 * One moving part of a drawing: it glides to `rest` whenever the setting changes, and plays `played` (keyframes that
 * end at `rest`) on each new round. Each start stops the one before, so nothing waits on another to finish.
 */
function usePart(rest: Values, played: TargetAndTransition, round: number): ReturnType<typeof useAnimationControls> {
  const part = useAnimationControls()
  const plays = useRef(played)
  plays.current = played
  const restKey = JSON.stringify(rest)
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) return void (mounted.current = true)
    void part.start({ ...rest, transition: REST })
  }, [restKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (round) void part.start({ transition: PLAY, ...plays.current })
  }, [round, part])
  return part
}

/** Keyframes for each value: from where it is, to the setting off, then on, held, then back to the state it is in. */
const play = (rest: Values, off: Values, on: Values): TargetAndTransition =>
  Object.fromEntries(Object.keys(rest).map((key) => [key, [null, off[key], off[key], on[key], on[key], rest[key]]])) as TargetAndTransition
const PLAY: Transition = { duration: 2.6, times: [0, 0.12, 0.3, 0.5, 0.86, 1], ease: 'easeInOut' }
const REST: Transition = { duration: 0.25, ease: 'easeInOut' }

/** The frame every picture sits in: a bit of desktop, so the box reads as a window on it. */
function Desk({ children, desk, label }: { children: ReactNode; desk: RefObject<HTMLSpanElement | null>; label: string }): React.JSX.Element {
  return (
    <span ref={desk} aria-hidden data-capture-preview={label}
      className="relative block h-[84px] w-[156px] shrink-0 overflow-hidden rounded-lg border bg-[color-mix(in_oklab,var(--accent)_45%,var(--background))]">
      {children}
    </span>
  )
}

/** The words in the box, as it asks for them. */
const Field = ({ words = 'Write a thought…' }: { words?: string }): React.JSX.Element => (
  <span className="block truncate text-[0.4706rem] leading-[0.5882rem] text-muted-foreground">{words}</span>
)
/** The kind chip, as the box's row of fields shows it. */
const Chip = ({ children }: { children: ReactNode }): React.JSX.Element => (
  <span className="rounded-full border border-foreground/15 px-[0.2941rem] text-[0.3824rem] leading-[0.5882rem] text-muted-foreground">{children}</span>
)
/** The buttons along the box's foot. */
const Buttons = (): React.JSX.Element => (
  <span className="flex items-center gap-[0.2941rem] text-muted-foreground [&_svg]:size-[0.4706rem]">
    <Hash /><Paperclip /><Mic />
    <span className="grid h-[11px] w-[13px] place-items-center rounded-[3px] border border-foreground/20 text-foreground"><CornerDownLeft /></span>
  </span>
)

/** The whole box: its field, a chip, and its buttons along the foot (`buttons`: how much they show, 0 to 1, or played). */
function Box({ buttons, shown = 1, className = '', few = false }: { buttons?: ReturnType<typeof useAnimationControls>; /** How much the buttons show at rest. */ shown?: number; className?: string; /** Room for the kind chip alone. */ few?: boolean }): React.JSX.Element {
  return (
    <span className={`absolute flex flex-col justify-between rounded-[7px] border border-foreground/15 bg-popover px-[0.4118rem] pt-[0.3529rem] pb-[0.2941rem] shadow-[0_2px_8px_-2px_rgb(0_0_0/0.3)] ${className}`}>
      <Field />
      <span className="flex items-center justify-between">
        <span className="flex gap-[0.1765rem]"><Chip>Note</Chip>{!few && <Chip>Who</Chip>}</span>
        <motion.span initial={{ opacity: shown }} animate={buttons}><Buttons /></motion.span>
      </span>
    </span>
  )
}

/** “Dim quick capture”: the box over another app's window, fading to half once you click into that window. */
export function BoxDimPreview({ on, blur }: { on: boolean; blur: boolean }): React.JSX.Element {
  const shows = on && blur
  const { round, desk } = usePlay(shows, blur)
  const rest = { opacity: shows ? 0.5 : 1 }
  const box = usePart(rest, play(rest, { opacity: 1 }, { opacity: 0.5 }), round)
  // The pointer clicking into the other window, as it plays.
  const pointer = usePart({ x: 120, y: 60, opacity: 0 }, { x: [120, 120, 30, 30, 30], y: [60, 60, 34, 34, 34], opacity: [0, 1, 1, 1, 0], transition: { duration: 2.6, times: [0, 0.12, 0.3, 0.86, 1], ease: [0.42, 0, 0.58, 1] } }, round)
  return (
    <Desk label="dim" desk={desk}>
      {/* The other app: a window with its three dots and a page of lines. */}
      <span className="absolute top-[8px] left-[8px] h-[66px] w-[104px] rounded-[6px] border border-foreground/15 bg-background shadow-sm">
        <span className="flex gap-[0.1765rem] px-[0.2941rem] pt-[0.2353rem]">{['#ff5f57', '#febc2e', '#28c840'].map((c) => <span key={c} className="size-[0.2353rem] rounded-full" style={{ background: c }} />)}</span>
        <span className="mt-[0.3529rem] flex flex-col gap-[0.1765rem] px-[0.4706rem]">{[80, 95, 60, 88].map((w, i) => <span key={i} className="h-[2px] rounded-full bg-foreground/25" style={{ width: `${w}%` }} />)}</span>
      </span>
      <motion.span className="absolute inset-0" initial={rest} animate={box}>
        <Box few className="top-[30px] left-[50px] h-[44px] w-[98px]" />
      </motion.span>
      <motion.span className="absolute" initial={{ x: 120, y: 60, opacity: 0 }} animate={pointer}><MousePointer2 className="size-[0.5882rem] fill-foreground text-background" /></motion.span>
    </Desk>
  )
}

/** “Hide capture buttons”: the buttons along the box's foot out of sight, fading in as the pointer comes near. */
export function HideButtonsPreview({ on }: { on: boolean }): React.JSX.Element {
  const { round, desk } = usePlay(on)
  const rest = { opacity: on ? 0 : 1 }
  const buttons = usePart(rest, play(rest, { opacity: 0 }, { opacity: 1 }), round)
  const pointer = usePart({ x: 150, y: 70, opacity: 0 }, { x: [150, 150, 150, 112, 112, 150], y: [70, 70, 70, 56, 56, 70], opacity: [0, 1, 1, 1, 1, 0] }, round)
  return (
    <Desk label="hide-buttons" desk={desk}>
      <Box className="top-[16px] left-[14px] h-[50px] w-[128px]" buttons={buttons} shown={rest.opacity} />
      <motion.span className="absolute top-0 left-0" initial={{ x: 150, y: 70, opacity: 0 }} animate={pointer}>
        <MousePointer2 className="size-[0.5882rem] fill-foreground text-background" />
      </motion.span>
    </Desk>
  )
}

/** The box with its side panel beside it, cut to whatever width it is given. */
const PanelBox = (): React.JSX.Element => (
  <>
    <span className="flex w-[86px] shrink-0 flex-col justify-between px-[0.3529rem] pt-[0.3529rem] pb-[0.2941rem]">
      <Field words="Write a thought…" />
      <span className="flex items-center justify-between"><Chip>Note</Chip><span className="text-muted-foreground [&_svg]:size-[0.4706rem]"><CornerDownLeft /></span></span>
    </span>
    <span className="flex w-[52px] shrink-0 flex-col gap-[2px] border-l border-foreground/10 bg-foreground/[0.03] p-[0.2353rem] text-[0.3824rem] leading-[0.5294rem] text-muted-foreground">
      {['Inbox', 'Tasks', 'Review', 'Saved'].map((one, i) => <span key={one} className={`rounded-[2px] px-[0.1765rem] ${i === 0 ? 'bg-foreground/10 text-foreground' : ''}`}>{one}</span>)}
    </span>
  </>
)

/** “Keep quick capture centred”: its panel opening, the box growing on both sides about the screen's middle, or to the right. */
export function CentredPreview({ on }: { on: boolean }): React.JSX.Element {
  const { round, desk } = usePlay(on)
  const rest = { width: 88, left: 34 }
  const box = usePart(rest, { width: [null, 88, 88, 140, 140, 88], left: on ? [null, 34, 34, 8, 8, 34] : 34 }, round)
  return (
    <Desk label="centred" desk={desk}>
      {/* The middle of the screen. */}
      <span className="absolute inset-y-[6px] left-[78px] border-l border-dashed border-foreground/30" />
      <motion.span className="absolute top-[14px] flex h-[56px] overflow-hidden rounded-[7px] border border-foreground/15 bg-popover shadow-[0_2px_8px_-2px_rgb(0_0_0/0.3)]"
        initial={rest} animate={box}>
        <PanelBox />
      </motion.span>
    </Desk>
  )
}

/** “Side panel in quick capture”: Inbox, Tasks, Review and Saved sliding in beside the box. */
export function SidePanelPreview({ on }: { on: boolean }): React.JSX.Element {
  const { round, desk } = usePlay(on)
  const rest = { width: on ? 140 : 88 }
  const box = usePart(rest, play(rest, { width: 88 }, { width: 140 }), round)
  return (
    <Desk label="side-panel" desk={desk}>
      <motion.span className="absolute top-[14px] left-[8px] flex h-[56px] overflow-hidden rounded-[7px] border border-foreground/15 bg-popover shadow-[0_2px_8px_-2px_rgb(0_0_0/0.3)]"
        initial={rest} animate={box}>
        <PanelBox />
      </motion.span>
    </Desk>
  )
}

/** “One line to start”: a single line, Spotlight's way, growing into the whole box once there is more to show. */
export function OneLinePreview({ on }: { on: boolean }): React.JSX.Element {
  const { round, desk } = usePlay(on)
  const tall = { height: 52, borderRadius: 7 }
  const line = { height: 18, borderRadius: 9 }
  const rest = on ? line : tall
  const box = usePart(rest, play(rest, tall, line), round)
  return (
    <Desk label="one-line" desk={desk}>
      <motion.span className="absolute top-[14px] left-[14px] flex w-[128px] flex-col overflow-hidden border border-foreground/15 bg-popover px-[0.4118rem] shadow-[0_2px_8px_-2px_rgb(0_0_0/0.3)]"
        initial={rest} animate={box}>
        <span className="flex h-[16px] shrink-0 items-center gap-[0.2353rem]"><Search className="size-[0.4706rem] text-muted-foreground" /><Field /></span>
        <span className="mt-auto mb-[0.2941rem] flex items-center justify-between"><span className="flex gap-[0.1765rem]"><Chip>Note</Chip><Chip>Who</Chip></span><Buttons /></span>
      </motion.span>
    </Desk>
  )
}

/** “Glance tabs”: Write, Notes and Today standing on the one line, and Today's glance opening under it. */
export function GlancePreview({ on, oneLine }: { on: boolean; oneLine: boolean }): React.JSX.Element {
  const shows = on && oneLine
  const { round, desk } = usePlay(shows, oneLine)
  const tabsRest = { opacity: shows ? 1 : 0 }
  const tabs = usePart(tabsRest, play(tabsRest, { opacity: 0 }, { opacity: 1 }), round)
  const glanceRest = { height: 0, opacity: 0 }
  const glance = usePart(glanceRest, play(glanceRest, { height: 0, opacity: 0 }, { height: 30, opacity: 1 }), round)
  return (
    <Desk label="glance" desk={desk}>
      <span className="absolute top-[12px] left-[14px] w-[128px]">
        <motion.span className="flex gap-[2px] pl-[0.4706rem] text-[0.3824rem] leading-[0.5294rem]" initial={tabsRest} animate={tabs}>
          {['Write', 'Notes', 'Today'].map((one) => (
            <span key={one} className={`relative z-10 -mb-px rounded-t-[3px] border border-b-0 px-[0.2353rem] ${one === 'Today' ? 'border-foreground/15 bg-popover text-foreground' : 'border-transparent text-muted-foreground'}`}>{one}</span>
          ))}
        </motion.span>
        <span className="flex h-[18px] items-center gap-[0.2353rem] rounded-[9px] border border-foreground/15 bg-popover px-[0.4118rem] shadow-[0_2px_8px_-2px_rgb(0_0_0/0.3)]"><Search className="size-[0.4706rem] text-muted-foreground" /><Field words="Add a task for today" /></span>
        {/* Today's glance: the day's events and tasks, under the line. */}
        <motion.span className="mx-[0.3529rem] flex flex-col overflow-hidden rounded-b-[6px] border border-t-0 border-foreground/15 bg-popover px-[0.3529rem] text-[0.3824rem] leading-[0.5882rem] text-muted-foreground"
          initial={glanceRest} animate={glance}>
          <span className="pt-[0.1765rem]"><span className="text-foreground">9:30</span> Seminar, room 4</span>
          <span>○ Return the library books</span>
        </motion.span>
      </span>
    </Desk>
  )
}
