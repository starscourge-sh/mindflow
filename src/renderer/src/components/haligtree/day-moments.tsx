import { useLive, haligtree, type Settings } from '@/lib/haligtree'
import { TimeGone } from './time-gone'
import { NowSlot } from './now-slot'
import { StillWondering } from './questions-view'
import { GettingStarted } from './getting-started'
import { PowersLine } from './powers-view'

/**
 * What Home held that still matters, at the foot of today's page, under the
 * writing: the one card that fits the moment (now-slot.tsx), ranked by how much
 * it belongs to right now (Sunday's week, what is new,
 * then the steady ones; the next marked day is on the brief above), and the
 * time gone when it is switched on in Settings. Home's shelves of things opened and
 * kept are gone: ⌘K's Recent and the pages themselves hold them.
 */
export function DayMoments({ onOpen, onView }: { onOpen?: (type: string, id: string) => void; onView?: (id: string, focus?: string) => void }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const open = onOpen ?? ((): void => undefined)
  const view = onView ?? ((): void => undefined)
  return (
    <div data-day-moments className="flex flex-col">
      {/* Home's own cards (what to read next, what is new in the app) stay on Home: the day showed them again in a second
          look (3 Dec pass). */}
      <NowSlot>
        {/* A box on the day's ink column: pulled out to the box edge, as the day's picture and "This day in other years" are. */}
        <div data-now={4.5} className="pt-2 empty:hidden"><StillWondering onOpen={open} className="list-out" /></div>
        <div className="pt-4 empty:hidden"><GettingStarted onOpen={open} onView={view} /></div>
        <div data-now={6} className="pt-3 empty:hidden"><PowersLine onView={view} /></div>
        {/* "It is evening. Close the day" is Home's, as are Tasks › Today's button, ⌘K and the menu (the owner, 5 Dec: the
            day page made lean). */}
      </NowSlot>
      {settings?.homeTimeGone === true && <div className="mt-6"><TimeGone heading={<h2 className="text-body font-semibold">Time gone</h2>} /></div>}
    </div>
  )
}
