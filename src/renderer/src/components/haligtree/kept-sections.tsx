import { useLive, haligtree } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import type { KeptFlow } from '../../../../main/book-charts'
import { KeptRing } from './kept-ring'
import { Section } from './stats-view'

/** What every gem was made from, over the Gems list. Left out until there are three: a ring of one or two says nothing the list under it does not. */
export function GemsCameFrom(): React.JSX.Element | null {
  const flow = useLive(haligtree.kept, null as KeptFlow | null)
  useReading(!flow)
  if (!flow || flow.gems.reduce((sum, one) => sum + one.n[2], 0) < 3) return null
  return (
    <Section title="Where your gems came from">
      <KeptRing top={{ name: 'All gems', many: 'gems' }} parts={flow.gems} start="all" />
      <p>A gem is a note you marked to remember, or a passage you made a gem while reading. Each counts once, under the place it came from.</p>
    </Section>
  )
}

/** Where everything caught is today, on the Year page. */
export function NotesWent(): React.JSX.Element | null {
  const flow = useLive(haligtree.kept, null as KeptFlow | null)
  useReading(!flow)
  if (!flow?.notes.some((one) => one.n[1])) return null
  return (
    <Section title="Where your notes went">
      <KeptRing top={{ name: 'Everything caught', many: 'notes' }} parts={flow.notes} start="year" />
      <p>Every note you caught counts once, under where it is today, the Bin and tasks too. A line you make into a task leaves its note where it was, so that note still counts under Writing.</p>
    </Section>
  )
}
