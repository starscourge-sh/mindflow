import { useMemo, useState } from 'react'
import { BookOpen } from 'lucide-react'

import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { call, unloaded, useLive } from '@/lib/haligtree'
import { openItems } from '@/lib/open-ways'
import { itemName } from '@/lib/tasks'
import { clock } from '@/lib/clock'
import { History } from '@/components/ui/icons'
import { dayName, daysFromToday } from '../../../../main/dates'
import { NoteList, type Entry } from './note-list'
import { openedIcon, pdfDrawing, type Opened } from './recent-island'
import { useFullMenu } from './side-menu'
import { Empty, Page } from './ui'

/** How many of the things you opened the page lists, newest first. */
const MOST = 500
const opened = (): Promise<Opened[]> => call<Opened[]>('home:recent-opened', MOST)

/** A day's heading, as the history and Recent panels head theirs: "Today", "Yesterday", then "Monday 5 October". */
const dayHead = (iso: string): string => {
  const days = daysFromToday(iso)
  return days === 0 ? 'Today' : days === -1 ? 'Yesterday' : dayName(iso)
}

/** What it is, said first on the quiet line under its name. */
const kindSaid = (one: Opened): string =>
  one.type === 'capture' ? CAPTURE_TYPES.find((kind) => kind.id === one.kind)?.label ?? 'Note'
    : ({ nugget: 'Gem', article: 'Page', question: 'Question', goal: 'Goal', pdf: 'PDF', web: 'Web page' } as Record<string, string>)[one.type] ?? 'Note'
const iconOf = (one: Opened): Entry['icon'] =>
  one.type === 'pdf' ? pdfDrawing(one.id) : one.type === 'web' ? BookOpen : openedIcon(one)

/**
 * Recent: everything you opened, newest first, the notes, books and pages alike, under the day you last opened each
 * ("Today", "Yesterday", then the date). The sidebar's Recent tab and the ribbon's Recent open it (the owner, 5 Dec:
 * "files, recent and tags should just take me to the page, not show one or a few items in the sidebar"). Each is one
 * row, drawn by the list Writing draws its rows with (note-list.tsx `NoteList`), with the right-click it has everywhere
 * (side-menu.tsx `useFullMenu`). ↑↓ (j/k) step, ↵ opens.
 */
export function RecentView({ onOpen }: { onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const list = useLive(opened, [] as Opened[], [], ['capture', 'item'], 'recent:opened')
  const loading = unloaded(list)
  const fullMenu = useFullMenu()
  const [cursor, setCursor] = useState(-1)
  const byId = useMemo(() => new Map(list.map((one) => [one.id, one])), [list])
  const groups = useMemo(() => {
    const out: [string, Entry[]][] = []
    for (const one of list) {
      const part = one.at ? dayHead(one.at) : 'Earlier'
      const open = (): void => onOpen(one.type, one.id)
      // Its #tags as tags, never in its name, as the history panel and every list show them (a raw "#book" stood in a row).
      const name = itemName(one.type, one.title ?? '')
      const entry: Entry = {
        id: one.id, type: one.type, title: name.text || 'New note', tags: name.tags, icon: iconOf(one), private: !!one.private,
        sub: one.at ? `${kindSaid(one)} · opened ${clock(one.at)}` : kindSaid(one),
        // Made as the menu opens, never as the row is drawn (note-list.tsx menuOf).
        get menu() { return fullMenu(one.type, one.id, open) ?? [{ label: 'Open', run: open }, ...openItems(one.type, one.id)] }
      }
      if (out.at(-1)?.[0] !== part) out.push([part, []])
      out.at(-1)![1].push(entry)
    }
    return out
  }, [list]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: string): void => {
    const one = byId.get(id)
    if (one) onOpen(one.type, one.id)
  }
  return (
    <Page title="Recent" count={loading ? undefined : list.length} unit={['thing', 'things']} waiting={loading}>
      {!loading && !list.length ? (
        <Empty title="Nothing opened yet" art={<History className="size-8 text-muted-foreground" />}>Notes, books and pages you open show here.</Empty>
      ) : (
        // ↑↓ (j/k) step from row to row, ↵ opens one (the row's own button), as on Writing's Recent.
        <div data-recent-page="" className="flex flex-col" onKeyDown={(event) => {
          const step = event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0
          if (!step || event.metaKey || event.ctrlKey || event.altKey) return
          const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button[data-row]')]
          const next = rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(document.activeElement as HTMLElement) + step))]
          if (!next) return
          event.preventDefault()
          next.focus()
          next.scrollIntoView({ block: 'nearest' })
        }}>
          <NoteList groups={groups} density="list" table="captures" cursor={cursor} onCursor={setCursor} onPick={open} className="list-edge my-2" />
        </div>
      )}
    </Page>
  )
}
