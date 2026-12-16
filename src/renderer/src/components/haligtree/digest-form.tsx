import { type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { useSurface } from '@/lib/use-alive'
import { dayjs } from '../../../../main/dates'
import { TOOTH } from './digest-prints'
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

/** The leaf of a tear-off calendar for the day something comes. */
export function DayLeaf({ day }: { day: string }): React.JSX.Element {
  const at = dayjs(day)
  return (
    <div data-day-leaf={day} role="img" aria-label={at.format('dddd D MMMM YYYY')} className="wf-leaf">
      <i /><i />
      <div>
        <p className="wf-leaf-band m-0" style={{ fontFamily: TYPE.label }}><span>{at.format('MMM')}</span><span>{at.format('YYYY')}</span></p>
        <p className="m-0" style={{ fontFamily: TYPE.display, fontSize: '7.4em', lineHeight: 1.02 }}>{at.date()}</p>
        <p className="m-0" style={{ fontFamily: TYPE.serif, fontStyle: 'italic', fontSize: '1.3em', lineHeight: 1 }}>{at.format('dddd')}</p>
        <span aria-hidden className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '160px', opacity: 0.3 }} />
      </div>
    </div>
  )
}
