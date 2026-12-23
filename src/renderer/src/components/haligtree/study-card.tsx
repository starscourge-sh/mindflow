import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Variants } from 'motion/react'
import type { Item } from '@/lib/haligtree'
import type { Occlusion } from '../../../../main/occlusion'
import { occlusionOf } from '../../../../main/occlusion'
import { tagsIn } from '../../../../main/tag-words'
import { firstPicture } from '../../../../main/first-pictures'
import { STORED_PICTURE } from '../../../../main/media-words'
import { printsOf, useCardArt, type Worn } from '@/lib/card-art'
import { EASE, shift, still } from '@/lib/motion'
import { small } from '@/lib/small-picture'
import { chime } from '@/lib/sound'
import type { BlockColor } from '@/extensions/block-color'
import { textOf } from '../rot-cards'
import { cardStock } from './card-shelves'
import { CardNumber, CardPanel, CardSide, DeckMark, layOf, longOf } from './card-face'
import { coveredSrc, shapeOf } from './covered-picture'
import { deckTitle } from './decks'
import { engraveAhead, engravedSrc, type Print } from './print'
import { useStock } from '@/lib/stock'
import { Tip } from './ui'

/** What the card being studied is made of, beside its words: its stock, its deck and its pictures. */
export type StudyLook = {
  worn: Worn
  stock: BlockColor
  /** Its deck in words; null when it is in none. */
  deck: string | null
  occlusion: Occlusion | null
  /** Its own picture in the question, and in the answer: one that is only the answer's is never on the question's side. */
  asks: string | null
  answers: string | null
}
type Studied = Pick<Item, 'id' | 'title' | 'prompt' | 'fields' | 'medium'> & { deck?: string | null; body: unknown }
export const deckSaid = (name: string): string => name.replaceAll('::', ' / ')
export function lookOfCard(card: Studied): StudyLook {
  const body = typeof card.body === 'string' ? card.body : JSON.stringify(card.body ?? '')
  const tags = tagsIn(`${card.title ?? ''} ${card.prompt ?? ''} ${textOf(card.body)}`)
  const occlusion = occlusionOf(card.fields)
  // A picture with parts covered is never drawn but covered.
  const asks = occlusion ? null : STORED_PICTURE.exec(card.prompt ?? '')?.[0] ?? null
  const answers = occlusion ? null : firstPicture(body) ?? null
  const source = card.deck || card.medium || null
  return {
    worn: { id: card.id, tags, shared: card.deck, picture: asks ?? answers, source },
    stock: cardStock({ id: card.id, tags, source }),
    deck: card.deck ? deckSaid(card.deck) : tags[0] ? deckTitle(tags[0]) : null,
    occlusion, asks, answers
  }
}
/** The prints on the two sides of the card in front, and the next card's made ready while this one is read. */
export function useStudyPrints(look: StudyLook | null, next: Studied | undefined): { front: Print | null; back: Print | null } {
  const art = useCardArt()
  const ahead = next && lookOfCard(next)
  const { pale } = useStock(ahead?.stock)
  useEffect(() => {
    if (!ahead || !art) return
    // Once this card has been looked at for a moment: never in the way of its own first frames.
    const soon = setTimeout(() => requestIdleCallback(() => {
      if (ahead.occlusion) return [false, true].forEach((shown) => void Object.assign(new Image(), { src: coveredSrc(ahead.worn.id, ahead.occlusion!, shown, true) }))
      const prints = printsOf(ahead.worn, art)
      for (const [own, print, paper] of [[ahead.asks, prints.front, false], [ahead.answers ?? ahead.asks, prints.back, true]] as const)
        if (own) Object.assign(new Image(), { src: small(own, 1280) })
        else if (print) void engraveAhead(engravedSrc(print, 'full', pale && !paper))
    }), 1250)
    return () => clearTimeout(soon)
  }, [ahead?.worn.id, art, pale]) // eslint-disable-line react-hooks/exhaustive-deps
  return look ? printsOf(look.worn, art) : { front: null, back: null }
}

/** How far a side's picture gives way to its words: a step, another, then all of it. Each card starts from none. */
export function useGives(key: string): [number, (more: boolean) => void] {
  const [gives, setGives] = useState({ key, by: 0 })
  const by = gives.key === key ? gives.by : 0
  return [by, (more) => { if (more && by < 3) setGives({ key, by: by + 1 }) }]
}

