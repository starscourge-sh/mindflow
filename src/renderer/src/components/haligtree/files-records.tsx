import type { Media } from '../../../../main/media'
import { clock, soundTitle } from './sound-player'
import { Cassette } from './cassette'
import './files-records.css'

/**
 * A recording drawn as a cassette tape (owner, 27 Nov: "lets move from the vinyl look to tape"): the app's one
 * cassette (cassette.tsx, the digest's year tape too), its name written by hand on the paper label, the day and its
 * length typed under it, its clear shell in one of three shades of the book's accent read from its name, so the same
 * name always wears the same tape, and its supply spool as full as the recording is long. Pointed at in a stack, the
 * front tape lifts; playing, its reels turn.
 */

/** A number from words, the same for the same words. */
const hashOf = (text: string): number => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h
}

/** How full its spool is: a minute a little, an hour all of it, the steps between felt more for short recordings. */
const fullness = (seconds?: number | null): number => (seconds ? Math.min(1, Math.log1p(seconds / 60) / Math.log1p(60)) : 0.3)

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What a recording is called on its tape: its own name, else its meeting's (the note it is in). */
const tapeName = (one: Media): string => {
  const own = one.name ? soundTitle(one.name, null) : ''
  return own && own !== 'Voice note' ? own : one.uses[0]?.title || own || 'Voice note'
}

/** The tape alone, as a recording's face wherever a file shows its cover (a table's face, a frost); its name is said under it there. */
export function TapeFace({ one, className = '' }: { one: Media; className?: string }): React.JSX.Element {
  return <Tape one={one} size="small" className={`files-tape-face ${className}`} />
}

export function Tape({ one, playing = false, front = false, size = 'large', className = '', style }: {
  one: Media
  /** The front tape of a stack: it lifts when the stack is pointed at. */
  front?: boolean
  /** Set while it plays: its reels turn. */
  playing?: boolean
  /** Large: a stack's or a Recent tile's tape, its name written on it; small: a row's, its label left blank. */
  size?: 'large' | 'small'
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const name = tapeName(one)
  const line = [one.at ? DAY.format(new Date(one.at)) : '', one.seconds ? clock(one.seconds) : ''].filter(Boolean).join(' · ')
  return (
    <span data-tape="" data-tone={hashOf(name) % 3} data-playing={playing || undefined} data-front={front || undefined} data-size={size} className={`files-tape ${className}`} style={style}>
      <Cassette title={name} line={line} words={size === 'large'} fill={fullness(one.seconds)} turning={playing}
        label={`${name}, a recording${line ? `, ${line}` : ''}`} className={one.private ? 'private-text' : ''} />
    </span>
  )
}
