import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { animate, motion, useMotionValue } from 'motion/react'
import { Bold, Gem as GemLine, Italic, SquareStack } from 'lucide-react'
import { Toolbar, ToolbarGroup, ToolbarSeparator } from '@/components/tiptap-ui-primitive/toolbar'
import { EASE } from '@/lib/motion'
import { seeded } from '@/lib/typing'
import { TagChip } from './tag-icon'
import type { PageProps, PageWords } from './welcome-page'

/** Page 2 of the welcome: a page written out, its best line kept as a gem, a question asked of it and made a card. */
export const WORDS: PageWords = { kicker: 'Writing', title: 'Write it out.', line: 'Give a thought room as a page. Keep its best line as a gem, and ask it a question.' }

// --- shared with page 3 (welcome-back.tsx) -------------------------------------------

/** One round of a page's demo, in ms: it plays, holds its finished frame, lets go at LEAVE, and starts again. */
export const ROUND = 14000
export const LEAVE = 13200
/** The moment a still page rests on: everything done, nothing let go yet. */
const REST = 13000

/**
 * Where a page's demo is in its round: the last of `beats` (ms from the round's start) that has passed, -1 before the
 * first. Everything on the page is read from it, so a frame is the same however it was reached. Still, it rests on the
 * finished frame and never plays.
 */
export function useRound(still: boolean, beats: readonly number[]): number {
  const [t, setT] = useState(-1)
  useEffect(() => {
    if (still) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const round = (): void => {
      setT(-1)
      timers = [...[...beats, LEAVE].map((at) => setTimeout(() => setT(at), at)), setTimeout(round, ROUND)]
    }
    round()
    return () => timers.forEach(clearTimeout)
  }, [still, beats])
  return still ? REST : t
}

/** Within [from, to) of the round; to the round's letting go when no end is given. */
export const during = (t: number, from: number, to = LEAVE): boolean => t >= from && t < to

/** Where the hand goes next: a spot on an element (x and y as parts of its box), how long it takes, and its shape there. */
export type Aim = { key: string; at: RefObject<HTMLElement | null>; x: number; y: number; ms: number; /** The text beam once it lands (over words), else the arrow. */ beam?: boolean; /** A drag across words: steady, in step with the selection growing under it. */ drag?: boolean }

/**
 * The demo's pointer, drawn as macOS draws it: the arrow while it travels and over buttons, the text beam over words.
 * It comes in from the lower right, goes from aim to aim (across and down on two curves, so the path bows as a wrist's
 * does), dips as it presses, and fades where it is when there is no aim. Only transform and opacity move.
 */
