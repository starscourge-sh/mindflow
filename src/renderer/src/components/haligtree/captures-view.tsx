import { notePowers } from './note-powers'
import { madeByLink } from '@/extensions/note-link'
import { PropertyStrip } from './property-strip'
import { SimilarNotes } from './similar-notes'
import { SameBook, pdfIn } from '@/components/pdf/same-book'
import { propertySorts } from '@/lib/property-sorts'
import { ReadsIn } from '@/lib/reads-in'
import { cloneElement, Fragment, startTransition, useEffect, useMemo, useRef, useState } from 'react'
import { menuIcon } from '@/components/ui/menu-icon'
import { useGroups } from '@/lib/groups'
import { SECTIONS } from './places'
import { spring, still } from '@/lib/motion'
import type { Editor, JSONContent } from '@tiptap/core'
import { Archive, CalendarDays, CircleCheck, Copy, ListChecks, ListPlus, ListStart, ListTodo, Scale, Tag } from 'lucide-react'
import { AliveIcon } from '@/components/ui/alive-icon'
import { motion } from 'motion/react'

import { HaligtreeEditor } from '../haligtree'
import { PlainField } from './presets'
import { ASKS, CAPTURE_TYPES, CaptureKindPicker, byKind, type CaptureType } from '../capture-kinds/capture-kind-picker'
import { SourceFoot, pageIn } from './source-page'
import { openSource, voiceOf } from '@/lib/sources'
import { Proofread } from './proofread'
import { writerMenu } from './writer-tools'
import { RoomFoot, useWritingRoom } from './writing-room'
import { useWritingSound } from './writing-sound'
import { FolderMargin, Marginalia, namesIn } from './marginalia'
import { CaptureList, fieldOf, captureEntry, highlightsToGems, captureMenu, captureWays, inInboxWindow, tagCaptures, useCaptures, whereFrom, type CaptureMeta } from '../capture-list'
import { tagTint } from './tag-icon'
import { AGES, CHIP_QUIET, Display, inAge, FilterChips, arrange, islandsOn, period, useView, type Choice, type Density, type Facet, type View } from './display'
import { useIslands, useShowOpen, type IslandState } from './islands'
import { lookOf, type MapLook } from '@/lib/map-look'
import { DatePicker } from './date-picker'
import { Lineage } from './lineage'
import { EventSource } from './calendar-events'
import { NoteFoot } from './note-foot'
import { DEALT_TOO, EXITS, STATUS_ICON, captureKey, statusSaid, noteLinkText, exit, exitMany, toWriting, follow } from '@/lib/capture-links'
import { hoursSaid } from '@/lib/day-plan'
import { useKept, useNav as useNavNow } from '@/lib/nav'
import { Switch } from '@/components/ui/switch'
import { splitTags, unloaded, useInboxDays, useLastAsked, useLive, haligtree, isNote, type Item, type KeptWhole, type Settings, type Task, type TaskFull } from '@/lib/haligtree'
/** Writing's own list, whose groups and order are kept under this name (main groups.ts `WRITING`). */
const WRITING_LIST = 'writing'
import { makeTasks, oneTask, picked, taskName } from '@/lib/tasks'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { manyTaskItems } from './late-tasks'
import { actsOn } from '@/lib/one-or-many'
import { lastBinned, moveToBin, useCameBack } from '@/lib/to-bin'
import { ShowInListContext, useShowInList } from '@/lib/show-in-list'
import { readAgain, useSameWords } from '@/lib/same-words'
import { Apart } from '@/lib/apart'
import { chime, pageShown, pageTurn } from '@/lib/sound'
import { clip, quoted } from '../../../../main/clip'
import { readable } from '../../../../main/page-address'
import { Act, MenuRows, NewButton, Empty, NoMatch, focusField, Island, Page, Prop, Props, Remembered, Rolling, refuse, toast, useListKeys, typing, pin, Stepper, showTopTitle, quietly, guarded, askClearWho } from './ui'
import { Term } from './term'
import { GlossTimeline, PageThoughts, useRowGloss } from './gloss-line'
import { ThoughtDock } from './thought-bar'
import { RemindMe, SourceRow, sourceField, useFolding } from './items-view'
import { OneAtATime } from './one-at-a-time'
import { fromCapture, placeLines } from './inside-folders'
import { openPdf } from '@/components/pdf/pdf-reader'
import { bookOf } from '@/lib/pdf-in'
import { BookOpen, Inbox, Quote, TextSelect, Waypoints } from 'lucide-react'
import { enqueue, readQueue } from '@/lib/reading-queue'
import { showDetails } from '@/lib/reading'
import { MergeInto } from './merge-picker'
import { decideDay, openPass } from './pass'
import { InboxLines } from './inbox-lines'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tip } from '@/components/haligtree/ui'
import { Button } from '@/components/ui/button'
import BookIcon from '@/components/ui/book-icon'
import TrashIcon from '@/components/ui/trash-icon'
import { Aliases, KindFields, LocalGraph, NoteHeader, PlaceChip, TopicName, WritingSpent } from './note-extras'
import { ListSearch, NoteRail, PaneButtons, matches } from './note-list'
import { bringBackLine } from '@/lib/archive'
import { archive, changeKind, notes, saveAttachments, stageOf, useOpenNote, useOwnOrder } from '@/lib/notes'
import { TAGS_KEY, tagsKept } from '../../../../main/property-tags'
import { askBook } from '@/lib/books'
import { useCaptureFolderOf, useFolders } from '@/lib/folders'
import { FolderIcon } from './kept-groups'
import { useOpened } from '@/lib/nav'
import { readAhead, readCapture, readFresh, readNow, useAfterFirstPaint } from '@/lib/early-read'
import { NoteComing } from './note-coming'
import { QuestionDetail } from './questions-view'
import { Rest } from './scenery'
import { InboxBinned, InboxZero, useJustCleared } from './inbox-zero'
import { PutAwayLine, TagsMovedLine } from './put-away'
import { Example } from './example'
import { LIFECYCLE } from './page-hint'
import { exampleArchived, exampleDiscarded, exampleInbox } from '@/lib/examples'
import { headword, letterOf } from '@/lib/headword'
import { flat as flatMenu, type MenuItem, type RowItem } from './row-menu'
import { Board, useBoard } from './board-view'
import { dayjs, dayKey, num, plural } from '../../../../main/dates'
import { Signed } from './signature'
import { DictionaryEntry, useNoteLocked, usePageLooks } from './page-looks'
import { SessionFooter } from './session-footer'
import { NoteSize } from '@/components/count/note-size'
import { keepTitle, useHere, usePane } from '@/lib/split'
import { ShowAgain, TaskDetail, useTaskNow, useTickOff } from './tasks-view'
import { useTaskTime } from './task-time'
import { MadeChip, MadeCue, SnoozedChip, TASK_KIND, TaskStateMenu, becameSaid, doneTasks, emptyFor, fromSaid, showsTask, taskEntry, taskGroups, taskRow, useMadeShown, useSources, useTaskState, type Row } from './everything'
import { ArchiveRestore, CloudSun, Gem, Download, Eye, EyeOff, FileText, Tag as Hash, Laptop, Link, Bookmark as Pin, Timer, Trash2, X } from '@/components/ui/icons'
import { menuOpen } from '@/lib/menu-keys'

type Capture = NonNullable<Awaited<ReturnType<typeof window.api.captures.get>>>

/**
 * Captures: the raw tier. A list in the middle and the open one on the right,
 * with its properties and its exits. `focus` opens one straight away, for when
 * search or a tag sent you here.
 */
/** What waits in the Inbox: what has no exit yet; archived is kept, out of sight, so not waiting here. */
export const keepInbox = (capture: CaptureMeta): boolean => capture.status === 'open' && !capture.archivedAt
/** With "Show dealt with too": every note kept and every task, the Bin aside. */
const keepEverything = (capture: CaptureMeta): boolean => capture.status !== 'discarded'

