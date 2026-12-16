import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'

import { useSurface } from '@/lib/use-alive'
import { dayjs } from '../../../../main/dates'
import { Postmark } from './memory-postcard'
import { cutTo, FIBRE, IssueStamp, STAIN, stampEdge, TOOTH, TYPED, type Issue } from './digest-prints'
import { CARD, TYPE } from './wrap-look'

/**
 * A postcard to future you (work list 71), drawn in our own code after the owner's reference (Aceternity's "Paper Plane
 * Globe", seen frame by frame in Studio/research/paper-plane-8dec): a card, wider than it
 * is tall as a postcard is (the owner's reference of 16 Dec), with the issue's stamp and a postmark on it and the words
 * typed. Sent, its two top corners fold to the middle into a roof, it creases down the centre, the two halves fold
 * back into a dart, which tips away, turns and flies off. It flies as thrown paper does: fast from the hand and
 * slowing, sinking and lifting in a slow wave, banking into its turn, each wing shaded by the light and its shadow
 * sliding away over the page under it. Landing on Home is the same thing run backwards: the dart comes in, opens its
 * wings, unfolds and lies down flat.
 *
 * Everything is in `em`, so one font-size on the parent sizes the whole card, and the card is W by H of them.
 */

/** The card's size in em. */
export const W = 33
export const H = 23
const HALF = W / 2
/** The corner fold's depth, as a share of the card's height: half the width, so the folded corners meet in the middle. */
const CORNER = (HALF / H) * 100

const ease = (x: number): number => x * x * (3 - 2 * x)
/** How far through a stretch of 0 to 1 `v` is (eased), clamped to its ends. */
const seg = (v: number, from: number, to: number): number => ease(Math.min(1, Math.max(0, (v - from) / (to - from))))

/** Whose hands it comes to, as it is addressed. */
const WHOSE = { week: 'Next week’s you', month: 'Next month’s you', year: 'Next year’s you' } as const
/** Its edge, cut as a stamp's is: half-round bites all the way round. */
const CUT = cutTo(stampEdge(W, H, W / 42), W, H)
/** The shadow it throws lying on a page, its light upper left: on the holder, so it follows the cut edge. */
export const CARD_SHADOW: CSSProperties = { filter: 'drop-shadow(0.4px 0.8px 0.6px rgb(20 12 4 / 0.4)) drop-shadow(2px 6px 8px rgb(20 12 4 / 0.28))' }

/**
 * The postcard's face, flat (the owner's reference of 16 Dec): cream card with a stamp's edge, its printed side aged to
 * buff, POSTCARD over the words, which are typed; a rule down the middle; and on the right the issue's own stamp,
 * cancelled, over the lines it is addressed on. Drawn the same on the page you write it on, in the fold and on Home,
 * so the card you sent is the card that arrives.
 */
