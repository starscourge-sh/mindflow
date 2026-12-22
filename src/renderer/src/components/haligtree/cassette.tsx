import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { motion, useAnimationFrame, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react'
import { still } from '@/lib/motion'
import { useDecoded } from '@/lib/decoded'
import { cutFor } from '@/lib/picture-focus'
import { DRAWINGS, NOISE, spreadPick } from './grain'

/**
 * The cassette every recording is drawn as (files-records.tsx), made as the real thing is (the owner, 16 Dec: "very
 * tacky and low effort. i want hyperrealistic, and use the drawings as artfworkds"; "realisism is the cure to
 * tackiness", "in motion and ui"). Its parts are counted off the owner's three pictures
 * (Studio/research/voice-cassette-16dec): a moulded charcoal shell with its grain, its stepped sides and top edge,
 * one light from the top left and the shadows that light makes; five cross-head screws; a paper label in its recess,
 * cut at the two top corners, printed with one of the app's paper drawings in the label's own ink; a dark window with
 * two toothed hubs, the wound tape and a scale behind its pane; the raised foot with its holes, the pad's felt and
 * spring in the head opening; the side's number moulded in. Every word on it is a fact about the recording.
 *
 * Its colours are the book's (files-records.css, `.files-tape`): the label's paper, band and ink are shades of the
 * accent, the plastic a charcoal in the page's hue, so every theme follows. `fill` is how much tape it holds.
 * Playing, the tape runs at one speed as a real one does: the fuller spool turns slower, the emptier faster, the
 * supply thins as the take-up grows, the hubs come up to speed and coast to rest. Motion off: still.
 * Parts leave as it gets smaller, in this order (files-records.css): small print and the scale's figures, then the
 * typed row, the ticks and the moulded mark, then the screws' slots, the grain and the print.
 */

/** Paint from the CSS custom properties files-records.css sets; SVG attributes cannot read var(), styles can. */
const paint = (name: string): CSSProperties => ({ fill: `var(--cs-${name})` })
const line = (name: string): CSSProperties => ({ stroke: `var(--cs-${name})` })

/** The shell's outline: its top corners rounder than its foot, its sides stepping out a hair over the lower third, as a cassette's do where its shell thickens for the heads. */
const BODY = 'M11 .5H309a8 8 0 0 1 8 8V126l2.4 2.5V178l-2.4 2.5V196a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7V180.5L.6 178V128.5L3 126V8.5a8 8 0 0 1 8-8Z'
/** The label's recess and the label lying in it: both cut at the two top corners, where the screws sit. */
const RECESS = 'M23.5 11H296.5L307.5 22V149H12.5V22Z'
const LABEL = 'M24 12H296L306.5 22.5V148H13.5V22.5Z'
const KEYLINE = 'M25.2 14.6H294.8L303.9 23.7V145.4H16.1V23.7Z'
/** The raised foot the heads reach in under. */
const FOOT = 'M56 154.5H264L279 203H41Z'
/** Where the two hubs sit, and the row they share. */
const LEFT = 90
const RIGHT = 230
const HUBS = 91
/**
 * A spool with no tape on it, and one holding an hour, in the drawing's units. Drawn at a little over half their true
 * size against the shell (a real hub is 22mm across in a 100mm shell), so the wound tape shows round the hub inside
 * the window as it does through a clear shell; the tape's speed is scaled with them, so the hubs turn as fast as
 * real ones do.
 */
const BARE = 20
const FULL = 46
/** A tape runs at 4.76cm a second: in the spools' own scale. */
const SPEED = 84
/** The clear pane over the reels. */
const PANE = { x: 69, y: 68, width: 182, height: 46, rx: 6.5 }
/** A ring, for a wheel with a hole through it. */
const ring = (cx: number, cy: number, out: number, inn: number): string =>
  `M${cx - out} ${cy}a${out} ${out} 0 1 0 ${out * 2} 0a${out} ${out} 0 1 0 ${-out * 2} 0ZM${cx - inn} ${cy}a${inn} ${inn} 0 1 0 ${inn * 2} 0a${inn} ${inn} 0 1 0 ${-inn * 2} 0Z`
/** How long the reels take to follow the tape, in seconds: they have weight, so they come up to speed and coast. */
const LAG = 0.28
const DEG = 180 / Math.PI

/** The share of its size one letter of the label's face takes across, on the generous side, so a line never runs past its room. */
const WIDE = 0.5
/** The room each line of the name has: the first sits beside the side's tab. */
const ROOM = [226, 274, 274]
/**
 * The recording's name set whole on the label: as large as one line holds, else two lines, else three smaller ones.
 * Never cut: a name longer than that is shared over three lines, each pressed to its room.
 */
const setName = (name: string): { size: number; lines: string[]; rows: number[] } => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  for (const [size, rows] of [[22, [36.5]], [15.5, [26, 42.5]], [11, [21.5, 32.5, 43.5]]] as const) {
    const lines: string[] = []
    for (const word of words) {
      const last = lines.length - 1
      if (last >= 0 && `${lines[last]} ${word}`.length * size * WIDE <= ROOM[last]) lines[last] = `${lines[last]} ${word}`
      else lines.push(word)
    }
    if (lines.length <= rows.length && lines.every((one, at) => one.length * size * WIDE <= ROOM[at])) return { size, lines, rows: [...rows] }
  }
  const share = Math.ceil(name.length / 3)
  const lines = ['']
  for (const word of words) {
    const last = lines.length - 1
    if (lines[last] && lines[last].length + word.length > share && lines.length < 3) lines.push(word)
    else lines[last] = lines[last] ? `${lines[last]} ${word}` : word
  }
  return { size: 11, lines, rows: [21.5, 32.5, 43.5] }
}

