import type { MotionValue } from 'motion/react'
import type { Media } from '../../../../main/media'
import { bytes } from './unused-files'
import { clock, soundTitle } from './sound-player'
import { Cassette } from './cassette'
import { placeOf } from '@/lib/media-opened'
import './files-records.css'

/**
 * A recording drawn as a cassette tape (owner, 27 Nov: "lets move from the vinyl look to tape"; 16 Dec: "i want
 * hyperrealistic, and use the drawings as artfworkds"): the app's one cassette (cassette.tsx). Its label says only
 * what is true of the recording: its name whole, its side, the day, its length printed large as a tape's is, and in
 * small print its size, its kind of file and the note it is kept in. It wears one of the paper drawings, picked from
 * the file it is so it keeps it, and one of three printings of the label, read the same way. Its spool is as full as
 * the recording is long. Pointed at, it lifts a hair; playing, its tape runs.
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
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })

/** What a recording is called on its tape: its own name, else its meeting's (the note it is in). */
const tapeName = (one: Media): string => {
  const own = one.name ? soundTitle(one.name, null) : ''
  return own && own !== 'Voice note' ? own : one.uses[0]?.title || own || 'Voice note'
}

/** The tape alone, as a recording's face wherever a file shows its cover (a table's face, a frost); its name is said under it there. */
export function TapeFace({ one, className = '' }: { one: Media; className?: string }): React.JSX.Element {
  return <Tape one={one} size="small" className={`files-tape-face ${className}`} />
}

export function Tape({ one, playing = false, played, front = false, size = 'large', className = '', style }: {
  one: Media
  /** The front tape of a stack: it lifts when the stack is pointed at. */
  front?: boolean
  /** Set while it plays: its reels turn. */
  playing?: boolean
  /** Where its player is, 0 to 1: the tape moves from one spool to the other with it. */
  played?: MotionValue<number>
  /** Large: a stack's or a Recent tile's tape, its name printed on it; small: a row's, its label without type. */
  size?: 'large' | 'small'
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const name = tapeName(one)
  const day = one.at ? DAY.format(new Date(one.at)) : ''
  // Its length as the list has it, else as this Mac learnt it when its sound was first read (media-opened.ts): a new
  // recording's length is not in the list yet, and every such tape was drawn equally full, a 3 s one as a 6 s one.
  const seconds = placeOf(one)?.seconds ?? one.seconds
  const length = seconds ? clock(seconds) : ''
  const kind = /\.([a-z0-9]{2,5})$/i.exec(one.src)?.[1].toUpperCase()
  const kept = one.uses[0]?.title
  const notes = [[one.size ? bytes(one.size) : '', kind].filter(Boolean).join(' · '), kept && kept !== name ? `Kept in “${kept}”` : ''].filter(Boolean)
  return (
    <span data-tape="" data-tone={hashOf(one.src) % 3} data-playing={playing || undefined} data-front={front || undefined} data-size={size} className={`files-tape ${className}`} style={style}>
      <Cassette title={name} stamp={one.at ? WEEKDAY.format(new Date(one.at)) : undefined} day={day} length={length} notes={notes} seed={one.src} words={size === 'large'} fill={fullness(seconds)} seconds={seconds} turning={playing} played={played}
        label={[`${name}, a recording`, day, length].filter(Boolean).join(', ')} className={one.private ? 'private-text' : ''} />
    </span>
  )
}
