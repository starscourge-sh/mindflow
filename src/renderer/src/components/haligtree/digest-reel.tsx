import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { useSurface } from '@/lib/use-alive'
import { useFaceFocus } from '@/lib/face-focus'
import { small as smallCopy } from '@/lib/small-picture'
import { dayjs, dayKey, num, plural } from '../../../../main/dates'
import mill from '@/assets/drawings/bewick/mill-and-punt.webp'
import millBody from '@/assets/drawings/bewick/mill-and-punt-body.webp'
import goats from '@/assets/drawings/bewick/goats-on-a-crag.webp'
import goatsBody from '@/assets/drawings/bewick/goats-on-a-crag-body.webp'
import rowing from '@/assets/drawings/bewick/rowing-home.webp'
import rowingBody from '@/assets/drawings/bewick/rowing-home-body.webp'
import rock from '@/assets/drawings/bewick/marsden-rock.webp'
import rockBody from '@/assets/drawings/bewick/marsden-rock-body.webp'
import homer from '@/assets/sandbox/apotheosis-of-homer.webp'
import tribute from '@/assets/sandbox/tribute-money.webp'
import primavera from '@/assets/sandbox/primavera.webp'
import annunciation from '@/assets/sandbox/annunciation.webp'
import { Avatar } from './avatar'
import { PRESS } from './ink'
import { TYPE, WASH } from './wrap-look'
import { Hand, useLiving } from './wrap-art'
import { hashOf, paintingFor, sceneFor } from './wrap-series'
import './digest-reel.css'

/**
 * Three of the digest's pages as the objects in the owner's pictures of 16 Dec (Studio/research/digest-refs-29nov,
 * 16dec-*): the days of a week as a picture reel (videos 1 and 2), the days of a month as strips of film
 * (picture 3), a thought of yours in your hand over a wood engraving (picture 4), and who you met as faces round a word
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

/* ------------------------------------------------------------------ The picture a day wears, on the reel and on the film */

/** Whether a picture cut to a small frame has anything to see in it: its tones spread, and neither near black nor near white. */
const seen = new Map<string, Promise<boolean>>()
const hasLight = (src: string, aspect: number): Promise<boolean> => {
  const key = `${aspect.toFixed(2)} ${src}`
  // Read as bytes, not through an <img>: a picture in the book's store is another origin, and its canvas could not be read back.
  if (!seen.has(key)) seen.set(key, fetch(smallCopy(src)).then((one) => one.blob()).then((blob) => createImageBitmap(blob)).then((image) => {
    const [w, h] = [32, Math.round(32 / aspect)]
    const draw = new OffscreenCanvas(w, h).getContext('2d')!
    const wide = Math.min(image.width, image.height * aspect)
    draw.drawImage(image, (image.width - wide) / 2, (image.height - wide / aspect) / 2, wide, wide / aspect, 0, 0, w, h)
    const { data } = draw.getImageData(0, 0, w, h)
    const tones = Array.from({ length: w * h }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255)
    const middle = tones.reduce((sum, one) => sum + one, 0) / tones.length
    return middle > 0.12 && middle < 0.9 && Math.sqrt(tones.reduce((sum, one) => sum + (one - middle) ** 2, 0) / tones.length) > 0.08
  }).catch(() => true))
  return seen.get(key)!
}
type Picture = { src: string; title: string }
/**
 * What each day written shows in a small frame, the week's reel and the month's film alike: a picture of yours from that
 * day, whole to the frame's edges, else a painting of strong light and dark (sceneFor). One of yours too plain to see
 * that small, near black or near blank, gives way to a painting; its day still says what it was.
 */