/** The drawings a label is printed with: all but one, a sheet of small studies that prints as scratches at a label's size (read on the 24-tape sheet, 16 Dec). */
const PRINTS = DRAWINGS.filter((one) => one.id !== 'drawing:44549.webp')

/** The reels kept running, frame by frame, only while there is something to move. */
function Running({ step }: { step: (seconds: number) => void }): null {
  useAnimationFrame((_, delta) => step(Math.min(delta, 64) / 1000))
  return null
}

/** Where a picture lies so that its label shows the part the one rule keeps (lib/picture-focus.ts), in the drawing's units; null until it is known. */
function usePrint(src: string | undefined): { x: number; y: number; w: number; h: number } | null {
  const [print, setPrint] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    const image = new Image()
    image.src = src
    void image.decode().then(() => cutFor(src, image, 294 / 136)).then((cut) => {
      const share = 294 / cut.w
      if (live) setPrint({ x: cut.x * share, y: cut.y * share, w: image.naturalWidth * share, h: image.naturalHeight * share })
    }, () => undefined)
    return () => void (live = false)
  }, [src])
  return print
}

export function Cassette({ title, side = 'A', stamp, day, length, notes = [], seed, picture, fill = 0.5, seconds, turning = false, played, words = true, label, className = '', style }: {
  /** Printed on the label, whole. */
  title: string
  /** Its side, the tape's own mark: on the label's tab, and moulded into the shell as its number. */
  side?: 'A' | 'B'
  /** Typed at the left of the row under its name: a true word about when it was made (its weekday). Left out, the row holds the day alone. */
  stamp?: string
  /** The day it was recorded, typed under its name. */
  day?: string
  /** How long it runs, printed large at the label's foot as a tape's length is. */
  length?: string
  /** Small print, a true fact about the recording a line (its size, the note it is kept in). */
  notes?: string[]
  /** What its drawing is picked from: the same recording, the same drawing (grain.tsx, spreadPick). */
  seed?: string
  /** One picture printed in its own colours over the whole label in the drawing's place, cut round the faces in it: its type is then in the paper's cream, its name large (a year's digest). */
  picture?: string
  /** How much tape it holds, 0 to 1. */
  fill?: number
  /** How long the recording runs, in seconds: how far the tape has to travel. */
  seconds?: number | null
  /** Set while it plays: the tape runs. */
  turning?: boolean
  /** Where the sound is, 0 to 1, as its player says it: the tape follows it from one spool to the other. Without it the hubs turn and the spools stay as they are. */
  played?: MotionValue<number>
  /** Off for a small one: its label keeps its print and its band, no type. */
  words?: boolean
  /** What a screen reader says it is. */
  label: string
  className?: string
  style?: CSSProperties
}): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const art = seed ? PRINTS[spreadPick('tape', seed, PRINTS.length)] : null
  // Decoded before it is drawn, as every paper drawing is (grain.tsx, PaperFill).
  useDecoded(art?.url)
  const print = usePrint(picture)
  const held = Math.min(1, Math.max(0, fill))
  const long = seconds && seconds > 0 ? seconds : 60
  const wound = (FULL * FULL - BARE * BARE) * held

  // Where the sound is, and where the tape is: the tape follows as reels with weight do.
  const own = useMotionValue(0)
  const place = played ?? own
  const run = useMotionValue(place.get())
  const leftTurn = useMotionValue(0)
  const rightTurn = useMotionValue(0)
  // How much tape there is can be learnt after the tape is drawn (a new recording's length is read from its sound):
  // the spools follow that too, not only where the sound is.
  const tape = useMotionValue(wound)
  useEffect(() => tape.set(wound), [tape, wound])
  const leftSpool = useTransform(() => Math.sqrt(BARE * BARE + tape.get() * (1 - Math.min(1, Math.max(0, run.get())))))
  const rightSpool = useTransform(() => Math.sqrt(BARE * BARE + tape.get() * Math.min(1, Math.max(0, run.get()))))
  const [live, setLive] = useState(false)
  // The tape's own speed when no player says where the sound is, as a share of full speed.
  const pace = useRef(0)
  const now = useRef({ turning, long })
  now.current = { turning, long }
  useEffect(() => {
    if (turning && !still()) setLive(true)
  }, [turning])
  // Moved while it rests (the player dragged to another place): the tape winds there.
  useMotionValueEvent(place, 'change', () => {
    if (played && !still()) setLive(true)
  })
  const step = (dt: number): void => {
    if (still()) return setLive(false)
    let ran: number
    if (played) {
      const from = run.get()
      const to = from + (played.get() - from) * (1 - Math.exp(-dt / LAG))
      ran = (to - from) * now.current.long * SPEED
      run.set(to)
      if (!now.current.turning && Math.abs(played.get() - to) * now.current.long * SPEED < 0.05) setLive(false)
    } else {
      pace.current += ((now.current.turning ? 1 : 0) - pace.current) * (1 - Math.exp(-dt / LAG))
      ran = pace.current * SPEED * dt
      if (!now.current.turning && pace.current < 0.004) (pace.current = 0, setLive(false))
    }
    // One length of tape leaves one spool and lands on the other: each hub turns by that length over its own spool's radius.
    leftTurn.set(leftTurn.get() - (ran / leftSpool.get()) * DEG)
    rightTurn.set(rightTurn.get() - (ran / rightSpool.get()) * DEG)
  }

  const name = picture && title.length < 8 ? { size: 44, lines: [title], rows: [47] } : setName(title)
  const key = art?.busy ? [2.5, 1.72] : [2.9, 2.4]
  const row = `${(-0.2126 * key[0]).toFixed(3)} ${(-0.7152 * key[0]).toFixed(3)} ${(-0.0722 * key[0]).toFixed(3)} 0 ${key[1]}`

  /**
   * A hub, as the photographs show one: a pale moulded wheel with thickness (its lower right edge in its own shade,
   * its upper left catching the light), a hole you look into, six teeth standing in from its wall, and the shadow it
   * throws on the tape wound round it. Only the wheel and its teeth turn; the light stays where it is.
   */
  const hub = (cx: number, turn: MotionValue<number>, which: string): React.JSX.Element => (
    <g>
      <circle cx={cx + 1.3} cy={HUBS + 2} r="21" fill={`url(#${id}-cast)`} />
      <circle cx={cx} cy={HUBS} r="11.4" style={paint('hole')} />
      <circle cx={cx} cy={HUBS} r="11.4" fill={`url(#${id}-well)`} />
      <g filter={`url(#${id}-thick)`}>
        <motion.g data-cs-hub={which} style={{ rotate: turn, originX: `${cx}px`, originY: `${HUBS}px`, transformBox: 'view-box' }}>
          <path fillRule="evenodd" d={ring(cx, HUBS, 17.6, 10.8)} style={paint('hub')} />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <path key={a} transform={`rotate(${a} ${cx} ${HUBS})`} d={`M${cx - 1.9} ${HUBS - 11.2}h3.8l-.5 4h-2.8Z`} style={paint('hub')} />
          ))}
        </motion.g>
      </g>
      {/* The light on the wheel's face, its two moulded ridges, the wall of its hole and its outer edge. */}
      <path fillRule="evenodd" d={ring(cx, HUBS, 17.6, 10.8)} fill={`url(#${id}-dome)`} />
      {[15.6, 13.4].map((r) => (
        <g key={r} className="cs-detail">
          <circle cx={cx} cy={HUBS} r={r} fill="none" stroke="black" strokeOpacity="0.22" strokeWidth="0.5" />
          <circle cx={cx} cy={HUBS} r={r - 0.55} fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="0.4" />
        </g>
      ))}
      <circle cx={cx} cy={HUBS} r="11.3" fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="1.3" />
      <circle cx={cx} cy={HUBS} r="17.4" fill="none" stroke={`url(#${id}-raised)`} strokeWidth="0.7" />
    </g>
  )
  /** A cross-head screw down in its boss, each turned its own way, as screws driven home never line up; one of them sits square to the light and catches it. */
  const screw = (x: number, y: number, turned: number, lit = false): React.JSX.Element => (
    <g key={`${x} ${y}`}>
      <circle className="cs-detail" cx={x} cy={y} r="6.5" fill="none" stroke="white" strokeOpacity="0.1" strokeWidth="0.5" />
      <circle cx={x} cy={y} r="5.1" style={paint('deep')} />
      <circle cx={x} cy={y} r="5.1" fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="1" />
      <circle cx={x} cy={y} r="3.9" style={paint('steel')} />
      <circle cx={x} cy={y} r="3.9" fill={`url(#${id}-dome)`} />
      {lit ? <circle cx={x} cy={y} r="3.9" fill="white" opacity="0.5" /> : <circle cx={x} cy={y} r="3.9" fill="black" opacity="0.22" />}
      <g className="cs-detail" transform={`rotate(${turned} ${x} ${y})`}>
        <path d={`M${x - 2.6} ${y}H${x + 2.6}M${x} ${y - 2.6}V${y + 2.6}`} stroke="black" strokeOpacity="0.72" strokeWidth="1.05" strokeLinecap="round" />
        <path d={`M${x - 2.4} ${y + 0.55}H${x + 2.4}`} stroke="white" strokeOpacity="0.35" strokeWidth="0.3" />
      </g>
    </g>
  )
  /** A hole through the foot: dark, its near wall in shade, its far lip catching the light. */
  const hole = (x: number, y: number, w: number, round: boolean): React.JSX.Element => (
    <g key={`${x} ${y}`}>
      <rect x={x - w / 2} y={y - w / 2} width={w} height={w} rx={round ? w / 2 : 1.7} style={paint('hole')} />
      <rect x={x - w / 2} y={y - w / 2} width={w} height={w} rx={round ? w / 2 : 1.7} fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="1.1" />
    </g>
  )

  return (
    <svg role="img" aria-label={label} viewBox="0 0 320 206" data-cs-art={art?.id} data-cs-fill={held.toFixed(3)} className={`block w-full ${className}`} style={style}>
      {live && <Running step={step} />}
      <defs>
        <clipPath id={`${id}-body`}><path d={BODY} /></clipPath>
        <clipPath id={`${id}-label`}><path d={LABEL} /></clipPath>
        <clipPath id={`${id}-pane`}><rect {...PANE} /></clipPath>
        {/* The one light, from the top left: what it does to a face, an edge standing up, an edge sunk, and a dome. */}
        <linearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.13" />
          <stop offset="0.42" stopColor="white" stopOpacity="0.02" />
          <stop offset="0.62" stopColor="black" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id={`${id}-raised`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.6" />
          <stop offset="0.4" stopColor="white" stopOpacity="0.07" />
          <stop offset="1" stopColor="black" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={`${id}-sunk`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="black" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="black" stopOpacity="0.12" />
          <stop offset="1" stopColor="white" stopOpacity="0.34" />
        </linearGradient>
        <radialGradient id={`${id}-dome`} cx="0.34" cy="0.28" r="0.85">
          <stop offset="0" stopColor="white" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="white" stopOpacity="0.05" />
          <stop offset="1" stopColor="black" stopOpacity="0.4" />
        </radialGradient>
        <radialGradient id={`${id}-well`} cx="0.62" cy="0.66" r="0.75">
          <stop offset="0" stopColor="black" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.55" />
        </radialGradient>
        {/* A soft sheen lying across the plastic, as a light makes on a moulded face. */}
        <linearGradient id={`${id}-sheen`} gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="210" y2="206">
          <stop offset="0.18" stopColor="white" stopOpacity="0" />
          <stop offset="0.4" stopColor="white" stopOpacity="0.075" />
          <stop offset="0.62" stopColor="white" stopOpacity="0" />
        </linearGradient>
        {/* The wound tape: its turns as fine rings that stay where they are while the spool's edge moves. */}
        {[[LEFT, 'l'], [RIGHT, 'r']].map(([cx, at]) => (
          <radialGradient key={at} id={`${id}-wound-${at}`} gradientUnits="userSpaceOnUse" cx={cx} cy={HUBS} r="2.6" spreadMethod="repeat">
            <stop offset="0" stopColor="white" stopOpacity="0.1" />
            <stop offset="0.5" stopColor="black" stopOpacity="0.16" />
            <stop offset="1" stopColor="white" stopOpacity="0.1" />
          </radialGradient>
        ))}
        <linearGradient id={`${id}-gloss`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0.2" stopColor="white" stopOpacity="0" />
          <stop offset="0.4" stopColor="white" stopOpacity="0.26" />
          <stop offset="0.58" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.2" />
          <stop offset="0.3" stopColor="white" stopOpacity="0.05" />
          <stop offset="0.6" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.25" />
        </linearGradient>
        <pattern id={`${id}-grain`} width="56" height="56" patternUnits="userSpaceOnUse">
          <image href={NOISE.slice(5, -2)} width="56" height="56" />
        </pattern>
        {/* Ink never lies evenly on paper: the paper shows through it in specks. */}
        <mask id={`${id}-thin`} maskUnits="userSpaceOnUse" x="13" y="11.5" width="294" height="137">
          <rect x="13" y="11.5" width="294" height="137" fill={`url(#${id}-grain)`} />
        </mask>
        {/* What the hub throws on the tape wound round it. */}
        <radialGradient id={`${id}-cast`}>
          <stop offset="0.7" stopColor="black" stopOpacity="0.6" />
          <stop offset="1" stopColor="black" stopOpacity="0" />
        </radialGradient>
        {/* A wheel's thickness under the one light: its lower right edge in its own shade, its upper left edge lit. The light stays put as the wheel turns. */}
        <filter id={`${id}-thick`} x="-20%" y="-20%" width="140%" height="140%">
          <feOffset in="SourceAlpha" dx="0.8" dy="1.2" result="low" />
          <feComponentTransfer in="low" result="shade"><feFuncA type="linear" slope="0.62" /></feComponentTransfer>
          <feOffset in="SourceAlpha" dx="-0.35" dy="-0.5" result="high" />
          <feColorMatrix in="high" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.75 0" result="lit" />
          <feMerge><feMergeNode in="shade" /><feMergeNode in="lit" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        {/* The plate's lip standing over the pane: its shade falls on what lies under the top edge. */}
        <linearGradient id={`${id}-lip`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="black" stopOpacity="0.6" />
          <stop offset="0.2" stopColor="black" stopOpacity="0" />
        </linearGradient>
        {picture && (
          <linearGradient id={`${id}-toned`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="black" stopOpacity="0.46" />
            <stop offset="0.34" stopColor="black" stopOpacity="0.4" />
            <stop offset="0.42" stopColor="black" stopOpacity="0" />
            <stop offset="0.76" stopColor="black" stopOpacity="0" />
            <stop offset="0.86" stopColor="black" stopOpacity="0.5" />
            <stop offset="1" stopColor="black" stopOpacity="0.5" />
          </linearGradient>
        )}
        {art && (
          <>
            {/* The drawing as a printing plate: its lines kept, its paper dropped, so the label's ink prints only the lines. */}
            <filter id={`${id}-plate`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={`${row} ${row} ${row} 0 0 0 0 1`} />
            </filter>
            <mask id={`${id}-print`} maskUnits="userSpaceOnUse" x="13" y="11.5" width="294" height="137">
              <image href={art.url} x="13.5" y="12" width="293" height="136" preserveAspectRatio="xMidYMid slice" filter={`url(#${id}-plate)`} />
            </mask>
          </>
        )}
      </defs>

      {/* Its thickness, seen under its foot as a cassette lying flat shows it. */}
      <path d="M3 188V199a7 7 0 0 0 7 7H310a7 7 0 0 0 7-7V188Z" style={paint('edge')} />

      {/* The shell: moulded charcoal, its grain, the one light across it. */}
      <path d={BODY} style={paint('shell')} />
      <g clipPath={`url(#${id}-body)`}>
        <rect className="cs-grain" width="320" height="206" fill={`url(#${id}-grain)`} opacity="0.55" />
        <rect width="320" height="206" fill={`url(#${id}-light)`} />
        <rect width="320" height="206" fill={`url(#${id}-sheen)`} />
        {/* The top edge's step, and the two tabs a recording is locked by. */}
        <path d="M58 .5H262V3.2H58Z" fill="black" opacity="0.28" />
        <path d="M58 3.4H262" stroke="white" strokeOpacity="0.2" strokeWidth="0.5" />
        {[20, 286].map((x) => (
          <g key={x}>
            <rect x={x} y="0.5" width="15" height="4.6" rx="0.8" style={paint('deep')} />
            <rect x={x + 0.8} y="0.5" width="13.4" height="3.2" rx="0.6" style={paint('shell')} />
            <path d={`M${x} 5.3H${x + 15}`} stroke="white" strokeOpacity="0.22" strokeWidth="0.45" />
          </g>
        ))}
        {/* Its outer wall, seen as two lines close together, and the moulded step inside it. */}
        <rect className="cs-detail" x="2.9" y="2.3" width="314.2" height="199.4" rx="6.6" fill="none" stroke="black" strokeOpacity="0.38" strokeWidth="0.5" />
        <rect className="cs-detail" x="3.5" y="2.9" width="313" height="198.2" rx="6.2" fill="none" stroke={`url(#${id}-raised)`} strokeOpacity="0.4" strokeWidth="0.45" />
        <rect x="6.6" y="4.4" width="306.8" height="195" rx="5.4" fill="none" stroke="black" strokeOpacity="0.4" strokeWidth="0.8" />
        <rect x="7.4" y="5.2" width="305.2" height="193.4" rx="4.8" fill="none" stroke={`url(#${id}-raised)`} strokeOpacity="0.5" strokeWidth="0.6" />
        {/* The foot the heads reach in under: raised, its top edge lit, its right slope in shade. */}
        <path d={FOOT} fill="white" opacity="0.035" />
        <path d="M54.6 153.2H265.4" stroke="black" strokeOpacity="0.5" strokeWidth="1" />
        <path d={FOOT} fill="none" stroke={`url(#${id}-raised)`} strokeWidth="1.1" />
        {hole(78, 187, 12.6, true)}
        {hole(242, 187, 12.6, true)}
        {hole(113.5, 185.5, 9.6, false)}
        {hole(206.5, 185.5, 9.6, false)}
        {/* The head opening at its foot: the pressure pad's felt on its copper spring. */}
        <path d="M138 203V197.4a1.4 1.4 0 0 1 1.4-1.4H180.6a1.4 1.4 0 0 1 1.4 1.4V203Z" style={paint('deep')} />
        <path d="M138 203V197.4a1.4 1.4 0 0 1 1.4-1.4H180.6a1.4 1.4 0 0 1 1.4 1.4V203" fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="0.8" />
        <rect className="cs-mid" x="142" y="199.4" width="36" height="1.3" rx="0.5" style={paint('copper')} />
        <rect className="cs-mid" x="142" y="199.4" width="36" height="0.45" fill="white" opacity="0.35" />
        <rect className="cs-mid" x="154.5" y="198.2" width="11" height="3.4" rx="0.7" style={paint('felt')} />
        <rect className="cs-mid" x="138" y="196" width="44" height="7" fill="black" opacity="0.22" />
        {/* The side's number, moulded in. */}
        {words && (
          <g className="cs-mid">
            <rect x="290.5" y="162.5" width="14" height="14" rx="1.8" fill="none" stroke="black" strokeOpacity="0.55" strokeWidth="0.9" />
            <rect x="291.1" y="163.1" width="14" height="14" rx="1.8" fill="none" stroke="white" strokeOpacity="0.16" strokeWidth="0.5" />
            <text x="297.5" y="173.4" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="black" fillOpacity="0.5" style={{ fontFamily: 'var(--mf-mono)' }}>{side === 'A' ? 1 : 2}</text>
            <text x="297.9" y="173.8" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="white" fillOpacity="0.13" style={{ fontFamily: 'var(--mf-mono)' }}>{side === 'A' ? 1 : 2}</text>
          </g>
        )}
        {/* A few fine scratches, where it has been slid in and out of a deck. */}
        <g className="cs-grain" fill="none" stroke="white" strokeLinecap="round">
          <path d="M22 160l31 9M262 158l24-5M30 176l14 2M270 186l19 4M70 163l42 3M196 170l33-7M92 196l25-3M286 20l14 26M8 60l3 38M311 96l-2 44" strokeOpacity="0.07" strokeWidth="0.35" />
          <path d="M60 172q40 9 92 4M176 160q34 12 70 6M14 150q6 22 20 40M250 196l40-9" strokeOpacity="0.045" strokeWidth="0.3" />
          <path d="M128 158l9 1M214 176l6-2M48 190l5 1M300 150l4 6" strokeOpacity="0.16" strokeWidth="0.3" />
        </g>
        {/* Dust, as lies on anything left on a desk. */}
        <g className="cs-grain" fill="white" fillOpacity="0.22">
          {[[36, 166, 0.45], [64, 181, 0.3], [97, 160, 0.35], [131, 176, 0.3], [172, 190, 0.4], [189, 158, 0.3], [226, 171, 0.45], [251, 163, 0.3], [283, 191, 0.35], [303, 141, 0.3], [9, 118, 0.35], [15, 72, 0.3], [312, 62, 0.4], [150, 5, 0.3], [222, 6, 0.3], [58, 199, 0.35]].map(([x, y, r]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />)}
        </g>
      </g>

      {/* The label's recess, its near walls in shade. */}
      <path d={RECESS} style={paint('deep')} />
      {/* The label: paper, a band of the accent behind the window, the drawing printed over both in the label's ink. */}
      <path d={LABEL} data-cs-ground="" style={paint('label')} />
      <g clipPath={`url(#${id}-label)`} style={picture ? ({ '--cs-type': 'var(--cs-cream)' } as CSSProperties) : undefined}>
        {!picture && <rect x="13" y="62" width="294" height="64" data-cs-band="" style={paint('band')} />}
        {/* The picture over the whole label, its head and foot printed down a tone where the type goes. */}
        {print && <image data-cs-picture="" href={picture} x={13 - print.x} y={12 - print.y} width={print.w} height={print.h} preserveAspectRatio="none" style={{ filter: 'saturate(1.45) contrast(1.08) brightness(1.18)' }} />}
        {picture && <rect x="13" y="12" width="294" height="136" fill={`url(#${id}-toned)`} />}
        {art && (
          <g className="cs-detail" mask={`url(#${id}-print)`}>
            <rect x="13" y="12" width="294" height="50" style={paint('print')} opacity="0.22" />
            <rect x="13" y="62" width="294" height="64" style={paint('print')} opacity="0.8" />
            <rect x="13" y="126" width="294" height="22" style={paint('print')} opacity="0.22" />
          </g>
        )}
        {/* The band's printed edges, and the printed line round the label. */}
        <path d="M13 62H307M13 126H307" style={line('type')} strokeOpacity="0.55" strokeWidth="0.5" />
        <path className="cs-mid" d={KEYLINE} fill="none" style={line('type')} strokeOpacity="0.6" strokeWidth="0.45" />
        {/* The side's tab, cut off the corner by two printed lines. */}
        <path d="M41 12V29H13.5" fill="none" style={line('type')} strokeOpacity="0.8" strokeWidth="0.6" />
        {words ? (
          <>
            <text x="28.6" y="25.4" textAnchor="middle" fontSize="13.5" fontWeight="700" style={{ ...paint('type'), fontFamily: 'var(--mf-mono)' }}>{side}</text>
            {!picture && <path d="M46 46.5H299" style={line('type')} strokeOpacity="0.5" strokeWidth="0.45" />}
            <text data-cs-name="" fontSize={name.size} fontWeight="600" fontStyle="italic" textAnchor="middle" style={{ ...paint('type'), fontFamily: 'var(--mf-display)' }}>
              {name.lines.map((one, at) => (
                <tspan key={at} x={160} y={name.rows[at]} textLength={one.length * name.size * WIDE > ROOM[at] * 0.92 ? ROOM[at] : undefined} lengthAdjust="spacingAndGlyphs">{at ? ` ${one}` : one}</tspan>
              ))}
            </text>
            <g className="cs-mid" fontSize="9.4" letterSpacing="0.9" style={{ ...paint('type'), fontFamily: 'var(--mf-mono)' }}>
              {stamp && <text data-cs-stamp="" x="21" y="57.6">{stamp.toUpperCase()}</text>}
              {day && <text data-cs-day="" x="299" y="57.6" textAnchor="end">{day.toUpperCase()}</text>}
            </g>
            {length && <text data-cs-length="" x="21" y="142.6" fontSize="17.5" fontWeight="700" letterSpacing="0.6" style={{ ...paint('type'), fontFamily: 'var(--mf-mono)' }}>{length}</text>}
            <g className="cs-fine" fontSize="4.7" letterSpacing="0.35" textAnchor="end" style={{ ...paint('type'), fontFamily: 'var(--mf-mono)' }}>
              {notes.slice(0, 3).map((one, at, all) => (
                <text key={at} data-cs-note="" x="299" y={142.4 - (all.length - 1 - at) * 6} textLength={one.length * 3.2 > 176 ? 176 : undefined} lengthAdjust="spacingAndGlyphs">{one}</text>
              ))}
            </g>
          </>
        ) : (
          <path d="M46 29H299M21 46.5H299" style={line('type')} strokeOpacity="0.5" strokeWidth="0.6" />
        )}
        {/* The paper through the ink, in specks, over the band and the type alike; then its fibre, a few short hairs of it. */}
        <rect className="cs-detail" x="13" y="12" width="294" height="136" style={paint('label')} opacity="0.2" mask={`url(#${id}-thin)`} />
        <rect className="cs-grain" x="13" y="12" width="294" height="136" fill={`url(#${id}-grain)`} opacity="0.3" />
        <path className="cs-grain" d="M52 20q3 1 5-.5M118 51q2 1.5 4.5 .5M204 17q2-1 4 .4M262 40q1.5 2 4 1.500M36 133q2 1 4-.6M148 137q2.5-.8 4 .9M236 131q2 1.3 4.5 .2M284 54q1 2 3 2.200M88 34q2-1.2 4-.2M172 128q1.5 1.5 3.5 1" fill="none" style={line('print')} strokeOpacity="0.16" strokeWidth="0.25" />
        {/* The same light on the paper as on the shell. */}
        <rect x="13" y="12" width="294" height="136" fill={`url(#${id}-light)`} opacity="0.6" />
        <rect className="cs-detail" x="13" y="12" width="294" height="136" fill={`url(#${id}-sheen)`} />
        {/* The recess's shade on the paper along its top and left, where the label lies below the shell's face. */}
        <path d={LABEL} fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="1.4" strokeOpacity="0.3" />
        {/* The paper's cut edge, lit where it faces the light. */}
        <path className="cs-detail" d="M13.9 148V22.700L24.2 12.400H296" fill="none" stroke="white" strokeOpacity="0.5" strokeWidth="0.4" />
      </g>
      {/* The label stands a paper's thickness off the recess: a hairline of its own shade along its lower and right edges. */}
      <path d="M14.5 148.500H306.900V23.4" fill="none" stroke="black" strokeOpacity="0.62" strokeWidth="0.9" />
      <path d={RECESS} fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="0.9" />

      {/* The window: a dark plate let into the label, its shadow on the paper, and in it one clear pane over both reels. */}
      <rect x="64.6" y="66" width="194" height="55" rx="9" fill="black" opacity="0.34" />
      <rect x="63" y="63.5" width="194" height="55" rx="9" style={paint('plate')} />
      <rect x="63" y="63.5" width="194" height="55" rx="9" fill={`url(#${id}-light)`} />
      <rect x="63.4" y="63.9" width="193.2" height="54.2" rx="8.6" fill="none" stroke={`url(#${id}-raised)`} strokeWidth="0.9" />
      <rect {...PANE} style={paint('floor')} />
      <g clipPath={`url(#${id}-pane)`}>
        {/* The slip sheet the reels ride on, seen between them. */}
        <rect x="118" y="68" width="84" height="46" fill="white" opacity="0.035" />
        {([[LEFT, leftSpool, 'l', 'supply'], [RIGHT, rightSpool, 'r', 'takeup']] as const).map(([cx, spool, at, which]) => (
          <g key={at}>
            {/* The wound tape: a dark disc, the shade its edge throws on the sheet, its turns as a fine sheen, and the thin line of light its edge catches. */}
            <motion.circle cx={cx + 1.4} cy={HUBS + 2} r={spool} fill="black" opacity="0.5" />
            <motion.circle data-cs-spool={which} cx={cx} cy={HUBS} r={spool} style={paint('tape')} />
            <motion.circle cx={cx} cy={HUBS} r={spool} fill={`url(#${id}-wound-${at})`} />
            <motion.circle cx={cx} cy={HUBS} r={spool} fill={`url(#${id}-gloss)`} />
            <motion.circle cx={cx} cy={HUBS} r={spool} fill="none" stroke={`url(#${id}-raised)`} strokeWidth="0.8" />
          </g>
        ))}
        {hub(LEFT, leftTurn, 'supply')}
        {hub(RIGHT, rightTurn, 'takeup')}
        {/* The scale printed on the pane: how much tape is left, as its figures say on a real one. */}
        <g className="cs-mid">
          {Array.from({ length: 21 }, (_, at) => (
            <path key={at} d={`M${120 + at * 4} 71v${at % 5 ? 1.7 : 3}`} stroke="white" strokeOpacity="0.8" strokeWidth="0.5" />
          ))}
        </g>
        {words && (
          <g className="cs-fine" fontSize="4.4" fill="white" fillOpacity="0.85" textAnchor="middle" style={{ fontFamily: 'var(--mf-mono)' }}>
            <text x="122.5" y="79">100</text>
            <text x="160" y="79">50</text>
            <text x="199" y="79">0</text>
          </g>
        )}
        {/* The clear plastic over it all: the lip's shade under its top edge, and two straight reflections lying across it. */}
        <rect {...PANE} fill={`url(#${id}-lip)`} />
        <rect {...PANE} fill={`url(#${id}-glass)`} />
        <path d="M104 68h30l-15 46h-30Z" fill="white" opacity="0.1" />
        <path className="cs-detail" d="M140 68h7l-15 46h-7ZM218 68h3l-15 46h-3Z" fill="white" opacity="0.07" />
        <path className="cs-detail" d="M76 69.300H244" stroke="white" strokeOpacity="0.3" strokeWidth="0.4" />
      </g>
      <rect {...PANE} fill="none" stroke={`url(#${id}-sunk)`} strokeWidth="1.3" />

      {/* Its rim: the moulded edge lit along the top and left, in shade under its foot, worn pale in places. */}
      <path d={BODY} fill="none" stroke="black" strokeOpacity="0.5" strokeWidth="0.7" />
      <path d={BODY} fill="none" stroke={`url(#${id}-raised)`} strokeWidth="1.3" clipPath={`url(#${id}-body)`} />
      <path className="cs-detail" d={BODY} fill="none" stroke="white" strokeOpacity="0.3" strokeWidth="0.6" strokeDasharray="1.6 9 3.4 17 0.9 6 2.2 23" clipPath={`url(#${id}-body)`} />
      {[screw(9.6, 9.8, 14), screw(310.4, 9.8, 0, true), screw(9.6, 193.4, 52), screw(310.4, 193.4, -9), screw(160, 165, 27)]}
    </svg>
  )
}
