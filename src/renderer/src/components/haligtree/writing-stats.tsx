import { useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { ActivityHeatmap } from './activity-heatmap'
import { leftOut } from '@/lib/report-words'
import { Fact, Fold } from './stats-section'
import { DotRule } from './time-dots'
import { dated, plural } from '../../../../main/dates'

type Written = {
  total: number
  daysWritten: number
  /** The first day counted. */
  since: string | null
  days: { day: string; words: number }[]
}

/** Days you wrote on before the year has squares to draw. */
const FEW_DAYS = 3

/** Every day of the last year, the bolder the more you wrote on it, and all of it since the first (word-log.ts). A record, never a target. */
export function WordDays(): React.JSX.Element | null {
  const words = useLive(() => window.api.haligtree('words:stats') as Promise<Written>, null as Written | null)
  useReading(!words)
  if (!words?.since || words.daysWritten < FEW_DAYS) return null
  return (
    <Fold title="Each day you wrote, in the last year">
      <Fact label="Every word you wrote" value={plural(words.total, 'word')} note={`On ${plural(words.daysWritten, 'day')}, counted since ${dated(words.since)}`} />
      {/* What a square is, in one line; the key under the squares says which ink is more. */}
      <DotRule>Each square is a day, the bolder the more words you wrote</DotRule>
      <div data-words-year><ActivityHeatmap amount={Object.fromEntries(words.days.map((one) => [one.day, one.words]))} unit={['word', 'words']} label="Words written each day" weeks={52} /></div>
      <p className="text-control">Words you typed or spoke, in any note, in quick capture or on a page of the Journal. {leftOut(words.since)} Words taken out later never count against you.</p>
    </Fold>
  )
}