export function Hand({ root, aim, press }: { root: RefObject<HTMLElement | null>; aim: Aim | null; press: boolean }): React.JSX.Element {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const [beam, setBeam] = useState(false)
  // Out of sight since its last aim: it comes in afresh from the lower right.
  const away = useRef(true)
  useLayoutEffect(() => {
    const base = root.current
    const el = aim?.at.current
    if (!aim || !base || !el) return void (away.current = true)
    const box = base.getBoundingClientRect()
    // Read in the page's own pixels, whatever the frame has scaled it by.
    const scale = box.width / (base.offsetWidth || box.width) || 1
    const spot = el.getBoundingClientRect()
    if (away.current) {
      x.jump(base.offsetWidth * 0.8)
      y.jump(base.offsetHeight * 0.95)
      away.current = false
    }
    setBeam(!!aim.drag)
    const time = aim.ms / 1000
    const across = animate(x, (spot.left + spot.width * aim.x - box.left) / scale, { duration: time, ease: aim.drag ? EASE : [0.3, 0, 0.2, 1] })
    const down = animate(y, (spot.top + spot.height * aim.y - box.top) / scale, { duration: time, ease: EASE, onComplete: () => setBeam(!!aim.beam) })
    return () => (across.stop(), down.stop())
  }, [aim?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div aria-hidden className="pointer-events-none absolute top-0 left-0 z-40" style={{ x, y, filter: 'drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.35))' }}
      initial={{ opacity: 0 }} animate={{ opacity: aim ? 1 : 0 }} transition={{ duration: 0.45, ease: EASE }}>
      <motion.div initial={false} animate={{ scale: press ? 0.88 : 1 }} transition={{ duration: 0.08, ease: EASE }} style={{ transformOrigin: '0 0' }}>
        {/* The arrow: its tip is the spot. */}
        <svg width="20" height="28" viewBox="0 0 20 28" className="absolute -top-[1.5px] -left-[1.5px] transition-opacity duration-100" style={{ opacity: beam ? 0 : 1 }}>
          <path d="M1.5 1.5 L1.5 21.6 L6.4 16.9 L9.7 24.7 L13 23.3 L9.8 15.8 L16.4 15.8 Z" fill="#000" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        {/* The text beam: its middle is the spot. */}
        <svg width="12" height="24" viewBox="0 0 12 24" className="absolute -top-[12px] -left-[6px] transition-opacity duration-100" style={{ opacity: beam ? 1 : 0 }}>
          {([['#fff', 3.2], ['#000', 1.3]] as const).map(([ink, width]) => (
            <path key={ink} d="M2.5 2 C4.3 2 5.4 2.6 6 3.8 C6.6 2.6 7.7 2 9.5 2 M6 3.8 V20.2 M2.5 22 C4.3 22 5.4 21.4 6 20.2 C6.6 21.4 7.7 22 9.5 22 M4 12 H8" fill="none" stroke={ink} strokeWidth={width} strokeLinecap="round" />
          ))}
        </svg>
      </motion.div>
    </motion.div>
  )
}

/** Something on the page that rises in a moment after the header, on its own delay. */
export function Rise({ still, delay, className = '', children }: { still: boolean; delay: number; className?: string; children: ReactNode }): React.JSX.Element {
  return (
    <motion.div className={className} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay, ease: EASE }}>
      {children}
    </motion.div>
  )
}

/** Shown from a beat of the round, fading and rising a little in; let go with the round. */
export function Appear({ on, className = '', rise = 6, children }: { on: boolean; className?: string; rise?: number; children: ReactNode }): React.JSX.Element {
  return (
    <motion.div className={className} initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: rise }} transition={{ duration: on ? 0.4 : 0.5, ease: EASE }}>
      {children}
    </motion.div>
  )
}

// --- page 2 ------------------------------------------------------------------------------

const GEM_WORDS = 'A name would make him a person'
const QUESTION = 'Why does Victor refuse to name him?'
/** When each letter of the question is typed: an uneven hand, a breath before each word, the same every round. */
const TYPED = (() => {
  const random = seeded(7)
  let at = 4400
  return [...QUESTION].map((letter) => (at += 40 + random() * 30 + (letter === ' ' ? 80 : 0)))
})()
/** One round: pick a line and keep it as a gem; write a question and make it a card; hold; let go. */
const BEATS = [0, 600, 1800, 2100, 2800, 3200, 3300, 3400, 3600, 4000, ...TYPED, 6900, 7200, 7300, 8150, 8350, 8850, 9200, 9300, 9400, 9600]
const DRAG = { first: 1000, second: 700 }

