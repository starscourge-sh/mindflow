import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'

import { useSurface } from '@/lib/use-alive'
import { dayjs } from '../../../../main/dates'
import { Postmark } from './memory-postcard'
import { CARD } from './wrap-look'

/**
 * A postcard to future you (work list 71), drawn in our own code after the owner's reference (Aceternity's "Paper Plane
 * Globe", seen frame by frame in Studio/research/paper-plane-8dec): a card on cream paper with a dashed edge, the day it
 * was written, a perforated stamp with a paper plane on it, a round postmark with its wavy cancel lines and the words
 * set as typed. Sent, its two top corners fold to the middle into a roof, it creases down the centre, the two halves fold
 * back into a dart, which tips away, turns and flies off on a glowing trail. Landing on Home is the same thing run
 * backwards: the dart comes in, opens its wings, unfolds and lies down flat.
 *
 * Everything is in `em`, so one font-size on the parent sizes the whole card, and the card is W by H of them.
 */

/** The card's size in em. */
export const W = 15
export const H = 20
const HALF = W / 2
/** The corner fold's depth, as a share of the card's height: half the width, so the folded corners meet in the middle. */
const CORNER = (HALF / H) * 100

const ease = (x: number): number => x * x * (3 - 2 * x)
/** How far through a stretch of 0 to 1 `v` is (eased), clamped to its ends. */
const seg = (v: number, from: number, to: number): number => ease(Math.min(1, Math.max(0, (v - from) / (to - from))))

/** The face a stamp: perforated edge, a paper plane and AIR MAIL. Blue, as the reference's; its edge is cut out of it, never outlined. */
function Stamp({ color }: { color: string }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const across = Array.from({ length: 10 }, (_, n) => 1.5 + n * 3)
  const down = Array.from({ length: 12 }, (_, n) => 1.5 + n * 3)
  return (
    <svg aria-hidden viewBox="0 0 30 36" className="absolute" style={{ right: '1.5em', top: '1.3em', width: '3.4em', height: '4.08em', transform: 'rotate(2.5deg)', filter: 'drop-shadow(0 0.5px 0.8px rgb(0 0 0 / 0.28))' }}>
      <defs>
        <mask id={`perf${id}`}>
          <rect width="30" height="36" fill="white" />
          {across.map((x) => <g key={x}><circle cx={x} cy={0} r={1} fill="black" /><circle cx={x} cy={36} r={1} fill="black" /></g>)}
          {down.map((y) => <g key={y}><circle cx={0} cy={y} r={1} fill="black" /><circle cx={30} cy={y} r={1} fill="black" /></g>)}
        </mask>
      </defs>
      <g mask={`url(#perf${id})`}>
        <rect width="30" height="36" fill="#f6f1e4" />
        <rect x="2.2" y="2.2" width="25.6" height="31.6" fill={color} />
        <rect x="3.6" y="3.6" width="22.8" height="28.8" fill="none" stroke="white" strokeWidth="0.35" opacity="0.8" />
        {/* A paper plane, outlined, as the reference's stamp has. */}
        <g transform="translate(8.1 6.6) scale(0.6)" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22 11 13 2 9 22 2z" />
        </g>
        <text x="15" y="28.6" textAnchor="middle" fontSize="2.8" fontWeight="700" letterSpacing="0.3" fill="white" style={{ fontFamily: 'var(--mf-mono)' }}>AIR MAIL</text>
      </g>
    </svg>
  )
}

/**
 * The postcard's face, flat: the day it was written, the stamp and its postmark, and `children` (the words) set as typed.
 * Drawn the same on the page you write it on, in the fold and on Home, so the card you sent is the card that arrives.
 */
