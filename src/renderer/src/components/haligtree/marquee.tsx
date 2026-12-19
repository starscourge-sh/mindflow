import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { still } from '@/lib/motion'

/**
 * One line that never breaks: when its words are wider than the room, they glide slowly to their end, rest, and glide
 * back, faded at the edge that hides words (the owner, 27 Nov: titles as a marquee, "instead of long text that
 * sometimes breaks"). A pointer on it holds it still. Reduce motion or Motion off: cut with an ellipsis, whole on hover.
 */
export function Marquee({ children, className = '', title, tip }: { children: ReactNode; className?: string; title?: string; /** A tip's words: read in the second or two it is up, so they start at once, glide faster and are never held still by the pointer. */ tip?: boolean }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const [over, setOver] = useState(0)
  // How far its words run past the room: read when either changes size (in the observer's own time, after layout, so the
  // read forces nothing) and when its words change. It was read, and a new observer made, on every render of whatever
  // held it (its words are a new node each time), each read forcing a layout: 64 ms of a let-go's frames in
  // keep-walk's profile (19 Dec).
  const read = useRef((): void => setOver(Math.max(0, Math.ceil((line.current?.scrollWidth ?? 0) - (box.current?.clientWidth ?? 0)))))
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => read.current())
    if (box.current) watch.observe(box.current)
    if (line.current) watch.observe(line.current)
    return () => watch.disconnect()
  }, [])
  // Its words as drawn: measured again before the frame is painted, only when they are new.
  const words = useRef<string | null>(null)
  useLayoutEffect(() => {
    const now = line.current?.textContent ?? ''
    if (now === words.current) return
    words.current = now
    read.current()
  })
  // A tip with Motion off cannot glide, and is never hovered to read the rest: its words wrap inside its width instead
  // of stopping at "…" (a Settings row's "?" read "Off to start: quick capture is the box alone. ⌘\ in quic…", 16 Dec).
  // Whatever its length, so a wrapped line, measured as fitting, never turns back into a cut one.
  const wraps = !!tip && still()
  const moves = over > 4 && !still()
  // About 28px a second each way, with a rest of two seconds at each end, so it reads at an easy pace.
  const travel = over / (tip ? 70 : 28)
  const cycle = 2 * travel + 4
  return (
    <span ref={box} title={title ?? (typeof children === 'string' ? children : undefined)} data-marquee={wraps ? 'wraps' : moves ? 'moves' : over > 4 ? 'cut' : undefined}
      className={`group/marquee block min-w-0 ${wraps ? 'whitespace-normal' : `overflow-hidden whitespace-nowrap ${over > 4 && !moves ? 'text-ellipsis' : ''}`} ${className}`}
      style={moves ? { maskImage: 'linear-gradient(90deg, transparent, #000 0.75rem, #000 calc(100% - 0.75rem), transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 0.75rem, #000 calc(100% - 0.75rem), transparent)' } : undefined}>
      <span ref={line} className={`inline-block ${moves ? `mf-marquee ${tip ? '' : 'group-hover/marquee:[animation-play-state:paused]'}` : ''}`}
        style={moves ? ({ '--mf-marquee-x': `-${over}px`, animationDuration: `${cycle.toFixed(1)}s`, ...(tip ? { animationDelay: `-${(0.12 * cycle - 0.35).toFixed(2)}s` } : {}), '--mf-marquee-rest': `${((2 / cycle) * 100).toFixed(1)}%`, paddingInline: '0.75rem' } as React.CSSProperties) : undefined}>
        {children}
      </span>
    </span>
  )
}
