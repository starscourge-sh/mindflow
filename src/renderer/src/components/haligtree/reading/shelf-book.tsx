import { memo, useEffect, useRef } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { still } from '@/lib/motion'
import { BookBox, inked, type BookSize } from '../book-box'
import { COVER_RATIO, shortTitle, surname, useSpineTone } from './spine'

/**
 * A book of the Books page's shelf, drawn as the sidebar's shelf and Settings draw a book (book-box.tsx BookBox): a
 * hardback in 3D, its spine to you, rounded and lit, in a cloth of its own cover's colour, its name blocked up the spine
 * in foil. Pointed at or reached by the keys it is pulled out and turned, its real cover facing you, as a book taken half
 * off a shelf to look at; the books beside it part by just the room it takes (references: Stripe Press's shelf, Josef
 * Chladek's virtual bookshelf, the Settings book).
 *
 * Sizes are a real book's: as tall as the shelf is told, two wide to three tall, as thick as its pages make it.
 */

/** A book's thickness beside its height, by its pages: three thicknesses, as a shelf has. */
const thickOf = (pages: number, high: number): number => Math.round(high * (pages < 200 ? 0.14 : pages < 450 ? 0.175 : 0.21))
export const sizeOf = (pages: number, high: number): BookSize => {
  const edge = Math.max(1.5, Math.round((high / 110) * 2) / 2)
  return { wide: Math.round(high * COVER_RATIO), high, thick: thickOf(pages, high), board: edge, overhang: edge }
}
/** At rest the spine faces you, turned just off square so a sliver of the cover shows at its right, as on a real shelf. */
const REST = 84
/** Pulled out: the cover to you, still turned a little, so its spine and depth show at its edge. */
const OUT = 24
const roomAt = ({ wide, thick }: BookSize, turn: number): number => {
  const rad = (turn * Math.PI) / 180
  return Math.round(thick * Math.abs(Math.sin(rad)) + wide * Math.abs(Math.cos(rad)))
}
/** The room a book takes on the shelf, standing and pulled out. */
export const restRoom = (pages: number, high: number): number => roomAt(sizeOf(pages, high), REST) + 2
export const outRoom = (pages: number, high: number): number => roomAt(sizeOf(pages, high), OUT) + 8

/** The cream label of a book with no cover of its own: its name in the serif, its author in small capitals. */
function Label({ title, author, high }: { title: string; author: string | null; high: number }): React.JSX.Element {
  const k = high / 190
  return (
    <span className="flex size-full flex-col items-center justify-between text-center" style={{ padding: `${16 * k}px ${10 * k}px`, color: '#2b2119' }}>
      <span aria-hidden style={{ width: 9 * k, height: 9 * k, transform: 'rotate(45deg)', boxShadow: `0 0 0 ${k}px currentColor`, opacity: 0.55 }} />
      <span style={{ fontFamily: "'Fraunces Variable', Georgia, serif", fontWeight: 700, fontSize: 12.5 * k, lineHeight: 1.12, textWrap: 'balance', overflowWrap: 'break-word', hyphens: 'auto' }}>{shortTitle(title)}</span>
      <span style={{ fontSize: Math.max(6, 7 * k), letterSpacing: '0.22em', textTransform: 'uppercase', fontWeight: 600, opacity: 0.65 }}>{surname(author ?? '')}</span>
    </span>
  )
}

