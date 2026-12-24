import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { useSurface } from '@/lib/use-alive'
import { still } from '@/lib/motion'
import { wornStyle } from '@/lib/theme'
import { carryWindow } from '@/lib/carry'
import { Grabber } from './grabber'
import { TipPlace } from './ui'
import { NOTCH, TIMER_ROOM } from '../../../../main/notch-place'
import type { TimerPlace } from '../../../../main/timer-place'
import './timer.css'

/** The pill's width and its height at rest, the card's in it, and the room its window keeps round it for its grabber and its shadow. */
const WIDE = 316
export const REST = 46
const CARD = 306
const TOP = 14
const BELOW = 28
/** The room a tip opening below needs, given to the window while one may open. */
const TIP_ROOM = 34
/** The room beside the Mac's notch for the mark at its left and the time at its right, both sides together. */
const WINGS = 124

/** Where the timer is on the strip at the screen's edge, as the strip draws itself (notch.tsx), and how it tells the strip what room it needs. */
export type Strip = { edge: 'left' | 'right'; first: number; top: number; bottom: number; open: string | null; tell: (now: { open: boolean; tall: number; up: boolean }) => void }
export const StripRoom = createContext<Strip | null>(null)

export type ShellProps = {
  place: TimerPlace
  tone: 'work' | 'break' | 'up'
  open: boolean
  /** Its name and how it stands, said beside it on the strip and under it in the notch while it is pointed at; `tells`: said anyway. */
  name: string
  said: string
  tells?: boolean
  /** Small: the pill's row; for the notch its mark and its time; for the strip what is in its ring. */
  row?: ReactNode
  mark?: ReactNode
  time?: ReactNode
  ring?: ReactNode
  /** On the strip, where its ring was while it is open. */
  aside?: ReactNode
  /** Open. */
  card?: ReactNode
  /** Going: it slides away before its window does. */
  leaving?: boolean
  /** What is asked after a session: it stays where it is until it is answered. */
  fixed?: boolean
  /** What a press on it does, said for who cannot see it. */
  label: string
  onPress: () => void
  onMenu?: (event: React.MouseEvent) => void
  /** The pointer has come onto it, or left it. */
  onOver?: (on: boolean) => void
  /** A file carried over it. */
  onFile?: { over: (on: boolean) => void; drop: (file: File) => void }
  /** Marks the walks read it by. */
  marks?: Record<`data-${string}`, string | number | boolean | undefined>
}

/** How tall it last was open or shut, and when it was last on screen: what takes its place starts from there, with no second arrival. */
const last = { tall: REST, at: -Infinity }

/** How tall what is inside is: measured, since the log, an attachment or a question change it. */
export function useTall(): [(node: HTMLDivElement | null) => void, number] {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [tall, setTall] = useState(0)
  useLayoutEffect(() => {
    if (!node) return
    const measure = (): void => setTall(node.offsetHeight)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    return () => watch.disconnect()
  }, [node])
  return [setNode, tall]
}

/**
 * The window's height: grown before the timer opens into it, and taken back once it has shut, so it is only ever as tall
 * as what it shows and nothing round it stops taking clicks. Gives back the room there is now.
 */
function useRoom(want: number): number {
  const [room, setRoom] = useState(0)
  useEffect(() => {
    if (want === room) return
    const ask = (): void => void window.api.focusSize(want).then(() => setRoom(want))
    if (want > room || !room) return ask()
    const later = setTimeout(ask, still() ? 0 : 480)
    return () => clearTimeout(later)
  }, [want, room])
  return room
}

/**
 * One press, two things: let go where it was, it opens (or folds) the timer; moved a little first, it carries it. The hand
 * is held by the page itself (#root), which stays while the timer changes shape under it, from the strip to a pill to the
 * Mac's notch. `lift`: told as a carry begins, before the first move; null, it is not carried.
 */
function useHands(lift?: (() => void) | null): Pick<React.HTMLAttributes<HTMLElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onClickCapture'> {
  const press = useRef<PointerEvent | null>(null)
  const slid = useRef(false)
  return {
    onPointerDown: (event) => {
      slid.current = false
      const on = event.target as Element
      press.current = lift !== null && event.button === 0 && !on.closest('input, textarea, video, a, button:not([data-timer-press])') ? event.nativeEvent : null
    },
    onPointerMove: (event) => {
      const down = press.current
      if (!down || slid.current || !(event.buttons & 1) || Math.hypot(event.screenX - down.screenX, event.screenY - down.screenY) < 6) return
      slid.current = true
      press.current = null
      lift?.()
      carryWindow(down, document.getElementById('root')!)
    },
    onPointerUp: () => void (press.current = null),
    onClickCapture: (event) => void (slid.current && ((slid.current = false), event.stopPropagation()))
  }
}

