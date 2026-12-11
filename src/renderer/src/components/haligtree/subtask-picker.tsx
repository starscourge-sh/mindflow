import { useEffect, useMemo, useRef, useState } from 'react'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { PickerAt, placeFor } from './picker-at'
import { PriorityRing } from './task-input'
import { makeSubtaskOf, subtaskRefused, taskFit } from './tasks-view'
import { Pressed, refuse } from './ui'
import { chime } from '@/lib/sound'
import { haligtree, useLive, type Task } from '@/lib/haligtree'
import { onToday, taskName, yourOrder } from '@/lib/tasks'
import { num } from '../../../../main/dates'

/** One row of the picker, as the folder picker's: about seven show before the list scrolls. */
const ROW = '1.875rem'

/**
 * "Make it a subtask of…": the open tasks it may go under, today's first, found by the words of their names. Drawn as
 * "Move to project…" is (folder-picker.tsx `FolderPicker`, the one picker): beside the row it was asked from, the
 * app's own search field and rows, ↵ to choose. Mounted once in the main window; asked for with `askParent` (tasks-view.tsx).
 */
export function SubtaskPicker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ id: string; at: DOMRect } | null>(null)
  const before = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const ask = (event: Event): void => {
      const { id } = (event as CustomEvent<{ id: string }>).detail
      before.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      chime('open')
      setAsked({ id, at: placeFor() })
    }
    window.addEventListener('haligtree:subtask-of', ask)
    return () => window.removeEventListener('haligtree:subtask-of', ask)
  }, [])
  if (!asked) return null
  const close = (): void => (setAsked(null), before.current?.isConnected ? before.current.focus({ preventScroll: true }) : (document.activeElement as HTMLElement | null)?.blur())
  // Its own part, so the tasks are read only while it is open.
  return <Parents id={asked.id} at={asked.at} onClose={close} />
}

function Parents({ id, at, onClose }: { id: string; at: DOMRect; onClose: () => void }): React.JSX.Element | null {
  const tasks = useLive(haligtree.tasks, null as Task[] | null)
  const [typed, setTyped] = useState('')
  const task = tasks?.find((one) => one.id === id)
  // A task it cannot go under is never offered: done, itself, a subtask (one level only), or one of its own subtasks.
  const open = useMemo(() => (tasks ?? []).filter((one) => one.status === 'open' && one.id !== id && !one.stepOf), [tasks, id])
  // What it can never be, said once and not opened: the same words a drag onto a row says.
  const refused = task && open[0] ? subtaskRefused(task, open[0], tasks ?? []) : null
  useEffect(() => {
    if (!tasks) return
    if (!task || task.status !== 'open') return onClose()
    if (refused) return (refuse(refused), onClose())
  }, [tasks, task, refused]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!tasks || !task || refused) return null
  const words = typed.trim()
  // Today's first, then the rest, each in your own order; typing, the best fit first, today's first among equals.
  const found = open.map((one) => ({ one, fit: taskFit(words, taskName(one.title).text), today: onToday(one) }))
    .filter((hit) => hit.fit > 0)
    .sort((a, b) => (words ? b.fit - a.fit : 0) || Number(b.today) - Number(a.today) || yourOrder(a.one, b.one))
  const shown = found.slice(0, 100)
  const pick = (parent: Task): void => (onClose(), void makeSubtaskOf(task, parent))
  const name = taskName(task.title).text
  return (
    <PickerAt at={at} label="Make it a subtask of" onClose={onClose}>
      <div data-subtask-picker="">
        <Command loop shouldFilter={false} onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') onClose()
        }}>
          <CommandInput autoFocus value={typed} onValueChange={setTyped} placeholder="Find a task…" />
          <CommandList data-note-side className="mf-more" style={{ maxHeight: `calc(7 * ${ROW})` }}>
            <CommandEmpty>{words ? 'No open task by that name' : 'No other open task to go under'}</CommandEmpty>
            {found.length > 100 && <p className="px-3 py-1.5 text-xs text-muted-foreground">{num(found.length - 100)} more: type more of the name</p>}
            {shown.map(({ one, today }) => (
              <CommandItem key={one.id} data-subtask-parent={one.id} value={one.id} onSelect={() => pick(one)}>
                <PriorityRing level={one.priority || 0} />
                <span className="min-w-0 flex-1 truncate text-foreground">{taskName(one.title).text}</span>
                {today && <span className="shrink-0 text-muted-foreground">Today</span>}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
        {/* The foot every picker has (folder-picker.tsx): what it is for, its words bold first, and its key. */}
        <div className="flex items-end gap-2 px-1.5 pt-2 pb-1">
          <p className="min-w-0 flex-1 text-[0.7647rem] leading-snug text-muted-foreground"><strong className="font-semibold text-foreground">Put “{name.length > 40 ? `${name.slice(0, 39)}…` : name}” under another task.</strong> Still a whole task, its date and priority kept.</p>
          <span className="flex shrink-0 gap-0.5 pb-px"><Pressed keys="↵" /></span>
        </div>
      </div>
    </PickerAt>
  )
}
