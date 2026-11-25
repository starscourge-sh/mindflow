import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { createPortal } from 'react-dom'
import { useCornerDock, useLayerOpen } from '@/lib/layer-watch'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useSurface } from '@/lib/use-alive'
import { call, useLive, haligtree, type Settings } from '@/lib/haligtree'
import { useHas } from '@/lib/needs'
import { useShelf } from '@/lib/books'
import type { Voice, WrapPage } from '../../../../main/wrap-lines'
import type { WrapBook } from '../../../../main/wrap-book'
import { Button } from '@/components/ui/button'
import { X } from '@/components/ui/icons'
import { Arrive, DropCap, Drawing, Hand, Ornament, Roll } from './wrap-art'
import { DESK, PAINTINGS, PAPER, RIBBON, TYPE, WASH, nextSeed, pick, seeded, type Painting } from './wrap-look'
import { clothOf } from './book-box'
import { Tip, refuse, sayNow, toast } from './ui'
import { dayjs, dayKey, num, plural } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'
import { pictureOfElement } from '@/lib/offscreen-picture'

/**
 * A week, a month or a year of your book, wrapped: the book itself, opened and read a spread at a time. Its cloth cover
 * with a painting cut into it, a title page, then the lines you kept copied out by hand, a thought of yours beside the
 * passage that sparked it, what you read from, an index of your themes, the span in figures, the journal's own pages,
 * and the line of the span before the back cover closes. Every number is counted from your own book, on this Mac.
 * The page turn is the cut; a silk ribbon hangs from the spine through every spread. ← → turn, Esc closes.
 *
 * It comes to you: once a month ends, the first open after the 1st offers "Your October, wrapped" (WrapOffer), the
 * Sunday digest opens the week's, and Stats opens the year's.
 */

/** "month:2026-10", "week:2026-10-12" or "year:2026". */
export const openWrap = (id: string): void => void window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: id }))
/** The month to wrap now: the one before until the 7th, as the recap reads it. */
export const monthToWrap = (): string => `month:${(dayjs().date() < 7 ? dayjs().subtract(1, 'month') : dayjs()).format('YYYY-MM')}`
/** The year to wrap now: the one before until 7 January. */
export const yearToWrap = (): string => `year:${(dayjs().month() === 0 && dayjs().date() < 7 ? dayjs().subtract(1, 'year') : dayjs()).format('YYYY')}`

type Period = 'week' | 'month' | 'year'
type Span = { period: Period; from: string; to: string }
const spanOf = (id: string): Span => {
  const [period, at] = id.split(':') as [Period, string]
  const from = dayjs(period === 'month' ? `${at}-01` : period === 'year' ? `${at}-01-01` : at).startOf(period)
  return { period, from: dayKey(from), to: dayKey(from.endOf(period)) }
}

/** What the book is made of: the span, its counts, and what main read from the book (main/wrap-book.ts). */
type Facts = WrapBook & {
  period: Period; from: string; to: string
  /** "November", "November 2025", "2026" or "the week of 16 November". */
  name: string
  /** Things caught in it (the Inbox's own count), and in the span before, for the title page's line. */
  captures: number; before: number
  /** Days in the span so far: a month still running counts to today. */
  days: number
  /** Too little for a book: one honest spread in its stead, saying what there is. */
  thin: boolean
}

