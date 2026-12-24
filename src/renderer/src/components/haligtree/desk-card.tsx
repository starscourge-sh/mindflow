import { hang } from '@/lib/sign'
import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { useSurface } from '@/lib/use-alive'
import { still } from '@/lib/motion'
import { wornStyle } from '@/lib/theme'
import type { BlockColor } from '@/extensions/block-color'
import { barStyle } from './progress-bar'
import { BentMark, Ticks } from './timer-mark'
import { useTall } from './timer-shell'
import './print.css'
import './desk-card.css'

/**
 * A small card on the desktop, on the session timer's own glass (timer-shell.tsx): the notices (nudge-card.tsx) and
 * a recording (meeting-card.tsx). `sheet`: finished, it
 * is the timer's lime paper; green, a break's. Its height follows what is in it.
 */
export function DeskCard({ sheet, kind, closes = false, onTall, className = '', children, ...rest }: {
  sheet?: 'lime' | 'green'
  /** `tape`: as wide as a cassette and its words. */
  kind?: 'tape'
  /** A × stands in its corner: its first lines keep clear of it. */
  closes?: boolean
  /** How tall it is going to be, told as it changes, for its window to make room. */
  onTall?: (tall: number) => void
  className?: string
  children: ReactNode
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> & { [mark: `data-${string}`]: unknown }): React.JSX.Element {
  const [inner, tall] = useTall()
  useEffect(() => void (tall && onTall?.(tall)), [tall]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div {...rest} data-timer="free" data-open="" data-desk={kind ?? sheet ?? ''} data-look={useSurface()} data-tone={sheet ? 'up' : 'work'}
      data-flat={wornStyle() === 'paper' ? '' : undefined} className={`shrink-0 ${className}`} style={!tall ? rest.style : { ...rest.style, height: tall }}>
      <div data-timer-glass><span data-timer-sheet /></div>
      <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <div ref={inner} data-desk-in data-closes={closes ? '' : undefined}>{children}</div>
      </div>
    </div>
  )
}

/** One of its keys: the one it hopes for filled in the ink, a quiet one with nothing round it. */
export function Key({ main = false, bare = false, className = '', ...rest }: { main?: boolean; bare?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement> & { [mark: `data-${string}`]: unknown }): React.JSX.Element {
  return <button type="button" {...rest} className={`timer-key ${main ? 'timer-main' : ''} ${bare ? 'timer-bare' : ''} ${className}`} />
}
export const Keys = ({ children }: { children: ReactNode }): React.JSX.Element => <div data-desk-keys>{children}</div>

/** The timer, small: twenty ticks, `lit` of them gone, and words in its middle. `set`: waiting to be started, every tick in the ink. `done`: a tick for its words. */
export function Dial({ lit = 0, words, unit, set = false, done = false }: { lit?: number; words?: string; unit?: string; set?: boolean; done?: boolean }): React.JSX.Element {
  return (
    <svg aria-hidden className="desk-dial" data-set={set ? '' : undefined} viewBox="0 0 40 40" style={done ? { '--timer-lit': 'currentColor' } as CSSProperties : undefined}>
      <g data-ticks=""><Ticks n={20} lit={done ? 20 : lit} outer={18.6} inner={14.6} /></g>
      {words && <text x="20" y={unit ? 22.6 : 24.7} style={words.length > 2 ? { fontSize: 10.5 } : undefined}>{words}</text>}
      {unit && <text data-unit x="20" y="28.6">{unit}</text>}
      {done && <path className="desk-draw" d="M13.5 20.5l4.4 4.4 8.6-9.4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

/** A clock's face set to a time of day; given another, its hands go round to it, the way a clock's do. */
export function Face({ minutes }: { minutes: number }): React.JSX.Element {
  return (
    <svg aria-hidden className="desk-dial" viewBox="0 0 40 40">
      {Array.from({ length: 12 }, (_, n) => <path key={n} data-hour d={`M20 2.4v${n % 3 ? 2.2 : 4}`} opacity={0.95} transform={`rotate(${n * 30} 20 20)`} />)}
      <path data-hand d="M20 20V10.5" stroke="currentColor" strokeWidth="2.4" style={{ transform: `rotate(${minutes / 2}deg)` }} />
      <path data-hand d="M20 20V5.8" stroke="var(--timer-work)" strokeWidth="1.4" style={{ transform: `rotate(${minutes * 6}deg)` }} />
    </svg>
  )
}

/** The time a notice has left, closing round what is in it: your own progress bar bent into a circle. lib/patience.ts moves it, by `circle`. */
export function Closing({ circle, children }: { circle: RefObject<HTMLSpanElement | null>; children: ReactNode }): React.JSX.Element {
  // Motion off: a whole circle that stands still.
  const calm = still()
  const own = useRef<CSSProperties>({ '--gone': calm ? 1 : 0 } as CSSProperties)
  return <span ref={circle} data-closing style={own.current}><BentMark kind={barStyle()} share={0} moving={!calm} />{children}</span>
}

/** The × in its corner. `circle`: something only to read, which closes by itself; the time it has left closes round the ×. */
export function Close({ label, onClick, circle }: { label: string; onClick: () => void; circle?: RefObject<HTMLSpanElement | null> }): React.JSX.Element {
  return (
    <button type="button" data-desk-close data-timed={circle ? '' : undefined} aria-label={label} title={label} onClick={(event) => (event.stopPropagation(), onClick())} className="timer-icon desk-x">
      {circle ? <Closing circle={circle}><X /></Closing> : <X />}
    </button>
  )
}

const Tick = (): React.JSX.Element => <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path className="desk-draw" d="M20 6 9 17l-5-5" /></svg>
/** What was done, its time to be taken back closing round its tick. `undo`: only where something changed. */
export function Done({ words, circle, undo }: { words: string; /** None: nothing to take back, it says so and goes. */ circle?: RefObject<HTMLSpanElement | null>; undo?: () => void }): React.JSX.Element {
  return (
    <div data-desk-said data-desk-fade role="status" data-nudge-said>
      <span>{circle ? <Closing circle={circle}><Tick /></Closing> : <span data-closing><Tick /></span>}<b data-nudge-words className="private-text line-clamp-3">{words}</b></span>
      {undo && <Key bare data-nudge-undo onClick={undo}>Undo</Key>}
    </div>
  )
}

/** Something printed on cut paper, in worn ink (print.css). `stock`: a colour of the theme's; none, plain paper. */
export const Paper = ({ stock = 'plain', children, style }: { stock?: BlockColor | 'plain'; children?: ReactNode; style?: CSSProperties }): React.JSX.Element =>
  <div data-stock={stock} className="desk-paper mf-stockpaper mf-printed" style={style}>{children && <span>{children}</span>}</div>

/** A shop's sign on its rope (lib/sign.js): it swings when taken hold of, turns over when pressed, and stays turned once the site is let through. */
export function Sign({ open }: { open: boolean }): React.JSX.Element {
  const el = useRef<HTMLDivElement>(null)
  const hung = useRef<ReturnType<typeof hang> | null>(null)
  useEffect(() => {
    hung.current ??= hang(el.current!, open, still())
    hung.current.turn(open)
    if (!open) hung.current.nudge()
  }, [open])
  return (
    <div ref={el} className="desk-sign">
      <canvas aria-hidden />
      <div className="swing"><div className="board" role="button" tabIndex={0} aria-label="The sign. Press to turn it over"><Paper>Closed</Paper><Paper>Open</Paper></div></div>
    </div>
  )
}

/** A page, whole, with a question on it: something needs a look, nothing was lost. */
export const AskedPage = (): React.JSX.Element => <div aria-hidden className="desk-doc"><Paper>?</Paper></div>

const at = (angle: number, r: number): string => `${(50 + r * Math.sin((angle * Math.PI) / 180)).toFixed(1)} ${(66 - r * Math.cos((angle * Math.PI) / 180)).toFixed(1)}`
const sweep = (from: number, to: number): string => `M${at(from, 46)}A46 46 0 0 1 ${at(to, 46)}`
/** A recorder's own level meter: a printed dial under glass, its needle swinging with the voice (0 to 1), red where it is too loud. `tiny`: on the tucked pill, its needle alone. */
export function Meter({ name, value, label, tiny = false }: { name: string; value: number; label: string; tiny?: boolean }): React.JSX.Element {
  return (
    <svg className="desk-vu" data-tiny={tiny ? '' : undefined} viewBox="0 0 100 56" role="img" aria-label={`${label}: ${value > 0.05 ? 'heard' : 'quiet'}`}>
      <path d={sweep(-44, 20)} /><path data-loud d={sweep(20, 44)} />
      {!tiny && [-44, -33, -22, -11, 0, 10, 20, 32, 44].map((angle, n) => <path key={angle} data-loud={angle >= 20 ? '' : undefined} data-thin={n % 2 ? '' : undefined} d={`M${at(angle, 46)}L${at(angle, n % 2 ? 50 : 52.5)}`} />)}
      {!tiny && <text x="7" y="14">{name}</text>}
      <g data-needle style={{ transform: `rotate(${(-44 + 80 * Math.min(1, value * 1.4)).toFixed(1)}deg)` }}><path d="M50.8 68V17.5" style={tiny ? { strokeWidth: 4 } : undefined} /></g>
      <path data-hub d="M37 56a13 10 0 0 1 26 0z" />
    </svg>
  )
}

/** What a card says large, in worn ink: a time, a count. */
export const Big = ({ children, className = '', ...rest }: { children: ReactNode; className?: string } & { [mark: `data-${string}`]: unknown }): React.JSX.Element => <span {...rest} className={`mf-worn desk-big ${className}`}>{children}</span>