export function WritePage({ still }: PageProps): React.JSX.Element {
  const t = useRound(still, BEATS)
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const asked = useRef<HTMLSpanElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLButtonElement>(null)
  const typed = TYPED.filter((at) => at <= t).length
  const aim: Aim | null =
    during(t, 0, 600) ? { key: 'reach', at: line, x: 0, y: 0.56, ms: 600, beam: true }
    : during(t, 600, 2100) ? { key: 'drag', at: line, x: 1, y: 0.56, ms: DRAG.first, beam: true, drag: true }
    : during(t, 2100, 3600) ? { key: 'keep', at: keep, x: 0.55, y: 0.6, ms: 650 }
    : during(t, 6900, 7300) ? { key: 'reach again', at: asked, x: 0, y: 0.56, ms: 400, beam: true }
    : during(t, 7300, 8350) ? { key: 'drag again', at: asked, x: 1, y: 0.56, ms: DRAG.second, beam: true, drag: true }
    : during(t, 8350, 9600) ? { key: 'card', at: card, x: 0.55, y: 0.6, ms: 450 }
    : null
  return (
    <div ref={root} data-welcome-page="write" data-welcome-p23="" className="relative grid h-full w-full grid-cols-[minmax(0,660fr)_minmax(0,356fr)] grid-rows-[minmax(0,1fr)] items-start gap-9">
      <Rise still={still} delay={0.12} className="h-[min(25rem,100%)]">
        {/* The note page, as the editor draws it: the title in the heading face, its source and tag under it, then the words. */}
        {/* Not clipped: the selection bar floats over the page's edge as the editor's does, never cut by it. */}
        <article data-welcome-island className="h-full px-[38px] py-[30px]">
          <h2 className="font-heading text-[1.875rem] leading-[1.2] font-semibold tracking-[-0.012em] text-foreground [font-variation-settings:'SOFT'_50,'WONK'_1]">Why Victor never names the creature</h2>
          <p className="mt-2 flex items-center gap-1.5 text-control text-muted-foreground">Frankenstein, chapters 10 to 16 <TagChip tag="frankenstein" className="pr-2 text-meta" /></p>
          <div className="mt-4 flex flex-col gap-2.5 text-[1rem] leading-[1.65] text-foreground">
            <p>He calls him the wretch, the demon, the fiend. Never a name, not once in the whole book.</p>
            <p>
              He asks Victor for one thing, a companion.{' '}
              <Picked at={line} words={GEM_WORDS} picking={during(t, 600, 3300)} ms={DRAG.first} kept={during(t, 3200)}
                bar={<Bar keep={keep} card={card} on={during(t, 1800, 3450)} hot="keep" pressed={during(t, 2800, 3200)} />} />
              , and Victor cannot bear to have made one.
              {/* What the line became, at the end of its paragraph, as the mock-up sets it: by the words it took the room
                  of an unseen mark, which left a gap before the comma. */}
              <Mark on={during(t, 3300)} kind="gem" />
            </p>
            <p className="rounded-[9px] bg-accent px-3 py-2"><b className="font-semibold">My take:</b> you can disown a thing. You cannot disown a son.</p>
            <motion.p initial={false} animate={{ opacity: t >= LEAVE ? 0 : 1 }} transition={{ duration: 0.5, ease: EASE }} className="min-h-[1.65em]">
              <Picked at={asked} words={QUESTION.slice(0, typed)} picking={during(t, 7300, 9300)} ms={DRAG.second}
                bar={<Bar keep={keep} card={card} on={during(t, 8150, 9450)} hot="card" pressed={during(t, 8850, 9200)} />} />
              {/* The caret, in the brand's colour as every caret in the app, blinking while it waits. */}
              {during(t, 4000, 7200) && <span aria-hidden data-welcome-caret className="ml-px inline-block h-[1.2em] w-[1.5px] translate-y-[0.2em] bg-(--tt-brand-color-400)" />}
              <Mark on={during(t, 9300)} kind="card" />
            </motion.p>
          </div>
        </article>
      </Rise>
      <div className="flex flex-col">
        <Rise still={still} delay={0.2}><h3 className="mb-2.5 text-meta font-semibold text-muted-foreground">Kept from this page</h3></Rise>
        <div className="flex flex-col gap-3">
          <Appear on={during(t, 3400)} rise={10}><Kept kind="gem" words={`“${GEM_WORDS}”`} back="It comes back in the Feed." /></Appear>
          <Appear on={during(t, 9400)} rise={10}><Kept kind="card" words={QUESTION} back="It comes back in Review, until you know it." /></Appear>
        </div>
      </div>
      {!still && <Hand root={root} aim={aim} press={during(t, 2800, 3200) || during(t, 8850, 9200)} />}
    </div>
  )
}

/**
 * Words in the note being picked and kept. The selection grows from the first letter as the hand drags (scaled from
 * the left, in step with it), the selection bar comes over the words, and once kept the words wear the editor's kept
 * wash (haligtree-editor.scss .mf-kept) with the kind's mark at their end (extensions/kept.ts).
 */
