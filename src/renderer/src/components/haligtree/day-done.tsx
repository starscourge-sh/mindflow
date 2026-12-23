import { useState } from 'react'
import temeraire from '@/assets/scenery/fighting-temeraire.webp'
import { Button } from '@/components/ui/button'
import { patternOf, printsOf, useCardArt } from '@/lib/card-art'
import type { Due } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { CardPanel, CardSide } from './card-face'
import { MiniStamp } from './print'
import { Flip } from './review-view'
import { lookOfCard } from './study-card'

/**
 * How Review says something in place of a card: a stamp (print.css). The day finished is a paper one, its panel a sheet of
 * small stamps, one for each of the last cards done; nothing due is one in a deck's stock with Haligtree's own crest. The
 * large figure is the thing said: how many cards, or how many days in a row.
 */
export function DayDone({ title, told, figure, said, by, cards }: {
  title: string
  /** A line under it: the card that held the longest. */
  told?: React.ReactNode
  /** The large figure, what it counts, and what stands under that. */
  figure?: number; said?: React.ReactNode; by?: React.ReactNode
  /** The cards done, for the sheet; none, and it is the crest. */
  cards?: Due[]
}): React.JSX.Element {
  const art = useCardArt()
  const sheet = (cards ?? []).slice(-8)
  const first = (cards?.length ?? 0) - sheet.length
  return (
    <div data-day-done={cards ? 'done' : 'none'} className="mf-card-room mf-day-done mf-stamp" style={{ '--nx': 41, '--ny': 25 } as React.CSSProperties}>
      <CardSide stock={cards ? 'plain' : 'blue'} paper={!!cards}>
        {sheet.length ? (
          <div className="mf-side-panel mf-sheet" data-many={sheet.length > 4 || undefined}>
            {sheet.map((card, n) => {
              const look = lookOfCard(card)
              return <MiniStamp key={card.id} stock={look.stock} of={printsOf(look.worn, art).front ?? patternOf(look.worn)} colour={look.asks ?? look.answers} mark={num(first + n + 1)} />
            })}
          </div>
        ) : <CardPanel print={{ name: 'Haligtree' }} stock="blue" paper={!!cards} />}
        <div className="mf-side-head">
          <h2 className="mf-ask" data-size={title.length > 22 ? 1 : 0}>{title}</h2>
          {told && <p className="mf-told mf-clear">{told}</p>}
        </div>
        <div className="mf-side-foot">
          {!!figure && <span className="mf-huge" data-long={num(figure).length > 2 ? num(figure).length : undefined}>{num(figure)}</span>}
          {(said || by) && <p className="mf-by mf-clear"><b>{said}</b>{by}</p>}
        </div>
      </CardSide>
    </div>
  )
}

/** With no card of your own yet, one to turn over: what a card is, seen by using it. Made up, and never kept. */
export function FirstCard({ onMake, onMany }: { onMake?: () => void; onMany?: () => void }): React.JSX.Element {
  const [over, setOver] = useState(false)
  const turn = (): void => (chime('tap'), setOver(!over))
  const panel = (paper: boolean): React.JSX.Element => <CardPanel own={temeraire} print={null} lay="wide" stock="green" paper={paper} />
  const foot = (
    <div className="mf-side-foot">
      <span className="mf-example mf-clear">Example</span>
      <button type="button" data-turn-example className="mf-turn mf-clear" onClick={turn}>{over ? 'Turn it back' : 'Turn it over'}</button>
    </div>
  )
  return (
    <section data-first-card className="flex flex-col items-center gap-5 px-5 pt-6 pb-10">
      <div className="mf-card-room w-full">
        <Flip over={over} onTurn={turn}
          front={<CardSide stock="green" lay="wide">{panel(false)}<div className="mf-side-head"><h2 className="mf-ask" data-size={1}>Why is the old ship in Turner’s painting being towed?</h2></div>{foot}</CardSide>}
          back={<CardSide stock="green" paper lay="wide">{panel(true)}<div className="mf-side-head"><p className="mf-asked mf-clear">Why is the old ship in Turner’s painting being towed?</p><p className="mf-answer">She fought at Trafalgar. Now a small steam tug takes her to be broken up: sail giving way to steam.</p></div>{foot}</CardSide>} />
      </div>
      <p className="max-w-[34rem] text-center text-body text-balance text-foreground">Turn it over: its answer is on the back. Haligtree asks you again as you start to forget it.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {onMake && <Button size="lg" data-first-make onClick={onMake}>Make a card</Button>}
        {onMany && <Button size="lg" variant="outline" onClick={onMany}>Add many at once</Button>}
        <Button size="lg" variant="outline" onClick={() => (chime('open'), void window.api.importFrom('files'))}>Bring in an Anki deck</Button>
      </div>
    </section>
  )
}
