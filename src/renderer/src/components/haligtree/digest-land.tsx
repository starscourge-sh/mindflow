import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { lineStep } from '@/lib/words-land'
import { wordsLand, type Box, type LandView, type WordsLand } from '@/lib/words-land-draw'
import { mix, useWorn } from '@/lib/worn'
import { num, plural } from '../../../../main/dates'
import type { Report } from '../../../../main/report-shape'
import { Fades } from './ui'

/** The word pointed at, in the list or on the land (`at`, -1 for none), and whether its hill is held close. */
export type WordLit = { at: number; held: boolean }
/** Under four words there is no lie of the land to speak of: only the list. */
export const LAND_LEAST = 4
const place = (n: number): string => `${n}${n > 3 && n < 21 ? 'th' : (['', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`

/**
 * The words used most, laid out like a landscape (the owner, 23 Dec: “Should words you wrote in the same notes stand near
 * each other, so that the map means something?” “yes”): beside their list, never in its place, with the list's own words
 * and counts. `paint`: the page's “Graph colours”.
 */
export function WordsLandscape({ used, now, paint, lit, onLit, onGone }: {
  used: Report['used']; /** "this week". */ now: string; paint: 'theme' | 'one' | 'none'
  lit: WordLit; onLit: (lit: WordLit) => void; /** There is nothing here to draw it with. */ onGone: () => void
}): React.JSX.Element {
  // A book read again with nothing new in it is the same land: drawn afresh only for other words.
  const { words, ties } = useMemo(() => used, [JSON.stringify(used)]) // eslint-disable-line react-hooks/exhaustive-deps
  const stage = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const labels = useRef<(HTMLSpanElement | null)[]>([])
  const [land, setLand] = useState<WordsLand | null>(null)
  const [view, setView] = useState({ moved: false, close: false })
  const [shown, setShown] = useState<WordLit & { last: number }>({ at: -1, held: false, last: 0 })
  const worn = useWorn()
  const tell = useRef({ onLit, onGone })
  tell.current = { onLit, onGone }

  useEffect(() => {
    let cardAt: Box | null = null
    let right = true
    /** The card comes up beside its summit, on the side there is room, and glides from one to the next. */
    const onView = ({ moved, close, top, W, H }: LandView): void => {
      setView((was) => (was.moved === moved && was.close === close ? was : { moved, close }))
      const box = card.current!
      if (!top) return void (cardAt = null, box.removeAttribute('data-on'))
      const shut = !box.hasAttribute('data-on')
      const fresh = shut && Number(getComputedStyle(box).opacity) < 0.05
      const [w, h] = [box.offsetWidth, box.offsetHeight]
      if (fresh) box.style.transition = 'none'
      const side = close ? 128 : 58
      const fits = [top[0] - w - side >= 6, top[0] + side + w < W - 6]
      right = shut || !fits[Number(right)] ? fits[1] : right
      const x = W < 480 ? 6 : Math.round(Math.max(6, Math.min(W - w - 6, right ? top[0] + side : top[0] - w - side)))
      const y = W < 480 ? H - h - 6 : Math.round(Math.max(moved && x < 140 ? 48 : 6, Math.min(H - h - 6, top[1] - 26)))
      box.style.translate = `${x}px ${y}px`
      cardAt = [x, y, x + w, y + h]
      if (fresh) { void box.offsetWidth; box.style.transition = '' }
      if (shut) box.setAttribute('data-on', '')
    }
    const made = wordsLand(stage.current!, {
      tall: words.map((one) => one.n), ties, labels: labels.current.slice(0, words.length).flatMap((el) => (el ? [el] : [])), onView,
      onPick: (at, held) => { setShown((was) => ({ at, held, last: at < 0 ? was.last : at })); tell.current.onLit({ at, held }) },
      taken: () => {
        const back = stage.current?.querySelector<HTMLElement>('[data-field-back]:not([inert])')
        return [...(cardAt ? [cardAt] : []), ...(back ? [[back.offsetLeft, back.offsetTop, back.offsetLeft + back.offsetWidth, back.offsetTop + back.offsetHeight] as Box] : [])]
      },
      onGone: () => tell.current.onGone()
    })
    if (!made) return tell.current.onGone()
    setLand(made)
    return () => made.stop()
  }, [words, ties])

  // The theme's own colour on every line, the accent on the tallest hill alone, or ink: as the switch at the top says.
  useEffect(() => {
    const { ink, card: box, light, hues } = worn
    const plain = mix(box, ink, light ? 0.72 : 0.66)
    const line = paint === 'theme' ? hues[0] : plain
    land?.wear({ line, first: paint === 'none' ? line : hues[0], bright: light ? mix(line, ink, 0.7) : mix(line, [255, 255, 255], 0.7), alone: paint === 'one', haze: light ? 0.3 : 1 })
  }, [land, worn, paint])
  // Pointed at in the list: its hill lights up too.
  useEffect(() => land?.point(lit.at), [land, lit.at])

  const step = lineStep(Math.max(...words.map((one) => one.n)))
  const word = words[shown.last] ?? words[0]
  const near = ties[words.indexOf(word)].map((n, i) => ({ word: words[i].word, n })).filter((one) => one.n).sort((a, b) => b.n - a.n)
  const none = near.length ? 'None of the others' : 'None of these words'
  return (
    <div className="mf-dg-land" data-chart="words-land">
      <p className="mf-dg-land-say">The more you wrote a word, the taller its hill, and words from the same notes stand close, joined by a ridge.</p>
      <div ref={stage} className="mf-week-stage mf-dg-land-stage" data-land-stage tabIndex={0} role="group" aria-roledescription="chart"
        aria-label={`The words you used most, as hills: ${words.map((one) => `${one.word}, ${plural(one.n, 'time')}`).join('; ')}. Arrow keys go from hill to hill, Return brings one close, Escape shows them all again.`}>
        <div className="mf-dg-land-names private-text" aria-hidden="true">
          {words.map((one, i) => <span key={one.word} ref={(el) => void (labels.current[i] = el)}>{one.word}<b>{num(one.n)}</b></span>)}
        </div>
        <Button variant="secondary" size="sm" data-field-back inert={!view.moved} onClick={() => land?.home()} className={`absolute! top-2.5 left-3 transition-opacity duration-200 ease-(--mf-ease) ${view.moved ? '' : 'opacity-0'}`}><RotateCcw className="size-3.5" /> Reset view</Button>
        <div ref={card} className="mf-week-card" aria-live="polite" aria-hidden={shown.at < 0}>
          <p className="flex justify-between gap-3"><strong className="private-text"><Fades>{word.word}</Fades></strong><Fades>{`${place(words.indexOf(word) + 1)} of ${num(words.length)}`}</Fades></p>
          <p className="mf-week-lead"><Fades by={word.word}><b>{num(word.n)}</b> {word.n === 1 ? 'time' : 'times'} {now}</Fades></p>
          <p>Most often in the same notes as</p>
          <p className="flex justify-between gap-3"><Fades>{near[0]?.word ?? none}</Fades><b><Fades>{near[0] ? plural(near[0].n, 'note') : ''}</Fades></b></p>
          <p className="flex justify-between gap-3"><Fades>{near[1]?.word ?? (near.length ? none : '')}</Fades><b><Fades>{near[1] ? plural(near[1].n, 'note') : ''}</Fades></b></p>
        </div>
      </div>
      <div className="mf-dg-land-key">
        <span>One line for {step === 1 ? 'each time' : `every ${num(step)} times`} you wrote it, a thick one for every {num(step * 5)}.</span>
        <span data-print-off><Fades>{view.close ? 'Drag or scroll to move over the land.' : 'Drag to turn it. Press a hill to see it close up.'}</Fades></span>
      </div>
    </div>
  )
}
