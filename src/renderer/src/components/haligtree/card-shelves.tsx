import { Tip } from './ui'
import { FitWords } from './fit-words'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { chime } from '@/lib/sound'
import { EASING, still } from '@/lib/motion'
import { haligtree } from '@/lib/haligtree'
import { patternOf, printsOf, useCardArt, type Worn } from '@/lib/card-art'
import { watchInView } from '@/lib/in-view'
import { useBeforePaint } from '@/lib/before-paint'
import { daysFromToday, num } from '../../../../main/dates'
import { Flip } from './review-view'
import { HaligtreeEditor } from './haligtree-editor'
import { tagTint } from './tag-icon'
import type { BrowsedCard } from './card-browser'
import type { JSONContent } from '@tiptap/core'
import type { BlockColor } from '@/extensions/block-color'
import { stockOf } from './print'
import { CardPanel, CardSide, DeckMark, layOf, longOf, sizeOf, type Lay } from './card-face'

/**
 * All cards drawn as cards: a grid of single card faces, and "Flip through"
 * (a cover flow of the cards on show). Never a stack: a stack is a deck, on
 * the Decks tab. Each is the card you study, small (card-face.tsx): its question
 * on its deck's own stock, a framed picture beside it, its deck and when it is
 * next asked at its foot; its answer on paper.
 */

