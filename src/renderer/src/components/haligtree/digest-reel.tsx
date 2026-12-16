import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { useSurface } from '@/lib/use-alive'
import { useFaceFocus } from '@/lib/face-focus'
import { dayjs, dayKey, num, plural } from '../../../../main/dates'
import ruinsOnAHill from '@/assets/drawings/38892.webp'
import ruinsByABridge from '@/assets/drawings/63538.webp'
import mountainLake from '@/assets/drawings/62998.webp'
import treesByAFence from '@/assets/drawings/48967.webp'
import ginevra from '@/assets/sandbox/ginevra-de-benci.webp'
import simonetta from '@/assets/sandbox/botticelli-simonetta.webp'
import babel from '@/assets/sandbox/tower-of-babel.webp'
import pompeii from '@/assets/sandbox/last-day-of-pompeii.webp'
import medusa from '@/assets/sandbox/raft-of-the-medusa.webp'
import { Avatar } from './avatar'
import { PRESS } from './ink'
import { TYPE, WASH } from './wrap-look'
import { Hand, useLiving } from './wrap-art'
import { hashOf, paintingFor } from './wrap-series'
import './digest-reel.css'

/**
 * Three of the digest's pages as the objects in the owner's pictures of 16 Dec (Studio/research/digest-refs-29nov,
 * 16dec-*): the days of a week as a picture reel (videos 1 and 2), the days of a month or a year as strips of film
 * (picture 3), a thought of yours in your hand over a pen drawing (picture 4), and who you met as faces round a word
 * over old paintings (video 3). Each is made of its own material under one light from the upper left, its wear seeded
 * by the span so an issue always looks the same; the dark look is a second printing on dark stock, never an inversion.
 */

/** Whether the digest is held (P, a press, the pointer on its foot): what turns or drifts by itself waits too. */
export const WrapHeld = createContext(false)

