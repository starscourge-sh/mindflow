import type { BlockColor } from '@/extensions/block-color'
import type { EngravedShape } from '../../../../main/engrave'
import type { Occlusion } from '../../../../main/occlusion'
import { lies } from '@/lib/card-art'
import { small } from '@/lib/small-picture'
import { cn } from '@/lib/cn'
import { CoveredPicture, shapeOf } from './covered-picture'
import { Engraved, type Print } from './print'
import { Decoded } from './ui'
import './card-face.css'

/**
 * A study card's side, wherever one is drawn: Review, All cards, “Flip through”, a finished day (card-face.css). The words
 * large, their deck under them, and one framed picture: the card's own in its colours, whole across the top when it is wide,
 * else on the right; or an engraving in the ink of the words (lib/card-art.ts says which). Printed on print.css's cut card.
 */
export type Lay = 'tall' | 'wide' | 'cover' | 'words'

/** How large a question is set, by how much it asks: 0 the largest. */
export const sizeOf = (words: string): number => [24, 50, 78, 130, 240].filter((most) => words.length > most).length
/** How an answer is set, by its length: a word or two large, a sentence, a paragraph smaller, and past that the whole card for it. */
export function longOf(answer: string, pictured: boolean): 'big' | 'mid' | 'long' | 'very' | undefined {
  const [n, lines] = [answer.length, answer.trim().split('\n').length]
  if (lines > 3 || n > 190) return !pictured && (n > 460 || lines > 5) ? 'very' : 'long'
  return n <= 24 && lines === 1 ? 'big' : n > 84 || lines > 1 ? 'mid' : undefined
}
/** Where a card's picture lies: nothing of its own, an engraving on the right. */
export const layOf = ({ own, occlusion }: { own?: string | null; occlusion?: Occlusion | null }): Lay | undefined =>
  occlusion ? (shapeOf(occlusion.src) >= 1.15 ? 'cover' : 'tall') : own ? (lies(own) ? 'wide' : 'tall') : undefined

export type Panel = { /** The card's own picture. */ own?: string | null; occlusion?: Occlusion | null; card?: string; shown?: boolean; /** What is engraved when it has none; null while not known. */ print: Print | null }
export function CardPanel({ own, occlusion, card, shown = false, print, lay, stock, paper, tiny = false, all, picking = false, onLost, className, children, ...data }: Panel & { lay?: Lay; stock: BlockColor; paper?: boolean; /** On a small card. */ tiny?: boolean; /** Every cover off. */ all?: boolean; /** One of many to pick from: its picture as it is until it is cut. */ picking?: boolean; onLost?: () => void; className?: string; children?: React.ReactNode } & { [data: `data-${string}`]: string | number | boolean | undefined }): React.JSX.Element {
  const as: EngravedShape = lay === 'wide' || lay === 'cover' ? 'band' : tiny ? 'small' : 'full'
  return (
    <div data-lit={tiny ? undefined : ''} data-covers={occlusion ? '' : undefined} className={cn('mf-side-panel', className)} {...data}>
      {occlusion ? <CoveredPicture occlusion={occlusion} card={card} shown={shown} all={all} cut={tiny} moving={!tiny} />
        : own ? <Decoded src={tiny ? small(own, 640) : small(own, 1280)} onError={onLost} />
          : print && <Engraved of={print} as={as} stock={stock} paper={paper} meanwhile={picking && 'src' in print ? small(print.src, 256) : undefined} />}
      {children}
    </div>
  )
}

/** One side of a card: its stock (or its paper, the answer's side), how its picture lies, and what is on it. */
export function CardSide({ stock, paper = false, lay, tiny = false, close = !tiny, className, children, ...rest }: { stock: BlockColor | 'plain'; paper?: boolean; lay?: Lay; tiny?: boolean; /** Looked at close: its paper's tooth is printed too. Never one of many. */ close?: boolean } & React.HTMLAttributes<HTMLDivElement> & { [data: `data-${string}`]: string | number | boolean | undefined }): React.JSX.Element {
  return (
    <div data-stock={stock} data-paper={paper || undefined} data-lay={lay} data-small={tiny || undefined} data-close={close ? '' : undefined} className={cn('mf-cut mf-side', className)} {...rest}>
      {children}
    </div>
  )
}

/** Three sheets on one another: the deck a card is of. */
export const DeckMark = (): React.JSX.Element => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h12a2 2 0 0 1 2 2v10" /><rect x="3" y="7" width="14" height="13" rx="2" /></svg>
)
/** “3/21”: where a card is in its sitting. */
export const CardNumber = ({ at, of }: { at: number; of: number }): React.JSX.Element => (
  <span className="mf-no" data-long={`${at}${of}`.length > 5 || undefined} aria-label={`Card ${at} of ${of}`}>{at}<i>/</i>{of}</span>
)