export function PostcardFace({ day, children }: { day: string; children: ReactNode }): React.JSX.Element {
  const c = CARD[useSurface()]
  return (
    <div data-postcard-face className="absolute inset-0 overflow-hidden" style={{ background: c.paper, color: c.ink, fontFamily: 'var(--mf-mono)' }}>
      {/* The dashed edge and the fine frame inside it, as printed postcards have. */}
      <div aria-hidden className="pointer-events-none absolute" style={{ inset: '0.5em', border: `1px dashed ${c.edge}`, borderRadius: '0.25em' }} />
      <div aria-hidden className="pointer-events-none absolute" style={{ inset: '0.95em', border: `1px solid color-mix(in srgb, ${c.edge} 55%, transparent)` }} />
      <p className="absolute m-0 uppercase" style={{ left: '1.75em', top: '1.7em', fontSize: 'max(0.6em, calc(var(--wp-floor, 0px) * 1.1))', letterSpacing: '0.14em', color: c.quiet }}>{dayjs(day).format('MMMM D, YYYY')}</p>
      <Stamp color={c.stamp} />
      {/* Set high, between the date and the words: lower, its cancel lines ran over "Dear …" (the 13 Dec walk). */}
      <div aria-hidden className="absolute" style={{ left: '3.9em', top: '1.8em', width: '8.4em' }}><Postmark at={day} color={c.ink} /></div>
      <div className="absolute" style={{ left: '1.75em', right: '1.75em', top: '7em', bottom: '1.75em', fontSize: '0.82em', lineHeight: 1.62 }}>{children}</div>
    </div>
  )
}

/** One half of the card, by its own box: the face laid so that the half shows. */
const half = (side: -1 | 1, face: ReactNode): ReactNode => (
  <div className="absolute top-0" style={{ left: side < 0 ? 0 : '-100%', width: '200%', height: '100%' }}>{face}</div>
)

/**
 * The folding card. `fold` runs 0 (flat card) to 1 (a dart): the corners fold over, then the two halves hinge back about
 * the centre crease while the whole tips away. A real 3D fold, each piece drawn on both sides (its back is plain paper),
 * so what you see in between is what a sheet of paper does. Played backwards it unfolds.
 */
