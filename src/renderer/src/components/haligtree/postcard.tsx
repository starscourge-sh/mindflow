import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { animate, useMotionValue, useMotionValueEvent, type MotionValue } from 'motion/react'

import { usePrinted } from '@/lib/worn'
import { small as smallCopy } from '@/lib/small-picture'
import { readyWords, stillWords } from '@/lib/still-words'
import { dayjs } from '../../../../main/dates'
import { Postmark } from './memory-postcard'
import { FIBRE, IssueStamp, paintingFor, STAIN, TOOTH, TYPED, type Issue } from './digest-prints'
import { cutTo, stampEdge } from './stamp-edge'

/**
 * A postcard to future you (work list 71), drawn in our own code after the owner's reference (Aceternity's "Paper Plane
 * Globe", seen frame by frame in Studio/research/paper-plane-8dec): a card, wider than it
 * is tall as a postcard is (the owner's reference of 16 Dec), with the issue's stamp and a postmark on it and the words
 * typed, the issue's picture on its back. Sent, it is folded into a real dart along its length, piece by piece, so the
 * picture ends up on the wings; thrown, it goes once round the page and comes down on the day it will arrive, where it
 * stays. Landing on Home is the same thing run backwards: the plane comes in, unfolds and lies down flat. (The first
 * fold had two creases on a wide card: a blank stub that shrank along a curve and went out under a map pin. The owner,
 * 16 Dec: "its the fold, flying, and where it lands and how it lands that does not feel premium or delightful".)
 *
 * Everything is in `em`, so one font-size on the parent sizes the whole card, and the card is W by H of them.
 */

/** The person's own hand, from Settings › Appearance › “Handwriting” (main.css, --mf-hand). */
const HAND = "var(--mf-hand, 'Caveat', Georgia, serif)"
/** The card's size in em. */
export const W = 33
export const H = 23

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
 * The postcard's face, flat (the owner's reference of 16 Dec): card with a stamp's edge in the theme's own paper and ink
 * (lib/worn.ts), its printed side aged a shade deeper, POSTCARD over the words, which are typed; a rule down the middle; and on the right the issue's own stamp,
 * cancelled, over the lines it is addressed on. Drawn the same on the page you write it on, in the fold and on Home,
 * so the card you sent is the card that arrives.
 */