type Long = ReturnType<typeof longOf>
/** An answer's sizes, the largest first; past the last it scrolls. */
const SIZES: (Long | 'full')[] = ['big', undefined, 'mid', 'full', 'long']
/**
 * The words of an answer: in the size its length asks for, or the first smaller one the card has room for (a paragraph
 * tries the size above its own first, so it fills its card). Longer than that they scroll in the card, its foot fading
 * while more waits.
 */
export function AnswerWords({ long: asked, children }: { long: Long; children: React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [less, setLess] = useState(0)
  const long = asked === 'very' ? asked : SIZES[Math.min(SIZES.length - 1, SIZES.indexOf(asked === 'long' ? 'full' : asked) + less)]
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = (): void => void el.toggleAttribute('data-more', el.scrollTop + el.clientHeight < el.scrollHeight - 4)
    // Before it is seen: the words never show in one size and then in another.
    const fit = (): void => (long !== 'long' && long !== 'very' && el.clientHeight < el.scrollHeight - 4 ? flushSync(() => setLess((n) => n + 1)) : read())
    read()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    if (el.firstElementChild) watch.observe(el.firstElementChild)
    el.addEventListener('scroll', read, { passive: true })
    return () => (watch.disconnect(), el.removeEventListener('scroll', read))
  }, [long])
  const wordy = long === 'long' || long === 'very'
  return <div ref={box} className={`mf-answer ${wordy ? 'mf-clear flex-1' : ''}`} data-long={long} tabIndex={wordy ? 0 : undefined}>{children}</div>
}

/** The next cards, lying under the one in front, up to three, each in its own deck's stock; and the shadow they all cast. */
export function Pile({ cards, at }: { cards: Studied[]; at: number }): React.JSX.Element {
  // Never quite straight: each lies a hair to one side, and keeps its place as it comes up.
  const across = (n: number): number => [0, 1.5, -1.5, 1][n % 4]
  return (
    <>
      <span aria-hidden className="mf-card-pile">
        {cards.map((card, n) => (
          <i key={`${card.id}-${at + n}`} data-pile={n} style={{ zIndex: -n, transform: `translate(${across(at + n)}px, ${n * 8}px)` }}><b className="mf-cut" data-stock={lookOfCard(card).stock} /></i>
        )).reverse()}
      </span>
      <span aria-hidden className="mf-ground" />
    </>
  )
}

/** How a card goes: graded, off to the right; missed, round behind the pile; put off, down; taken back, it fades and the last one returns. */
export type Leaving = 'away' | 'under' | 'down' | 'back'
export type Coming = 'pile' | 'back' | 'first'
const at = (x: string, y: string, turn = 0): string => shift(`translate(${x}, ${y}) rotate(${turn}deg)`)
const HOME = at('0px', '0px')
/** The card's own moves; how it goes and comes is read as it does, a grade by a key being there at once. */
export const flights = (going: { current: Leaving }, coming: { current: Coming }, keyed: () => boolean): Variants => ({
  from: () => coming.current === 'back' ? { opacity: 0, transform: at('48px', '0px') } : coming.current === 'first' ? { opacity: 0, transform: HOME } : { opacity: 1, transform: at('0px', '5px') },
  here: { opacity: 1, transform: HOME, transition: { duration: 0.24, ease: EASE } },
  gone: () => {
    const how = going.current
    if (keyed() || still()) return { opacity: 0, transition: { duration: 0 } }
    if (how === 'back') return { opacity: 0, transition: { duration: 0.16, ease: EASE } }
    if (how === 'under') return { opacity: [1, 1, 1], transform: [HOME, at('62%', '8px', 2), at('0%', '26px')], transition: { duration: 0.62, ease: EASE, times: [0, 0.5, 1] } }
    return { opacity: [1, 1, 0], transform: how === 'down' ? [HOME, at('0%', '46%', -0.6), at('0%', '92%', -1)] : [HOME, at('30%', '-5px', 1), at('60%', '-10px', 2)], transition: { duration: 0.38, ease: EASE, times: [0, 0.5, 1] } }
  }
})
/** Over the card that comes, until, missed, it goes in behind it. */
export const LAYERS = (going: { current: Leaving }, keyed: () => boolean): Variants => ({
  here: { zIndex: 1 },
  gone: () => (going.current === 'under' && !keyed() && !still() ? { zIndex: [2, 2, 0, 0], transition: { duration: 0.62, ease: 'linear', times: [0, 0.5, 0.501, 1] } } : { zIndex: 2, transition: { duration: 0 } })
})
/** The cards under it: they lie there already as the next one comes up, and go at once with the one that leaves. */
export const UNDER = (coming: { current: Coming }): Variants => ({
  from: () => ({ opacity: coming.current === 'first' ? 0 : 1 }),
  here: { opacity: 1, transition: { duration: 0.18, ease: EASE } },
  gone: { opacity: 0, transition: { duration: 0 } }
})
/** Everything round the card: gone at once with it, never left over the next one's. */
export const ROUND: Variants = {
  from: { opacity: 0 },
  here: { opacity: 1, transition: { duration: 0.18, ease: EASE } },
  gone: { opacity: 0, transition: { duration: 0 } }
}

