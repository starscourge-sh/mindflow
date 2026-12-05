import { call, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { dayjs } from '../../../../main/dates'
import { Orb } from './orb'
import { Tip } from './ui'

/**
 * A Journal day's mood (main/day-moods.ts): Hal AI's read of the day's page on a five-step scale, low to bright, and one
 * word; or the person's own, set with one click, which always wins. Drawn apart from their words, as app-made.
 */

export type Mood = { day: string; mood: number; word: string | null; own: boolean }
type Read = (Mood & { read: number | null; reading: boolean }) | { reading: true } | null

/** Low to bright, one ink each: cool and grey at the low end, warm at the bright end, readable on paper and in the dark. */
export const MOOD_INK = ['#7b8db3', '#9aa6bd', '#b4ab98', '#d9ad55', '#ef9a2e']
export const MOOD_WORD = ['low', 'a bit down', 'even', 'good', 'bright']

/** The day's mood, under its writing: the five steps with the read one filled; a click on any sets your own. */
export function MoodRead({ day, className = '' }: { day: string; className?: string }): React.JSX.Element | null {
  const read = useLive(() => call<Read>('mood:day', day), null as Read, [day])
  if (!read) return null
  if (!('mood' in read)) return <div data-day-mood="reading" className={`list-out ${className}`}><Orb label="Hal AI is reading the day on this Mac…" /></div>
  const set = (own: number | null): void => (chime(own === null ? 'off' : 'noted'), void call('mood:set', day, own))
  const mood = 'mood' in read ? read : null
  return (
    <div data-day-mood={mood ? (mood.own ? 'own' : 'read') : 'reading'} className={`list-out rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-4 py-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-meta font-medium text-muted-foreground">{mood?.own ? 'Your mood' : 'Hal AI’s read'}</p>
        <div role="radiogroup" aria-label="How the day felt, low to bright" className="flex items-center gap-1.5">
          {MOOD_INK.map((ink, at) => {
            const on = mood?.mood === at + 1
            return (
              <Tip key={ink} label={on && !mood?.own ? `Hal AI read it as ${MOOD_WORD[at]}` : `Set it yourself: ${MOOD_WORD[at]}`}>
                <button type="button" role="radio" aria-checked={on} aria-label={MOOD_WORD[at]} data-mood-step={at + 1}
                  onClick={() => set(on && mood?.own ? null : at + 1)}
                  className="grid size-6 cursor-pointer place-items-center rounded-full transition-transform duration-100 active:scale-90">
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
            Use Hal AI’s read
          </button>
        )}
      </div>
      <p className="mt-1 text-meta text-muted-foreground">{mood?.own ? 'Set by you. It always wins over Hal AI’s read.' : 'Read on this Mac from your page. A dot sets your own.'}</p>
    </div>
  )
}

/**
 * One dot a day across a week or a month, coloured low to bright, an empty ring on a day with no mood: the span's mood
 * at a glance. Its key under it says which end is which.
 */
export function MoodStrip({ from, to, onDay, className = '' }: { from: string; to: string; onDay?: (day: string) => void; className?: string }): React.JSX.Element | null {
  const moods = useLive(() => call<Mood[]>('mood:span', from, to), [] as Mood[], [from, to])
  if (!moods.length) return null
  const by = new Map(moods.map((one) => [one.day, one]))
  const days: string[] = []
  for (let at = dayjs(from); at.format('YYYY-MM-DD') <= to; at = at.add(1, 'day')) days.push(at.format('YYYY-MM-DD'))
  const week = days.length <= 7
  return (
    <div data-mood-strip className={`list-out rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-4 py-3 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-meta font-medium text-muted-foreground">Mood, day by day</p>
        <p className="text-meta text-muted-foreground">{moods.length} of {days.length} days · Hal AI’s read or yours</p>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-[3px]">
        {days.map((day) => {
          const one = by.get(day)
          return (
            <Tip key={day} label={`${dayjs(day).format('ddd D MMM')}: ${one ? `${MOOD_WORD[one.mood - 1]}${one.word ? `, ${one.word}` : ''}${one.own ? ' (yours)' : ''}` : 'no mood'}`}>
              <button type="button" data-mood-dot={day} data-mood={one?.mood} onClick={() => onDay?.(day)} className="flex cursor-pointer flex-col items-center gap-0.5">
                <span className="block size-3 rounded-full" style={one ? { background: MOOD_INK[one.mood - 1] } : { boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--foreground) 18%, transparent)' }} />
                {week && <span className="text-[10px] leading-none text-muted-foreground">{dayjs(day).format('dd')}</span>}
              </button>
            </Tip>
          )
        })}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-meta text-muted-foreground">
        <span>low</span>
        {MOOD_INK.map((ink) => <span key={ink} className="block size-2 rounded-full" style={{ background: ink }} />)}
        <span>bright</span>
      </div>
    </div>
  )
}
