import { useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { DaysHeatmap } from './days-heatmap'
import { DotRule } from './time-dots'
import { inkShade } from './mono-card'
import { Fact, Later, Section } from './stats-view'
import { num, plural } from '../../../../main/dates'

type Written = {
  today: number
  week: number
  lastWeek: number
  total: number
  daysWritten: number
  days: { day: string; words: number }[]
  notes: { id: string; type: string; title: string; private: boolean; words: number }[]
}

/** Writing days (any day words were added to a note, a page or the Journal) before Writing has a week to tell of. */
const FEW_DAYS = 3

const NAMED: Record<string, string> = { day: 'Journal', period: 'A week or month page' }

/**
 * Words written: today, this week against the same days of last week, and in
 * all; today's notes, each with the words it gained; and a year of writing
 * days, shaded by how much. Said as a record, never a target: no goal, no
 * run to keep. Until a few days of writing are in, one quiet line in its place.
 */
export function WritingSection({ onOpen }: { onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const words = useLive(() => window.api.haligtree('words:stats') as Promise<Written>, null as Written | null)
  useReading(!words)
  if (!words) return null
  if (words.daysWritten < FEW_DAYS) return <Later title="Writing" when="shows after a few days of writing" />
  const change = words.lastWeek ? Math.round(((words.week - words.lastWeek) / words.lastWeek) * 100) : null
  const amount = Object.fromEntries(words.days.map((one) => [one.day, one.words]))
  return (
    <Section title="Writing" big={{ value: num(words.today), label: words.today === 1 ? 'word written today' : 'words written today' }}>
      {/* Figures first, each a row of its own: the week against last week, then all of it (a sentence buried them). */}
      <div data-words-week><Fact label="This week" value={plural(words.week, 'word', 'words')}
        note={change === null ? (words.week ? 'Nothing on the same days last week to set it against' : undefined) : change === 0 ? 'The same as by this day last week' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}% on the same days last week`} /></div>
      <Fact label="In all" value={plural(words.total, 'word', 'words')} note={`On ${plural(words.daysWritten, 'day', 'days')}`} />
      {words.notes.length > 0 && (
        <ul data-words-notes className="flex flex-col gap-1">
          {words.notes.map((one) => (
            <li key={one.id} className="flex items-baseline gap-3 text-body">
              {onOpen && one.type !== 'day' && one.type !== 'period' ? (
                <button type="button" onClick={() => onOpen(one.type, one.id)} className={`-my-0.5 min-w-0 flex-1 truncate py-0.5 text-left text-foreground hover:underline ${one.private ? 'private-text' : ''}`}>{one.title || 'New note'}</button>
              ) : <span className={`min-w-0 flex-1 truncate text-foreground ${one.private ? 'private-text' : ''}`}>{NAMED[one.type] ?? (one.title || 'New note')}</span>}
              <span className="shrink-0 font-semibold text-foreground tabular-nums">+{num(one.words)}</span>
            </li>
          ))}
        </ul>
      )}
      {/* The newest weeks always in view: in a narrow window the year shows the weeks that fit whole, the oldest left out. */}
      {/* What a square is, in one line, its key drawn as the squares themselves, as Review's year of study says it. */}
      <DotRule className="flex flex-wrap items-center gap-x-1.5">Each square is a day, the bolder the more words you wrote
        <span aria-hidden className="inline-flex items-center gap-[0.1765rem]">{[0, 1, 2, 3, 4].map((step) => <span key={step} className="size-[0.5294rem] rounded-[2px]" style={{ background: inkShade(step) }} />)}</span>
      </DotRule>
      <div data-words-year className="overflow-hidden"><DaysHeatmap amount={amount} weeks={52} className="min-w-0" /></div>
      <p className="text-control">Counted as you write: words you add to a note, a gem, a page or a day's page. Words taken out never count against you.</p>
    </Section>
  )
}
