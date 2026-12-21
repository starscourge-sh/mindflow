import type { ComponentProps, CSSProperties } from 'react'
import { cn } from '@/lib/cn'

/**
 * A colour as every colour circle in the app shows it: a small round of it in a soft halo of itself (the owner, 21 Dec,
 * of the dots on the Goals list: "can you make all color circles show using these fancy circles"). `InkDot` marks a thing's
 * own colour (a calendar, a tag, a group on the map, a goal); `Swatch` is one to pick from a row. Both wear `ink-dot`
 * (main.css), as the few drawn by a stylesheet alone do (a theme's three).
 */
export function InkDot({ ink, size = 2.5, className, style, ...rest }: { ink: string; /** How wide the round is, in quarter rems as Tailwind's `size-*`; the halo is a quarter of it more on each side. */ size?: number } & ComponentProps<'span'>): React.JSX.Element {
  return <span aria-hidden className={cn('ink-dot inline-block', className)} style={{ '--dot-ink': ink, '--dot-size': `${size / 4}rem`, ...style } as CSSProperties} {...rest} />
}

/**
 * One colour to pick, as every row of them draws it. The one in use has its tick and a halo wider and stronger than the
 * rest: never a ring round it.
 * `own`: no colour of its own, the theme's: a ring of the theme's colour, never a round filled with it. Filled, a book's
 * "No colour" stood beside "Blue" as a second blue dot in a blue theme (the owner, 18 Dec).
 * `paper`: a paper's colour (a sticky's, a drawing's), pale enough to be lost on a pale panel, so a hairline edge holds it.
 */
export const Swatch = ({ color, on, own, paper }: { color: string; on: boolean; own?: boolean; paper?: boolean }): React.JSX.Element => (
  <span aria-hidden data-swatch={on ? 'on' : ''} data-swatch-own={own ? '' : undefined} className="ink-dot flex items-center justify-center" style={{ '--dot-ink': color, '--dot-size': '0.875rem', ...(paper && { '--dot-edge': 'color-mix(in oklab, var(--foreground) 25%, transparent)' }), ...(on && { '--dot-halo': '0.25rem', '--dot-glow': '45%' }) } as CSSProperties}>
    {/* Its tick in whichever of dark and light reads on it: the page's own colour was lost on a pale yellow. */}
    {on && <svg viewBox="0 0 12 12" className="size-3" style={{ color: own ? color : `oklch(from ${color} clamp(0.25, (0.72 - l) * 1000, 0.98) 0 h)` }}><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
  </span>
)
