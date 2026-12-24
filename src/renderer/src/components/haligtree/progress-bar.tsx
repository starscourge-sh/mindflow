import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { byKeys, still } from '@/lib/motion'
import { SANDBOX } from '@/lib/sandbox'
import { chime, chimedWithin, saberCharged, saberTouch } from '@/lib/sound'

/**
 * Every bar that fills in Haligtree, in the style picked under Settings ›
 * Appearance: a plain line (the Goals page's hairline, the default), a plain
 * bar, a lightsaber, or a small dinosaur running along it.
 * Each place keeps its own size; the playful ones are a little taller where
 * they must be to read. The style is a flag on the root (`data-bars`, set
 * by useAppearance), so one switch redraws every bar in every window.
 */
export type BarStyle = 'line' | 'plain' | 'saber' | 'dino'
const STYLES: BarStyle[] = ['line', 'plain', 'saber', 'dino']

/** The plain line: the Goals page's, one pixel of the page's ink at 35% over a track at 8%. */
export const LINE_INK = 'color-mix(in oklab, var(--foreground) 35%, transparent)'
export const LINE_TRACK = 'color-mix(in oklab, var(--foreground) 8%, transparent)'
/** A blade is lit in the theme's own accent (the owner, 23 Dec: “lightsabers abide by the theme?”): it was the theme's blue in every one. */
const BLADE = 'var(--mf-theme-accent, var(--tt-brand-color-400))'

const root = document.documentElement
const watch = (done: () => void): (() => void) => {
  const seen = new MutationObserver(done)
  seen.observe(root, { attributes: true, attributeFilter: ['data-bars'] })
  return () => seen.disconnect()
}
export const barStyle = (): BarStyle => (STYLES.includes(root.dataset.bars as BarStyle) ? (root.dataset.bars as BarStyle) : 'line')

// Awake: the window is shown and looked at (focused, or the pointer over it,
// as a beacon is read without being clicked). Only then does a blade hum or
// the dinosaur run; hidden or tucked away, everything holds still (main.css).
let over = false
const wake = (): void => void root.toggleAttribute('data-awake', document.visibilityState === 'visible' && (document.hasFocus() || over))
addEventListener('focus', wake)
addEventListener('blur', wake)
document.addEventListener('visibilitychange', wake)
root.addEventListener('pointerenter', () => ((over = true), wake()))
root.addEventListener('pointerleave', () => ((over = false), wake()))
wake()

/** How long the pointer rests on a blade before it answers. */
const OFFERED = 'saber-offered'

/**
 * Rest the pointer on a lit blade and it hums, softly, and flares. Never
 * told, only found. In the sandbox, the first time, a quiet line says your
 * own bars can be lightsabers too, with a way to the setting; once only.
 */
function touched(bar: HTMLElement, chosen: boolean): void {
  saberTouch()
  const calm = still()
  if (!calm) bar.querySelector('.pb-core')?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)', offset: 0.25 }, { filter: 'brightness(1)' }], { duration: 700, easing: 'ease-in-out' })
  if (!SANDBOX || !chosen) return
  try {
    if (localStorage.getItem(OFFERED)) return
    localStorage.setItem(OFFERED, new Date().toISOString())
  } catch {
    return
  }
  void Promise.all([import('./ui'), import('./powers-view')]).then(([{ toast }, { showMe }]) =>
    toast('Like these? Your own bars can be lightsabers too.', undefined, 'info', {
      label: 'Show me', key: 's',
      run: () => void showMe(
        { name: 'Progress bars', show: { view: 'settings', settings: 'Appearance', find: 'Progress bars', at: '[data-setting]', text: 'Here it changes the sandbox. In your own notes, the same choice is in the same place.' } },
        (id) => window.api.openInHome('view', id)
      )
    })
  )
}

/**
 * Nearly full, the blade gathers: from 90% its glow grows and breathes, slow
 * and calm (a day's bar gets there late in the evening, so it must never
 * pull the eye), strongest at 100%. Its strength, 0 below 90% to 1 at full.
 */
const CHARGE_FROM = 0.9
const charge = (at: number): number => Math.max(0, Math.min(1, (at - CHARGE_FROM) / (1 - CHARGE_FROM)))

