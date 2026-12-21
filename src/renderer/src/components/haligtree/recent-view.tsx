import { useMemo, useState } from 'react'
import { copyLinkItem } from './row-menu'
import { BookOpen, FileText } from 'lucide-react'

import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { call, unloaded, useLive } from '@/lib/haligtree'
import { openItems } from '@/lib/open-ways'
import { itemName } from '@/lib/tasks'
import { EXAMPLE } from '@/lib/examples'
import { clock } from '@/lib/clock'
import { dayName, daysFromToday } from '../../../../main/dates'
import { NoteList, type Entry } from './note-list'
import { openedIcon, pdfDrawing, type Opened } from './recent-island'
import { useFullMenu } from './side-menu'
import { Example } from './example'
import { Page } from './ui'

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
    : ({ nugget: 'Gem', question: 'Question', goal: 'Goal', pdf: 'PDF', web: 'Web page' } as Record<string, string>)[one.type] ?? 'Note'
// A made-up book has no file to draw a cover from: the drawing a real one shows until its cover is ready.
const iconOf = (one: Opened): Entry['icon'] =>
  one.type === 'pdf' ? (one.id.startsWith(EXAMPLE) ? FileText : pdfDrawing(one.id)) : one.type === 'web' ? BookOpen : openedIcon(one)

/** One opened thing as its row: its name, its drawing, what it is and when it was opened. */
const rowOf = (one: Opened, menu?: () => Entry['menu']): Entry => {
  // Its #tags as tags, never in its name, as the history panel and every list show them (a raw "#book" stood in a row).
  const name = itemName(one.type, one.title ?? '')
  return {
    id: one.id, type: one.type, title: name.text || 'New note', tags: name.tags, icon: iconOf(one), private: !!one.private,
    sub: one.at ? `${kindSaid(one)} · opened ${clock(one.at)}` : kindSaid(one),
    // Made as the menu opens, never as the row is drawn (note-list.tsx menuOf).
    ...(menu ? { get menu() { return menu() } } : {})
  }
}

/** Under each day's heading, newest first. */
const byDay = (list: Opened[], menu?: (one: Opened) => () => Entry['menu']): [string, Entry[]][] => {
  const out: [string, Entry[]][] = []
  for (const one of list) {
    const part = one.at ? dayHead(one.at) : 'Earlier'
    if (out.at(-1)?.[0] !== part) out.push([part, []])
    out.at(-1)![1].push(rowOf(one, menu?.(one)))
  }
  return out
}

/** `days` ago at a time of day, as an opening reads ("opened 09:40"). */
const opening = (days: number, time: string): string => {
  const [hours, minutes] = time.split(':').map(Number)
  const when = new Date()
  when.setDate(when.getDate() - days)
  when.setHours(hours, minutes, 0, 0)
  // Today's later than now would read as the future: an hour ago instead.
  return (when.getTime() > Date.now() ? new Date(Date.now() - 3_600_000) : when).toISOString()
}
/** Nothing opened yet: three days of notes, a book, a page and a gem, as the page will look. Never saved. */
const exampleOpened = (): Opened[] => [
  { id: `${EXAMPLE}opened-1`, type: 'capture', kind: 'note', title: 'Frankenstein began as a ghost story, one wet summer by Lake Geneva', private: 0, at: opening(0, '09:40') },
  { id: `${EXAMPLE}opened-2`, type: 'pdf', kind: null, title: 'Frankenstein; or, The Modern Prometheus', private: 0, at: opening(0, '08:15') },
  { id: `${EXAMPLE}opened-3`, type: 'article', kind: null, title: 'Why Hamlet waits', private: 0, at: opening(1, '21:05') },
  { id: `${EXAMPLE}opened-4`, type: 'capture', kind: 'quote', title: 'To be, or not to be, that is the question', private: 0, at: opening(1, '20:30') },
  { id: `${EXAMPLE}opened-5`, type: 'capture', kind: 'note', title: 'Neo takes the red pill: the truth, and no way back to the comfortable lie. #film', private: 0, at: opening(3, '13:10') },
  { id: `${EXAMPLE}opened-6`, type: 'question', kind: null, title: 'Did Vasari make up half his Lives of the Artists?', private: 0, at: opening(3, '12:45') }
]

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
  const groups = useMemo(() => byDay(list, (one) => () => {
    const open = (): void => onOpen(one.type, one.id)
    // Its other ways in and its link: the ways in alone fold into one “Open in…”, a menu of one line (the owner, 21 Nov).
    return fullMenu(one.type, one.id, open) ?? [...openItems(one.type, one.id), 'separator', copyLinkItem(`${one.type}:${one.id}`, one.title)]
  }), [list]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: string): void => {
    const one = byId.get(id)
    if (one) onOpen(one.type, one.id)
  }
  return (
    <Page title="Recent" count={loading ? undefined : list.length} unit={['thing', 'things']} waiting={loading}>
      {!loading && !list.length ? (
        // Nothing opened yet: the page as it will look, a few days of made-up openings, as every list shows itself.
        <Example tryIt="open any note, book or page. It shows here under the day you opened it, newest first, so the one you had a moment ago is never lost.">
          <NoteList groups={byDay(exampleOpened())} density="list" table="captures" cursor={-1} onPick={() => undefined} className="list-edge mb-2" />
        </Example>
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
          <NoteList groups={groups} density="list" table="captures" cursor={cursor} onCursor={setCursor} onPick={open} className="list-edge mb-2" />
        </div>
      )}
    </Page>
  )
}
