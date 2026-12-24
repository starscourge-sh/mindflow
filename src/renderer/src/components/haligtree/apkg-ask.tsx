import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'

import { call, haligtree, useLive } from '@/lib/haligtree'
import { useStock } from '@/lib/stock'
import { chime } from '@/lib/sound'
import { num, plural } from '../../../../main/dates'
import { ImportSheet, SheetKey, TickBox } from './import-sheet'
import { stockOf } from './print'

/** What main asks before a deck comes in (index.ts askApkg). */
type Ask = { id: string; reviewed: number; cards: number; names: string[]; topics: number; own: boolean; holdOver: number }

/** A deck's name as its printed pile wears it: up to where it begins to explain itself, as large as its longest word lets it be. */
const onPile = (name: string): { words: string; size: number } => {
  const words = (name.length > 18 ? name.split(/[:;,(]/)[0].trim() || name : name).slice(0, 44)
  const longest = Math.max(...words.split(/\s+/).map((word) => word.length))
  return { words, size: Math.max(9, Math.min(22, 148 / longest, words.length > 24 ? 14 : 22)) }
}

/** How far off the last new card is at the person's own pace, said once it is a year or more. */
const farOff = (fresh: number, aDay: number): string | null => {
  const years = Math.floor(fresh / aDay / 365)
  return years >= 1 ? `${num(aDay)} a day, so the last one is ${plural(years, 'year')} away` : null
}

/**
 * Before an Anki deck comes in: the deck as a pile of printed cards, whether you have already studied it (its past
 * reviews are yours, or a stranger's; off unless it is a whole collection of your own), and whether a big deck begins
 * topic by topic or all at once. ↵ brings it in as picked; Esc and Cancel leave it where it was, with nothing kept.
 */
export function ApkgAskSheet(): React.JSX.Element {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [studied, setStudied] = useState(false)
  const [start, setStart] = useState<'hold' | 'all'>('hold')
  const settings = useLive(haligtree.settings, null)
  const stock = stockOf(ask?.names[0] ?? 'Cards')
  // The theme's own card colours, asked for before one is drawn (lib/stock.ts).
  useStock(stock)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent<Ask>).detail
      setStudied(detail.own)
      setStart('hold')
      setAsk(detail)
      chime('open')
    }
    window.addEventListener('haligtree:apkg-ask', onAsk)
    return () => window.removeEventListener('haligtree:apkg-ask', onAsk)
  }, [])
  if (!ask) return <AnimatePresence />
  const fresh = studied ? ask.cards - Math.min(ask.reviewed, ask.cards) : ask.cards
  // One topic (a times table) is never held whole: it comes in at the new-card pace.
  const big = fresh > ask.holdOver && ask.topics > 1
  const answer = (choice: { keepReviews: boolean; hold: boolean } | null): void => {
    chime(choice ? 'send' : 'off')
    void call('apkg:answer', ask.id, choice)
    setAsk(null)
  }
  const go = (): void => answer({ keepReviews: studied && ask.reviewed > 0, hold: big && start === 'hold' })
  const name = ask.names.join('; ') || 'This deck'
  const pile = onPile(ask.names[0] ?? 'Cards')
  const way = (id: 'hold' | 'all', words: string, line: string): React.JSX.Element => (
    <button type="button" role="radio" aria-checked={start === id} data-own-focus="" data-apkg-option={id} className="ims-opt" onClick={() => start !== id && (chime('tap'), setStart(id))}><b>{words}</b>{line}</button>
  )
  return (
    <AnimatePresence>
      <ImportSheet key="apkg" label={`Before ${name} comes in`} width={520} data-apkg-ask="" first="[data-apkg-go]" onLeave={() => answer(null)}
        onKey={(event) => event.key === 'Enter' && !(event.target as HTMLElement).closest('.ims-bare') && (go(), true)}>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-6">
          <div aria-hidden className="ims-pile">
            <div className="mf-cut mf-printed" data-stock={stock} data-close="">
              <b style={{ fontSize: pile.size }}>{pile.words}</b>
              <small className="mf-clear">{num(ask.cards)}</small>
            </div>
          </div>
          <div>
            <h2 className="line-clamp-4" title={name}>{name}</h2>
            <p className="ims-say">{plural(ask.cards, 'card')}{ask.topics > 1 ? ` in ${num(ask.topics)} topics` : ''}. {ask.cards === 1 ? 'It goes' : 'They go'} on Review’s Decks shelf.</p>
          </div>
        </div>
        {ask.reviewed > 0 && (
          <div className="ims-rows">
            <button type="button" role="checkbox" aria-checked={studied} data-own-focus="" data-apkg-option="keep" className="ims-row" onClick={() => (chime(studied ? 'off' : 'on'), setStudied(!studied))}>
              <TickBox />
              <span className="ims-main">I’ve already studied this deck in Anki<br /><span className="ims-soft">{studied ? 'Cards you knew well come back later, not all at once' : 'Leave this off if you downloaded it'}</span></span>
            </button>
          </div>
        )}
        {big && (
          <>
            <p className="mt-4 text-[13.8px] font-semibold">When should new cards begin?</p>
            <div className="ims-two" role="radiogroup" aria-label="When should new cards begin?">
              {way('hold', 'Topic by topic', 'They wait until you start a topic')}
              {way('all', 'All at once', (settings && farOff(fresh, Math.max(1, settings.newPerDay))) ?? 'They join Review from today')}
            </div>
          </>
        )}
        <div className="ims-foot">
          <SheetKey look="bare" onClick={() => answer(null)}>Cancel</SheetKey>
          <SheetKey look="main" data-apkg-go="" onClick={go}>Bring in {plural(ask.cards, 'card')}</SheetKey>
        </div>
      </ImportSheet>
    </AnimatePresence>
  )
}