async function factsOf({ period, from, to }: Span): Promise<Facts> {
  const since = dayjs(from).startOf('day').toISOString()
  const prior = dayjs(from).subtract(1, period).startOf(period).toISOString()
  const [recap, before, book] = await Promise.all([haligtree.recap(period, since), haligtree.recap(period, prior), call<WrapBook>('wrap:book', from, to)])
  const end = dayKey() < to ? dayKey() : to
  const facts = {
    ...book, period, from, to, captures: recap.captures, before: before.captures,
    name: period === 'year' ? dayjs(from).format('YYYY') : period === 'month' ? dayjs(from).format(dayjs(from).isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY') : `the week of ${dayjs(from).format('D MMMM')}`,
    days: Math.max(1, dayjs(end).diff(dayjs(from), 'day') + 1),
    thin: false
  }
  return { ...facts, thin: !enough(facts) }
}

/** Enough for a book: three or more things caught, gems kept or journal days. A week of one page is not one. */
const enough = (f: Pick<Facts, 'captures' | 'kept' | 'journal'>): boolean => f.captures + f.kept + f.journal.days >= 3
/** Whether a span ("week:2026-11-16", "month:2026-10") has enough to wrap: Home and the month's offer ask before offering it. */
export const worthWrapping = (id: string): Promise<boolean> => factsOf(spanOf(id)).then((f) => !f.thin, () => false)

/** `worst`: worst-case facts laid over the real ones, taken only under test (break-ui). */
type Ask = { id: string; worst?: Partial<Facts> }

/** The book, over the window, when asked for (openWrap). */
export function WrapSheet(): React.JSX.Element | null {
  const [ask, setAsk] = useState<(Ask & { seed: number; n: number }) | null>(null)
  useEffect(() => {
    let n = 0
    const listen = (event: Event): void => {
      const detail = (event as CustomEvent<string | Ask>).detail
      const one = typeof detail === 'string' ? { id: detail } : detail
      chime('slide')
      setAsk({ ...one, seed: nextSeed(), n: ++n })
    }
    window.addEventListener('haligtree:wrap', listen)
    return () => window.removeEventListener('haligtree:wrap', listen)
  }, [])
  return <AnimatePresence>{ask && <Story key={`${ask.id}:${ask.n}`} id={ask.id} seed={ask.seed} worst={window.api.quiet ? ask.worst : undefined} onClose={() => (chime('fold'), setAsk(null))} />}</AnimatePresence>
}

/** The window's size, as the book is laid out for it. */
const useViewport = (): { w: number; h: number } => {
  const read = useSyncExternalStore((on) => (window.addEventListener('resize', on), () => window.removeEventListener('resize', on)), () => `${window.innerWidth}x${window.innerHeight}`)
  const [w, h] = read.split('x').map(Number)
  return { w, h }
}

/** A page of the book: drawn with `play` when it has just come into view, `at` seconds into its turn. */
type PageFn = (play: boolean, at: number) => ReactNode
type Spread = { kind: string; label: string; left: PageFn; right: PageFn }
/** What a book open at a spread says it is, by kind: for the counter's tip and for screen readers. */
type Look = { cover: Painting; plate: Painting; sun: string; cloth: string; bookName: string }

/** One page turn, by the pointer: the leaf lifts slowly, crosses fast and lays down soft. */
const TURN = { duration: 0.9, ease: [0.55, 0.02, 0.22, 1] as const }

function Story({ id, seed, worst, onClose }: { id: string; seed: number; worst?: Partial<Facts>; onClose: () => void }): React.JSX.Element {
  const span = spanOf(id)
  const [read, setRead] = useState<Facts | null>(null)
  useEffect(() => void factsOf(span).then(setRead), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const facts = useMemo(() => (read && worst ? { ...read, ...worst } : read), [read, worst])
  const shelf = useShelf()
  const surface = useSurface()
  const desk = DESK[surface]
  const look = useMemo<Look>(() => {
    const rand = seeded(seed)
    const cover = pick(rand, PAINTINGS)
    const plate = pick(rand, PAINTINGS.filter((one) => one !== cover))
    return { cover, plate, sun: pick(rand, [WASH.ochre, WASH.rose, WASH.madder]), cloth: clothOf(shelf?.color ?? 'red'), bookName: shelf?.name ?? APP_NAME }
  }, [seed, shelf?.color, shelf?.name])

  // On a Mac with Apple Intelligence, the title page's one line (how the span went against the last) said again in the
  // book's voice (main/wrap-lines.ts); without it, the plain statement. Never a number: the pages say those.
  const ai = useHas('ai') && !worst
  const epigraph = useMemo(() => (facts && facts.period !== 'year' && !facts.thin ? opening(facts) : null), [facts])
  const [voiced, setVoiced] = useState<string | null>(null)
  useEffect(() => {
    if (!ai || !epigraph) return
    let live = true
    void window.api.haligtree<{ leads: Record<string, string> | null } | { error: string }>('ai:wrap', id, [epigraph], false, 'pulp' satisfies Voice)
      .then((said) => live && 'leads' in said && said.leads?.intro && setVoiced(said.leads.intro), () => undefined)
    return () => void (live = false)
  }, [ai, epigraph]) // eslint-disable-line react-hooks/exhaustive-deps

  const spreads = useMemo(() => (facts ? spreadsOf(facts, look, voiced ?? epigraph?.says ?? null) : []), [facts, look, voiced, epigraph])
  // Cover, the spreads' pages, back cover: an even count, two to a leaf.
  // A thin span is one honest spread, the book already open at it: no cover to dress up a span with nothing in it.
  const pages = useMemo<PageFn[]>(() => facts ? [(play, at) => !facts.thin && <Cover f={facts} look={look} play={play} at={at} />, ...spreads.flatMap((one) => [one.left, one.right]), () => !facts.thin && <BackCover f={facts} look={look} />] : [], [facts, look, spreads])
  const last = spreads.length + 1
  const kinds = ['cover', ...spreads.map((one) => one.kind), 'back']
  const labels = ['Cover', ...spreads.map((one) => one.label), 'Back cover']

  const [turned, setAt] = useState(0)
  const at = facts?.thin ? 1 : turned
  // How the book last moved: `n` counts the turns (each replays its pages' arrivals), `keyed` a turn by key (instant).
  const [move, setMove] = useState({ n: 0, keyed: false, dir: 1 })
  const go = (to: number, keyed = false): void => {
    const next = Math.max(0, Math.min(last, to))
    if (next === at || !facts || facts.thin) return
    chime(next === last ? 'wrapped' : at === 0 ? 'riffle' : 'page')
    setMove((was) => ({ n: was.n + 1, keyed, dir: next > at ? 1 : -1 }))
    setAt(next)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement | null)?.closest?.('button')) return
      if (event.key === 'Escape') onClose()
      else if (['ArrowRight', ' ', 'Enter', 'l', 'j', 'PageDown'].includes(event.key)) go(at + 1, true)
      else if (['ArrowLeft', 'h', 'k', 'PageUp'].includes(event.key)) go(at - 1, true)
      else if (event.key === 'Home') go(0, true)
      else if (event.key === 'End') go(last, true)
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // The book's size: a spread three halves as wide as it is tall, as large as the window allows under the counter.
  const view = useViewport()
  const roomy = view.h >= 560 && view.w >= 720
  const w = Math.round(Math.min(view.w * (roomy ? 0.84 : 0.94), (view.h - (roomy ? 150 : 92)) * 1.5, 1240))
  const h = Math.round(w / 1.5)

  // A spread kept as a picture: drawn flat, off to one side, then photographed off screen (lib/offscreen-picture.ts).
  const flat = useRef<HTMLDivElement>(null)
  const [keeping, setKeeping] = useState<'copy' | 'save' | null>(null)
  useEffect(() => {
    if (!keeping || !flat.current || !facts) return
    const save = keeping === 'save'
    void (async () => {
      const png = await pictureOfElement(flat.current!).catch(() => null)
      setKeeping(null)
      if (!png) return refuse('Could not make the picture', 'error')
      const name = `${titleOf(facts)}, ${labels[at].toLowerCase()}.png`
      if (save) return void ((await window.api.savePicture(name, png)) && (chime('saved'), toast('Saved as a picture')))
      if (!(await window.api.copyPicture(png))) return refuse('Could not put the picture on the clipboard', 'error')
      chime('copy')
      toast('Copied as a picture: paste it anywhere')
    })()
  }, [keeping]) // eslint-disable-line react-hooks/exhaustive-deps

  const kind = facts ? kinds[at] : 'loading'
  const quietInk = desk.quiet
  return (
    <motion.div role="dialog" aria-modal aria-label={facts ? titleOf(facts) : 'Wrapped'} data-wrap-story={id} data-wrap-card={kind} data-wrap-at={at}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2, ease: EASE } }} transition={{ duration: 0.3, ease: EASE }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden [-webkit-app-region:no-drag]" style={{ background: desk.ground }}>
      <Tip label="Close  Esc">
        <button type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 z-30 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-opacity hover:opacity-70 active:scale-[0.97]" style={{ color: desk.ink }}><X className="size-4" /></button>
      </Tip>
      {facts && (
        <motion.div className="relative" style={{ width: w, height: h }}
          initial={still() ? false : { opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.18, ease: EASE } }}
          transition={{ type: 'spring', stiffness: 140, damping: 20, mass: 1.1 }}>
          <Book pages={pages} at={at} move={move} w={w} h={h} look={look} onTurn={(dir) => go(at + dir)} />
        </motion.div>
      )}
      {facts && !facts.thin && (
        <div data-wrap-chrome className="relative z-20 flex h-9 items-center gap-3" style={{ width: w, color: desk.ink, marginTop: Math.round(h * 0.075) + 10 }}>
          <span className="min-w-0 flex-1" />
          <Tip label="Back ←"><button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => go(at - 1)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[18px] leading-none transition-opacity hover:opacity-70 active:scale-[0.97] disabled:cursor-default disabled:opacity-25">‹</button></Tip>
          <span data-wrap-count aria-live="polite" aria-label={`${labels[at]}, page ${num(at + 1)} of ${num(last + 1)}`} className="min-w-[5.5em] text-center text-[13px] tabular-nums" style={{ fontFamily: TYPE.serif, color: quietInk }}>{num(at + 1)} / {num(last + 1)}</span>
          <Tip label="Next →"><button type="button" aria-label="Next page" disabled={at === last} onClick={() => go(at + 1)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[18px] leading-none transition-opacity hover:opacity-70 active:scale-[0.97] disabled:cursor-default disabled:opacity-25">›</button></Tip>
          <span className="flex flex-1 shrink-0 justify-end gap-2 whitespace-nowrap" data-wrap-keep>
            {!facts.thin && <>
              <button type="button" data-wrap-copy disabled={!!keeping} onClick={() => setKeeping('copy')} className="h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-medium transition-opacity hover:opacity-80 active:scale-[0.97]" style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${desk.ink} 30%, transparent)` }}>Copy as picture</button>
              <button type="button" data-wrap-save disabled={!!keeping} onClick={() => setKeeping('save')} className="h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-medium transition-opacity hover:opacity-80 active:scale-[0.97]" style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${desk.ink} 30%, transparent)` }}>Save as picture…</button>
            </>}
          </span>
        </div>
      )}
      {facts && keeping && (
        // The picture's own copy of what shows: flat, at rest, drawn where no one sees it.
        <div aria-hidden className="pointer-events-none fixed top-0 left-[-20000px]">
          <div ref={flat} className="relative" style={{ width: at === 0 || at === last ? w / 2 : w, height: h, background: desk.ground }}>
            <FlatSpread pages={pages} at={at} last={last} w={w} h={h} cloth={look.cloth} />
          </div>
        </div>
      )}
    </motion.div>
  )
}

/** "Your November, wrapped", "Your 2026, wrapped", "Your week, wrapped". */
const titleOf = (f: Facts): string => (f.period === 'week' ? 'Your week, wrapped' : `Your ${f.name}, wrapped`)

/** The title page's line against the span before, as the plain statement the model may say again. */
const opening = (f: Facts): WrapPage | null => {
  if (!f.captures && !f.before) return null
  const lean = !f.before ? 'up' : f.captures > f.before * 1.3 ? 'up' : f.captures < f.before * 0.77 ? 'down' : 'same'
  const said = { up: 'more than', down: 'less than', same: 'about as much as' }[lean]
  return { page: 'intro', says: `You caught ${said} last ${f.period}.`, lean, names: [], span: f.period === 'week' ? 'week' : 'month' }
}

