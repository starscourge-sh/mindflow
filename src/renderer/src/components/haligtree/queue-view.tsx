import { useEffect, useRef, useState } from 'react'
import { ListSearch } from './note-list'
import { useReading } from '@/lib/reads-in'
import { X as Clear } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Check, CircleCheck, ListChecks, ListEnd, ListStart, RotateCcw, Trash2 } from 'lucide-react'

import { chime } from '@/lib/sound'
import { EASE } from '@/lib/motion'
import { unloaded } from '@/lib/haligtree'
import { dequeue, enqueue, finishAll, kindOf, moveSaid, openLink, readQueue, readingQueue, saidOf, useQueue, type QueueRow } from '@/lib/reading-queue'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { canSplit, useHere } from '@/lib/split'
import { Button } from '@/components/ui/button'
import { ProgressBar } from './progress-bar'
import { Highlight, useFluidHover } from './glide'
import { ReadThrough } from './read-through'
import { RowMenu, copy, type MenuItem } from './row-menu'
import { pickLines } from '@/lib/one-or-many'
import { openApart } from '@/lib/apart'
import { isReadable, openArticle } from '@/components/pdf/pdf-reader'
import { SortableList, SortableRow } from './sortable'
import { FoldItem, MenuRows, Page, Rolling, Tags, Tip, toast, typing, useListKeys } from './ui'
import { IslandBox, useFold } from './islands'
import { taskName } from '@/lib/tasks'
import { PICKED_MARK } from './pick-mixed'
import { listInFront, useListScope } from '@/lib/list-front'
import { Rest } from './scenery'
import { Example } from './example'
import { exampleQueue } from '@/lib/examples'
import { ago, dayMonth, num } from '../../../../main/dates'
import { X } from '@/components/ui/icons'

/**
 * The reading queue, in the main window: what you mean to read next, in
 * order, Spotify's way. Drag to reorder, × or ⌫ to take one off, Start
 * reading to read it through, one after the other. What was read waits
 * under Read, dated.
 */

/**
 * How far through the queue you are: the ones read since the oldest one still
 * waiting was added, out of those and the ones waiting. "4 of 12".
 */
function progressOf({ queue, read }: { queue: QueueRow[]; read: QueueRow[] }): { done: number; total: number } {
  if (!queue.length) return { done: 0, total: 0 }
  const since = queue.reduce((first, row) => (row.addedAt < first ? row.addedAt : first), queue[0].addedAt)
  const done = read.filter((row) => row.addedAt >= since).length
  return { done, total: done + queue.length }
}

/** Open one entry: a link that is only a link in the browser, anything else read from there on. */
const play = (rows: QueueRow[], at: number): void => {
  const row = rows[at]
  if (!row) return
  if (row.bare && row.url) return openLink(row)
  readQueue(at)
}

/** Picking several in the queue: what is picked, and what a row's click and menu do with it. */
type Picking = {
  picked: boolean
  cursor: boolean
  /** ⌘-click picks one more, ⇧-click a run, as in Finder. */
  onPickClick: (event: React.MouseEvent) => boolean
  /** Every picked row, when this one is among several picked: the menu acts on all of them. */
  these: QueueRow[] | null
  /** Let the picked go, once something is done to them. */
  after: () => void
  /** Picking in the list (lib/one-or-many.ts): Select or Clear the selection, Select all. */
  lines: MenuItem[]
}

/**
 * An Up next row's right-click menu: one builder for one row and for several picked, so both read alike (the owner,
 * 12 Dec: "the same job written twice, and the copies disagree"). What only one row can do (read from it, open it, move
 * it a step) is for one; reading them next, copying, marking them read and taking them out say how many.
 */
