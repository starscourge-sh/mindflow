import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import HoloCard from '@/components/ui/holo-card-rb'
import { still } from '@/lib/motion'
import { dayjs } from '../../../../main/dates'
import { Postmark } from './memory-postcard'
import { TYPE } from './wrap-look'

/**
 * A digest's stamp: how a finished week, month or year announces itself (on Home's cover, in the sidebar's corner
 * where achievements land, and as a tile once opened). A postage stamp, perforated, printed in two or three inks: a
 * sun, a shape cut from the CC0 set in assets/stamp-art, the span's one big figure, its name, franked with the
 * postmark. Every span draws its own from its id, never the same one twice running: six inks, three layouts, sixteen
 * shapes, its own tilt and postmark (the owner, 29 Nov: "there is variety allowing for a non-monotonous experience
 * every time"). It catches the light as the pointer moves over it, a holographic foil, and a slow glint crosses it
 * while it waits (both still under Reduce motion).
 */

const ART = Object.values(import.meta.glob('../../assets/stamp-art/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>)

/** Paper, ink, the sun and the year's mark: after letterpress stamps, two or three inks on a toned paper. */
const INKS = [
  { paper: '#efe6d6', ink: '#1d1a17', sun: '#d8432a', mark: '#c62f1f' },
  { paper: '#cf2c22', ink: '#1a0e0c', sun: '#f1e6d2', mark: '#f1e6d2' },
  { paper: '#f6efe2', ink: '#1f2f8f', sun: '#f05a24', mark: '#f05a24' },
  { paper: '#191716', ink: '#efe4cf', sun: '#c8332a', mark: '#e8c25a' },
  { paper: '#dcd6cf', ink: '#1c2230', sun: '#c71f2b', mark: '#c71f2b' },
  { paper: '#e9442e', ink: '#141010', sun: '#f3c33b', mark: '#f7efe0' }
] as const
type Layout = 0 | 1 | 2

/** A span's own draw: the same id always prints the same stamp; the next span, another. */
export function stampOf(id: string): { ink: (typeof INKS)[number]; art: string; layout: Layout; tilt: number; frank: number; shift: [number, number]; seed: number } {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  // Each draw stirs the hash once more, so the ink, the shape and the layout are not tied to each other.
  const n = (k: number): number => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0), h % k)
  return { ink: INKS[n(INKS.length)], art: ART[n(ART.length)], layout: n(3) as Layout, tilt: (n(7) - 3) * 0.8, frank: n(3), shift: [(n(5) - 2) * 0.45, (n(5) - 2) * 0.45], seed: n(100000) }
}

/** The span's name as a stamp prints it: "WEEK 48", "NOVEMBER", "2026". */
const nameOf = (id: string): string => {
  const [period, at] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  if (period === 'year') return at
  if (period === 'month') return dayjs(`${at}-01`).format('MMMM').toUpperCase()
  // The week's number as calendars print it (ISO: weeks start on Monday, week 1 holds the year's first Thursday).
  const day = dayjs(at)
  return `WEEK ${Math.floor((day.diff(day.startOf('year'), 'day') + 1 - (day.day() || 7) + 10) / 7)}`
}