const svgUrl = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const label = (size: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: TYPE.label, fontSize: size, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', lineHeight: 1.25, ...extra })
const small: CSSProperties = { fontFamily: TYPE.serif, fontSize: '0.86em', lineHeight: 1.45, color: 'var(--wp-quiet)' }
const display = (size: string): CSSProperties => ({ fontFamily: TYPE.display, fontSize: size, lineHeight: 1.04, fontWeight: 400, ...PRESS })
const clip = (text: string, most: number): string => (text.length <= most ? text : `${text.slice(0, most).replace(/\s+\S*$/, '')}…`)

/** A page made of one object and the words beside it (over it, where the page is tall). */
function Page({ object, a, b, words, children }: { object: string; a?: string; b?: string; words: ReactNode; children: ReactNode }): React.JSX.Element {
  const dark = useSurface() === 'dark'
  return (
    <div className="dr-page" data-digest-object={object} data-dark={dark ? '' : undefined}>
      <div className="dr-two" data-object={object} style={{ '--dr-a': a, '--dr-b': b } as CSSProperties}>
        <div className="dr-words">{words}</div>
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ The week's reel */

/** Pressed card: fibres raised in the stock, lit low from the upper left (the Malaysia reel's paper). */
const TOOTH = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420'><filter id='p' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.045 .06' numOctaves='5' seed='7' stitchTiles='stitch'/><feDiffuseLighting surfaceScale='1.9' lighting-color='#fff'><feDistantLight azimuth='225' elevation='62'/></feDiffuseLighting></filter><rect width='420' height='420' filter='url(#p)'/></svg>`)
const STEP = 360 / 7
/** Where a window's middle stands from the hole, and its size, in the disc's thousandths. */
const RING = { r: 350, w: 198, h: 176 }

type ReelDay = { day: string; n: number; line: string | null; picture: { src: string; title: string } | null; written: boolean; ahead: boolean }

/** The card as a mask: the disc, a window for each day written (any other day is pressed but not punched), a slot between each two, the hole and the notches at its rim. */
const cardMask = (days: ReelDay[]): string => {
  const holes = days.map((one, i) => (!one.written ? '' : `<rect x='${500 - RING.w / 2}' y='${500 - RING.r - RING.h / 2}' width='${RING.w}' height='${RING.h}' rx='30' transform='rotate(${i * STEP} 500 500)'/>`))
  const slots = days.map((_, i) => `<rect x='489' y='27' width='22' height='42' rx='3' transform='rotate(${(i + 0.5) * STEP} 500 500)'/>`)
  return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000'><mask id='m'><circle cx='500' cy='500' r='490' fill='#fff'/><g fill='#000'>${holes.join('')}${slots.join('')}<circle cx='500' cy='500' r='27'/><path d='M486 4 L500 24 L514 4Z' transform='rotate(9 500 500)'/><path d='M486 4 L500 24 L514 4Z' transform='rotate(-9 500 500)'/></g></mask><rect width='1000' height='1000' mask='url(#m)'/></svg>`)
}

/** What is printed on the disc, turning with it. It says in print what the page says in words, so it is left out of reading aloud. */
function ReelPrint({ days, issue, kept }: { days: ReelDay[]; issue: number; kept: number }): React.JSX.Element {
  const first = dayjs(days[0].day)
  const wrote = days.filter((one) => one.written).length
  const pictures = days.filter((one) => one.picture).length
  const sans: CSSProperties = { fontFamily: TYPE.label, fontWeight: 700 }
  return (
    <svg className="dr-print" viewBox="0 0 1000 1000" aria-hidden style={{ fill: 'var(--dr-print)', ...PRESS }} textAnchor="middle">
      {/* The windows' pressed borders: a lit edge and a shaded one, as a die leaves them. */}
      {days.map((one, i) => (
        <g key={one.day} transform={`rotate(${i * STEP} 500 500)`}>
          <g fill="none" strokeWidth="2.5">
            <rect x={500 - RING.w / 2 - 7} y={500 - RING.r - RING.h / 2 - 7} width={RING.w + 14} height={RING.h + 14} rx="36" style={{ stroke: 'var(--dr-faint)' }} />
            <rect x={500 - RING.w / 2 - 9.5} y={500 - RING.r - RING.h / 2 - 9.5} width={RING.w + 19} height={RING.h + 19} rx="38" style={{ stroke: 'var(--dr-lit)' }} />
          </g>
          <text x="500" y="268" style={{ ...label('25px', { fontWeight: 700 }) }}>{dayjs(one.day).format('ddd D')}</text>
        </g>
      ))}
      <g fill="none" strokeWidth="2"><circle cx="500" cy="500" r="212" style={{ stroke: 'var(--dr-faint)' }} /><circle cx="500" cy="500" r="209" style={{ stroke: 'var(--dr-lit)' }} /></g>
      <path d="M500 296 L514 324 H505 V352 H495 V324 H486Z" />
      <text transform="translate(500 424) rotate(-6)" style={{ fontFamily: "'Dancing Script', cursive", fontWeight: 700, fontSize: 70, fill: 'var(--dr-red)' }}>{first.format('D MMMM')}</text>
      <text x="500" y="462" style={{ ...sans, fontSize: 23 }}>Disc {issue}</text>
      <text x="458" y="514" textAnchor="end" style={{ fontFamily: TYPE.display, fontStyle: 'italic', fontSize: 44 }}>Week</text>
      <text x="542" y="514" textAnchor="start" style={{ fontFamily: TYPE.display, fontStyle: 'italic', fontSize: 44 }}>{first.format('YYYY')}</text>
      <text x="500" y="578" style={{ ...sans, fontSize: 25 }}>{plural(kept, 'thing')} kept</text>
      <text x="500" y="609" style={{ ...sans, fontSize: 25 }}>on {plural(wrote, 'day')}</text>
      {pictures > 0 && <text x="500" y="656" style={{ ...sans, fontSize: 23, fontWeight: 600 }}>Includes {plural(pictures, 'picture')}</text>}
      {pictures > 0 && <text x="500" y="684" style={{ ...sans, fontSize: 23, fontWeight: 600 }}>of yours</text>}
    </svg>
  )
}

/** A chip in its window: the day's own picture, cropped round its faces, or a painting from the app's own set. */
function Chip({ src, title }: { src: string; title: string }): React.JSX.Element {
  const focus = useFaceFocus(src, RING.w / RING.h)
  return <img src={src} alt={title} draggable={false} decoding="async" style={{ objectPosition: focus }} />
}

/** How long the reel rests at a day as it goes round by itself, and how long a notch takes. */
const REEL = { rest: 0.7, notch: 0.38 } as const

/**
 * The week as a picture reel lying on a painting: seven windows in pressed card, one a day. By itself it goes round
 * once, a notch a day, and rests upright where it began; a day pointed at in the list, or a window clicked, turns it
 * there. A window's own hover never turns it: the window would leave the pointer and the next one take its place.
 */
export function WeekReel({ from, to, book, pictures, issue, heading, note, accent }: { from: string; to: string; book: { wroteOn: string[]; perDay: Record<string, number>; dayLines?: Record<string, string> }; pictures: Map<string, { src: string; title: string }>; issue: number; heading: string; note: string; /** When the page's accent plays; none, and it is simply there. */ accent?: number }): React.JSX.Element {
  const today = dayKey()
  const days: ReelDay[] = Array.from({ length: dayjs(to).diff(dayjs(from), 'day') + 1 }, (_, i) => {
    const day = dayKey(dayjs(from).add(i, 'day'))
    const written = book.wroteOn.includes(day)
    return { day, n: book.perDay[day] ?? 0, line: book.dayLines?.[day] ?? null, picture: written ? pictures.get(day) ?? null : null, written, ahead: day > today }
  })
  const under = paintingFor(`days:${from}`)
  const turn = useMotionValue(0)
  const stop = useRef(0)
  const [up, setUp] = useState(0)
  const [byHand, setByHand] = useState(false)
  const held = useContext(WrapHeld)
  // Round to a day the short way, or one on when it goes by itself; a hair back first, as the lever takes the notch.
  const goTo = (day: number, on = false): void => {
    const now = ((stop.current % 7) + 7) % 7
    const by = on ? 1 : ((day - now + 10) % 7) - 3
    if (!by) return
    stop.current += by
    setUp(((stop.current % 7) + 7) % 7)
    const end = -stop.current * STEP
    if (still()) return turn.set(end)
    const start = turn.get()
    const back = Math.sign(start - end)
    animate(turn, [start, start + back * 1.4, end], { duration: REEL.notch, times: [0, 0.16, 1], ease: EASE })
  }
  const hand = (day: number, sound = false): void => {
    setByHand(true)
    if (sound && day !== up) chime('tick')
    goTo(day)
  }
  // Once round by itself, after the page has landed: a stop a day, and home. It waits while the digest is held.
  const runs = accent !== undefined && !byHand && !held && days.length === 7
  useEffect(() => {
    if (!runs || still() || stop.current >= 7) return
    const next = window.setTimeout(() => goTo(0, true), ((stop.current ? 0 : accent ?? 0) + REEL.rest + (stop.current ? REEL.notch : 0)) * 1000)
    return () => clearTimeout(next)
  }, [runs, up]) // eslint-disable-line react-hooks/exhaustive-deps
  const intent = useRef(0)
  useEffect(() => () => clearTimeout(intent.current), [])
  const kept = days.reduce((sum, one) => sum + one.n, 0)
  return (
    <Page object="reel" a="0.74fr" b="1.26fr" words={<>
      <h2 className="m-0 text-balance" style={display('2.2em')}>{heading}</h2>
      <p className="m-0 mt-[0.45em] text-pretty" style={small}>{note}</p>
      <ul className="dr-days" data-reel-days onPointerLeave={() => clearTimeout(intent.current)}>
        {days.map((one, i) => {
          const row = <>
            <span className="tabular-nums whitespace-nowrap" style={label('0.7em', { letterSpacing: '0.06em', color: i === up ? 'var(--wp-red)' : 'var(--wp-quiet)' })}>{dayjs(one.day).format('ddd D')}</span>
            <span className="dr-day-line" style={one.written ? undefined : { color: 'var(--wp-quiet)', fontStyle: 'normal' }}>{one.line ?? (one.picture ? one.picture.title : one.written ? '' : one.ahead ? 'Still to come' : 'Nothing written')}</span>
            {one.n > 0 && <span className="whitespace-nowrap tabular-nums" style={{ ...small, fontSize: '0.8em' }}>{num(one.n)} kept</span>}
          </>
          return (
            <li key={one.day} data-reel-day={one.day}>
              {one.ahead ? <span className="dr-day">{row}</span> : <button type="button" className="dr-day" data-up={i === up ? '' : undefined} aria-pressed={i === up}
                onPointerEnter={() => (clearTimeout(intent.current), (intent.current = window.setTimeout(() => hand(i), 110)))} onClick={() => (clearTimeout(intent.current), hand(i, true))}>{row}</button>}
            </li>
          )
        })}
      </ul>
    </>}>
      <div className="dr-plate" data-series-reel={up} style={{ containerType: 'size' }}>
        <img src={under.src} alt="" draggable={false} decoding="async" style={{ filter: 'brightness(0.82) saturate(0.9)' }} />
        <div className="dr-reel">
          <span aria-hidden className="dr-round dr-shadow" />
          <span aria-hidden className="dr-round dr-thick" style={{ maskImage: 'radial-gradient(circle, transparent 60%, #000 61%)' }} />
          <motion.div className="dr-turns" style={{ rotate: turn }}>
            {days.map((one, i) => {
              if (!one.written) return null
              const scene = one.picture ?? paintingFor(`reel:${one.day}`)
              return (
                <button key={one.day} type="button" data-reel-window={one.day} data-up={i === up ? '' : undefined} className="dr-chip" tabIndex={-1} aria-label={`${dayjs(one.day).format('dddd D MMMM')}: ${plural(one.n, 'thing')} kept`}
                  style={{ transform: `rotate(${i * STEP}deg) translateY(${(-RING.r / 188) * 100}%)` }} onClick={() => hand(i, true)}>
                  <Chip src={scene.src} title={scene.title} />
                </button>
              )
            })}
            <span aria-hidden className="dr-card"><i style={{ backgroundImage: TOOTH, maskImage: cardMask(days), maskSize: '100% 100%' }} /></span>
            <ReelPrint days={days} issue={issue} kept={kept} />
          </motion.div>
          <span aria-hidden className="dr-round dr-sheen" />
        </div>
        <p data-wrap-credit className="dr-credit">{under.title}</p>
      </div>
    </Page>
  )
}

/* ------------------------------------------------------------------ The month's and the year's film */

/** A run of sprocket holes: rounded squares, no two quite alike (one nicked, one leaning), as old stock's are. `glow`: the light bloomed round them instead. */
const holes = (glow: boolean): string => {
  const n = 9
  const one = Array.from({ length: n }, (_, i) => {
    const wob = [0, 2, -1, 1, -2, 0, 2, -1, 1][i]
    return `<rect x='${i * 40 + 11 + wob / 2}' y='${8 + (i % 3) / 2}' width='${18 + (wob % 2)}' height='${17 + (i % 2)}' rx='4' transform='rotate(${wob} ${i * 40 + 20} 16)'/>`
  }).join('')
  const nick = "<path d='M131 8l5-3 2 6z M290 25l6 4-1-7z'/>"
  if (glow) return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 32' preserveAspectRatio='none'><filter id='b'><feGaussianBlur stdDeviation='2.6'/></filter><g fill='#f2b26a' stroke='#ffd9a0' stroke-width='5' filter='url(#b)'>${one}</g></svg>`)
  return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 32' preserveAspectRatio='none'><mask id='m'><rect width='360' height='32' fill='#fff'/><g fill='#000'>${one}${nick}</g></mask><rect width='360' height='32' mask='url(#m)'/></svg>`)
}
const HOLES = holes(false)
const BLOOM = holes(true)
/** The stock's stains: slow brown and amber blots, and a scatter of specks. */
const STAIN = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='520' height='130'><filter id='s' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.018 .022' numOctaves='5' seed='21' stitchTiles='stitch'/><feColorMatrix values='1.9 0 0 0 -.42  1.6 0 0 0 -.4  1.3 0 0 0 -.4  0 0 0 0 1'/></filter><rect width='520' height='130' filter='url(#s)'/></svg>`)
const LIT = 'linear-gradient(180deg, rgb(255 196 120 / 0.2), transparent 22%, transparent 74%, rgb(20 6 0 / 0.36))'
/** The line the film's maker drew between the holes and the frames. */
const RULES = 'linear-gradient(180deg, transparent, transparent)'

/** One strip of film with its frames laid in it. `seed` sets where its holes and stains fall. */
function Film({ seed, cols, children }: { seed: string; cols: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="dr-film" data-film-strip style={{ '--dr-phase': `${-((hashOf(seed) % 1000) / 1000) * 12}em` } as CSSProperties}>
      <i aria-hidden style={{ backgroundImage: [BLOOM, BLOOM, LIT, STAIN, RULES].join(', '), maskImage: `${HOLES}, ${HOLES}, linear-gradient(#000, #000)` }} />
      <div className="dr-gates" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{children}</div>
    </div>
  )
}

/** The part of one painting seen through the frame at (`col`, `row`) of a `cols` by `rows` field, the painting covering the whole field and never stretched. */
const through = (src: string, wide: number, col: number, row: number, cols: number, rows: number, frame: number): CSSProperties => {
  const field = (cols * frame) / rows
  const [w, h] = field >= wide ? [cols, (cols * frame) / wide] : [(rows * wide) / frame, rows]
  const place = (i: number, n: number, size: number): number => (size <= 1.001 ? 50 : ((i + (size - n) / 2) / (size - 1)) * 100)
  return { backgroundImage: `url("${src}")`, backgroundSize: `${w * 100}% ${h * 100}%`, backgroundPosition: `${place(col, cols, w).toFixed(2)}% ${place(row, rows, h).toFixed(2)}%` }
}
/** A picture's width over its height, once it is known. */
function useShape(src: string): number | null {
  const [shape, setShape] = useState<number | null>(null)
  useEffect(() => {
    const image = new Image()
    image.onload = () => setShape(image.naturalWidth / image.naturalHeight)
    image.onerror = () => setShape(1.5)
    image.src = src
    return () => void (image.onload = null)
  }, [src])
  return shape
}

type FilmBook = { wroteOn: string[]; perDay: Record<string, number>; streak: { n: number; from: string; to: string } }
/** A day's count on its frame, over whatever the frame shows. */
const onFrame: CSSProperties = { color: '#fff6e2', textShadow: '0 1px 2px rgb(20 6 0 / 0.95), 0 0 5px rgb(20 6 0 / 0.8)' }

/**
 * The days of a month (a strip a week) or of a year (a strip a month) as film: every day written on is a frame exposed,
 * and through them all, one painting is seen, so the more days were written, the more of it has come out. A day with
 * a picture of the person's own shows that instead; one with nothing is a frame left dark; one to come, bare stock.
 */
export function DaysOnFilm({ period, from, to, book, pictures, heading, words, accent }: { period: 'month' | 'year'; from: string; to: string; book: FilmBook; pictures: Map<string, { src: string; title: string }>; heading: string; /** The figure, the run and the lines under the heading. */ words: ReactNode; accent?: number }): React.JSX.Element {
  const year = period === 'year'
  const today = dayKey()
  const wrote = new Set(book.wroteOn)
  const painting = paintingFor(`days:${from}`)
  const shape = useShape(painting.src)
  const start = dayjs(from).startOf('month')
  const lead = year ? 0 : (start.day() + 6) % 7
  const strips: (string | null)[][] = year
    ? Array.from({ length: 12 }, (_, m) => Array.from({ length: start.add(m, 'month').daysInMonth() }, (_, d) => dayKey(start.add(m, 'month').date(d + 1))))
    : Array.from({ length: Math.ceil((lead + start.daysInMonth()) / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => { const n = w * 7 + d - lead; return n < 0 || n >= start.daysInMonth() ? null : dayKey(start.add(n, 'day')) }))
  const cols = year ? 31 : 7
  const frame = year ? 0.8 : 1.55
  const all = strips.flat().filter((day): day is string => !!day)
  const on = (day: string): boolean => wrote.has(day) && day >= from && day <= to
  const inRun = (day: string): boolean => year && book.streak.n >= 2 && day >= book.streak.from && day <= book.streak.to
  const has = { bare: all.some((day) => day < today && !on(day)), today: all.includes(today), ahead: all.some((day) => day > today) }
  const name: CSSProperties = label('0.68em', { color: 'var(--wp-quiet)', letterSpacing: '0.08em' })
  const key = (kind: string, swatch: ReactNode, said: string): React.JSX.Element => <span key={kind} data-day-key={kind} className="inline-flex items-center gap-[0.5em] whitespace-nowrap">{swatch}{said}</span>
  const gate = (attrs: Record<string, string>, style: CSSProperties = {}): React.JSX.Element => <span aria-hidden className={year ? 'dr-year' : ''}><span className="dr-gate" style={{ width: '1.5em', height: '1.1em', ...style }} {...attrs} /></span>
  return (
    <Page object="film" a="0.6fr" b="1.4fr" words={<><h2 className="m-0 text-balance" style={display('2.2em')}>{heading}</h2>{words}</>}>
      <motion.div data-wrap-film-days={period} className={`dr-film-days ${year ? 'dr-year' : ''}`} style={{ '--dr-left': year ? '2.6em' : '0em' } as CSSProperties}
        initial={accent === undefined || still() ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE, delay: accent ?? 0 }}>
        {!year && <div className="mb-[0.4em] grid grid-cols-7 gap-[0.3em] px-[0.5em]">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((one) => <span key={one} className="pl-[0.3em]" style={name}>{one}</span>)}</div>}
        <div className={`grid items-center ${year ? 'gap-y-[0.22em]' : 'gap-y-[0.42em]'}`} style={{ gridTemplateColumns: year ? '2.6em minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
          {strips.map((days, row) => [
            year && <span key={`m${row}`} style={{ ...name, color: 'var(--wp-ink)' }}>{start.add(row, 'month').format('MMM')}</span>,
            <Film key={row} seed={`${from}:${row}`} cols={cols}>
              {days.map((day, col) => {
                if (!day) return <span key={col} aria-hidden style={{ aspectRatio: frame }} />
                const when = day > today ? 'ahead' : day === today ? 'today' : undefined
                const lit = on(day)
                const own = !year && lit ? pictures.get(day) : undefined
                const n = book.perDay[day] ?? 0
                return (
                  <span key={day} data-film-day={day} data-when={when} data-written={lit ? '' : undefined} data-run={lit && inRun(day) ? '' : undefined} className="dr-gate" title={`${dayjs(day).format('D MMMM')}: ${lit ? `${num(n)} kept` : when === 'ahead' ? 'still to come' : 'nothing written'}`}
                    style={{ aspectRatio: frame, ...(lit && !own && shape ? through(painting.src, shape, col, row, cols, strips.length, frame) : {}) }}>
                    {own && <OwnFrame src={own.src} title={own.title} />}
                    {!year && <span className="absolute top-[0.16em] left-[0.36em] z-[1] tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '1.05em', lineHeight: 1, ...(when === 'ahead' ? { color: '#2a0f02' } : { ...onFrame, opacity: lit ? 1 : 0.72 }), ...(when === 'today' ? { background: '#b3231d', textShadow: 'none', padding: '0.12em 0.3em 0.08em', margin: '-0.16em 0 0 -0.36em', borderBottomRightRadius: '0.35em' } : {}) }}>{dayjs(day).date()}</span>}
                    {!year && lit && n > 0 && <span data-day-kept className="absolute right-[0.5em] bottom-[0.34em] z-[1] whitespace-nowrap tabular-nums" style={{ ...label('0.68em', { letterSpacing: '0.02em', fontWeight: 700, textTransform: 'none' }), ...onFrame }}>{num(n)} kept</span>}
                  </span>
                )
              })}
            </Film>
          ])}
        </div>
        <div data-film-key className="mt-[0.7em] flex flex-wrap items-center gap-x-[1.3em] gap-y-[0.3em] text-[0.8em] leading-[1.35]" style={{ color: 'var(--wp-quiet)', paddingLeft: 'var(--dr-left)' }}>
          {key('on', gate({ 'data-written': '' }, shape ? through(painting.src, shape, 1, 1, 3, 3, 1.4) : {}), 'a day you wrote on')}
          {year && book.streak.n >= 2 && key('run', gate({ 'data-written': '', 'data-run': '' }, { backgroundColor: '#c77a35' }), `your longest run, ${num(book.streak.n)} days`)}
          {has.bare && key('bare', gate({}), 'nothing written')}
          {year && has.today && key('today', gate({ 'data-when': 'today' }, { boxShadow: '0 0 0 1.5px #fff3dc, 0 0 0 2.5px #7d3a12' }), 'today')}
          {!year && has.today && key('today', <span aria-hidden className="size-[0.95em]" style={{ background: '#b3231d', borderBottomRightRadius: '0.35em' }} />, 'today')}
          {has.ahead && key('ahead', gate({ 'data-when': 'ahead' }, { backgroundColor: '#c08050' }), 'still to come')}
        </div>
        <p data-wrap-credit className="m-0 mt-[0.45em] text-[0.8em] leading-[1.35] italic" style={{ color: 'var(--wp-quiet)', paddingLeft: 'var(--dr-left)' }}>Showing through the days you wrote: {painting.title}</p>
      </motion.div>
    </Page>
  )
}
function OwnFrame({ src, title }: { src: string; title: string }): React.JSX.Element {
  const focus = useFaceFocus(src, 1.55)
  return <img src={src} alt={title} draggable={false} decoding="async" className="absolute inset-0 size-full object-cover" style={{ objectPosition: focus }} />
}

/* ------------------------------------------------------------------ A thought in the hand, over a drawing */

/**
 * The app's own pen drawings that have a sky to set a sun in (assets/drawings). `ink`: how dark a mark must be to print,
 * and how fast it fills in, over each sheet's own paper tone. `night`: the same in light ink on dark stock, where a wash
 * drawing reads as a photograph's negative, so it has none and is not printed there. `sun`: where it stands and how big;
 * `view`: the part shown, both in hundredths of the drawing's own width.
 */
const DRAWINGS = [
  { src: ruinsOnAHill, box: [100, 58], view: [4, 8, 92, 48], ink: [0.76, 3.2], night: null, sun: [25, 27, 8] },
  { src: ruinsByABridge, box: [100, 68], view: [3, 16, 94, 49], ink: [0.56, 3.4], night: [0.56, 3.4], sun: [47, 37, 7.5] },
  { src: mountainLake, box: [100, 58], view: [3, 8, 94, 48], ink: [0.82, 5], night: [0.75, 4.4], sun: [58, 21, 6.5] },
  { src: treesByAFence, box: [100, 143], view: [3, 84, 94, 56], ink: [0.86, 4.2], night: [0.86, 4.2], sun: [82, 102, 9] }
] as const
/** Long fibres lying in the sheet (the owner's picture 4), drawn once and kept. */
const FIBRE = ((): string => {
  let seed = 11
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
  const strands = Array.from({ length: 420 }, () => {
    const [x, y, long, turn, bend] = [next() * 620, next() * 620, 2 + next() * next() * 15, next() * 360, (next() - 0.5) * 6]
    return `<path d='M0 0q${(long / 2).toFixed(1)} ${bend.toFixed(1)} ${long.toFixed(1)} 0' transform='translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${turn.toFixed(0)})' stroke-opacity='${(0.12 + next() * 0.4).toFixed(2)}' stroke-width='${(0.4 + next() * 0.5).toFixed(2)}'/>`
  }).join('')
  return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='620' height='620'><g fill='none' stroke='#9a7d52'>${strands}</g></svg>`)
})()

/** A museum drawing printed in the page's one ink: its paper dropped out, its lines kept, fading at its edges, and its sun laid in flat under them. */
function PenDrawing({ seed }: { seed: string }): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const night = useSurface() === 'dark'
  const set = DRAWINGS.filter((each) => !night || each.night)
  const one = set[hashOf(seed) % set.length]
  const [dark, gain] = (night && one.night) || one.ink
  const [w, h] = one.box
  const [vx, vy, vw, vh] = one.view
  const [x, y, r] = one.sun
  return (
    <div className="dr-drawing" data-thought-drawing aria-hidden>
      <svg viewBox={one.view.join(' ')} preserveAspectRatio="xMidYMax meet" className="absolute inset-0 size-full">
        <defs>
          {/* Ink where the sheet is darker than its own paper, none where it is not. */}
          <filter id={`ink${id}`} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${-0.3 * gain} ${-0.59 * gain} ${-0.11 * gain} 0 ${dark * gain}`} result="line" />
            <feFlood style={{ floodColor: 'var(--wp-ink)' }} />
            <feComposite in2="line" operator="in" />
          </filter>
          <filter id={`flat${id}`} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="8" /><feDisplacementMap in="SourceGraphic" scale="0.7" /></filter>
          <radialGradient id={`edge${id}`}><stop offset="0.78" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
          <mask id={`fade${id}`}><rect x={vx} y={vy} width={vw} height={vh} fill={`url(#edge${id})`} /></mask>
        </defs>
        <circle data-thought-colour cx={x} cy={y} r={r} fill={WASH.ochre} fillOpacity="0.78" filter={`url(#flat${id})`} />
        <g mask={`url(#fade${id})`}>
          <image href={one.src} width={w} height={h} preserveAspectRatio="xMidYMid slice" filter={`url(#ink${id})`} />
        </g>
      </svg>
    </div>
  )
}

/** Your own line, as large as its length allows. */
const handSize = (n: number): string => (n <= 40 ? '4.2em' : n <= 80 ? '3.2em' : n <= 130 ? '2.4em' : n <= 220 ? '2em' : '1.7em')

/** What you wrote beside a passage, as the page's own line; the passage it answers, whole, beside it. */
export function ThoughtOverDrawing({ thought, when, note }: { thought: { text: string; passage: string; who: string | null; from: string | null }; when: string; note: string | null }): React.JSX.Element {
  const { text, passage, who, from } = thought
  const source = from ?? who
  const by = who && from && who.trim().toLowerCase() !== from.trim().toLowerCase() ? who : null
  return (
    <Page object="thought" a="1.6fr" b="1fr" words={<div className="dr-thought h-full">
      <div data-wrap-card-note className="pt-[0.5em] text-center" style={{ fontSize: `calc(${handSize(text.length)} * var(--dr-big, 1))`, lineHeight: 1.16 }}><Hand text={clip(text, 420)} /></div>
      <PenDrawing seed={passage} />
      {source && <div data-thought-source className="-mt-[0.6em] self-end pr-[6%]" style={{ fontSize: '1.45em', lineHeight: 1.2 }}><Hand text={clip(source, 40)} /></div>}
    </div>}>
      <div className="relative flex flex-col justify-center">
        <figure data-wrap-margin-papers className="m-0">
          <p className="m-0 mb-[0.8em]" style={label('0.7em', { color: 'var(--wp-red)' })}>What you were answering</p>
          <blockquote data-wrap-passage className="m-0 text-pretty" style={{ fontFamily: TYPE.serif, fontSize: passage.length <= 140 ? '1.5em' : passage.length <= 240 ? '1.3em' : '1.12em', lineHeight: 1.4 }}>“{passage.replace(/^["“]|["”]$/g, '')}”</blockquote>
          {source && <figcaption className="mt-[0.8em]" style={{ ...small, fontSize: '0.95em' }}><i>{source}</i>{by ? `, ${by}` : ''}</figcaption>}
        </figure>
        <p className="m-0 mt-[1.6em] text-pretty" style={small}>You wrote this on {when}.{note ? ` ${note}` : ''}</p>
      </div>
      <span aria-hidden className="dr-fibre" style={{ backgroundImage: FIBRE }} />
    </Page>
  )
}

/* ------------------------------------------------------------------ Faces round a word */

/** Old paintings with people in them, for people to stand before: the sandbox's own, credited as its SOURCES.txt does. */
const PEOPLED = [
  { src: babel, title: 'The Tower of Babel, Pieter Bruegel the Elder, 1563' },
  { src: ginevra, title: 'Ginevra de’ Benci, Leonardo da Vinci, c. 1474' },
  { src: medusa, title: 'The Raft of the Medusa, Théodore Géricault, 1819' },
  { src: simonetta, title: 'Portrait of a Lady, Sandro Botticelli, c. 1480' },
  { src: pompeii, title: 'The Last Day of Pompeii, Karl Bryullov, 1833' }
]
export type Met = { name: string; how: string; /** A person, with a face; a work has its first letter. */ face: boolean }
/** Seconds a painting stays before the next comes through it, and seconds for the faces to go once round. */
const RINGED = { painting: 15, round: 170 } as const

/**
 * Who you met, standing round the span's word before an old painting: round portraits, the nearest at the top and
 * largest, going slowly round and swelling a little as they pass it; the painting behind gives way to the next. Point
 * at a face, or reach it by key, and everything stands still while the word says who it is and how they came.
 */
export function FacesRound({ word, people, more, seed }: { word: string; people: Met[]; more: number; seed: string }): React.JSX.Element {
  const plate = useRef<HTMLDivElement>(null)
  const nodes = useRef<(HTMLButtonElement | null)[]>([])
  const [room, setRoom] = useState({ w: 0, h: 0, em: 15 })
  const [lit, setLit] = useState<number | null>(null)
  const [hung, setHung] = useState(0)
  const over = useRef(false)
  const held = useContext(WrapHeld)
  const go = useRef({ angle: 0, pace: 1 })
  const set = PEOPLED.map((_, i) => PEOPLED[(hashOf(seed) + i) % PEOPLED.length]).slice(0, 3)
  useLayoutEffect(() => {
    const box = plate.current!
    const read = (): void => setRoom({ w: box.clientWidth, h: box.clientHeight, em: parseFloat(getComputedStyle(box).fontSize) })
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  const n = people.length
  const most = Math.min(room.w, room.h)
  const size = Math.round(Math.max(40, Math.min(132, most * (n <= 2 ? 0.34 : n <= 4 ? 0.28 : n <= 6 ? 0.235 : 0.2))))
  const name = room.em * 0.8 * 2.4
  const [rx, ry] = [Math.max(0, Math.min(room.w / 2 - Math.max(size / 2, room.em * 3.9) - 6, room.h * 0.62)), Math.max(0, room.h / 2 - size / 2 - name - 4)]
  const place = (): void => {
    for (const [i, node] of nodes.current.entries()) {
      if (!node) continue
      const a = go.current.angle + (i / n) * Math.PI * 2
      const near = (1 + Math.cos(a)) / 2
      const scale = 0.66 + 0.34 * near
      node.style.transform = `translate(${(Math.sin(a) * rx).toFixed(2)}px, ${(-Math.cos(a) * ry - name / 2).toFixed(2)}px)`
      node.style.zIndex = String(Math.round(near * 10))
      ;(node.firstElementChild as HTMLElement).style.transform = `scale(${scale.toFixed(4)})`
      ;(node.lastElementChild as HTMLElement).style.transform = `translateY(${((size * scale) / 2 + 5).toFixed(2)}px)`
    }
  }
  useLayoutEffect(place)
  // Few faces sway a little to and fro; five or more go round. All of it slows to a stop when pointed at or held.
  useLiving(1.2, (t, come, dt) => {
    const at = go.current
    at.pace += ((over.current || held ? 0 : 1) - at.pace) * Math.min(1, dt * 4)
    if (!come || at.pace < 0.004) return
    at.angle += dt * come * at.pace * (n >= 5 ? (Math.PI * 2) / RINGED.round : 0.03 * Math.cos(t / 5))
    place()
    const next = Math.floor(t / RINGED.painting) % set.length
    if (next !== hung) setHung(next)
  })
  const who = lit === null ? null : people[lit]
  const hush = (i: number | null): void => ((over.current = i !== null), setLit(i))
  return (
    <div ref={plate} className="dr-plate dr-ring" data-wrap-faces={n} style={{ minHeight: '20em' }}>
      {set.map((one, i) => <img key={one.src} src={one.src} alt="" draggable={false} decoding="async" style={{ objectPosition: '50% 25%', filter: 'brightness(0.66) saturate(0.85)', opacity: i === hung ? 1 : 0, transition: 'opacity 2.6s cubic-bezier(0.42, 0, 0.58, 1)' }} />)}
      <span aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 75% 75% at 50% 46%, transparent 40%, rgb(14 9 5 / 0.5))' }} />
      {room.w > 0 && people.map((one, i) => (
        <button key={one.name} type="button" ref={(node) => void (nodes.current[i] = node)} data-series-met={one.name} data-up={lit === i ? '' : undefined} aria-label={`${one.name}: ${one.how}`} style={{ width: size, height: size, margin: -size / 2 }}
          onPointerEnter={() => hush(i)} onPointerLeave={() => hush(null)} onFocus={() => hush(i)} onBlur={() => hush(null)} onClick={() => hush(i)}>
          <span className="dr-face">
            {one.face ? <Avatar name={one.name} size={Math.round(size * 0.9)} /> : (
              <span className="dr-face" style={{ position: 'static', width: '90%', height: '90%', background: '#efe6d2', color: '#2b2622', fontFamily: TYPE.display, fontSize: size * 0.5, boxShadow: 'none' }}>{[...one.name.replace(/^(the|a|an)\s+/i, '')][0]?.toUpperCase()}</span>
            )}
          </span>
          <span className="dr-name" style={{ fontFamily: TYPE.label }}>{clip(one.name, 34)}</span>
        </button>
      ))}
      <div data-wrap-faces-word className="dr-pill" style={{ maxWidth: Math.max(130, 2 * (rx - size / 2) - 10), fontFamily: TYPE.label }}>
        {who ? <span className="block text-balance"><b className="block text-[1em] leading-[1.25] font-semibold">{who.name}</b><span className="mt-[0.15em] block text-[0.82em] leading-[1.35]">{who.how}</span></span>
          : <span className="text-[1.25em] leading-[1.2] font-medium">{word}</span>}
      </div>
      <p data-wrap-credit className="dr-credit">{set[hung].title}</p>
      {more > 0 && <p className="dr-credit" style={{ left: 'auto', right: '0.9em', fontStyle: 'normal', fontFamily: TYPE.label }}>and {num(more)} more</p>}
    </div>
  )
}
/** The page it stands on: the faces, and the span's counts of who and what came, beside them. */
export function WhoYouMet({ words, ...ring }: Parameters<typeof FacesRound>[0] & { words: ReactNode }): React.JSX.Element {
  return <Page object="faces" a="0.62fr" b="1.38fr" words={words}><FacesRound {...ring} /></Page>
}
