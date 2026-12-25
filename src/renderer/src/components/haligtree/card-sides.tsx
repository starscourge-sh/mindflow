import type { JSONContent } from '@tiptap/core'
import type { Item } from '@/lib/haligtree'
import { readWithoutTags } from '../../../../main/tag-words'
import { withoutFirstPicture } from '@/lib/answer-picture'
import { printsOf, useCardArt } from '@/lib/card-art'
import { textOf } from '../rot-cards'
import { CardPanel, CardSide, DeckMark, layOf, longOf, sizeOf, type Lay } from './card-face'
import { FitWords } from './fit-words'
import { HaligtreeEditor } from './haligtree-editor'
import type { Print } from './print'
import { AnswerWords, lookOfCard, useGives, type StudyLook } from './study-card'
import { WithPictures } from './with-pictures'

type Card = Pick<Item, 'id' | 'title' | 'prompt' | 'fields' | 'medium'> & { deck?: string | null; body: unknown }
/** A card's question, or its name when it has none; its first picture is in the card's panel. */
const askedOf = (card: Pick<Item, 'prompt' | 'title'>): string => (card.prompt || card.title || 'New note').replace(/!\[[^\]]*\]\([^)]*\)/, '').trim()

/** The deck a card is of: under its question, or beside it under a picture that lies across the top. */
export const DeckLine = ({ of }: { of: string | null }): React.JSX.Element | null =>
  of ? <p className="mf-of mf-clear"><DeckMark /><span className="min-w-0 text-balance [overflow-wrap:anywhere]">{of}</span></p> : null

/** The question's side with nothing to type in it or change: a card that keeps slipping, one being learnt, one practised. */
export function AskedSide({ card, shown = false }: { card: Card; /** The covered part of its picture taken off. */ shown?: boolean }): React.JSX.Element {
  const art = useCardArt()
  const look = lookOfCard(card)
  const [gives, onOver] = useGives(card.id)
  const words = askedOf(card) || (look.occlusion ? 'What is hidden?' : '')
  const lay: Lay | undefined = gives > 2 && !look.occlusion ? 'words' : layOf({ own: look.asks, occlusion: look.occlusion })
  const across = lay === 'wide' || lay === 'cover'
  return (
    <CardSide stock={look.stock} lay={lay} data-card-face="front" data-gives={gives && gives < 3 ? gives : undefined}>
      <CardPanel own={look.asks} occlusion={look.occlusion} card={card.id} shown={shown} print={printsOf(look.worn, art).front} lay={lay} stock={look.stock} />
      <div className="mf-side-head">
        <FitWords of={words} onOver={onOver}><h2 className="mf-ask" data-size={sizeOf(words)}><WithPictures text={words} /></h2></FitWords>
        {!across && <DeckLine of={look.deck} />}
      </div>
      <div className="mf-side-foot">{across && <DeckLine of={look.deck} />}</div>
    </CardSide>
  )
}

/**
 * The answer's side, on paper: what it answers, small over a rule, then the answer as it was written, beside its picture.
 * `whole`: a sentence said whole in their place, its missing word come together where it stands.
 */
export function SaidSide({ look, print, asked, said, body, whole, again, foot, ...rest }: {
  look: StudyLook; print: Print | null; asked?: React.ReactNode; /** The answer in words, for the size it is set in. */ said: string; body: unknown; whole?: React.ReactNode; /** Drawn anew when this changes. */ again?: React.Key; foot?: React.ReactNode
} & React.HTMLAttributes<HTMLDivElement>): React.JSX.Element {
  // A picture that is only its answer's is on this side alone.
  const picture = look.answers ?? look.asks
  const long = longOf(said, !!picture)
  const lay: Lay | undefined = long === 'very' ? 'words' : layOf({ own: picture })
  return (
    <CardSide stock={look.stock} paper lay={lay} data-card-face="back" data-answer-side {...rest}>
      <CardPanel own={picture} print={print} lay={lay} stock={look.stock} paper />
      <div className="mf-side-head">
        {whole ?? <>
          <p className="mf-asked mf-clear">{asked}</p>
          <AnswerWords key={again} long={long}>
            <HaligtreeEditor defaultContent={((picture && picture === look.answers ? withoutFirstPicture(body, picture) : body) as JSONContent | string | null) ?? ''} kind="preview" />
          </AnswerWords>
        </>}
      </div>
      <div className="mf-side-foot">{lay === 'wide' && <DeckLine of={look.deck} />}{foot}</div>
    </CardSide>
  )
}

/** The answer's side of a card shown as it is. */
export function ItsAnswer({ card }: { card: Card }): React.JSX.Element {
  const look = lookOfCard(card)
  return <SaidSide look={look} print={printsOf(look.worn, useCardArt()).back} asked={<WithPictures text={askedOf(card)} small />} said={readWithoutTags(textOf(card.body)).trim()} body={card.body} />
}