/** Paper fibre and ink speckle, one tile of noise drawn once, laid over the paper and the print. */
const NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.22 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")}")`

/**
 * The stamp. `figure` is the span's headline ("39 gems and 9 pages kept"): its first number prints large and the
 * words small, as a stamp prints its value. Sized by `width`; the rest scales with it. Made to read as a real one:
 * toned paper with its fibre, an edge torn along its perforations (half holes cut from the edge), ink that took
 * unevenly with soft ragged edges, the sun printed a hair off its frame as a second ink is, light falling across the
 * paper, and the postmark struck over its corner in the same ink, running off onto the page beside it.
 */
export function WrapStamp({ id, title, figure, width, live = true, className = '', style }: { id: string; title: string; figure: string; width: number; /** Foil and glint on: off for a tile's thumbnail. */ live?: boolean; className?: string; style?: CSSProperties }): React.JSX.Element {
  const { ink, art, layout, tilt, frank, shift, seed } = stampOf(id)
  const value = /\d[\d,]*/.exec(figure)?.[0] ?? '·'
  const words = figure.replace(value, '').trim()
  const year = `’${(/\d{4}/.exec(id)?.[0] ?? dayjs().format('YYYY')).slice(2)}`
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const calm = still() || !live
  const u = width / 100
  // The perforations: half holes cut from the edge, a hole's width apart.
  const hole = Math.max(1.4, u * 2.1)
  const pitch = hole * 3
  const perforated = `linear-gradient(#000 0 0) content-box, radial-gradient(circle ${hole}px, #0000 96%, #000) ${-pitch / 2}px ${-pitch / 2}px / ${pitch}px ${pitch}px round`
  const rough = `mf-stamp-ink-${seed}`
  const sun = { 0: { left: 16, top: 26, size: 64 }, 1: { left: 44, top: 12, size: 48 }, 2: { left: 8, top: 40, size: 58 } }[layout]
  const dark = ink.paper === '#191716'
  const move = (event: React.PointerEvent): void => {
    if (calm || !box.current) return
    const r = box.current.getBoundingClientRect()
    setAt({ x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height })
  }
  return (
    <div ref={box} data-wrap-stamp={id} onPointerMove={move} onPointerLeave={() => setAt(null)} className={`relative shrink-0 ${className}`}
      style={{ width, height: width * 1.28, perspective: 600, ...style }}>
      {/* The print's ragged edge: each ink shape pushed out of true a fraction, as type and blocks press into paper. */}
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id={rough}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed % 97} /><feDisplacementMap in="SourceGraphic" scale={Math.max(0.8, u * 1.1)} /></filter>
      </svg>
      <div className="relative size-full transition-transform duration-300 ease-(--mf-ease)"
        style={{ transform: `rotate(${tilt}deg)${at ? ` rotateX(${(0.5 - at.y) * 14}deg) rotateY(${(at.x - 0.5) * 16}deg) scale(1.03)` : ''}`, filter: `drop-shadow(0 ${u * 0.6}px ${u * 0.6}px rgb(0 0 0 / 0.22)) drop-shadow(0 ${u * 3}px ${u * 5}px rgb(0 0 0 / 0.16))` }}>
        {/* The paper, its fibre, its perforated edge. */}
        <div className="absolute inset-0" style={{ padding: hole, background: `${NOISE} 0 0 / ${Math.round(110 * Math.max(0.5, u))}px, ${ink.paper}`, backgroundBlendMode: dark ? 'screen' : 'multiply', mask: perforated, WebkitMask: perforated }} />
        {/* The printed field, inside its frame line, in ink that took unevenly. */}
        <div className="absolute overflow-hidden" style={{ inset: hole * 2.6, color: ink.ink, outline: `${Math.max(0.75, u * 0.45)}px solid ${ink.ink}`, outlineOffset: -Math.max(0.75, u * 0.45), filter: `url(#${rough})` }}>
          <div aria-hidden className="absolute rounded-full" style={{ left: `${sun.left}%`, top: `${sun.top}%`, width: `${sun.size}%`, aspectRatio: '1', background: ink.sun, transform: `translate(${shift[0] * u}px, ${shift[1] * u}px)` }} />
          <div aria-hidden className="absolute [&>svg]:size-full" style={{ left: `${sun.left + sun.size * 0.12}%`, top: `${sun.top + sun.size * 0.1}%`, width: `${sun.size * 0.76}%`, aspectRatio: '1', color: ink.ink }} dangerouslySetInnerHTML={{ __html: art }} />
          <p className="absolute m-0 leading-[0.85] tabular-nums" style={{ fontFamily: TYPE.display, fontSize: u * (value.length > 3 ? 16 : 22), ...(layout === 1 ? { left: '7%', bottom: '19%' } : { left: '7%', top: '4%' }) }}>{value}</p>
          <p className="absolute m-0 font-bold" style={{ fontFamily: TYPE.label, fontSize: u * 6, color: ink.mark, ...(layout === 2 ? { right: '7%', top: '5%' } : { right: '7%', bottom: '19%' }) }}>{year}</p>
          <div className="absolute inset-x-[7%] bottom-[4%]" style={{ fontFamily: TYPE.label }}>
            <p className="m-0 truncate font-extrabold tracking-[0.04em]" style={{ fontSize: u * 6.4 }}>{nameOf(id)}</p>
            <p className="m-0 line-clamp-2 font-semibold tracking-[0.06em] uppercase" style={{ fontSize: u * 3.4, lineHeight: 1.25 }}>{words || title}</p>
          </div>
          {/* Where the ink thinned: the paper showing through in specks. */}
          <div aria-hidden className="absolute inset-0" style={{ background: `${NOISE} 0 0 / ${Math.round(90 * Math.max(0.5, u))}px`, mixBlendMode: 'screen', opacity: dark ? 0.12 : 0.38 }} />
        </div>
        {/* Light across the paper, brighter at the top left. */}
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.2), transparent 38%, transparent 70%, rgb(0 0 0 / 0.1))', mask: perforated, WebkitMask: perforated, padding: hole }} />
        {/* Franked: the postmark struck over its left edge, its cancel lines running off onto the page beside it, never over the words to its right. */}
        {width >= 50 && (
          <div aria-hidden className="pointer-events-none absolute" style={{ width: width * 0.86, opacity: dark ? 0.6 : 0.78, mixBlendMode: dark ? 'normal' : 'multiply', filter: `url(#${rough})`, ...(frank === 0 ? { left: -width * 0.34, bottom: width * 0.05 } : frank === 1 ? { left: -width * 0.32, top: width * 0.06 } : { left: -width * 0.26, bottom: width * 0.42 }), transform: `rotate(${frank === 1 ? 7 : -8}deg)` }}>
            <Postmark at={dayjs().toISOString()} color={dark ? ink.ink : '#1d1a17'} className="w-full" />
          </div>
        )}
        {/* The foil: light that follows the pointer across the paper. */}
        {!calm && (
          <div aria-hidden className="pointer-events-none absolute inset-0 transition-opacity duration-300" style={{
            opacity: at ? 0.55 : 0, mixBlendMode: 'color-dodge', mask: perforated, WebkitMask: perforated, padding: hole,
            background: at ? `radial-gradient(circle at ${at.x * 100}% ${at.y * 100}%, rgb(255 255 255 / 0.55), transparent 45%), linear-gradient(${115 + at.x * 40}deg, #ff6b6b33, #ffd93d33, #6bcb7733, #4d96ff33, #c77dff33)` : undefined
          }} />
        )}
        {/* While it waits, a glint crosses it now and then: something is here. */}
        {!calm && <div aria-hidden className="mf-stamp-glint pointer-events-none absolute inset-0 overflow-hidden" style={{ mask: perforated, WebkitMask: perforated, padding: hole }}><span /></div>}
      </div>
    </div>
  )
}

