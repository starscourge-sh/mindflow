import { motion } from 'motion/react'
import { EASE } from '@/lib/motion'
import { num } from '../../../../main/dates'
import { GrantControl, ROWS, countOf, lineOf, usePermissions, type Id } from './permissions'
import { PANEL } from './welcome-import'
import { Rolling } from './ui'
import type { PageProps, PageWords } from './welcome-page'

/**
 * Page 6 of the welcome: what macOS must allow, in one panel of three groups side by side, by what each is for, so the
 * page reads across instead of down a long list. Every row is Settings' own (permissions.tsx): its name, its line,
 * its state read live, and the same ask. The Documents folder is left to Settings, where “Book as a folder” needs it.
 */
export const WORDS: PageWords = {
  kicker: 'Permissions',
  title: 'Let it reach a little further.',
  line: 'Without these, what each one describes can’t work. Grant them now, or later in “Settings”.'
}

const GROUPS: { name: string; ids: Id[] }[] = [
  { name: 'To catch a thought', ids: ['mic', 'camera', 'screen'] },
  { name: 'To fit your day', ids: ['contacts', 'calendar'] },
  { name: 'To keep you on time', ids: ['reminders', 'alerts'] }
]
const ASKED = GROUPS.flatMap((group) => group.ids)

export function GrantsPage({ still }: PageProps): React.JSX.Element {
  const { stands, grant, reopen, why } = usePermissions()
  // A row macOS says this Mac has not got is left out (Mac only: on other systems none is shown), and so is a group left empty.
  const groups = GROUPS.map((group) => ({ ...group, rows: ROWS.filter((row) => group.ids.includes(row.id) && stands[row.id] !== 'off') })).filter((group) => group.rows.length)
  const count = countOf(stands, ASKED)
  return (
    <motion.div data-grants data-welcome-page="grants" className="relative w-full"
      initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay: 0.12 }}>
      {/* The count stands over the panel's right edge, belonging to the rows it counts; it takes no room, so the panel's top is every page's. */}
      {count && (
        <p aria-live="polite" data-permit-count={`${count.given}/${count.shown}`} className="absolute right-0 bottom-[calc(100%+0.75rem)] text-[0.8125rem] font-semibold tabular-nums text-(--mf-muted-strong)">
          <Rolling text={`${num(count.given)} of ${num(count.shown)} granted`} />
        </p>
      )}
      <div className={`grid overflow-hidden ${PANEL}`} style={{ gridTemplateColumns: `repeat(${groups.length || 1}, minmax(0, 1fr))` }}>
        {groups.map((group) => (
          <section key={group.name} data-grant-group className="flex min-w-0 flex-col pt-1 pb-1.5 [&+&]:border-l [&+&]:border-foreground/10">
            <h2 className="px-3.5 pt-3 pb-0.5 text-[0.75rem] font-semibold text-muted-foreground">{group.name}</h2>
            {group.rows.map((row) => {
              const Icon = row.icon
              const stand = stands[row.id]
              return (
                <div key={row.id} data-grant={row.id} data-state={stand} className="grid grid-cols-[1.875rem_minmax(0,1fr)_auto] items-start gap-x-[0.6875rem] py-3.5 pr-3 pl-3 [&+&]:border-t [&+&]:border-foreground/[0.07]">
                  <span aria-hidden className="flex size-[1.875rem] items-center justify-center rounded-lg border border-border/70 bg-background/70 text-foreground/75"><Icon className="size-[0.9375rem]" strokeWidth={1.8} /></span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[0.84375rem] leading-tight font-semibold text-foreground">{row.name}</span>
                    <span className="text-[0.75rem] leading-[1.38] text-pretty text-muted-foreground">{lineOf(row, stand, why)}</span>
                  </span>
                  {/* One width whatever it says, so the words beside it never re-wrap as “Grant…” becomes “Granted”. */}
                  <span className="grid min-w-[5.5rem] justify-items-end">
                    <GrantControl row={row} stand={stand} grant={grant} reopen={reopen} />
                  </span>
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </motion.div>
  )
}
