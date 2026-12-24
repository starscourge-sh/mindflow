import { useId } from 'react'

/**
 * A hand-struck cancel in an SVG's own units: the ring at (cx, cy) of radius r, `place` round its top and `date`
 * round its foot, and `waves` cancel lines running off to the left or right. `seed` gives each strike its own
 * patches and misses; `tilt` turns it off square. Put it inside an <svg>; it brings its own filter. Drawn after the
 * J-stamp, Side Step '26, Prey '26 and the Kyoto 84c on the owner's board (3 Dec: "still tacky stamp, you can be more
 * realistic than that"): the ring wobbles, the ink lies heavier in patches and misses in places, a hair of bleed at its edges.
 */
export function CancelMark({ cx, cy, r, place, date, waves, ink, seed = 3, tilt = -8 }: { cx: number; cy: number; r: number; place: string; date?: string; /** Which way the cancel lines run off, or none. */ waves?: 'left' | 'right' | null; ink: string; seed?: number; tilt?: number }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const inner = r * 0.7
  // Text set between the rings: round the top its glyphs stand outward from the inner ring; round the foot, inward from the outer.
  const top = inner + r * 0.06
  const foot = r - r * 0.07
  const size = r * 0.19
  const lines = [0, 1, 2, 3, 4]
  const gap = r * 0.36
  const length = r * 2.6
  const start = waves === 'left' ? cx - r * 0.92 : cx + r * 0.92
  const dir = waves === 'left' ? -1 : 1
  const wave = (n: number): string => {
    const y = cy - gap * 2 + n * gap
    const step = length / 6
    const lift = r * (0.1 + ((n * 37 + seed * 13) % 5) * 0.012)
    return `M${start} ${y} q ${(dir * step) / 2} ${-lift} ${dir * step} 0` + ' t'.concat(` ${dir * step} 0`.repeat(5))
  }
  return (
    <g transform={`rotate(${tilt} ${cx} ${cy})`} data-cancel-mark>
      <defs>
        <filter id={`${id}rubber`} x="-60%" y="-30%" width="220%" height="160%" colorInterpolationFilters="sRGB">
          {/* The rubber's give: every line a little uneven. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed={seed} result="give" />
          <feDisplacementMap in="SourceGraphic" in2="give" scale={r * 0.05} xChannelSelector="R" yChannelSelector="G" result="struck" />
          {/* Heavier and lighter patches, and a few gaps where the rubber never met the paper. */}
          <feTurbulence type="fractalNoise" baseFrequency={0.9 / r} numOctaves="2" seed={seed + 7} result="press" />
          <feColorMatrix in="press" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.2 0 0 0 -1.25" result="pressA" />
          {/* Pitting: the paper's tooth showing through the ink. */}
          <feTurbulence type="fractalNoise" baseFrequency={22 / r} numOctaves="1" seed={seed + 2} result="tooth" />
          <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.5 0 0 0 1.55" result="toothA" />
          <feComposite in="struck" in2="pressA" operator="in" result="patched" />
          <feComposite in="patched" in2="toothA" operator="in" result="inked" />
          {/* A hair of bleed into the paper's fibre. */}
          <feGaussianBlur in="inked" stdDeviation={r * 0.018} result="bleed" />
          <feMerge><feMergeNode in="bleed" /><feMergeNode in="inked" /></feMerge>
        </filter>
        <path id={`${id}top`} d={`M${cx - top} ${cy} A ${top} ${top} 0 0 1 ${cx + top} ${cy}`} />
        <path id={`${id}foot`} d={`M${cx - foot} ${cy} A ${foot} ${foot} 0 0 0 ${cx + foot} ${cy}`} />
      </defs>
      <g filter={`url(#${id}rubber)`} style={{ fill: ink, stroke: ink }}>
        <circle cx={cx} cy={cy} r={r} fill="none" strokeWidth={r * 0.07} />
        <circle cx={cx} cy={cy} r={inner} fill="none" strokeWidth={r * 0.045} />
        <text fontSize={size} fontWeight="700" letterSpacing={size * 0.18} stroke="none" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
          <textPath href={`#${id}top`} startOffset="50%" textAnchor="middle">{place}</textPath>
        </text>
        {date && <text fontSize={size} fontWeight="700" letterSpacing={size * 0.18} stroke="none" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
          <textPath href={`#${id}foot`} startOffset="50%" textAnchor="middle">{date}</textPath>
        </text>}
        {/* The ring's middle: the hour bars a date stamp carries. */}
        <path d={`M${cx - inner * 0.55} ${cy - inner * 0.12} H${cx + inner * 0.55} M${cx - inner * 0.55} ${cy + inner * 0.16} H${cx + inner * 0.55}`} fill="none" strokeWidth={r * 0.05} />
        {waves && lines.map((n) => <path key={n} d={wave(n)} fill="none" strokeWidth={r * 0.06} strokeLinecap="round" />)}
      </g>
    </g>
  )
}