const fileHands = (file: ShellProps['onFile']): React.HTMLAttributes<HTMLElement> => {
  if (!file) return {}
  const has = (event: DragEvent): boolean => event.dataTransfer.types.includes('Files')
  return {
    onDragEnter: (event) => has(event) && (event.preventDefault(), file.over(true)),
    onDragOver: (event) => has(event) && event.preventDefault(),
    onDragLeave: (event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && file.over(false),
    onDrop: (event) => {
      file.over(false)
      const one = event.dataTransfer.files[0]
      if (one) (event.preventDefault(), file.drop(one))
    }
  }
}

/**
 * What the session timer sits in: a pill of glass floating on the desktop, the Mac's notch grown wider, or the top of the
 * strip at the screen's edge. What is in it is the same in all three (focus-pill.tsx); only its shell changes.
 */
export function TimerShell(props: ShellProps): React.JSX.Element {
  const Shell = props.place.where === 'notch' ? InNotch : props.place.where === 'strip' ? OnStrip : Floating
  // Said as it leaves the screen, so what comes in its place within a moment (its end screen, the next session) carries on from it.
  useEffect(() => () => void (last.at = performance.now()), [])
  return <Shell {...props} />
}

/** The Mac's notch is black in every theme, so what stands in it wears the night's colours. */
const useLook = (where: string): string => {
  const surface = useSurface()
  return where === 'notch' ? 'dark' : surface
}

/** What every shell's own element carries. */
const useShared = ({ place, tone, open, onMenu, onOver, onFile, marks }: ShellProps, lift?: (() => void) | null): Record<string, unknown> => ({
  'data-look': useLook(place.where), 'data-tone': tone, 'data-open': open ? '' : undefined, 'data-flat': wornStyle() === 'paper' ? '' : undefined,
  ...marks, ...useHands(lift), ...fileHands(onFile),
  onPointerEnter: () => onOver?.(true), onPointerLeave: () => onOver?.(false),
  onContextMenu: (event: React.MouseEvent) => onMenu && (event.preventDefault(), onMenu(event))
})

/** The open card is seen only within its glass while that grows and goes back: its words stood on the desktop for a moment. */
const Within = ({ cut, children }: { cut: string; children: ReactNode }): React.JSX.Element => (
  <div data-timer-within className="pointer-events-none absolute inset-0" style={{ clipPath: cut }}>{children}</div>
)

/** The press itself: a button as large as what it opens, under what is drawn on it, so a key on top is still its own. */
const Press = ({ label, open, onPress, className = 'absolute inset-0', style }: { label: string; open: boolean; onPress: () => void; className?: string; style?: CSSProperties }): React.JSX.Element => (
  <button type="button" data-timer-press aria-label={label} aria-expanded={open} onClick={onPress} style={style} className={`${className} cursor-pointer rounded-[inherit] outline-none focus-visible:bg-foreground/[0.07]`} />
)

function Floating(props: ShellProps): React.JSX.Element {
  const { open, row, card, leaving, label, onPress } = props
  const [inner, tall] = useTall()
  const [tipping, setTipping] = useState(false)
  const full = card && open ? Math.max(REST, tall + 28) : REST
  const want = Math.ceil(TOP + full + BELOW + (open || tipping ? TIP_ROOM : 0))
  const room = useRoom(want)
  // Only as tall as the window already is: it opens once there is room for it.
  const target = open ? Math.max(REST, Math.min(full, room - TOP - BELOW - TIP_ROOM)) : REST
  const [arrives] = useState(() => performance.now() - last.at > 400)
  // From the height of what was here a moment ago, in the frame it is first drawn.
  const [height, setHeight] = useState(() => (arrives ? REST : last.tall))
  useEffect(() => {
    last.tall = target
    const frame = requestAnimationFrame(() => setHeight(target))
    return () => cancelAnimationFrame(frame)
  }, [target])
  return (
    <TipPlace.Provider value={{ side: 'bottom', inset: 14, onShow: setTipping }}>
      <div data-clear className="mf-floating flex h-screen items-start justify-center overflow-hidden" style={{ paddingTop: TOP }}>
        <div data-timer="free" {...useShared(props)} className={`group relative shrink-0 text-[14px] ${leaving ? 'mf-timer-out' : arrives ? 'mf-timer-in' : ''}`} style={{ width: WIDE, height }}>
          <Grabber label="Move the timer" />
          <div data-timer-glass><span data-timer-sheet /></div>
          <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
            {row && (
              <div data-timer-small data-gone={open ? '' : undefined} inert={open} className="absolute inset-x-0 top-0" style={{ height: REST }}>
                <Press label={label} open={open} onPress={onPress} />
                {/* A key at its end stands as far from the edge as from the top; with one, the row closes up so a name of three words fits. */}
                <div className="pointer-events-none relative flex h-full items-center gap-2.5 px-4 has-[>.timer-key]:gap-2 has-[>.timer-key:last-child]:pr-[11px]">{row}</div>
              </div>
            )}
            {card && <div data-timer-card data-gone={open ? undefined : ''} inert={!open} className="absolute inset-x-4 top-[14px]"><div ref={inner}>{card}</div></div>}
          </div>
        </div>
      </div>
    </TipPlace.Provider>
  )
}

/** The notch grown: flush with the top of the screen and flaring into it. */
const hung = (middle: number, { w, h, r }: { w: number; h: number; r: number }): string => {
  const a = middle - w / 2, z = middle + w / 2
  return `M${a - 7} 0C${a - 2} 0 ${a} 2 ${a} 7L${a} ${h - r}C${a} ${h - r * 0.35} ${a + r * 0.35} ${h} ${a + r} ${h}L${z - r} ${h}C${z - r * 0.35} ${h} ${z} ${h - r * 0.35} ${z} ${h - r}L${z} 7C${z} 2 ${z + 2} 0 ${z + 7} 0Z`
}

function InNotch(props: ShellProps): React.JSX.Element {
  const { place: { notch, notchWidth }, open, name, said, tells, mark, time, card, leaving, label, onPress, onOver } = props
  const [inner, tall] = useTall()
  const [near, setNear] = useState(false)
  const small = notchWidth + WINGS
  const wide = Math.max(CARD + 32, small)
  const full = notch + 14 + tall + 14
  const room = useRoom(Math.ceil(open ? full + BELOW + TIP_ROOM : notch + BELOW + 28))
  const says = !open && !leaving && (near || !!tells)
  // It comes out of the notch and goes back into it: drawn first as the notch itself.
  const [out, setOut] = useState(() => performance.now() - last.at <= 400)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOut(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const shape = !out || leaving ? { w: notchWidth, h: notch, r: 9 }
    : open && room >= Math.ceil(full + BELOW + TIP_ROOM) ? { w: wide, h: full, r: 24 } : { w: small, h: says ? notch + 28 : notch, r: says ? 17 : 11 }
  const [middle, setMiddle] = useState(() => innerWidth / 2)
  useEffect(() => {
    const read = (): void => setMiddle(innerWidth / 2)
    addEventListener('resize', read)
    return () => removeEventListener('resize', read)
  }, [])
  const path = `path("${hung(middle, shape)}")`
  const shared = useShared({ ...props, onOver: (on) => (setNear(on), onOver?.(on)) })
  return (
    <TipPlace.Provider value={{ side: 'bottom', clearTop: notch + 2, inset: 14 }}>
      <div data-clear data-timer="notch" {...shared} className="mf-floating pointer-events-none fixed inset-0 overflow-hidden text-[14px]">
        <svg aria-hidden data-clear className="absolute inset-0 size-full">
          <path data-timer-shade style={{ d: path } as CSSProperties} />
          <path data-timer-ink style={{ d: path } as CSSProperties} />
        </svg>
        <span data-timer-sheet style={{ clipPath: path }} />
        {!leaving && (mark || time) && (
          <div data-timer-small data-notch-band data-gone={open ? '' : undefined} inert={open} className="pointer-events-auto absolute top-0" style={{ left: middle - small / 2, width: small, height: says ? notch + 28 : notch }}>
            <Press label={label} open={open} onPress={onPress} className="absolute inset-0" style={{ borderRadius: '0 0 11px 11px' }} />
            <div className="pointer-events-none relative flex items-center justify-between pr-[13px] pl-[11px] text-[13px] font-semibold tabular-nums" style={{ height: notch }}>{mark}{time}</div>
            <div data-notch-says className={`pointer-events-none absolute inset-x-[14px] flex justify-center gap-2 text-[13px] whitespace-nowrap transition-opacity duration-200 ${says ? 'opacity-100 delay-100' : 'opacity-0'}`} style={{ top: notch + 1 }}>
              <span className="private-text min-w-0 truncate font-[550]">{name}</span><span className="shrink-0 text-muted-foreground tabular-nums">{said}</span>
            </div>
          </div>
        )}
        {card && <Within cut={path}><div data-timer-card data-gone={open ? undefined : ''} inert={!open} className="pointer-events-auto absolute" style={{ left: middle - CARD / 2, width: CARD, top: notch + 14 }}><div ref={inner}>{card}</div></div></Within>}
      </div>
    </TipPlace.Provider>
  )
}

/**
 * On the strip: its topmost ring, a faint line between it and the goals. Open, the strip's own glass swells round its card
 * (notch.tsx draws it), and the ring gives its place to the session's sound.
 */
function OnStrip(props: ShellProps): React.JSX.Element | null {
  const strip = useContext(StripRoom)
  const { open, name, said, tells, tone, ring, aside, card, leaving, fixed, label, onPress } = props
  const [inner, tall] = useTall()
  const tell = strip?.tell
  const up = tone === 'up' || !!tells
  useLayoutEffect(() => tell?.({ open, tall, up }), [tell, open, tall, up])
  useLayoutEffect(() => () => tell?.({ open: false, tall: 0, up: false }), [tell])
  const shared = useShared(props, fixed ? null : () => window.api.liftTimer())
  if (!strip) return null
  const { edge, first, top, bottom } = strip
  const at = first - TIMER_ROOM
  const sheet = open ? { height: bottom - top, width: NOTCH.wide + NOTCH.card } : { height: first - 8 - top, width: NOTCH.wide }
  return (
    <TipPlace.Provider value={{ side: 'bottom', inset: 14 }}>
      <div data-clear data-timer="strip" {...shared} className={`pointer-events-none absolute inset-0 text-[14px] transition-opacity duration-200 ${leaving ? 'opacity-0' : ''}`}>
        {/* The paper is only where the timer is: its own end of the strip, down to the line above the goals (it ran on over the
            first goal's ring), or its whole card, cut to the glass by notch.tsx. */}
        <span className="absolute inset-0" style={{ clipPath: `inset(${top - NOTCH.flare}px ${edge === 'right' ? 0 : `calc(100% - ${sheet.width}px)`} calc(100% - ${top + sheet.height}px) ${edge === 'left' ? 0 : `calc(100% - ${sheet.width}px)`})` }}><span data-timer-sheet data-cut /></span>
        {ring && (
          <span data-timer-small data-gone={open ? '' : undefined} inert={open} className="absolute inset-0">
            <span data-timer-ring className="pointer-events-auto absolute grid size-[40px] place-items-center rounded-full" style={{ [edge]: (NOTCH.wide - NOTCH.ring) / 2, top: at }}>
              <Press label={label} open={open} onPress={onPress} />
              <span className="pointer-events-none grid size-full place-items-center">{ring}</span>
              <span data-notch-pill data-tells={tells ? '' : undefined} aria-hidden style={{ [edge]: NOTCH.wide + NOTCH.gap - (NOTCH.wide - NOTCH.ring) / 2 }} className="pointer-events-none absolute top-0 flex h-[40px] items-center gap-[9px] rounded-[20px] px-[17px] whitespace-nowrap">
                <span className="private-text max-w-[240px] truncate text-[15px] leading-[17px] font-medium">{name}</span>
                <span className="text-[14px] text-muted-foreground tabular-nums">{said}</span>
              </span>
            </span>
          </span>
        )}
        {aside && open && <span className="pointer-events-auto absolute" style={{ [edge]: (NOTCH.wide - 26) / 2, top: top + 15 }}>{aside}</span>}
        {card && <Within cut="var(--strip-shape)"><div data-timer-card data-gone={open ? undefined : ''} inert={!open} className="pointer-events-auto absolute" style={{ [edge]: NOTCH.wide + 8, width: CARD, top: top + 14 }}><div ref={inner}>{card}</div></div></Within>}
      </div>
    </TipPlace.Provider>
  )
}
