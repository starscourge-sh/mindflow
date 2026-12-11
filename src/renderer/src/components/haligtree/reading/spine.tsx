import { memo, useEffect, useState } from 'react'
import { HUES, type Hue } from '@/lib/books'
import { still } from '@/lib/motion'
import { clothOf, spineType } from '../book-box'

/**
 * A book of the Books page, drawn as it stands on a shelf: a narrow window onto its cover, the title turned up the
 * side in the book's serif (the one the sidebar's hardbacks block their names in), the year at its foot, a small dot,
 * the author in tiny letterspaced capitals. Nothing here is a picture of a spine: it is a few boxes and one gradient,
 * so hundreds of them cost no more than hundreds of rows (references: r5 the spine shelf, r6 Stripe Press, r8 My Shelf;
 * the board's stamps, whose art sits in a narrow window with its small print turned round it).
 *
 * Colour is taken from the cover and every mark on the spine (title, rules, dot, year) is a darker or lighter step of
 * that one colour, never a second hue. A book with no cover wears a cloth of the theme's own (books.tsx clothOf, the
 * colour a hardback of the sidebar wears), chosen by its title so the same book is always the same colour.
 *
 * States: resting (still), hover (lifts a few pixels, its shadow shows on the shelf), chosen (lifts higher), leaning
 * (the book in hand: tilted against its neighbour, in the one place a tilt is allowed). A focus is a lift, never a frame.
 */

export type SpineState = 'resting' | 'hover' | 'chosen' | 'leaning'

/** The spine's own height in px at its usual size; everything else is drawn in proportion to it. */
export const SPINE_HIGH = 190
/** A spine's width by how thick the book is: three thicknesses, as a shelf has. */
export const spineWide = (pages: number, height = SPINE_HIGH): number => Math.round((pages < 200 ? 40 : pages < 450 ? 46 : 52) * (height / SPINE_HIGH))
/** A cover's width beside its height: a book's own proportion. */
export const COVER_RATIO = 0.68
/** How far the leaning book is turned, in degrees, and the room it takes beside its neighbour. */
export const LEAN = 12
export const leanRoom = (height = SPINE_HIGH): number => Math.round(height * Math.sin((LEAN * Math.PI) / 180))

/** The serif a spine's name is set in: the sidebar's hardbacks use it too (book-box.tsx SPINE_SERIF). */
const SERIF = "'Fraunces Variable', Georgia, serif"

/** A spine's colours, all steps of one: `--spine` is the body, the rest are read from it in CSS (relative colours). */
export type Tone = { body: string; pale: boolean }

const hashOf = (text: string): number => {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}
/** The cloths a pale spine can be (books-box CLOTH: pink, orange, yellow and gray are the light ones). */
export const PALE_HUES = new Set<Hue>(['pink', 'orange', 'yellow', 'gray'])
/** No cover: a cloth of the theme's own, one per title, always the same. */
/** The one cloth a title wears, on its spine and on its drawn cover alike. */
export const plainHue = (title: string): Hue => HUES[hashOf(title) % HUES.length]
export const plainTone = (title: string): Tone => {
  const hue = plainHue(title)
  return { body: clothOf(hue), pale: PALE_HUES.has(hue) }
}

// --- the cover's main colour -------------------------------------------------------------------------------------

/** sRGB (0 to 255) to OKLCH, so a colour can be set to the lightness the spine needs and keep its hue. */
function oklchOf(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI + (Math.atan2(B, A) < 0 ? 360 : 0)]
}

const tones = new Map<string, Promise<Tone | null>>()
/**
 * The cover's main colour, read once per cover: the cover drawn small, each pixel weighted by how much colour it has
 * (a white margin or a black frame says nothing about the book), then its average snapped to a deep or a pale cloth so
 * the type on it always reads. A cover the page may not read back (a canvas refuses one from another origin) gives
 * null and the book wears a plain cloth instead.
 */
export function toneOfCover(url: string): Promise<Tone | null> {
  let one = tones.get(url)
  if (!one) {
    one = new Promise<Tone | null>((done) => {
      const img = new Image()
      img.onload = () => {
        try {
          const size = 12
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = size
          const pen = canvas.getContext('2d', { willReadFrequently: true })
          if (!pen) return done(null)
          pen.drawImage(img, 0, 0, size, size)
          const px = pen.getImageData(0, 0, size, size).data
          let [r, g, b, w] = [0, 0, 0, 0]
          for (let i = 0; i < px.length; i += 4) {
            const hi = Math.max(px[i], px[i + 1], px[i + 2])
            const lo = Math.min(px[i], px[i + 1], px[i + 2])
            const weight = 0.15 + (hi - lo) / 255
            r += px[i] * weight
            g += px[i + 1] * weight
            b += px[i + 2] * weight
            w += weight
          }
          const [l, c, h] = oklchOf(r / w, g / w, b / w)
          const pale = l >= 0.6
          const body = `oklch(${pale ? Math.min(0.88, Math.max(0.78, l)) : Math.min(0.46, Math.max(0.3, l))} ${Math.min(0.13, c)} ${h})`
          done({ body, pale })
        } catch {
          done(null)
        }
      }
      img.onerror = () => done(null)
      img.src = url
    })
    tones.set(url, one)
  }
  return one
}