/**
 * The book in 3D: every leaf hinged at the spine, the ones turned lying on the left. A leaf turns over its spine with
 * the light across it; the book slides so a closed cover sits in the middle. Only the leaf moving is lifted above the
 * rest. A key turns at once (nothing animates); the pointer turns the page.
 */
function Book({ pages, at, move, w, h, look, onTurn }: { pages: PageFn[]; at: number; move: { n: number; keyed: boolean; dir: number }; w: number; h: number; look: Look; onTurn: (dir: number) => void }): React.JSX.Element {
  const leaves = pages.length / 2
  const quiet = move.keyed || still()
  const last = leaves
  const x = at === 0 ? -w / 4 : at === last ? w / 4 : 0
  // The leaf that moved last rides above every other until the next turn.
  const lifted = move.dir > 0 ? at - 1 : at
  // The board's overhang around the pages, as a hardback's case stands proud of its leaves.
  const o = Math.round(w * 0.011)
  // The ribbon swings a little on each turn and settles, as silk does.
  const swing = useMotionValue(0)
  useEffect(() => {
    if (!move.n || quiet) return
    const run = animate(swing, 0, { type: 'spring', stiffness: 42, damping: 4.5, velocity: move.dir * -70 })
    return () => run.stop()
  }, [move.n]) // eslint-disable-line react-hooks/exhaustive-deps
  const playing = (page: number): { play: boolean; at: number } => {
    const showsAt = page % 2 ? (page + 1) / 2 : page / 2
    if (showsAt !== at || quiet) return { play: false, at: 0 }
    // Revealed by the turn (the page under the leaf): early; the leaf's own face: once it has landed.
    const under = (move.dir > 0) === (page % 2 === 0)
    return { play: true, at: move.n === 0 ? 0.45 : under ? 0.25 : 0.5 }
  }
  return (
    <motion.div data-wrap-book className="absolute inset-0 select-none" style={{ fontSize: w / 64 }}
      initial={false} animate={{ x }} transition={quiet ? { duration: 0 } : { ...TURN, duration: 0.85 }}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        onTurn(at === 0 ? 1 : at === last ? -1 : event.clientX - box.left < box.width / 2 ? -1 : 1)
      }}>
      {/* The page block's edges under the leaves: deeper on the side with more pages. */}
      {at > 1 && <PageEdges side="left" n={Math.min(6, at - 1)} />}
      {at < last - 1 && <PageEdges side="right" n={Math.min(6, last - 1 - at)} />}
      <Ribbon swing={swing} h={h} />
      {Array.from({ length: leaves }, (_, i) => {
        const front = playing(i * 2)
        const back = playing(i * 2 + 1)
        const board = i === 0 || i === leaves - 1
        return (
          <Leaf key={i} turned={at > i} quiet={quiet} z={i === lifted ? leaves * 2 : at > i ? i + 1 : leaves - i} board={board ? (i === 0 ? 'front' : 'back') : null} o={o}
            front={<div key={front.play ? `p${move.n}` : 'rest'} className="contents">{pages[i * 2](front.play, front.at)}</div>}
            back={<div key={back.play ? `p${move.n}` : 'rest'} className="contents">{pages[i * 2 + 1](back.play, back.at)}</div>}
            cloth={look.cloth} />
        )
      })}
    </motion.div>
  )
}

/** One leaf: its front a right-hand page, its back a left-hand one, turned over the spine with light across it. */
function Leaf({ turned, quiet, z, board, o, front, back, cloth }: { turned: boolean; quiet: boolean; z: number; board: 'front' | 'back' | null; o: number; front: ReactNode; back: ReactNode; cloth: string }): React.JSX.Element {
  const turn = useMotionValue(turned ? -180 : 0)
  useEffect(() => {
    const to = turned ? -180 : 0
    if (quiet) return void turn.set(to)
    const run = animate(turn, to, TURN)
    return () => run.stop()
  }, [turned]) // eslint-disable-line react-hooks/exhaustive-deps
  // The face going away darkens as it tips from the light; the face coming down lightens as it lands.
  const shadeFront = useTransform(turn, [0, -90], [0, 0.32])
  const shadeBack = useTransform(turn, [-90, -180], [0.32, 0])
  // A board stands proud of the pages by `o` at its head, foot and fore-edge.
  const box: CSSProperties = board ? { top: -o, bottom: -o, left: '50%', width: `calc(50% + ${o}px)` } : { top: 0, bottom: 0, left: '50%', width: '50%' }
  return (
    <motion.div data-wrap-leaf className="absolute" style={{ ...box, zIndex: z, rotateY: turn, transformPerspective: 2600, transformOrigin: 'left center', transformStyle: 'preserve-3d' }}>
      <Face side="right" board={board === 'front' ? 'cover' : board === 'back' ? 'paste' : null} o={o} cloth={cloth} shade={shadeFront}>{front}</Face>
      <Face side="left" board={board === 'front' ? 'paste' : board === 'back' ? 'cover' : null} o={o} cloth={cloth} shade={shadeBack}>{back}</Face>
    </motion.div>
  )
}

/**
 * One face of a leaf. A page is cream paper, darker toward the spine where it curves into the gutter. A board's outside
 * is the cloth itself; its inside is cloth with the endpaper pasted on, the cloth showing round it.
 */
function Face({ side, board, o, cloth, shade, children }: { side: 'left' | 'right'; board: 'cover' | 'paste' | null; o: number; cloth: string; shade: MotionValue<number>; children: ReactNode }): React.JSX.Element {
  const left = side === 'left'
  const spine = left ? 'right' : 'left'
  return (
    <div className={`${board ? 'mf-book-case mf-cloth ' : ''}absolute inset-0 overflow-hidden`} style={{ backfaceVisibility: 'hidden', transform: left ? 'rotateY(180deg)' : undefined, borderRadius: left ? '3px 0 0 3px' : '0 3px 3px 0', ...(board ? { '--mf-cloth': cloth, '--mf-weave': '5px' } as CSSProperties : {}) }}>
      {board === 'paste'
        ? <div className="absolute overflow-hidden" style={{ top: o, bottom: o, [left ? 'left' : 'right']: o, [spine]: 0, background: PAPER.page }}>{children}</div>
        : board === 'cover' ? children
          : <div className="absolute inset-0" style={{ background: PAPER.page }}>{children}</div>}
      {/* The gutter: the page curving down into the spine, and the light falling off it. */}
      {board !== 'cover' && <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(to ${left ? 'left' : 'right'}, rgb(60 40 20 / 0.22), rgb(60 40 20 / 0.06) 4%, transparent 11%), linear-gradient(to ${left ? 'right' : 'left'}, rgb(60 40 20 / 0.06), transparent 3%)` }} />}
      {board === 'cover' && <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(to ${left ? 'left' : 'right'}, rgb(0 0 0 / 0.28), rgb(0 0 0 / 0.08) 2.5%, rgb(255 255 255 / 0.05) 5%, transparent 9%), radial-gradient(ellipse 90% 70% at 40% 30%, rgb(255 255 255 / 0.07), transparent 70%)` }} />}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity: shade, background: `linear-gradient(to ${left ? 'left' : 'right'}, rgb(30 20 10 / 0.85), rgb(30 20 10 / 0.4))` }} />
    </div>
  )
}

/** The edges of the leaves not showing: fine lines stepping out from under the top page. */
function PageEdges({ side, n }: { side: 'left' | 'right'; n: number }): React.JSX.Element {
  const step = 1.4
  const shadow = Array.from({ length: n }, (_, i) => `${side === 'left' ? -(i + 1) * step : (i + 1) * step}px ${(i + 1) * step * 0.6}px 0 ${i % 2 ? PAPER.page : PAPER.edge}`).join(', ')
  return <div aria-hidden className={`absolute inset-y-0 w-1/2 ${side === 'left' ? 'left-0 rounded-l-[3px]' : 'right-0 rounded-r-[3px]'}`} style={{ background: PAPER.page, boxShadow: `${shadow}, 0 18px 40px -14px rgb(0 0 0 / 0.45), 0 4px 10px -4px rgb(0 0 0 / 0.25)` }} />
}