export function PaperPlane({ fold, glide, face, em }: { fold: MotionValue<number>; /** 0 to 1: the wings, folded flat together, spread into a glide (a flying plane is seen from above, its wings out). */ glide?: MotionValue<number>; face: ReactNode; em: number }): React.JSX.Element {
  const c = CARD[useSurface()]
  const still0 = useMotionValue(0)
  const spread = glide ?? still0
  const left = useTransform(fold, (v) => 180 * seg(v, 0.1, 0.4))
  const right = useTransform(fold, (v) => 180 * seg(v, 0.18, 0.48))
  const leftFlap = useTransform(left, (a) => `translateZ(1px) rotate3d(-1, 1, 0, ${a}deg)`)
  const rightFlap = useTransform(right, (a) => `translateZ(1px) rotate3d(-1, -1, 0, ${a}deg)`)
  const wings = useTransform([fold, spread], ([v, g]: number[]) => 80 * seg(v, 0.5, 0.92) - 58 * g)
  const leftWing = useTransform(wings, (a) => `rotateY(${-a}deg)`)
  const rightWing = useTransform(wings, (a) => `rotateY(${a}deg)`)
  const tip = useTransform([fold, spread], ([v, g]: number[]) => `translateY(${-0.7 * seg(v, 0, 0.12)}em) rotateX(${44 * seg(v, 0.46, 0.92) + 22 * g}deg)`)
  // Its shadow on the page under it: there while it lies flat, gone as it leaves the page.
  const shadow = useTransform(fold, (v) => 1 - seg(v, 0.06, 0.4))
  const back = { background: c.back }
  const D3: CSSProperties = { transformStyle: 'preserve-3d' }
  // One side's pieces: its body (the face less the corner), the body's back, and the corner flap with its own two faces.
  const side = (s: -1 | 1): ReactNode => {
    const body = s < 0 ? `polygon(calc(100% + 0.5px) 0, 0 ${CORNER}%, 0 100%, calc(100% + 0.5px) 100%)` : `polygon(-0.5px 0, 100% ${CORNER}%, 100% 100%, -0.5px 100%)`
    const bodyBack = s < 0 ? `polygon(0 0, 100% ${CORNER}%, 100% 100%, 0 100%)` : `polygon(100% 0, 0 ${CORNER}%, 0 100%, 100% 100%)`
    const corner = s < 0 ? 'polygon(0 0, 100% 0, 0 100%)' : 'polygon(0 0, 100% 0, 100% 100%)'
    const cornerBack = s < 0 ? 'polygon(100% 0, 0 100%, 100% 100%)' : 'polygon(0 0, 0 100%, 100% 100%)'
    const axis = s < 0 ? '-1, 1, 0' : '-1, -1, 0'
    return (
      <motion.div className="absolute top-0 h-full" style={{ ...D3, left: s < 0 ? 0 : '50%', width: s < 0 ? 'calc(50% + 0.4px)' : '50%', transformOrigin: s < 0 ? '100% 50%' : '0% 50%', transform: s < 0 ? leftWing : rightWing }}>
        <div className="absolute inset-0" style={{ clipPath: body, backfaceVisibility: 'hidden' }}>{half(s, face)}</div>
        <div className="absolute inset-0" style={{ clipPath: bodyBack, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', ...back }} />
        <motion.div className="absolute top-0" style={{ ...D3, left: 0, width: `${HALF}em`, height: `${HALF}em`, transformOrigin: s < 0 ? '100% 0' : '0 0', transform: s < 0 ? leftFlap : rightFlap }}>
          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: corner, backfaceVisibility: 'hidden' }}>
            <div className="absolute top-0" style={{ left: s < 0 ? 0 : `-${HALF}em`, width: `${W}em`, height: `${H}em` }}>{face}</div>
          </div>
          <div className="absolute inset-0" style={{ clipPath: cornerBack, backfaceVisibility: 'hidden', transform: `rotate3d(${axis}, 180deg)`, transformOrigin: s < 0 ? '100% 0' : '0 0', ...back }} />
        </motion.div>
      </motion.div>
    )
  }
  return (
    <div data-paper-plane className="relative" style={{ width: `${W}em`, height: `${H}em`, fontSize: em, perspective: `${em * 70}px` }}>
      <motion.div aria-hidden className="absolute inset-0" style={{ opacity: shadow, boxShadow: '0 1px 2px rgb(0 0 0 / 0.14), 0 14px 30px -12px rgb(0 0 0 / 0.38)' }} />
      <motion.div className="absolute inset-0" style={{ ...D3, transform: tip }}>
        {side(-1)}
        {side(1)}
      </motion.div>
    </div>
  )
}

