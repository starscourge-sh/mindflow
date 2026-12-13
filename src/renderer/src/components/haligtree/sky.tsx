import { useEffect } from 'react'
import { MapPin, X } from 'lucide-react'

import { call, unloaded, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { SKIES, SKY_WORD, type DaySky as Kept, type Sky } from '../../../../main/sky'
import { Tip } from './ui'
import { dayOf } from '@/lib/notes'

/**
 * The weather a Journal day kept, drawn: sun, cloud, rain, storm and snow in one hand (the owner, 8 Dec: "small drawn
 * weather icon"). Drawn here, not taken from an icon set, so a Calendar day's corner, the page under a day's words and the
 * digest all show the same five. Where the weather comes from is main/day-sky.ts: your own pick, else today's from MET
 * Norway (credited where it is said), else the first a capture kept that day. The place under it (item 63) is the town the page was first written in, only if turned on in Settings.
 */

export { SKIES, SKY_WORD }
export type { Sky }

/** One ink each, readable on paper and in the dark: a warm sun, cool rain, slate storm, pale snow, quiet cloud. */
export const SKY_INK: Record<Sky, string> = { sun: '#e8962a', cloud: '#8e98a6', rain: '#5f88b8', storm: '#7d6fae', snow: '#7fb1cc' }

const CLOUD = 'M7 15.5a3.7 3.7 0 0 1-.3-7.4 5 5 0 0 1 9.7 1.1 3.2 3.2 0 0 1 .3 6.3z'

/** The five, as small line drawings on a 24 grid. */
export function SkyMark({ sky, size = 14, ink = SKY_INK[sky], className = '' }: { sky: Sky; size?: number; ink?: string; className?: string }): React.JSX.Element {
  return (
    <svg data-sky={sky} aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={ink} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {sky === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          {Array.from({ length: 8 }, (_, at) => {
            const turn = (at * Math.PI) / 4
            const [x, y] = [Math.cos(turn), Math.sin(turn)]
            return <path key={at} d={`M${(12 + x * 7).toFixed(2)} ${(12 + y * 7).toFixed(2)}L${(12 + x * 9.2).toFixed(2)} ${(12 + y * 9.2).toFixed(2)}`} />
          })}
        </>
      )}
      {sky === 'cloud' && <path d={CLOUD} transform="translate(0 2.5)" />}
      {sky === 'rain' && (
        <>
          <path d={CLOUD} transform="translate(0 -1)" />
          <path d="M8.5 18.2 7.6 20.8M12.5 18.2l-.9 2.6M16.5 18.2l-.9 2.6" />
        </>
      )}
      {sky === 'storm' && (
        <>
          <path d={CLOUD} transform="translate(0 -1)" />
          <path d="m12.6 15.4-2.2 3.4h3.2l-2 3.2" />
        </>
      )}
      {sky === 'snow' && (
        <>
          <path d={CLOUD} transform="translate(0 -1)" />
          <path d="M8.5 19h.01M12 21h.01M15.5 19h.01M12 17.6h.01" strokeWidth={2.6} />
        </>
      )}
    </svg>
  )
}

/**
 * Under a day's words: its weather (a mark sets your own, one more click gives the day back to what a capture kept) and,
 * when Settings › In the Journal has it on, the town the page was written in. Quiet: one line, set apart from the words.
 */
export function DaySky({ day, className = '' }: { day: string; className?: string }): React.JSX.Element | null {
  const read = useLive(() => call<{ sky: Kept | null; place: string | null }>('sky:day', day), { sky: null, place: null } as { sky: Kept | null; place: string | null }, [day])
  // Today's page on screen: main fills in its weather from MET Norway if it may and has none (and decides how often).
  useEffect(() => { if (day === dayOf()) void call('sky:fill') }, [day])
  // Drawn whole once read, never as "Not said" and then again.
  if (unloaded(read)) return null
  const { sky: kept, place } = read
  const set = (sky: Sky | null): void => (chime(sky === null ? 'off' : 'noted'), void call('sky:set', day, sky))
  return (
    <div data-day-sky={kept?.sky ?? 'none'} className={`list-out rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-4 py-2.5 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <p className="text-meta font-medium text-muted-foreground">Weather</p>
        <div role="radiogroup" aria-label="The day's weather" className="flex items-center gap-0.5">
          {SKIES.map((sky) => {
            const on = kept?.sky === sky
            return (
              <Tip key={sky} label={on && kept?.own ? `Yours: ${SKY_WORD[sky]}. Click to take it back` : on && kept?.met ? `Weather data from MET Norway: ${SKY_WORD[sky]}. Click to set it yourself` : on ? `A capture kept it ${SKY_WORD[sky]}. Click to set it yourself` : `Set it yourself: ${SKY_WORD[sky]}`}>
                <button type="button" role="radio" aria-checked={on} aria-label={SKY_WORD[sky]} data-sky-step={sky}
                  onClick={() => set(on && kept?.own ? null : sky)}
                  className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-[transform,opacity] duration-150 active:scale-90">
                  <span className="block transition-[transform,opacity] duration-200" style={{ opacity: on ? 1 : 0.4, transform: `scale(${on ? 1.2 : 0.9})` }}><SkyMark sky={sky} size={18} /></span>
                </button>
              </Tip>
            )
          })}
        </div>
        <p data-sky-word className="text-body text-(--mf-muted-strong) italic">
          {kept ? `${SKY_WORD[kept.sky]}${kept.own || kept.met ? '' : kept.said ? `, kept with a capture: ${kept.said}` : ''}` : 'Not said'}
        </p>
        {kept?.met && !kept.own && <p data-sky-credit className="text-meta text-muted-foreground">Weather data from MET Norway</p>}
      </div>
      {place && (
        <div data-day-place className="mt-1.5 flex items-center gap-1.5 text-body text-(--mf-muted-strong)">
          <MapPin aria-hidden className="size-3.5 shrink-0" />
          <span>Written in {place}</span>
          <Tip label="Forget the place">
            <button type="button" aria-label="Forget the place" onClick={() => (chime('off'), void call('place:clear', day))} className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"><X aria-hidden className="size-3" /></button>
          </Tip>
        </div>
      )}
    </div>
  )
}
