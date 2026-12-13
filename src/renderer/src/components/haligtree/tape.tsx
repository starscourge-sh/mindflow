import { SANDBOX } from '@/lib/sandbox'
/**
 * A strip of matte tape holding a note to the desk: torn at both ends, a
 * little see-through, with the faint grain tape has, and now and then a
 * glint of light crossing it as if the room moved. Over the top edge where
 * the window has room round the note. On glass the window ends at the note,
 * so the tape sits on the card, where the window cannot cut it.
 */
export function Tape({ inside = false, className = '' }: { inside?: boolean; className?: string }): React.JSX.Element {
  // On glass the tape lies on the card's head, so in the sandbox the word "Sandbox" is written on it rather than
  // stamped beside the title, where the tape lay over the stamp ("tape...?", 25 Nov).
  const said = inside && SANDBOX
  return <span aria-hidden className={`mf-tape pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 -rotate-2 ${inside ? 'top-1 !h-3.5' : '-top-2.5'} ${said ? 'flex items-center justify-center text-[0.5294rem] leading-none font-semibold tracking-wide [color:color-mix(in_oklab,var(--tt-color-text-yellow),var(--foreground)_35%)]' : ''} ${className}`}>{said && 'Sandbox'}</span>
}
