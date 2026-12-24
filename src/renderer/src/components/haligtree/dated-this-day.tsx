import { CalendarRange } from 'lucide-react'
import { itemName } from '@/lib/tasks'

import { call, useLive } from '@/lib/haligtree'
import { notes, type NoteTable } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { Gem } from '@/components/ui/icons'
import { signOf } from '../capture-kinds/capture-kind-picker'
import { EntryRow, type Entry } from './note-list'
import { ask, Island, refuse, toast } from './ui'
import { readDated } from '../../../../main/dated'
import { dayjs } from '../../../../main/dates'

/**
 * A note dated by when it is about, not when it was written (main/dated.ts): a year, years, a month or a day, set
 * from its menu ("Date it…"). "On this day" on the Day page gathers them, under the Journal's own pages from a week, a month and years before.
 */
type DatedNote = { type: string; id: string; title: string; kind: string; dated: string; from: string; to: string; day: boolean; private?: number; excerpt?: string }

/** How long before `day` a page was written, said as a person says it: "A week ago", "A month ago", "A year ago", "3 years ago". */
function agoSaid(then: string, day: string): string {
  const days = dayjs(day).diff(dayjs(then), 'day')
  if (days === 7) return 'A week ago'
  const years = Number(day.slice(0, 4)) - Number(then.slice(0, 4))
  if (then.slice(5) === day.slice(5) && years > 0) return years === 1 ? 'A year ago' : `${years} years ago`
  return 'A month ago'
}
const ICON: Record<string, Entry['icon']> = { nugget: Gem, day: CalendarRange }

/** "Date it…": asks when, says what it was read as, and keeps the words as written; empty takes the date off. */
export async function dateIt(table: NoteTable, id: string): Promise<void> {
  const was = String((await notes.fields(table, id))?.dated ?? '')
  const typed = await ask('When is it dated?', '1831, 1818 to 1831 or 12 March 1990', { action: 'Date it', initial: was || undefined })
  if (typed === null) return
  const words = typed.trim()
  if (words && !readDated(words)) return refuse(`“${words}” is not a date this can read: try 1831, 1818 to 1831, March 1990 or 12 March 1990`)
  await notes.setField(table, id, 'dated', words || null)
  chime(words ? 'noted' : 'off')
  const read = readDated(words)
  const said = !read ? 'The date is off' : read.day ? `Dated ${dayjs(read.from).format('D MMMM YYYY')}: it shows on that day's page every year` : `Dated ${words}`
  toast(said, () => void notes.setField(table, id, 'dated', was || null))
}

export function DatedThisDay({ day, onOpen, className = '' }: { day: string; onOpen?: (type: string, id: string) => void; className?: string }): React.JSX.Element | null {
  const list = useLive(() => call<DatedNote[]>('dated:day', day), [] as DatedNote[], [day], ['capture', 'item'], `dated:${day}`)
  // The Journal's own pages first, each its first lines in the person's own words; then the notes dated to this day.
  const pages = list.filter((one) => one.type === 'day' && one.excerpt)
  const shown = list.filter((one) => !(one.type === 'day' && one.excerpt))
  if (!pages.length && !shown.length) return null
  const year = Number(day.slice(0, 4))
  return (
    <div data-dated-this-day className={className}><Island className="list-out" title={<span className="flex items-center gap-2"><CalendarRange className="size-4 text-muted-foreground" /> On this day</span>}>
      {pages.map((one) => (
        <button key={`page:${one.id}`} type="button" data-on-this-day={one.id} onClick={() => (chime('open'), onOpen?.('day', one.id))}
          className="flex w-full cursor-pointer flex-col gap-1 px-3 py-2.5 text-left transition-colors hover:bg-accent/60">
          <span className="text-meta text-muted-foreground">{`${agoSaid(one.from, day)} · ${dayjs(one.from).format('D MMM YYYY')}`}</span>
          <span className="line-clamp-2 text-body whitespace-pre-line text-foreground">{one.excerpt}</span>
        </button>
      ))}
      {shown.map((one) => {
        const then = Number(one.from.slice(0, 4))
        const gone = year - then
        return (
          <EntryRow key={`${one.type}:${one.id}`} onPick={() => onOpen?.(one.type, one.id)}
            entry={{ id: one.id, type: one.type, title: itemName(one.type, one.title ?? '').text || 'New note', private: !!one.private, tags: itemName(one.type, one.title ?? '').tags, icon: ICON[one.type] ?? signOf(one.type, one.kind, one.id), sub: `${dayjs(one.from).format('D MMMM YYYY')}${gone > 0 ? `, ${gone === 1 ? 'a year' : `${gone} years`} ago` : gone < 0 ? `, ${-gone} years on` : ''}` }} />
        )
      })}
    </Island></div>
  )
}
