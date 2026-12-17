import { CoveredPicture } from './picture-cards'
import { small } from '@/lib/small-picture'
import { Decoded, Tip } from './ui'
import { deckTitle } from './decks'
import { FitWords } from './fit-words'
import { useEffect, useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { still } from '@/lib/motion'
import { num } from '../../../../main/dates'
import { Flip } from './review-view'
import { cutTo, deckled, seeded } from './digest-prints'
import { tagTint } from './tag-icon'
import type { BrowsedCard } from './card-browser'

/**
 * All cards drawn as cards: a grid of single card faces, and "Flip through"
 * (a cover flow of the cards on show). Never a stack: a stack is a deck, on
 * the Decks tab. Every card is a deckled print, laid down a little
 * turned with its edge over the next one's: cream stock, its
 * deck in the deck's ink and when it is next asked at its head, then
 * the question whole, a snip's picture over it when it has one.
 */

/** A group's colour: its tag's own, else one picked from its name. */
export const groupTint = (name: string): string => tagTint(name.replace(/^#/, '').split('-')[0] || name)

/** A card's colour: its first tag's, or its deck's. */
export const cardTint = (card: BrowsedCard): string => groupTint(card.tags[0] ?? card.source ?? card.id)

/**
 * Leans toward the pointer and lights where it is, as a card held under a lamp:
 * the lean eases (a spring-like curve), and with Reduce motion it stays flat.
 */
function useLean(): { ref: React.RefObject<HTMLDivElement | null>; handlers: React.HTMLAttributes<HTMLDivElement> } {
  const ref = useRef<HTMLDivElement | null>(null)
  const set = (x: number, y: number, on: boolean): void => {
    const node = ref.current
    if (!node) return
    node.style.setProperty('--rx', `${on ? (0.5 - y) * 10 : 0}deg`)
    node.style.setProperty('--ry', `${on ? (x - 0.5) * 12 : 0}deg`)
    node.style.setProperty('--mx', `${x * 100}%`)
    node.style.setProperty('--my', `${y * 100}%`)
    node.style.setProperty('--lit', on ? '1' : '0')
  }
  return {
    ref,
    handlers: {
      onPointerMove: (event) => {
        if (still()) return
        const box = event.currentTarget.getBoundingClientRect()
        set((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, true)
      },
      onPointerLeave: () => set(0.5, 0.5, false)
    }
  }
}

/** When it is next asked, short. */
export function dueShort(card: BrowsedCard): string {
  if (card.paused) return 'paused'
  if (!card.dueAt) return 'new'
  const days = Math.round((new Date(card.dueAt).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000)
  return Date.parse(card.dueAt) <= Date.now() ? 'due now' : days <= 0 ? 'later today' : days === 1 ? 'tomorrow' : `in ${num(days)} days`
}

/** How well a card is known, in the order it is learnt: the words and colours the counts over the cards use, and each card's dot. */
export const STAGES: { id: string; label: string; word: string; tint: string }[] = [
  { id: 'new', label: 'Not studied yet', word: 'Not studied', tint: 'var(--tt-color-text-blue)' },
  { id: 'learning', label: 'Learning', word: 'Learning', tint: 'var(--tt-color-text-orange)' },
  { id: 'learnt', label: 'Learnt (gaps under 15 days)', word: 'Learnt', tint: 'var(--tt-color-text-green)' },
  { id: 'known', label: 'Known (remembered after 15 days)', word: 'Known', tint: 'var(--tt-color-text-purple)' }
]

// One size for every card's words, whatever their length: a size each made a grid of them shout (the owner, 16 Dec).
/** A card's print beside its words, and the two steps it gives way by when the words need the room. */
const PRINT_WIDE = ['w-[40%]', 'w-[28%]', 'w-[18%]']
const QUESTION = { md: 'text-[0.9375rem]', lg: 'text-[1.375rem]' }
const ANSWER = { md: 'text-[0.9375rem]', lg: 'text-[1.125rem]' }

/** A number from 0 to 1 that is always this card's: where its sheet was cut from, how its print was stuck on. */
const chance = (id: string, salt: number): number => {
  let hash = 2166136261 ^ salt
  for (const letter of id) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

/** The room round a sheet its shadow falls in, in the sheet's own units. */
const ROOM = 12
type Stock = { cut: React.CSSProperties; room: React.CSSProperties; shade: string; edge: string }
const stocks = new Map<string, Stock>()
/**
 * Paper cut by the digest's own deckle (digest-prints.tsx), as its pile of prints is: one of six cuts, so a grid of
 * hundreds shares six pictures of a shadow and an edge instead of each card blurring its own.
 */
const stockOf = (id: string, w: number, h: number): Stock => {
  const name = `${w} by ${h}, ${Math.floor(seeded(id)() * 6)}`
  const kept = stocks.get(name)
  if (kept) return kept
  const d = deckled(w, h, seeded(name))
  const drawn = (paths: string): string => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-ROOM} ${-ROOM} ${w + ROOM * 2} ${h + ROOM * 2}' preserveAspectRatio='none'><filter id='n' x='-10%' y='-10%' width='125%' height='125%'><feGaussianBlur stdDeviation='0.45'/></filter><filter id='f' x='-20%' y='-20%' width='145%' height='150%'><feGaussianBlur stdDeviation='2.2'/></filter>${paths}</svg>`)}")`
  const stock: Stock = {
    cut: cutTo(d, w, h),
    room: { inset: `${(-ROOM / h) * 100}% ${(-ROOM / w) * 100}%` },
    shade: drawn(`<path d='${d}' transform='translate(1.1 1.9)' fill='rgb(30 18 8)' fill-opacity='0.75' filter='url(#f)'/>`),
    edge: drawn(`<path d='${d}' transform='translate(0.5 0.65)' fill='rgb(38 24 12)' fill-opacity='0.6' filter='url(#n)'/><path d='${d}' transform='translate(0.24 0.34)' fill='#8f6f4a'/><path d='${d}' transform='translate(-0.14 -0.2)' fill='#fff6e4'/>`)
  }
  stocks.set(name, stock)
  return stock
}
/** What lies under a sheet: the shadow it throws, which slips away as the card is lifted, and its cut edge. */
const Under = ({ stock }: { stock: Stock }): React.JSX.Element => (
  <>
    <span aria-hidden className="mf-cut-shade pointer-events-none absolute" style={{ ...stock.room, backgroundImage: stock.shade }} />
    <span aria-hidden className="mf-cut-edge pointer-events-none absolute" style={{ ...stock.room, backgroundImage: stock.edge }} />
  </>
)

/**
 * One card as a poster. A click (or Space with the focus on it) turns it over
 * to its answer; ⌘- and ⇧-click pick it. Only a known card (remembered after
 * 15 days) carries a sheen: its reward, and nothing else shines.
 *
 * A real card (the owner, 16 Dec, of flat tinted tiles: "cards look tacky as hell"; then "lean more into it. more
 * realism"; 17 Dec, of the digest's pile of prints: "why dont review cards also look something like this?"): cream stock
 * with a fine grain, its edge deckled, toned where it is worn, and cut from its own part of the sheet so no two are
 * alike. In the grid it lies a little turned, its blank margin over its neighbour's and never over its words. Nothing is
 * ruled on it ("rather dont have em"). A picture is a smaller deckled print in the digest's sepia, its own colours back
 * while the card is pointed at or turned over; "Forgotten 2 times" is a rubber stamp. Nothing is drawn to fill a card
 * that has no picture, and the question is always whole ("whats even the point if i cant even read the content").
 */
export function Poster({ card, over, onTurn, picked, onPick, question, answer, note, size = 'md' }: {
  card: BrowsedCard
  over: boolean
  onTurn: (over: boolean) => void
  picked: boolean
  onPick: (event: React.PointerEvent) => void
  question: React.ReactNode
  answer: string
  /** What needs work on it ("Forgotten 2 times"), said on the card over its foot. */
  note?: React.ReactNode
  size?: 'md' | 'lg'
}): React.JSX.Element {
  const tint = cardTint(card)
  const lean = useLean()
  const stage = STAGES.find((one) => one.id === (card.known ? 'known' : card.stage)) ?? STAGES[0]
  // Its head says its deck: a name short enough to say whole. The book and page it came from can run to a full
  // citation, which a head line would cut ("Lives of the Pai…"), so that is said on the back, under the answer it vouches for.
  const where = card.made === 'deck' ? card.source : card.tags[0] ? deckTitle(card.tags[0]) : ''
  const from = (card.made === 'deck' ? [card.at] : [card.source, card.at]).filter(Boolean).join(', ')
  // One phrase beside it: set aside, not studied yet, or when it is next asked. How well it is known is the dot's
  // colour, the colour of its count over the cards, and said in words to a pointer resting on it.
  const when = card.paused ? 'paused' : card.dueAt ? dueShort(card) : 'not studied'
  const known = when === 'not studied' ? stage.label : `${stage.word} · ${when}`
  const [lost, setLost] = useState(false)
  // How far its print gives way to its words, each side its own: 40% of the card, then 28%, then 18%. A long question
  // beside a print at 40% ran past its room and scrolled inside the card, its first line cut off at the top and its
  // answer faded mid-sentence (the owner, 18 Dec: "why do you keep fucking up the text"). The words keep the one size
  // every card wears ("concistent font size please"); only the print steps aside, and only as far as the words need.
  const [gives, setGives] = useState<{ front: number; back: number }>({ front: 0, back: 0 })
  const giveWay = (side: 'front' | 'back') => (over: boolean): void => setGives((was) => (over && was[side] < 2 ? { ...was, [side]: was[side] + 1 } : was))
  // Wide enough that a neighbour's edge, at its most turned, lies on bare paper.
  const pad = size === 'lg' ? 'p-6' : 'p-5 @max-[40rem]/page:p-4'
  const stock = stockOf(card.id, 150, 100)
  const print = stockOf(card.id, 62, 66)
  // How it was put down: its turn, and how far from its place.
  const lies = seeded(card.id)
  // Its picture, a print under the head line: the same on both sides, so the card turned over is the same card.
  const picture = (shown: boolean, give = 0): React.ReactNode => {
    const image = card.occlusion
      ? <CoveredPicture occlusion={card.occlusion} shown={shown} all={card.occlusion.hide === 'all'} fit="max-h-full" />
      : card.picture && !lost && <Decoded src={small(card.picture, 640)} onError={() => setLost(true)} className="absolute inset-0 h-full w-full object-cover" />
    return image && (
      <div data-poster-picture data-gives={give || undefined} className={`mf-poster-print relative h-full ${PRINT_WIDE[give]} shrink-0 self-start`}>
        <Under stock={print} />
        <div className="mf-poster-white absolute inset-0 p-[5px]" style={print.cut}><div className="relative grid size-full place-items-center overflow-hidden">{image}</div></div>
      </div>
    )
  }
  const face = (side: 'front' | 'back', children: React.ReactNode): React.JSX.Element => (
    <div className="relative">
      <Under stock={stock} />
      {/* Picked, or under the keys: a band of colour along its own cut, under the card. */}
      <span aria-hidden data-card-mark className={`pointer-events-none absolute -inset-[3px] bg-[var(--tt-brand-color-400)] ${picked ? '' : 'opacity-0 group-focus-visible/card:opacity-100'}`} style={stock.cut} />
      <div data-card-face={side} className={`mf-poster @container relative flex aspect-[3/2] w-full @max-[40rem]/page:aspect-[4/3] min-w-0 flex-col ${pad}`} style={{ ...stock.cut, '--tint': tint, '--cut': `${Math.round(chance(card.id, 1) * 320)}px ${Math.round(chance(card.id, 2) * 320)}px`, '--stuck': `${(chance(card.id, 3) * 2.2 - 1.1).toFixed(2)}deg` } as React.CSSProperties}>
        <div data-poster-head className="flex shrink-0 items-start justify-between gap-3 pb-2.5 text-xs leading-4 text-(--mf-muted-strong)">
          {side === 'back'
            ? <span data-poster-side className="font-medium">Answer</span>
            : <span data-poster-where className="min-w-0 font-medium text-(--mf-deck-ink) text-balance [overflow-wrap:anywhere]">{where}</span>}
          <Tip label={known}>
            <span data-card-stage={stage.id} className="flex shrink-0 items-center gap-1.5">
              <span aria-hidden className="mf-poster-dot size-1.5 shrink-0 rounded-full" style={{ '--dot': stage.tint } as React.CSSProperties} />{when}
            </span>
          </Tip>
        </div>
        {/* The print beside the words, as on a card you would make. */}
        <div className="flex min-h-0 flex-1 gap-3">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}{note && <div data-poster-note className="flex shrink-0 pt-2">{note}</div>}</div>
          {picture(side === 'back', gives[side])}
        </div>
        {/* The lamp: a soft light where the pointer is. */}
        <span aria-hidden className="mf-poster-lamp pointer-events-none absolute inset-0" />
        {card.known && <span aria-hidden data-card-sheen className="mf-poster-sheen pointer-events-none absolute inset-0" />}
      </div>
    </div>
  )
  const asked = card.prompt.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  return (
    <div ref={lean.ref} {...lean.handlers} data-pick={`nugget:${card.id}`} tabIndex={0} role="button" aria-selected={picked} aria-label={`${card.prompt}. ${known}`} data-turned={over || undefined} data-set-aside={card.paused ? '' : undefined}
      className={`mf-lean group/card min-w-0 outline-none ${size === 'md' ? 'mf-laid' : ''}`}
      style={{ '--lie': `${(lies() * 4.4 - 2.2).toFixed(2)}deg`, '--slide': `${(lies() * 14 - 7).toFixed(1)}px ${(lies() * 10 - 5).toFixed(1)}px` } as React.CSSProperties}
      onPointerUpCapture={(event) => (event.metaKey || event.shiftKey) && !event.altKey && (event.stopPropagation(), onPick(event))}>
      <Flip over={over} onTurn={(to) => (chime('tap'), onTurn(to))}
        front={face('front',
          <FitWords of={asked} onOver={card.picture || card.occlusion ? giveWay('front') : undefined} data-poster-question className={`font-heading font-medium leading-[1.35] text-pretty text-foreground [overflow-wrap:break-word] ${QUESTION[size]}`}>{question}</FitWords>
        )}
        back={face('back', <>
          <FitWords of={answer} onOver={card.picture || card.occlusion ? giveWay('back') : undefined} data-poster-answer className={`leading-[1.45] text-pretty text-foreground [overflow-wrap:break-word] ${ANSWER[size]}`}>{answer || 'No answer yet'}</FitWords>
          {from && <span data-poster-from className="shrink-0 pt-2 text-xs leading-4 text-pretty text-(--mf-muted-strong) [overflow-wrap:anywhere]">{from}</span>}
        </>)} />
    </div>
  )
}

/**
 * "Flip through": one group as a cover flow. The card in the middle stands
 * flat and large; the rest lean away on each side and fade. ← and → (or a
 * click on one) bring the next to the middle, Space turns it over.
 */
export function FlipThrough({ cards, render, at, onAt }: { cards: BrowsedCard[]; render: (card: BrowsedCard, centre: boolean) => React.ReactNode; at: number; onAt: (at: number) => void }): React.JSX.Element {
  // Two a side, a clear gap between each; the next one out is there only to fade in from nothing.
  // Only the seven round the middle are looked at, never the whole run: a deck of 30,000 steps as fast as one of 30.
  const from = Math.max(0, at - 3)
  const near = cards.slice(from, at + 4).map((card, k) => ({ card, n: from + k }))
  return (
    <div data-flip-through className="relative flex h-[30rem] items-center justify-center overflow-hidden [perspective:1400px]">
      {near.map(({ card, n }) => {
        const off = n - at
        const side = Math.sign(off)
        const away = Math.abs(off)
        const transform = off === 0 ? 'translateX(0) translateZ(0) rotateY(0deg)' : `translateX(${side * (6 + away * 9.5)}rem) translateZ(-${100 + away * 60}px) rotateY(${-side * 48}deg)`
        return (
          <div key={card.id} data-flip-at={off} onClickCapture={(event) => off !== 0 && (event.stopPropagation(), chime('tap'), onAt(n))}
            aria-hidden={away > 2 || undefined} className={`mf-flow absolute w-64 ${away > 2 ? 'invisible' : ''}`} style={{ transform, zIndex: 100 - away, opacity: away > 2 ? 0 : 1 }}>
            {render(card, off === 0)}
            {/* Further out, further into the page's own colour: a solid veil, never see-through text. */}
            {away > 0 && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[5px] bg-background" style={{ opacity: away * 0.28 }} />}
          </div>
        )
      })}
      <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-control text-muted-foreground tabular-nums">{num(at + 1)} of {num(cards.length)} · ← → to move, Space turns it over</div>
    </div>
  )
}

/**
 * A long run of cards drawn only near the screen: cut into runs of 24, each
 * drawn while within a screen's height of what shows and kept, when away, as
 * an empty space of the height it last had. So a book of 5,000 cards scrolls as
 * one grid while only a few dozen cards exist at once.
 */
export function Windowed<T>({ items, render, className }: { items: T[]; render: (item: T) => React.ReactNode; className: string }): React.JSX.Element {
  const runs: T[][] = []
  for (let at = 0; at < items.length; at += 24) runs.push(items.slice(at, at + 24))
  // The height a drawn run took, for the runs not yet drawn.
  const usual = useRef(1200)
  // Each run's cards are made only when it is near: a far run costs one empty box.
  return <>{runs.map((run, at) => <Run key={at} first={at === 0} usual={usual} className={className} draw={() => run.map(render)} />)}</>
}

function Run({ first, usual, className, draw }: { first: boolean; usual: React.RefObject<number>; className: string; draw: () => React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement | null>(null)
  const [near, setNear] = useState(first)
  const [height, setHeight] = useState<number | null>(null)
  useEffect(() => {
    const node = box.current
    if (!node) return
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && node.offsetHeight) setHeight(node.offsetHeight)
      setNear(entry.isIntersecting)
    }, { rootMargin: '200% 0px' })
    watch.observe(node)
    return () => watch.disconnect()
  }, [])
  // The first run on screen, marked once drawn: the moment the page shows cards.
  useEffect(() => {
    if (first && near) performance.mark('cards:first-run')
  }, [first, near])
  // Measured once drawn, so the space it leaves when away is its own.
  useEffect(() => {
    if (near && box.current?.offsetHeight) usual.current = box.current.offsetHeight
  })
  return (
    <div ref={box} data-card-run={near ? 'drawn' : 'away'} className={near ? className : undefined} style={near ? undefined : { height: height ?? usual.current }}>
      {near ? draw() : null}
    </div>
  )
}
