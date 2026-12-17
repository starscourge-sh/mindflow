import { type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { useSurface } from '@/lib/use-alive'
import { dayjs } from '../../../../main/dates'
import { FIBRE, seeded, TOOTH } from './digest-prints'
import { TYPE } from './wrap-look'
import './digest-form.css'

/**
 * What a person fills in on a digest's page, made of the page's own things (the owner, 16 Dec, of a bare line, a pale
 * pill and two loose sentences: "it feels cheap"): one index card that holds the answer, where it goes and the button,
 * and one button, whole before there is anything to keep, never a faded one.
 */
export function Press({ quiet = false, idle = false, keys, children, className = '', ref, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { /** The lesser of two. */ quiet?: boolean; /** Nothing to keep yet: pressed, it takes you to the field. */ idle?: boolean; keys?: string; ref?: Ref<HTMLButtonElement> }): React.JSX.Element {
  return <button ref={ref} type="button" {...rest} data-quiet={quiet ? '' : undefined} aria-disabled={idle || undefined} className={`wf-press ${className}`} style={{ fontFamily: TYPE.label, ...rest.style }}>{children}{keys && <kbd aria-hidden>{keys}</kbd>}</button>
}

const caps = { fontFamily: TYPE.label, fontSize: '0.66em', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--wp-quiet)' } as const

/** The card: what it is for across its head, the answer in the person's hand on its line, where it goes along its foot. */
export function Slip({ head, side, line, foot, end, ...rest }: { head: string; side: string; line: ReactNode; foot: [string, ReactNode][]; /** The button, or the stamp once kept. */ end: ReactNode; [data: `data-${string}`]: string | undefined }): React.JSX.Element {
  return (
    <div {...rest} className="wf-slip" data-dark={useSurface() === 'dark' ? '' : undefined}>
      <i aria-hidden style={{ backgroundImage: TOOTH }} />
      <p className="wf-slip-head m-0"><span style={{ ...caps, color: 'var(--wp-red)' }}>{head}</span><span style={caps}>{side}</span></p>
      <label className="wf-slip-line" style={{ fontFamily: TYPE.hand }}>{line}</label>
      <div className="wf-slip-foot">
        {foot.map(([name, said]) => <dl key={name}><dt style={caps}>{name}</dt><dd style={{ fontFamily: TYPE.serif }}>{said}</dd></dl>)}
        {end}
      </div>
    </div>
  )
}

/** A torn edge, left to right across 100: short bites, a few long, never two alike. */
const torn = (of: string, at: number, deep: number): string => {
  const next = seeded(of)
  let d = ''
  for (let x = 100; x > 0; x -= 0.4 + next() * 1.3) d += `L${x.toFixed(1)} ${(at + next() * deep + (next() > 0.93 ? deep * 0.7 : 0)).toFixed(1)}`
  return `${d}L0 ${at}`
}
/** What is left of the days already torn off, bound at the head of the block: each a little shorter than the one before it. */
const STUBS = Array.from({ length: 7 }, (_, i) => ({ d: `M0 0H100${torn(`stub:${i}`, 15.5 - i * 1.35, 1.1)}Z`, ink: ['#cdbf9f', '#efe6d0', '#dccfb0', '#f6eedb', '#d6c8a8', '#f1e8d3', '#fbf5e6'][i] }))

/**
 * The day something comes, as the block of a tear-off calendar (the owner, 17 Dec, of a red-banded leaf: "make the
 * calendar look less tacky", with a real one photographed: JUNIO 22). The torn stubs rolled over at its head, the day in
 * heavy type as wide as the page, tomorrow's showing faintly through the paper, the year still to come thick under it.
 */
export function DayLeaf({ day }: { day: string }): React.JSX.Element {
  const at = dayjs(day)
  return (
    <div data-day-leaf={day} role="img" aria-label={at.format('dddd D MMMM YYYY')} className="wf-leaf" data-dark={useSurface() === 'dark' ? '' : undefined}>
      <i /><i /><i /><i />
      <div className="wf-leaf-page">
        <span aria-hidden className="wf-leaf-through">{at.add(1, 'day').date()}</span>
        <p>{at.format('YYYY')}</p>
        <p className="wf-leaf-month">{at.format('MMMM')}</p>
        <p className="wf-leaf-day tabular-nums">{at.date()}</p>
        <p className="wf-leaf-week">{at.format('dddd')}</p>
        <span aria-hidden className="absolute inset-0" style={{ backgroundImage: `${FIBRE}, ${TOOTH}`, backgroundSize: '320px, 160px', opacity: 0.22 }} />
      </div>
      <svg aria-hidden viewBox="0 0 100 20" preserveAspectRatio="none" className="wf-leaf-stubs">
        <filter id="wf-soft" x="-2%" y="-5%" width="104%" height="120%"><feGaussianBlur stdDeviation="0.35 0.5" /></filter>
        {STUBS.map(({ d, ink }) => <g key={d}><path d={d} transform="translate(0.2 0.7)" fill="rgb(40 24 6 / 0.42)" filter="url(#wf-soft)" /><path d={d} fill={ink} /></g>)}
      </svg>
      <span aria-hidden className="wf-leaf-roll"><span style={{ backgroundImage: FIBRE }} /></span>
    </div>
  )
}
