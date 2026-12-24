import { Cake, Flag, FlagTriangleRight, GraduationCap, Heart, Library, MapPin, Music, Plane, Rocket, Star } from 'lucide-react'

/** An emoji without the mark that asks for it in colour: the same heart is kept with it and without. */
export const bareIcon = (icon: string): string => icon.replace(/\uFE0F/g, '')

/**
 * A marked day's icon as the app draws it: the everyday ones as line icons in the ink of what they stand in, any other
 * emoji as itself, and the plain flag where none was picked. What is kept is the emoji, so words that name the day (the
 * menu bar, a notice) can say it too.
 */
const DRAWN = new Map<string, typeof Flag>(Object.entries({ '✈️': Plane, '🎂': Cake, '🚀': Rocket, '🎵': Music, '📍': MapPin, '❤️': Heart, '⭐': Star, '🎓': GraduationCap, '📚': Library, '🏁': Flag }).map(([icon, drawn]) => [bareIcon(icon), drawn]))

export function MarkGlyph({ icon, solid, className = 'size-4' }: { icon: string | null | undefined; /** The plain flag filled, where it stands small in a grid. */ solid?: boolean; className?: string }): React.JSX.Element {
  const Drawn = icon ? DRAWN.get(bareIcon(icon)) : FlagTriangleRight
  if (Drawn) return <Drawn aria-hidden data-mark-glyph={icon || 'flag'} className={`shrink-0 ${className}`} fill={solid && !icon ? 'currentColor' : 'none'} strokeWidth={2} />
  return <span aria-hidden data-mark-glyph={icon} className={`grid shrink-0 place-items-center leading-none ${className}`}><span className="text-[0.95em]">{icon}</span></span>
}