function upNextMenu(row: QueueRow, at: number, rows: QueueRow[], pick: Picking): MenuItem[] {
  const these = pick.these ?? [row]
  const one = these.length === 1
  const n = num(these.length)
  const then = (work: Promise<unknown>): void => void work.then(() => one || pick.after())
  return [
    one && { label: row.bare ? 'Open the page' : 'Read from here', keys: '↵', run: () => play(rows, at) },
    // A page the reader can read: there too, as every link's own menu offers it.
    one && !!row.bare && isReadable(row.url) && { label: 'Open in the reader', run: () => openArticle(row.url!) },
    one && !!row.bare && isReadable(row.url) && canSplit() && { label: 'Open in the reader to the side', run: () => openArticle(row.url!, undefined, 'aside') },
    (!one || at > 0) && { label: one ? 'Read next' : `Read ${n} next`, hint: 'To the top of Up next', run: () => then(enqueue(these.map((each) => each.itemId), true)) },
    // The drag's moves, for the keyboard and for anyone who never finds the grip.
    one && at > 0 && { label: 'Move up', run: () => moveSaid(rows.map((each) => each.id), row.id, rows[at - 1].id, false) },
    one && at < rows.length - 1 && { label: 'Move down', run: () => moveSaid(rows.map((each) => each.id), row.id, rows[at + 1].id, true) },
    one && { label: 'Open', run: () => window.api.openInHome(row.type, row.itemId) },
    one && !row.bare && { label: 'Open in new window', run: () => openApart(row.type, row.itemId) },
    one && !!taskName(row.title).tags[0] && { label: `Go to #${taskName(row.title).tags[0]}`, run: () => window.api.openInHome('tag', taskName(row.title).tags[0]) },
    one && !!row.bare && !!row.url && { label: 'Copy the link', run: () => copy(row.url!) },
    !one && { label: 'Copy their names', keys: '⌘C', run: () => copy(these.map((each) => each.title).join('\n')) },
    'separator',
    { label: one ? 'Mark as read' : `Mark ${n} as read`, run: () => (one ? void readingQueue.done(row.id).then(() => (chime('done'), toast('Moved to Read', () => void readingQueue.undone(row.id, true)))) : then(finishAll(these))) },
    { label: one ? 'Remove from queue' : `Remove ${n} from queue`, keys: '⌫', danger: true, run: () => then(dequeue(these)) },
    ...pick.lines
  ]
}

