import { useId, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import { still } from '@/lib/motion'
import { TYPE } from './wrap-look'

/**
 * The one cassette the app draws: the digest's year tape (wrap-series.tsx SeriesCassette) and every recording on Files'
 * Audio shelf (files-records.tsx, owner 27 Nov: "lets move from the vinyl look to tape"). Drawn from the owner's
 * references, never copied (Studio/bug-reports/27nov/tape-refs: a ribbed shell with screws and light raking across it,
 * a paper label written on by hand, the reels in their window showing the wound tape). `run` is how much tape has
 * wound onto the right spool; `turning`, the hubs turn slowly, as a tape plays (Motion off: still). `words` off draws a
 * small one with its label blank, so a row's tape reads as a tape and not as grey smudge.
 */
export const TAPE_PRINT = { paper: '#f7f1e3', ink: '#221d1a', quiet: '#6f655a' } as const

export function Cassette({ shell, title, line, sides, band, fine, mark, run = 0.5, turning = false, delay = 0, words = true, label, className = '', style }: {
  /** The shell's colour. */
  shell: string
  /** Written on the label by hand. */
  title: string
  /** The small typed line under it. */
  line?: string
  /** Side A's and side B's words, on the band across the label's foot. */
  sides?: [string, string]
  /** The band's colour (the shell's, unless said). */
  band?: string
  /** Fine print on the shell under the label (the digest's "365 DAYS · TYPE II · HIGH BIAS"). */
  fine?: string
  /** Big, set at the label's right (the digest's year). */
  mark?: string
  run?: number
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
  const cy = 49
  const wound = Math.min(1, Math.max(0, run))
  const reel = (cx: number, on: number): React.JSX.Element => (
    <g>
      {/* The tape wound on this spool, brown and glossy, as wide as what has run onto it. */}
      <circle cx={cx} cy={cy} r={8 + on * 8} fill="#3b2a1e" />
      <circle cx={cx} cy={cy} r={8 + on * 8} fill={`url(#${id}-sheen)`} />
      <motion.g style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' } as CSSProperties} initial={false}
        animate={turning && !still() ? { rotate: [0, 360] } : { rotate: 0 }} transition={turning && !still() ? { duration: 9, ease: 'linear', repeat: Infinity, delay } : { duration: 0 }}>
        <circle cx={cx} cy={cy} r="7" fill={TAPE_PRINT.paper} />
        <circle cx={cx} cy={cy} r="3" fill={shell} />
        {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={cx - 0.8} y={cy - 6.6} width="1.6" height="3" fill={shell} transform={`rotate(${a} ${cx} ${cy})`} />)}
      </motion.g>
    </g>
  )
  return (
    <svg role="img" aria-label={label} viewBox="0 0 160 100" className={`block w-full ${className}`} style={style}>
      <defs>
        <linearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
        <pattern id={`${id}-ribs`} width="1.6" height="100" patternUnits="userSpaceOnUse"><rect width="0.5" height="100" fill="#000" opacity="0.12" /></pattern>
        <radialGradient id={`${id}-sheen`} cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#c8925c" stopOpacity="0.55" /><stop offset="0.6" stopColor="#c8925c" stopOpacity="0.08" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></radialGradient>
        <clipPath id={`${id}-window`}><rect x="40" y="37" width="80" height="24" rx="12" /></clipPath>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.22" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect x="0" y="0" width="160" height="100" rx="6" fill={shell} />
      <rect x="0" y="0" width="160" height="100" rx="6" fill={`url(#${id}-ribs)`} />
      <rect x="0" y="0" width="160" height="100" rx="6" fill={`url(#${id}-light)`} />
      <rect x="0.4" y="0.4" width="159.2" height="99.2" rx="5.8" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="0.8" />
      {[[7, 7], [153, 7], [7, 93], [153, 93], [80, 93]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="2.2" fill="#d8d2c8" /><circle cx={x} cy={y} r="2.2" fill={`url(#${id}-light)`} /><path d={`M${x - 1.3} ${y} H${x + 1.3} M${x} ${y - 1.3} V${y + 1.3}`} stroke={TAPE_PRINT.ink} strokeWidth="0.45" opacity="0.6" /></g>)}
      <rect x="12" y="11" width="136" height="64" rx="3" fill={TAPE_PRINT.paper} />
      {[22, 28, 34].map((y) => <path key={y} d={`M18 ${y} H142`} stroke={TAPE_PRINT.quiet} strokeWidth="0.3" opacity="0.55" />)}
      {words && <text x="18" y="20" fontSize="9" fill={TAPE_PRINT.ink} style={{ fontFamily: TYPE.hand }}>{title.length > 34 ? `${title.slice(0, 33)}…` : title}</text>}
      {words && line && <text x="18" y="33" fontSize="3" fill={TAPE_PRINT.quiet} style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{line}</text>}
      <rect x="12" y="66" width="136" height="9" fill={band ?? shell} opacity="0.92" />
      {words && sides && <text x="18" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" fill={TAPE_PRINT.paper} style={{ fontFamily: TYPE.label }}>{sides[0]}</text>}
      {words && sides && <text x="142" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" textAnchor="end" fill={TAPE_PRINT.paper} style={{ fontFamily: TYPE.label }}>{sides[1]}</text>}
      {/* The reels' window sits on the label above its band, clear of every word on it; glass over it. */}
      <rect x="40" y="37" width="80" height="24" rx="12" fill="#14110e" />
      <g clipPath={`url(#${id}-window)`}>
        {reel(58, 1 - wound)}
        {reel(102, wound)}
      </g>
      <rect x="40" y="37" width="80" height="24" rx="12" fill={`url(#${id}-glass)`} stroke="#000" strokeOpacity="0.5" strokeWidth="0.6" />
      <path d="M44 100 L52 82 H108 L116 100 Z" fill={TAPE_PRINT.ink} opacity="0.3" />
      {words && mark && <text x="142" y="33" textAnchor="end" fontSize="14" fill={shell} style={{ fontFamily: TYPE.display }}>{mark}</text>}
      {words && fine && <text x="148" y="80.5" textAnchor="end" fontSize="2.6" fill="#fff" opacity="0.55" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{fine}</text>}
    </svg>
  )
}