/** A book's tone: its plain cloth at once, its cover's colour as soon as it is read (a colour change, not a jump). */
export function useSpineTone(title: string, cover: string | null | undefined): Tone {
  const [read, setRead] = useState<{ url: string; tone: Tone | null } | null>(null)
  useEffect(() => {
    if (!cover) return undefined
    let live = true
    void toneOfCover(cover).then((tone) => live && setRead({ url: cover, tone }))
    return () => void (live = false)
  }, [cover])
  return (cover && read?.url === cover && read.tone) || plainTone(title)
}

/** The marks on a spine, as steps of its body: the pale cloths take a deep ink, the deep ones a pale ink. */
export const inkOf = (pale: boolean): { ink: string; faint: string; edge: string } => ({
  ink: pale ? 'oklch(from var(--spine) 0.27 calc(c * 0.9) h)' : 'oklch(from var(--spine) 0.93 calc(c * 0.45) h)',
  faint: pale ? 'oklch(from var(--spine) 0.27 calc(c * 0.9) h / 0.55)' : 'oklch(from var(--spine) 0.93 calc(c * 0.45) h / 0.5)',
  edge: pale ? 'oklch(from var(--spine) calc(l - 0.12) c h)' : 'oklch(from var(--spine) calc(l - 0.1) c h)'
})

/** A title as a spine carries it: the part before a colon or semicolon ("Frankenstein; or, The Modern Prometheus"). */
export const shortTitle = (title: string): string => title.split(/\s*[:;]\s+/)[0] || title
/** An author as a spine carries it: the surname. */
export const surname = (author: string): string => author.replace(/,.*$/, '').trim().split(/\s+/).slice(-1)[0] ?? ''

type Props = {
  title: string
  author?: string | null
  year?: number | null
  pages?: number | null
  /** The cover's picture: its colour is the spine's. None, and the spine wears a plain cloth. */
  cover?: string | null
  state?: SpineState
  /** The spine's height in px; its width and type follow. */
  height?: number
}

/** What the spine says to a screen reader, whatever state it is in. */
export const spineLabel = (title: string, author?: string | null, year?: number | null): string => [title, author, year].filter(Boolean).join(', ')

