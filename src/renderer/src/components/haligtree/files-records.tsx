import { useMemo } from 'react'

import type { Media } from '../../../../main/media'
import { clock, soundTitle } from './sound-player'
import { Drawing, type DrawingKind } from './wrap-art'
import { WASH } from './wrap-look'
import './files-records.css'

/**
 * A recording drawn as a record in its paper sleeve, in the book's own look (Wrapped's pages, the owner's still1): a
 * sleeve of cream card with the paper's grain and a hairline edge, on its face one small ink drawing with a single
 * watercolour wash, its name set small in the book serif; the record peeking out at its side matte soft black with a
 * paper label. The drawing and its wash are picked from the recording's name, so the same name always wears the same
 * sleeve. Pointed at, the record slides further out; playing, it turns slowly. All drawn here, never a real album's art.
 */

/** A number from words, the same for the same words. */
const hashOf = (text: string): number => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h
}

/** The drawings a sleeve may wear (Wrapped's set, wrap-art.tsx), and the one wash laid into each. */
const KINDS: DrawingKind[] = ['horizon', 'lamp', 'sprig', 'quill', 'hourglass', 'books']
const WASHES = Object.values(WASH)
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What a recording is called on its sleeve: its own name, else its meeting's (the note it is in). */
const sleeveName = (one: Media): string => {
  const own = one.name ? soundTitle(one.name, null) : ''
  return own && own !== 'Voice note' ? own : one.uses[0]?.title || own || 'Voice note'
}

/** A sleeve's drawing and wash, from its name. */
export const sleeveLook = (one: Media): { kind: DrawingKind; wash: string; tilt: number } => {
  const h = hashOf(sleeveName(one))
  return { kind: KINDS[h % KINDS.length], wash: WASHES[(h >>> 5) % WASHES.length], tilt: ((h >>> 12) % 5) - 2 }
}

/** The sleeve alone, as a recording's face wherever a file shows its cover (Recent, a table's face): its drawn art; its name is said under it there. */
export function Sleeve({ one, className = '' }: { one: Media; className?: string }): React.JSX.Element {
  return <Vinyl one={one} size="small" bare className={`files-record-bare ${className}`} />
}

export function Vinyl({ one, playing = false, front = false, bare = false, size = 'large', className = '', style }: {
  one: Media
  /** The sleeve alone, no record (a file's face). */
  bare?: boolean
  /** The front sleeve of a stack: its record slides out when the stack is pointed at. */
  front?: boolean
  /** Set while it plays: the record turns slowly. */
  playing?: boolean
  /** Large: a stack's sleeve, its name on it and on its label; small: a row's, words left off. */
  size?: 'large' | 'small'
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const name = sleeveName(one)
  const look = useMemo(() => sleeveLook(one), [one])
  return (
    <span data-record-sleeve={look.kind} data-playing={playing || undefined} data-front={front || undefined} data-size={size} className={`files-record ${className}`} style={style}>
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
        <span aria-hidden className="files-record-art" style={{ transform: `rotate(${look.tilt}deg)` }}>
          <Drawing kind={look.kind} wash={look.wash} play={false} className="files-record-drawing" />
        </span>
        {size === 'large' && <span className={`files-record-title ${one.private ? 'private-text' : ''}`}>{name}</span>}
      </span>
    </span>
  )
}