export const ShelfBook = memo(function ShelfBook({ title, author, pages, cover, spine, high, out = false, reading, drive }: {
  title: string
  author: string | null
  pages: number
  cover: string | null
  spine?: string | null
  high: number
  /** Pulled out and turned to show its cover. */
  out?: boolean
  /** How far it is pulled out, 0 to 1, moved from outside (Browse, where the row's place turns each book): in place of `out`. */
  drive?: MotionValue<number>
  /** Part way through: a ribbon marks its place, showing at the head. */
  reading: boolean
}): React.JSX.Element {
  const size = sizeOf(pages, high)
  const tone = useSpineTone(title, cover, spine)
  const own = useMotionValue(out ? 1 : 0)
  const at = drive ?? own
  const calm = still()
  const was = useRef(out)
  useEffect(() => {
    if (was.current === out) return undefined
    was.current = out
    if (calm) return void own.set(out ? 1 : 0)
    const swing = animate(own, out ? 1 : 0, { duration: 0.42, ease: [0.32, 0.72, 0, 1] as const })
    return () => swing.stop()
  }, [out, own, calm])
  const turn = useTransform(at, (t) => REST - (REST - OUT) * t)
  const rest = restRoom(pages, high)
  const width = useTransform(at, (t) => rest + (outRoom(pages, high) - rest) * t)
  const pitch = useMotionValue(0)
  const lit = useMotionValue(1)
  // How far the eye is: farther for a taller book, so every size keeps the same depth.
  const eye = high * 5
  // Seen as tall as it is whichever way it is turned: its nearest edge stands nearer the eye, so it is scaled back by
  // just that, from its foot, and every book stands on the board at one height (books.tsx ShelfBook does the same).
  const scale = useTransform(turn, (deg) => {
    const rad = (deg * Math.PI) / 180
    return (eye - ((size.thick / 2) * Math.abs(Math.cos(rad)) + (size.wide / 2) * Math.abs(Math.sin(rad)))) / eye
  })
  // The ribbon comes out of the book's head, wherever its turn sets that.
  const head = useTransform(scale, (s) => high * s - 6)
  const zIndex = useTransform(at, (t) => (t > 0.01 ? 2 : 0))
  const shadow = useTransform(at, (t) => 0.55 + 0.45 * t)
  // A printed cover fills the board, edge to edge, as a jacket does; with none, the cloth shows round a cream label.
  const jacket = cover ? { top: 0, left: 0, width: size.wide, height: size.high, borderRadius: 'inherit', boxShadow: 'none', background: 'transparent' } : undefined
  return (
    <motion.span data-shelf-book-out={out || undefined} className="relative block flex-none" style={{ width, height: high, zIndex }}>
      {/* Its shadow on the board, wider as it is pulled out. */}
      <motion.span aria-hidden className="pointer-events-none absolute -bottom-1 left-[6%] h-2.5 w-[88%] rounded-[50%]"
        style={{ opacity: shadow, background: 'radial-gradient(closest-side, oklch(0 0 0 / 0.38), transparent)' }} />
      {reading ? (
        // The ribbon laid in at your page, hanging out over the head of the book.
        <motion.span aria-hidden data-shelf-ribbon className="pointer-events-none absolute left-1/2"
          style={{ bottom: head, width: Math.max(4, Math.round(high / 50)), height: Math.round(high / 14) + 6, marginLeft: -2, background: 'linear-gradient(to right, rgb(0 0 0 / 0.25), transparent 40%, rgb(255 255 255 / 0.2) 55%, transparent), var(--tt-brand-color-500)', borderRadius: '1px 1px 0 0' }} />
      ) : null}
      <BookBox size={size} pitch={pitch} turn={turn} lit={lit} scale={scale} perspective={eye} name={shortTitle(title).replace(/[’‘]/g, "'")} cloth={tone.body} edges={false} shelf
        className="absolute bottom-0 left-1/2" style={{ marginLeft: -size.wide / 2, transformOrigin: '50% 100%', '--mf-card-a': inked('orange', 0.7, 0.1), '--mf-card-b': inked('orange', 0.5, 0.1), '--mf-card-c': '#2b2119' } as React.CSSProperties}
        label={jacket ? { style: jacket } : undefined}>
        {cover ? (
          <>
            <img src={cover} alt="" draggable={false} className="absolute inset-0 size-full object-cover" style={{ objectPosition: 'top' }} />
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[9%]" style={{ background: 'linear-gradient(90deg, rgb(0 0 0 / 0.26), rgb(0 0 0 / 0.05) 40%, rgb(255 255 255 / 0.16) 48%, transparent)' }} />
          </>
        ) : (
          <Label title={title} author={author} high={high} />
        )}
      </BookBox>
    </motion.span>
  )
})

/** The bookend that holds a shelf's books up at its end: a bent plate of the board's own wood. */
export function Bookend({ high }: { high: number }): React.JSX.Element {
  const wood = inked('orange', 0.42, 0.05)
  return (
    <span aria-hidden data-shelf-bookend className="relative block flex-none" style={{ width: Math.round(high * 0.05) + 6, height: Math.round(high * 0.52) }}>
      <span className="absolute inset-0" style={{ borderRadius: `${Math.round(high * 0.03)}px ${Math.round(high * 0.03)}px 0 0`, background: `linear-gradient(to right, oklch(from ${wood} calc(l + 0.08) c h), ${wood} 45%, oklch(from ${wood} calc(l - 0.08) c h))`, boxShadow: '-3px 0 6px -3px oklch(0 0 0 / 0.35)' }} />
    </span>
  )
}
