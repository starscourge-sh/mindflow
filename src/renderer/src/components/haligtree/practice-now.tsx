import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree, useLive } from '@/lib/haligtree'
import { useMinute } from '@/lib/clock'
import { usePatience } from '@/lib/patience'
import { LATER_MIN, START_MIN } from '../../../../main/practice-rules'
import { answerOffer, askedNext, offerLead, offerSaid, practices, startPractice, type Offer } from '@/lib/practices'
import { useSurface } from '@/lib/use-alive'
import { TAKE_BACK } from '../../../../main/waits'
import { num } from '../../../../main/dates'
import { Tip, refuse, toast, whyFailed } from './ui'
import { Closing, Dial, Keys } from './desk-card'
import { Key } from './key'

/**
 * The words of the window's notice asking about an offer now, if one is up: Home's card asking takes it away, so the
 * two are never up together. A card already up is told as a notice is raised, and looks again once the notice is
 * drawn: taking it away in the same breath it was raised in found nothing drawn yet to take (seen in the dev build).
 */
let noticed = ''
const cards = new Set<() => void>()
const notice = (words: string): void => {
  noticed = words
  cards.forEach((tell) => tell())
}

/**
 * A practice offered, on Home's “Now” card: where it is asked while this window is in front, and where it waits once
 * the corner's card has let it go, until its time is past. The corner card's dial and its answers, in its words.
 */
export function PracticeNow(): React.JSX.Element | null {
  const offer = useLive(practices.offer, null as Offer | null, [], ['item'])
  const now = useMinute()
  const surface = useSurface()
  // While the corner's card is asking (another app is in front), this one waits: one surface, never both.
  const [inCorner, setInCorner] = useState<string | null>(null)
  useEffect(() => {
    void window.api.practiceCorner?.().then(setInCorner)
    return window.api.onPracticeCorner?.(setInCorner)
  }, [])
  const asking = !!offer && inCorner !== offer.id
  // This card asking: the window's notice for the same offer (raised from another page a moment ago) goes. Looked at
  // after each time this card is drawn, and it is drawn again when a notice is raised: the notice is drawn by then.
  const [, drawAgain] = useState(0)
  useEffect(() => {
    const tell = (): void => drawAgain((n) => n + 1)
    cards.add(tell)
    return () => void cards.delete(tell)
  }, [])
  useEffect(() => {
    if (!asking || !noticed) return
    window.dispatchEvent(new CustomEvent('haligtree:untoast', { detail: { text: noticed } }))
    noticed = ''
  })
  const [answered, setAnswered] = useState<Answered | null>(null)
  if (answered) return <PracticeAnswered key={answered.words} answered={answered} onDone={() => setAnswered(null)} />
  if (!offer || !asking) return null
  const refused = (error: unknown): void => refuse(`Not saved: ${whyFailed(error)}.`, 'error')
  const answer = (how: 'skip' | 'later'): void => void answerOffer(offer, how).then((said) => setAnswered({ name: offer.name, ...said }), refused)
  return (
    <section data-practice-now={offer.id} data-timer="sample" data-look={surface} aria-label={offerSaid(offer, now)}>
      <Dial set words={num(offer.minutes)} unit="min" />
      <div className="min-w-0">
        <p data-practice-name className="private-text text-body font-semibold">{offer.name}</p>
        <p data-practice-lead className="text-meta text-muted-foreground">{offerLead(offer, now)}</p>
      </div>
      <Keys>
        <PracticeKeys offer={offer} onStart={(short) => void startPractice(offer.id, short).catch(refused)} onLater={() => answer('later')} />
        <Tip label="Not today"><Key bare data-practice-skip aria-label="Not today" onClick={() => answer('skip')}><X className="size-4" /></Key></Tip>
      </Keys>
    </section>
  )
}

/** Its keys, wherever it is offered: its whole length, or 5 minutes to begin with (the owner, 24 Dec: "sometimes that is more approachable"); then, quieter, not now. “Not today” is the ✕ where each stands. */
export function PracticeKeys({ offer, onStart, onLater }: { offer: Offer; onStart: (short: boolean) => void; onLater: () => void }): React.JSX.Element {
  return (
    <>
      <Key main data-practice-start onClick={() => onStart(false)}>Start</Key>
      {offer.minutes > START_MIN && <Key data-practice-five-start onClick={() => onStart(true)}>Try {START_MIN} min</Key>}
      <PracticeLater onLater={onLater} />
    </>
  )
}
/** “In 30 min”, its time worked out on its tip. */
export function PracticeLater({ onLater }: { onLater: () => void }): React.JSX.Element {
  const now = useMinute()
  return <Tip label={`Asks again at ${askedNext(now)}`}><Key bare data-practice-later onClick={onLater}>In {LATER_MIN} min</Key></Tip>
}

type Answered = { name: string; words: string; undo: () => Promise<unknown> }
/** Answered: the line itself says so, with Undo beside it for as long as every “Undo” (⌘Z does it too), then goes. */
function PracticeAnswered({ answered, onDone }: { answered: Answered; onDone: () => void }): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const surface = useSurface()
  const wait = usePatience(TAKE_BACK, onDone, true, answered, circle)
  const taken = useRef(false)
  const back = (): void => void (!taken.current && ((taken.current = true), answered.undo().then(onDone, (error) => ((taken.current = false), refuse(`Not saved: ${whyFailed(error)}.`, 'error')))))
  // Held for ⌘Z as any answer's Undo is.
  useEffect(() => void window.dispatchEvent(new CustomEvent('haligtree:undoable', { detail: { undo: back } })), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section {...wait} data-practice-now="answered" data-timer="sample" data-look={surface} role="status">
      <Closing circle={circle}><Check className="size-4" /></Closing>
      <div className="min-w-0"><p className="private-text text-body font-semibold">{answered.name}</p><p data-practice-said className="text-meta text-muted-foreground">{answered.words}</p></div>
      <Keys><Key bare data-practice-undo onClick={() => (chime('undo'), back())}>Undo</Key></Keys>
    </section>
  )
}

/**
 * An offer made to this window (main says so: it is in front, or it is the sandbox's). With Home open in any pane
 * (`onHome`, from the window's own record of its pages, so it is right while Home is still loading) its “Now” card
 * asks. From any other page the window's own notice asks, with “Start” on it; its words open Home, where
 * “Not today” and “In 30 min” wait with it. One surface, never both.
 */
export function PracticeAsked({ onHome }: { onHome: boolean }): null {
  const home = useRef(onHome)
  home.current = onHome
  useEffect(() => window.api.onPracticeOffered?.(() => void practices.offer().then((offer) => {
    // Started or answered since, in another window: nothing to ask.
    if (!offer) return
    // A window that is not in front (the sandbox's, behind your work) asks without a sound.
    if (document.hasFocus()) chime('hint')
    if (home.current) return
    const words = offerSaid(offer)
    notice(words)
    toast(words, undefined, 'info', { label: 'Start', key: 'S', run: () => void startPractice(offer.id) }, { type: 'view', id: 'home' })
  })), [])
  // The sandbox's review reminder (the example person's): the window's notice says it, where a book of your own gets the corner's card.
  useEffect(() => window.api.onReviewOffered?.((text, again) => {
    toast(`${again ? 'Still time for their review' : 'Time for their review'}: ${text}`, undefined, 'info',
      { label: 'Review now', key: 'R', run: () => void haligtree.reviewAgain(null).then(() => window.api.openInHome('view', 'review', ':today')) })
  }), [])
  return null
}