function Picked({ at, words, picking, ms, kept = false, bar }: { at: RefObject<HTMLSpanElement | null>; words: string; picking: boolean; ms: number; kept?: boolean; bar: ReactNode }): React.JSX.Element {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {bar}
      <span ref={at} data-kept-words={kept ? 'on' : ''} className="relative isolate">
        <motion.span aria-hidden className="absolute inset-y-0 -right-px -left-px -z-10 origin-left rounded-[2px] bg-[color-mix(in_srgb,var(--tt-brand-color-400)_30%,transparent)]"
          initial={false} animate={{ scaleX: picking ? 1 : 0, opacity: picking ? 1 : 0 }}
          transition={picking ? { scaleX: { duration: ms / 1000, ease: EASE }, opacity: { duration: 0 } } : { duration: 0.15, ease: EASE }} />
        {words}
      </span>
    </span>
  )
}

/** What words kept became, a small chip at the end of their paragraph (the mock-up's), popping in once as the editor's mark does. */
function Mark({ on, kind }: { on: boolean; kind: 'gem' | 'card' }): React.JSX.Element {
  const Icon = kind === 'gem' ? GemLine : SquareStack
  return (
    <motion.span aria-hidden data-kept-mark={kind} className="ml-1.5 inline-flex translate-y-[-0.05em] items-center gap-1 rounded-full border border-current/30 bg-current/[0.08] px-1.5 align-middle text-meta leading-[1.45] whitespace-nowrap"
      initial={false} animate={on ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }} transition={{ duration: 0.36, ease: EASE }}>
      <Icon className="size-3" />{kind === 'gem' ? 'Gem' : 'Card'}
    </motion.span>
  )
}

/** The selection bar over picked words, drawn as the editor's floating bar is, with its two keeps last. */
function Bar({ keep, card, on, hot, pressed }: { keep: RefObject<HTMLButtonElement | null>; card: RefObject<HTMLButtonElement | null>; on: boolean; hot: 'keep' | 'card'; pressed: boolean }): React.JSX.Element {
  const button = (lit: boolean): string => `${BUTTON} ${lit ? 'bg-accent text-foreground' : ''} ${lit && pressed ? 'scale-[0.97]' : ''}`
  return (
    <motion.span aria-hidden className="pointer-events-none absolute bottom-full -left-1.5 z-30 mb-2 block" initial={false}
      animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 }} transition={{ duration: on ? 0.25 : 0.2, ease: EASE }}>
      <Toolbar variant="floating" tabIndex={-1}>
        <ToolbarGroup>
          <span className={`${BUTTON} w-8 justify-center`}><Bold /></span>
          <span className={`${BUTTON} w-8 justify-center`}><Italic /></span>
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          <button ref={hot === 'keep' ? keep : undefined} type="button" tabIndex={-1} className={button(hot === 'keep')}><GemLine /> Keep as gem</button>
          <button ref={hot === 'card' ? card : undefined} type="button" tabIndex={-1} className={button(hot === 'card')}><SquareStack /> Make a card</button>
        </ToolbarGroup>
      </Toolbar>
    </motion.span>
  )
}
/** The selection bar's buttons, as selection-actions.tsx draws them. */
const BUTTON = 'flex h-8 items-center gap-1.5 rounded-md px-2 text-control text-muted-foreground transition-[background-color,color,scale] duration-150 [&_svg]:size-4'

/** One thing kept from the page: what it became, its words, and where it comes back. */
function Kept({ kind, words, back }: { kind: 'gem' | 'card'; words: string; back: string }): React.JSX.Element {
  const Icon = kind === 'gem' ? GemLine : SquareStack
  return (
    <div data-welcome-island data-welcome-kept={kind} className="px-[15px] py-[13px]">
      <p className="flex items-start gap-1.5 text-meta font-semibold text-(--mf-muted-strong)"><Icon className="mt-px size-3.5 shrink-0" style={kind === 'gem' ? { color: 'var(--tt-color-text-purple)' } : undefined} />{kind === 'gem' ? 'A gem' : 'A card'}</p>
      <p className="mt-1.5 text-body leading-snug text-foreground">{words}</p>
      <p className="mt-1.5 text-meta text-muted-foreground">{back}</p>
    </div>
  )
}
