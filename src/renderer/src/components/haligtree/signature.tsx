import { Avatar } from './avatar'
import { useLive } from '@/lib/haligtree'
import { openSource, sources } from '@/lib/sources'
import { chime } from '@/lib/sound'

/**
 * A quote's signature: "said by" in the app's font, then the name in a pen's
 * hand, like the names that sign Dia's changelog. Only for a quote shown as a
 * quote, and only the name: never body text. The hand and its colour live in
 * main.css (.mf-signature).
 *
 * Its year lives in one place: a quote that names where it is from has its
 * source's year (shown on the source's page and the margin card); a quote
 * with no source, or a source with no year yet, has its own.
 */
export function Signed({ who, where, year, className = '' }: { who: string | null | undefined; /** Where it is from: that source's year is the quote's. */ where?: string | null; /** The quote's own year. */ year?: string | null; className?: string }): React.JSX.Element | null {
  const name = who?.trim()
  const from = where?.trim() ?? ''
  const born = useLive(() => (from ? sources.card(name, from).then((card) => card?.born ?? '') : Promise.resolve('')), '', [name, from], undefined, 'signed-born')
  if (!name) return null
  // A source whose own name says its year (“tr. George Long (1862)”) has said it already, right under this line.
  const when = [born.trim() || year?.trim()].find((one) => one && !from.includes(one))
  return (
    <span className={`mf-signed ${className}`}>
      <span className="mf-signed-by">said by</span>
      <Avatar name={name} size={15} />
      {/* The name and its year in one run: the row's gap stood between them, a space before ", 1818". */}
      <span className="flex min-w-0 items-baseline">
        {/* Their name opens their page, as a cited book's title does (the owner, 9 Dec: "is there a reason clicking on lord
            henry does not take me to his page"). Its own click: the row or note around it keeps the rest. */}
        <span role="link" tabIndex={0} data-signed-name className="mf-signature cursor-pointer decoration-current/40 underline-offset-2 hover:underline" dir="auto" title={`Open ${name}’s page`}
          onClick={(event) => (event.stopPropagation(), event.preventDefault(), chime('page'), openSource('attribution', name))}
          onKeyDown={(event) => event.key === 'Enter' && (event.stopPropagation(), event.preventDefault(), chime('page'), openSource('attribution', name))}>{name}</span>
        {when && <span data-signed-year className="shrink-0 text-muted-foreground">, {when}</span>}
      </span>
    </span>
  )
}
