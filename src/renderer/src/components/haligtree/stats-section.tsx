import { Children, useState, type ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'

import { ISLAND } from '@/lib/float'
import { chime } from '@/lib/sound'
import { useFold } from './islands'
import { Fades, Rolling } from './ui'
import { num } from '../../../../main/dates'
import './stats.css'

/** A number inside a sentence, set apart only by weight and even figures. It rolls into place. */
// Each figure is wrapped with the mark after it (whitespace-nowrap), so a comma never starts a line.
export function N({ children }: { children: ReactNode }): React.JSX.Element {
  return <strong className="font-semibold text-foreground proportional-nums">{typeof children === 'string' || typeof children === 'number' ? <Rolling text={children} /> : children}</strong>
}

type Big = { value: string | number; label: string }
/** A section's one number, set large, and its unit beside it in the body's size and full ink: small and grey it read as a footnote to its own number. */
const Lead = ({ value, label }: Big): React.JSX.Element => (
  <p className="flex items-baseline gap-2 pt-1">
    <span className="mf-worn text-[2.25rem] leading-none text-foreground"><Rolling text={value} /></span>
    <span className="text-body text-foreground"><Fades>{label}</Fades></span>
  </p>
)

/**
 * On Stats, what stands behind a number: its name in a row, how many it holds at the right, and all of it under that once
 * opened. `bare`: rows that reach the box's edges. Drawn from the first time it is opened, so a page of lists of thousands
 * opens as fast as one of none.
 */
export function Fold({ title, count, big, bare, children }: { title: string; count?: number; big?: Big; bare?: boolean; children: ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [met, setMet] = useState(false)
  return (
    <div className="mf-st-fold" data-stats-fold={title}>
      <button type="button" aria-expanded={open} onClick={() => (chime(open ? 'fold' : 'open'), setMet(true), setOpen(!open))}>
        <ChevronRight aria-hidden />{title}{count !== undefined && <small><Rolling text={num(count)} /></small>}
      </button>
      <div className="mf-st-room" data-open={open || undefined} inert={!open}><div>{met && (bare ? children : <div className="mf-st-more">{big && <Lead {...big} />}{children}</div>)}</div></div>
    </div>
  )
}

/**
 * One island per section, the Inbox's: a small head with its icon, name and a
 * fold (kept between visits), then its one number set large, then each
 * sentence, chart or fact a row of its own under a hairline; a row left out
 * leaves no gap.
 */
export function Section({ title, big, icon: Icon, children }: { title: string; big?: Big; icon?: LucideIcon; children: ReactNode }): React.JSX.Element {
  const fold = useFold(`stats:${title.replace(/\d{4}/, 'year')}`, { total: 0 })
  const given = Children.toArray(children)
  // The big figure leads the first row; with no rows under it (Today with nothing else to count) it is a row of its own,
  // and with neither there is no island at all (the owner, 6 Dec, showed Today opening to a bare line).
  const rows = given.length ? given : big ? [null] : []
  return (
    <section data-group={title} data-folded={fold.folded || undefined} className="mt-8 first:mt-0">
      <h2 className="mb-2">
        <button type="button" data-island-head={title} aria-expanded={!fold.folded} onClick={() => fold.onFold()}
          className="group/head flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-control font-semibold text-foreground transition-colors hover:bg-accent/50">
          {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 truncate">{title}</span>
          <ChevronRight aria-hidden className={`ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-(--mf-ease) group-hover/head:text-foreground ${fold.folded ? '' : 'rotate-90'}`} />
        </button>
      </h2>
      {!fold.folded && rows.length > 0 && (
        <div className={`${ISLAND} rounded-xl`}>
          {rows.map((row, index) => (
            <div key={index} className="space-y-3 px-4 py-3 leading-relaxed text-muted-foreground">
              {index === 0 && big && <Lead {...big} />}
              {row}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * One fact in a section, a row of its own: what it counts on the left, in
 * the page's own words, and the number on the right in full ink; a quiet
 * line under the words says what to make of it.
 */
export function Fact({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }): React.JSX.Element {
  return (
    <div data-fact className="flex items-baseline justify-between gap-4">
      <div className="min-w-0">
        <p className="text-body text-foreground">{label}</p>
        {note && <p className="mt-0.5 text-control leading-snug text-muted-foreground">{note}</p>}
      </div>
      <span className="shrink-0 text-body font-semibold text-foreground tabular-nums">{typeof value === 'string' || typeof value === 'number' ? <Rolling text={value} /> : value}</span>
    </div>
  )
}