/** The one word a stamp prints large, from what the span's figure counts: "CAUGHT", "KEPT", "WRITTEN". */
const WORD: [RegExp, string][] = [[/caught/i, 'CAUGHT'], [/kept/i, 'KEPT'], [/wrote|written/i, 'WRITTEN'], [/read/i, 'READ'], [/focus/i, 'FOCUS']]
/** The foil each span is struck with, by its draw: some stamps catch the light in glitter, some in a rainbow. */
const FOILS = ['glitter', 'rainbow', 'shards', 'stars', 'swirl', 'cosmos'] as const
const esc = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clip = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)

/**
 * The ticket's printed face, as a picture (an SVG, 600 by 372): what the holographic card lays its foil over, so the
 * light follows the print and its edges as on a real foil stamp. After the owner's references (their stamps, 29 Nov):
 * toned paper with its fibre and edges darkened with age, perforated all round; a big sun printed in a halftone, the
 * span's shape struck over it in the key ink a hair out of register; one heavy word; the figure heavy with a dot; two
 * small lines; the year in a toothed badge; a postmark over a corner. The span's own inks, a different draw each span.
 */
function ticketFace(id: string, title: string, figure: string): string {
  const { ink, art, shift, seed, frank } = stampOf(id)
  const W = 600, H = 372, hole = 7, pitch = 21, m = 30
  const value = /\d[\d,]*/.exec(figure)?.[0] ?? '·'
  const word = WORD.find(([test]) => test.test(figure))?.[1] ?? 'DIGEST'
  const year = `’${(/\d{4}/.exec(id)?.[0] ?? dayjs().format('YYYY')).slice(2)}`
  const dark = ink.paper === '#191716'
  const dot = ink.mark
  const sun = { x: W * 0.72, y: H * 0.47, r: H * 0.35 }
  const holes = [
    ...Array.from({ length: Math.floor(W / pitch) + 1 }, (_, i) => [i * pitch + (W % pitch) / 2, 0]),
    ...Array.from({ length: Math.floor(W / pitch) + 1 }, (_, i) => [i * pitch + (W % pitch) / 2, H]),
    ...Array.from({ length: Math.floor(H / pitch) + 1 }, (_, i) => [0, i * pitch + (H % pitch) / 2]),
    ...Array.from({ length: Math.floor(H / pitch) + 1 }, (_, i) => [W, i * pitch + (H % pitch) / 2])
  ].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${hole}" fill="#000"/>`).join('')
  const glyph = art.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const g = sun.r * 1.5
  const pm = frank === 1 ? { x: W - 92, y: 70, r: -14 } : { x: W - 70, y: H - 64, r: 12 }
  const waves = [0, 9, 18, 27, 36].map((y) => `<path d="M${pm.x - 150} ${pm.y - 18 + y} q 9 -4 18 0 t 18 0 t 18 0 t 18 0 t 18 0 t 18 0" />`).join('')
  const badge = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 22 : 30; return `${(W - 72 + Math.cos(a) * r).toFixed(1)},${(62 + Math.sin(a) * r).toFixed(1)}` }).join(' ')
  const font = `-apple-system, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <mask id="perf"><rect width="${W}" height="${H}" fill="#fff"/>${holes}</mask>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="${seed % 97}"/><feColorMatrix values="0 0 0 0 ${dark ? 1 : 0.25}  0 0 0 0 ${dark ? 1 : 0.18}  0 0 0 0 ${dark ? 1 : 0.1}  0 0 0 ${dark ? 0.08 : 0.2} 0"/></filter>
  <filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="${(seed % 89) + 3}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.4"/></filter>
  <radialGradient id="age" cx="50%" cy="50%" r="75%"><stop offset="62%" stop-color="#3a2a14" stop-opacity="0"/><stop offset="100%" stop-color="#3a2a14" stop-opacity="${dark ? 0 : 0.26}"/></radialGradient>
  <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="3" cy="3" r="1.25" fill="${dark ? '#fff' : '#000'}" fill-opacity="0.2"/></pattern>
  <clipPath id="print"><rect x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}"/></clipPath>
  <clipPath id="sun"><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}"/></clipPath>
</defs>
<g mask="url(#perf)">
  <rect width="${W}" height="${H}" fill="${ink.paper}"/>
  <rect width="${W}" height="${H}" filter="url(#grain)"/>
  <g clip-path="url(#print)" filter="url(#ink)">
    <circle cx="${sun.x + shift[0] * 3}" cy="${sun.y + shift[1] * 3}" r="${sun.r}" fill="${ink.sun}"/>
    <rect x="${sun.x - sun.r}" y="${sun.y - sun.r}" width="${sun.r * 2}" height="${sun.r * 2}" fill="url(#dots)" clip-path="url(#sun)"/>
    <svg x="${sun.x - g / 2}" y="${sun.y - g / 2}" width="${g}" height="${g}" viewBox="0 0 512 512" color="${ink.ink}" fill="${ink.ink}">${glyph}</svg>
    <text x="${m + 8}" y="${m + 62}" font-family="${font}" font-weight="900" font-size="62" letter-spacing="-1.5" fill="${ink.ink}">${word}</text>
    <text x="${m + 4}" y="${H - m - 62}" font-family="${font}" font-weight="900" font-size="${value.length > 3 ? 104 : 136}" letter-spacing="-5" fill="${ink.ink}">${esc(value)}<tspan fill="${dot}">.</tspan></text>
    <text x="${m + 8}" y="${H - m - 30}" font-family="${font}" font-weight="700" font-size="15" letter-spacing="1.6" fill="${ink.ink}" fill-opacity="0.85">${esc(clip(title.toUpperCase(), 30))}</text>
    <text x="${m + 8}" y="${H - m - 10}" font-family="${font}" font-weight="700" font-size="15" letter-spacing="1.6" fill="${ink.ink}" fill-opacity="0.85">${esc(clip(figure.toUpperCase(), 30))}</text>
    <polygon points="${badge}" fill="${dot}"/>
    <text x="${W - 72}" y="69" text-anchor="middle" font-family="${font}" font-weight="900" font-size="19" fill="${ink.paper}">${year}</text>
  </g>
  <g transform="rotate(${pm.r} ${pm.x} ${pm.y})" fill="none" stroke="${dark ? ink.ink : '#1d1a17'}" stroke-opacity="${dark ? 0.45 : 0.6}" stroke-width="2" filter="url(#ink)">
    ${waves}
    <circle cx="${pm.x}" cy="${pm.y}" r="44"/><circle cx="${pm.x}" cy="${pm.y}" r="31"/>
    <text x="${pm.x}" y="${pm.y - 2}" text-anchor="middle" stroke="none" fill="${dark ? ink.ink : '#1d1a17'}" fill-opacity="0.65" font-family="Menlo, monospace" font-size="13">${dayjs().format('MMM').toUpperCase()}</text>
    <text x="${pm.x}" y="${pm.y + 16}" text-anchor="middle" stroke="none" fill="${dark ? ink.ink : '#1d1a17'}" fill-opacity="0.65" font-family="Menlo, monospace" font-size="16">${dayjs().format('D')}</text>
  </g>
  <rect width="${W}" height="${H}" fill="url(#age)"/>
</g>
</svg>`
}