/** The four answers, or two: quiet boxes, the one Space gives filled with its own colour, as is one pointed at. */
export function Answers({ grades, two, back, suggested, onGrade }: { grades: readonly { grade: 1 | 2 | 3 | 4; label: string; hint: string }[]; two: boolean; back: Record<number, string>; suggested: number | null; onGrade: (grade: 1 | 2 | 3 | 4) => void }): React.JSX.Element {
  return (
    <div data-grades={grades.length} className={`mf-grades sticky bottom-0 z-[2] grid gap-2 bg-background py-1 ${two ? 'grid-cols-2' : 'grid-cols-4 @max-[30rem]/page:grid-cols-2'}`}>
      {grades.map(({ grade, label, hint }) => (
        <Tip key={grade} label={`${hint}: back ${back[grade]}`}>
          <button type="button" className="mf-grade" data-tone={grade} data-lean={(suggested ?? 3) === grade || undefined} data-suggested={suggested === grade || undefined} aria-keyshortcuts={String(grade)} onClick={() => onGrade(grade)}>
            <b>{label}</b><span>{back[grade]}</span>
          </button>
        </Tip>
      ))}
    </div>
  )
}

/** A card made from a picture: no turning over. The part asked comes together to answer, what it is said under the picture. */
export function PictureFace({ look, shown, answer, at: here, of, onReveal }: { look: StudyLook; shown: boolean; answer: string; at: number; of: number; onReveal: () => void }): React.JSX.Element {
  const [all, setAll] = useState(false)
  const occlusion = look.occlusion!
  // The label first: the deck's tag and the book's link under it are for the card's page, not for here.
  const said = answer.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#') && !line.startsWith('[')).join(', ')
  const lay = layOf({ occlusion })
  const others = occlusion.covers.some((one) => one.group !== occlusion.ask)
  return (
    <CardSide stock={look.stock} lay={lay} data-picture-face={shown ? 'shown' : 'asked'} data-card-face="front" onClick={() => !shown && onReveal()} className={`mf-picture-card ${shown ? '' : 'cursor-pointer'}`} style={{ '--pic': shapeOf(occlusion.src) } as React.CSSProperties}>
      <CardPanel occlusion={occlusion} card={look.worn.id} shown={shown} all={all} print={null} lay={lay} stock={look.stock} />
      <div className="mf-side-head">
        {/* The picture's own question when it was given one (Anki's Header), on both sides; else the plain one. */}
        <h2 data-picture-question-shown className="mf-ask">{occlusion.question || 'What is hidden?'}</h2>
        <p data-picture-answer className={`mf-ask mf-picture-said ${shown ? '' : 'invisible'}`}>{said || 'Shown on the picture'}</p>
      </div>
      <div className="mf-side-foot">
        <span className="mf-clear grid justify-items-start gap-1">
          {look.deck && <span className="mf-of"><DeckMark /><span className="min-w-0 truncate">{look.deck}</span></span>}
          {others && (
            <button type="button" data-picture-all className={`mf-card-way ${shown ? '' : 'invisible'}`} onClick={(event) => (event.stopPropagation(), chime(all ? 'fold' : 'open'), setAll(!all))}>
              {all ? 'Cover the rest again' : 'Show the whole picture'}
            </button>
          )}
        </span>
        <CardNumber at={here} of={of} />
      </div>
    </CardSide>
  )
}

/** The keys of what can be done with a card not yet turned: “Not today”, “Show the answer”, “Give me a hint”, each with its key. */
export function Acts({ children }: { children: [React.ReactNode, React.ReactNode, React.ReactNode] }): React.JSX.Element {
  return (
    <div className="grid min-h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 @max-[34rem]/page:grid-cols-1 @max-[34rem]/page:justify-items-center">
      <span className="flex flex-wrap items-center gap-1 justify-self-start @max-[34rem]/page:order-2 @max-[34rem]/page:justify-self-center">{children[0]}</span>
      <span className="flex items-center gap-3">{children[1]}</span>
      <span className="flex items-center gap-1 justify-self-end @max-[34rem]/page:order-3 @max-[34rem]/page:justify-self-center">{children[2]}</span>
    </div>
  )
}
