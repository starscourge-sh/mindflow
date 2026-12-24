import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react'
import HoloCard from '@/components/ui/holo-card-rb'
import { still } from '@/lib/motion'
import { dayjs } from '../../../../main/dates'
import { clip } from '../../../../main/clip'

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



/** The one word a stamp prints large, from what the span's figure counts: "CAUGHT", "KEPT", "WRITTEN". */
const WORD: [RegExp, string][] = [[/caught/i, 'CAUGHT'], [/kept/i, 'KEPT'], [/wrote|written/i, 'WRITTEN'], [/read/i, 'READ'], [/focus/i, 'FOCUS']]
/** The foil each span is struck with, by its draw: some stamps catch the light in glitter, some in a rainbow. */
const FOILS = ['glitter', 'rainbow', 'shards', 'stars', 'swirl', 'cosmos'] as const
const esc = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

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
 * never a ring round its box. Drawn again only for new words: its foil wakes for a third of a second at every drawing,
 * so in the sidebar's corner it drew itself on through every card answered.
 */
export const WrapTicket = memo(function WrapTicket({ id, title, figure, width }: { id: string; title: string; figure: string; width: number }): React.JSX.Element {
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
})