export function CapturesView({ title, keep: given, focus, onOpen, archived = false, inbox: inboxPage = false, lead: given_lead, said, nested = false, tiles = false, menu, beside = false, newNote, writingGroups, folders = 0 }: {
  title: string
  /**
   * Writing's groups (⌘G, a note dropped on a note), drawn here as the panels they are, as Gems draws its own: at
   * Writing's top (`folder` null) or in one of its folders (items-view.tsx `useFolding`, one way for both lists).
   */
  writingGroups?: { folder: string | null }
  /** The folders drawn over the notes (folder-view.tsx): counted with them, so the count says what is shown. */
  folders?: number
  /** Writing and its folders: “New note”, a note kept there (not in the Inbox), opened with its first line ready. */
  newNote?: () => void
  /** A folder's own rows in the page's ⋯ (folder-view.tsx). */
  menu?: React.ReactNode
  /** The Words page: its words read as tiles until you choose another size. Only a page that is words by what it is,
   * never one that holds only words for now (the Inbox with a Term left last turned to tiles, 28 Nov). */
  tiles?: boolean
  /** A folder's own notes (folder-view.tsx): drawn as the folder shows them unfolded, with no date headings. */
  nested?: boolean
  /** The sidebar's tree is beside the page: a note opened here takes the whole page, as a page does (ItemsView's
   *  `inFolder.beside`), with no list column of the same notes beside it. */
  beside?: boolean
  /** A line on top of the list saying where you are: Questions' own, on its Looked up list. */
  said?: React.ReactNode
  /** Shown at the line's left, as the Inbox's switch is: Questions' filters on the Looked up list. */
  lead?: React.ReactNode
  keep: (capture: CaptureMeta) => boolean
  focus?: string
  /** The Archived view: what is out of sight, and only that. */
  archived?: boolean
  /** The Inbox: with "Show dealt with too" on, everything (once G L), the tasks too, its kind chips filtering all of it. */
  inbox?: boolean
  /** Go to another thing: a gem it became, a page that links to it. */
  onOpen?: (type: string, id: string) => void
}): React.JSX.Element {
  const all = useCaptures(true)
  const folderOfNote = useCaptureFolderOf()
  const everyFolder = useFolders()
  // Imported notes still in the Inbox, not yet sorted: the Inbox's “N to sort” (they waited in Writing until 18 Dec).
  const toSort = useMemo(() => (inboxPage && !unloaded(all) ? all.filter((one) => one.status === 'open' && !!one.importedAt && !one.archivedAt).map((one) => one.id) : []), [all, inboxPage])
  const [sorting, setSorting] = useState<string[] | null>(null)
  // "Show dealt with too", kept in the step: off each time the Inbox is opened, on for a link to
  // something sorted (home.tsx sends Everything's links here with tab 'sorted'); Back finds it as it was.
  const nav = useNavNow()
  const [sortedToo, setSortedToo] = useState(nav?.here.tab === 'sorted')
  useKept('tab', sortedToo ? 'sorted' : 'waiting', (tab) => setSortedToo(tab === 'sorted'), 'waiting')
  // The older captures, listed alone: on top, with the list's start in sight. Esc, the line's own
  // “Back to the last … days” and Back all return to the recent ones.
  // Which of the two lists is on show is the step's own, never this page's: two tabs on the Inbox share one page
  // (home.tsx), and kept here, a note older than the Inbox's days opened in one tab turned the other tab's list into
  // the older ones, so back on that tab the list it was scrolled in was gone (the replay's long note is one of the
  // older ones: its first tab came back on 87 older captures, not the 6 recent ones it was scrolled in).
  const showOlder = (on: boolean, quiet = false): void => {
    if (!quiet) chime(on ? 'open' : 'fold')
    setChosen([])
    turned.current = on
    if (!nav) return setOlderAsked(on)
    if (on) nav.step({ tab: OLDER })
    // Over an older note sent here, the recent ones asked for are said in the step, or the note would bring its own back.
    else if (nav.here.tab === OLDER || focusOlder) nav.step({ tab: focusOlder ? RECENT : undefined })
  }
  const everything = inboxPage && sortedToo
  const keep = everything ? keepEverything : given
  // The Inbox lists the last few days (useInboxDays); the older open
  // ones wait behind one line at the list's end, which lists them alone.
  const days = useInboxDays()
  const windowed = inboxPage && !everything && days > 0
  // A note seen among the older ones stays there while you are in them: tidying one (an edit, a link taken) made it
  // recent, and it left the list you were working through, mid-work (the owner, 28 Nov: 28 → 15 older as each was fixed).
  // Read again when you leave them; resolving or moving one still takes it out (`keep`).
  // Going through the older ones is a step of its own (Back and Forward, the mouse's side buttons), kept as the step's
  // tab. Sent to one (a link, a tag's page, ⌘K, Pinned), the list it is in is the one shown, older or newer, so its row
  // is there beside it. Away from the panes (no steps to keep it in), the page's own.
  const [olderAsked, setOlderAsked] = useState(false)
  const held = useRef(new Set<string>())
  if (nav ? nav.here.tab !== OLDER : !olderAsked) held.current.clear()
  const isOlder = (one: CaptureMeta): boolean => !inInboxWindow(one, days) || held.current.has(one.id)
  const older = windowed ? all.filter((one) => keep(one) && isOlder(one)) : []
  const focusOlder = !!focus && older.some((one) => one.id === focus)
  const olderShown = older.length > 0 && (nav ? nav.here.tab === OLDER || (focusOlder && nav.here.tab !== RECENT) : olderAsked)
  if (olderShown) for (const one of older) held.current.add(one.id)
  // Made while the older ones are on show (a line turned into a note, ⌘N, quick capture, a drop): it lands among them for
  // now, on top, rather than in the recent list out of sight (the owner, 28 Nov: "i have now turned this into a note, i
  // dont see it in the list on the left"). Read by what is new since the list was last drawn.
  const seen = useRef<Set<string> | null>(null)
  if (!unloaded(all)) {
    if (olderShown && seen.current) for (const one of all) if (!seen.current.has(one.id) && keep(one)) held.current.add(one.id)
    seen.current = new Set(all.map((one) => one.id))
  }
  const inView = (one: CaptureMeta): boolean => !windowed || isOlder(one) === olderShown
  // The Inbox opened: any reminder now due comes back first (main haligtree.ts `remindersDue`), as it does on the minute
  // and as a window comes forward, so a note whose time has come is at the top when you look.
  useEffect(() => void (inboxPage && call('reminders:due').catch(() => undefined)), [inboxPage])
  // Pressed at the list's end, the older ones are read from their start: the line saying what they are, at the top.
  // Only when pressed: a tab or a step shown again on them keeps the place it was left at (panes.tsx).
  const turned = useRef(false)
  useEffect(() => {
    if (olderShown && turned.current) document.querySelector(inPane ? `[data-pane="${inPane}"] [data-inbox-older="shown"]` : '[data-inbox-older="shown"]')?.scrollIntoView({ block: 'nearest' })
    turned.current = false
  }, [olderShown]) // eslint-disable-line react-hooks/exhaustive-deps
  // Esc with nothing open and nothing picked: back to the recent ones.
  useEffect(() => {
    if (!olderShown) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || open || task || chosen.length || (event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"], [role="menu"], [role="dialog"]')) return
      event.preventDefault()
      showOlder(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  // Everything: every task too, as a row of its own kind; to do, done or both, as chosen.
  const tasks = useLive(() => (everything ? haligtree.tasks() : Promise.resolve([] as Task[])), [] as Task[], [everything], undefined, 'everything-tasks')
  const [taskState, setTaskState] = useTaskState()
  const taskOf = (id: string | null | undefined): Task | undefined => (everything && id ? tasks.find((one) => one.id === id) : undefined)
  // A task caught in the box goes by the same Open, Done or Both as a task: one
  // still in the inbox is to do, one dealt with (resolved, made a gem) is done.
  const todoShows = (one: CaptureMeta): boolean => !everything || one.kind !== 'todo' || taskState === 'all' || (taskState === 'open') === (one.status === 'open')
  // A note made into a task that is now in the Bin went there with it: it lives on only as that task.
  const sources = useSources(everything)
  const binnedWith = (one: CaptureMeta): boolean => everything && one.status === 'resolved' && sources.binned.has(one.id)
  // Asked for by the chip, a note made into a live task shows whatever the task's state.
  const [madeShown, setMadeShown] = useMadeShown()
  // What this list still shows of a note taken out of the Inbox, by the state the note takes, asked of its own `keep`:
  // Everything keeps what is dealt with, so a row there stays, changed, and is not folded away by a key (lib/room.ts `leaveRows`).
  const keepSample = all.find((one) => keep(one))
  const keepsSaid = keepSample ? ['promoted', 'resolved', 'filed', 'discarded'].filter((status) => keep({ ...keepSample, status } as CaptureMeta)).join(' ') : ''
  // Archived notes are only ever the Archive's, as useCaptureDisplay reads them: counted here, Writing after Start fresh
  // held every note it had put away, drew none, and said “Nothing matches: the filters hide everything here” (19 Dec).
  const kept: Row[] = [...all.filter(keep).filter((one) => !!one.archivedAt === archived).filter(inView).filter((one) => (todoShows(one) || (madeShown && sources.became.has(one.id))) && !binnedWith(one)), ...(everything ? tasks.filter((one) => !one.light).filter(showsTask(taskState)).map(taskRow) : [])]
  // Nothing of yours here yet: the page as it will look, with a few made-up notes.
  // Archived: whenever the list is empty, whatever has been archived before.
  // Writing's top level is a page of its own notes: its example is the same notes, kept, while it has none of its own in
  // sight (none yet, or all in the Archive after Start fresh), never a second look of empty page. Under its folders, none.
  const writingTop = writingGroups?.folder === null
  const awayHere = writingTop && all.some((one) => keep(one) && !!one.archivedAt)
  const examples = unloaded(all) || kept.length || (writingTop ? folders > 0 : all.length && !archived) || (everything && (unloaded(tasks) || tasks.length)) ? []
    : archived ? exampleArchived() : writingTop ? exampleInbox().map((one) => ({ ...one, status: 'filed' as const })) : [...exampleInbox(), ...exampleDiscarded()].filter(keep)
  // Its own Display is kept under the name it had as All captures, so how you set it stays.
  const { groups: every, display, chips, density, view, setView, move, moveBy, island, ownUnread, reorders } = useCaptureDisplay(everything ? 'captures:All captures' : `captures:${title}`, kept, undefined, archived, nested, title !== 'Inbox', tiles)
  // Open, Done or Both: which tasks show, a pill of its own now the kind chips are gone.
  const taskChoice = everything ? <TaskStateMenu state={taskState} onState={(next) => (setTaskState(next), setChosen([]))} /> : null
  // A note made into a task lives on as the task: hidden for it, unless asked
  // for by the chip, or by choosing Resolved under Status in Display.
  const madeInto = (one: Row): boolean => everything && !one.task && one.status === 'resolved' && !!sources.became.get(one.id)?.length
  const showMade = madeShown || !!view.filter.status?.includes('resolved')
  const madeHidden = showMade ? 0 : every.reduce((sum, [, list]) => sum + list.filter(madeInto).length, 0)
  const sorted: [string, Row[]][] = madeHidden ? every.map(([name, list]) => [name, list.filter((one) => !madeInto(one))] as [string, Row[]]).filter(([, list]) => list.length) : every
  const madeAny = everything && kept.some(madeInto)
  // Tasks alone (the filter, or nothing else to show) are grouped as Today and Upcoming group them.
  const listed = sorted.flatMap(([, list]) => list) as Row[]
  // The Inbox has no kind chips (its folds already sort it by kind), so no kind is ever picked there.
  const kinds = title === 'Inbox' ? [] : view.filter.kind ?? []
  const arranged: [string, Row[]][] = everything && listed.length > 0 && listed.some((one) => one.task) && listed.every((one) => one.task || one.kind === 'todo') && view.sort !== 'manual' ? taskGroups(listed) : sorted
  const now = useTaskNow()
  // The time on the tasks among these and the session running on one (task-time.tsx).
  const taskTime = useTaskTime()
  // Ticked off in Tasks' one motion: filled, held, faded as its room closes, saved after (useTickOff).
  const tick = useTickOff(280, tasks)
  // The list's width: beside the note, over the whole page, or a rail of pictures.
  const pane = view.pane ?? 'list'
  const [query, setQuery] = useState('')
  // Opened from elsewhere with its words already read (pressed a moment ago): on them from the first frame.
  const [open, setOpen] = useState<Capture | null>(() => (focus ? readNow<Capture>('capture', focus) ?? null : null))
  // Locked (“Lock this note”, kept with it): its words read only, here as in every window.
  const openLocked = useNoteLocked(open ? 'captures' : undefined, open?.id ?? '')
  // The one asked for while its words are read (note-coming.tsx).
  const [coming, setComing] = useState<string | null>(() => (focus && !open ? focus : null))
  // A task open in Everything, in the pane Upcoming opens it in.
  const [task, setTask] = useState<TaskFull | null>(null)
  const spread = pane === 'wide' && !open && !task
  const narrowed = query.trim() ? arranged.map(([name, list]) => [name, list.filter((one) => matches(one.label, query, one.fields))] as [string, Row[]]).filter(([, list]) => list.length) : arranged
  // The older ones fold and show more on their own: an older note open in another tab, shown past "Show more" among
  // them, opened the recent ones' island of the same kind as well ("Show 1 more" was "Show fewer" back on that tab).
  const olderIsland = useIslands(`captures:${title}:older`, islandsOn(view) && (density === 'list' || density === 'compact'))
  const { groups: islanded, islands } = (olderShown ? olderIsland : island)(narrowed, query)
  // x selects, as in Linear, for an exit on many at once.
  const [chosen, setChosen] = useState<string[]>([])
  // Writing's groups: its notes read as kept things (inside-folders.tsx `fromCapture`) so Gems' own grouping serves both,
  // the panels drawn in the list, the rows in the order it draws them. Only as rows (list or compact) and unsearched.
  const ownWriting = useOwnOrder(WRITING_LIST)
  const asKept = (list: Row[]): Item[] => list.filter((one) => !one.task).map((one) => fromCapture(one as CaptureMeta) as unknown as Item)
  const keptAll = useMemo(() => asKept(kept), [kept]) // eslint-disable-line react-hooks/exhaustive-deps
  const grouping = !!writingGroups && (density === 'list' || density === 'compact') && !query.trim() && !olderShown
  const shownKept = useMemo(() => (grouping ? asKept(narrowed.flatMap(([, list]) => list)) : null), [grouping, narrowed]) // eslint-disable-line react-hooks/exhaustive-deps
  const folding = useFolding(WRITING_LIST, keptAll, (a, b) => ownWriting.compare(a.id, b.id) || b.createdAt.localeCompare(a.createdAt), ownWriting.order, shownKept,
    view.sort === 'manual', () => setChosen([]), chosen, () => undefined, undefined, undefined, undefined, undefined, !!writingGroups?.folder)
  const rowById = new Map(kept.map((one) => [one.id, one]))
  const groups: [string, Row[]][] = folding.rows ? [['', folding.rows.flatMap((one) => rowById.get(one.id) ?? [])]] : islanded
  // Counted whole, islands or not: a folded island still holds its notes.
  const counted = narrowed.reduce((sum, [, list]) => sum + list.length, 0)
  // Graph, beside the Inbox's kinds: what you have been capturing, as a map.
  const shown: Row[] = groups.flatMap(([, list]) => list)
  // The whole list, rows behind "Show N more" and in a folded island too: what ⌘A,
  // "Select all" and the open note's "6 / 147" count. A step past a group's first few shows more of it.
  const whole: Row[] = narrowed.flatMap(([, list]) => list)
  const stepTo = (to: number): void => void (whole[to] && pick(whole[to].id))
  // The Inbox emptied in front of you: its moment, not the quiet empty page.
  // Not watched while "Show dealt with too" is on: the waiting list is then not on screen, and its
  // going out of sight is not it emptying (that once played the Inbox-cleared chord).
  // Every open one, older ones too: one growing older than the Inbox's days has not been dealt with.
  const cleared = useJustCleared(title === 'Inbox' && !everything ? all.filter(keep) : [], all, !unloaded(all) && !everything)
  // With it on, only the rows shown, and only a Bin that took them all is said (no chord: nothing was dealt with).
  const binnedAll = useJustCleared(title === 'Inbox' && everything ? whole : [], all, !unloaded(all) && everything, false)
  // Spread out, a click looks at a note beside the list; Enter opens it.
  const [peek, setPeek] = useState<string | null>(null)
  // However it was opened, the open one's row shows: its island unfolded, past "Show more".
  useShowOpen(spread ? peek : coming ?? open?.id ?? task?.id, narrowed, shown, islands)
  // …and in whichever part of the Inbox it is in: opened from ⌘K, a link or a tag's page while the list beside it shows
  // the last few days, an older note's row was nowhere (the owner, 16 Dec: "notes opening but not revealing themselves";
  // 18 Dec, +owner: “Rune Sentinel” opened, no row). The part it is in is shown, once, as it opens; flipping back by
  // hand while it is open stays flipped.
  const openNow = open?.id
  const listRead = !unloaded(all)
  useEffect(() => {
    if (!windowed || !openNow || !listRead || !all.some((one) => one.id === openNow && keep(one))) return
    const inOlder = older.some((one) => one.id === openNow)
    if (inOlder !== olderShown) showOlder(inOlder, true)
  }, [openNow, listRead]) // eslint-disable-line react-hooks/exhaustive-deps
  // An earlier version, shown in place of the editor while you look back.
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  // Bumped when the words change under the editor (a version restored), so it
  // opens again on what is there now.
  const [rev, setRev] = useState(0)
  // The capture as first written, shown in place of the editor, or null.
  const [first, setFirst] = useState<unknown>(null)
  useEffect(() => setFirst(null), [open?.id])
  // Only the last pick lands: a late answer for the row before is dropped.
  const asked = useLastAsked()
  const pick = (id: string): void => {
    // Opening a note brings the list back beside it.
    if (view.pane === 'wide') setView({ ...view, pane: 'list' })
    // In Everything an id may be a task's: it opens where Upcoming opens one.
    // Read already (the press started it): opened now, not a round trip later.
    const ready = readNow<Capture>('capture', id)
    // Not read yet: its pane and name at once, never the note before under its name.
    const note = (): void => (ready ? (asked(), setComing(null), setTask(null), setOpen(ready)) : (id !== open?.id && setComing(id), asked(readFresh('capture', id, readCapture), (one) => (setComing(null), setTask(null), setOpen(one)))))
    const known = everything && taskOf(id) ? readNow<TaskFull>('task', id) : undefined
    if (known) return (asked(), setComing(null), setOpen(null), setTask(known))
    if (everything && (taskOf(id) || !all.some((one) => one.id === id)))
      return asked(readFresh('task', id, haligtree.task), (found) => (found ? (setComing(null), setOpen(null), setTask(found)) : note()))
    note()
  }
  // A row pressed: the page turns on the press, as every list's does, not once
  // the note has been read. A turn that waited for the read came after the
  // row's own click: two sounds for one open, and a click alone for a task.
  const pickRow = (id: string): void => (pageTurn(false, id), pick(id))
  const setPane = (next: typeof pane): void => {
    if (next === 'wide') {
      setPeek(open?.id ?? null)
      asked()
      setComing(null)
      setOpen(null)
    }
    if (pane === 'wide' && next === 'list' && peek) asked(window.api.captures.get(peek), setOpen)
    setView({ ...view, pane: next })
  }
  // Its words put in whole by the book (two notes joined, and that taken back): opened again from there as a note
  // opens, its pane and name with the one loader while it is read and drawn (note-coming.tsx).
  const [rereading, setRereading] = useState<string | null>(null)
  const reread = (id: string): void => {
    setRereading(id)
    void readAgain(window.api.captures.get(id), (found) => {
      setRereading((was) => (was === id ? null : was))
      if (found) setOpen((was) => (was?.id === id ? found : was))
      setRev((n) => n + 1)
    })
  }
  // Saved only over the words it was opened on: another window's never lost.
  const words = useSameWords('captures', open?.id, open?.body, (id, words, wordsBase, markdown) => window.api.captures.save(id, { words, wordsBase, markdown }), reread)
  // The open note's editor, which its board, when shown, edits in its place.
  const [editor, setEditor] = useState<Editor | null>(null)
  // Opened onto one note, the note is drawn first and the list beside it the
  // moment after, so its words are not kept waiting behind every row.
  const [listShown, setListShown] = useState(!focus)
  useEffect(() => {
    if (listShown) return
    // After the frame the note is drawn in: a frame, then the task after it.
    let frame = 0
    let after = 0
    const show = (): void => void (frame = requestAnimationFrame(() => void (after = window.setTimeout(() => startTransition(() => setListShown(true)), 0))))
    const late = editor || task ? 0 : window.setTimeout(show, 400)
    if (editor || task) show()
    return () => (clearTimeout(late), clearTimeout(after), cancelAnimationFrame(frame))
  }, [editor, task, listShown])
  const board = useBoard('captures', open?.id, editor, open?.fields)
  const boardShown = board.on && !past && first === null && !!editor && !editor.isDestroyed
  // A board needs the room: the list and the properties step aside while it
  // shows, each a click away, and come back with the note.
  const [listOut, setListOut] = useState(false)
  const [propsOut, setPropsOut] = useState(false)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setListOut(false)
    setPropsOut(false)
  }, [boardShown])
  // Split, each pane keeps its own note's name; the top bar shows the front one's.
  const inPane = usePane()
  const sayTitle = (title: string | null): void => void (keepTitle(inPane, title) && showTopTitle(title))
  // The note's name over the page, not its first heading, which the hidden note reports.
  const onBoard = useRef(false)
  onBoard.current = boardShown
  // Never a private note's: titles show in a screen share.
  const opened = all.find((one) => one.id === open?.id)
  const label = opened && !opened.private ? opened.label : null
  useEffect(() => {
    if (!boardShown) return
    sayTitle(label)
    return () => sayTitle(null)
  }, [boardShown, label])
  const [cursor, setCursor] = useListKeys(shown.length, {
    onOpen: (index) => pick(shown[index].id),
    opened: shown.findIndex((one) => one.id === (coming ?? open?.id ?? task?.id)),
    onExtend: (from, to) => picking.extend(shown[from]?.id, shown[to].id),
    // Spread out, Escape empties the search, and that is all: it never puts
    // the note away or changes the layout. ⌘[ is the way back.
    onEscape: () => query && setQuery('')
  })
  // A search cleared: the keyboard back on the one looked at, and it in view, wherever it is in the whole list.
  useEffect(() => void (!query && spread && peek && setCursor(shown.findIndex((one) => one.id === peek))), [query]) // eslint-disable-line react-hooks/exhaustive-deps
  // An exit undone: the capture open again, and the cursor on its row once the list has it back.
  const backTo = useRef<string | null>(null)
  const comeBack = (id: string): void => void ((backTo.current = id), pick(id))
  useEffect(() => {
    const at = backTo.current ? shown.findIndex((one) => one.id === backTo.current) : -1
    if (at >= 0) (setCursor(at), (backTo.current = null))
  }, [shown]) // eslint-disable-line react-hooks/exhaustive-deps
  // Back from the Bin by Undo: open again if a note was open, else the keyboard on its row.
  useCameBack(whole.map((one) => one.id), (id) => (open || task ? pick(id) : setCursor(shown.findIndex((one) => one.id === id))))
  // “Show in list” (⌥⌘L): the list brought out, a filter or search that hides the open one cleared (Undo puts it back),
  // its island opened past “Show more”, then its row scrolled to the middle and lit once.
  const showOpen = useShowInList(open?.id ?? task?.id, () => {
    const id = open?.id ?? task?.id
    const hidden = !whole.some((one) => one.id === id) && Object.values(view.filter).some((list) => list?.length)
    const was = view
    if (hidden || view.pane !== 'list') setView({ ...view, pane: 'list', ...(hidden ? { filter: {} } : {}) })
    setListOut(false)
    if (query) setQuery('')
    if (hidden) toast('Filters cleared to show it in the list', () => setView(was))
    // In the other part of the Inbox (the older ones, or the last few days): that part is shown (the owner, 28 Nov: "where
    // is the currently opened note in the list?").
    const inOlder = older.some((one) => one.id === id)
    if (windowed && id && all.some((one) => one.id === id && keep(one)) && inOlder !== olderShown) showOlder(inOlder)
    for (const [name, list] of narrowed) {
      const at = list.findIndex((one) => one.id === id)
      if (at >= 0 && islands?.[name]) islands[name].onShow(at)
    }
  })
  // ; on the row under the cursor, with nothing open: a thought written under it.
  const glossAfter = useRowGloss(shown[cursor]?.id, !open && !task && !shown[cursor]?.task)
  // ⌥↑ and ⌥↓ (or ⌥K and ⌥J) move the row under the cursor in your own order.
  // Split, only the pane in front answers keys.
  const here = useHere()
  // ⌘G groups the picked notes where they are, as Figma does (⌘K's "Group the picked notes" too); ⇧⌘G takes apart the
  // group they, or the row under the cursor, are in: Writing's groups, as Gems' (items-view.tsx).
  const groupKeys = useRef<(ungroup: boolean) => void>(() => undefined)
  groupKeys.current = (ungroup) => {
    if (!folding.rows) return
    const these = chosen.length ? chosen : shown[cursor] ? [shown[cursor].id] : []
    if (!these.length) return
    if (ungroup) folding.ungroup(these)
    else folding.groupNew(these)
  }
  useEffect(() => {
    if (!writingGroups) return
    const onGroup = (event: Event): void => void (here() && groupKeys.current(!!(event as CustomEvent<boolean>).detail))
    const onKey = (event: KeyboardEvent): void => {
      // On a note hung in an unfolded folder, or in the sidebar's List, those rows group it (inside-folders.tsx `useOwnRows`).
      if (document.activeElement?.closest('[data-folder-thing], [data-writing-list]')) return
      if (!here() || typing() || !event.metaKey || event.ctrlKey || event.altKey || event.code !== 'KeyG' || !folding.rows) return
      event.preventDefault()
      event.stopPropagation()
      groupKeys.current(event.shiftKey)
    }
    window.addEventListener('haligtree:group', onGroup)
    window.addEventListener('keydown', onKey, true)
    return () => (window.removeEventListener('haligtree:group', onGroup), window.removeEventListener('keydown', onKey, true))
  }, [writingGroups, !!folding.rows]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (!event.altKey || event.metaKey || event.ctrlKey || typing()) return
      const by = event.key === 'ArrowUp' || event.code === 'KeyK' ? -1 : event.key === 'ArrowDown' || event.code === 'KeyJ' ? 1 : 0
      const row = shown[cursor]
      if (!by || !row) return
      event.preventDefault()
      if (moveBy(shown.map((one) => one.id), row.id, by)) setCursor(cursor + by)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const lastKey = useRef('')
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      // Not a chord, nor the letter after G: G R is "go to Review", not
      // "resolve this". This listener runs before the window's G handler, so
      // it tracks the G itself.
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Shift') return
      // The key after G finishes the pair, so G G does not also eat the next key.
      const afterG = lastKey.current === 'g'
      lastKey.current = afterG ? '' : event.key.toLowerCase()
      if (afterG) return
      // Escape lets a selection go, the way Linear's does.
      // Taken first, so the list does not also close what is open.
      if (escapeLetsGo(event, chosen.length, () => (chime('off'), setChosen([])))) return
      // A menu that is open takes the keys its own lines show (row-menu.tsx), on what it was opened for: the list
      // under it stands down, or one press took the way out twice, once here and once there, and the second said no.
      if (menuOpen()) return
      // P, ↵, R and D take that way out on the row under the cursor, as the menu says: P remembers it (it stays here), ↵
      // keeps it in Writing, R is done with it, D (⌫) bins it. Shift alone is not an exit: Shift+R is half of G R typed in
      // capitals. A button or field reached with Tab keeps its own ↵.
      const held = document.activeElement
      const control = event.key === 'Enter' && held instanceof HTMLElement && held.matches('button, a[href], input, textarea, select, [role="button"], [contenteditable="true"]') && !held.closest('[data-row], [data-cursor]')
      const one = !event.shiftKey && !control && EXITS.find((e) => e.key === event.key)
      // With rows picked, the key is the selection's, never the cursor's row: every picked capture still in the Inbox
      // takes it, as from the selection's menu, with one notice that counts them and one Undo. D is ⌫: whatever is picked.
      if (one && chosen.length) {
        // Tasks alone are picked: the key is theirs (W, a week on), not this list's.
        if (!(one.status === 'promoted' ? notes : inbox).length) return
        event.preventDefault()
        return one.status === 'discarded' ? toBin(chosen) : exitPicked(one.status)
      }
      // P is a mark, the same on any note: kept in Writing too.
      const row = shown[cursor]
      if (one && row && !row.task && (row.status === 'open' || (one.status === 'promoted' && row.status === 'filed'))) {
        // Taken here, so the list's own ↵ (open) never also runs on a row being kept.
        event.preventDefault()
        return void exit(row.id, one.status)
      }
      // ↵ keeps a row still in the Inbox, so O opens it there, as the notices' “Open” does; anywhere else ↵ opens.
      if (event.key === 'o' && !event.shiftKey && shown[cursor]?.status === 'open' && !shown[cursor].task) {
        event.preventDefault()
        return pick(shown[cursor].id)
      }
      // E marks the task under the cursor done, as it does in Today.
      const doing = shown[cursor]?.task ?? (cursor < 0 ? taskOf(task?.id) : undefined)
      if (event.key === 'e' && !event.shiftKey && doing) return void (doing.status === 'open' ? tick.tickOff(doing) : chime('nope'))
      if (event.key !== 'x') return
      const capture = shown[cursor]
      if (capture) picking.toggle(capture.id)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  // Several made one task, from the bar or ⌘K: its name starts as the first one's title.
  const makeOne = (): void => {
    const ids = chosen.filter((id) => !taskOf(id))
    void oneTask(ids, all.find((capture) => capture.id === ids[0])?.label ?? '').then((made) => made && setChosen([]))
  }
  // ⌘A picks every row in the list, as Finder does, even those an island keeps out of sight; Escape lets them go.
  // ⌫ on what is picked (or the row under the cursor): to the Bin at once, with Undo.
  const binRefs = (ids: string[]): { type: string; id: string; status?: string }[] =>
    ids.map((id) => (taskOf(id) ? { type: 'task', id, status: taskOf(id)!.status } : { type: 'capture', id, status: all.find((one) => one.id === id)?.status }))
  const toBin = (ids: string[]): void => void moveToBin(binRefs(ids)).then((n) => n && setChosen([]))
  const selectAll = useSelectAll(() => whole.map((one) => one.id), chosen, setChosen, { here, onDelete: toBin, current: () => shown[cursor]?.id, titleOf: (id) => all.find((one) => one.id === id)?.label ?? taskOf(id)?.title })
  const allPicked = whole.length > 0 && whole.every((one) => chosen.includes(one.id))
  // What is picked, apart: the notes, which take a note's actions, and the tasks.
  const notes = chosen.filter((id) => !taskOf(id))
  const inbox = notes.filter((id) => all.find((one) => one.id === id)?.status === 'open')
  const picks = chosen.flatMap((id) => taskOf(id) ?? [])
  const doneEach = (): void => void doneTasks(picks.filter((one) => one.status === 'open')).then(() => setChosen([]))
  // ⌘-click, ⇧-click, ⇧↑ and ⇧↓ pick as Finder does; x is a ⌘-click on the row under the cursor.
  const picking = usePicking(shown.map((one) => one.id), chosen, setChosen)
  // A task for each one picked, made as "Make it a task" makes one.
  const makeEach = (): void => {
    const notes = chosen.flatMap((id) => {
      const capture = all.find((one) => one.id === id)
      return capture ? [{ id, title: capture.label, private: !!capture.private, capture: true as const, open: capture.status === 'open' }] : []
    })
    void makeTasks(notes).then((made) => made && setChosen([]))
  }
  // Tagged all at once, asked by name; one undo takes the tag off them again.
  const tagEach = (): void => {
    const ids = notes
    void tagCaptures(ids)
  }
  // The picked notes' date, set together with one Undo: from the bar's picker, or a day from the folded menu (noon, as the picker sets a day).
  const dateEach = (at: string | null): void => void (at && bulkUndoable(notes, { capturedAt: at }, `Dated ${num(notes.length)}`, 'noted'))
  const dayAgo = (days: number): string => dayjs().subtract(days, 'day').startOf('day').hour(12).toISOString()
  // The picked notes' less used actions: under “More…” on the bar, and rows of the line's ⋯ when it folds.
  // Every picked note still in the Inbox: not settled yet (capture-list.tsx `captureMenu`).
  const settling = inbox.length === notes.length
  const pickedMore = (
    <>
      {notes.length > 1 && <DropdownMenuItem onSelect={makeOne}><ListTodo />Make one task</DropdownMenuItem>}
      {/* Archive is for kept notes that have served their turn, never an Inbox note's way out (the owner, 19 Dec). */}
      {!settling && <DropdownMenuItem onSelect={() => void archive('captures', notes, !archived).then(() => setChosen([]))}>{archived ? <ArchiveRestore /> : <Archive />}{archived ? 'Bring back' : 'Archive'}</DropdownMenuItem>}
      {/* A tag and a gem of each quoted passage are for kept notes, as their menus have them: picked in the Inbox, a tag is typed as #tag in the words. */}
      {!settling && <DropdownMenuItem onSelect={tagEach}><Tag />Add a tag…</DropdownMenuItem>}
      {/* Only where a picked note has a quoted passage: offered on every note, it said no on most of them. */}
      {!settling && notes.some((id) => !!all.find((one) => one.id === id)?.quoted) && <DropdownMenuItem onSelect={() => void highlightsToGems(notes).then(() => setChosen([]))}><Gem />Each quoted passage a gem</DropdownMenuItem>}
      <DropdownMenuItem onSelect={() => void enqueue(notes, false)}><ListPlus />Add to the queue</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => void enqueue(notes, true)}><ListStart />Read them next</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => askBook('copy', { refs: notes.map((id) => ({ table: 'captures' as const, id })) })}><Copy />Copy to book…</DropdownMenuItem>
    </>
  )
  // Every picked capture still in the Inbox takes a way out together (a key, the selection's menu, ⌘K): one function.
  const exitPicked = (status: string): void => {
    // Remembered wherever they are kept (a mark, kept things); the ways out, only those still in the Inbox.
    const these = status === 'promoted' ? notes.filter((id) => ['open', 'filed'].includes(all.find((one) => one.id === id)?.status ?? '')) : inbox
    if (!these.length) return refuse(status === 'promoted' ? 'Nothing changed: none of the picked notes can be remembered' : 'Nothing changed: none of the picked captures is still in the Inbox')
    void exitMany(these, status).then((went) => went && setChosen([]))
  }
  useEffect(() => {
    picked.ids = chosen
    picked.inbox = inbox
    // The capture the keys are on, with none open: ⌘K offers its ways out too.
    const lit = here() && !open && !task ? shown[cursor] : undefined
    picked.lit = lit && !lit.task ? { id: lit.id, kind: lit.kind, status: lit.status } : null
    const onAsk = (): void => void (chosen.length > 1 && makeOne())
    const onExit = (event: Event): void => exitPicked((event as CustomEvent<string>).detail)
    window.addEventListener('haligtree:one-task', onAsk)
    window.addEventListener('haligtree:exit-picked', onExit)
    return () => {
      window.removeEventListener('haligtree:one-task', onAsk)
      window.removeEventListener('haligtree:exit-picked', onExit)
      picked.ids = []
      picked.inbox = []
      picked.lit = null
    }
  })
  // A capture (or every picked one, it among them) carried onto Writing or one of its folders in the sidebar (split-drop.tsx).
  useEffect(() => {
    const onDrop = (event: Event): void => {
      const { ids, folder } = (event as CustomEvent<{ ids: string[]; folder: string | null }>).detail
      const many = ids.length === 1 && chosen.includes(ids[0]) && chosen.length > 1
      void toWriting(many ? inbox : ids, folder).then((went) => went && many && setChosen([]))
    }
    window.addEventListener('haligtree:to-writing', onDrop)
    return () => window.removeEventListener('haligtree:to-writing', onDrop)
  }, [chosen, all]) // eslint-disable-line react-hooks/exhaustive-deps
  // A task's row: its tick, its day, its steps, and the task's own menu.
  // Where it came from, or what it became, said quietly in its line: a click opens it.
  const titleOf = (id: string): string => {
    const capture = all.find((one) => one.id === id)
    if (capture) return capture.private ? 'Private note' : capture.label || 'New note'
    const made = tasks.find((one) => one.id === id)
    return (made && (taskName(made.title).text || made.title)) || 'New note'
  }
  const withCue = (cue: React.ReactNode, rest: React.ReactNode): React.ReactNode => <>{cue}{rest ? <> · {rest}</> : null}</>
  const entryOf = everything ? (one: Row): ReturnType<typeof taskEntry> | undefined => {
    if (one.task) {
      const made = taskEntry(one.task, { open: () => pick(one.id), now, time: taskTime, tick, kids: tasks.filter((kid) => kid.stepOf === one.task?.id && kid.status !== 'dropped') })
      // Showing done ones too, a ticked task stays, struck and filled: it has nowhere to leave to.
      const entry = taskState === 'all' ? { ...made, leaving: false } : made
      const from = (sources.from.get(one.id) ?? []).filter((id) => all.some((capture) => capture.id === id))
      return from.length ? { ...entry, sub: withCue(<MadeCue way="from" said={fromSaid(from.length)} kin={from.map((id) => ({ id, title: titleOf(id) }))} onOpen={pick} />, entry.sub) } : entry
    }
    const became = one.status === 'resolved' ? (sources.became.get(one.id) ?? []).filter((id) => tasks.some((made) => made.id === id)) : []
    if (!became.length) return undefined
    // In place of a plain "Resolved": what it became, then who said it and where it came from, as usual.
    const rest = [one.attribution, whereFrom(one.source, one.label)].filter(Boolean).join(' · ')
    return { ...captureEntry(one, pick), sub: withCue(<MadeCue way="became" said={becameSaid(became.length)} kin={became.map((id) => ({ id, title: titleOf(id) }))} onOpen={pick} />, rest) }
  } : undefined
  // Opening one, or putting it away, is a step Back returns from.
  useOpened(open?.id ?? task?.id, focus, pick, () => (asked(), setComing(null), setOpen(null), setTask(null)), { shown: shown.map((one) => one.id), kind: task ? 'task' : 'capture' })
  // The ones either side, read ahead for the stepper's ↓ and ↑.
  useEffect(() => {
    const at = whole.findIndex((one) => one.id === open?.id)
    if (at >= 0) readAhead('capture', [whole[at - 1], whole[at + 1]].filter((one) => one && !one.task).map((one) => one.id))
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // A note opened: a page turned, as a book is (a quick run down the list turns only one).
  useEffect(() => void (open?.id && pageShown(open.id)), [open?.id])
  // The open capture as the list last saw it, so its status follows an exit.
  // Until the list is read, the note's own read stands in: sent here for one note, it never waits for the list.
  const listedOpen = all.find((capture) => capture.id === open?.id)
  // One out of the list is read on its own, live: hidden until a later day (a letter to future you, "@1y"), so it
  // still opens from the Calendar or a link and its details show the day it comes back; or made a moment ago (quick
  // capture, another window), so it opens from ⌘K or a notice before the list has heard of it.
  const hiddenOpen = useLive(() => (open && !listedOpen && !unloaded(all) ? window.api.captures.get(open.id) : Promise.resolve(null)), null as Capture | null, [open?.id, !listedOpen && !unloaded(all)])
  const meta = listedOpen ?? (unloaded(all) ? open ?? undefined : hiddenOpen?.id === open?.id ? hiddenOpen : undefined)
  // A note kept in Writing (filed) is written there: the quiet room, the folder it was written from in its margin, and
  // who it names beside it, as a page of Writing had them before every note was one kind (18 Dec).
  const writingNote = meta?.status === 'filed'
  // A note kept in Writing with a title of its own shows it over its words, as a page of Writing always did; named by
  // its first line it shows none until “Give it a title”. Cleared, the first line names it again.
  const titled = !!meta && isTitled(meta)
  const [titling, setTitling] = useState(false)
  useEffect(() => setTitling(false), [open?.id])
  const room = useWritingRoom(writingNote ? editor : null)
  useWritingSound(editor, room.on)
  const [named, setNamed] = useState<string[]>([])
  const naming = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(naming.current), [])
  const readNames = (instance: Editor | null, wait = 600): void => {
    clearTimeout(naming.current)
    if (!writingNote || !instance || instance.isDestroyed) return
    naming.current = setTimeout(() => setNamed((was) => {
      const next = instance.isDestroyed ? was : namesIn(instance.state.doc, meta?.attribution)
      return next.join('\n') === was.join('\n') ? was : next
    }), wait)
  }
  useEffect(() => readNames(editor, 0), [editor, writingNote]) // eslint-disable-line react-hooks/exhaustive-deps
  // Sent here for one note: the list comes in whole beside it once drawn (Page's `apart`).
  const sent = !!focus && (coming ?? open?.id) === focus
  // Your own order too: drawn before it is read, a list in Custom order showed newest first for a frame.
  const listUnread = unloaded(all) || ownUnread || (everything && (unloaded(tasks) || !sources.ready))
  // What is around a note's words (who links to it, a thought on it) comes the frame after them.
  const later = useAfterFirstPaint()

  // The open capture dealt with, by any way in (its details, the chip over it, ⌘K, a right-click, a key, another
  // window): on to the next one, as mail does, rather than left on what is gone. Told by its status leaving the Inbox,
  // not by each way out (⌘K's "Make it a task" left it open, "Resolved", 17 Nov). Where it sat is kept while it is
  // listed: once it has left the list, the next one is in its place.
  const sat = useRef<{ id: string; at: number } | null>(null)
  const openAt = shown.findIndex((one) => one.id === open?.id)
  if (open && openAt >= 0) sat.current = { id: open.id, at: openAt }
  const status = meta?.id === open?.id ? meta?.status : undefined
  // Or moved out of this list by any way (a folder, ⇧⌘M, the place chip, a drag onto the sidebar): the pane follows the
  // list, as Mail's and Notes' do, rather than stay on a note no longer in it, still labelled "Inbox" (the owner, 28 Nov:
  // "ive just moved the open note to a folder called 'app ideas' its still open?").
  // Read by the list's own rule, not by which part (recent or older) is on show: switching parts leaves it be.
  const belongs = !!listedOpen && keep(listedOpen)
  const was = useRef<{ id?: string; status?: string; belongs?: boolean }>({})
  useEffect(() => {
    const before = was.current
    was.current = { id: open?.id, status, belongs }
    // Another note already asked for (⌘K, a link, a notice's “Open”, Back): the pane is on its way there. The step that
    // asks may also switch "Show dealt with too" off, so the note still open seems to leave the list in the same
    // moment, and moving on from it here undid the open just asked for: a fresh note from ⌘K, with a dealt-with note
    // open in Everything, landed on the Inbox with nothing open (3 Dec).
    if (focus && focus !== open?.id) return
    const left =!!open && before.id === open.id && !!before.belongs && !belongs && !unloaded(all)
    if (!open || before.id !== open.id || (!left && (before.status !== 'open' || !status || status === 'open'))) return
    const next = openAt >= 0 ? shown[openAt + 1] ?? shown[openAt - 1]
      : sat.current?.id === open.id ? shown[sat.current.at] ?? shown[sat.current.at - 1] : undefined
    // The next note comes in once what moved the open one away is drawn, never in the same frame: run at once, a row let
    // go on a folder took the old note's editor down and the next one's up before the drop could show, one 400 ms task
    // with the card still in the hand (19 Dec trace, keep-walk's carry 1). It is the page's own next step, so it waits.
    if (next && next.id !== open.id) startTransition(() => pick(next.id))
    else startTransition(() => setOpen(null))
  }, [open?.id, status, belongs]) // eslint-disable-line react-hooks/exhaustive-deps

  // A row's right-click menu: one builder for one note and for several picked (capture-list.tsx `captureMenu`).
  const rowMenu = (capture: CaptureMeta): RowItem[] => {
      const on = actsOn(capture.id, chosen)
      const rows = on.flatMap((id) => all.find((one) => one.id === id) ?? [])
      // Where each is kept: "Take out of Thesis", as a gem's menu has it (inside-folders.tsx `placeLines`), read from the
      // notes' own folders. With Writing's groups on, only the group lines come after (items-view.tsx `useFolding` `menu`,
      // `groupsOnly`): its own place lines read the gems' folders, and gave Duplicate and links twice with no "Take out".
      const keep = placeLines(rows.map((one) => ({ type: 'capture' as const, id: one.id })), folderOfNote, everyFolder)
      const madeTasks = on.flatMap((id) => taskOf(id) ?? [])
      const waiting = madeTasks.filter((one) => one.status === 'open')
      const lines = captureMenu(rows, {
        onPick: pickRow,
        after: () => setChosen([]),
        keep,
        pick: { picked: chosen.includes(capture.id), all: allPicked, toggle: () => picking.toggle(capture.id), selectAll, clear: () => (chime('off'), setChosen([])) },
        also: madeTasks.length ? { rows: [
          waiting.length > 0 && { label: waiting.length === 1 ? 'Mark the task done' : `Mark ${num(waiting.length)} tasks done`, keys: 'E', run: doneEach },
          ...manyTaskItems(madeTasks.map((one) => one.id), { mixed: true, after: () => setChosen([]) }),
          'separator'
        ], refs: madeTasks.map((one) => ({ type: 'task', id: one.id, status: one.status })) } : undefined
      })
    // Writing's group lines after the rest, as Gems' rows have them (items-view.tsx `useFolding` `menu`).
    return folding.rows ? [...lines, 'separator', ...folding.menu(on, true)] : lines
  }
  // What stands beside the open note: the list, its rail, or nothing. The note's pane glides only when this changes. Left
  // to measure itself on every change under it, it read the whole window's layout before each one was drawn (Motion's
  // snapshot), the next note opening on a drop included: some 100 ms forced in the let-go's frame (19 Dec trace).
  const besideNote = beside && (open || coming) ? 'none' : open && (boardShown ? !listOut : pane === 'rail') ? 'rail' : 'list'
  return (
    // The list and the note open beside it come in together, once both are read (lib/reads-in.tsx): never the note, then the list.
    <ReadsIn className="contents">
      {/* Folded to a rail: by you, or by a board that needs the room. */}
      {/* Opened from the sidebar's tree, a note takes the whole page as a page there does: a saved link opened with its
          folder's list beside it, a page in the next folder without (the owner, 15 Dec: "why it is that clicking some
          notes, shows another side bar but others dont?"). */}
      {beside && (open || coming) ? null : open && (boardShown ? !listOut : pane === 'rail') ? (
        <NoteRail entries={shown.map((one) => entryOf?.(one) ?? captureEntry(one, pick))} cursor={cursor} selected={open.id} onPick={pickRow} onShow={() => (boardShown ? setListOut(true) : setPane('list'))} />
      ) : (
      <Page aside={!!open || !!task || !!coming}
        // Its count and Display come with the list: for Everything, with its tasks and which captures became them too.
        waiting={listUnread || !listShown}
        apart={sent}
        title={title}
        // What the Inbox holds, waiting only or dealt with too: a filter, so at the line's left, always in the same place, away from Go through and the views on the right.
        lead={inboxPage && !chosen.length ? (
          <Tip label={everything ? 'Every note and task, dealt with or not. Off: only what waits' : 'What you have dealt with too (kept as permanent notes, made gems or tasks), and every task'}>
            <label data-sorted-too className="-ml-2 flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-control whitespace-nowrap text-foreground/85 hover:bg-accent/60">
              <Switch checked={everything} onCheckedChange={(on) => (setChosen([]), setSortedToo(on))} aria-label={DEALT_TOO} />
              {/* Its words only while the list has the page's width: beside a note (or one looked at, spread out) the switch alone. */}
              {!open && !task ? DEALT_TOO : <span className="sr-only">{DEALT_TOO}</span>}
            </label>
          </Tip>
        ) : chosen.length ? undefined : given_lead ?? (archived && !kept.length && !unloaded(all) ? (
          // Nothing archived yet: the line still opens on the left, as the Bin's count does, never only its buttons far right.
          <span className="whitespace-nowrap">Nothing archived yet</span>
        ) : undefined)}
        // The Inbox is a place to set things down, never a queue with a number on it.
        // What is picked always shows: the buttons may fold into ⋯ in a narrow window, the count never does.
        count={chosen.length || (title === 'Inbox' ? undefined : counted)}
        search={!chosen.length && <ListSearch fold="always" value={query} onChange={(words) => (setQuery(words), setCursor(-1))} onDone={() => setCursor(0)} placeholder={`Search in ${title}`} />}
        main={inboxPage && toSort.length > 0 && !chosen.length ? (
          // Imported notes still to sort wait here, in the Inbox, with the one pass through them (one-at-a-time.tsx `sorting`).
          <Act variant="outline" icon={Inbox} label={`${num(toSort.length)} to sort`} tip="Go through every imported note not yet sorted: keep, tag or bin each" data-sort-all={toSort.length} onSelect={() => setSorting(toSort)}>
            {`${num(toSort.length)} to sort`}
          </Act>
        ) : newNote && !chosen.length ? (
          <NewButton data-new-writing="note" className="@max-[36rem]/line:w-7 @max-[36rem]/line:px-0" onClick={newNote}>
            {/* Words where the line has room; beside a note (a line under 36rem) the icon, its name in the tip and to a screen reader. */}
            <span className="@max-[36rem]/line:sr-only">New note</span>
          </NewButton>
        ) : undefined}
        // One toolbar in every state (qa/list-toolbar-steady.mjs): the tools always behind the one ⋯, never moved onto the line or off it.
        tools={chosen.length ? undefined : (
          <>
            {cloneElement(display, { middle: title === 'Inbox'
              ? <GoThrough compact />
              : menu })}
            {/* The Inbox as a map is the Map, turned to “Inbox only” (cut list #113): one map, never a second. */}
            {title === 'Inbox' && kept.length > 0 && !!onOpen && (
              <Act label="See on the Map" tip="The Map, showing only what is still in your Inbox" icon={Waypoints} group="graph"
                onSelect={() => void haligtree.settings().then((now) => haligtree.setSettings({ mapLook: { ...lookOf(now.mapLook as Partial<MapLook> | undefined), inbox: true } })).then(() => (chime('open'), onOpen('view', 'map')))} />
            )}
          </>
        )}
        unit={chosen.length ? ['selected', 'selected'] : writingGroups ? (['note', 'notes'].map((word) => (folders ? `${word}, ${plural(folders, 'folder')}` : word)) as [string, string]) : undefined}
        actions={
          chosen.length ? (
            <span className="flex items-center gap-1">
              {/* What is done most stays in the line; the rest wait under “More”, so the line fits beside an open note. */}
              {/* Tasks picked: done together, with one Undo. */}
              {picks.some((one) => one.status === 'open') && (
                <Act variant="secondary" icon={CircleCheck} words label={picks.length === 1 ? 'Mark it done' : `Mark ${num(picks.filter((one) => one.status === 'open').length)} done`} tip="Every picked task, done" keys="E" onSelect={doneEach}>
                  {picks.length === 1 ? 'Mark it done' : `Mark ${num(picks.filter((one) => one.status === 'open').length)} done`}
                </Act>
              )}
              {notes.length > 0 && (
                <Act variant={picks.length ? 'ghost' : 'secondary'} icon={ListTodo} label={notes.length === 1 ? 'Make it a task' : `Make ${num(notes.length)} tasks`} tip="A task for each, linked to its note" onSelect={makeEach}>
                  {notes.length === 1 ? 'Make it a task' : `Make ${num(notes.length)} tasks`}
                </Act>
              )}
              {/* No “Done with it”: an Inbox note is kept or let go to the Bin (the owner, 19 Dec: "if something does not
                  make it past inbox ... its being discarded"). */}
              <Act icon={Trash2} label="Move to the Bin" tip={`Into the Bin, where ${chosen.length === 1 ? 'it' : 'they'} can come back`} keys="⌫" onSelect={() => toBin(chosen)} />
              {/* A note's actions take the notes picked; the tasks among them are left as they are. */}
              {notes.length > 0 && (
              <>
              <MenuRows group="more">{pickedMore}</MenuRows>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="default">More…</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">{pickedMore}</DropdownMenuContent>
              </DropdownMenu>
              </>
              )}
              {notes.length > 0 && <DatePicker value={null} placeholder="Date…" className="text-xs" onChange={dateEach} />}
              {/* The date's own picker sits by its button: folded, the days it is most often set to. */}
              {notes.length > 0 && (
                <MenuRows group="more">
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger><CalendarDays />Date</DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-44">
                      <DropdownMenuItem onSelect={() => dateEach(dayAgo(0))}>Today</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => dateEach(dayAgo(1))}>Yesterday</DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                </MenuRows>
              )}
              {!allPicked && <Act group="select" icon={ListChecks} label="Select all" tip={everything ? 'Everything on show' : 'Every note on show'} keys="⌘A" onSelect={selectAll}>Select all</Act>}
              <Act group="select" icon={X} words={false} label="Clear the selection" keys="Esc" onSelect={() => (chime('off'), setChosen([]))} />
            </span>
          ) : (
            // Only beside a note, or spread with one set aside: a list on its own has nothing to spread.
            <PaneButtons pane={spread ? 'wide' : 'list'} onPane={setPane} open={(!!open && !boardShown) || !!task} back={spread && !!peek} />
          )
        }
      >
        {/* Old captures put away on their own this morning: said here, with Undo. */}
        {title === 'Inbox' && <PutAwayLine onSee={() => window.api.openInHome('view', 'archived')} />}
        {title === 'Inbox' && <TagsMovedLine />}
        {/* Old captures to tidy and deciding day: quick capture only catches, so they wait here. */}
        {title === 'Inbox' && <InboxLines held={kept.length} />}
        {/* Going through the older ones: said on top, with the way back. */}
        {olderShown && <OlderLine days={days} older={older.length} shown onFlip={() => showOlder(false)} />}
        {everything ? (
          // What to see: tasks, notes, quotes… (several at once), and for tasks, to do or done.
          <div data-everything-filter className="list-words flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 pb-2">
            {/* The kinds on their own line (wrapping when they must), which tasks show on the Task chip itself: nothing cut in half. */}
            <div className="list-out w-full empty:hidden">{chips}</div>
            {taskChoice && (
              // A box with a border, first on its line: on the box edge with the kind chips and the islands, its words
              // inside it on the ink edge (it stood on the ink edge, 8px in from every other box on the page).
              <span data-task-choice style={{ marginLeft: 'calc(var(--list-edge) - var(--list-ink))' }} className={`flex h-6 shrink-0 items-center rounded-full border pl-2.5 text-xs transition-[border-color,color] duration-80 ${CHIP_QUIET}`}>
                <TASK_KIND.icon className="mr-1.5 size-3.5" style={{ color: TASK_KIND.tint }} />Tasks{taskChoice}
              </span>
            )}
            {/* Under them, what it does to the captures among them, as a box to tick: never one more kind. */}
            {madeAny && !(kinds.length === 1 && kinds[0] === 'task') && <MadeChip on={showMade} hidden={madeHidden} onChange={(on) => (setMadeShown(on), setChosen([]))} />}
            <SnoozedChip />
          </div>
        ) : (
          <div data-kind-chips className="list-words pt-4 pb-2 empty:hidden">{said}{/* The chips are boxes (a border each): on the box edge with the islands under them; the words above on the ink edge. */}<div className="list-out empty:hidden">{chips}</div></div>
        )}
        {/* Everything waits for its tasks and for which captures became them: drawn before, the made ones show, then hide, and the box above pops in. */}
        {everything && (unloaded(tasks) || !sources.ready) ? null : (islands ? groups.length : shown.length) ? (!listShown ? null : <div data-keeps={keepsSaid} className="contents">
          <CaptureList groups={groups} islands={folding.rows ? undefined : islands} density={density} selected={spread ? peek ?? undefined : coming ?? open?.id ?? task?.id} cursor={cursor} onCursor={setCursor} chosen={chosen}
            onPick={pickRow}
            picking={picking} entryOf={entryOf}
            // Writing's groups as panels, each row the note's own, with its own menu (items-view.tsx `useFolding` `folds`).
            folds={folding.rows ? { ...folding.folds((item) => (rowById.get(item.id) ? rowMenu(rowById.get(item.id) as CaptureMeta) : []), (item) => {
              const row = rowById.get(item.id) as CaptureMeta
              const entry = entryOf?.(row) ?? captureEntry(row, pickRow)
              return { ...entry, menu: rowMenu(row) }
            }), onNewNote: pickRow } : undefined}
            // One builder for one note and for several picked (capture-list.tsx `captureMenu`): right-clicked among several
            // picked, the same islands and lines speak for all of them. Tasks among them: done together, with their day,
            // priority and tags as one task's menu has them, at the head; the Bin takes them too.
            menu={rowMenu}
            // A drag reorders in your own order, and in the list's own first sort (the Inbox's Newest), where it switches to
            // your own order with Undo, as ⌥↑ does. In a sort you chose (Name, Untouched) it refuses: a drag in a folder
            // sorted that way drew the carried row over its neighbours and the line over the chips (the owner, 29 Nov,
            // item 223). Refused, the row is still carried to a folder, the Bin and the split (split-drop.tsx).
            onMove={reorders ? (id, target, after) => move(kept.map((one) => one.id), id, target, after) : undefined} after={glossAfter} className={spread ? 'list-edge my-3' : 'list-edge my-2'} /></div>
        ) : unloaded(all) ? null : examples.length ? (
          <Example tryIt={archived ? 'right-click any note and choose “Archive”. It is kept here, out of sight, never in the Bin.' : writingTop ? `press “New note” above and write. It stays here, or in a folder you make for it.${awayHere ? ' Yours are in the Archive, nothing lost: bring any back from there.' : ''}` : `press ⌘. in any app, write a thought, and send it with ⌘↵. ${LIFECYCLE}`}>
            <CaptureList groups={[['', examples]]} density={density} cursor={-1} onPick={() => undefined} className="list-edge my-2" />
          </Example>
        ) : everything && (unloaded(tasks) || !shown.length) && !query.trim() ? (unloaded(tasks) ? null : (() => {
          // Each filter's own empty page: what it would hold, and how to get some.
          const other = Object.entries(view.filter).some(([key, list]) => key !== 'kind' && list?.length)
          const said = emptyFor(kinds, taskState, other, madeHidden)
          // Emptied into the Bin, it says so with its Undo as it does with "Show dealt with too" off: the same emptied
          // Inbox said a bare "Nothing else here" with it on and "Nothing waiting" with it off (13 Dec, read in a test's frames).
          // A row can leave without its own status saying "discarded" here (a task's row is the task, not a capture of
          // `all`): the move to the Bin that took every one of them says it as well.
          const took = lastBinned()
          if (title === 'Inbox' && binnedAll && (binnedAll.how === 'binned' || (!!took && binnedAll.left.every((id) => took.ids.includes(id))))) return <Rest seed="inbox"><InboxBinned left={binnedAll.left} /></Rest>
          return <Rest seed="inbox"><Empty title={said.title}>{said.body}</Empty></Rest>
        })()) : kept.length ? (query.trim() ? <NoMatch typed={query} what="No title here" /> : (
          <Empty found title="Nothing matches">The filters hide everything here. Clear them with the × above, or press F to change them.</Empty>
        )) : archived ? (
          <Empty title="Nothing archived">
            {'Archive keeps a note out of sight, not in the Bin. Right-click any note, or ⌘K, to archive it; it waits here.'}
          </Empty>
        ) : (
          <Rest seed="inbox">
            {/* A new install has nothing that could have left yet. */}
            {title === 'Inbox' && cleared?.how === 'binned' ? (
              <InboxBinned left={cleared.left} />
            ) : title === 'Inbox' && cleared ? (
              <InboxZero onReview={() => window.api.openInHome('view', 'review', ':today')} onRead={() => readQueue(0)} />
            ) : title === 'Inbox' ? (
              older.length ? (
              <Empty title={`Nothing from the last ${days === 1 ? 'day' : `${days} days`}`}>
                {'Every newer capture has been dealt with. The older ones wait below, for when you want them.'}
              </Empty>
              ) :
              <Empty title={all.length ? 'Nothing waiting' : 'Your Inbox'}>
                {all.length ? <><strong>Written down, a thought can leave your head.</strong> Every capture has been dealt with. ⌘. catches the next one, from anywhere.</> : 'Press ⌘. in any app, write the thought, and send it with ⌘↵. It waits here until you come back to it.'}
              </Empty>
            ) : (
              <Empty title="Nothing here yet">
                {'Press ⌘. in any app to catch a thought. It shows here once it is sent.'}
              </Empty>
            )}
          </Rest>
        )}
        {/* The older open captures, out of the list but never out of reach: one line at its end. */}
        {windowed && !olderShown && older.length > 0 && <OlderLine days={days} older={older.length} onFlip={() => showOlder(true)} />}
      </Page>
      )}
      {sorting && <OneAtATime items={sorting.map((id) => ({ type: 'capture', id }))} sorting onClose={() => setSorting(null)} />}
      {task && <ShowInListContext.Provider value={showOpen}><TaskDetail key={task.id} task={task} onClose={() => setTask(null)} onOpen={onOpen}
        top={<Stepper at={whole.findIndex((one) => one.id === task.id)} total={whole.length} onStep={stepTo} />} /></ShowInListContext.Provider>}
      {coming && coming !== open?.id ? <NoteComing id={coming} title={all.find((one) => one.id === coming)?.label} /> : open && rereading === open.id ? <NoteComing id={open.id} title={meta?.label} /> : open && meta?.kind === 'question' ? (
        // A question opens where it is clicked, its own page drawn there (its clues, how it ends): the kind decides how a
        // page is drawn, never which section it opens in (nothing moves between tabs).
        <ShowInListContext.Provider value={showOpen}><Apart type="capture" id={open.id} title={meta.label} hidden={!!meta.private}
          onBack={() => window.api.captures.get(open.id).then((found) => found && (setOpen(found), setRev((n) => n + 1)))}>
          <QuestionHere id={open.id} title={meta.label} onOpen={onOpen}
            top={<Stepper turns at={whole.findIndex((one) => one.id === open.id)} total={whole.length} onStep={stepTo} />} />
        </Apart></ShowInListContext.Provider>
      ) : open && meta ? (
        // Opened in a window of its own, its place says so (lib/apart.tsx),
        // and only that window's editor saves it; back, it is read afresh.
        <ShowInListContext.Provider value={showOpen}><Apart type="capture" id={open.id} title={meta.label} hidden={!!meta.private}
          onBack={() => window.api.captures.get(open.id).then((found) => found && (setOpen(found), setRev((n) => n + 1)))}>
        {/* Slides to where the list leaves it room, when the list folds or comes back (and only then: `besideNote`). */}
        <motion.div layout={still() ? false : 'position'} layoutDependency={besideNote} transition={spring.slow} data-open={open.id} className="note-pane flex min-w-0 flex-[1.4] flex-col overflow-y-auto [--mf-padding:1rem_3.25rem] [--mf-foot-left:2.75rem] [--mf-foot-right:2.75rem] @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[40rem]/page:[--mf-padding:1rem_4.75rem] @[40rem]/page:[--mf-foot-left:4.25rem] @[40rem]/page:[--mf-foot-right:4.25rem] @[56rem]/page:border-l [&>*:first-child]:min-h-[16rem] [&>*:first-child]:shrink-0 @[40rem]/page:[&>*:first-child]:min-h-0 @[40rem]/page:[&>*:first-child]:shrink">
          {/* A board stands as tall as the window, even above the properties in a narrow one. */}
          <div data-voice={meta.kind === 'todo' ? undefined : voiceOf({ gem: !!meta.rememberedAt, kind: meta.kind, attribution: meta.attribution, medium: meta.medium, label: meta.label, location: fieldOf(meta.fields, 'location') })} data-voice-edge {...room.room} className={`flex min-h-0 min-w-0 flex-1 flex-col pt-6 ${boardShown ? '!min-h-full' : ''}`}>
            {/* What you first caught, kept from the first edit on: read it
                beside what it has become, never lost to an edit. One click
                into the dots, so the row stays quiet. */}
            <NoteHeader table="captures" id={open.id} onShow={(body, key) => setPast(body === null ? null : { body, key: key ?? '' })}
              board={board} details={!boardShown} size={past ? undefined : <NoteSize editor={editor} body={open.body} />}
              onRestored={() => void window.api.captures.get(open.id).then((found) => {
                setOpen(found)
                setRev((n) => n + 1)
              })}
              left={<ReadsIn apart reading={listUnread} className="contents" data-apart="stepper">{whole.some((one) => one.id === open.id) || listUnread
                ? <Stepper turns at={whole.findIndex((one) => one.id === open.id)} total={whole.length} onStep={stepTo} />
                // Not among the rows beside it (edited, so gone from the older ones; filtered out): said in place of "1 / 23".
                : <button type="button" data-not-listed className="cursor-pointer text-meta text-(--mf-muted-strong) hover:text-foreground" onClick={() => (chime('tap'), showOpen.run())}>Not in this list · <span className="text-foreground underline decoration-foreground/30 underline-offset-2">Show it</span></button>}</ReadsIn>}
              place={<CapturePlace capture={meta} onBack={comeBack} />}
              edited={meta.editedAt} captured={meta.capturedAt}
              {...captureHead(meta)}
              pinned={!!meta.pinnedAt} onPin={() => pin('captures', meta.id, !meta.pinnedAt)} copyKey={noteLinkText(meta.id, meta.label)}
              menu={[
                open.original ? { label: 'See the original', hint: 'As it was first written', run: () => (chime('rewind'), setFirst(open.original)) } : null,
                // Proofread in its “Writing tools”, as every note's “…” has it: never a line of its own beside them. A note
                // in Writing has the quiet room too, and checking as you write.
                ...(writingNote && !boardShown ? [{ label: room.on ? 'Leave the quiet room' : 'Quiet room', keys: '⇧⌘↵', run: room.toggle }] : []),
                ...(writingNote && !titled && !titling ? [{ label: 'Give it a title', run: () => setTitling(true) }] : []),
                { label: 'Writing tools', items: writerMenu(editor, (text) => toast(text, undefined, 'info'), writingNote) },
                ...(boardShown ? [
                  'separator' as const,
                  { label: listOut ? 'Hide the list' : 'Show the list', run: () => (chime('tap'), setListOut(!listOut)) },
                  { label: propsOut ? 'Hide properties' : 'Show properties', run: () => (chime('tap'), setPropsOut(!propsOut)) },
                  'separator' as const
                ] : []),
                ...captureDots(meta, placeLines([{ type: 'capture', id: meta.id }], folderOfNote, everyFolder))
              ]}
              tools={boardShown ? <span ref={setTools} className="contents" /> : undefined}
              looking={first !== null ? (
                <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                  As first written
                  {/* Put back, not just looked at: the words now kept for the undo. */}
                  <Tip label="Make these the note's words again; Undo brings back how it reads now">
                    <Button data-restore-first variant="ghost" size="sm" className="text-foreground" onClick={() => void window.api.captures.get(open.id).then(async (now) => {
                      if (!now) return
                      const reload = (): Promise<void> => window.api.captures.get(open.id).then((found) => void (found && (setOpen(found), setRev((n) => n + 1))))
                      await window.api.captures.save(open.id, { body: first })
                      chime('rewind')
                      setFirst(null)
                      await reload()
                      quietly(guarded([{ type: 'capture', id: open.id }], () => void window.api.captures.save(open.id, { body: now.body }).then(() => (chime('undo'), reload()))))
                    })}>Restore this version</Button>
                  </Tip>
                  <Tip label="Back to how it reads now">
                    {/* Read again, so the editor opens on its words now and never saves older ones over them. */}
                    <Button variant="ghost" size="icon-sm" aria-label="Back to now" onClick={() => void window.api.captures.get(open.id).then((found) => {
                      chime('fold')
                      setOpen(found)
                      setFirst(null)
                    })}><X className="size-3.5" /></Button>
                  </Tip>
                </span>
              ) : undefined} />
            {room.on && <RoomFoot editor={editor} title={meta.label} id={open.id} proof />}
            {/* Over its words: the event it is for, a word's dictionary entry, why a note made by a link is empty. */}
            <CaptureLead capture={meta} onOpen={onOpen} />
            {(titled || titling) && <PageTitle meta={meta} titled={titled} titling={titling} board={boardShown} onLeave={() => setTitling(false)} />}
            {past ? (
              <HaligtreeEditor
                key={`past-${open.id}-${past.key}`}
                defaultContent={(past.body as JSONContent | string | null) ?? ''}
                kind="preview"
              />
            ) : first !== null ? (
              <HaligtreeEditor
                key={`first-${open.id}`}
                defaultContent={(first as JSONContent | string | null) ?? ''}
                kind="preview"
              />
            ) : (
            <div className={boardShown ? 'hidden' : 'contents'}>
            <HaligtreeEditor
              key={`${open.id}-${rev}`}
              kind="note"
              {...notePowers({ table: 'captures', id: open.id, titled: writingNote, locked: openLocked, kind: meta.kind, fields: meta.fields, text: meta.label, body: open.body, created: meta.capturedAt, updated: meta.editedAt, origin: { captureId: open.id, from: open.id }, cites: { who: meta.attribution, where: meta.medium }, onOpen: (type, id) => onOpen?.(type, id) })}
              caretOnOpen
              // The bar names the note as its tab does (its own title, a vault note's, before its first line).
              onTitleOut={(line) => !onBoard.current && sayTitle(line && (label || line))}
              defaultContent={(open.body as JSONContent | string | null) ?? ''}
              onOpenNote={(link, heading) => follow(link, (type, id) => (type === 'capture' ? pick(id) : onOpen?.(type, id)), heading)}
              after={<ReadsIn apart reading={!later}>
                {/* What sits under the words (its source, what links here) comes in whole, once its reads are in: a part arriving a beat late moved the foot from the page's bottom up under the words. */}
                <CaptureAfter capture={meta} body={open.body} />
                <NoteFoot id={open.id} editor={editor} related={later} onOpen={(type, id) => (type === 'capture' ? pick(id) : onOpen?.(type, id))} />
              </ReadsIn>}
              onReady={(ready) => (words.ready(ready), setEditor(ready))}
              onChange={(next) => (words.save(next), readNames(editor))}
              foot={(editor) => <SessionFooter editor={editor} note={`capture-${open.id}`} whole={false} />}
            />
            {/* Proofread when asked from the note's menu in the Inbox; a note kept in Writing is checked as you write, as a
                page of Writing always was. */}
            <Proofread editor={editor} ask={!writingNote} />
            </div>
            )}
            {boardShown && <Board key={`${open.id}-${rev}`} editor={editor} id={open.id} tools={tools} />}
            {/* A thought on it, pinned under the page, its earlier ones a click away. */}
            {/* From the first frame: its height is the same whatever it holds, and coming a frame late it pushed the page up. */}
            <ThoughtDock id={open.id} hidden={boardShown} />
          </div>
          {/* Written from a folder: what it keeps beside the note to quote from, while its details are put away. */}
          {writingNote && !boardShown && <FolderMargin beside id={open.id} editor={() => editor} />}
          {(!boardShown || propsOut) && <CaptureProps capture={meta} onOpen={onOpen} fold={!boardShown} onBack={comeBack}
            margin={writingNote ? <><Marginalia id={open.id} names={named} editor={() => editor} /><FolderMargin id={open.id} editor={() => editor} /></> : undefined} />}
        </motion.div>
        </Apart></ShowInListContext.Provider>
      ) : null}
    </ReadsIn>
  )
}

/** A note kept in Writing with a title of its own: shown over its words, as a page of Writing always was. */
export const isTitled = (meta: CaptureMeta): boolean => meta.status === 'filed' && !!meta.named && !!meta.title.trim() && meta.title.trim() !== 'Untitled'

/**
 * Its own title, as a page of Writing showed it, in its page and in a window of its own: wraps as a heading does, so a
 * long title is never cut off at the edge; Enter ends it. Over a board, on the board's own left edge, not the reading
 * column's. Cleared, the first line names the note again.
 */
export function PageTitle({ meta, titled, titling, board = false, onLeave }: { meta: CaptureMeta; titled: boolean; titling: boolean; board?: boolean; onLeave: () => void }): React.JSX.Element {
  return (
    <div className={`${board ? 'px-3 @[40rem]/page:px-6' : 'note-column'} mb-2 shrink-0`}>
      <PlainField
        line
        data-page-title
        label="Title"
        className="block w-full font-heading text-title font-semibold tracking-[-0.018em] text-balance"
        value={titled ? meta.title : ''}
        onKey={(event) => event.key === 'Escape' && (event.preventDefault(), (event.target as HTMLElement).blur())}
        autoFocus={titling}
        placeholder={meta.label || 'New note'}
        onLeave={onLeave}
        onSave={(title) => void (title !== (titled ? meta.title : '') && window.api.captures.save(meta.id, { title }))}
      />
    </div>
  )
}

/** A capture's head, wherever its page is drawn (the Inbox, a window of its own, over the page): a word's entry, a source. */
export const captureHead = (meta: CaptureMeta): Pick<React.ComponentProps<typeof NoteHeader>, 'source' | 'word' | 'stage'> => ({
  stage: stageOf(meta),
  source: { who: meta.attribution, where: meta.medium, year: fieldOf(meta.fields, 'year') },
  word: meta.kind === 'word' ? { ...headword(splitTags(meta.label).text, meta.meaning), phonetic: fieldOf(meta.fields, 'phonetic') || undefined, part: fieldOf(meta.fields, 'part') || undefined } : undefined
})

/**
 * Over a capture's words, wherever its page is drawn: the event a meeting note or a link is for, a word's dictionary entry
 * (when that look is on), and why a note a link just made is empty. One part, so a window of its own and the page over the
 * main one never leave them out (the review, 17 Dec: a word opened in a window had no “Keep asking”, a meeting note
 * no line for its event).
 */
export function CaptureLead({ capture: meta, onOpen }: { capture: CaptureMeta; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  // “Dictionary entry”, chosen in its "…" › Look, kept with the note: shown wherever it is open, quick capture's box too.
  const looks = usePageLooks('captures', meta.id)
  const word = captureHead(meta).word
  return (
    <>
      {looks.entry && word && <DictionaryEntry {...word} />}
      {/* A meeting note says which event it is for, on its own line over its words. */}
      <EventSource id={meta.id} onOpen={onOpen} />
      {/* Made just now by a link to a name found nowhere: why it is empty, said over its words while it is new. */}
      {madeByLink(meta.id) && (
        <p data-chrome data-made-by-link className="note-column mt-3 mb-1 text-body text-foreground">
          <strong className="font-semibold">A new note:</strong> {madeByLink(meta.id)}
        </p>
      )}
    </>
  )
}

/**
 * Under a capture's words, before its foot, wherever its page is drawn: a quote signed with who said it, its source,
 * the thoughts on the page it came from, a link's topic. One part for every place (the review, 17 Dec: a quote in a
 * window of its own had no line saying who said it).
 */
export function CaptureAfter({ capture: meta, body }: { capture: CaptureMeta; body: unknown }): React.JSX.Element {
  const inPane = usePane()
  return (
    <>
      {/* A quote signed at its foot: who said it, in a pen's hand. */}
      {meta.kind === 'quote' && meta.attribution && (
        <div data-chrome className="page-narrow mx-auto mt-1 w-full px-[4.5rem] text-control text-muted-foreground">
          {/* Shown, so it can be put right: a click opens the details on who said it. */}
          <Tip label="Change who said it">
            <button type="button" data-signed className="rounded-md px-2 text-left transition-colors hover:bg-accent" onClick={(event) => {
              const page = event.currentTarget.closest('.note-pane')
              showDetails(true, inPane)
              // Opened, and its group unfolded if folded shut, then the caret in it.
              // Shown as a link to their page while it is filled: turned into its field first.
              focusField(() => sourceField(page, 'source', '[data-note-source]'))
            }}>
              <Signed who={meta.attribution} where={meta.medium} year={fieldOf(meta.fields, 'year')} className="private-text" />
            </button>
          </Tip>
        </div>
      )}
      {meta.kind !== 'todo' && <SourceFoot page={meta.kind === 'link' ? null : pageIn(meta.pageUrl, meta.windowTitle)} who={meta.attribution} where={meta.medium} quote={meta.kind === 'quote'} gem={!!meta.rememberedAt} cite={{ table: 'captures', id: meta.id, fields: meta.fields }} body={body} />}
      {/* Named after its page: offered, in place, to be named after its topic. */}
      <PageThoughts id={meta.id} />
      {meta.kind === 'link' && <div data-chrome className="page-narrow mx-auto mt-1 w-full px-[4.5rem]"><TopicName id={meta.id} /></div>}
    </>
  )
}

/**
 * The Inbox's line for its older open captures: at the list's end, how many
 * and since when, with “Go through them” to list those alone; while they are
 * listed, on top, with the way back to the recent ones.
 */
/** The step's tab while the Inbox lists its older captures alone. */
const OLDER = 'older'
/** The recent ones asked for over an older note sent here ("Back to the last … days" with it open). */
const RECENT = 'recent'

function OlderLine({ days, older, shown = false, onFlip }: { days: number; older: number; shown?: boolean; onFlip: () => void }): React.JSX.Element {
  const since = dayjs().subtract(days, 'day').format('D MMMM')
  const link = 'font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60'
  return (
    <p data-inbox-older={shown ? 'shown' : 'line'} className={`mx-5 flex min-h-8 items-center text-body text-(--mf-muted-strong) ${shown ? 'mt-2 rounded-lg bg-foreground/[0.045] px-3 py-2' : 'mt-1 mb-6'}`}>
      <span className="min-w-0">
        {shown
          ? <><strong className="font-semibold text-foreground">{older === 1 ? '1 older capture' : `${num(older)} older captures`}</strong>, from before {since}.{' '}</>
          : <>{older === 1 ? '1 older capture' : `${num(older)} older captures`}, from before {since}{' · '}</>}
        <button type="button" className={link} onClick={onFlip}>{shown ? `Back to the last ${days === 1 ? 'day' : `${days} days`}` : 'Go through them'}</button>
      </span>
    </p>
  )
}

/**
 * The Inbox's ways through it, in one button: Tidy and Decide when there is
 * something for them (never with a count of what is left). Nothing for
 * either, no button. The same button on the Inbox page and in quick capture's Inbox tab.
 */
export function GoThrough({ compact, className = '' }: { compact: boolean; className?: string }): React.JSX.Element | null {
  const waiting = useLive(haligtree.passWaiting, { tidy: 0, decide: 0 })
  const settings = useLive(haligtree.settings, null as Settings | null)
  const today = settings?.weeklyReview !== false && dayjs().day() === settings?.weeklyDay
  if (!waiting.tidy && !waiting.decide) return null
  const ways = (
    <>
      {waiting.tidy > 0 && <DropdownMenuItem onSelect={() => openPass('tidy')}><Tag />Tidy recent captures</DropdownMenuItem>}
      {waiting.decide > 0 && <DropdownMenuItem onSelect={() => openPass('decide')}><Scale />{today ? 'Decide what to keep: today is deciding day' : `Decide what to keep (its day is ${decideDay(settings)})`}</DropdownMenuItem>}
    </>
  )
  return (
    <>
    {/* Folded behind the line's ⋯: the same ways, one row each, under “Go through” only when there are two (never a submenu of one row). */}
    <MenuRows group="go">{waiting.tidy > 0 && waiting.decide > 0 ? <DropdownMenuSub><DropdownMenuSubTrigger><BookOpen />Go through</DropdownMenuSubTrigger><DropdownMenuSubContent className="w-64">{ways}</DropdownMenuSubContent></DropdownMenuSub> : ways}</MenuRows>
    <DropdownMenu modal={false}>
      <Tip label={today && waiting.decide ? 'Today is deciding day' : 'Go through them: tag them so they are easy to find (Tidy), or choose what to keep (Decide)'}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size={compact ? 'icon' : 'default'} aria-label="Go through…" className={`${today && waiting.decide ? 'text-[var(--tt-color-text-purple)]' : ''} ${className}`}>
            <AliveIcon icon={BookIcon} size={14} />{!compact && ' Go through…'}
          </Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-64">{ways}</DropdownMenuContent>
    </DropdownMenu>
    </>
  )
}

/** A capture's row menu in its note's dots, less what the row over it already shows: opening, the star, the link; and hiding it, which its details have. */
// The row's menu, the same lines (Hide until… opening beside it). The header says Pin and Copy link itself.
// `keep`: where it is kept ("Take out of Thesis", inside-folders.tsx `placeLines`), as its row's menu has it.
export const captureDots = (capture: CaptureMeta, keep: RowItem[] = []): (MenuItem | { label: string; items: RowItem[] })[] =>
  // Its islands laid out as runs of lines between rules, their submenus (“Hide until…”) kept as submenus; the note's “…”
  // groups them again by name (note-extras.tsx).
  captureMenu(capture, { keep }).flatMap((item): RowItem[] => (item && item !== 'separator' && 'island' in item ? ['separator', ...item.rows] : [item])).flatMap((item): (MenuItem | { label: string; items: RowItem[] })[] => (item && item !== 'separator' && 'items' in item ? [item] : flatMenu([item])))

/** The Inbox as the sidebar lists it: its mark and its colour. */
const INBOX = SECTIONS.find((one) => one.id === 'inbox')!

/**
 * Where an open capture is, and where it can go, on the capture itself: “Inbox” beside its place in the list, which
 * opens the same ways out its details list under “Where it goes” (one list, capture-list.tsx), Writing's folders
 * beside “Keep as a permanent note”. One that has left the Inbox says where it went, with the way back.
 */
export function CapturePlace({ capture, onBack }: { capture: Pick<CaptureMeta, 'id' | 'kind' | 'status' | 'keptIn'> & Partial<Pick<CaptureMeta, 'archivedAt' | 'label'>>; onBack?: (id: string) => void }): React.JSX.Element {
  const folders = useGroups('writing')
  // Kept in a folder: the chip names it, read live, so a note open in its own tab or window says where it went at once.
  const allFolders = useFolders()
  const folderOf = useCaptureFolderOf()[capture.id]
  const keptIn = folderOf ? allFolders.find((one) => one.id === folderOf) : undefined
  // Archived, it is in the Archive whatever it was before: the chip says so, and offers only its way back and the Bin.
  const archived = !!capture.archivedAt && capture.status !== 'discarded'
  const inInbox = capture.status === 'open' && !keptIn && !archived
  const Status = archived ? Archive : STATUS_ICON[capture.status as keyof typeof STATUS_ICON] ?? STATUS_ICON.open
  // Each line its name alone, as its menus have it (capture-list.tsx `captureMenu`).
  const ways = captureWays(capture, { onBack, folders }).map(({ hint: _, ...way }) => way)
  // What it can become, a rule, then the ways to be done with it; the menu puts the Bin last itself.
  const done = ways.findIndex((way) => way.id === 'resolved')
  return (
    <>
      <PlaceChip
        label={archived ? 'Archive' : keptIn ? keptIn.name : inInbox ? 'Inbox' : statusSaid(capture.status, capture.keptIn)}
        // The Inbox's own mark and colour, as the sidebar draws its row; a folder's, as the sidebar draws it.
        icon={archived ? <Status aria-hidden className="size-3.5 shrink-0" /> : keptIn ? <FolderIcon folder={keptIn} /> : inInbox ? <INBOX.icon aria-hidden className="size-3.5 shrink-0" style={{ color: `var(--tt-color-text-${INBOX.tint})` }} /> : <Status aria-hidden className="size-3.5 shrink-0" />}
        tip={inInbox ? 'Where it goes' : 'Where it went'}
        items={[{ heading: inInbox ? 'Where it goes' : 'Where it went' }, ...(done > 0 ? [...ways.slice(0, done), 'separator' as const, ...ways.slice(done)] : ways)]} />
    </>
  )
}

/** Status and the exits, then what the capture is, then where it came from. */
export function CaptureProps({ capture, onOpen, className, fold, onBack, margin }: { capture: CaptureMeta; onOpen?: (type: string, id: string) => void; className?: string; /** Beside the open note: put away until asked for. */ fold?: boolean; /** That way out undone: back on it. */ onBack?: (id: string) => void
  /** A note in Writing: who it names, and what the folder it was written from keeps, under its properties. */ margin?: React.ReactNode }): React.JSX.Element {
  const Status = STATUS_ICON[capture.status as keyof typeof STATUS_ICON] ?? STATUS_ICON.open
  // Kept in a folder, it says which (its 'filed' status says nothing on screen), read live as the chip above reads it.
  const folderOf = useCaptureFolderOf()[capture.id]
  const keptIn = useFolders().find((one) => one.id === folderOf)
  // Whichever window shows these, ⌘K there acts on this capture.
  useOpenNote({ table: 'captures', type: 'capture', id: capture.id, kind: capture.kind, archived: !!capture.archivedAt, status: capture.status })
  // Its lineage, its map and the notes like it come the frame after the note's words.
  const later = useAfterFirstPaint()
  // A PDF its words link into: its book's map, with this note lit among the others from it. Asked for by
  // itself: the whole note was read back for it after every save (33 ms of main's thread for a long one).
  const pdfOfNote = useLive(() => window.api.haligtree<ReturnType<typeof pdfIn>>('notes:pdf', capture.id), null as ReturnType<typeof pdfIn>, [capture.id])
  const [who, setWho] = useState(capture.attribution ?? '')
  const [where, setWhere] = useState(capture.medium ?? '')
  // Saved as typed, as before: a quote's who, emptied, waits for the blur to ask, never saved blank by a retype.
  const saveWho = (value: string): void => {
    setWho(value)
    if (capture.kind === 'quote' && !value.trim() && capture.attribution?.trim()) return
    void haligtree.setCapture(capture.id, 'attribution', value.trim() || null)
  }
  const saveWhere = (value: string): void => {
    setWhere(value)
    void haligtree.setCapture(capture.id, 'medium', value.trim() || null)
  }
  // Each source row is a link until its pencil turns it into its field; Enter leaves it, Esc puts back what it held.
  const [editWho, setEditWho] = useState(false)
  const [editWhere, setEditWhere] = useState(false)
  const before = useRef('')
  const leaveOnKeys = (revert: () => void) => (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') return void event.currentTarget.blur()
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    revert()
    event.currentTarget.blur()
  }
  useEffect(() => {
    setWho(capture.attribution ?? '')
    setWhere(capture.medium ?? '')
  }, [capture.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Its ways out, from the one list every surface draws them from (capture-list.tsx).
  const ways = captureWays(capture, { onBack })
  const inInbox = capture.status === 'open' && !capture.archivedAt

  return (
    <Props className={className} fold={fold}>
      {/* Beside its page, the note's properties head its details, as Linear's issues have them. */}
      {fold && <PropertyStrip panel table="captures" id={capture.id} kind={capture.kind} fields={capture.fields} text={capture.label} created={capture.capturedAt} updated={capture.editedAt} cited={!!capture.medium?.trim()} />}
      {margin}
      {/* Where it can go, open to see; where it is now is the island's own state, at its heading's end, never a row
          among the things to press. Folded by hand, it stays folded. */}
      <Island compact name="Status" filled title="Where it goes"
        actions={<span data-where-now className="flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground"><Status aria-hidden className="size-3.5 shrink-0" /><Rolling text={inInbox ? 'In the Inbox' : capture.archivedAt && capture.status !== 'discarded' ? 'In the Archive' : statusSaid(capture.status, capture.keptIn) || (keptIn ? `In ${keptIn.name}` : 'In a folder')} /></span>}>
        {ways.map((way) => (
          <Fragment key={way.id}>
            {/* The same thought caught twice: found by its words, not a number. Before the Bin, which is last. */}
            {way.id === 'discarded' && inInbox && <MergeInto capture={capture} />}
            <Prop icon={menuIcon(way.label)} alive={way.id === 'discarded' ? TrashIcon : undefined} tint={way.tint} tip={way.hint} named={way.label} onClick={way.run}>
              <span data-way={way.id} data-to-writing-prop={way.id === 'writing' ? '' : undefined}>{way.label}</span>
            </Prop>
          </Fragment>
        ))}
      </Island>

      <Island compact title="Kind">
        <CaptureKindPicker flat value={capture.kind as CaptureType} onChange={(kind) => void changeKind('captures', capture.id, capture.kind, kind)} />
      </Island>
      <KindFields table="captures" id={capture.id} kind={capture.kind} onOpen={onOpen} />
      <Aliases table="captures" id={capture.id} />

      {capture.status !== 'discarded' && <ShowAgain kind="capture" one={capture} />}
      <Island compact name="Surfacing" title={<Term>Surfacing</Term>}>
        {/* Private and Favorites are for kept notes: in the Inbox, private shows only to be taken off, and Favorites not at all (its menu says why). */}
        {(!inInbox || !!capture.private) && (
          <Prop icon={capture.private ? EyeOff : Eye} active={!!capture.private} onClick={() => void haligtree.setPrivate('captures', capture.id, !capture.private)}>
            {capture.private ? 'Private' : 'Not private'}
          </Prop>
        )}
        {!inInbox && (
          <Prop icon={Pin} active={!!capture.pinnedAt} onClick={() => pin('captures', capture.id, !capture.pinnedAt)}>
            {capture.pinnedAt ? 'In Favorites' : 'Add to Favorites'}
          </Prop>
        )}
        <RemindMe table="captures" id={capture.id} at={capture.remindAt} inbox={inInbox} />
        {/* Out of sight, apart from the exits: whatever became of it, once kept, it can be put away. Not from the Inbox:
            Archive is for kept notes that have served their turn (the owner, 19 Dec). One archived before shows its way back. */}
        {(!inInbox || !!capture.archivedAt) && <Prop icon={capture.archivedAt ? ArchiveRestore : Archive} active={!!capture.archivedAt} onClick={capture.archivedAt ? bringBackLine('captures', capture.id, capture.label).run : () => void archive('captures', [capture.id], true)} tip={capture.archivedAt ? 'Back where it came from' : 'Kept, out of sight'}>
          {capture.archivedAt ? 'Bring back' : 'Archive'}
        </Prop>}
      </Island>

      {/* Who and where as links, each opening its page (a PDF at its page, ⌥ beside); the pencil on hover turns one into its field. */}
      <Island compact title="Where it came from" filled={!!(capture.attribution?.trim() || capture.medium?.trim() || pdfOfNote)}>
        <SourceRow icon={Quote} name="source" editing={editWho} setEditing={(on) => ((before.current = who), setEditWho(on))}
          label={capture.attribution?.trim() ?? ''} tip="Open their page in Sources"
          open={() => (chime('page'), openSource('attribution', capture.attribution ?? ''))}>
          <Remembered key={`a${capture.id}`} field="attribution" value={who} data-note-source autoFocus={editWho} placeholder={ASKS[capture.kind as CaptureType]?.who ?? 'Who'}
            className="min-w-0 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground"
            onKeyDown={leaveOnKeys(() => saveWho(before.current))}
            onChange={saveWho} onBlur={() => {
            setEditWho(false)
            if (capture.kind === 'quote' && !who.trim() && capture.attribution?.trim()) askClearWho(capture.attribution.trim(), () => haligtree.setCapture(capture.id, 'attribution', null), () => setWho(capture.attribution ?? ''))
          }} />
        </SourceRow>
        <SourceRow icon={BookOpen} name="where" editing={editWhere} setEditing={(on) => ((before.current = where), setEditWhere(on))}
          label={pdfOfNote ? `${bookOf(capture.medium) || pdfOfNote.name.replace(/\.pdf$/i, '')}, p. ${pdfOfNote.page}` : capture.medium?.trim() ?? ''}
          tip={pdfOfNote ? `Open it at p. ${pdfOfNote.page}. ⌥-click opens it beside this` : 'Open its page in Sources'}
          peek={pdfOfNote ?? undefined}
          open={(aside) => (chime('page'), pdfOfNote ? openPdf(pdfOfNote.src, pdfOfNote.name, pdfOfNote.page, pdfOfNote.mark, aside) : openSource('medium', capture.medium ?? ''))}>
          <Remembered key={`m${capture.id}`} field="medium" value={where} data-note-where autoFocus={editWhere} placeholder={ASKS[capture.kind as CaptureType]?.where ?? 'Where'}
            className="min-w-0 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground"
            onKeyDown={leaveOnKeys(() => saveWhere(before.current))}
            onChange={saveWhere} onBlur={() => setEditWhere(false)} />
        </SourceRow>
      </Island>
      {/* What it means to you, dated: a capture takes glosses as a gem does. */}
      <GlossTimeline id={capture.id} />
      {later && <Lineage id={capture.id} onOpen={onOpen} />}
      {later && <LocalGraph id={capture.id} title={capture.label} onOpen={onOpen} />}
      {later && pdfOfNote && <SameBook pdf={pdfOfNote} here={capture.id} title={capture.medium?.trim() || undefined} />}
      {later && <SimilarNotes id={capture.id} onOpen={onOpen} />}
      <Island compact title="Details">
        {/* Each value with a quiet word for what it is: a bare "Mac" or "7 Oct" left you guessing. */}
        <Prop icon={Hash}><Lead>Its number</Lead>{captureKey(capture.number)}</Prop>
        {capture.device && <Prop icon={Laptop}><Lead>Caught on</Lead>{capture.device}</Prop>}
        {capture.weather && <Prop icon={CloudSun}><Lead>Weather then</Lead>{capture.weather}</Prop>}
        {/* Time to write it: here and in the quick capture, one line; a note written in one go keeps its "Took". */}
        <WritingSpent id={capture.id} took={capture.elapsedMs ?? 0} fallback={capture.elapsedMs ? <Prop icon={Timer}><Lead>Took</Lead>{capture.elapsedMs < 60000 ? `${Math.round(capture.elapsedMs / 1000)} sec` : hoursSaid(capture.elapsedMs / 60000)} to write</Prop> : null} />
        {capture.source && <Prop icon={FileText}><Lead>Came from</Lead>{capture.source.replace(/\.md$/, '')}{capture.windowTitle ? `: ${quoted(capture.windowTitle, 60)}` : ''}</Prop>}
        {/* The page quick capture was opened over, its address opened in the browser. */}
        {capture.pageUrl && <Prop icon={Link} onClick={() => (chime('page'), void window.open(capture.pageUrl!))}><Lead>Page</Lead><span className="truncate">{readable(capture.pageUrl)}</span></Prop>}
        {/* The words you had picked there, with Settings' “Keep the words you had picked” on; whole in its tip. */}
        {capture.pickedText && <Prop icon={TextSelect} tip={clip(capture.pickedText, 400)}><Lead>You had picked</Lead><span data-picked-text className="truncate">{quoted(capture.pickedText, 80)}</span></Prop>}
        {/* Editable, because a system you can catch up on beats one you
            cannot fall behind in: a note from last Tuesday can say so. */}
        <DatePicker key={capture.id} value={capture.capturedAt} lead="Caught" className="w-full" onChange={(at) => at && void haligtree.setCapture(capture.id, 'capturedAt', at)} />
        <Prop icon={Download} onClick={() => void saveAttachments([{ table: 'captures', id: capture.id }])}>Save its pictures and files…</Prop>
      </Island>
    </Props>
  )
}

/** When a capture was last touched, the way rot counts it: an import is new here for thirty days. */
const touched = (one: CaptureMeta): string => {
  const at = one.editedAt ?? one.capturedAt
  const imported = one.importedAt ? dayjs(one.importedAt).add(30, 'day').toISOString() : ''
  return imported > at ? imported : at
}

/**
 * Filter, sort and group for a list of captures, with the Display menu that
 * sets them: the same in the main window and the prompt. `name` keeps each
 * list's choice apart.
 */
export function useCaptureDisplay(name: string, all: CaptureMeta[], filter?: View['filter'], archived = false, nested = false, kindChips = true, tiles = false): {
  groups: [string, CaptureMeta[]][]
  display: React.JSX.Element
  /** The filters set, as chips over the list, and the kinds a click away. */
  chips: React.JSX.Element | null
  density: Density
  view: View
  setView: (view: View) => void
  /** Drop a row before or after another, in your own order. */
  move: (ids: string[], id: string, target: string, after: boolean) => void
  /** One step up or down in your own order, from the keyboard; false at an end. */
  moveBy: (shown: string[], id: string, by: number) => boolean
  /** Whether a drag reorders: in your own order, or in the list's own first sort (from which it switches to yours). */
  reorders: boolean
  /** The groups as the list draws them: as islands, only the rows that show (islands.tsx). Applied last, after any other narrowing. */
  island: <T>(groups: [string, T[]][]) => { groups: [string, T[]][]; islands?: Record<string, IslandState> }
  /** Your own order not read yet: the list waits for it. */
  ownUnread: boolean
} {
  // Archived opens in its folders: each Inbox put away by “Start fresh…” is one, by its day.
  // Every list by date, the Inbox too, the way Pages lists: Today, Previous 7 days, Previous 30 days, then each year. Any other is a choice in Display.
  // Inside a folder, no date headings: a folder's notes read the same opened as unfolded under it (the owner, 26 Nov:
  // the same folder's pages under "Previous 7 days" in one place and bare in another broke continuity).
  const first = 'newest'
  const [view, setView] = useView(name, { sort: first, group: archived ? 'folder' : nested ? 'none' : 'date', filter })
  // Archived ones only on the Archive page, never in a list, whatever Display says.
  const showArchived = archived
  const kept = all.filter((one) => !!one.archivedAt === showArchived)
  const own = useOwnOrder(name)
  // Moving a row is choosing your own order: the list switches to it.
  // Gives back the way to undo that, when it did switch.
  const mine = (): (() => void) | undefined => {
    if (view.sort === 'manual') return undefined
    const was = view
    setView({ ...view, sort: 'manual' })
    return () => setView(was)
  }
  const move = (ids: string[], id: string, target: string, after: boolean): void => {
    const unsort = mine()
    // From another sort, the order you see is the one the move starts from.
    own.move(ids, id, target, after, false, view.sort !== 'manual' ? groups.flatMap(([, list]) => list.map((one) => one.id)) : undefined, unsort)
  }
  const moveBy = (shown: string[], id: string, by: number): boolean => {
    const target = shown[shown.indexOf(id) + by]
    if (!target) return false
    const unsort = mine()
    own.move(kept.map((one) => one.id), id, target, by > 0, true, view.sort !== 'manual' ? shown : undefined, unsort)
    return true
  }
  // Everything holds tasks too: each facet speaks for its own sort of row, and lets the other through.
  const isTask = (one: CaptureMeta): boolean => one.kind === 'task'
  const statuses = [...new Set(kept.filter((one) => !isTask(one)).map((one) => one.status))]
  // A list no task ever reaches (the Inbox: a task leaves it for Tasks) has no Task chip, whatever was picked before.
  // The other chips are built from what the status picked lets through: the Inbox keeps the captures that left it
  // (for its Status chip), and a chip built from those (Task, a tag only they carry) always showed "0 shown".
  const picked = view.filter.status?.filter((one) => statuses.includes(one)) ?? []
  const reach = picked.length ? kept.filter((one) => isTask(one) || picked.includes(one.status)) : kept
  const withTasks = reach.some(isTask) || reach.some((one) => one.kind === 'todo')
  const progress = [...new Set(reach.flatMap((one) => [fieldOf(one.fields, 'status') ?? fieldOf(one.fields, 'state')].filter((v): v is string => !!v)))].sort()
  const stars = [...new Set(reach.map((one) => Number(fieldOf(one.fields, 'rating'))).filter((n) => n >= 1 && n <= 5))].sort((a, b) => b - a)
  const facets: Facet<CaptureMeta>[] = [
    // Whether it has taken an exit: offered when the list holds more than one,
    // so handled and discarded captures can be reached where it is all held.
    // Always, where the list starts filtered by status (quick capture's Inbox):
    // with every capture handled, a missing facet showed them all again.
    ...(statuses.length > 1 || filter?.status ? [{ key: 'status', label: 'Status', options: ['open', 'promoted', 'resolved', 'discarded'].filter((one) => statuses.includes(one) || filter?.status?.includes(one)).map((id) => ({ id, label: statusSaid(id), icon: STATUS_ICON[id as keyof typeof STATUS_ICON] })), test: (one: CaptureMeta, status: string) => isTask(one) || one.status === status }] : []),
    // Tasks and the tasks caught in quick capture are one chip, "Task": two chips of one name would be a riddle.
    // In the one order, Note first (kindRank): with tasks among them, the tasks' chip stands where Task does.
    // The Inbox's folds already part it by kind (1 Dec: "what exactly do the toggle filter options do of substance"):
    // no Kind chips there and no Kind filter, so nothing hides a fold's rows behind the folds' backs.
    // "To read" stands beside Link, a chip of the same row: the links not yet opened, in the browser or the reader
    // (main/link-opens.ts); opening one takes it off (the owner, 19 Dec: a link is a note holding the link).
    ...(kindChips ? [{ key: 'kind', label: 'Kind', options: CAPTURE_TYPES.flatMap((type) => (withTasks && type.id === 'todo' ? [TASK_KIND] : reach.some((one) => one.kind === type.id) ? [{ id: type.id, label: type.label, icon: type.icon, tint: type.tint }, ...(type.id === 'link' && reach.some((one) => one.toRead) ? [{ id: TO_READ, label: 'To read', icon: BookOpen, tint: type.tint }] : [])] : [])) as Choice[], test: (one: CaptureMeta, kind: string) => (kind === TO_READ ? !!one.toRead : one.kind === kind || (withTasks && kind === 'task' && one.kind === 'todo')) }] : []),
    // A Word is a lookup: asked until its answer is written. Offered once there is one.
    ...(reach.some((one) => one.lookup) ? [{ key: 'lookup', label: 'Meaning', options: [{ id: 'asked', label: 'No meaning yet' }, { id: 'answered', label: 'Written' }], test: (one: CaptureMeta, state: string) => one.lookup === state }] : []),
    { key: 'when', label: 'Captured', options: AGES, test: (one, when) => inAge(one.capturedAt, when) },
    { key: 'tag', label: 'Tag', options: [...new Set(reach.flatMap((one) => splitTags(one.label, one.tagLine).tags))].sort().map((tag) => ({ id: tag, label: `#${tag}`, icon: Tag, tint: tagTint(tag) })), test: (one, tag) => splitTags(one.label, one.tagLine).tags.includes(tag) },
    { key: 'from', label: 'Came from', options: [{ id: 'typed', label: 'Typed here' }, { id: 'imported', label: 'Imported' }], test: (one, from) => (one.source ? 'imported' : 'typed') === from },
    { key: 'who', label: 'Who said it', options: [{ id: 'mine', label: 'My words' }, { id: 'theirs', label: 'Someone else' }], test: (one, who) => (one.attribution ? 'theirs' : 'mine') === who },
    // Properties a kind or a tag asks for: where you are with it, and its stars.
    ...(progress.length ? [{ key: 'progress', label: 'Progress', options: progress.map((id) => ({ id, label: id })), test: (one: CaptureMeta, value: string) => (fieldOf(one.fields, 'status') ?? fieldOf(one.fields, 'state')) === value }] : []),
    ...(stars.length ? [{ key: 'rating', label: 'Rating', options: stars.map((n) => ({ id: String(n), label: '★'.repeat(n) })), test: (one: CaptureMeta, value: string) => fieldOf(one.fields, 'rating') === value }] : []),
    { key: 'flags', label: 'Marked', options: [{ id: 'pinned', label: 'Favorites' }, { id: 'private', label: 'Private' }], test: (one, flag) => (flag === 'pinned' ? !!one.pinnedAt : !!one.private) }
  ]
  const kindsHere = new Set(kept.map((one) => one.kind)).size
  // Words read by their headword (a "Word: meaning" title files under its word).
  const word = (one: CaptureMeta): string => (one.kind === 'word' ? headword(splitTags(one.label).text).word : one.label)
  const books = new Set(kept.map((one) => one.kind === 'word' && one.medium).filter(Boolean)).size
  const rated = kept.some((one) => fieldOf(one.fields, 'rating'))
  const sources = new Set(kept.map((one) => !!one.source)).size
  // Only words here: they may be grouped by first letter.
  const wordsOnly = kept.length > 0 && kept.every((one) => one.kind === 'word')
  // Any property in use is a way to sort (lib/property-sorts.ts).
  const byProp = propertySorts(kept, (a, b) => b.capturedAt.localeCompare(a.capturedAt))
  const groups = arrange(kept, view, facets, {
    ...byProp.compare,
    newest: (a, b) => cameAt(b).localeCompare(cameAt(a)),
    // Newest turned round ('first': a kept 'oldest' is read as Longest unchanged, display.tsx useView).
    first: (a, b) => cameAt(a).localeCompare(cameAt(b)),
    changed: (a, b) => (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt),
    untouched: (a, b) => touched(a).localeCompare(touched(b)),
    name: (a, b) => word(a).localeCompare(word(b), undefined, { sensitivity: 'base' }),
    kind: (a, b) => byKind(a.kind, b.kind) || b.capturedAt.localeCompare(a.capturedAt),
    rating: (a, b) => Number(fieldOf(b.fields, 'rating') ?? 0) - Number(fieldOf(a.fields, 'rating') ?? 0) || b.capturedAt.localeCompare(a.capturedAt),
    manual: (a, b) => own.compare(a.id, b.id) || b.capturedAt.localeCompare(a.capturedAt)
  }, {
    kind: (one) => (isTask(one) || one.kind === 'todo' ? 'Tasks' : CAPTURE_TYPES.find((type) => type.id === one.kind)?.many ?? 'Notes'),
    date: (one) => period(cameAt(one)),
    source: (one) => (isTask(one) ? 'Tasks' : one.source ? whereFrom(one.source) || 'Vault' : 'Typed here'),
    folder: (one) => one.folder ?? 'Archived',
    letter: (one) => letterOf(word(one)),
    book: (one) => (one.kind === 'word' && one.medium) || 'Not from a book'
  })
  const density = view.density ?? (tiles ? 'small' : 'list')
  const display = (
    <Display
      view={view}
      onChange={setView}
      facets={facets}
      items={kept}
      defaults={filter ?? {}}
      sorts={[{ id: 'newest', label: 'Newest', reverse: { id: 'first', label: 'Oldest' } }, { id: 'changed', label: 'Recently changed', reverse: { id: 'untouched', label: 'Longest unchanged' } }, { id: 'name', label: 'A to Z' }, ...(kindsHere > 1 ? [{ id: 'kind', label: 'Kind' }] : []), ...(rated ? [{ id: 'rating', label: 'Rating' }] : []), ...byProp.choices, { id: 'manual', label: 'Custom order' }]}
      groups={[...(kindsHere > 1 ? [{ id: 'kind', label: 'Kind' }] : []), { id: 'none', label: 'None' }, { id: 'date', label: 'Date' }, ...(wordsOnly ? [{ id: 'letter', label: 'First letter' }] : []), ...(books ? [{ id: 'book', label: 'Book looked up in' }] : []), ...(sources > 1 ? [{ id: 'source', label: 'Came from' }] : []), ...(showArchived ? [{ id: 'folder', label: 'Folder' }] : [])]}
      density={density}
      onDensity={(next) => setView({ ...view, density: next })}
    />
  )
  const chips = <FilterChips view={view} onChange={setView} facets={facets} defaults={filter ?? {}} quick={kindChips ? 'kind' : ''} wrap />
  // Rows only: tiles keep their plain headings.
  const island = useIslands(name, islandsOn(view) && (density === 'list' || density === 'compact'))
  return { groups, display, chips, density, view, setView, move, moveBy, island, ownUnread: unloaded(own.order), reorders: view.sort === 'manual' || view.sort === first }
}

/**
 * When a note came into the list: when it was caught, or, back from hiding or from its reminder (an Inbox note's
 * reminder brings it back here, never to Favorites: main haligtree.ts 'remind'), the day it came back, read as that day's
 * end so it stands at the top of the day it came back on, above what was caught that day.
 */
const cameAt = (one: CaptureMeta): string => {
  if (!one.snoozedUntil || one.snoozedUntil > dayKey()) return one.capturedAt
  const back = dayjs(one.snoozedUntil).endOf('day').toISOString()
  return back > one.capturedAt ? back : one.capturedAt
}

/** The Kind chip for the links not yet opened (main/link-opens.ts), beside Link. */
const TO_READ = 'toread'

/** A quiet lead-in naming what a detail is, before the detail itself. */
const Lead = ({ children }: { children: React.ReactNode }): React.JSX.Element => <span className="mr-1.5 text-muted-foreground">{children}</span>

/**
 * A tag or a date put on many captures at once, with an undo that puts each
 * back as it was: the tag list it had, its own date, its privacy. The words stay.
 */
async function bulkUndoable(ids: string[], change: { tag?: string; capturedAt?: string }, said: string, cue: 'tag' | 'noted'): Promise<void> {
  const before = (await Promise.all(ids.map((id) => window.api.captures.get(id)))).flatMap((one) => (one ? [one] : []))
  await haligtree.bulk(ids, change)
  chime(cue)
  toast(said, () => void Promise.all(before.map((one) => {
    const kept = tagsKept(one.fields)
    return Promise.all([
      change.tag ? notes.setField('captures', one.id, TAGS_KEY, kept.length ? kept : null) : undefined,
      change.capturedAt ? haligtree.bulk([one.id], { capturedAt: one.capturedAt }) : undefined,
      change.tag && !one.private ? haligtree.setPrivate('captures', one.id, false, true) : undefined
    ])
  })))
}

/** A question opened in Writing: its own page (questions-view.tsx QuestionDetail), read as Questions reads it. */
function QuestionHere({ id, title, onOpen, top }: { id: string; title: string; onOpen?: (type: string, id: string) => void; top?: React.ReactNode }): React.JSX.Element {
  const item = useLive(() => haligtree.item(id), null as KeptWhole | null, [id], ['capture', 'item'], `question-here:${id}`)
  return item && isNote(item) ? <QuestionDetail key={id} item={item} onOpen={onOpen} top={top} /> : <NoteComing id={id} title={title} />
}