function useDayPictures(written: string[], own: Map<string, Picture>, aspect: number): Map<string, Picture> {
  const [plain, setPlain] = useState<ReadonlySet<string>>(new Set())
  const asked = written.map((day) => own.get(day)?.src ?? '').join(' ')
  useEffect(() => {
    let live = true
    for (const src of asked.split(' ').filter(Boolean)) void hasLight(src, aspect).then((lit) => live && !lit && setPlain((was) => new Set([...was, src])))
    return () => void (live = false)
  }, [asked, aspect])
  return new Map(written.map((day) => {
    const mine = own.get(day)
    return [day, mine && !plain.has(mine.src) ? mine : sceneFor(day)]
  }))
}
/** It, cut to its frame round the faces in it. */
function DayPicture({ src, title, aspect }: Picture & { aspect: number }): React.JSX.Element {
  const focus = useFaceFocus(src, aspect)
  return <img data-day-picture src={smallCopy(src)} alt={title} draggable={false} decoding="async" style={{ objectPosition: focus }} />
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
  const shown = useDayPictures(days.filter((one) => one.written).map((one) => one.day), pictures, RING.w / RING.h)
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
              const scene = shown.get(one.day)!
              return (
                <button key={one.day} type="button" data-reel-window={one.day} data-up={i === up ? '' : undefined} className="dr-chip" tabIndex={-1} aria-label={`${dayjs(one.day).format('dddd D MMMM')}: ${plural(one.n, 'thing')} kept`}
                  style={{ transform: `rotate(${i * STEP}deg) translateY(${(-RING.r / 188) * 100}%)` }} onClick={() => hand(i, true)}>
                  <DayPicture {...scene} aspect={RING.w / RING.h} />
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

/* ------------------------------------------------------------------ The month's film */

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

/** One strip of film with its frames laid in it. `seed` sets where its holes and stains fall. */
function Film({ seed, children }: { seed: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="dr-film" data-film-strip style={{ '--dr-phase': `${-((hashOf(seed) % 1000) / 1000) * 12}em` } as CSSProperties}>
      <i aria-hidden style={{ backgroundImage: [BLOOM, BLOOM, LIT, STAIN].join(', '), maskImage: `${HOLES}, ${HOLES}, linear-gradient(#000, #000)` }} />
      <div className="dr-gates">{children}</div>
    </div>
  )
}

/** A day's date and count on its frame, over whatever the frame shows. */
const onFrame: CSSProperties = { color: '#fff6e2', textShadow: '0 1px 2px rgb(20 6 0 / 0.95), 0 0 5px rgb(20 6 0 / 0.8)' }
/** A frame's shape, flatter the more weeks the month has: five or six at four weeks' shape shrank every word on the page to fit. */
const frameOf = (weeks: number): number => (weeks <= 4 ? 1.55 : weeks === 5 ? 1.85 : 2.3)

/**
 * The days of a month as film, a strip a week: every day written on is a frame exposed, with a whole small picture of its
 * own (useDayPictures); one with nothing is a frame left dark; one to come, bare stock.
 */
export function DaysOnFilm({ from, to, book, pictures, heading, words, accent }: { from: string; to: string; book: { wroteOn: string[]; perDay: Record<string, number> }; pictures: Map<string, Picture>; heading: string; /** The figure, the run and the lines under the heading. */ words: ReactNode; accent?: number }): React.JSX.Element {
  const today = dayKey()
  const start = dayjs(from).startOf('month')
  const lead = (start.day() + 6) % 7
  const strips = Array.from({ length: Math.ceil((lead + start.daysInMonth()) / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => { const n = w * 7 + d - lead; return n < 0 || n >= start.daysInMonth() ? null : dayKey(start.add(n, 'day')) }))
  const weeks = strips.length
  const frame = frameOf(weeks)
  // Never taller than its share of the page: the film goes by the column's width, so on a low page only the words could
  // give, and every one of them was set at two thirds its size over empty paper (16 Dec). 4.8em: the days' names and the key.
  const tall: CSSProperties = { aspectRatio: frame, maxHeight: `calc((100cqh - 4.8em) / ${weeks} - 2.14em)` }
  const all = strips.flat().filter((day): day is string => !!day)
  const written = all.filter((day) => day >= from && day <= to && book.wroteOn.includes(day))
  const shown = useDayPictures(written, pictures, frame)
  const bare = all.some((day) => day < today && !shown.has(day))
  const ahead = all.some((day) => day > today)
  const key = (kind: string, swatch: ReactNode, said: string): React.JSX.Element => <span data-day-key={kind} className="inline-flex items-center gap-[0.5em] whitespace-nowrap">{swatch}{said}</span>
  const gate = (attrs: Record<string, string>, style: CSSProperties = {}): React.JSX.Element => <span aria-hidden className="dr-gate" style={{ width: '1.5em', height: '1.1em', ...style }} {...attrs} />
  return (
    <Page object="film" a="0.6fr" b="1.4fr" words={<><h2 className="m-0 text-balance" style={display('2.2em')}>{heading}</h2>{words}</>}>
      <motion.div data-wrap-film-days className="dr-film-days"
        initial={accent === undefined || still() ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE, delay: accent ?? 0 }}>
        <div className="mb-[0.4em] grid grid-cols-7 gap-[0.3em] px-[0.5em]">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((one) => <span key={one} className="pl-[0.3em]" style={label('0.68em', { color: 'var(--wp-quiet)', letterSpacing: '0.08em' })}>{one}</span>)}</div>
        <div className="grid gap-y-[0.42em]">
          {strips.map((days, row) => (
            <Film key={row} seed={`${from}:${row}`}>
              {days.map((day, col) => {
                if (!day) return <span key={col} aria-hidden style={tall} />
                const when = day > today ? 'ahead' : day === today ? 'today' : undefined
                const picture = shown.get(day)
                const n = book.perDay[day] ?? 0
                return (
                  <span key={day} data-film-day={day} data-when={when} data-written={picture ? '' : undefined} className="dr-gate" title={`${dayjs(day).format('D MMMM')}: ${picture ? `${num(n)} kept. ${picture.title}` : when === 'ahead' ? 'still to come' : 'nothing written'}`} style={tall}>
                    {picture && <DayPicture {...picture} aspect={frame} />}
                    <span className="absolute top-[0.16em] left-[0.36em] z-[1] tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '1.05em', lineHeight: 1, ...(when === 'ahead' ? { color: '#2a0f02' } : { ...onFrame, opacity: picture ? 1 : 0.72 }), ...(when === 'today' ? { background: '#b3231d', textShadow: 'none', padding: '0.12em 0.3em 0.08em', margin: '-0.16em 0 0 -0.36em', borderBottomRightRadius: '0.35em' } : {}) }}>{dayjs(day).date()}</span>
                    {picture && n > 0 && <span data-day-kept className="absolute right-[0.5em] bottom-[0.34em] z-[1] whitespace-nowrap tabular-nums" style={{ ...label('0.68em', { letterSpacing: '0.02em', fontWeight: 700, textTransform: 'none' }), ...onFrame }}>{num(n)} kept</span>}
                  </span>
                )
              })}
            </Film>
          ))}
        </div>
        <div data-film-key className="mt-[0.7em] flex flex-wrap items-center gap-x-[1.3em] gap-y-[0.3em] text-[0.8em] leading-[1.35]" style={{ color: 'var(--wp-quiet)' }}>
          {all.includes(today) && key('today', <span aria-hidden className="size-[0.95em]" style={{ background: '#b3231d', borderBottomRightRadius: '0.35em' }} />, 'today')}
          {bare && key('bare', gate({}), 'nothing written')}
          {ahead && key('ahead', gate({ 'data-when': 'ahead' }, { backgroundColor: '#c08050' }), 'still to come')}
          {written.length > 0 && <span className="italic">{written.some((day) => shown.get(day) === pictures.get(day)) ? 'Your picture from the day, or an old painting where there was none' : 'An old painting for each day you wrote'}</span>}
        </div>
      </motion.div>
    </Page>
  )
}

/* ------------------------------------------------------------------ A thought in the hand, over a drawing */

/**
 * Thomas Bewick's wood engravings (assets/drawings/bewick), cut to ink on nothing. `body`: the whole of what is drawn,
 * filled, so the sun is hidden by the land it goes down behind, and the dark look can print the land light first and its
 * lines dark over it, its lights and shades as Bewick cut them. `sun`: where it stands and how big, in the print's own
 * pixels; `sea`: the line it goes down behind where the sky is cut too, so the body cannot hide it.
 */
const PRINTS: { src: string; body: string; box: [number, number]; sun: [number, number, number]; sea?: number; /** Its figures stand on a bare sky: on dark stock they would be lost in it, so it is not printed there. */ sky?: true }[] = [
  { src: mill, body: millBody, box: [600, 390], sun: [462, 138, 52] },
  { src: goats, body: goatsBody, box: [600, 468], sun: [452, 218, 56], sky: true },
  { src: rowing, body: rowingBody, box: [600, 384], sun: [452, 52, 46] },
  { src: rock, body: rockBody, box: [600, 352], sun: [410, 195, 46], sea: 195 }
]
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

/** One of them printed on the page in its one ink, the sun laid flat behind the land. */
function Vignette({ seed }: { seed: string }): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const dark = useSurface() === 'dark'
  const set = PRINTS.filter((each) => !dark || !each.sky)
  const one = set[hashOf(seed) % set.length]
  const [w, h] = one.box
  const [x, y, r] = one.sun
  // A picture's shape filled with one ink: on dark stock the land is printed light, then its lines in the stock's own dark.
  const inked = (name: string, color: string): React.JSX.Element => <filter id={`${name}${id}`} x="0" y="0" width="100%" height="100%"><feFlood style={{ floodColor: color }} /><feComposite in2="SourceAlpha" operator="in" /></filter>
  const sun = <circle data-thought-colour cx={x} cy={y} r={r} fill={WASH.ochre} fillOpacity={one.sea ? 0.85 : 0.95} mask={one.sea ? undefined : `url(#sky${id})`} clipPath={one.sea ? `url(#sea${id})` : undefined} />
  return (
    <div className="dr-drawing" data-thought-drawing aria-hidden>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax meet" className="absolute inset-0 size-full" style={{ overflow: 'visible' }}>
        <defs>
          {inked('land', '#e9dfc8')}
          {inked('line', dark ? '#211c18' : 'var(--wp-ink)')}
          {inked('cut', '#000')}
          <mask id={`sky${id}`} maskUnits="userSpaceOnUse" x={-r} y={-r} width={w + 2 * r} height={h + r}><rect x={-r} y={-r} width={w + 2 * r} height={h + r} fill="#fff" /><image href={one.body} width={w} height={h} filter={`url(#cut${id})`} /></mask>
          {one.sea && <clipPath id={`sea${id}`}><rect width={w} height={one.sea} /></clipPath>}
        </defs>
        {!one.sea && sun}
        {dark && <image href={one.body} width={w} height={h} filter={`url(#land${id})`} />}
        {one.sea && sun}
        <image href={one.src} width={w} height={h} filter={`url(#line${id})`} />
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
      <Vignette seed={passage} />
      {source && <div data-thought-source className="mt-[0.15em] self-end pr-[6%]" style={{ fontSize: '1.45em', lineHeight: 1.2 }}><Hand text={clip(source, 40)} /></div>}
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

/** Old paintings of people at peace, for the people someone met to stand before: chosen by hand, never a death, a battle or distress, and never one large face, which the word would cross. The sandbox's own, credited as its SOURCES.txt does. */
const PEOPLED = [
  { src: homer, title: 'The Apotheosis of Homer, Jean-Auguste-Dominique Ingres, 1827' },
  { src: tribute, title: 'The Tribute Money, Masaccio, c. 1425' },
  { src: primavera, title: 'Primavera, Sandro Botticelli, c. 1480' },
  { src: annunciation, title: 'Annunciation, Leonardo da Vinci, c. 1472' }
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
      <span aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 46% 40% at 50% 50%, rgb(14 9 5 / 0.62), rgb(14 9 5 / 0.4) 45%, transparent), radial-gradient(ellipse 75% 75% at 50% 46%, transparent 50%, rgb(14 9 5 / 0.45))' }} />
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
      <div data-wrap-faces-word className="dr-word" style={{ width: Math.max(130, 2 * (rx - size / 2) - 10) }}>
        {who ? <><span className="block text-balance" style={{ fontFamily: TYPE.display, fontSize: '1.9em', lineHeight: 1.05 }}>{who.name}</span><span className="mt-[0.35em] block text-balance text-[0.95em] leading-[1.35]">{who.how}</span></>
          : <span className="block text-balance" style={{ fontFamily: TYPE.display, fontSize: word.length > 12 ? '2.6em' : '3.4em', lineHeight: 1 }}>{word}</span>}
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