/**
 * The digest as a stamp the size of a ticket, the whole card the object (the owner, 29 Nov: "what if the entire card
 * itself is presented as the ticket ... red and has the jagged edges and levitates"), as real as it can be ("it should
 * look as real as possible real"): its printed face (ticketFace) under React Bits' holographic card ("now add
 * reactbits.dev/components/holo-card"), which tilts it to the pointer, lays a foil and glitter over it that catch the
 * light, and lifts it on its own shadow; each span its own foil. It floats while it waits. Focus shows on the object,
 * never a ring round its box.
 */
export function WrapTicket({ id, title, figure, width }: { id: string; title: string; figure: string; width: number }): React.JSX.Element {
  const { seed } = stampOf(id)
  const face = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ticketFace(id, title, figure))}`, [id, title, figure])
  // Its shape from the first frame: the holo card starts as a playing card (63:88) until its picture loads, which
  // grew the sidebar's corner to 315px and snapped it back to 163 (frames, 29 Nov).
  // Shown once its printed face is decoded: never a blank frame, then the print popping in a beat later.
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    let live = true
    const one = new Image()
    one.src = face
    void one.decode().then(() => live && setDrawn(true), () => live && setDrawn(true))
    return () => void (live = false)
  }, [face])
  return (
    // The foil moves under the pointer and settles, never on its own: drifting, it drew its WebGL card every frame for as
    // long as the ticket showed (Home and the sidebar at once), the one thing on Home that drew every frame, while
    // Continue reading's covers came up blank and the GPU said "ProduceSkia ... non-existent mailbox" every 50 ms
    // (the owner, 6 Dec). The ticket's own float (mf-ticket-float) keeps it alive.
    <div data-wrap-ticket={id} className={`transition-opacity duration-200 ease-in-out ${drawn ? 'opacity-100' : 'opacity-0'} ${still() ? '' : 'mf-ticket-float'}`} style={{ width, aspectRatio: '600 / 372' }}>
      <HoloCard image={face} alt={`${title}: ${figure}`} width={width} style={{ '--hc-ratio': 600 / 372 } as CSSProperties} radius={0} frame={0} preset={FOILS[seed % FOILS.length]} intensity={0.22} edgeSparkle={0.35} glare={0.3} tiltMax={12} hoverScale={1.03} idle={false} />
    </div>
  )
}