function Spine({ title, author, year, pages, cover, state = 'resting', height = SPINE_HIGH }: Props): React.JSX.Element {
  const tone = useSpineTone(title, cover)
  const k = height / SPINE_HIGH
  const wide = spineWide(pages ?? 300, height)
  const lean = state === 'leaning'
  const lift = state === 'chosen' ? 14 * k : state === 'hover' ? 7 * k : 0
  const { ink, faint, edge } = inkOf(tone.pale)
  const name = shortTitle(title)
  // The window onto the cover, the title's room under it and the foot's, in the same proportions at every height.
  const pad = 5 * k
  const win = wide - 2 * pad
  const roomTop = pad + win + 8 * k
  const roomFoot = 26 * k
  const along = height - roomTop - roomFoot - 4 * k
  const across = wide - 2 * pad - 2
  const authorCol = 7 * k
  const type = spineType(name, along, across - authorCol - 2, 13 * k)
  const calm = still()
  const glide = calm ? 'none' : 'transform 0.35s var(--mf-ease), box-shadow 0.35s var(--mf-ease)'
  const room = lean ? leanRoom(height) : 0
  return (
    <div data-reading-spine={state} aria-hidden className="relative flex-none" style={{ width: wide + room, height }}>
      {/* Its shadow on the shelf, there only while it stands off it. */}
      <span aria-hidden className="pointer-events-none absolute bottom-0 rounded-[50%]"
        style={{ left: 2 * k, width: wide - 4 * k, height: 5 * k, background: 'oklch(0 0 0 / 0.3)', opacity: lift ? 1 : 0, transform: `scaleX(${lift ? 1 : 0.8})`, transition: calm ? 'none' : 'opacity 0.35s var(--mf-ease), transform 0.35s var(--mf-ease)' }} />
      <div className="absolute bottom-0 left-0 flex flex-col overflow-hidden"
        style={{
          '--spine': tone.body,
          width: wide,
          height,
          background: `linear-gradient(to right, rgb(255 255 255 / 0.13), transparent 18%, transparent 70%, rgb(0 0 0 / 0.16)), var(--spine)`,
          borderRadius: `${2 * k}px ${2 * k}px ${1 * k}px ${1 * k}px`,
          color: ink,
          transformOrigin: lean ? '100% 100%' : '50% 100%',
          transform: lean ? `rotate(${LEAN}deg)` : `translateY(${-lift}px)`,
          transition: glide,
          boxShadow: lift ? `0 ${6 * k}px ${10 * k}px ${-5 * k}px oklch(0 0 0 / 0.45), inset 0 0 0 1px ${edge}` : `inset 0 0 0 1px ${edge}`
        } as React.CSSProperties}>
        {/* The window onto the cover: its picture, or, with none, a small drawn mark in the spine's ink. */}
        <span className="relative block flex-none overflow-hidden" style={{ margin: `${pad}px ${pad}px 0`, width: win, height: win, borderRadius: `${1 * k}px`, boxShadow: `0 0 0 ${0.75 * k}px ${faint}` }}>
          {cover ? (
            <img src={cover} alt="" draggable={false} className="size-full object-cover" style={{ objectPosition: '50% 18%' }} />
          ) : (
            <span aria-hidden className="absolute inset-0 grid place-items-center">
              <span style={{ width: win * 0.3, height: win * 0.3, transform: 'rotate(45deg)', boxShadow: `0 0 0 ${1 * k}px ${ink}` }} />
            </span>
          )}
        </span>
        {/* Two foil rules, as a spine is ruled either side of its name. */}
        <span aria-hidden className="absolute" style={{ top: roomTop - 4 * k, left: pad, right: pad, height: Math.max(1, k), background: faint }} />
        <span aria-hidden className="absolute" style={{ bottom: roomFoot - 2 * k, left: pad, right: pad, height: Math.max(1, k), background: faint }} />
        {/* The name and the author turned up the side, reading from the foot. */}
        <span className="absolute flex justify-start" style={{ top: roomTop, height: along, left: pad, right: pad }}>
          <span className="flex h-full w-full items-start justify-start gap-0.5" style={{ flexDirection: 'row-reverse', justifyContent: 'flex-end' }}>
            <span className="block h-full" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', width: authorCol, fontSize: 6 * k, lineHeight: `${authorCol}px`, letterSpacing: '0.24em', textTransform: 'uppercase', fontWeight: 600, color: faint, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'clip' }}>
              {surname(author ?? '')}
            </span>
            <span className="block h-full overflow-hidden" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: SERIF, fontWeight: 700, fontSize: type.size, lineHeight: 1.05, letterSpacing: '0.04em', whiteSpace: type.lines > 1 ? 'normal' : 'nowrap', maxHeight: along }}>
              {name}
            </span>
          </span>
        </span>
        {/* The foot: the dot, and the year. */}
        <span className="absolute inset-x-0 flex flex-col items-center" style={{ bottom: 6 * k, gap: 5 * k }}>
          <span aria-hidden className="block rounded-full" style={{ width: 5 * k, height: 5 * k, background: ink }} />
          <span className="tabular-nums" style={{ fontSize: 7 * k, letterSpacing: '0.06em', fontWeight: 600, color: faint, lineHeight: 1 }}>{year ?? ''}</span>
        </span>
      </div>
    </div>
  )
}

export const ReadingSpine = memo(Spine)

/**
 * The same book face out: its cover picture, or with none a plain cover in its colour with the name and author set
 * in the book's serif (the face a spine turns to in Browse and the grid's tile). Its corners are square at the spine
 * and a little round at the fore-edge, as the sidebar's hardbacks are.
 */
export function ReadingCover({ title, author, cover, height, className = '' }: { title: string; author?: string | null; cover?: string | null; height: number; className?: string }): React.JSX.Element {
  const tone = useSpineTone(title, cover)
  const { ink, faint, edge } = inkOf(tone.pale)
  const k = height / SPINE_HIGH
  return (
    <div data-reading-cover className={`relative overflow-hidden ${className}`}
      style={{ '--spine': tone.body, width: Math.round(height * COVER_RATIO), height, borderRadius: `${2 * k}px ${4 * k}px ${4 * k}px ${2 * k}px`, background: 'var(--spine)', boxShadow: `inset 0 0 0 1px ${edge}`, color: ink } as React.CSSProperties}>
      {cover ? (
        <img src={cover} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <div className="flex size-full flex-col items-center justify-between text-center" style={{ padding: `${14 * k}px ${10 * k}px` }}>
          <span aria-hidden style={{ width: 10 * k, height: 10 * k, transform: 'rotate(45deg)', boxShadow: `0 0 0 ${1 * k}px ${faint}` }} />
          <span style={{ fontFamily: SERIF, fontWeight: 700, fontSize: Math.max(9, 17 * k), lineHeight: 1.12, letterSpacing: '0.02em', textWrap: 'balance' }}>{shortTitle(title)}</span>
          <span style={{ fontSize: Math.max(6, 7.5 * k), letterSpacing: '0.24em', textTransform: 'uppercase', fontWeight: 600, color: faint }}>{surname(author ?? '')}</span>
        </div>
      )}
      {/* The hinge: a darker line down the spine edge, as a cover's joint is. */}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0" style={{ width: Math.max(4, 7 * k), background: 'linear-gradient(to right, rgb(0 0 0 / 0.28), rgb(255 255 255 / 0.1) 55%, transparent)' }} />
    </div>
  )
}