type Point = [number, number]
const along = (p0: Point, c1: Point, c2: Point, p1: Point, t: number): Point => {
  const k = 1 - t
  return [k * k * k * p0[0] + 3 * k * k * t * c1[0] + 3 * k * t * t * c2[0] + t * t * t * p1[0], k * k * k * p0[1] + 3 * k * k * t * c1[1] + 3 * k * t * t * c2[1] + t * t * t * p1[1]]
}
/** Which way the path runs at `t`, as degrees from straight up (a plane's nose points up when it stands unturned). */
const heading = (p0: Point, c1: Point, c2: Point, p1: Point, t: number): number => {
  const a = along(p0, c1, c2, p1, Math.max(0, t - 0.01))
  const b = along(p0, c1, c2, p1, Math.min(1, t + 0.01))
  return (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI
}

/** A run of the plane over a page: out (the card folds where it lies, then flies to `to`) or in (it comes from `from`, lands on `to` and unfolds). Points are in the box it fills. */
export type Run = { mode: 'out' | 'in'; from: Point; to: Point; em: number }
/** The seconds each takes: reading the fold and the flight at their own pace (the reference's fold is two seconds). */
export const RUN_SECONDS = { out: 5, in: 3.4 } as const

/**
 * The flight, drawn over the page it crosses. One clock (`t`, 0 to 1) drives the fold, the path, the turn, the size and
 * the trail, so they cannot drift apart. It covers its parent and never takes a click. Reduce motion: the caller never mounts it.
 */
export function PlaneRun({ run, face, accent, onDone }: { run: Run; face: ReactNode; accent: string; onDone?: () => void }): React.JSX.Element {
  const t = useMotionValue(0)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const clock = animate(t, 1, { duration: RUN_SECONDS[run.mode], ease: 'linear', onComplete: () => done.current?.() })
    return () => clock.stop()
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  const out = run.mode === 'out'
  const { from: p0, to: p1 } = run
  const rise = Math.max(110, Math.abs(p1[0] - p0[0]) * 0.32)
  const c1: Point = [p0[0] + (p1[0] - p0[0]) * 0.12, p0[1] - rise]
  const c2: Point = [p0[0] + (p1[0] - p0[0]) * 0.62, Math.min(p0[1], p1[1]) - rise * 0.9]
  // Where the flight is, 0 to 1 along the path, and how folded the card is.
  const fly = useTransform(t, (v) => (out ? seg(v, 0.32, 0.94) : seg(v, 0, 0.64)))
  const fold = useTransform(t, (v) => (out ? seg(v, 0, 0.4) : 1 - seg(v, 0.52, 1)))
  // The wings spread as it takes off, and close again just before it lands and unfolds.
  const glide = useTransform(t, (v) => (out ? seg(v, 0.3, 0.46) : 1 - seg(v, 0.42, 0.56)))
  const place = useTransform(fly, (f) => {
    const [x, y] = along(p0, c1, c2, p1, f)
    // The turn onto the path as it takes off, and out of it as it lands (in), so it never snaps round.
    const turn = out ? seg(f, 0, 0.1) : 1 - seg(f, 0.86, 1)
    const nose = heading(p0, c1, c2, p1, f) * turn
    const scale = out ? 1 - 0.55 * seg(f, 0, 0.3) - 0.23 * seg(f, 0.3, 0.95) : 0.22 + 0.78 * seg(f, 0.35, 1) 
    return `translate(${x}px, ${y}px) rotate(${nose}deg) scale(${scale})`
  })
  const fade = useTransform(t, (v) => (out ? 1 - seg(v, 0.95, 1) : seg(v, 0, 0.04)))
  // The trail: a comet's tail behind the plane, drawn along the path it flies, fading as it lands.
  const TAIL = 0.34
  const dash = useTransform(fly, (f) => TAIL - f)
  const glow = useTransform(t, (v) => (out ? seg(v, 0.38, 0.5) * (1 - seg(v, 0.9, 1)) : 0))
  const d = `M ${p0[0]} ${p0[1]} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p1[0]} ${p1[1]}`
  return (
    <div aria-hidden data-plane-run={run.mode} className="pointer-events-none absolute inset-0 z-10 overflow-visible">
      <motion.svg className="absolute inset-0 h-full w-full overflow-visible" style={{ opacity: glow }}>
        <motion.path d={d} pathLength={1} fill="none" stroke={accent} strokeWidth={2.2} strokeLinecap="round" strokeDasharray={`${TAIL} 3`} style={{ strokeDashoffset: dash, filter: `drop-shadow(0 0 4px ${accent}) drop-shadow(0 0 10px ${accent})` }} />
      </motion.svg>
      <motion.div className="absolute" style={{ left: -(W * run.em) / 2, top: -(H * run.em) / 2, width: W * run.em, height: H * run.em, transform: place, opacity: fade, filter: `drop-shadow(0 ${run.em * 1.1}px ${run.em}px rgba(50, 35, 15, 0.3))` }}>
        <PaperPlane fold={fold} glide={glide} face={face} em={run.em} />
      </motion.div>
    </div>
  )
}
