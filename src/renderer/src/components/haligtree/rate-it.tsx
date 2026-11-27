import { useState } from 'react'
import { Gauge } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { call, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Island, POP_ISLANDS, Tip, toast } from './ui'

/**
 * A 1 to 7 rating on anything you keep, from the note's header (main/ratings.ts): 7 changed your life, 4 neither way,
 * 1 did you harm. Its button says the score once given ("6 of 7"); "Everything rated" lists them all.
 */
export const SCORES: { score: number; word: string }[] = [
  { score: 7, word: 'Changed my life' },
  { score: 6, word: 'Very good for me' },
  { score: 5, word: 'Good for me' },
  { score: 4, word: 'Neither way' },
  { score: 3, word: 'Not much for me' },
  { score: 2, word: 'Bad for me' },
  { score: 1, word: 'Did me harm' }
]
export const scoreWord = (score: number): string => SCORES.find((one) => one.score === score)?.word ?? ''
export const rating = (type: string, id: string): Promise<number | null> => call<number | null>('rating', type, id)
export const setRating = (type: string, id: string, score: number | null): Promise<boolean> => call<boolean>('rating:set', type, id, score)
export const EVERYTHING_RATED = 'haligtree:everything-rated'

export function RateIt({ type, id, className }: { type: string; id: string; className: string }): React.JSX.Element {
  const score = useLive(() => rating(type, id), null as number | null, [type, id], undefined, `rating:${type}:${id}`)
  const [open, setOpen] = useState(false)
  const pick = (to: number | null): void => {
    const was = score
    setOpen(false)
    chime(to ? 'noted' : 'off')
    void setRating(type, id, to).then(() => toast(to ? `Rated ${to} of 7: ${scoreWord(to).toLowerCase()}` : 'The rating is off', () => void setRating(type, id, was)))
  }
  return (
    <Popover open={open} onOpenChange={(to) => (chime(to ? 'open' : 'fold'), setOpen(to))}>
      <Tip label={score ? `Rated ${score} of 7: ${scoreWord(score).toLowerCase()}` : 'Rate it, 1 to 7'}>
        <PopoverTrigger asChild>
          <button type="button" data-rate-it={score ?? ''} aria-label={score ? `Rated ${score} of 7` : 'Rate it'} className={score ? `${className} w-auto gap-1 px-1.5 text-meta tabular-nums text-foreground` : className}>
            <Gauge />{score ? <span>{score}<span className="text-muted-foreground">/7</span></span> : null}
          </button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="end" collisionPadding={12} className={`w-64 gap-0 p-2 text-control ${POP_ISLANDS}`} onCloseAutoFocus={(event) => event.preventDefault()}>
        <Island compact title="Rate it">
          <div role="radiogroup" aria-label="Rate it" className="flex flex-col p-1">
            {SCORES.map((one) => (
              <button key={one.score} type="button" role="radio" aria-checked={score === one.score} data-score={one.score} onClick={() => pick(one.score)}
                className={`flex h-7 cursor-pointer items-center gap-2.5 rounded-sm px-2 text-left transition-colors hover:bg-accent ${score === one.score ? 'bg-accent/70 font-medium text-foreground' : ''}`}>
                <span className="w-3 text-right tabular-nums text-muted-foreground">{one.score}</span>
                <span className="flex-1">{one.word}</span>
              </button>
            ))}
          </div>
        </Island>
        <Island compact>
          <div className="flex flex-col p-1">
            {score && <button type="button" data-rate-off onClick={() => pick(null)} className="flex h-7 cursor-pointer items-center rounded-sm px-2 text-left transition-colors hover:bg-accent">Take the rating off</button>}
            <button type="button" data-everything-rated onClick={() => (setOpen(false), chime('page'), window.dispatchEvent(new CustomEvent(EVERYTHING_RATED)))} className="flex h-7 cursor-pointer items-center rounded-sm px-2 text-left transition-colors hover:bg-accent">Everything rated</button>
          </div>
        </Island>
      </PopoverContent>
    </Popover>
  )
}