/**
 * Reaching 100% while you watch: one flare, brighter and wider, then the
 * charged glow it rests in; and, with Sounds on, one low hum swelling.
 * Once each time it gets there; never on a bar that opens already full.
 */
function charged(bar: HTMLElement, silent = false): void {
  if (!silent) saberCharged()
  const calm = still()
  const core = bar.querySelector('.pb-core')
  if (calm || !core) return
  core.animate([{ filter: 'brightness(1.12)' }, { filter: 'brightness(1.6)', offset: 0.3 }, { filter: 'brightness(1.12)' }], { duration: 1100, easing: 'ease-in-out' })
  core.animate([{ opacity: 1, transform: 'scaleY(1)' }, { opacity: 1, transform: 'scaleY(1.9)', offset: 0.3 }, { opacity: 1, transform: 'scaleY(1)' }], { duration: 1100, easing: 'ease-in-out', pseudoElement: '::before' })
}

/**
 * A plain bar or the dinosaur reaching 100% while you watch: the plain bar's
 * end glows once, a fine 1px ring for 600ms; the dinosaur hops; and a soft
 * "done". Once each time; never on a bar that opens already full.
 */
function filled(bar: HTMLElement, kind: BarStyle, quiet: boolean): void {
  // The action that filled it (the last task ticked, the last card graded) has its own sound already.
  if (!quiet) chime('done')
  const calm = still()
  if (calm) return
  if (kind === 'dino') {
    bar.querySelector('.pb-runner')?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)', offset: 0.35, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }, { transform: 'translateY(0)', offset: 0.7 }, { transform: 'translateY(-2px)', offset: 0.85 }, { transform: 'translateY(0)' }], { duration: 520, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' })
    return
  }
  // The glow is drawn once on the bar's ::after (main.css); only its opacity moves, on the compositor.
  bar.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 600, easing: 'cubic-bezier(0.42, 0, 0.58, 1)', pseudoElement: '::after' })
}

/** The run's own pieces: the hop, the cacti's and ground's slide, the run cycle, the dust (main.css). One lap each. */
const runOf = (bar: HTMLElement): CSSAnimation[] =>
  bar.getAnimations({ subtree: true }).filter((one): one is CSSAnimation => /^pb-(hop|scroll|run|dust)$/.test((one as CSSAnimation).animationName ?? ''))

/** The hop's ground: the share of its lap the dinosaur is standing in (main.css, pb-hop). */
const HOP_ON_GROUND = [0.1829, 0.8171]

/**
 * One clock for the run: every piece put on the start of the first, so the hop is always over the cactus however
 * its parts came and went (the cacti and the legs are drawn anew each time the bar stops being full). Parts that began
 * together stay together; this only brings back the ones that did not (item 10).
 */
function syncRun(bar: HTMLElement): void {
  const run = runOf(bar)
  const hop = run.find((one) => one.animationName === 'pb-hop')
  if (!hop || hop.startTime === null) return
  hop.effect?.updateTiming({ iterations: Infinity })
  for (const one of run) one.startTime = hop.startTime
}

/**
 * Reaching its flag mid-hop: the hop is let finish, to the ground, and the answer is when it is there. Taking the hop's
 * class away dropped it from up to 10px to the ground in one frame.
 */
function landRun(bar: HTMLElement): Promise<unknown> {
  const hop = runOf(bar).find((one) => one.animationName === 'pb-hop')
  const time = hop?.effect?.getComputedTiming()
  if (!hop || !time || time.progress == null || time.currentIteration == null) return Promise.resolve()
  const [down, up] = HOP_ON_GROUND
  const end = time.progress < down ? time.currentIteration + down : time.progress > up ? time.currentIteration + 1 + down : time.currentIteration + time.progress
  hop.effect?.updateTiming({ iterations: end })
  return hop.finished.catch(() => {})
}

/**
 * At the flag, one thing after another (item 10, the choreography of the jump): the slide there ends and the hop in the
 * air lands, together; only then does it sit, the cacti fade, the ground stops and the flag stands, and it gives its
 * small hop for joy. All at once, as it was, it sat in mid-air, slid the last of the way seated and the cacti vanished.
 */
