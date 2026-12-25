import { Fold } from './stats-section'
import { useReading } from '@/lib/reads-in'

import { unloaded, useLive, haligtree, type Focus } from '@/lib/haligtree'
import { honestSaid, usePractices, type PracticeRow } from '@/lib/practices'
import { Button } from '@/components/ui/button'
import { Island, Page } from './ui'

/**
 * A practice's page, while it runs or once its offer is taken: what stuck
 * last time, if anything did. A practice is a repeating task with "Practise it" on (practise-it.tsx),
 * so there is no list of them here: they are with your routines.
 */
export function PracticesView({ focus, onOpen }: { focus?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const all = usePractices()
  const running = useLive(haligtree.focusNow, null as Focus | null)
  const live = running?.practiceId ? all.find((one) => one.id === running.practiceId) : undefined
  const shown = live ?? (focus ? all.find((one) => one.id === focus) : undefined)
  return (
    // A header line on the shared column, as every list page has: what is open on the left, the way to the routines
    // on the right. The page had none, and its words sat centred, 238px in from the column.
    <Page title={shown?.name ?? 'Practise it'}
      lead={<span className="truncate font-medium whitespace-nowrap text-foreground">{shown ? (live ? `Practising: ${shown.name}` : shown.name) : 'Practise it'}</span>}
      actions={<Button size="sm" variant="ghost" className="cursor-pointer" onClick={() => onOpen('view', 'routines')}>Open Routines</Button>}>
      <div className="px-5 pb-16">
        {shown ? <Desk practice={shown} running={!!live} /> : (
          <div className="flex max-w-md flex-col items-start gap-3 pb-6">
            <p className="text-base text-foreground">Practising is part of a repeating task now.</p>
            <p className="text-control leading-relaxed text-muted-foreground">Open a routine and turn on “Practise it”: at its time it offers you the timer, and afterwards asks “What stuck?”.</p>
          </div>
        )}
      </div>
    </Page>
  )
}

/**
 * What stuck last time, the one thing on a practice's page: the session itself is just the timer. The first time there is
 * nothing yet, and it says what will stand here: the page was empty under its name (week walk, 22 Dec).
 */
function Desk({ practice, running }: { practice: PracticeRow; running: boolean }): React.JSX.Element {
  return (
    // The header line already names it ("Practising: …"): said again here it read twice, one above the other (week-walk, 13 Dec).
    <Island title={running ? 'Now' : 'Ready for next time'} className="mt-6">
      <p data-practice-desk={practice.id} className="px-4 py-2.5 text-body text-foreground">
        {practice.lastNote
          ? <><span className="font-semibold">Last time:</span> <span className="private-text">{practice.lastNote}</span></>
          : 'When the timer ends it asks “What stuck?”. Your answer waits here for the next time.'}
      </p>
    </Island>
  )
}

/** Stats: the honest record of each practice, "Planned 30 a day, averaging 22 over the last 2 weeks". */
export function PracticeStats(): React.JSX.Element | null {
  const read = usePractices()
  const all = read.filter((one) => one.honest)
  useReading(unloaded(read))
  if (!all.length) return null
  return (
    <Fold title="Practices" count={all.length}>
      {all.map((one) => (
        <p key={one.id} data-stats-practice={one.id} className="text-body text-foreground">
          <span className="font-semibold">{one.name}</span>: {honestSaid(one.honest!)}
        </p>
      ))}
    </Fold>
  )
}