/** The silk ribbon sewn into the spine, its tail hanging out at the foot and swinging as pages turn. */
function Ribbon({ swing, h }: { swing: MotionValue<number>; h: number }): React.JSX.Element {
  return (
    <motion.div aria-hidden data-wrap-ribbon className="pointer-events-none absolute left-1/2 z-0" style={{ top: h - 6, width: Math.max(6, h * 0.016), height: h * 0.075, marginLeft: -Math.max(3, h * 0.008), rotate: swing, transformOrigin: 'top center' }}>
      <div className="size-full" style={{
        background: `linear-gradient(to right, ${RIBBON.shade}, ${RIBBON.silk} 30%, ${RIBBON.sheen} 52%, ${RIBBON.silk} 70%, ${RIBBON.shade})`,
        clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%)',
        filter: 'drop-shadow(0 2px 2px rgb(0 0 0 / 0.25))'
      }} />
    </motion.div>
  )
}

/** The spread showing, laid flat for a picture: both pages side by side, or the one cover. */
function FlatSpread({ pages, at, last, w, h, cloth }: { pages: PageFn[]; at: number; last: number; w: number; h: number; cloth: string }): React.JSX.Element {
  const shown = at === 0 ? [0] : at === last ? [pages.length - 1] : [at * 2 - 1, at * 2]
  const covers = at === 0 || at === last
  return (
    <div className="absolute inset-0 flex" style={{ fontSize: w / 64 }}>
      {shown.map((page) => (
        <div key={page} className={`${covers ? 'mf-book-case mf-cloth ' : ''}relative h-full overflow-hidden`} style={{ width: w / 2, height: h, ...(covers ? { '--mf-cloth': cloth, '--mf-weave': '5px' } as CSSProperties : { background: PAPER.page }) }}>{pages[page](false, 0)}</div>
      ))}
    </div>
  )
}

/** The type of a page: a running head at the top, a folio at the foot, margins wider at the outer edge. */
function Page({ side, head, folio, children, className = '' }: { side: 'left' | 'right'; head?: string; folio?: number; children: ReactNode; className?: string }): React.JSX.Element {
  const left = side === 'left'
  return (
    <div data-wrap-page={side} className="absolute inset-0" style={{ color: PAPER.ink, fontFamily: TYPE.serif }}>
      {head && <p className={`absolute top-[5.2%] m-0 text-[0.62em] tracking-[0.22em] uppercase ${left ? 'left-[12%]' : 'right-[12%]'}`} style={{ color: PAPER.quiet }}>{head}</p>}
      <div className={`absolute top-[11%] bottom-[10%] flex flex-col ${left ? 'right-[9%] left-[12%]' : 'right-[12%] left-[9%]'} ${className}`}>{children}</div>
      {folio !== undefined && <p className={`absolute bottom-[4.6%] m-0 text-[0.72em] ${left ? 'left-[12%]' : 'right-[12%]'}`} style={{ color: PAPER.quiet, fontVariantNumeric: 'oldstyle-nums' }}>{num(folio)}</p>}
    </div>
  )
}

/** A chapter's opening: its numeral and its title in the display serif. */
function Chapter({ n, title, play, at, wash }: { n: string; title: string; play: boolean; at: number; wash: string }): React.JSX.Element {
  return (
    <Arrive play={play} at={at} className="mb-[1.1em]">
      <p className="m-0 text-[0.7em] tracking-[0.3em] uppercase" style={{ color: `color-mix(in srgb, ${wash} 55%, ${PAPER.red})` }}>{n}</p>
      <h2 className="m-0 mt-[0.15em] text-[2.15em] leading-[1.02] font-normal italic text-balance" style={{ fontFamily: TYPE.display }}>{title}</h2>
    </Arrive>
  )
}

/** Who said a line and where: the name in small capitals, the work in italic. */
function Said({ who, from, className = '' }: { who: string | null; from: string | null; className?: string }): React.JSX.Element | null {
  if (!who && !from) return null
  return (
    <p className={`m-0 mt-[0.35em] text-[0.78em] ${className}`} style={{ color: PAPER.quiet }}>
      {who && <span className="tracking-[0.12em] uppercase">{who}</span>}{who && from ? ', ' : ''}{from && <i>{from}</i>}
    </p>
  )
}

const spanWord = (f: Facts): string => (f.period === 'week' ? 'this week' : f.period === 'year' ? `in ${f.name}` : `in ${f.name}`)
const dayFull = (day: string): string => dayjs(day).format('D MMMM')
const hourSaid = (hour: number): string => `${String(hour).padStart(2, '0')}:00`
/** Lines fitted to a page: in order, while their letters fit the room (`room` letters), at most `most`. */
const fitted = <T extends { text: string }>(list: T[], room: number, most: number): T[] => {
  const out: T[] = []
  let used = 0
  for (const one of list) {
    if (out.length >= most || (out.length && used + one.text.length > room)) break
    out.push(one)
    used += one.text.length
  }
  return out
}