function QueueLine({ row, at, rows, pick }: { row: QueueRow; at: number; rows: QueueRow[]; pick: Picking }): React.JSX.Element {
  const kind = kindOf(row)
  const menu = upNextMenu(row, at, rows, pick)
  return (
    <RowMenu items={menu}>
      <div data-row data-id={row.itemId} data-queue-row={row.id} data-private={row.private ? '' : undefined}
        data-picked={pick.picked ? '' : undefined} data-cursor={pick.cursor || undefined}
        onClickCapture={(event) => pick.onPickClick(event) && (event.preventDefault(), event.stopPropagation())}
        className={`group/q relative flex cursor-grab items-center gap-3 rounded-md px-3 py-2 transition-[background-color] duration-150 hover:bg-accent/50 data-[cursor]:bg-accent/50 ${PICKED_MARK}`}>
        {/* Its place in line; pointed at, a grip in its place, since the row drags. */}
        <span className="relative w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          <span>{at + 1}</span>
        </span>
        <button type="button" onClick={() => play(rows, at)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none">
          {kind ? <kind.icon className="size-4 shrink-0" style={{ color: kind.tint }} /> : <ListStart className="size-4 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5"><span dir="auto" className="private-text min-w-0 truncate text-body text-foreground">{taskName(row.title).text}</span><Tags tags={taskName(row.title).tags} /></span>
            <span className="block truncate text-xs text-muted-foreground">{saidOf(row)} · added {ago(row.addedAt)}{row.bare ? ' · opens in your browser' : ''}</span>
          </span>
        </button>
        <Tip label="Take it out of the queue: it stays where it is">
          <button type="button" aria-label="Take it out of the queue" onClick={() => void dequeue(row)}
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/q:opacity-100 group-data-[cursor]/q:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100">
            <X className="size-3.5" />
          </button>
        </Tip>
      </div>
    </RowMenu>
  )
}

/** Up next's mark, the sidebar's and Home's for the queue. */
const UP_NEXT = <ListStart aria-hidden className="size-4 shrink-0 text-[var(--tt-color-text-blue)]" />

/** The Queue page: the queue to read next, how far through it you are, and what was read. */
export function QueueView(): React.JSX.Element {
  const all = useQueue()
  // Found by its name as you type, the lists' own search field (note-list.tsx `ListSearch`), as the Bin is: Up next and
  // Read both, and the buttons act on what it leaves. How far through the queue you are still counts all of it.
  const [typed, setTyped] = useState('')
  const words = typed.trim().toLowerCase()
  const queue = all.queue.filter((row) => !words || row.title.toLowerCase().includes(words))
  const read = all.read.filter((row) => !words || row.title.toLowerCase().includes(words))
  const { done, total } = progressOf(all)
  const loading = unloaded(all)
  // Emptied while you look (all taken out, or cleared): the quiet rest that says so, never the first-timer's example rows
  // under "Took 4 out of the queue", which read as if some had stayed (R1, 13 Dec, the owner's book). The next visit,
  // empty from the start, shows the example.
  const everHad = useRef(false)
  if (all.queue.length || all.read.length) everHad.current = true
  const fresh = !loading && !all.queue.length && !all.read.length && !everHad.current
  // Emptied in front of you (the last one read, or taken off): the clear chord.
  // Not under the reading page, which has its own ending.
  const had = useRef<number | null>(null)
  useEffect(() => {
    if (loading) return
    if (had.current && !queue.length && !document.querySelector('[role="dialog"][aria-label="Reading"]')) chime('clear')
    had.current = queue.length
  }, [loading, queue.length])
  // Several picked, as every list picks: ⌘A, ⌘-click, ⇧-click, x; ⌫ takes them
  // out of the queue (they stay where they are), Esc lets them go, ⌘C copies their names.
  const ids = queue.map((row) => row.id)
  const [chosen, setChosen] = useState<string[]>([])
  const live = chosen.filter((id) => ids.includes(id))
  const rowsOf = (list: string[]): QueueRow[] => queue.filter((row) => list.includes(row.id))
  // Up next, the first 50 and the rest a press away: hundreds of rows drawn at once made scrolling stall (300ms frames at 500).
  const nextFold = useFold('queue:next', { total: queue.length })
  const nextShown = nextFold.whole ? queue : queue.slice(0, 50)
  const [cursor, setCursor] = useListKeys(nextShown.length, { onOpen: (index) => play(queue, index) })
  const here = useHere()
  const anchor = useRef<string | null>(null)
  const takeOut = (list: string[]): void => void dequeue(rowsOf(list)).then(() => setChosen([]))
  const markRead = (list: string[]): void => void finishAll(rowsOf(list)).then(() => setChosen([]))
  // Up next emptied at once, as Read's "Clear all" does: every row the search leaves, the notes where they are, one Undo (and ⌘Z).
  const clearNext = (): void => takeOut(ids)
  const clearNextSaid = queue.length === 1 ? 'Clear Up next' : `Clear all ${num(queue.length)} from Up next`
  // Read, below: picked on its own, with its own ⌫ (out of Read, the note stays where it is).
  const readFold = useFold('queue:read', { total: read.length })
  const readShown = readFold.whole ? read : read.slice(0, 50)
  const readIds = readShown.map((row) => row.id)
  const readOrder = readIds.join()
  const [readChosen, setReadChosen] = useState<string[]>([])
  const readLive = readChosen.filter((id) => readIds.includes(id))
  const readRows = (list: string[]): QueueRow[] => read.filter((row) => list.includes(row.id))
  const focusedRead = (): string | undefined => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-read-row]')?.dataset.readId
  const forgetRead = (list: string[]): void => {
    const rows = readRows(list)
    if (!rows.length) return
    void Promise.all(rows.map((row) => readingQueue.remove(row.id))).then((was) => {
      setReadChosen([])
      chime('away')
      toast(rows.length === 1 ? 'Out of Read: it stays where it was' : `Took ${num(rows.length)} out of Read: they stay where they were`,
        () => void Promise.all(was.filter((one) => !!one).map((one) => readingQueue.restore(one!))).then(() => chime('undo')))
    })
  }
  const readAgain = (list: string[]): void => {
    const rows = readRows(list)
    void Promise.all(rows.map((row) => readingQueue.undone(row.id))).then(() => {
      setReadChosen([])
      chime('unshelve')
      toast(rows.length === 1 ? 'Back on the queue, next' : `${num(rows.length)} back on the queue, next`, () => void Promise.all(rows.map((row) => readingQueue.done(row.id, row.doneAt ?? undefined))))
    })
  }
  const readToggle = (id: string): void => setReadChosen((was) => (chime(was.includes(id) ? 'off' : 'on'), was.includes(id) ? was.filter((one) => one !== id) : [...was, id]))
  // Two lists on one page: the keys go to the one under the pointer or last
  // clicked (lib/list-front.ts), else to Read while something there is picked.
  const nextBox = useRef<HTMLDivElement>(null)
  const readBox = useRef<HTMLDivElement>(null)
  useListScope(nextBox)
  useListScope(readBox)
  const readInFront = (): boolean => {
    const front = listInFront()
    return front ? front === readBox.current : now.current.readLive.length > 0 || !!focusedRead()
  }
  const nextInFront = (): boolean => {
    const front = listInFront()
    return front ? front === nextBox.current : !now.current.readLive.length && !focusedRead()
  }
  const selectAllRead = useSelectAll(() => readIds, readLive, setReadChosen, {
    scoped: true, here: () => here() && readInFront(), onDelete: forgetRead, current: focusedRead, deleteSaid: '⌫ takes them out of Read',
    titleOf: (id) => read.find((row) => row.id === id)?.title
  })
  const selectAll = useSelectAll(() => ids, live, setChosen, {
    scoped: true, here: () => here() && nextInFront(), onDelete: takeOut, current: () => now.current.ids[now.current.cursor], deleteSaid: '⌫ takes them out of the queue',
    titleOf: (id) => queue.find((row) => row.id === id)?.title
  })
  const now = useRef({ ids, cursor, live, readLive })
  now.current = { ids, cursor, live, readLive }
  const toggle = (id: string): void => setChosen((was) => (chime(was.includes(id) ? 'off' : 'on'), was.includes(id) ? was.filter((one) => one !== id) : [...was, id]))
  const clear = (): void => (chime('off'), setChosen([]))
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (escapeLetsGo(event, now.current.live.length + now.current.readLive.length, () => (chime('off'), setChosen([]), setReadChosen([])), { stop: true })) return
      const readRow = focusedRead()
      if (event.key === 'x' && readRow) return void (event.preventDefault(), readToggle(readRow))
      const id = now.current.ids[now.current.cursor]
      if (event.key === 'x' && id) (event.preventDefault(), toggle(id))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const allPicked = ids.length > 0 && ids.every((id) => live.includes(id))
  const pickOf = (row: QueueRow, at: number): Picking => ({
    picked: live.includes(row.id),
    cursor: at === cursor,
    onPickClick: (event) => {
      if (event.altKey || (!event.metaKey && !event.shiftKey)) return false
      setCursor(at)
      if (event.metaKey) (toggle(row.id), (anchor.current = row.id))
      else {
        // A run from the last one picked to this one, added to what is picked.
        const from = Math.max(0, ids.indexOf(anchor.current ?? live[live.length - 1] ?? row.id))
        const run = ids.slice(Math.min(from, at), Math.max(from, at) + 1)
        chime('on')
        setChosen((was) => [...new Set([...was, ...run])])
      }
      return true
    },
    // Among several picked, the row's menu (`upNextMenu`) acts on all of them; the same picking lines either way.
    these: live.includes(row.id) && live.length > 1 ? rowsOf(live) : null,
    after: () => setChosen([]),
    lines: ['separator', ...pickLines(live.includes(row.id) && live.length > 1 ? live.length : 1, { picked: live.includes(row.id), all: allPicked, toggle: () => toggle(row.id), selectAll, clear })]
  })
  return (
    <Page title="Queue" search={!loading && (all.queue.length > 0 || all.read.length > 0) && <ListSearch value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find in the queue" />} count={live.length || queue.length} unit={live.length ? ['selected', 'selected'] : ['to read', 'to read']}
      actions={live.length > 0 ? (
        <span data-queue-bar className="flex items-center gap-1">
          <Tip label="Into Read, dated today"><Button variant="ghost" size="sm" onClick={() => markRead(live)}>Mark as read</Button></Tip>
          <Tip label={`Off this list only: ${live.length === 1 ? 'it stays' : 'they stay'} where ${live.length === 1 ? 'it is' : 'they are'}  ⌫`}>
            <Button variant="ghost" size="sm" onClick={() => takeOut(live)}>Take out of queue</Button>
          </Tip>
          {!allPicked && <Tip label="Every one in the queue  ⌘A"><Button variant="ghost" size="sm" onClick={selectAll}>Select all</Button></Tip>}
          <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" aria-label="Clear the selection" onClick={clear}><Clear className="size-3.5" /></Button></Tip>
          <MenuRows>
            <FoldItem icon={CircleCheck} label="Mark as read" onSelect={() => markRead(live)} />
            <FoldItem icon={ListEnd} label="Take out of queue" keys="⌫" onSelect={() => takeOut(live)} />
          </MenuRows>
          <MenuRows group="select">
            {!allPicked && <FoldItem icon={ListChecks} label="Select all" keys="⌘A" onSelect={selectAll} />}
            <FoldItem icon={Clear} label="Clear the selection" keys="Esc" onSelect={clear} />
          </MenuRows>
        </span>
      ) : queue.length > 0 && (
        <span className="flex items-center gap-1">
          <Button size="sm" onClick={() => readQueue(0)}><BookOpen className="size-3.5" /> Start reading</Button>
          <MenuRows><FoldItem icon={BookOpen} label="Start reading" onSelect={() => readQueue(0)} /></MenuRows>
          <MenuRows group="clear"><FoldItem icon={Trash2} label={clearNextSaid} onSelect={clearNext} /></MenuRows>
        </span>
      )}>
      {/* Empty, the example sits in the page's column as on every list; with rows, they keep the page's margin. */}
      <div className={fresh ? 'w-full pb-16' : 'w-full px-5 pt-6 pb-16'}>
        {fresh ? (
          <Example tryIt="right-click any note, gem or page and choose “Reading queue”, then “Add to queue”. Then read them one after the other.">
            {/* The example's rows reach out to the list's ink edge, as a bare list's do; an island has its own frame, so it
                keeps the page's margin it has with rows in it (it stood 20px wider than the picture above it). */}
            <div className="px-[var(--list-ink)]">
              <IslandBox name="Up next" island={{ ...nextFold, total: exampleQueue().length, folded: false }} shown={exampleQueue().length} icon={UP_NEXT} uncounted>
                {exampleQueue().map((row, at, rows) => <QueueLine key={row.id} row={row} at={at} rows={rows} pick={{ picked: false, cursor: false, onPickClick: () => true, these: null, after: () => undefined, lines: [] }} />)}
              </IslandBox>
            </div>
          </Example>
        ) : (
          <>
            {queue.length > 0 ? null : (
              // Everything read: a rest, not a flat line, and the way to fill it again.
              <Rest seed="queue-read" strip>
                <div data-queue-empty className="mb-6 flex flex-col items-start gap-2 px-1">
                  <p className="text-body"><strong className="font-semibold">{read.length || all.read.length ? 'Everything in the queue is read.' : 'The queue is empty.'}</strong> <span className="text-muted-foreground">Queue up what you mean to read next.</span></p>
                  <Button variant="outline" size="sm" onClick={() => (chime('open'), window.api.openInHome('view', 'nuggets'))}>Add some from Gems</Button>
                </div>
              </Rest>
            )}
            {queue.length > 0 && (
              // Its number is the page's own ("5 to read", on the top line): said once, not again in this head (3 Dec).
              <IslandBox name="Up next" island={nextFold} shown={nextShown.length} icon={UP_NEXT} uncounted
                extra={
                  // How far through: the ones read since the oldest still waiting was added, out of those and the ones waiting.
                  <span data-queue-progress className="flex items-center gap-2 font-normal">
                    <span className="text-foreground tabular-nums"><span className="font-semibold"><Rolling text={done} /> of <Rolling text={total} /></span> read</span>
                    {/* In the line look, its read part in full ink: at the Goals page's quiet 35% a hairline 2 of 7 along read as no progress at all (3 Dec critique). */}
                    <ProgressBar value={total ? done / total : 0} label={`${num(done)} of ${num(total)} read`} thick={3} ink="color-mix(in oklab, var(--foreground) 80%, transparent)" className="w-24" />
                  </span>
                }>
                <div ref={nextBox}>
                <SortableList items={nextShown} keyOf={(row) => row.id} onMove={(id, target, after) => moveSaid(nextShown.map((row) => row.id), id, target, after)}>
                  {(rows) => rows.map((row, at) => (
                    <SortableRow key={row.id} id={row.id} grip={false}><QueueLine row={row} at={at} rows={rows} pick={pickOf(row, at)} /></SortableRow>
                  ))}
                </SortableList>
                </div>
                {/* Its section's own short action; that the notes stay is the tip's, not a sentence under both sections (3 Dec critique). */}
                <Tip label={`${queue.length === 1 ? 'Takes it' : `Takes all ${num(queue.length)}`} out of Up next. The notes stay where they are.`}>
                <button type="button" data-queue-clear-next onClick={clearNext}
                  className="mt-0.5 flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-left text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
                  <Trash2 aria-hidden className="size-3.5" /> {clearNextSaid}
                </button>
                </Tip>
              </IslandBox>
            )}
            {read.length > 0 && (
              <div className="mt-6">
              <IslandBox name="Read" island={readFold} shown={readShown.length} icon={<CircleCheck aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
                <div ref={readBox} data-read-box>
                <AnimatePresence initial={false}>
                  {readShown.map((row) => {
                    const kind = kindOf(row)
                    const picked = readLive.includes(row.id)
                    // The same gestures as Up next: right-click, ⌘- or ⇧-click and x to pick, ⌘A, ⌫ out of Read, Esc.
                    // One builder for one row and for several picked: opening it is for one; reading again, copying and
                    // taking out say how many, in the same order.
                    const these = picked && readLive.length > 1 ? readLive : [row.id]
                    const one = these.length === 1
                    const menu: MenuItem[] = [
                      one && { label: 'Open', run: () => window.api.openInHome(row.type, row.itemId) },
                      { label: one ? 'Read it again' : `Read ${num(these.length)} again`, hint: 'Back on the queue, next', run: () => readAgain(these) },
                      { label: one ? 'Copy its name' : 'Copy their names', ...(!one && { keys: '⌘C' }), run: () => copy(one ? row.title : readRows(these).map((each) => each.title).join('\n')) },
                      'separator',
                      { label: one ? 'Take out of Read' : `Take ${num(these.length)} out of Read`, hint: 'It stays where it is', keys: '⌫', danger: true, run: () => forgetRead(these) },
                      'separator',
                      ...pickLines(these.length, { picked, all: readLive.length >= readIds.length, toggle: () => readToggle(row.id), selectAll: selectAllRead, clear: () => (chime('off'), setReadChosen([])) })
                    ]
                    // Read's rows glide only as Read's own rows change (one in, one out): moved as a whole by Up next growing
                    // above it (⌘Z after "Take out of queue"), the rows flew up over Up next's rows while the box and its
                    // "Clear all from Read" stood in their new place, empty (R1, 13 Dec). As the sortable rows do (sortable.tsx).
                    return (
                      <RowMenu key={row.id} items={menu}>
                      <motion.div layout="position" layoutDependency={readOrder} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16, ease: EASE }}
                        data-read-row data-read-id={row.id} data-picked={picked ? '' : undefined} data-private={row.private ? '' : undefined}
                        onClickCapture={(event) => (event.metaKey || event.shiftKey) && !event.altKey && (event.preventDefault(), event.stopPropagation(), readToggle(row.id))}
                        className={`group/r flex items-center gap-3 rounded-md px-3 py-2 ${PICKED_MARK}`}>
                        {/* Under Up next's numbers, a quiet tick: read, where the rows above say their place in line. Left
                            empty, the column read as something missing (the user, 12 Nov). */}
                        <span aria-hidden data-read-tick="" className="flex w-5 shrink-0 justify-end text-muted-foreground/70"><Check className="size-3.5" /></span>
                        {/* The same row as Up next's, its name over what it is and when: read, where Up next says added (3 Dec:
                            one line with the date far right read as a different thing). */}
                        <button type="button" onClick={() => window.api.openInHome(row.type, row.itemId)} className="group/n flex min-w-0 flex-1 items-center gap-2.5 text-left">
                          {kind ? <kind.icon className="size-4 shrink-0 opacity-60" style={{ color: kind.tint }} /> : <ListStart className="size-4 shrink-0 text-muted-foreground" />}
                          <span className="min-w-0 flex-1">
                            <span dir="auto" className="private-text block min-w-0 truncate text-body text-muted-foreground group-hover/n:text-foreground">{taskName(row.title).text}</span>
                            <span className="block truncate text-xs text-muted-foreground tabular-nums">{saidOf(row)} · read {dayMonth(row.doneAt!)}</span>
                          </span>
                        </button>
                        <Tip label="Read it again: back on the queue, next">
                          <button type="button" aria-label="Read it again" onClick={() => void readingQueue.undone(row.id).then(() => (chime('unshelve'), toast('Back on the queue, next', () => void readingQueue.done(row.id, row.doneAt ?? undefined))))}
                            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/r:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100">
                            <RotateCcw className="size-3.5" />
                          </button>
                        </Tip>
                      </motion.div>
                      </RowMenu>
                    )
                  })}
                </AnimatePresence>
                </div>
                <Tip label={`${read.length === 1 ? 'Takes it' : `Takes all ${num(read.length)}`} out of Read. The notes stay where they are.`}>
                <button type="button" data-queue-clear onClick={() => {
                  // Cleared with a count, and one undo puts every one back, dated as it was.
                  const was = read
                  void readingQueue.forget().then(() => (chime('away'), toast(`Cleared ${num(was.length)} from Read`, () =>
                    void Promise.all(was.map((row) => readingQueue.restore({ id: row.id, item_type: row.type, item_id: row.itemId, position: 0, added_at: row.addedAt, done_at: row.doneAt }))))))
                }} className="mt-0.5 flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-left text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
                  <Trash2 aria-hidden className="size-3.5" /> {read.length === 1 ? 'Clear Read' : `Clear all ${num(read.length)} from Read`}
                </button>
                </Tip>
              </IslandBox>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  )
}

/**
 * The queue, small: on Home, the next few to read and Start reading. Nothing
 * while the queue is empty.
 */
export function QueuePanel({ onView, className = '' }: { onView: (id: string) => void; className?: string }): React.JSX.Element | null {
  const all = useQueue()
  const { queue } = all
  useReading(unloaded(all))
  // One light over the rows, gliding to the nearest, as Home's other lists do.
  const rows = useRef<HTMLOListElement>(null)
  const hover = useFluidHover(rows, { items: '[data-queue-next]' })
  if (!queue.length) return null
  return (
    <section data-queue-panel aria-label="Your reading queue" className={`flex flex-col gap-1 rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] p-2 ${className}`}>
      <div className="flex items-center gap-2 px-1.5 pt-0.5">
        <ListStart className="size-4 shrink-0 text-[var(--tt-color-text-blue)]" />
        <button type="button" onClick={() => (chime('open'), onView('queue'))} className="truncate text-control font-semibold whitespace-nowrap text-foreground hover:underline hover:decoration-foreground/30 hover:underline-offset-4">Up next to read</button>
        <span className="shrink-0 text-control whitespace-nowrap text-muted-foreground tabular-nums"><strong className="font-semibold text-foreground">{num(queue.length)}</strong> to read</span>
        <Tip label={<span className="flex items-center gap-2">Read the queue, one after the other</span>}>
          <Button size="sm" className="ml-auto" onClick={() => readQueue(0)}><BookOpen className="size-3" /> Start reading</Button>
        </Tip>
      </div>
      <ol ref={rows} {...hover.handlers} className="relative isolate flex flex-col">
        <Highlight light={hover.light} className="bg-foreground/[0.045]" />
        {queue.slice(0, 3).map((row, at) => {
          const kind = kindOf(row)
          return (
            <li key={row.id}>
              {/* Right-click: what the Queue page's own row offers most. */}
              <RowMenu items={[
                { label: row.bare ? 'Open the page' : 'Read from here', keys: '↵', run: () => play(queue, at) },
                !!row.bare && isReadable(row.url) && { label: 'Open in the reader', run: () => openArticle(row.url!) },
                !!row.bare && isReadable(row.url) && canSplit() && { label: 'Open in the reader to the side', run: () => openArticle(row.url!, undefined, 'aside') },
                at > 0 && { label: 'Read next', hint: 'To the top of Up next', run: () => void enqueue([row.itemId], true) },
                { label: 'Open', run: () => window.api.openInHome(row.type, row.itemId) },
                'separator',
                { label: 'Mark as read', run: () => void readingQueue.done(row.id).then(() => (chime('done'), toast('Moved to Read', () => void readingQueue.undone(row.id, true)))) },
                { label: 'Remove from queue', danger: true, run: () => void dequeue(row) }
              ]}>
              <button type="button" data-queue-next data-private={row.private ? '' : undefined} onClick={() => play(queue, at)}
                className="flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left text-control">
                <span className="w-3 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{at + 1}</span>
                {kind ? <kind.icon className="size-3.5 shrink-0" style={{ color: kind.tint }} /> : <ListStart className="size-3.5 shrink-0 text-muted-foreground" />}
                <span dir="auto" className="private-text min-w-0 flex-1 truncate text-foreground">{taskName(row.title).text}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{saidOf(row)}</span>
              </button>
              </RowMenu>
            </li>
          )
        })}
      </ol>
      {queue.length > 3 && (
        <button type="button" onClick={() => (chime('open'), onView('queue'))} className="flex min-h-6 items-center gap-1.5 self-start rounded-md px-1.5 text-meta text-muted-foreground transition-colors duration-80 hover:bg-accent/60 hover:text-foreground">
          <ListEnd className="size-3" /> and {num(queue.length - 3)} more
        </button>
      )}
    </section>
  )
}

/**
 * Reading the queue, over the main window: asked for by Start reading from
 * anywhere (lib/reading-queue.ts, readQueue). The queue as it was when you
 * started, so taking one off on the way never shifts the page under you.
 */
export function QueueReader(): React.JSX.Element | null {
  const [reading, setReading] = useState<{ rows: QueueRow[]; start: number } | null>(null)
  useEffect(() => {
    const onRead = (event: Event): void => {
      const { start } = (event as CustomEvent<{ start: number }>).detail
      void readingQueue.list().then(({ queue }) => queue.length && setReading({ rows: queue, start: Math.min(start, queue.length - 1) }))
    }
    window.addEventListener('haligtree:queue-read', onRead)
    return () => window.removeEventListener('haligtree:queue-read', onRead)
  }, [])
  if (!reading) return null
  return (
    <ReadThrough
      queue={reading.rows}
      items={reading.rows.map((row) => ({ type: row.type, id: row.itemId }))}
      start={reading.start}
      onClose={() => setReading(null)}
    />
  )
}
