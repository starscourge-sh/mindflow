/**
 * The digest's music (assets/score, LICENCES.txt) is one playlist of all fourteen pieces in a fixed order, each
 * running into the next with a crossfade (wrap-music.ts), so a long digest never hears a piece repeat. Where a digest
 * starts in the list comes from its span alone: a week starts in the calm stretch, a month in the lighter middle, a
 * year in the grand stretch, and each issue of a cadence starts one place further on than the issue before it, so two
 * digests in a row never open on the same piece.
 */
export type Track = 'domine-jesu' | 'confutatis' | 'rex-tremendae' | 'figaro' | 'rondo-alla-turca' | 'bach-a-minor' | 'fur-elise'
  | 'moonlight' | 'fifth-symphony' | 'morning-mood' | 'esthers-waltz' | 'johnny' | 'darkness' | 'cinematic-journey'

/**
 * The order. Keys and tempos were measured from the files themselves (chroma against the Krumhansl key profiles over
 * each file's first 25 s and last 30 s; tempo from onset autocorrelation, so slow pieces read at their note rate).
 * Each join puts one piece's closing key next to the next one's opening key: the same key, its parallel major or
 * minor, its relative, or a fifth away. Energy climbs from quiet piano through strings to the grand pieces, and the
 * list wraps from the last grand piece back to the first calm one.
 */
export const ORDER: Track[] = [
  // Calm (weeks start here).
  'moonlight', //         C# minor, ends on G# (its dominant, where the cut falls). After Cinematic Journey's F# minor: a fifth up, and the climb begins again from quiet.
  'morning-mood', //      opens on G# minor colour (E major), ends B major. G# major into G# minor: same keynote, the softest piece follows the softest.
  'esthers-waltz', //     B minor, ends G major. Morning Mood's B major into B minor: same keynote, flute into violin.
  'domine-jesu', //       G minor throughout. Esther's G major into G minor: same keynote, still quiet, now piano.
  // Lighter (months start here).
  'figaro', //            G major throughout. Domine Jesu's G minor brightens into G major: same keynote, the energy lifts into strings.
  'bach-a-minor', //      A minor (much G major colour inside). Figaro's G major into A minor, a step up, carried by the concerto's own G major colour; strings into strings.
  'fur-elise', //         A minor, opens and ends on its E (the dominant). Bach's A minor into A minor: the same key, strings hand over to piano.
  'rondo-alla-turca', //  opens E minor, ends A minor. Für Elise's closing E into E minor: same keynote, a quicker piano piece.
  // Grand (years start here).
  'confutatis', //        A minor, ends on C major. The Rondo's A minor into A minor: the same key, and the Requiem begins.
  'fifth-symphony', //    C minor throughout. Confutatis' C major into C minor: same keynote, the orchestra enters.
  'darkness', //          C minor throughout. The Fifth's C minor into C minor: the same key, darker and shorter.
  'rex-tremendae', //     opens G minor, ends A minor (D minor overall). Darkness' C minor into G minor: a fifth apart, back to the Requiem.
  'johnny', //            B minor throughout. Rex's closing A minor into B minor, a step up, under a march that fades out at its end.
  'cinematic-journey' //  F# minor throughout. Johnny's B minor into F# minor: a fifth apart, the loudest piece last; it wraps to Moonlight a fifth higher.
]

/** Where each cadence may start: a stretch of the order, as [first, last + 1). */
export const STRETCHES: Record<'week' | 'month' | 'year', [number, number]> = { week: [0, 4], month: [4, 8], year: [8, 14] }

const mod = (a: number, n: number): number => ((a % n) + n) % n

/**
 * The span's place in its own run: years by number, months counted from year 0, weeks counted from 1970. Neighbours
 * differ by exactly one.
 */
export function ordinalOf(span: string): number {
  const [period, at = ''] = span.split(':')
  const [y, m = 1, d = 1] = at.split('-').map(Number)
  if (period === 'year') return y
  if (period === 'month') return y * 12 + (m - 1)
  return Math.floor(Date.UTC(y, m - 1, d) / (7 * 86400000) + 0.5)
}

/**
 * Where in the order the span's digest starts ("month:2026-11", "week:2026-11-16", "year:2026"): its cadence's
 * stretch, one place further on for each issue, wrapping inside the stretch.
 */
export function startOf(span: string): number {
  const period = span.split(':')[0]
  const [first, end] = STRETCHES[period === 'year' || period === 'month' ? period : 'week']
  return first + mod(ordinalOf(span), end - first)
}

/** The piece after the one at `at`, wrapping from the last back to the first. */
export const nextOf = (at: number): number => mod(at + 1, ORDER.length)

/** The piece a digest opens on. */
export const trackOf = (span: string): Track => ORDER[startOf(span)]

/** What each piece is called and who made it, as the card's music button names it while it plays (assets/score/LICENCES.txt). */
export const SONGS: Record<Track, { title: string; by: string }> = {
  'domine-jesu': { title: 'Domine Jesu', by: 'Mozart' },
  confutatis: { title: 'Confutatis', by: 'Mozart' },
  'rex-tremendae': { title: 'Rex tremendae', by: 'Mozart' },
  figaro: { title: 'Largo al factotum', by: 'Rossini' },
  'rondo-alla-turca': { title: 'Rondo alla Turca', by: 'Mozart' },
  'bach-a-minor': { title: 'Violin Concerto in A minor', by: 'Bach' },
  'fur-elise': { title: 'Für Elise', by: 'Beethoven' },
  moonlight: { title: 'Moonlight Sonata', by: 'Beethoven' },
  'fifth-symphony': { title: 'Symphony No. 5', by: 'Beethoven' },
  'morning-mood': { title: 'Morning Mood', by: 'Grieg' },
  'esthers-waltz': { title: 'Esther’s Waltz', by: 'Esther Abrami' },
  johnny: { title: 'When Johnny Comes Marching Home', by: 'Cooper Cannell' },
  darkness: { title: 'A Singular Perversion', by: 'Kevin MacLeod' },
  'cinematic-journey': { title: 'Cinematic Journey', by: 'Sutton' }
}

/**
 * The moving background a digest wears on every page (wrap-backdrop.tsx): one per issue, the next issue the next, as
 * the music moves on a piece (the owner, 16 Dec: each issue its own background, "yes").
 */
export const LOOKS = ['Silk', 'Grainient', 'Line Waves', 'Iridescence', 'Ferrofluid'] as const
export type Look = (typeof LOOKS)[number]
export const lookOf = (span: string | undefined): Look => LOOKS[span ? mod(ordinalOf(span), LOOKS.length) : 0]
