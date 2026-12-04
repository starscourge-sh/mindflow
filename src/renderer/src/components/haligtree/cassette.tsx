import { useId, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import { still } from '@/lib/motion'

/**
 * The cassette every recording on Files is drawn as (files-records.tsx): a clear smoked shell as the owner's references
 * are (Studio/ui references R162, R164: a cassette in hard light, its clear shell showing the spools, the rollers and
 * the tape inside, a typed paper label, small screws at the corners). Its colours are the book's own: the shell is a
 * shade of the accent (light, plain or deep, set by the `.files-tape[data-tone]` around it, files-records.css), the
 * label the page's paper, the type its ink, so every theme and dark mode follows and a pile never reads as three
 * unrelated colours (the owner, 3 Dec: "too colorful, just work with variations of the accent color/theme").
 * `fill` is how much tape it holds (a longer recording, a fuller spool); `turning`, the hubs turn slowly, as a tape
 * plays (Motion off: still). `words` off draws a small one with its label's type as faint lines.
 */

/** Paint from the CSS custom properties files-records.css sets; SVG attributes cannot read var(), styles can. */
const paint = (name: string): CSSProperties => ({ fill: `var(--cs-${name})` })

export function Cassette({ title, line, fill = 0.5, turning = false, delay = 0, words = true, label, className = '', style }: {
  /** Typed on the label. */
  title: string
  /** The small typed line under it (its day and length). */
  line?: string
  /** How much tape it holds, 0 to 1: the supply spool grows with it. */
  fill?: number
  turning?: boolean
  /** Seconds before the hubs set off. */
  delay?: number
  words?: boolean
  /** What a screen reader says it is. */
  label: string
  className?: string
  style?: CSSProperties
}): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const cy = 55
  const held = Math.min(1, Math.max(0, fill))
  // The supply spool holds the recording, the take-up spool a few turns: a longer recording, a fuller left spool.
  const spool = (cx: number, tape: number): React.JSX.Element => (
    <g>
      <circle cx={cx} cy={cy} r={tape} style={paint('tape')} />
      {/* The wound tape's own grain: fine rings, and the light catching its face. */}
      {tape > 9 && [0.55, 0.78].map((k) => <circle key={k} cx={cx} cy={cy} r={6.4 + (tape - 6.4) * k} fill="none" stroke="#fff" strokeOpacity="0.07" strokeWidth="0.35" />)}
      <circle cx={cx} cy={cy} r={tape} fill={`url(#${id}-wound)`} />
      <motion.g style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' } as CSSProperties} initial={false}
        animate={turning && !still() ? { rotate: [0, 360] } : { rotate: 0 }} transition={turning && !still() ? { duration: 9, ease: 'easeInOut', repeat: Infinity, delay } : { duration: 0 }}>
        {/* The hub: a pale moulded ring, its six teeth pointing into the dark hole the drive goes into. */}
        <circle cx={cx} cy={cy} r="6.4" style={paint('hub')} />
        <circle cx={cx} cy={cy} r="6.4" fill={`url(#${id}-hub)`} />
        <circle cx={cx} cy={cy} r="3.9" fill="#100d0b" />
        {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={cx - 0.65} y={cy - 4} width="1.3" height="1.7" rx="0.3" style={paint('hub')} transform={`rotate(${a} ${cx} ${cy})`} />)}
        <circle cx={cx} cy={cy} r="6.4" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="0.3" />
      </motion.g>
    </g>
  )
  const screw = (x: number, y: number): React.JSX.Element => (
    <g key={`${x} ${y}`}>
      <circle cx={x} cy={y} r="2.5" fill="#000" opacity="0.18" />
      <circle cx={x} cy={y} r="2" fill={`url(#${id}-metal)`} />
      <path d={`M${x - 1.15} ${y} H${x + 1.15} M${x} ${y - 1.15} V${y + 1.15}`} stroke="#1b1714" strokeWidth="0.5" strokeLinecap="round" opacity="0.75" />
      <circle cx={x} cy={y} r="2" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="0.25" />
    </g>
  )
  const supply = 9.5 + held * 10
  const takeup = 7.5 + 1.4
  return (
    <svg role="img" aria-label={label} viewBox="0 0 160 103" className={`block w-full ${className}`} style={style}>
      <defs>
        <clipPath id={`${id}-shell`}><rect x="0" y="0" width="160" height="100" rx="5" /></clipPath>
        <linearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.38" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id={`${id}-wound`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.03" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
        <radialGradient id={`${id}-hub`} cx="0.4" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </radialGradient>
        <radialGradient id={`${id}-metal`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#f4f2ee" />
          <stop offset="0.55" stopColor="#a9a49c" />
          <stop offset="1" stopColor="#5d5750" />
        </radialGradient>
      </defs>
      {/* Its thickness: the shell's edge seen under it, darker, as a cassette lying on a desk shows its side. */}
      <path d="M0.6 94 V97.6 A5 5 0 0 0 5.6 102.6 H154.4 A5 5 0 0 0 159.4 97.6 V94 Z" style={paint('edge')} />
      {/* The back half of the clear shell, the page faint through it. */}
      <rect x="0" y="0" width="160" height="100" rx="5" style={paint('shell')} />
      <g clipPath={`url(#${id}-shell)`}>
        {/* Inside, seen through the plastic: the rollers at the two lower corners and the tape running round them. */}
        <path d={`M${54 - supply} ${cy} C ${54 - supply} 72, 22 74, 18.5 82 L 141.5 82 C 138 74, ${106 + takeup} 72, ${106 + takeup} ${cy}`} fill="none" style={{ stroke: 'var(--cs-tape)' }} strokeWidth="1.1" strokeOpacity="0.85" />
        {[[19, 85.5], [141, 85.5]].map(([x, y]) => (
          <g key={x}><circle cx={x} cy={y} r="4.6" style={paint('hub')} opacity="0.85" /><circle cx={x} cy={y} r="4.6" fill={`url(#${id}-hub)`} /><circle cx={x} cy={y} r="1.5" fill="#100d0b" opacity="0.8" /></g>
        ))}
        {spool(54, supply)}
        {spool(106, takeup)}
        {/* The front half: more smoked plastic, its moulded window round the spools, light raking across it. */}
        <rect x="0" y="0" width="160" height="100" style={paint('front')} />
        <rect x="31" y="37" width="98" height="37" rx="3.5" fill="none" style={{ stroke: 'var(--cs-rim)' }} strokeOpacity="0.45" strokeWidth="0.6" />
        <rect x="31.7" y="37.7" width="96.6" height="35.6" rx="3" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="0.4" />
        {/* The head opening along its foot: a raised ridge with its holes punched through. */}
        <path d="M37 100 L43 80.5 H117 L123 100 Z" style={paint('front')} />
        <path d="M37 100 L43 80.5 H117 L123 100" fill="none" style={{ stroke: 'var(--cs-rim)' }} strokeOpacity="0.55" strokeWidth="0.55" />
        <path d="M43.6 81.2 H116.4" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.4" />
        {[[50, 89, 4.6, 4.6], [61, 87.5, 5.6, 5.6], [93.4, 87.5, 5.6, 5.6], [105.4, 89, 4.6, 4.6]].map(([x, y, w, h]) => (
          <rect key={x} x={x} y={y} width={w} height={h} rx="0.9" fill="#0f0c0a" opacity="0.72" />
        ))}
        <rect x="0" y="0" width="160" height="100" fill={`url(#${id}-light)`} />
        {/* A glint along the top left, where the hard light hits the clear plastic. */}
        <path d="M0 0 H62 L30 100 H0 Z" fill="#fff" opacity="0.06" />
      </g>
      {/* The label, typed: paper of the page, the book's ink. */}
      <rect x="10" y="6.5" width="140" height="26" rx="1.4" style={paint('label')} />
      <rect x="10" y="6.5" width="140" height="26" rx="1.4" fill={`url(#${id}-light)`} opacity="0.45" />
      <rect x="10" y="29.5" width="140" height="3" style={paint('band')} />
      {words ? (
        <g style={{ fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace' }}>
          <text x="15" y="12.6" fontSize="3" letterSpacing="0.5" style={paint('quiet')}>SIDE A</text>
          <text x="15" y="21.6" fontSize="7.6" style={paint('ink')}>{title.length > 30 ? `${title.slice(0, 29)}…` : title}</text>
          {line && <text x="15" y="27" fontSize="3.3" style={paint('quiet')}>{line}</text>}
        </g>
      ) : (
        <g>
          <rect x="15" y="15" width="70" height="4.2" rx="0.8" style={paint('quiet')} opacity="0.55" />
          <rect x="15" y="22.5" width="40" height="2.6" rx="0.6" style={paint('quiet')} opacity="0.4" />
        </g>
      )}
      {/* Its rim: the shell's moulded edge, a hard light on its top, a fine inner line where its thickness turns. */}
      <rect x="0.3" y="0.3" width="159.4" height="99.4" rx="4.8" fill="none" style={{ stroke: 'var(--cs-rim)' }} strokeOpacity="0.8" strokeWidth="0.6" />
      <rect x="1.6" y="1.6" width="156.8" height="96.8" rx="3.8" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.45" />
      <path d="M5 0.55 H155" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.5" />
      {[screw(5.2, 5.2), screw(154.8, 5.2), screw(5.2, 94.8), screw(154.8, 94.8), screw(80, 92.5)]}
    </svg>
  )
}
