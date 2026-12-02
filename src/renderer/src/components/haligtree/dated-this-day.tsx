import { CalendarRange, FileText, StickyNote } from 'lucide-react'

import { call, useLive } from '@/lib/haligtree'
import { notes, type NoteTable } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { Gem } from '@/components/ui/icons'
import { EntryRow, type Entry } from './note-list'
import { ask, Island, refuse, toast } from './ui'
import { readDated } from '../../../../main/dated'
import { dayjs } from '../../../../main/dates'

/**
 * A note dated by when it is about, not when it was written (main/dated.ts): a year, years, a month or a day, set
 * from its menu ("Date it…"). "This day in other years" on the Day page gathers the notes dated to this day in other years.
 */
type DatedNote = { type: string; id: string; title: string; kind: string; dated: string; from: string; to: string; day: boolean }
const ICON: Record<string, Entry['icon']> = { capture: StickyNote, nugget: Gem, article: FileText, day: CalendarRange }

/** "Date it…": asks when, says what it was read as, and keeps the words as written; empty takes the date off. */
export async function dateIt(table: NoteTable, id: string): Promise<void> {
  const was = String((await notes.fields(table, id))?.dated ?? '')
  const typed = await ask('When is it dated?', '1831, 1818 to 1831, March 1990 or 12 March 1990', { action: 'Date it', initial: was || undefined })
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
  const shown = list
  if (!shown.length) return null
  const year = Number(day.slice(0, 4))
  return (
    <div data-dated-this-day className={className}><Island className="list-out" title={<span className="flex items-center gap-2"><CalendarRange className="size-4 text-muted-foreground" /> This day in other years</span>}>
      {shown.map((one) => {
        const then = Number(one.from.slice(0, 4))
        const gone = year - then
        return (
          <EntryRow key={`${one.type}:${one.id}`} onPick={() => onOpen?.(one.type, one.id)}
            entry={{ id: one.id, type: one.type, title: one.title || 'Untitled', tags: [], icon: ICON[one.type] ?? FileText, sub: `${dayjs(one.from).format('D MMMM YYYY')}${gone > 0 ? `, ${gone === 1 ? 'a year' : `${gone} years`} ago` : gone < 0 ? `, ${-gone} years on` : ''}` }} />
        )
      })}
    </Island></div>
  )
}
