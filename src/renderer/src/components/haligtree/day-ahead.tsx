import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { ListTodo, Timer as CalendarClock, Bookmark as Telescope, Inbox } from '@/components/ui/icons'
import { addForDay, byDay, type Back } from '@/lib/calendar'
import { useHere } from '@/lib/split'
import { itemName } from '@/lib/tasks'
import { useLive, haligtree, type Task } from '@/lib/haligtree'
import { Count, Island, Tags, WRITE_BOX, WRITE_LABEL, writeHere } from './ui'
import { PlainField } from './presets'
import { RowMenu, type RowItem } from './row-menu'
import { usePickMixed } from './pick-mixed'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { DOT_IN_ROOM, SessionDot, TaskSpent, useTaskTime } from './task-time'

/**
 * A day still to come: what is planned for it, due by it, to get ready for
 * from it and coming back on it, with a line to add a task for it. Nothing
 * that only a day gone by has (looked back, the time log).
 */
export function DayAhead({ day, tasks, onOpen, menuFor }: {
  day: string
  tasks: Task[]
  onOpen?: (type: string, id: string) => void
  menuFor: (task: Task) => RowItem[]
}): React.JSX.Element {
  const back = useLive(haligtree.snoozedBack, [] as Back[])
  // The time on these tasks and the session running on one (task-time.tsx).
  const time = useTaskTime()
  const held = byDay(tasks, back).get(day)
  const [text, setText] = useState('')
  const here = useHere()
  type Row = { type: 'task' | 'capture'; id: string; title: string; task?: Task }
  const asTask = (task: Task): Row => ({ type: 'task', id: task.id, title: task.title, task })
  const sections: [string, typeof ListTodo, Row[]][] = [
    ['Planned', CalendarDays, (held?.planned ?? []).map(asTask)],
    ['Due by this day', CalendarClock, (held?.due ?? []).map(asTask)],
    ['Get ready from this day', CalendarClock, (held?.ready ?? []).map(asTask)],
    ['Coming back', Telescope, (held?.back ?? []).map((one): Row => ({ type: one.type, id: one.id, title: one.title }))]
  ]
  const shown = sections.flatMap(([, , rows]) => rows)
  const several = usePickMixed(shown.map(({ type, id, title }) => ({ type, id, title })), { here })
  const add = (): void => void addForDay(text, day).then((made) => made && setText(''))
  return (
    <div data-day-ahead className="mt-6 flex flex-col gap-6">
      {/* The Journal's one place to write (WRITE_BOX), its name at its top, as the Day's own box and the Week's one-line
          fields are: a bordered row of its own with a plus read as a second kind of input on the same page. Written in
          the one editor (PlainField), so ↵ waits for a word being picked in a Japanese or Chinese input, Vim keys it, and
          ⇧↵ makes no second line. */}
      <div data-write-box data-day-ahead-box className={`flex flex-col ${WRITE_BOX}`} onMouseDown={writeHere}>
        <span className={WRITE_LABEL}>Add a task for this day</span>
        <PlainField data-day-ahead-add line vimStart="insert" value={text} onChange={setText} label="Add a task for this day" placeholder="What to do, then ↵"
          onKey={(event) => void (event.key === 'Enter' && !event.shiftKey && (event.preventDefault(), add()))} className="text-foreground" />
      </div>
      {several.bar && <div data-pick-bar className="sticky top-0 z-20 flex min-h-11 items-center border-b bg-background py-1.5">{several.bar}</div>}
      {!shown.length && <p data-day-nothing className="text-body text-foreground/85">Nothing planned for this day yet. Add a task above, or drag one onto it in the Calendar.</p>}
      {sections.filter(([, , rows]) => rows.length).map(([title, Icon, rows]) => (
        <Island key={title} title={<span className="flex items-center gap-2"><Icon className="size-4 text-foreground/70" /> {title} <Count n={rows.length} className="font-normal" /></span>}>
          {rows.map((row, at) => (
            <RowMenu key={`${title}-${row.id}`} items={() => several.menu(row) ?? [...(row.task ? menuFor(row.task) : []), ...several.rowItems(row)]}>
              <button type="button" data-pick={`${row.type}:${row.id}`} data-picked={several.picked(row) || undefined} data-run={runAt(rows, at, several.picked)}
                onClick={(event) => several.click(event, row) || onOpen?.(row.type, row.id)}
                className={`relative flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-accent/50 ${several.picked(row) ? PICKED : ''}`}>
                {/* A focus session running on it: the dot before its mark, in the room the row's own edge gives. */}
                {row.task && <SessionDot id={row.id} time={time} className={`${DOT_IN_ROOM} w-4`} />}
                {row.type === 'task' ? <ListTodo className="size-4 shrink-0" /> : <Inbox className="size-4 shrink-0" />}
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="truncate">{itemName(row.type, row.title).text || 'New note'}</span>
                  <Tags tags={itemName(row.type, row.title).tags} />
                </span>
                {/* The time already spent on it, last in its row. */}
                {row.task && <TaskSpent task={row.task} time={time} className="text-xs text-muted-foreground" />}
              </button>
            </RowMenu>
          ))}
        </Island>
      ))}
    </div>
  )
}