export function PostcardFace({ day, lands, issue, children }: { day: string; /** The day it comes to Home. */ lands: string; issue: Issue; children: ReactNode }): React.JSX.Element {
  const paper = usePrinted()
  const { dark, ink } = paper
  const small: CSSProperties = { fontFamily: TYPED, fontSize: 'max(0.74em, var(--wp-floor, 0px))', color: ink }
  const rule = `color-mix(in srgb, ${ink} 42%, transparent)`
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const soon = requestIdleCallback(() => readyWords(card.current!))
    return () => cancelIdleCallback(soon)
  }, [day, lands, issue.from, paper]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={card} data-postcard-face className="absolute inset-0 overflow-hidden" style={{ background: paper.rim, color: ink, fontFamily: TYPED, ...CUT }}>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '160px', opacity: 0.3 }} />
      {/* The printed side: aged to buff inside a clean margin, foxed and fibrous, darker toward its foot. */}
      <div aria-hidden className="pointer-events-none absolute overflow-hidden" style={{ inset: '1.35em', background: paper.face }}>
        <span className="absolute inset-0" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}`, backgroundSize: '760px, 320px, 150px', opacity: dark ? 0.2 : 0.42 }} />
        <span className="absolute inset-0" style={{ background: 'linear-gradient(155deg, rgb(255 250 236 / 0.16), transparent 45%, rgb(70 44 18 / 0.14))' }} />
      </div>
      <div className="absolute flex flex-col" style={{ left: '2.3em', width: '13.2em', top: '2.1em', bottom: '2.2em' }}>
        <p className="m-0 uppercase" style={{ ...small, fontSize: '0.98em', letterSpacing: '0.22em', fontWeight: 700 }}>Postcard</p>
        {/* What you wrote. No smaller than 8px on a small card, said here so the field, the plane and Home's card all break its lines alike. */}
        <div className="mt-[0.9em] min-h-0 flex-1" style={{ fontSize: 'max(0.82em, 8px)', lineHeight: 1.36 }}>{children}</div>
        <p className="m-0 mt-[0.4em] border-b pb-[0.2em] whitespace-nowrap" style={{ ...small, borderColor: rule }}>From: you, {dayjs(day).format('D MMM YYYY')}</p>
      </div>
      <span aria-hidden className="absolute w-px" style={{ left: '50%', top: '2.3em', bottom: '2.2em', background: rule }} />
      {/* The stamp in its box, and the postmark struck across its corner. */}
      <div aria-hidden className="absolute" style={{ right: '2.1em', top: '2.1em', width: '9em', transform: 'rotate(1.2deg)' }}><IssueStamp {...issue} /></div>
      <div aria-hidden className="absolute" style={{ right: '7.6em', top: '4.4em', width: '8.6em', transform: 'rotate(-6deg)' }}><Postmark at={day} color={ink} /></div>
      <div className="absolute" style={{ left: '18em', right: '2.4em', bottom: '2.2em' }}>
        {[WHOSE[issue.period], 'Top of Home', dayjs(lands).format('dddd D MMMM')].map((one) => (
          <p key={one} className="m-0 border-b whitespace-nowrap" style={{ borderColor: rule, fontFamily: HAND, fontSize: '1.42em', lineHeight: 1.22, paddingLeft: '0.2em', color: paper.hand }}>{one}</p>
        ))}
      </div>
    </div>
  )
}

/** The card's other side, as a postcard's is: the issue's picture, whole, inside a thin border. Folded, it is the plane's wings. */
function PostcardBack({ issue }: { issue: Issue }): React.JSX.Element {
  const art = issue.picture ?? paintingFor(issue.period, issue.from)
  const { rim } = usePrinted()
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: rim, ...CUT }}>
      <img src={smallCopy(art.src, 1280)} alt="" draggable={false} className="absolute object-cover" style={{ inset: '0.95em', width: 'calc(100% - 1.9em)', height: 'calc(100% - 1.9em)' }} />
      <div className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '160px', opacity: 0.28 }} />
    </div>
  )
}

/* ------------------------------------------------------------------ The plane */

const RAD = Math.PI / 180
/** Where the wing folds down from the body, in degrees from the middle crease at the nose. */
const WING = 7
/**
 * The dart everyone folds, its nose at the card's right edge: the corners in to the middle, the new edges in to the middle
 * again, the whole shut in half, the wings down. Every crease runs out of the nose, so each half of the card is eight
 * wedges of paper that only ever turn about those creases: which folds move each, and how high in the stack it lies.
 */
const WEDGES = [0, WING, 22.5, 45 - WING, 45, 45 + WING, 67.5, 90 - WING].map((from, i, all) => ({
  from, to: all[i + 1] ?? 90, corner: i >= 4, edge: i >= 2 && i <= 5, wing: i === 1 || i === 2 || i === 5 || i === 6
}))
/** Where a line out of the nose at `deg` leaves the card, in em. */
const leaves = (deg: number, s: number): [number, number] => {
  const a = deg * RAD
  const far = Math.min(W / Math.max(1e-6, Math.cos(a)), H / 2 / Math.max(1e-6, Math.sin(a)))
  return [W - Math.cos(a) * far, H / 2 + s * Math.sin(a) * far]
}
const PIECES = ([1, -1] as const).flatMap((s) => WEDGES.map((wedge) => {
  const tail = Math.atan2(H / 2, W) / RAD
  // A hair over its creases, so no line of the page shows between two pieces lying flat.
  const [a, b] = [Math.max(0, wedge.from - 0.12), Math.min(90, wedge.to + 0.12)]
  return { ...wedge, s, shape: [[W, H / 2], leaves(a, s), ...(a < tail && b > tail ? [[0, H / 2 + (s * H) / 2]] : []), leaves(b, s)] as [number, number][] }
}))

/** One moment of the plane: how folded (0 a flat card, 1 a plane), where, how high over the page, how large, and how it is turned (degrees). */
type Pose = { fold: number; x: number; y: number; high: number; size: number; yaw: number; pitch: number; roll: number; ink: number }
/** The light, upper left and toward the reader, as on the rest of the page. */
const LIGHT = [-0.42, -0.62, 0.66] as const

/** The sheet itself. `pose` says how it lies at each moment of `clock`; every piece is turned, lit and casts its shadow from that. */
function Sheet({ clock, pose, face, back, em }: { clock: MotionValue<number>; pose: (v: number) => Pose; face: ReactNode; back: ReactNode; em: number }): React.JSX.Element {
  const body = useRef<HTMLDivElement>(null)
  const pieces = useRef<(HTMLDivElement | null)[]>([])
  const ground = useRef<HTMLCanvasElement>(null)
  const across = Math.ceil(W * em * 1.8)
  const latest = useRef(pose)
  latest.current = pose
  const draw = (v: number): void => {
    const p = latest.current(v)
    const nose = [W * em, (H / 2) * em] as const
    // The folds, one after another, the far side a moment behind the near: each begins as the last is pressed flat.
    const turn = (from: number, to: number): number => seg(p.fold, from, to)
    const whole = new DOMMatrix().translateSelf(p.x, p.y, 0).scaleSelf(p.size).rotateAxisAngleSelf(0, 0, 1, p.yaw).rotateAxisAngleSelf(0, 1, 0, p.pitch).rotateAxisAngleSelf(1, 0, 0, p.roll).translateSelf((-W / 2) * em, (-H / 2) * em, 0)
    body.current!.style.transform = whole.toString()
    const cast = new Path2D()
    for (const [i, one] of PIECES.entries()) {
      const late = one.s > 0 ? 0 : 0.05
      const [corner, edge, shut, wing] = [180 * turn(0.03 + late, 0.21 + late), 180 * turn(0.28 + late, 0.46 + late), 85 * turn(0.53, 0.73), 78 * turn(0.74, 0.96)]
      const m = new DOMMatrix()
      const about = (line: number, by: number): void => {
        if (by) m.translateSelf(nose[0], nose[1], 0).rotateAxisAngleSelf(Math.cos(line * RAD), -one.s * Math.sin(line * RAD), 0, one.s * by).translateSelf(-nose[0], -nose[1], 0)
      }
      about(0, shut)
      if (one.wing) about(WING, -wing)
      m.translateSelf(0, 0, 0.5 * ((one.corner ? corner / 180 : 0) + (one.edge ? (one.corner ? 1 : 3) * (edge / 180) : 0)))
      if (one.edge) about(22.5, edge)
      if (one.corner) about(45, corner)
      const el = pieces.current[i]!
      el.style.transform = m.toString()
      const set = whole.multiply(m)
      const long = Math.hypot(set.m31, set.m32, set.m33) || 1
      const up = set.m33 >= 0 ? 1 : -1
      const lit = (up * (set.m31 * LIGHT[0] + set.m32 * LIGHT[1] + set.m33 * LIGHT[2])) / long - LIGHT[2]
      const [front, rear, dark, bright] = el.children as unknown as HTMLElement[]
      front.style.visibility = up > 0 ? 'visible' : 'hidden'
      rear.style.visibility = up > 0 ? 'hidden' : 'visible'
      dark.style.opacity = Math.min(0.6, Math.max(0, -lit * 0.62)).toFixed(3)
      bright.style.opacity = Math.min(0.34, Math.max(0, lit * 0.9)).toFixed(3)
      // Its shadow: the piece's own outline laid on the page, away from the light by how high it stands.
      const at = one.shape.map(([x, y]) => {
        const q = set.transformPoint(new DOMPoint(x * em, y * em, 0))
        const high = Math.max(0, q.z) + p.high + 1.5
        return [q.x + high * 0.34, q.y + high * 0.6]
      })
      const area = at.reduce((sum, [x, y], n) => { const [x2, y2] = at[(n + 1) % at.length]; return sum + x * y2 - x2 * y }, 0)
      ;(area < 0 ? at.reverse() : at).forEach(([x, y], n) => (n ? cast.lineTo(x, y) : cast.moveTo(x, y)))
      cast.closePath()
    }
    // Painted on a sheet of its own that goes along under the plane: as an outline in the page it had the whole page laid out again at every frame.
    const pen = ground.current!.getContext('2d')!
    const [left, top] = [p.x + p.high * 0.34 - across / 2, p.y + p.high * 0.6 - across / 2]
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, across, across)
    pen.translate(-left, -top)
    pen.fillStyle = 'rgb(28 16 6)'
    pen.fill(cast)
    ground.current!.style.transform = `translate(${left}px, ${top}px)`
    ground.current!.style.filter = `blur(${(em * 0.14 + p.high * 0.085).toFixed(2)}px)`
    ground.current!.style.opacity = (p.ink * (0.42 / (1 + p.high / (em * 5)))).toFixed(3)
    body.current!.style.opacity = String(p.ink)
  }
  useLayoutEffect(() => stillWords(body.current!), [])
  useLayoutEffect(() => draw(clock.get()))
  useMotionValueEvent(clock, 'change', draw)
  return (
    <div aria-hidden className="pointer-events-none absolute" style={{ left: 0, top: 0, width: 0, height: 0, perspective: `${em * 95}px` }}>
      <canvas ref={ground} width={across} height={across} className="absolute top-0 left-0 max-w-none" style={{ width: across, height: across, willChange: 'transform, filter, opacity' }} />
      <div ref={body} data-paper-plane className="absolute top-0 left-0" style={{ width: `${W * em}px`, height: `${H * em}px`, fontSize: em, transformStyle: 'preserve-3d', transformOrigin: '0 0', willChange: 'transform' }}>
        {PIECES.map((one, i) => (
          <div key={i} ref={(node) => void (pieces.current[i] = node)} className="absolute inset-0" style={{ transformOrigin: '0 0', willChange: 'transform', clipPath: `polygon(${one.shape.map(([x, y]) => `${((x / W) * 100).toFixed(3)}% ${((y / H) * 100).toFixed(3)}%`).join(', ')})` }}>
            <div className="absolute inset-0">{face}</div>
            <div className="absolute inset-0" style={{ transform: 'scaleY(-1)' }}>{back}</div>
            <div className="absolute inset-0 opacity-0" style={{ background: 'rgb(34 19 8)', willChange: 'opacity', ...CUT }} />
            <div className="absolute inset-0 opacity-0" style={{ background: 'rgb(255 248 232)', willChange: 'opacity', ...CUT }} />
          </div>
        ))}
      </div>
    </div>
  )
}

type Point = [number, number]
/** A smooth line through points, measured along its length: where it is at a share of the way, which way it runs (never jumping from 180 to -180), how it bends. */
const lineThrough = (points: Point[]): ((f: number) => { x: number; y: number; yaw: number; bend: number }) => {
  const at = (i: number): Point => points[Math.min(points.length - 1, Math.max(0, i))]
  const path: { x: number; y: number; far: number; yaw: number }[] = []
  for (let i = 0; i < points.length - 1; i++) for (let k = i ? 1 : 0; k <= 48; k++) {
    const t = k / 48
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const on = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)
    const [x, y, was] = [on(0), on(1), path.at(-1)]
    path.push({ x, y, far: was ? was.far + Math.hypot(x - was.x, y - was.y) : 0, yaw: 0 })
  }
  for (let i = 1; i < path.length; i++) {
    const raw = Math.atan2(path[i].y - path[i - 1].y, path[i].x - path[i - 1].x) / RAD
    path[i].yaw = i > 1 ? path[i - 1].yaw + ((((raw - path[i - 1].yaw) % 360) + 540) % 360) - 180 : raw
  }
  path[0].yaw = path[1].yaw
  const whole = path.at(-1)!.far
  const read = (f: number): { x: number; y: number; yaw: number } => {
    const far = Math.min(1, Math.max(0, f)) * whole
    const n = Math.max(1, path.findIndex((one) => one.far >= far))
    const [a, b] = [path[n - 1], path[n]]
    const k = b.far > a.far ? (far - a.far) / (b.far - a.far) : 1
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, yaw: a.yaw + (b.yaw - a.yaw) * k }
  }
  return (f) => {
    // Its heading read over a short stretch each side, so it leans into a turn before it and out of it after.
    const near = [-0.035, -0.018, 0, 0.018, 0.035].map((by) => read(f + by).yaw)
    return { ...read(f), yaw: near.reduce((sum, one) => sum + one, 0) / near.length, bend: near[4] - near[0] }
  }
}

/** A run of the plane: out (the card folds where it lies, goes once round the page and lands at `to`, where it stays) or in (it comes in, lands and unfolds to the card). Points are from the element it is put in. */
export type Run = { mode: 'out' | 'in'; from: Point; via: Point[]; to: Point; em: number; /** Landed before: simply there. */ landed?: boolean }
export const RUN_SECONDS = { out: 4.8, in: 3.8 } as const
/** How large the plane is beside its card in the air and at rest, and how it lies there. */
export const FLOWN = 0.4
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

/**
 * The fold, the flight and the landing on one clock (0 to 1), so they cannot drift apart. Sent, it is thrown after a small
 * pull back and flies as one move that starts and ends at rest. It leans a little into its turns, rises and sinks a little, lifts its nose as it comes down, touches and slides to
 * a stop. It never takes a click. Reduce motion: the caller never runs it, and shows it landed.
 */
export function PlaneRun({ run, face, issue, onDone }: { run: Run; face: ReactNode; issue: Issue; onDone?: () => void }): React.JSX.Element {
  const t = useMotionValue(run.landed ? 1 : 0)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (run.landed) return
    const clock = animate(t, 1, { duration: RUN_SECONDS[run.mode], ease: 'linear', onComplete: () => done.current?.() })
    return () => clock.stop()
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  const out = run.mode === 'out'
  const line = useMemo(() => lineThrough([run.from, ...run.via, run.to]), [run])
  const pose = (v: number): Pose => {
    const THROWN = 0.525
    const fold = out ? Math.min(1, v / 0.5) : 1 - Math.min(1, Math.max(0, (v - 0.5) / 0.5))
    const q = Math.min(1, Math.max(0, out ? (v - THROWN) / (1 - THROWN) : v / 0.5))
    const f = out ? ease(q) : 1 - Math.pow(1 - q, 1.9)
    const at = line(f)
    const air = (out ? seg(f, 0, 0.16) : 1) * (1 - seg(f, 0.74, 0.97))
    const wave = Math.sin(f * Math.PI * 5)
    // Held up on its side as it is shut and its wings come down, then laid over to be thrown.
    const held = seg(fold, 0.48, 0.7) * (1 - seg(fold, 0.8, 1))
    const size = out ? lerp(lerp(1, 0.7, seg(fold, 0.5, 1)), FLOWN, seg(f, 0, 0.3)) : lerp(1, FLOWN, seg(fold, 0, 0.9))
    const pull = out ? run.em * 1.1 * seg(v, 0.456, THROWN) * (1 - seg(f, 0, 0.14)) : 0
    const straight = out ? seg(f, 0, 0.08) : seg(fold, 0.3, 1)
    const flare = seg(f, 0.8, 0.9) * (1 - seg(f, 0.93, 1))
    return {
      fold, x: at.x - pull, y: at.y + pull * 0.2, size: size * (1 + 0.16 * air + 0.03 * wave * air), ink: out ? 1 : seg(v, 0, 0.06),
      high: run.em * ((air * 9 + wave * air * 1.2) + 2.4 * held + 0.5 * seg(fold, 0, 0.1) * (1 - seg(fold, 0.9, 1))),
      yaw: at.yaw * straight, pitch: -(5 * wave * air + 13 * flare),
      roll: 52 * held + 12 * seg(fold, 0.85, 1) - Math.max(-14, Math.min(14, at.bend * 0.4)) * air
    }
  }
  const back = useMemo(() => <PostcardBack issue={issue} />, [issue.period, issue.from, issue.picture?.src]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div data-plane-run={run.mode} data-landed={run.landed ? '' : undefined} className="pointer-events-none absolute inset-0"><Sheet clock={t} pose={pose} face={face} back={back} em={run.em} /></div>
}