export function PostcardFace({ day, lands, issue, children }: { day: string; /** The day it comes to Home. */ lands: string; issue: Issue; children: ReactNode }): React.JSX.Element {
  const dark = useSurface() === 'dark'
  const c = CARD[dark ? 'dark' : 'light']
  const small: CSSProperties = { fontFamily: TYPED, fontSize: 'max(0.74em, var(--wp-floor, 0px))', color: c.ink }
  const rule = `color-mix(in srgb, ${c.ink} 42%, transparent)`
  return (
    <div data-postcard-face className="absolute inset-0 overflow-hidden" style={{ background: dark ? '#5b5040' : '#f6ecd2', color: c.ink, fontFamily: TYPED, ...CUT }}>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '160px', opacity: 0.3 }} />
      {/* The printed side: aged to buff inside a clean margin, foxed and fibrous, darker toward its foot. */}
      <div aria-hidden className="pointer-events-none absolute overflow-hidden" style={{ inset: '1.35em', background: dark ? '#3a3228' : '#e2d9c6' }}>
        <span className="absolute inset-0" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}`, backgroundSize: '760px, 320px, 150px', opacity: dark ? 0.2 : 0.42 }} />
        <span className="absolute inset-0" style={{ background: 'linear-gradient(155deg, rgb(255 250 236 / 0.16), transparent 45%, rgb(70 44 18 / 0.14))' }} />
      </div>
      <div className="absolute flex flex-col" style={{ left: '2.3em', width: '13.2em', top: '2.1em', bottom: '2.2em' }}>
        <p className="m-0 uppercase" style={{ ...small, fontSize: '0.98em', letterSpacing: '0.22em', fontWeight: 700 }}>Postcard</p>
        <div className="mt-[0.9em] min-h-0 flex-1" style={{ fontSize: '0.82em', lineHeight: 1.36 }}>{children}</div>
        <p className="m-0 mt-[0.4em] border-b pb-[0.2em] whitespace-nowrap" style={{ ...small, borderColor: rule }}>From: you, {dayjs(day).format('D MMM YYYY')}</p>
      </div>
      <span aria-hidden className="absolute w-px" style={{ left: '50%', top: '2.3em', bottom: '2.2em', background: rule }} />
      {/* The stamp in its box, and the postmark struck across its corner. */}
      <div aria-hidden className="absolute" style={{ right: '2.1em', top: '2.1em', width: '9em', transform: 'rotate(1.2deg)' }}><IssueStamp {...issue} /></div>
      <div aria-hidden className="absolute" style={{ right: '7.6em', top: '4.4em', width: '8.6em', transform: 'rotate(-6deg)' }}><Postmark at={day} color={c.ink} /></div>
      <div className="absolute" style={{ left: '18em', right: '2.4em', bottom: '2.2em' }}>
        {[WHOSE[issue.period], 'Top of Home', dayjs(lands).format('dddd D MMMM')].map((one) => (
          <p key={one} className="m-0 border-b whitespace-nowrap" style={{ borderColor: rule, fontFamily: TYPE.hand, fontSize: '1.42em', lineHeight: 1.22, paddingLeft: '0.2em', color: dark ? '#b9cdf6' : '#26365f' }}>{one}</p>
        ))}
      </div>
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
  const tip = useTransform([fold, spread], ([v, g]: number[]) => `translateY(${-0.7 * seg(v, 0, 0.12)}em) rotateX(${44 * seg(v, 0.46, 0.92) - 16 * g}deg)`)
  // Its shadow on the page under it: there while it lies flat, gone as it leaves the page.
  const shadow = useTransform(fold, (v) => 1 - seg(v, 0.06, 0.4))
  // Light from the upper left, as on the rest of the page: a wing shades as it turns away from it, the far wing more
  // than the near one, and the fold down the middle catches a line of light. A folded sheet with every face one flat
  // white read as a cut-out shape, not paper (the owner, 16 Dec: "increase the fidelity of the paper plan and its
  // motion. still looks cheap").
  const turned = useTransform([wings, spread], ([a, g]: number[]) => Math.max(Math.min(1, Math.abs(a) / 80), 0.7 * g))
  const nearShade = useTransform(turned, (k) => 0.3 * k)
  const farShade = useTransform(turned, (k) => 0.85 * k)
  const crease = useTransform(fold, (v) => seg(v, 0.46, 0.7))
  const back = { background: `linear-gradient(170deg, ${c.back}, color-mix(in srgb, ${c.back} 88%, rgb(60 40 20)))` }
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
        {/* The wing's shade, on the paper itself and so on both its sides: deepest at the keel, where the two wings close on each other. */}
        <motion.div className="absolute inset-0" style={{ clipPath: body, transform: 'translateZ(0.4px)', opacity: s < 0 ? farShade : nearShade, background: `linear-gradient(to ${s < 0 ? 'left' : 'right'}, rgb(46 30 14 / 0.34), rgb(46 30 14 / 0.1) 55%, rgb(46 30 14 / 0.02))` }} />
        {s > 0 && <motion.div className="absolute inset-0" style={{ clipPath: body, transform: 'translateZ(0.5px)', opacity: turned, background: 'linear-gradient(to right, rgb(255 255 255 / 0.02), rgb(255 255 255 / 0.16))' }} />}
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
        {/* The centre crease: a hair of light on the fold's ridge with its own thin shade beside it. */}
        <motion.div aria-hidden className="absolute top-0 h-full" style={{ left: 'calc(50% - 0.75px)', width: 1.5, opacity: crease, transform: 'translateZ(1.2px)', background: 'linear-gradient(to right, rgb(255 255 255 / 0.7) 0 50%, rgb(46 30 14 / 0.28) 50% 100%)' }} />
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
  const c2: Point = [p0[0] + (p1[0] - p0[0]) * 1.14, Math.min(p0[1], p1[1]) - rise * 1.15]
  // Where the flight is, 0 to 1 along the path, and how folded the card is.
  // Thrown, a paper plane is fastest as it leaves the hand and slows all the way: never the even ease of a slide.
  const thrown = (x: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 2.1)
  const fly = useTransform(t, (v) => (out ? thrown((v - 0.32) / 0.62) : thrown(v / 0.64)))
  const fold = useTransform(t, (v) => (out ? seg(v, 0, 0.4) : 1 - seg(v, 0.52, 1)))
  // The wings spread as it takes off, and close again just before it lands and unfolds.
  const glide = useTransform(t, (v) => (out ? seg(v, 0.3, 0.46) : 1 - seg(v, 0.42, 0.56)))
  // In the air, between leaving and landing: 0 on the page, 1 in full glide.
  const aloft = (f: number): number => (out ? seg(f, 0.04, 0.22) : seg(f, 0, 0.08)) * (out ? 1 : 1 - seg(f, 0.8, 0.98))
  // A glider never holds a dead straight line: it sinks, picks up speed, lifts and slows, over and over (about two
  // and a half times here), its nose dipping and rising with it; and it banks into a turn, the inner wing dropping.
  const WAVES = 2.5
  const where = (f: number): { x: number; y: number; nose: number; bank: number; scale: number } => {
    const [x0, y0] = along(p0, c1, c2, p1, f)
    const up = aloft(f)
    const phase = f * Math.PI * 2 * WAVES
    const way = (heading(p0, c1, c2, p1, f) * Math.PI) / 180
    // The bob, across the path: a few pixels, more for a larger plane.
    const bob = Math.sin(phase) * run.em * 0.55 * up
    // The turn onto the path as it takes off, and out of it as it lands (in), so it never snaps round.
    const turn = out ? seg(f, 0, 0.1) : 1 - seg(f, 0.86, 1)
    const bend = heading(p0, c1, c2, p1, Math.min(1, f + 0.04)) - heading(p0, c1, c2, p1, Math.max(0, f - 0.04))
    return {
      x: x0 + Math.cos(way) * bob, y: y0 + Math.sin(way) * bob,
      nose: (heading(p0, c1, c2, p1, f) + Math.cos(phase) * 5 * up) * turn,
      bank: Math.max(-34, Math.min(34, bend * 1.6)) * up,
      scale: out ? 1 - 0.62 * seg(f, 0, 0.3) - 0.18 * seg(f, 0.3, 0.95) : 0.2 + 0.8 * seg(f, 0.35, 1)
    }
  }
  const place = useTransform(fly, (f) => {
    const { x, y, nose, bank, scale } = where(f)
    return `translate(${x}px, ${y}px) rotate(${nose}deg) rotateY(${bank}deg) scale(${scale})`
  })
  // Its shadow on the page, a thing of its own: under it while it lies there, sliding away down and to the right and
  // going soft as it climbs (the light is upper left), and coming back under it as it lands.
  const ground = useTransform(fly, (f) => {
    const { x, y, nose, scale } = where(f)
    const high = aloft(f) * run.em * 4.5
    return `translate(${x + high * 0.45}px, ${y + high}px) rotate(${nose}deg) scale(${scale * (1 + aloft(f) * 0.12)})`
  })
  const groundBlur = useTransform(fly, (f) => `blur(${run.em * (0.35 + aloft(f) * 1.3)}px)`)
  const groundInk = useTransform([fly, t], ([f, v]: number[]) => (0.26 - 0.15 * aloft(f)) * (out ? seg(v, 0.3, 0.4) * (1 - seg(v, 0.9, 1)) : seg(v, 0, 0.06) * (1 - seg(v, 0.5, 0.62))))
  const fade = useTransform(t, (v) => (out ? 1 - seg(v, 0.95, 1) : seg(v, 0, 0.04)))
  // Where it has just been: a hairline of the page's ink behind it, short and faint, as a pencil would mark a flight
  // on paper. Paper leaves no light behind it: the wide glowing line read as a laser, and ran over the page's words.
  const TAIL = 0.16
  const dash = useTransform(fly, (f) => TAIL - f + 0.035)
  const glow = useTransform(t, (v) => (out ? 0.42 * seg(v, 0.38, 0.5) * (1 - seg(v, 0.86, 0.98)) : 0))
  const d = `M ${p0[0]} ${p0[1]} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p1[0]} ${p1[1]}`
  return (
    <div aria-hidden data-plane-run={run.mode} className="pointer-events-none absolute inset-0 z-10 overflow-visible">
      <motion.svg className="absolute inset-0 h-full w-full overflow-visible" style={{ opacity: glow }}>
        <motion.path d={d} pathLength={1} fill="none" stroke={accent} strokeWidth={1} strokeLinecap="round" strokeDasharray={`${TAIL} 3`} style={{ strokeDashoffset: dash }} />
      </motion.svg>
      {/* The dart's shadow: a long narrow shape, as a folded plane throws, never the flat card's rectangle. */}
      {/* The blur is on the holder and the shape inside it: a filter on the clipped shape itself is cut back to a hard edge. */}
      <motion.div className="absolute" style={{ left: -(W * run.em) / 4, top: -(H * run.em) / 2, width: (W * run.em) / 2, height: H * run.em, transform: ground, opacity: groundInk, filter: groundBlur }}>
        <div className="absolute inset-0" style={{ background: 'rgb(50 35 15)', clipPath: 'polygon(50% 4%, 92% 100%, 50% 88%, 8% 100%)' }} />
      </motion.div>
      <motion.div className="absolute" style={{ left: -(W * run.em) / 2, top: -(H * run.em) / 2, width: W * run.em, height: H * run.em, transform: place, opacity: fade }}>
        <PaperPlane fold={fold} glide={glide} face={face} em={run.em} />
      </motion.div>
    </div>
  )
}
