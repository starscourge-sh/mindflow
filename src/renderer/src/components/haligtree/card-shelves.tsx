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
import { tagTint } from './tag-icon'
import type { BrowsedCard } from './card-browser'

/**
 * All cards drawn as cards: a grid of single card faces, and "Flip through"
 * (a cover flow of the cards on show). Never a stack: a stack is a deck, on
 * the Decks tab. Every card is an index card: cream stock, its
 * deck and when it is next asked on the head line over a rule in the deck's colour, then
 * the question whole and large on the ruled lines, a snip's picture over it when it has one.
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

// The sizes a card's words are tried at, largest first (fit-words.tsx): a short question stands large, a long one is
// smaller and still whole.
const QUESTION = { md: ['1.375rem', '1.125rem', '0.9375rem', '0.8125rem'], lg: ['1.875rem', '1.5rem', '1.25rem', '1.0625rem'] }
const ANSWER = { md: ['0.9375rem', '0.8125rem', '0.75rem'], lg: ['1.125rem', '1rem', '0.875rem'] }

/**
 * One card as a poster. A click (or Space with the focus on it) turns it over
 * to its answer; ⌘- and ⇧-click pick it. Only a known card (remembered after
 * 15 days) carries a sheen: its reward, and nothing else shines.
 *
 * A real index card (the owner, 16 Dec, of flat tinted tiles: "cards look tacky as hell"): cream paper in every look, a
 * light one or a dark, and ruled, so a short question stands on a card and not over an empty slab. The words are the card:
 * one with a picture wears it as a print under the head line, the same height on every card, the question under it. Nothing is drawn
 * to fill a card that has no picture: the shape that stood there took the room the question needed, and the question
 * was cut after three lines (the owner, 16 Dec: "whats even the point if i cant even read the content").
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
  const pad = size === 'lg' ? 'p-6' : 'p-4'
  // The ruled lines run from edge to edge of the card, under its words.
  const lines = `mf-poster-lines pt-0.5 ${size === 'lg' ? '-mx-6 px-6' : '-mx-4 px-4'}`
  // Its picture, a print under the head line: the same on both sides, so the card turned over is the same card.
  const picture = (shown: boolean): React.ReactNode => {
    const band = 'mf-poster-print relative mt-3 mb-1 h-[42%] shrink-0 overflow-hidden rounded-[2px]'
    if (card.occlusion) return <div data-poster-picture className={`${band} grid place-items-center bg-foreground/[0.05]`}><CoveredPicture occlusion={card.occlusion} shown={shown} all={card.occlusion.hide === 'all'} fit="max-h-full" /></div>
    if (card.picture && !lost) return <div data-poster-picture className={band}><Decoded src={small(card.picture, 640)} onError={() => setLost(true)} className="absolute inset-0 h-full w-full object-cover" /></div>
    return null
  }
  const pictured = !!card.occlusion || (!!card.picture && !lost)
  const face = (side: 'front' | 'back', children: React.ReactNode): React.JSX.Element => (
    <div data-card-face={side} className={`mf-poster @container relative flex aspect-[4/5] w-full min-w-0 flex-col overflow-hidden rounded-[5px] ${pad} ${picked ? 'ring-2 ring-[var(--tt-brand-color-400)]' : ''}`} style={{ '--tint': tint } as React.CSSProperties}>
      <div data-poster-head className={`mf-poster-head flex shrink-0 items-end justify-between gap-3 pb-2 text-xs leading-4 text-(--mf-muted-strong) ${size === 'lg' ? '-mx-6 -mt-2 px-6' : '-mx-4 -mt-1.5 px-4'}`}>
        {side === 'back'
          ? <span data-poster-side className="font-medium">Answer</span>
          : <span data-poster-where className="min-w-0 text-balance [overflow-wrap:anywhere]">{where}</span>}
        <Tip label={known}>
          <span data-card-stage={stage.id} className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden className="mf-poster-dot size-1.5 shrink-0 rounded-full" style={{ '--dot': stage.tint } as React.CSSProperties} />{when}
          </span>
        </Tip>
      </div>
      {picture(side === 'back')}
      {children}
      {note && <div data-poster-note className="flex shrink-0 pt-2">{note}</div>}
      {/* The lamp: a soft light where the pointer is. */}
      <span aria-hidden className="mf-poster-lamp pointer-events-none absolute inset-0" />
      {card.known && <span aria-hidden data-card-sheen className="mf-poster-sheen pointer-events-none absolute inset-0" />}
    </div>
  )
  const asked = card.prompt.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  return (
    <div ref={lean.ref} {...lean.handlers} data-pick={`nugget:${card.id}`} tabIndex={0} role="button" aria-selected={picked} aria-label={`${card.prompt}. ${known}`} data-turned={over || undefined} data-set-aside={card.paused ? '' : undefined}
      className="mf-lean min-w-0 rounded-[5px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onPointerUpCapture={(event) => (event.metaKey || event.shiftKey) && !event.altKey && (event.stopPropagation(), onPick(event))}>
      <Flip over={over} onTurn={(to) => (chime('tap'), onTurn(to))}
        front={face('front',
          // Under a picture the question takes all the room that is left; alone on the card it keeps air under it.
          <FitWords sizes={QUESTION[size]} ease={pictured ? 1 : 0.72} of={asked} room={lines} data-poster-question
            className="font-heading font-semibold leading-[1.25] tracking-[-0.01em] text-balance text-foreground [overflow-wrap:break-word]">{question}</FitWords>
        )}
        back={face('back', <>
          <FitWords sizes={ANSWER[size]} ease={1} of={answer} room={lines} data-poster-answer className="leading-[1.45] text-pretty text-foreground [overflow-wrap:break-word]">{answer || 'No answer yet'}</FitWords>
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
  const near = cards.map((card, n) => ({ card, n })).filter(({ n }) => Math.abs(n - at) <= 3)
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
