import { useMemo } from 'react'

import type { Media } from '../../../../main/media'
import { clock, soundTitle } from './sound-player'
import './files-records.css'

/**
 * A recording drawn as a record in its sleeve: the sleeve's cover drawn from its name (or its meeting's, the note it
 * is in), the same cover for the same name every time, and the record peeking out at its side, black, clear or
 * coloured vinyl, with a paper label at its centre carrying its name, date and length. Pointed at, the record slides
 * further out; playing, it turns slowly. All drawn here, never a real album's art.
 */

/** A number from words, the same for the same words. */
const hashOf = (text: string): number => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h
}

/** The kinds of vinyl: most records are black; some clear, some coloured. */
const VINYLS = ['black', 'black', 'black', 'clear', 'colour', 'colour'] as const
/** What a sleeve's cover is drawn with: rings, stripes, a sun, a grid of dots. */
const MOTIFS = ['rings', 'stripes', 'sun', 'dots'] as const
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What a recording is called on its sleeve: its own name, else its meeting's (the note it is in). */
const sleeveName = (one: Media): string => {
  const own = one.name ? soundTitle(one.name, null) : ''
  return own && own !== 'Voice note' ? own : one.uses[0]?.title || own || 'Voice note'
}

/** The sleeve alone, as a recording's face wherever a file shows its cover (Recent, a table's face): its drawn art; its name is said under it there. */
export function Sleeve({ one, className = '' }: { one: Media; className?: string }): React.JSX.Element {
  return <Vinyl one={one} size="small" bare className={`files-record-bare ${className}`} />
}

export function Vinyl({ one, playing = false, front = false, bare = false, size = 'large', className = '', style }: {
  one: Media
  /** The sleeve alone, no record (a file's face). */
  bare?: boolean
  /** The front sleeve of a crate: its record slides out when the crate is pointed at. */
  front?: boolean
  /** Set while it plays: the record turns slowly. */
  playing?: boolean
  /** Large: a pile's sleeve, its label's words readable; small: a row's, words left off. */
  size?: 'large' | 'small'
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const name = sleeveName(one)
  const look = useMemo(() => {
    const h = hashOf(name)
    const hue = h % 360
    const turn = 140 + ((h >>> 9) % 80)
    return {
      vinyl: VINYLS[(h >>> 3) % VINYLS.length],
      motif: MOTIFS[(h >>> 6) % MOTIFS.length],
      // Two inks a little apart on the wheel, never neon: a printed sleeve's colours.
      a: `oklch(0.62 0.12 ${hue})`,
      b: `oklch(0.32 0.08 ${(hue + turn) % 360})`,
      c: `oklch(0.86 0.08 ${(hue + 40) % 360})`,
      disc: `oklch(0.55 0.16 ${(hue + 180) % 360})`,
      label: `oklch(0.9 0.05 ${(hue + 60) % 360})`,
      tilt: ((h >>> 12) % 50) - 25
    }
  }, [name])
  const vars = { '--rec-a': look.a, '--rec-b': look.b, '--rec-c': look.c, '--rec-disc': look.disc, '--rec-label': look.label, '--rec-tilt': `${look.tilt}deg`, ...style } as React.CSSProperties
  return (
    <span data-record={look.vinyl} data-motif={look.motif} data-playing={playing || undefined} data-front={front || undefined} data-size={size} className={`files-record ${className}`} style={vars}>
      {!bare && <span aria-hidden className="files-record-disc">
        <span className="files-record-spin">
          <span className="files-record-label">
            {size === 'large' && (
              <>
                <span className="files-record-label-name">{name}</span>
                <span className="files-record-label-line">{[one.at ? DAY.format(new Date(one.at)) : '', one.seconds ? clock(one.seconds) : ''].filter(Boolean).join(' · ')}</span>
              </>
            )}
          </span>
        </span>
      </span>}
      <span className="files-record-sleeve">
        <span aria-hidden className="files-record-art" />
        {size === 'large' && <span className={`files-record-title ${one.private ? 'private-text' : ''}`}>{name}</span>}
      </span>
    </span>
  )
}
