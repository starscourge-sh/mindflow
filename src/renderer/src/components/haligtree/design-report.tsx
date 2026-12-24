import { useState } from 'react'

import { arrivesOn } from '@/lib/letters'
import { dayjs, dayKey } from '../../../../main/dates'
import { REPORT_KINDS, type Counted, type Report } from '../../../../main/report-shape'
import { spanOf, type Period } from '../../../../main/span-before'
import { DigestTicket } from './digest-ticket'
import { NoteToNext } from './digest-postcard'
import { RingCalendar } from './ring-calendar'
import { TabChips } from './tab-chips'
import { Island } from './ui'

/**
 * The report's printed pieces for four made-up people (the ones the report was drawn for): one who does everything, one
 * who comes on some days, one in their first week, and one of those who has made no gem. The span is the one running
 * now, so the note to the next one can really be sent: it is saved in this book like any other, and removed the same way.
 */
const PEOPLE = {
  all: { name: 'Every day', held: { week: [4312, 31, 9, 64, 11, 85], month: [18940, 142, 37, 310, 46, 402], year: [214605, 1688, 402, 3921, 518, 5230] } },
  some: { name: 'Some days', held: { week: [1210, 12, 4, 22, 0, 0], month: [5230, 48, 11, 96, 14, 0], year: [61240, 512, 98, 1204, 160, 310] } },
  first: { name: 'First week', held: { week: [642, 6, 2, 0, 0, 0], month: [642, 6, 2, 0, 0, 0], year: [642, 6, 2, 0, 0, 0] } },
  none: { name: 'No gem yet', held: { week: [642, 6, 0, 0, 0, 0], month: [642, 6, 0, 0, 0, 0], year: [642, 6, 0, 0, 0, 0] } }
} as const
type Who = keyof typeof PEOPLE

const count = (n = 0): Counted => ({ by: [n], n, before: 0 })
const made = (period: Period, who: Who): Report => {
  const today = dayjs()
  const id = `${period}:${period === 'week' ? dayKey(today.startOf('week')) : today.format(period === 'month' ? 'YYYY-MM' : 'YYYY')}`
  const { from, to } = spanOf(id)
  const [words, added, gems, pages, tasks, cards] = PEOPLE[who].held[period].map(count)
  const first = who === 'first' || who === 'none'
  const nowhere = { rows: [], rest: null }
  const hours: Report['field']['added'] = { now: [], before: null, since: null }
  return {
    id, period, from, to, till: dayKey(), prior: { from, till: from, whole: false }, first, cols: [{ from, to }], wrote: { on: 1, of: 7, since: null },
    words, on: { rows: [], rest: null, gone: words.n }, used: { words: [], ties: [], since: null }, journal: null,
    added, kinds: REPORT_KINDS.map((kind) => ({ kind, ...count(kind === 'note' ? added.n : 0) })), came: { ...nowhere, sources: { n: 0, fresh: 0 } },
    tags: { top: [], untagged: added.n, pair: null }, people: { ...nowhere, unnamed: 0 }, pictures: null,
    gems: { ever: gems.n > 0, made: gems, back: count(), wentTo: [], wentRest: null, from: nowhere, newest: [] },
    older: { opened: count(), shown: count(), wentTo: [], wentRest: null, kinds: [], different: 0 },
    pages, books: [], cards, right: count(), decks: [], knew: null, tasks, focus: count(), sites: [], goals: { rows: [], none: { tasks: tasks.n, minutes: 0 }, past: { tasks: 0, minutes: 0 } },
    field: { added: hours, focus: hours, opened: hours, journal: hours }, hours: { weekdays: [], weekend: [], top: null }, curious: null, waiting: { inbox: 0, oldest: null, questions: { n: 0, newest: [] } }
  }
}

const SPANS = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const
export function ReportPieces(): React.JSX.Element {
  const [period, setPeriod] = useState<Period>('week')
  const [who, setWho] = useState<Who>('all')
  const report = made(period, who)
  // Another person's report is another report: it is drawn as one, not as this one's numbers changing.
  const shown = { ...report, id: `${report.id} ${who}` }
  return (
    <div data-design-report className="flex max-w-[68rem] flex-col gap-8 pb-20">
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <TabChips name="design-span" tabs={SPANS} value={period} onChange={setPeriod} />
        <TabChips name="design-who" tabs={(Object.keys(PEOPLE) as Who[]).map((value) => ({ value, label: PEOPLE[value].name }))} value={who} onChange={setWho} />
      </div>
      <DigestTicket report={shown} />
      <Island group="Note to the next you" title="Note to the next you" actions={<span data-design-file className="text-meta text-muted-foreground">components/haligtree/digest-postcard.tsx, letter-pin.tsx, lib/letters.ts</span>}>
        <NoteToNext report={report} />
      </Island>
      <div className="w-full max-w-[32rem]"><RingCalendar key={arrivesOn(report)} report={report} /></div>
    </div>
  )
}
