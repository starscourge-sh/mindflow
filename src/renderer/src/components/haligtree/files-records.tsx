import { useMemo } from 'react'

import type { Media } from '../../../../main/media'
import { clock, soundTitle } from './sound-player'
import './files-records.css'

/**
 * A recording drawn as a record in its sleeve, as a small press would print one: a sleeve of cream card printed with
 * a fine ink whorl (hundreds of short broken arcs round a centre, like a fingerprint or the lines of a map), its name
 * set small at the top as a back cover's; the record peeking out at its side clear vinyl, grey and see-through with fine
 * grooves and a cream label. The whorl is grown from the recording's own name, so the same name always wears the same
 * sleeve and no two names wear one alike. Pointed at, the record slides further out; playing, it turns slowly.
 */

/** A number from words, the same for the same words. */
const hashOf = (text: string): number => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h
}

/** Numbers from 0 to 1 that follow from a seed, the same seed the same numbers (mulberry32). */
const seeded = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What a recording is called on its sleeve: its own name, else its meeting's (the note it is in). */
const sleeveName = (one: Media): string => {
  const own = one.name ? soundTitle(one.name, null) : ''
  return own && own !== 'Voice note' ? own : one.uses[0]?.title || own || 'Voice note'
}

/** Whorls grown so far, by name and fineness: a list of fifty sleeves grows each once. */
const whorls = new Map<string, string>()

/**
 * A sleeve's whorl, as one SVG path on a 100 by 100 face: rings of short arcs round a centre, each ring broken into
 * strokes and gaps, thick on one side and thinning to stray lines on the other, each ring turned a little further
 * than the last so the whole winds like a fingerprint. Its centre, how tight it winds, how close its rings lie, how
 * long its strokes run and where it thins are all read from the name. `fine`: a small sleeve's, its rings further
 * apart, so it reads as lines and not a grey smudge.
 */
export function whorlOf(name: string, fine = false): string {
  const key = `${fine ? 's' : 'l'}:${name}`
  const kept = whorls.get(key)
  if (kept) return kept
  const r = seeded(hashOf(name))
  const cx = 24 + r() * 52
  const cy = 22 + r() * 56
  const twist = (r() - 0.5) * 0.09
  const step = (0.95 + r() * 0.6) * (fine ? 1.7 : 1)
  const thick = r() * Math.PI * 2
  const contrast = 0.55 + r() * 0.4
  const run = 9 + r() * 14
  const gap = 0.6 + r() * 1.8
  const reach = Math.max(Math.hypot(cx, cy), Math.hypot(100 - cx, cy), Math.hypot(cx, 100 - cy), Math.hypot(100 - cx, 100 - cy))
  const at = (n: number): string => n.toFixed(1)
  const out: string[] = []
  for (let ring = 1.2; ring < reach; ring += step * (0.85 + r() * 0.3)) {
    const turn = ring * twist
    // Further out, the thin side thins more: the whorl ends in a few stray lines.
    const fade = Math.min(1, ring / 70)
    let angle = r() * Math.PI * 2
    const end = angle + Math.PI * 2
    while (angle < end) {
      const length = Math.min((run * (0.4 + r() * 1.2)) / ring, Math.PI * 0.9)
      const to = Math.min(end, angle + length)
      const side = 0.5 + 0.5 * Math.cos(angle - thick - turn)
      if (r() < 1 - contrast * (1 - side) - fade * 0.35 * (1 - side)) {
        // A breath of spiral in each stroke: its far end a hair further out.
        const r0 = ring
        const r1 = ring + step * 0.35 * (to - angle)
        const x0 = cx + r0 * Math.cos(angle), y0 = cy + r0 * Math.sin(angle)
        const x1 = cx + r1 * Math.cos(to), y1 = cy + r1 * Math.sin(to)
        const midX = cx + ring * Math.cos((angle + to) / 2), midY = cy + ring * Math.sin((angle + to) / 2)
        if (midX > -4 && midX < 104 && midY > -4 && midY < 104) out.push(`M${at(x0)} ${at(y0)}A${at(ring)} ${at(ring)} 0 0 1 ${at(x1)} ${at(y1)}`)
      }
      angle = to + (gap * (0.3 + r() * 1.4)) / Math.max(ring, 3)
    }
  }
  const d = out.join('')
  whorls.set(key, d)
  return d
}

/** The sleeve alone, as a recording's face wherever a file shows its cover (a table's face, a frost): its whorl; its name is said under it there. */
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
  /** Large: a stack's or a Recent tile's sleeve, its name on it and on its label; small: a row's, words left off. */
  size?: 'large' | 'small'
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const name = sleeveName(one)
  const whorl = useMemo(() => whorlOf(name, size === 'small'), [name, size])
  return (
    <span data-record-sleeve="" data-playing={playing || undefined} data-front={front || undefined} data-size={size} className={`files-record ${className}`} style={style}>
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
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="files-record-whorl"><path d={whorl} /></svg>
        {size === 'large' && <span className={`files-record-title ${one.private ? 'private-text' : ''}`}>{name}</span>}
      </span>
    </span>
  )
}