function arrived(bar: HTMLElement): Promise<unknown> {
  const fill = bar.querySelector<HTMLElement>('[data-bar-fill]')
  return Promise.all([landRun(bar), ...(fill?.getAnimations() ?? []).map((one) => one.finished.catch(() => {}))])
}

/**
 * The ignition: the blade shoots out of the emitter and settles into its length, fast then slow (an ease-out with a
 * long tail), never a linear slide. The sandbox's blade keeps its own curve, timed to its recording (lib/sandbox.ts).
 */
const IGNITE_MS = 320
const IGNITE = `transform ${IGNITE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`

/** Lit from dark: a flash at the emitter as the blade leaves it, gone as it reaches its length. */
function flash(bar: HTMLElement): void {
  if (still()) return
  bar.querySelector('.pb-flash')?.animate(
    [{ opacity: 0, transform: 'translateY(-50%) scale(0.4)' }, { opacity: 1, transform: 'translateY(-50%) scale(1)', offset: 0.18 }, { opacity: 0, transform: 'translateY(-50%) scale(1.6)' }],
    { duration: 420, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
  )
}

export function ProgressBar({
  value, label, className = '', thick = 4, fill = 'color-mix(in oklab, var(--foreground) 45%, transparent)',
  track = 'color-mix(in oklab, var(--foreground) 9%, transparent)', blade = BLADE,
  duration = 700, square = false, ignite = false, as, silent = false, ink = LINE_INK, edge = false, hilt: withHilt = false
}: {
  /** How far, 0 to 1. */
  value: number
  label: string
  /** Placement only (margins, flex); the height is the bar's own. */
  className?: string
  /** The plain bar's height in px. */
  thick?: number
  /** The plain bar's colours. */
  fill?: string
  track?: string
  /** The lightsaber's colour: the theme's accent, unless the bar's own colour means something (a goal in its last week). */
  blade?: string
  /** How long a change slides, in ms, when it is not an ignition. */
  duration?: number
  /** Square ends, for a bar that runs edge to edge. */
  square?: boolean
  /** Lit as it arrives (a beacon coming back), not only as it grows. */
  ignite?: boolean
  /** This style whatever Settings says, for a moment that is always the same one. */
  as?: BarStyle
  /** No sound at 100%: a sample in Settings that fills again and again. */
  silent?: boolean
  /** The plain line's ink, where it means something (a goal warming near its day); the Goals page's ink otherwise. */
  ink?: string
  /** Along an edge with no room above it (a chip's foot, a cover's foot, a page's top): the saber is its blade alone, the dinosaur its ground. */
  edge?: boolean
  /** A card with room for it: the saber keeps its whole hilt although the bar is an edge one (the dinosaur and the rest stay as an edge draws them). */
  hilt?: boolean
}): React.JSX.Element {
  const chosen = useSyncExternalStore(watch, barStyle)
  const kind = as ?? chosen
  const at = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
  // Arriving lit from nothing: dark for a frame, then out to where it is.
  const [phase, setPhase] = useState<'dark' | 'lit' | 'still'>(ignite && root.dataset.motion !== 'off' ? 'dark' : 'still')
  useEffect(() => {
    if (phase === 'still') return
    if (phase === 'lit') {
      const rest = setTimeout(() => setPhase('still'), 700)
      return () => clearTimeout(rest)
    }
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setPhase('lit')))
    return () => cancelAnimationFrame(frame)
  }, [phase])
  // Grown in front of you by a click: a quick ignition. By a key, or a minute
  // ticking by, it only slides (lib/motion.ts, rule 5).
  const was = useRef(at)
  const grew = at - was.current >= 0.01 && !byKeys()
  const shown = phase === 'dark' ? 0 : at
  const quick = phase === 'lit' || grew
  const self = useRef<HTMLSpanElement>(null)
  // Lit from nothing or a nub (arriving lit, or grown from empty by a click): the emitter flashes as the blade leaves it.
  useEffect(() => {
    if (kind === 'saber' && at > 0 && self.current && ((grew && was.current <= 0.05) || phase === 'lit')) flash(self.current)
    was.current = at
    // Only lighting counts: a new value, or arriving lit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, phase === 'lit'])
  // Full just now, not opened full: the flare, once (above), when the blade
  // has slid all the way out, not as it starts to.
  const before = useRef(at)
  const arrive = quick ? (kind === 'saber' ? IGNITE_MS : 220) : duration
  useEffect(() => {
    const full = at >= 1 && before.current < 1
    before.current = at
    // The dinosaur's is when it has arrived (below).
    if (!full || kind === 'dino') return
    // Asked now, as it fills: the action's own sound is then just behind it.
    const quiet = chimedWithin(400)
    const out = setTimeout(() => self.current && (kind === 'saber' ? charged(self.current, silent) : filled(self.current, kind, silent || quiet || chimedWithin(arrive + 100))), arrive)
    return () => clearTimeout(out)
    // Only a change of value counts; the slide's length is read as it was.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, kind])
  // The dinosaur: seated by its flag once it has arrived there (a bar opened full is seated already), and, when it runs
  // again, back on one clock with the cacti.
  const home = at >= 1
  const [sat, setSat] = useState(home)
  // Running again, it is no longer seated: set as it is drawn, so the next arrival waits for its own landing.
  if (!home && sat) setSat(false)
  useEffect(() => {
    const bar = self.current
    if (kind !== 'dino' || !bar || !home || sat) return
    let gone = false
    const asked = performance.now()
    void arrived(bar).then(() => {
      if (gone) return
      setSat(true)
      filled(bar, 'dino', silent || chimedWithin(performance.now() - asked + 400))
    })
    return () => void (gone = true)
    // Only arriving or leaving counts; `sat` is read as it was.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, home])
  const seated = sat && home
  useLayoutEffect(() => {
    const bar = self.current
    if (kind !== 'dino' || !bar) return
    if (seated) void landRun(bar)
    else syncRun(bar)
  }, [kind, seated])
  const move = {
    // Grown by a click, a plain bar answers at once, as quickly as the other styles.
    transition: quick && kind === 'saber' ? IGNITE : quick && kind === 'dino' ? 'transform 600ms var(--mf-ease)' : quick ? 'transform 220ms var(--mf-ease)' : `transform ${duration}ms var(--mf-ease)`
  }
  const bar = {
    role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(at * 100), 'data-style': kind
  } as const

  if (kind === 'saber') {
    const core = Math.max(thick, 3)
    const hilt = core * 2 + 3
    return (
      <span {...bar} ref={self} data-charged={at >= CHARGE_FROM ? '' : undefined} className={`pb-saber relative flex cursor-pointer items-center ${className}`}
        style={{ height: edge && !withHilt ? core : hilt, '--blade': blade, '--charge': charge(at) } as CSSProperties}
        // Its hum and glow on a press, never on a pointer only passing (the owner, 7 Dec: "makes a sound when hovered over,
        // it should only be when clicked").
        onClick={(event) => touched(event.currentTarget, !as)}>
        {(!edge || withHilt) && <Hilt height={hilt} />}
        <span aria-hidden className="relative h-full flex-1">
          {/* Unlit, the rest of the way: a faint line to say where it ends. */}
          <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 rounded-full bg-foreground/[0.12]" />
          {/* The blade slides out of the hilt; its glow spills past, faded out under the emitter. */}
          <span className="absolute -inset-y-2 -left-2 -right-2 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8px)]">
            <span className="pb-blade absolute top-1/2 left-2 w-[calc(100%-1rem)] -translate-y-1/2 rounded-full" style={{ height: core }}>
              {/* Put away, a little further in, so not even its glow shows at the emitter. */}
              <span data-bar-fill className="block h-full w-full rounded-full" style={{ ...move, transform: `translateX(calc(${(shown - 1) * 100}% - ${(1 - shown) * 16}px))` }}>
                {/* The light it gives off, wider and softer than the core's own glow, with the hum's quick flicker. */}
                <span className="pb-bloom absolute inset-0 rounded-full" />
                <span className="pb-core block h-full w-full rounded-full" />
              </span>
            </span>
            <span className="pb-flash pointer-events-none absolute top-1/2 left-1 rounded-full opacity-0" style={{ width: core * 4, height: core * 4, marginLeft: -core }} />
          </span>
          {/* The light it casts back on the hilt's emitter, there while the blade is out. */}
          {(!edge || withHilt) && <span className="pb-spill pointer-events-none absolute top-1/2 -left-[7px] z-20 -translate-y-1/2 rounded-full transition-opacity duration-300" style={{ width: hilt + 2, height: hilt + 2, opacity: shown > 0 ? 1 : 0 }} />}
        </span>
      </span>
    )
  }

  if (kind === 'dino' && edge) {
    // No room to run: its faint horizon, the way so far drawn over it in ink.
    return (
      <span {...bar} ref={self} className={`pb-dino relative block h-[1.5px] overflow-hidden text-foreground ${className}`}>
        <span aria-hidden className="absolute inset-0 bg-current opacity-30" />
        <span aria-hidden className="absolute inset-0 origin-left bg-current opacity-55" style={{ ...move, transform: `scaleX(${shown})` }} />
      </span>
    )
  }

  if (kind === 'dino') {
    const done = seated
    return (
      // Seated, the ground and the cacti stop where they are, by a rule (main.css), the cacti fading: taken away, they leapt
      // back to the lap's start. Paused from here instead, the window's own pause (unlooked at) no longer reached them.
      // As tall as what it draws, so it stands in the middle of whatever holds it: from the ground's foot (2px less one
      // dot) to the flag's top (2px and 12 dots), the same space above and below. A fixed 22px fitted only Retina's 1.5px
      // dots; on a 1x screen the drawing sat 3px low in its box (Settings' Dino run tile).
      <span {...bar} ref={self} data-seated={done ? '' : undefined} className={`pb-dino relative block overflow-x-clip text-foreground ${className}`} style={{ height: 'calc(4px + var(--pu) * 11)' }}>
        {/* The ground: a faint horizon, and on it and under it an uneven scatter of stones and ruts sliding by while it
            runs (an even row of dots sliding by looked still), the run so far drawn over them. */}
        <span aria-hidden className="absolute inset-x-0 overflow-hidden" style={{ bottom: 'calc(2px - var(--pu))', height: pu(2) }}>
          <span className="absolute inset-x-0 top-0 bg-current opacity-20" style={{ height: pu(1) }} />
          <span className="pb-ground pb-scroll absolute inset-y-0 left-0 -right-28" />
        </span>
        {/* Its way ends where it sits, beside the flag, running or not: a way that shortened as it arrived put it 10px back in one frame. */}
        <span aria-hidden data-bar-fill className="absolute inset-y-0 left-0 right-[34px]" style={{ ...move, transform: `translateX(${shown * 100}%)` }}>
          <span className="absolute bottom-[2px] w-[200vw] right-[calc(100%-12px)] bg-current opacity-55" style={{ height: pu(1) }} />
          {/* The cacti come in from the right at one speed, pass under the
              dinosaur as it hops, and fade a little way behind it. */}
          <span className={`absolute inset-y-0 -left-10 w-[200vw] [mask-image:linear-gradient(to_right,transparent,black_28px)] transition-opacity duration-300 ease-(--mf-ease) ${done ? 'opacity-0' : ''}`}>
            <span className="pb-scroll absolute inset-0">
              {[-1, 0, 1, 2, 3, 4, 5].map((k) => <Cactus key={k} at={40 + 8 + k * 112} />)}
            </span>
          </span>
          <span className="pb-runner absolute bottom-0 left-0 block h-full w-6">{!done && <Dust />}<Dino done={done} /></span>
        </span>
        {done && <Flag />}
      </span>
    )
  }

  // The plain line is the Goals page's line wherever it is drawn: its weight, its ink, its track.
  const line = kind === 'line'
  const height = line ? 1 : thick
  const paint = line ? ink : fill
  // Begun is seen to have begun: a goal 2% of its way through drew one dot of a hairline, as if the line were empty.
  const along = shown > 0 && shown < 1 ? `max(${(shown - 1) * 100}%, 4px - 100%)` : `${(shown - 1) * 100}%`
  return (
    <span {...bar} ref={self} data-charged={at >= CHARGE_FROM ? '' : undefined} className={`pb-plain relative block ${square ? '' : 'rounded-full'} ${className}`} style={{ height, background: line ? LINE_TRACK : track, '--pb-glow': paint } as CSSProperties}>
      {/* Cut here rather than on the bar, so the full glow (::after) can spill past its edge. */}
      <span className={`absolute inset-0 block overflow-hidden ${square ? '' : 'rounded-full'}`}>
        <span data-bar-fill className={`absolute inset-0 ${square ? '' : 'rounded-full'}`} style={{ ...move, background: paint, transform: `translateX(${along})` }}>
          {/* Nearly there, the leading end brightens: nothing below 90%, its brightest at full. */}
          {!line && <span aria-hidden className={`pb-cap absolute inset-y-0 right-0 w-1.5 bg-foreground transition-opacity duration-500 ${square ? '' : 'rounded-full'}`} style={{ opacity: 0.55 * charge(at) }} />}
        </span>
      </span>
    </span>
  )
}

/** A small hilt, drawn rather than rendered: pommel, ridged grip, a button, the emitter. */
function Hilt({ height }: { height: number }): React.JSX.Element {
  const id = useId()
  return (
    <svg aria-hidden viewBox="0 0 24 10" height={height} width={(height * 24) / 10} className="relative z-10 -mr-px shrink-0 overflow-visible">
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4e6ea" />
          <stop offset="0.45" stopColor="#a7acb4" />
          <stop offset="1" stopColor="#5c6169" />
        </linearGradient>
      </defs>
      <g stroke="#2a2c31" strokeWidth="0.5" strokeLinejoin="round">
        {/* Pommel, grip, shroud, emitter: a touch uneven, as drawn. */}
        <path d="M0.6 3.1Q0.4 2.4 1.3 2.3L3.2 2.4 3.1 7.7 1.2 7.6Q0.5 7.5 0.6 6.9Z" fill="#45484f" />
        <path d="M3.1 2.6L12.4 2.5 12.5 7.4 3.1 7.5Z" fill={`url(#${id}m)`} />
        <path d="M12.4 1.6L19.6 1.4 19.8 8.6 12.5 8.4Z" fill={`url(#${id}m)`} />
        <path d="M19.7 2.6L23.4 2.4Q23.7 5 23.4 7.6L19.7 7.5Z" fill="#3a3d43" />
      </g>
      <g fill="#2a2c31">
        <rect x="4.6" y="2.6" width="0.9" height="4.8" />
        <rect x="6.6" y="2.6" width="0.9" height="4.8" />
        <rect x="8.6" y="2.6" width="0.9" height="4.8" />
        <rect x="13.6" y="5.6" width="5" height="0.8" opacity="0.55" />
      </g>
      <rect x="15.2" y="2.6" width="2" height="1.7" rx="0.5" fill="#d44a3a" stroke="#2a2c31" strokeWidth="0.4" />
    </svg>
  )
}

// The dinosaur, Haligtree's own: a small long-necked sauropod in the ink of
// the page, with a red scarf. Drawn on a 16 by 12 grid, one grid pixel `--pu`
// (main.css): 1.5px on a Retina screen (3 device pixels), 1px on a 1x one,
// so every pixel is whole and none is blurred; it only ever moves by whole
// grid pixels too. Its cactus, flag and dust are drawn on the same grid.
const BODY = [
  '...........###..',
  '..........##.##.',
  '..........######',
  '..........###...',
  '................',
  '..........##....',
  '.....######.....',
  '...#########....',
  '.###########....',
  '#...########....'
]
const SIT = ['..##########....', '................']
const SCARF = ['', '', '', '', '..........####..', '.........#......']
const SCARF_A = ['', '', '', '', '........##......', '']
const SCARF_B = ['', '', '', '........#.......', '.........#......', '']

/**
 * Its run, a real cycle of four poses on the ground and one in the air, each a frame of one strip: reaching (legs
 * apart, the near foot down), passing (the body a pixel up, the back leg swinging through), reaching with the other
 * pair, passing again; in the air the legs tucked. The scarf streams back between two shapes in step with the feet.
 * `lift` raises the body a pixel on the passing poses; their legs are then a pixel longer to stay on the ground.
 */
const POSES: { legs: string[]; lift: 0 | 1; scarf: string[] }[] = [
  { legs: ['....##...##.....', '...##.....##....'], lift: 0, scarf: SCARF_A },
  { legs: ['....##...##.....', '.....##..##.....', '.........##.....'], lift: 1, scarf: SCARF_B },
  { legs: ['....##...##.....', '.....##.##......'], lift: 0, scarf: SCARF_A },
  { legs: ['....##...##.....', '....##....##....', '....##..........'], lift: 1, scarf: SCARF_B },
  { legs: ['.....##.##......', '.....##.##......'], lift: 0, scarf: SCARF_B }
]
/** The strip is one frame taller than the dinosaur, for the passing poses' lift. */
const FRAME_H = 13

/** A grid's filled cells as one path, row by row, `left` and `top` in grid pixels. */
const cells = (rows: string[], top = 0, left = 0): string =>
  rows.flatMap((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${left + (run.index ?? 0)} ${y + top}h${run[0].length}v1h-${run[0].length}z`)).join('')

export const STRIP_INK = POSES.map((pose, i) => cells(BODY, 1 - pose.lift, i * 16) + cells(pose.legs, 11 - pose.lift, i * 16)).join('')
export const STRIP_SCARF = POSES.map((pose, i) => cells(SCARF, 1 - pose.lift, i * 16) + cells(pose.scarf, 1 - pose.lift, i * 16)).join('')
export const SAT_INK = cells(BODY.slice(0, 9), 2) + cells(SIT, 11)
export const SAT_SCARF = cells(SCARF, 2) + cells(SCARF_A, 2)

/** A length in grid pixels. */
const pu = (n: number): string => `calc(var(--pu) * ${n})`

function Dino({ done }: { done: boolean }): React.JSX.Element {
  // One element hops, running or seated, so its hop, let finish on landing (landRun), is never started afresh by sitting.
  return (
    <span className="pb-hop absolute left-0 block overflow-hidden" style={{ bottom: 'calc(2px + var(--pu))', width: pu(16), height: pu(FRAME_H) }}>
      {done ? (
        // Seated: one still drawing, sat down on the ground.
        <svg viewBox="0 0 16 12" shapeRendering="crispEdges" className="absolute bottom-0 left-0" style={{ width: pu(16), height: pu(12) }}>
          <path d={SAT_INK} fill="currentColor" />
          <path d={SAT_SCARF} fill="var(--tt-color-text-red)" />
        </svg>
      ) : (
        // Running: a window one frame wide over the strip, which steps along it by whole frames (main.css, pb-run).
        <svg viewBox={`0 0 ${16 * POSES.length} ${FRAME_H}`} shapeRendering="crispEdges" className="pb-run absolute top-0 left-0" style={{ width: pu(16 * POSES.length), height: pu(FRAME_H) }}>
          <path d={STRIP_INK} fill="currentColor" />
          <path d={STRIP_SCARF} fill="var(--tt-color-text-red)" />
        </svg>
      )}
    </span>
  )
}

/** The dust its feet kick up behind it: a puff at each push-off, the biggest on landing, drifting back and gone. */
function Dust(): React.JSX.Element {
  return (
    <svg aria-hidden viewBox="0 0 4 2" shapeRendering="crispEdges" className="pb-dust absolute opacity-0" style={{ left: pu(-1), bottom: 'calc(2px + var(--pu))', width: pu(4), height: pu(2) }}>
      <path d="M1 0h1v1h-1zM0 1h1v1h-1zM2 1h1v1h-1z" fill="currentColor" />
    </svg>
  )
}

/** A cactus ahead, arms up, on the dinosaur's grid. */
function Cactus({ at }: { at: number }): React.JSX.Element {
  return (
    <svg viewBox="0 0 5 6" shapeRendering="crispEdges" className="absolute opacity-50" style={{ left: at, bottom: 'calc(2px + var(--pu))', width: pu(5), height: pu(6) }}>
      <path d={cells(['..#..', '#.#..', '#.#.#', '###.#', '..###', '..#..'])} fill="currentColor" />
    </svg>
  )
}

/** At the end, a pennant in the ground. */
function Flag(): React.JSX.Element {
  return (
    <svg aria-hidden viewBox="0 0 6 12" shapeRendering="crispEdges" className="absolute right-0 bottom-[2px] animate-in fade-in duration-300" style={{ width: pu(6), height: pu(12) }}>
      <path d="M1 0h1v12h-1z" fill="currentColor" />
      <path d="M2 0h4v1h-1v1h1v1h-4z" fill="var(--tt-color-text-red)" />
    </svg>
  )
}