/** A group's colour: its tag's own, else one picked from its name. */
export const groupTint = (name: string): string => tagTint(name.replace(/^#/, '').split('-')[0] || name)

/** A card's stock: its first tag's, or its deck's. */
export const cardStock = (card: { id: string; tags: string[]; source?: string | null }): BlockColor => stockOf(card.tags[0] ?? card.source ?? card.id)

/** What its picture is chosen by (lib/card-art.ts). */
export const wornOf = (card: BrowsedCard): Worn => ({ id: card.id, tags: card.tags, shared: card.made === 'deck' ? card.source : null, picture: card.picture, source: card.source })

/** When it is next asked, short. */
export function dueShort(card: BrowsedCard): string {
  if (card.paused) return 'paused'
  if (!card.dueAt) return 'new'
  const days = daysFromToday(card.dueAt)
  return Date.parse(card.dueAt) <= Date.now() ? 'due now' : days <= 0 ? 'later today' : days === 1 ? 'tomorrow' : `in ${num(days)} days`
}

/** How well a card is known, in the order it is learnt: the words and colours the counts over the cards use, and each card's dot. */
export const STAGES: { id: string; label: string; word: string; tint: string }[] = [
  { id: 'new', label: 'Not studied yet', word: 'Not studied', tint: 'var(--tt-color-text-blue)' },
  { id: 'learning', label: 'Learning', word: 'Learning', tint: 'var(--tt-color-text-orange)' },
  { id: 'learnt', label: 'Learnt (gaps under 15 days)', word: 'Learnt', tint: 'var(--tt-color-text-green)' },
  { id: 'known', label: 'Known (remembered after 15 days)', word: 'Known', tint: 'var(--tt-color-text-purple)' }
]

/** How well it is known, as a ring filling with the card's ink. */
const KNOWN: Record<string, number> = { new: 0, learning: 0.34, learnt: 0.67, known: 1 }

/**
 * One card. A click (or Space with the focus on it) turns it over to its answer; ⌘- and ⇧-click pick it.
 *
 * The card you study, small, so a card is one thing wherever it is met (the owner, 23 Dec: "i am now happy with the
 * review re-design"). The question and the answer are always whole ("whats even the point if i cant even read the
 * content"): the picture gives them its room, a step at a time, then all of it; an answer longer than the card has “Read
 * it all”. Nothing on it is drawn for it alone: worn ink is one picture laid over every card, an engraving one file for a
 * whole deck, so a grid of thousands scrolls as plain boxes do.
 */
export function Poster({ card, over, onTurn, picked, onPick, question, answer, note, deck, size = 'md' }: {
  card: BrowsedCard
  over: boolean
  onTurn: (over: boolean) => void
  picked: boolean
  onPick: (event: React.PointerEvent) => void
  question: React.ReactNode
  answer: string
  /** What needs work on it ("Forgotten 2 times"), said at its foot. */
  note?: React.ReactNode
  /** Its first deck as the page names it, a deck inside another with the one it is in. */
  deck?: string
  size?: 'md' | 'lg'
}): React.JSX.Element {
  const tiny = size === 'md'
  const stock = cardStock(card)
  const stage = STAGES.find((one) => one.id === (card.known ? 'known' : card.stage)) ?? STAGES[0]
  // A name short enough to say whole. The book and page it came from can run to a full citation, which one line would
  // cut ("Lives of the Pai…"), so that is said on the back, under the answer it vouches for.
  const where = card.made === 'deck' ? card.source : deck || 'No deck'
  const from = (card.made === 'deck' ? [card.at] : [card.source, card.at]).filter(Boolean).join(', ')
  const when = card.paused ? 'Paused' : card.dueAt ? sentence(dueShort(card)) : 'Not studied'
  const known = when === 'Not studied' ? stage.label : `${stage.word} · ${when.toLowerCase()}`
  const [lost, setLost] = useState(false)
  // How far its picture gives way to its words, each side its own: a step, another, then all of it.
  const [gives, setGives] = useState<{ front: number; back: number }>({ front: 0, back: 0 })
  const [runs, setRuns] = useState(false)
  const giveWay = (side: 'front' | 'back') => (more: boolean): void => {
    setGives((was) => (more && was[side] < 3 ? { ...was, [side]: was[side] + 1 } : was))
    if (side === 'back') setRuns(more)
  }
  const worn = wornOf(card)
  const prints = printsOf(worn, useCardArt())
  const own = card.picture && !lost ? card.picture : null
  // A picture that is the answer is never on the question.
  const asks = own && card.prompt.includes(own) ? own : null
  const said = own && !card.occlusion ? answer.replace(/^Picture · /, '') : answer
  const long = longOf(said, !!(own || card.occlusion))
  const wordy = long === 'long' || long === 'very'
  // Cut where the list was read, or longer than its card.
  const more = said.endsWith('…') || (runs && (wordy || gives.back > 2))
  // Its answer is drawn once it is turned: a grid is mostly questions.
  const turned = useRef(over)
  if (over) turned.current = true
  const [reading, setReading] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const asked = card.prompt.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim() || card.prompt
  const face = (side: 'front' | 'back'): React.JSX.Element => {
    const back = side === 'back'
    const picture = back ? own : asks
    const shape: Lay | undefined = (back && wordy) || gives[side] > 2 ? 'words' : layOf({ own: picture, occlusion: card.occlusion })
    return (
      <CardSide stock={stock} paper={back} lay={shape} tiny={tiny} close={false} data-card-face={side} data-gives={gives[side] && gives[side] < 3 ? gives[side] : undefined}>
        <CardPanel own={picture} occlusion={card.occlusion} card={card.id} shown={back} print={prints[side]} lay={shape} stock={stock} paper={back} tiny={tiny} onLost={() => setLost(true)}
          data-poster-picture={picture || card.occlusion ? '' : undefined} />
        <div className="mf-side-head">
          {back
            ? <FitWords of={said} onOver={giveWay('back')} data-poster-answer="" className="mf-answer" data-long={long}>{said || 'No answer yet'}</FitWords>
            : <FitWords of={asked} onOver={giveWay('front')} data-poster-question="" className="mf-ask" data-size={sizeOf(asked)}>{question}</FitWords>}
        </div>
        <div data-poster-plate className="mf-side-foot mf-clear">
          {back ? <>
            <span data-poster-side className="mf-when">Answer</span>
            {from && <span data-poster-from className="mf-from block text-pretty [overflow-wrap:anywhere]">{from}</span>}
          </> : <>
            {note && <span data-poster-note className="mf-from block">{note}</span>}
            <span data-poster-where className="mf-of"><DeckMark /><span className="min-w-0 text-balance [overflow-wrap:anywhere]">{where}</span></span>
            <Tip label={known}>
              <span data-card-stage={stage.id} className="mf-when"><span aria-hidden className="mf-known" style={{ '--known': KNOWN[stage.id] } as React.CSSProperties} />{when}</span>
            </Tip>
          </>}
        </div>
        {picked && <span aria-hidden data-poster-picked className="mf-card-tick"><Check className="size-4" strokeWidth={3} /></span>}
        {back && more && (
          <button type="button" data-read-all className="mf-read-all" onPointerUp={(event) => event.stopPropagation()} onClick={(event) => (event.stopPropagation(), chime('open'), setReading(true))}>Read it all</button>
        )}
      </CardSide>
    )
  }
  return (
    <div ref={box} data-own-focus="" data-pick={`card:${card.id}`} tabIndex={0} role="button" aria-selected={picked} aria-label={`${card.prompt}. ${known}`} data-turned={over || undefined} data-set-aside={card.paused ? '' : undefined}
      className={`mf-small group/card min-w-0 outline-none ${tiny ? '' : 'mf-card-room'}`}
      onPointerUpCapture={(event) => (event.metaKey || event.shiftKey) && !event.altKey && (event.stopPropagation(), onPick(event))}>
      <Flip over={over} onTurn={(to) => (chime('tap'), onTurn(to))} front={face('front')} back={turned.current ? face('back') : null} />
      {reading && <WholeCard card={card} worn={worn} from={box.current} said={said} where={where} source={from} onClose={() => (setReading(false), box.current?.focus({ preventScroll: true }))} />}
    </div>
  )
}
const sentence = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1)

/** A small card's answer in full: the whole card grows out of the small one, and goes back into it (Esc, or a press outside it). */
function WholeCard({ card, worn, from, said, where, source, onClose }: { card: BrowsedCard; worn: Worn; from: HTMLElement | null; said: string; where: string; source: string; onClose: () => void }): React.JSX.Element {
  const box = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [body, setBody] = useState<JSONContent | string | null>(null)
  useEffect(() => void haligtree.item(card.id).then((full) => setBody((full?.body as JSONContent | string | null) ?? said)), [card.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const grow = (out: boolean): Animation | undefined => {
    const [small, large] = [from?.getBoundingClientRect(), sheet.current?.getBoundingClientRect()]
    if (still() || !small || !large?.width) return undefined
    const there = { transform: `translate(${small.x - large.x}px, ${small.y - large.y}px) scale(${small.width / large.width}, ${small.height / large.height})`, opacity: 0.4 }
    const here = { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 }
    return sheet.current!.animate(out ? [here, there] : [there, here], { duration: 300, easing: EASING, fill: out ? 'forwards' : 'none' })
  }
  useEffect(() => {
    if (!box.current || box.current.open) return
    box.current.showModal()
    grow(false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const close = (): void => {
    if (!box.current || box.current.dataset.going !== undefined) return
    box.current.dataset.going = ''
    chime('fold')
    const going = grow(true)
    if (going) void going.finished.then(onClose, onClose)
    else onClose()
  }
  const stay = (event: React.SyntheticEvent): void => event.stopPropagation()
  return createPortal(
    <dialog ref={box} data-whole-card aria-label={card.prompt} className="mf-whole" onCancel={(event) => (event.preventDefault(), close())}
      onPointerDown={stay} onPointerUp={stay} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') (event.preventDefault(), close()) }}
      onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) close() }}>
      <div ref={sheet} className="mf-card-room origin-top-left">
        <CardSide stock={cardStock(card)} paper lay="words" data-card-face="whole">
          <CardPanel print={patternOf(worn)} stock={cardStock(card)} paper />
          <div className="mf-side-head">
            <p className="mf-asked mf-clear">{card.prompt.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim()}</p>
            <div className="mf-answer mf-clear flex-1" data-long="very" tabIndex={0}>{body !== null && <HaligtreeEditor defaultContent={body} kind="preview" />}</div>
          </div>
          <div className="mf-side-foot mf-clear"><span className="mf-of"><DeckMark />{[where, source].filter(Boolean).join(' · ')}</span></div>
          <button type="button" className="mf-read-all" onClick={close}>Close</button>
        </CardSide>
      </div>
    </dialog>,
    document.body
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
            aria-hidden={away > 2 || undefined} className={`mf-flow absolute w-80 ${away > 2 ? 'invisible' : ''}`} style={{ transform, zIndex: 100 - away, opacity: away > 2 ? 0 : 1 }}>
            {render(card, off === 0)}
            {/* Further out, further into the page's own colour: a solid veil, never see-through text. */}
            {away > 0 && <span aria-hidden className="pointer-events-none absolute inset-0 bg-background" style={{ opacity: away * 0.28 }} />}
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
  // The height a whole drawn run took, for the runs not yet drawn. Taken from the last run too, which is seldom whole,
  // it left the page a third too short after "Show more", and its end moved away as you came to it (24 Dec).
  const usual = useRef(1200)
  // Each run's cards are made only when it is near: a far run costs one empty box.
  return <>{runs.map((run, at) => <Run key={at} first={at === 0} full={run.length / 24} usual={usual} className={className} draw={() => run.map(render)} />)}</>
}

function Run({ first, full, usual, className, draw }: { first: boolean; /** How much of a whole run it holds: 1, but for the last. */ full: number; usual: React.RefObject<number>; className: string; draw: () => React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement | null>(null)
  const [near, setNear] = useState(first)
  const [height, setHeight] = useState<number | null>(null)
  useEffect(() => {
    const node = box.current
    if (!node) return
    return watchInView(node, (seen) => {
      if (!seen && node.offsetHeight) setHeight(node.offsetHeight / full)
      setNear(seen)
    }, { ahead: '100% 0px' })
  }, [full])
  // The first run on screen, marked once drawn: the moment the page shows cards.
  useEffect(() => {
    if (first && near) performance.mark('cards:first-run')
  }, [first, near])
  // Measured once drawn, so the space it leaves when away is its own.
  useBeforePaint(() => [near && full === 1 ? box.current : null], () => { usual.current = box.current?.offsetHeight || usual.current }, [near, full])
  return (
    <div ref={box} data-card-run={near ? 'drawn' : 'away'} className={near ? className : undefined} style={near ? undefined : { height: (height ?? usual.current) * full }}>
      {near ? draw() : null}
    </div>
  )
}