/** The spreads this span's book holds, in reading order; each only when it has something true to show. */
function spreadsOf(f: Facts, look: Look, epigraph: string | null): Spread[] {
  const spreads: Spread[] = []
  let folio = 1
  const add = (kind: string, label: string, left: (folio: number) => PageFn, right: (folio: number) => PageFn): void => {
    spreads.push({ kind, label, left: left(folio), right: right(folio + 1) })
    folio += 2
  }
  const head = f.period === 'week' ? `Week of ${dayjs(f.from).format('D MMMM')}` : f.period === 'year' ? f.name : `${dayjs(f.from).format('MMMM YYYY')}`

  // The endpaper and the title page.
  add('title', 'Title page', () => () => <Endpaper look={look} wash={look.sun} />, () => (play, at) => <TitlePage f={f} look={look} play={play} at={at} epigraph={epigraph} wash={look.sun} />)

  if (f.thin) {
    spreads.length = 0
    add('quiet', 'Not much yet', () => (play, at) => <QuietPage f={f} side="left" play={play} at={at} wash={look.sun} head={head} />, () => (play, at) => <QuietPage f={f} side="right" play={play} at={at} wash={look.sun} head={head} />)
    return spreads
  } else {
    let chapter = 0
    const roman = (): string => ['I', 'II', 'III', 'IV', 'V', 'VI'][chapter++]
    if (f.lines.length) {
      const n = roman()
      const lead = f.lines[0]
      const more = fitted(f.lines.slice(1), 300, 3)
      const c = WASH.indigo
      add('lines', 'Lines kept', (folio) => (play, at) => (
        <Page side="left" head={head} folio={folio}>
          <Chapter n={n} title="Lines worth keeping" play={play} at={at} wash={c} />
          <Arrive play={play} at={at + 0.25} className="text-[0.98em] leading-[1.55] text-pretty">
            <DropCap letter="Y" wash={c} play={play} at={at + 0.2} />
            ou kept {plural(f.quotes, 'line')} {spanWord(f)}{f.hands > 1 ? `, in ${num(f.hands)} voices besides your own` : ''}. Copied out again here, the {f.lines.length > 1 ? 'ones' : 'one'} most worth carrying.
          </Arrive>
          <div className="my-auto pt-[1em]">
            <Hand text={lead.text} play={play} at={at + 0.8} className="text-[1.75em] leading-[1.2] text-pretty" />
            <Arrive play={play} at={at + 1.6}><Said who={lead.who} from={lead.from} /></Arrive>
          </div>
        </Page>
      ), (folio) => (play, at) => (
        <Page side="right" head="Lines worth keeping" folio={folio}>
          {more.length ? more.map((one, i) => (
            <div key={one.id} className={i ? 'mt-[1.1em]' : ''}>
              {i > 0 && <Ornament className="mx-auto mb-[1.1em]" />}
              <Hand text={one.text} play={play} at={at + 0.2 + i * 1.1} className="text-[1.45em] leading-[1.22] text-pretty" />
              <Arrive play={play} at={at + 0.9 + i * 1.1}><Said who={one.who} from={one.from} /></Arrive>
            </div>
          )) : <Arrive play={play} at={at + 0.2}><p className="m-0 text-[0.95em] italic" style={{ color: PAPER.quiet }}>One line this time. The next lines you keep as gems are copied out here.</p></Arrive>}
          <Drawing kind="quill" wash={c} play={play} at={at + 0.6} className="mt-auto ml-auto w-[30%]" />
        </Page>
      ))
    }
    if (f.thought) {
      const t = f.thought
      const c = WASH.ochre
      add('thought', 'A thought of yours', (folio) => (play, at) => (
        <Page side="left" head={head} folio={folio}>
          <Arrive play={play} at={at} className="my-auto">
            <p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>The passage</p>
            <p aria-hidden className="m-0 mt-[0.3em] h-[0.5em] text-[4em] leading-[0.9]" style={{ fontFamily: TYPE.display, color: c }}>“</p>
            <p className="m-0 mt-[0.35em] text-[1.18em] leading-[1.5] italic text-pretty">{t.passage}</p>
            <Said who={t.who} from={t.from} className="mt-[0.8em]" />
          </Arrive>
          <Drawing kind="lamp" wash={c} play={play} at={at + 0.4} className="w-[42%]" />
        </Page>
      ), (folio) => (play, at) => (
        <Page side="right" head="And what you made of it" folio={folio}>
          <div className="my-auto">
          <Arrive play={play} at={at}>
            <p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>Your note, {dayFull(t.at)}</p>
          </Arrive>
          <div className="relative mt-[1.2em]">
            <svg aria-hidden viewBox="0 0 40 120" preserveAspectRatio="none" className="absolute top-0 -left-[11%] h-full w-[8%]">
              <motion.path d="M34 4 C 12 10, 22 52, 4 60 C 22 68, 12 110, 34 116" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"
                initial={play ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.7, delay: at + 0.3, ease: [0.45, 0, 0.25, 1] }} />
            </svg>
            <Hand text={t.text} play={play} at={at + 0.5} className="text-[1.85em] leading-[1.22] text-pretty" />
          </div>
          </div>
        </Page>
      ))
    }
    if (f.sources.length || f.finished.length) {
      const n = roman()
      const c = WASH.madder
      add('reading', 'What you read from', (folio) => (play, at) => (
        <Page side="left" head={head} folio={folio}>
          <Chapter n={n} title="What you read from" play={play} at={at} wash={c} />
          {f.sources.length > 0 && <ol data-wrap-sources className="m-0 list-none p-0 text-[0.95em] leading-[1.4]">
            {f.sources.slice(0, f.finished.length ? 4 : 6).map((one, i) => (
              <Arrive key={one.title} play={play} at={at + 0.3 + i * 0.14} className="mb-[0.55em] pl-[1.4em] -indent-[1.4em]">
                <li><i>{one.title}</i>{one.by ? <>, {one.by}</> : null}<span style={{ color: PAPER.quiet }}>. {plural(one.n, 'line')} kept.</span></li>
              </Arrive>
            ))}
          </ol>}
          {f.finished.length > 0 && <Arrive play={play} at={at + 0.9} className="mt-[0.6em]">
            <Ornament className="mb-[0.9em]" />
            <p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>Finished {spanWord(f)}</p>
            {f.finished.slice(0, 3).map((one) => <p key={one.title} className="m-0 mt-[0.4em] text-[1em]"><i>{one.title}</i>{one.by ? <span style={{ color: PAPER.quiet }}>, {one.by}</span> : null}</p>)}
          </Arrive>}
          <Drawing kind="books" wash={c} play={play} at={at + 0.5} className="mt-auto w-[40%]" />
        </Page>
      ), (folio) => (play, at) => <Plate painting={look.plate} folio={folio} play={play} at={at} />)
    }
    if (f.themes.length >= 2 || f.used.length >= 2) {
      const c = WASH.sap
      add('index', 'Index of themes', (folio) => (play, at) => (
        <Page side="left" head="Index" folio={folio}>
          <Arrive play={play} at={at} className="mb-[0.9em]">
            <h2 className="m-0 text-[2em] leading-none font-normal italic" style={{ fontFamily: TYPE.display }}>Index of themes</h2>
            <p className="m-0 mt-[0.45em] text-[0.78em] italic" style={{ color: PAPER.quiet }}>What you came back to, and how many notes and gems carried each.</p>
          </Arrive>
          {f.themes.length > 0 ? <ul data-wrap-index className="m-0 list-none columns-2 gap-x-[1.6em] p-0 text-[0.92em] leading-[1.7]">
            {f.themes.map((one, i) => (
              <Arrive key={one.name} play={play} at={at + 0.25 + i * 0.07} className="break-inside-avoid">
                <li className="flex items-baseline gap-[0.3em]"><span className="min-w-0 truncate">{one.name}</span><span aria-hidden className="mb-[0.25em] min-w-[0.6em] flex-1 border-b border-dotted" style={{ borderColor: PAPER.rule }} /><span className="shrink-0 tabular-nums" style={{ color: PAPER.quiet }}>{num(one.n)}</span></li>
              </Arrive>
            ))}
          </ul> : <p className="m-0 text-[0.95em] italic" style={{ color: PAPER.quiet }}>Nothing tagged {spanWord(f)}. A #tag on a note puts it in this index.</p>}
          <Drawing kind="sprig" wash={c} play={play} at={at + 0.7} className="mt-auto w-[42%]" />
        </Page>
      ), (folio) => (play, at) => (
        <Page side="right" head="Index" folio={folio}>
          {f.used.length >= 2 && <>
            <Arrive play={play} at={at} className="mb-[0.7em]">
              <h2 className="m-0 text-[1.5em] leading-none font-normal italic" style={{ fontFamily: TYPE.display }}>The words you used most</h2>
            </Arrive>
            <dl data-wrap-words className="m-0 text-[1.12em] leading-[1.5]">
              {f.used.map((one, i) => (
                <Arrive key={one.word} play={play} at={at + 0.25 + i * 0.12} className="mb-[0.3em] flex items-baseline gap-[0.6em]">
                  <dt className="text-[1.25em] font-semibold" style={{ fontVariationSettings: "'opsz' 72" }}>{one.word}</dt>
                  <dd className="m-0 italic" style={{ color: PAPER.quiet }}>{one.n === 2 ? 'twice' : `${num(one.n)} times`}</dd>
                </Arrive>
              ))}
            </dl>
          </>}
          {f.longest && <Arrive play={play} at={at + 1} className="mt-auto">
            <Ornament className="mb-[0.9em]" />
            <p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>The longest thing you wrote</p>
            <p className="m-0 mt-[0.4em] text-[1.15em] leading-[1.3] italic text-pretty">{f.longest.title}</p>
            <p className="m-0 mt-[0.2em] text-[0.85em]" style={{ color: PAPER.quiet }}>{plural(f.longest.words, 'word')}</p>
          </Arrive>}
        </Page>
      ))
    }
    {
      const n = roman()
      const c = WASH.sienna
      const rows: [string, ReactNode, string?][] = [
        ['Words you wrote', null],
        ['Days you wrote on', <>{num(f.wroteOn.length)} <span style={{ color: PAPER.quiet }}>of {num(f.days)}</span></>],
        ...(f.streak.n >= 2 ? [['Longest run of days', `${num(f.streak.n)} days`, `${dayFull(f.streak.from)} to ${dayFull(f.streak.to)}`] as [string, ReactNode, string]] : []),
        ...(f.hour ? [['Busiest hour', hourSaid(f.hour.hour), `${plural(f.hour.n, 'thing')} written then`] as [string, ReactNode, string]] : []),
        ['Things caught', num(f.captures)],
        ['Gems kept', num(f.kept)],
        ...(f.pages ? [['Pages begun', num(f.pages)] as [string, ReactNode]] : [])
      ]
      add('figures', 'In figures', (folio) => (play, at) => (
        <Page side="left" head={head} folio={folio}>
          <Chapter n={n} title={`${f.period === 'week' ? 'The week' : f.name} in figures`} play={play} at={at} wash={c} />
          <table data-wrap-figures className="w-full border-collapse text-[0.95em]">
            <tbody>
              {rows.map(([label, value, note], i) => (
                <motion.tr key={label} initial={play ? { opacity: 0, y: -6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 22, delay: at + 0.25 + i * 0.11 }}>
                  <td className="py-[0.32em] pr-[0.6em] align-baseline">{label}{note && <span className="block text-[0.78em] italic" style={{ color: PAPER.quiet }}>{note}</span>}</td>
                  <td className="py-[0.32em] text-right align-baseline text-[1.15em] whitespace-nowrap tabular-nums" style={{ fontFamily: TYPE.display }}>{i === 0 ? <Roll n={f.words} play={play} at={at + 0.3} /> : value}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          <Drawing kind="hourglass" wash={c} play={play} at={at + 0.6} className="mt-auto w-[24%]" />
        </Page>
      ), (folio) => (play, at) => (
        <Page side="right" head="The days you wrote" folio={folio}>
          <Almanac f={f} wash={c} play={play} at={at} />
        </Page>
      ))
    }
    if (f.journal.days) {
      const j = f.journal
      const n = roman()
      const c = look.sun
      add('journal', 'The journal', (folio) => (play, at) => (
        <Page side="left" head={head} folio={folio}>
          <Chapter n={n} title="The journal" play={play} at={at} wash={c} />
          <Arrive play={play} at={at + 0.25} className="text-[0.98em] leading-[1.6] text-pretty">
            <DropCap letter="Y" wash={c} play={play} at={at + 0.2} />
            ou wrote in your journal on {plural(j.days, 'day')} {spanWord(f)}.{j.run.n >= 2 ? ` The longest run was ${num(j.run.n)} days in a row, ${dayFull(j.run.from)} to ${dayFull(j.run.to)}.` : ''}{j.word ? ` The word that came up most was “${j.word.word}”, ${j.word.n === 2 ? 'twice' : `${num(j.word.n)} times`}.` : ''}
          </Arrive>
          <Drawing kind="horizon" wash={c} play={play} at={at + 0.7} className="mt-auto w-full" />
        </Page>
      ), (folio) => (play, at) => (
        <Page side="right" head="The journal" folio={folio}>
          {j.first && <div className="mt-[6%]">
            <Arrive play={play} at={at}><p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>{j.last ? 'The first line' : 'Its one day'}, {dayFull(j.first.day)}</p></Arrive>
            <Hand text={j.first.line} play={play} at={at + 0.25} className="mt-[0.4em] text-[1.4em] leading-[1.25] text-pretty" />
          </div>}
          {j.last && <Ornament className="mx-auto my-auto" />}
          {j.last && <div className="mb-[4%]">
            <Arrive play={play} at={at + 1.2}><p className="m-0 text-[0.66em] tracking-[0.24em] uppercase" style={{ color: PAPER.quiet }}>The last, {dayFull(j.last.day)}</p></Arrive>
            <Hand text={j.last.line} play={play} at={at + 1.45} className="mt-[0.4em] text-[1.4em] leading-[1.25] text-pretty" />
          </div>}
        </Page>
      ))
    }
  }
  // The close: the span's line, and the endpaper with its colophon.
  add('end', 'The last page', () => (play, at) => <LastPage f={f} play={play} at={at} wash={look.sun} />, () => () => <Endpaper look={look} wash={look.sun} colophon />)
  return spreads
}

/** The cover: the book's cloth, a painting cut into it in a foil frame, the span's name blocked in foil, and the book's. */
function Cover({ f, look, play, at }: { f: Facts; look: Look; play: boolean; at: number }): React.JSX.Element {
  const big = f.period === 'year' ? f.name : f.period === 'month' ? dayjs(f.from).format('MMMM') : 'A week'
  const small = f.period === 'year' ? 'A year in the book' : f.period === 'month' ? dayjs(f.from).format('YYYY') : `of ${dayjs(f.from).format('D MMMM YYYY')}`
  return (
    <div data-wrap-cover className="absolute inset-0 flex flex-col items-center px-[13%] pt-[11%] pb-[9%] text-center" style={{ fontFamily: TYPE.display }}>
      <Arrive play={play} at={at} rise={0} className="relative aspect-[4/3.1] w-full" style={{ padding: '0.35em', background: 'linear-gradient(135deg, var(--mf-foil-stops))' }}>
        <img src={look.cover.src} alt="" draggable={false} className="size-full object-cover" style={{ objectPosition: look.cover.at, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.3)' }} />
      </Arrive>
      <Arrive play={play} at={at + 0.25} className="my-auto">
        <h1 className="m-0 text-[3.4em] leading-[0.95] font-normal" style={{ background: 'linear-gradient(to bottom, var(--mf-foil-stops))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 -0.5px 0 rgb(0 0 0 / 0.35))' }}>{big}</h1>
        <p className="m-0 mt-[0.3em] text-[1.25em] italic" style={{ color: 'var(--mf-foil-mid)' }}>{small}</p>
      </Arrive>
      <Arrive play={play} at={at + 0.4} className="w-full">
        <div className="mx-auto mb-[0.8em] h-px w-[40%]" style={{ background: 'linear-gradient(to right, var(--mf-foil-stops))' }} />
        <p className="m-0 text-[0.78em] tracking-[0.28em] uppercase" style={{ fontFamily: TYPE.serif, color: 'var(--mf-foil-mid)' }}>{look.bookName}</p>
      </Arrive>
    </div>
  )
}

/** The back cover: the cloth, and the span said once more in foil as a closed book carries it. */
function BackCover({ f, look }: { f: Facts; look: Look }): React.JSX.Element {
  return (
    <div data-wrap-back className="absolute inset-0 flex flex-col items-center justify-center px-[16%] text-center" style={{ fontFamily: TYPE.display }}>
      <p className="m-0 text-[1.7em] leading-[1.15] italic" style={{ background: 'linear-gradient(to bottom, var(--mf-foil-stops))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
        {f.period === 'week' ? 'Your week' : `Your ${f.name}`}, page by page
      </p>
      <div className="mt-[1em] h-px w-[30%]" style={{ background: 'linear-gradient(to right, var(--mf-foil-stops))' }} />
      <Drawing kind="sprig" ink="var(--mf-foil-mid)" play={false} className="mt-[2.4em] w-[30%] opacity-90" />
      <p className="absolute bottom-[8%] m-0 text-[0.66em] tracking-[0.3em] uppercase" style={{ fontFamily: TYPE.serif, color: 'var(--mf-foil-lo)' }}>{look.bookName} · {APP_NAME}</p>
    </div>
  )
}

/** The endpaper: a printed pattern of small leaves in the wash, a bookplate in the middle; at the back, the colophon. */
function Endpaper({ look, wash, colophon = false }: { look: Look; wash: string; colophon?: boolean }): React.JSX.Element {
  // A printed diaper pattern, as old endpapers are: a fine lattice in the wash, a small four-petalled flower at each crossing.
  const leaf = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><g stroke='${wash}' fill='none' stroke-width='0.7' opacity='0.5'><path d='M0 20 L20 0 L40 20 L20 40 Z'/></g><g fill='${wash}' opacity='0.6'><circle cx='20' cy='17.6' r='1.6'/><circle cx='20' cy='22.4' r='1.6'/><circle cx='17.6' cy='20' r='1.6'/><circle cx='22.4' cy='20' r='1.6'/></g><circle cx='20' cy='20' r='0.9' fill='${PAPER.page}'/><circle cx='0' cy='0' r='1' fill='${wash}' opacity='0.45'/><circle cx='40' cy='0' r='1' fill='${wash}' opacity='0.45'/><circle cx='0' cy='40' r='1' fill='${wash}' opacity='0.45'/><circle cx='40' cy='40' r='1' fill='${wash}' opacity='0.45'/></svg>`)}")`
  return (
    <div data-wrap-endpaper className="absolute inset-0" style={{ background: `${leaf}, color-mix(in srgb, ${wash} 10%, ${PAPER.page})`, backgroundSize: '2.6em 2.6em, auto' }}>
      <div className="absolute inset-x-[18%] top-1/2 -translate-y-1/2 px-[1.4em] py-[1.6em] text-center" style={{ background: PAPER.page, boxShadow: `inset 0 0 0 1px ${PAPER.rule}, inset 0 0 0 5px ${PAPER.page}, inset 0 0 0 5.5px ${PAPER.rule}, 0 1px 2px rgb(60 40 20 / 0.12)`, color: PAPER.ink, fontFamily: TYPE.serif }}>
        {colophon ? <>
          <p className="m-0 text-[0.62em] tracking-[0.26em] uppercase" style={{ color: PAPER.quiet }}>Colophon</p>
          <p className="m-0 mt-[0.8em] text-[0.8em] leading-[1.5] text-pretty">Set in Fraunces and Instrument Serif; the lines copied out in La Belle Aurore. Made on this Mac from your own book. Nothing in it left the Mac.</p>
          <p className="m-0 mt-[0.8em] text-[0.72em] leading-[1.45] italic text-pretty" style={{ color: PAPER.quiet }}>On the cover, {look.cover.name}, {look.cover.by}, {look.cover.year}. Public domain.</p>
        </> : <>
          <p className="m-0 text-[0.62em] tracking-[0.3em] uppercase" style={{ color: PAPER.quiet }}>Ex libris</p>
          <p className="m-0 mt-[0.3em] text-[1.9em] leading-[1.1] text-balance" style={{ fontFamily: TYPE.hand }}>{look.bookName}</p>
          <Ornament className="mx-auto mt-[0.8em]" />
        </>}
      </div>
    </div>
  )
}

/** The title page: the span's name set large, a rule, what the book holds in one line each, and the low sun. */
function TitlePage({ f, look, play, at, epigraph, wash }: { f: Facts; look: Look; play: boolean; at: number; epigraph: string | null; wash: string }): React.JSX.Element {
  const held = [
    f.captures > 0 && plural(f.captures, 'thing') + ' caught',
    f.quotes > 0 && plural(f.quotes, 'line') + ' kept',
    f.journal.days > 0 && plural(f.journal.days, 'day') + ' in the journal'
  ].filter((one): one is string => !!one)
  return (
    <Page side="right" className="items-center text-center">
      <Arrive play={play} at={at} className="mt-[10%]">
        <p className="m-0 text-[0.66em] tracking-[0.3em] uppercase" style={{ color: PAPER.quiet }}>{look.bookName}</p>
        <h1 className="m-0 mt-[0.4em] text-[3.3em] leading-[0.95] font-normal text-balance" style={{ fontFamily: TYPE.display }}>{f.period === 'week' ? 'A week' : f.name}</h1>
        {f.period !== 'year' && <p className="m-0 mt-[0.25em] text-[1.1em] italic" style={{ fontFamily: TYPE.display, color: PAPER.quiet }}>{f.period === 'week' ? `${dayjs(f.from).format('D')} to ${dayjs(f.to).format('D MMMM YYYY')}` : dayjs(f.from).format('YYYY')}</p>}
        <Ornament className="mx-auto mt-[1em]" />
      </Arrive>
      {epigraph && <Arrive play={play} at={at + 0.35} className="mt-[1.1em] max-w-[80%]"><p data-wrap-lead className="m-0 text-[1em] leading-[1.4] italic text-balance" style={{ color: PAPER.quiet }}>{epigraph}</p></Arrive>}
      <div className="mt-[1.4em] space-y-[0.25em] text-[0.92em]">
        {held.map((line, i) => <Arrive key={line} play={play} at={at + 0.5 + i * 0.14}><p className="m-0">{line}</p></Arrive>)}
      </div>
      <Drawing kind="horizon" wash={wash} play={play} at={at + 0.7} className="mt-auto w-[78%]" />
    </Page>
  )
}

/** A plate: a painting tipped in on its own page with its caption, as an old book has between its chapters. */
function Plate({ painting, folio, play, at }: { painting: Painting; folio: number; play: boolean; at: number }): React.JSX.Element {
  return (
    <Page side="right" folio={folio} className="items-center justify-center">
      <Arrive play={play} at={at + 0.2} rise={14} className="w-full">
        <div className="relative aspect-[4/5] w-full p-[0.5em]" style={{ background: PAPER.page, boxShadow: `0 0 0 1px ${PAPER.rule}, 0 10px 24px -14px rgb(60 40 20 / 0.5)` }}>
          <img src={painting.src} alt={`${painting.name}, ${painting.by}`} draggable={false} className="size-full object-cover" style={{ objectPosition: painting.at }} />
        </div>
      </Arrive>
      <Arrive play={play} at={at + 0.6} className="mt-[1em] text-center">
        <p className="m-0 text-[0.62em] tracking-[0.3em] uppercase" style={{ color: PAPER.quiet }}>Plate</p>
        <p className="m-0 mt-[0.3em] text-[0.92em] italic">{painting.name}</p>
        <p className="m-0 text-[0.78em]" style={{ color: PAPER.quiet }}>{painting.by}, {painting.year}</p>
      </Arrive>
    </Page>
  )
}

/**
 * The days written, as an almanac prints a month: a grid of the span's days, each day written on ringed in the wash,
 * the longest run underlined. A year is twelve small months of dots.
 */
function Almanac({ f, wash, play, at }: { f: Facts; wash: string; play: boolean; at: number }): React.JSX.Element {
  const wrote = new Set(f.wroteOn)
  const inRun = (day: string): boolean => f.streak.n >= 2 && day >= f.streak.from && day <= f.streak.to
  const months = f.period === 'year' ? Array.from({ length: 12 }, (_, i) => dayjs(f.from).add(i, 'month')) : [dayjs(f.from).startOf('month')]
  const grid = (month: ReturnType<typeof dayjs>, small: boolean, n: number): React.JSX.Element => {
    const first = month.startOf('month')
    const cells: (string | null)[] = Array.from({ length: (first.day() + 6) % 7 }, () => null)
    for (let d = first; d.isSame(first, 'month'); d = d.add(1, 'day')) cells.push(dayKey(d))
    const inSpan = (day: string): boolean => day >= f.from && day <= f.to
    return (
      <Arrive key={month.format('YYYY-MM')} play={play} at={at + 0.2 + n * (small ? 0.05 : 0)} className="min-w-0">
        <p className={`m-0 ${small ? 'mb-[0.3em] text-[0.62em]' : 'mb-[0.7em] text-[0.7em]'} tracking-[0.24em] uppercase`} style={{ color: PAPER.quiet }}>{month.format(small ? 'MMM' : 'MMMM YYYY')}</p>
        <div className={`grid grid-cols-7 ${small ? 'gap-[0.22em]' : 'gap-x-[0.35em] gap-y-[0.45em]'}`}>
          {!small && ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((one, i) => <span key={i} className="text-center text-[0.62em]" style={{ color: PAPER.quiet }}>{one}</span>)}
          {cells.map((day, i) => {
            if (!day) return <span key={i} />
            const on = wrote.has(day) && inSpan(day)
            if (small) return <span key={day} className="aspect-square rounded-[1.5px]" style={{ background: on ? (inRun(day) ? PAPER.red : wash) : `color-mix(in srgb, ${PAPER.rule} 45%, ${PAPER.page})` }} />
            return (
              <span key={day} data-day={day} className="relative grid aspect-square place-items-center text-[0.82em] tabular-nums" style={{ color: inSpan(day) ? PAPER.ink : PAPER.rule }}>
                {on && <motion.span aria-hidden className="absolute inset-[6%] rounded-[45%_55%_50%_50%/55%_45%_55%_45%]" style={{ background: `color-mix(in srgb, ${wash} 30%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${wash} 75%, ${PAPER.ink})`, mixBlendMode: 'multiply' }}
                  initial={play ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18, delay: at + 0.5 + (i % 31) * 0.025 }} />}
                <span className="relative">{dayjs(day).date()}</span>
                {inRun(day) && <span aria-hidden className="absolute inset-x-[-12%] bottom-[2%] h-[1.5px]" style={{ background: PAPER.red }} />}
              </span>
            )
          })}
        </div>
      </Arrive>
    )
  }
  return (
    <div data-wrap-almanac className="flex h-full flex-col">
      {f.period === 'year'
        ? <div className="grid grid-cols-3 gap-x-[1.1em] gap-y-[0.9em]">{months.map((month, i) => grid(month, true, i))}</div>
        : <div className="mt-[6%]">{grid(months[0], false, 0)}</div>}
      <Arrive play={play} at={at + 1.2} className="mt-auto text-[0.78em] leading-[1.5]" style={{ color: PAPER.quiet }}>
        <p className="m-0"><span aria-hidden className="mr-[0.5em] inline-block size-[0.8em] shrink-0 rounded-full align-[-0.1em]" style={{ background: wash }} />A day you wrote something: a note, a gem, a page or the journal.</p>
        {f.streak.n >= 2 && <p className="m-0"><span aria-hidden className="mr-[0.5em] inline-block h-[1.5px] w-[0.8em] align-middle" style={{ background: PAPER.red }} />Your longest run, {num(f.streak.n)} days.</p>}
      </Arrive>
    </div>
  )
}

/** The last page: the line of the span, copied out large, and the end. */
function LastPage({ f, play, at, wash }: { f: Facts; play: boolean; at: number; wash: string }): React.JSX.Element {
  const line = f.lines[0] ?? (f.journal.last ? { text: f.journal.last.line, who: null, from: `your journal, ${dayFull(f.journal.last.day)}` } : null)
  return (
    <Page side="left" className="items-center justify-center text-center">
      {line ? <>
        <Arrive play={play} at={at}><p className="m-0 text-[0.66em] tracking-[0.28em] uppercase" style={{ color: PAPER.quiet }}>The line of {f.period === 'week' ? 'the week' : f.name}</p></Arrive>
        <Hand text={line.text} play={play} at={at + 0.3} className="mt-[0.8em] text-[1.9em] leading-[1.2] text-balance" />
        <Arrive play={play} at={at + 1.4}><Said who={line.who} from={line.from} /></Arrive>
      </> : null}
      <Arrive play={play} at={at + (line ? 1.8 : 0.2)} className="mt-[2.2em]">
        <Ornament className="mx-auto" />
        <p className="m-0 mt-[0.7em] text-[1.6em] italic" style={{ fontFamily: TYPE.display, color: `color-mix(in srgb, ${wash} 40%, ${PAPER.ink})` }}>Finis</p>
      </Arrive>
    </Page>
  )
}

/** A thin span: what there is, said plainly, and what makes it a book. */
function QuietPage({ f, side, play, at, wash, head }: { f: Facts; side: 'left' | 'right'; play: boolean; at: number; wash: string; head: string }): React.JSX.Element {
  const now = dayKey() <= f.to
  const there = [
    f.captures > 0 && `${plural(f.captures, 'thing')} caught`,
    f.kept > 0 && `${plural(f.kept, 'gem')} kept`,
    f.journal.days > 0 && `${plural(f.journal.days, 'day')} in the journal`,
    f.pages > 0 && `${plural(f.pages, 'page')} begun`
  ].filter((one): one is string => !!one)
  if (side === 'right') return <Page side="right" head={head} className="items-center justify-center"><Drawing kind="horizon" wash={wash} play={play} at={at + 0.2} className="w-[86%]" /></Page>
  return (
    <Page side="left" head={head}>
      <Arrive play={play} at={at} className="mt-[10%]">
        <h2 data-wrap-quiet-head className="m-0 text-[2em] leading-[1.05] font-normal italic text-balance" style={{ fontFamily: TYPE.display }}>{f.period === 'week' ? (now ? 'Not much to wrap yet this week' : `Not much to wrap for ${f.name}`) : `Not much to wrap in ${f.name}${now ? ' yet' : ''}`}</h2>
      </Arrive>
      {there.length > 0 && <Arrive play={play} at={at + 0.3} className="mt-[1em]"><ul data-wrap-quiet-has className="m-0 list-none space-y-[0.2em] p-0 text-[1em]">{there.map((line) => <li key={line}>{line}</li>)}</ul></Arrive>}
      <Arrive play={play} at={at + 0.5} className="mt-[1.2em]"><p className="m-0 text-[0.95em] leading-[1.5] italic text-pretty" style={{ color: PAPER.quiet }}>Once a few more things are caught, kept or written in the journal, these pages fill with your own lines.</p></Arrive>
    </Page>
  )
}

/**
 * The month's wrap, come to you: on the first open after a month ends, "Your October, wrapped", once. Opened, or put
 * away with Not now; a line turns these offers off (Settings has it too). The very first time Haligtree sees a month go
 * by it only notes it, so a new book is never greeted with a month it was not there for.
 */
export function WrapOffer(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [offer, setOffer] = useState<string | null>(null)
  const month = dayjs().subtract(1, 'month').format('YYYY-MM')
  useEffect(() => {
    if (!settings || settings.wrapOffer === false || offer) return
    const seen = settings.wrapOffered ?? ''
    if (seen >= month) return
    if (!seen) return void haligtree.setSettings({ wrapOffered: month })
    // Offered once, said so at once: a second window or a reload never offers it again.
    void haligtree.setSettings({ wrapOffered: month })
    // Offered only with a book to show (enough): a month of one page is not one.
    void worthWrapping(`month:${month}`).then((worth) => {
      if (!worth) return
      setTimeout(() => (chime('noted'), setOffer(month)), 1500)
    })
  }, [settings, month]) // eslint-disable-line react-hooks/exhaustive-deps
  const name = offer ? dayjs(`${offer}-01`).format('MMMM') : ''
  const close = (): void => (chime('fold'), setOffer(null))
  const never = (): void => {
    close()
    sayNow(haligtree.setSettings({ wrapOffer: false }), 'No more monthly wraps offered. Settings has them, under What comes back to you', () => void haligtree.setSettings({ wrapOffer: true }))
  }
  // A corner card as a milestone is: at the sidebar's foot where there is one, never while a menu or picker is open.
  const blocked = useLayerOpen(!!offer)
  // With the sidebar folded there is no room that covers nothing: the offer waits, kept, until there is.
  const dock = useCornerDock()
  const card = (
    <AnimatePresence>
      {offer && !blocked && dock && <motion.aside data-wrap-offer={offer} aria-label={`Your ${name}, wrapped`}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.15, ease: EASE } }}
        className="mb-2 flex w-full flex-col gap-3 rounded-xl border bg-background p-4 shadow-(--mf-panel-shadow)">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-heading text-heading font-semibold text-foreground">Your {name}, wrapped</p>
            <p className="mt-0.5 text-body text-foreground/85">{name} is over. Your book, opened at {name}: the lines you kept, where they came from, and the days you wrote.</p>
          </div>
          <Tip label="Not now"><button type="button" aria-label="Not now" onClick={close} className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button></Tip>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" data-wrap-open onClick={() => (setOffer(null), openWrap(`month:${offer}`))}>Open</Button>
          <Button size="sm" variant="ghost" onClick={close}>Not now</Button>
          <span className="flex-1" />
          <Button size="sm" variant="ghost" onClick={never} className="text-muted-foreground">Don't offer these</Button>
        </div>
      </motion.aside>}
    </AnimatePresence>
  )
  return dock ? createPortal(card, dock) : null
}

/** The Settings row's own words, so they read the same as the offer. */
export const WRAP_SETTING: { title: string; note: string; more: string } = {
  title: 'Your month in notes, wrapped',
  note: `After a month ends, the first time you open ${APP_NAME} it offers that month as a book you turn the pages of, once.`,
  more: 'The lines you kept, copied out with who said them; a thought of yours beside the passage that sparked it; what you read from; an index of your themes and the words you used most; the words you wrote, the days you wrote on and your longest run; the journal’s days and its first and last lines. Stats opens the year’s the same way. Nothing leaves this Mac.'
}
