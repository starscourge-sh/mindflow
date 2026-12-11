import { call, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Orb } from './orb'
import { Tip } from './ui'

/**
 * A Journal day's mood (main/day-moods.ts): Hal AI's read of the day's page on a five-step scale, low to bright, and one
 * word; or the person's own, set with one click, which always wins. Drawn apart from their words, as app-made.
 */

export type Mood = { day: string; mood: number; word: string | null; own: boolean; by?: 'model' | 'words' }
type Read = (Mood & { read: number | null; reading: boolean }) | { reading: true } | null

/** Low to bright, one ink each: cool and grey at the low end, warm at the bright end, readable on paper and in the dark. */
export const MOOD_INK = ['#7b8db3', '#9aa6bd', '#b4ab98', '#d9ad55', '#ef9a2e']
export const MOOD_WORD = ['low', 'a bit down', 'even', 'good', 'bright']

/** The day's mood, under its writing: the five steps with the read one filled; a click on any sets your own. */
export function MoodRead({ day, className = '' }: { day: string; className?: string }): React.JSX.Element | null {
  const read = useLive(() => call<Read>('mood:day', day), null as Read, [day])
  if (!read) return null
  if (!('mood' in read)) return <div data-day-mood="reading" className={`list-out ${className}`}><Orb label="Reading the day on this Mac…" /></div>
  const set = (own: number | null): void => (chime(own === null ? 'off' : 'noted'), void call('mood:set', day, own))
  const mood = 'mood' in read ? read : null
  // Who read it: Hal AI where the Mac has it, else the Mac's own language tools (main/day-moods.ts).
  const who = mood?.by === 'words' ? 'Your Mac’s read' : 'Hal AI’s read'
  return (
    <div data-day-mood={mood ? (mood.own ? 'own' : 'read') : 'reading'} className={`list-out rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-4 py-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-meta font-medium text-muted-foreground">{mood?.own ? 'Your mood' : who}</p>
        <div role="radiogroup" aria-label="How the day felt, low to bright" className="flex items-center gap-1.5">
          {MOOD_INK.map((ink, at) => {
            const on = mood?.mood === at + 1
            return (
              <Tip key={ink} label={on && !mood?.own ? `${who.replace(/’s read$/, '')} read it as ${MOOD_WORD[at]}` : `Set it yourself: ${MOOD_WORD[at]}`}>
                <button type="button" role="radio" aria-checked={on} aria-label={MOOD_WORD[at]} data-mood-step={at + 1}
                  onClick={() => set(on && mood?.own ? null : at + 1)}
                  className="grid size-6 cursor-pointer place-items-center shrink-0 rounded-full transition-transform duration-100 active:scale-90">
                  <span className="block rounded-full transition-[width,height,background-color] duration-200"
                    style={{ width: on ? 14 : 8, height: on ? 14 : 8, background: on ? ink : `color-mix(in oklab, ${ink} 35%, transparent)` }} />
                </button>
              </Tip>
            )
          })}
        </div>
        <p data-mood-word className="text-body text-(--mf-muted-strong) italic">
          {!mood ? 'Reading the day…' : mood.own ? MOOD_WORD[mood.mood - 1] : `${MOOD_WORD[mood.mood - 1]}${mood.word ? `, ${mood.word}` : ''}`}
        </p>
        {mood?.own && mood.read != null && (
          <button type="button" data-mood-back onClick={() => set(null)} className="cursor-pointer text-meta text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
            Use {who.replace(/^Your/, 'your')}
          </button>
        )}
      </div>
      <p className="mt-1 text-meta text-muted-foreground">{mood?.own ? 'Set by you. It always wins over the read made here.' : 'Read on this Mac from your page. A dot sets your own.'}</p>
    </div>
  )
}
