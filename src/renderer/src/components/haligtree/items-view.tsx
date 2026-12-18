import { PlainField } from './presets'
import { QuestionTabs, QuestionsSaid, type Asked } from './questions-view'
import { askFolder, keepIn, pathOf, useFolderOf, useFolders, type Folder, type FolderKind } from '@/lib/folders'
import { newFolderHere } from './side-folder-section'
import { BlankPanel, cardPerNumber } from './blank-panel'
import { BLANK, addBlank, clozeNumbers, listItemCount, typedAsGaps } from '@/lib/blanks'
import { ContextField } from './context-field'
import { behindOf } from '@/lib/answer-picture'
import { notePowers } from './note-powers'
import { hoverNote } from './note-preview'
import { PropertyStrip } from './property-strip'
import { FadedLine } from './feed-view'
import { openRead } from './read-through'
import { propertySorts } from '@/lib/property-sorts'
import { ReadsIn } from '@/lib/reads-in'
import { quoted } from '../../../../main/clip'
import { backOf } from '../../../../main/come-back'
import { UNATTRIBUTED, openSource, voiceOf, type SourceField } from '@/lib/sources'
import { Avatar } from './avatar'
import { personKey } from '../../../../main/names'
import { openPdf } from '@/components/pdf/pdf-reader'
import { SameBook } from '@/components/pdf/same-book'
import { bookOf, pdfIn } from '@/lib/pdf-in'
import { SourceFoot, pageIn } from './source-page'
import { SimilarNotes } from './similar-notes'
import { chime, openAlready, pageShown, pageTurn } from '@/lib/sound'
import { cloneElement, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Editor, JSONContent } from '@tiptap/core'
import { Archive, ArrowLeft, ArrowUpRight, Calendar, Check, ChevronRight, FilePlus, FolderInput, Group, Inbox, Library, ListChecks, ListPlus, ListStart, ListTodo, Plus, SquareDashed, Trash2 } from 'lucide-react'


import { HaligtreeEditor } from '../haligtree'
import { keptDoc } from './haligtree-editor'
import { Board, useBoard } from './board-view'
import { firstLineOf } from '@/extensions/tokens'
import { ReadThrough } from './read-through'
import { enqueue } from '@/lib/reading-queue'
import { CAPTURE_TYPES, CaptureKindPicker, kindOf, signOf, asksFor, byKind, type CaptureType } from '../capture-kinds/capture-kind-picker'
import { age, fieldOf } from '../capture-list'
import { headword, letterOf } from '@/lib/headword'
import { follow, noteLinkText, recallOffered } from '@/lib/capture-links'
import { splitTags, unloaded, unread, useLastAsked, useLive, haligtree, whenInLine, type Item, type ItemFull, type Settings } from '@/lib/haligtree'
import { exampleIdeas, exampleQuestions, exampleWriting } from '@/lib/examples'
import { Example } from './example'
import { makeTask, makeTasks, type TaskNote } from '@/lib/tasks'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { binItem, moveToBin, useCameBack } from '@/lib/to-bin'
import { ShowInListContext, useShowInList } from '@/lib/show-in-list'
import { readAgain, useSameWords } from '@/lib/same-words'
import { canMoveTier, moveTier } from './gem-or-card'
import { openLine } from './study'
import { Orb } from './orb'
import { AskKey, Empty, NoMatch, news, focusField, Grows, listEnd, showRow, Island, POP_ISLANDS, Page, Prop, Props, Remembered, refuse, quietly, sayNow, toast, useListKeys, useReadKey, typing, pin, Stepper, startAt, Typed, showTopTitle, askClearWho, Rolling, namedByApp } from './ui'
import { Term } from './term'
import { AGES, COLUMNS_OR_LIST, Chips, Display, columnsOrList, everySort, FilterChips, arrange, inAge, period, useView, type Choice, type Density, type Facet, type View } from './display'
import { RowMenu, copy, copyLinkItem, type MenuItem, type RowItem } from './row-menu'
import { stickOnDesktop } from './sticky-note'
import { Lineage } from './lineage'
import { ReviewHistory } from './review-view'
import { NoteFoot } from './note-foot'
import { FolderMargin, Marginalia, namesIn } from './marginalia'
import { datesIn } from '../../../../main/task-words'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { backIn } from '@/lib/back-in'
import { Textarea } from '@/components/ui/textarea'
import { Act, FoldItem, MenuRows, Tip } from '@/components/haligtree/ui'
import { Does, GHOST } from './ghost'
import { Button } from '@/components/ui/button'
import { AliveIcon } from '@/components/ui/alive-icon'
import AlarmClockPlusIcon from '@/components/ui/alarm-clock-plus-icon'
import { Aliases, KindFields, LocalGraph, NoteHeader, PlaceChip, WritingSpent } from './note-extras'
import { NoteSize } from '@/components/count/note-size'
import { RoomFoot, useWritingRoom } from './writing-room'
import { useWritingSound } from './writing-sound'
import { writerMenu } from './writer-tools'
import { Proofread } from './proofread'
import { ListSearch, NoteList, NoteRail, PaneButtons, matches, type Entry } from './note-list'
import { archive, changeKind, notes, pinMany, privateMany, publishSite, saveAttachments, useOpenNote, useOwnOrder } from '@/lib/notes'
import { actsOn, keepLines, pickLines, taskLines, type Selecting } from '@/lib/one-or-many'
import { moveToBookItem } from '@/lib/books'
import { useOpened } from '@/lib/nav'
import { readAhead, readFresh, readNow, useAfterFirstPaint } from '@/lib/early-read'
import { NoteComing, NoteWaiting } from './note-coming'
import { QuestionDetail, questionEntry, startQuestion } from './questions-view'
import { GlossTimeline, PageThoughts, useRowGloss } from './gloss-line'
import { ThoughtDock } from './thought-bar'
import { dayjs, num, plural } from '../../../../main/dates'
import { moment, when } from '@/lib/clock'
import { Signed } from './signature'
import { groups as noteGroupsApi, isFolder, useGroups, type NoteGroup } from '@/lib/groups'
import { useReveal } from './islands'
import { cleanName, namesOf, sharedWords } from '@/lib/group-name'
import { DEPTH, dropMany, flatten, gather, groupId, groupOf, isGroup, KEY, layoutOf, moveMany, reorderAs, sameLayout, step as stepLayout, tidy, type Layout } from '@/lib/group-layout'
import type { Cue } from '@/lib/sound'
import { SECTIONS } from './places'
import { FolderIcon, GroupIcon, SectionHeads, type Bundle, type Folds, type GroupView, type Part as KeptPart } from './kept-groups'
import { useListHere } from '@/lib/split'
import { RoundRowsContext, idsIn, kindOfKept, keptEntry, noteMenu, placeLines, useKept, type Grouped, type Kept, type RoundRows } from './inside-folders'
import { openItems } from '@/lib/open-ways'
import { queueMenu } from '@/lib/reading-queue'
import { Apart } from '@/lib/apart'
import { loud } from '@/lib/loud'
import { cardItem } from '@/lib/share-card'
import { ArchiveRestore, BookOpen, Brain, Download, Eye, EyeOff, Gem, History, Layers, Pencil, Bookmark as Pin, Quote, Repeat as RefreshCw, TriangleAlert, X } from '@/components/ui/icons'


/**
 * A gem or an article as any list draws it. A gem reads as its own
 * words, with how it comes back under them; an article as a titled document.
 */
// Each item's row, worked out once a minute (its age is said to the minute): picking
// all 10,000 gems otherwise worked out every row again for each key.
const ROWS = new WeakMap<Item, { minute: number; at: string; entry: Entry }>()
/**
 * Writing's page as Notes first's sidebar (ItemsView's `sidebar`): the same folders and pages with no bar over them, the
 * ribbon beside it being the way about. What the bar and the "Writing ⋯" head offered is one right-click on the whole panel
 * (`menu`, the list's own), its search shown only once asked for there (the owner, 16 Dec: "with context menu consolidated").
 */
function SideShell({ search, waiting, children, menu, onExtend, onLeaveSearch }: React.ComponentProps<typeof Page> & { menu: RowItem[]; /** ⇧↑ ⇧↓: the row left and the row reached. */ onExtend?: (from: string | undefined, to: string) => void; /** The search field left, empty: put away. */ onLeaveSearch?: () => void }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  // Asked for, the search has the caret at once, and the list glides up to it: asked for from far down, it opened out of sight and the words typed went nowhere.
  useEffect(() => void (search && focusField(() => box.current?.querySelector('[data-list-search] input'))), [!!search]) // eslint-disable-line react-hooks/exhaustive-deps
  // ↑ ↓ (j k, G, g g) walk every row as it stands, folders, what is open under them and the loose pages alike; ↵ is the row's own press.
  const walk = (event: React.KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey || typing()) return
    const end = listEnd(event)
    const by = event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0
    if (!by && !end) return
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button[data-folder-open], button[data-row][data-id]')]
    const from = rows.indexOf(document.activeElement as HTMLElement)
    const next = end ? rows.at(end === 'last' ? -1 : 0) : rows[Math.max(0, Math.min(rows.length - 1, from + by))]
    if (!next) return
    event.preventDefault()
    next.focus({ preventScroll: true })
    showRow(next, true)
    if (event.shiftKey && by && next.dataset.id) onExtend?.(rows[from]?.dataset.id, next.dataset.id)
  }
  return (
    <RowMenu list items={menu}>
      <div ref={box} data-side-list="" onKeyDown={walk} className="flex min-h-full min-w-0 flex-1 flex-col">
        {search && <div data-side-list-line="" data-takes-keys="" onBlur={(event) => !(event.target as HTMLInputElement).value && onLeaveSearch?.()} className="flex h-8 min-w-0 items-center px-1 [&>[data-list-search]]:min-w-0 [&>[data-list-search]]:flex-1">{search}</div>}
        {/* While its pages, groups and order are read: the one loader, never a blank or grey bars (test/no-grey-bars.test.ts). */}
        {waiting ? <div className="mf-after-a-beat px-2 py-1.5"><Orb label="Reading your pages" /></div> : children}
      </div>
    </RowMenu>
  )
}

export const itemEntry = (item: Item, menu?: RowItem[] | (() => RowItem[]), at: string = item.createdAt): Entry => {
  const minute = Math.floor(Date.now() / 60_000)
  let kept = ROWS.get(item)
  if (!kept || kept.minute !== minute || kept.at !== at) ROWS.set(item, (kept = { minute, at, entry: { ...rowOf(item), age: age(at) } }))
  if (typeof menu !== 'function') return menu ? { ...kept.entry, menu } : kept.entry
  // Made the first time it is read, by a row drawn: 2,500 rows each building a menu on every draw took 50 ms.
  let made: RowItem[] | undefined
  return Object.defineProperty({ ...kept.entry }, 'menu', { get: () => (made ??= menu()), enumerable: true })
}
/** Under this many questions (or words) on show, Questions lists them as rows, whatever Display says: columns need a long list. */
const FEW_FOR_COLUMNS = 12
/** What an empty folder's card is drawn from in a grid: a folder emptied stays, with no note of its own to show. */
const NO_GROUPS: NoteGroup[] = []

/**
 * The folder a page, gem or question lives in, quietly, on its row in Writing, Gems or Questions: these are views by
 * kind, listing filed and unfiled alike, so the row says where it is kept. A click on it is a click on the row.
 */
export function FolderCue({ home }: { home: Folder }): React.JSX.Element {
  return (
    <span data-row-folder={home.id} className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
      <FolderIcon folder={home} className="size-3" /><span className="truncate">{home.name}</span>
    </span>
  )
}
const EMPTY = (tier: string): Item => ({ tier, kind: 'note', title: '', createdAt: new Date().toISOString() }) as Item
const rowOf = (item: Item): Entry => {
  // A gem with no source is a note of yours: drawn as one, until it says who or where from.
  const unsourced = item.tier === 'nugget' && !item.attribution?.trim() && !item.medium?.trim()
  const kind = kindOf(unsourced && item.kind !== 'quote' ? 'note' : item.kind)
  const { text, tags } = splitTags(item.title)
  const recall = !!item.prompt
  const article = item.tier === 'article'
  const due = recall && !!item.dueAt && new Date(item.dueAt) <= new Date()
  // What is worth reading under a gem's words, not the same line on every row:
  // when it comes back, the question it asks (when that is not its own words
  // again), and who said it. A card not reviewed yet is a small hollow dot.
  const same = (a: string, b: string): boolean => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  // A fill-in-the-blank card's question is its own sentence with a gap: the row has the sentence, the gap is Review's.
  const asks = recall && item.prompt && !same(item.prompt, text) && !item.prompt.includes(BLANK) && !clozeNumbers(item.prompt).length ? `Asks “${typedAsGaps(item.prompt).replace(/[?.\s]+$/, '')}?”` : null
  // One paused says so first: it is dimmed for that reason, and comes back only when you choose. The usual way
  // (now and then) is not said on every row: only what differs from it is.
  const comes = item.suspended ? 'Paused: not coming back until you choose' : recall ? (item.dueAt ? (due ? null : `Back in Review ${backIn(item.dueAt)}`) : null) : item.mode === 'pushed' ? 'Comes back often' : null
  // A card not reviewed yet with nothing else to say says nothing: "New card" under 46 rows in a row was a status
  // repeated into noise (3 Dec critique). Review counts the new ones; the row keeps its hollow dot only beside other words.
  const line = [comes, asks, item.attribution].filter(Boolean).join(' · ')
  return {
    id: item.id,
    type: item.tier,
    // Still “Untitled”: its first line stands in, in muted ink (note-list's Named).
    ...(text.trim() === 'Untitled' && item.line?.trim() ? { title: '', line: splitTags(item.line).text || item.line } : { title: text }),
    tags,
    // A plain gem wears the gem's own sign, as Gems' row in the sidebar and Recent draw it: the note sign read as a page.
    icon: article ? signOf('article') : kind.id === 'note' ? Gem : kind.icon,
    tint: article ? undefined : kind.tint,
    // Someone's words wear their face, as the Feed and Sources show them: the row's own mark, never a cover picked at
    // random (3 Dec critique, "no gem is told apart by its picture"). A picture of its own still comes first (Lead).
    ...(!article && item.attribution?.trim() ? { face: <Avatar name={item.attribution.trim()} size={36} /> } : {}),
    age: age(item.createdAt),
    // Nothing to say (no card, not pushed, no source): no line, so the row never ends "4d ·" on a dot with nothing after it.
    sub: article ? item.attribution ?? undefined : !line && !due && !(recall && item.dueAt) && item.mode !== 'pushed' ? undefined : (
      <span data-gem-meta className="flex min-w-0 items-center gap-1.5">
        {recall && !item.dueAt ? (
          <Tip label="A new card: it joins Review soon">
            <span data-new-card role="img" aria-label="Not reviewed yet" className="size-2 shrink-0 rounded-full border-[1.5px] border-current opacity-70" />
          </Tip>
        ) : recall ? <Brain className="size-3 shrink-0" /> : item.mode === 'pushed' ? <RefreshCw className="size-3 shrink-0" /> : null}
        {/* A card due now says so in bold orange: the one word in the row that asks for something. */}
        {due ? <span {...loud('today', 'shrink-0 font-semibold')}>Due for review</span> : null}
        {line && <span className="truncate">{due ? `· ${line}` : line}</span>}
      </span>
    ),
    marks: (
      <>
        {item.supersededBy && <Tip label="Replaced by a corrected gem: out of Review, kept beside what is true"><span className="shrink-0 text-xs text-[var(--tt-color-text-orange)]">Replaced</span></Tip>}
        {/* Said in words, as "Replaced" is: a bare orange triangle gave no reason (its tip never showed on the icon). */}
        {item.lapses >= 4 && <Tip label={`Forgotten ${num(item.lapses)} times in Review: rewording it, or splitting it in two, often helps`}><span data-often-forgotten="" className="shrink-0 text-xs text-[var(--tt-color-text-orange)]">Often forgotten</span></Tip>}
        {item.pinnedAt && <Tip label="In Favorites: in the sidebar and in quick capture"><Pin className="size-3 shrink-0 text-muted-foreground" aria-label="In Favorites" /></Tip>}
        {item.private ? <Tip label="Private: never comes up unasked in quiet hours or safe mode"><EyeOff className="size-3 shrink-0 text-muted-foreground" aria-label="Private" /></Tip> : null}
      </>
    ),
    dim: !!item.suspended,
    voice: item.kind === 'word' ? undefined : voiceOf({ type: item.tier, kind: item.kind, attribution: item.attribution, medium: item.medium, label: item.title }),
    private: !!item.private,
    // A word kept: the word, then its meaning, as Lookups sets it (lib/headword.ts). Its row is a word's, on one line.
    // A gem's words are one line too, cut with an ellipsis, the size of every title beside it: two lines of a quote
    // outweighed the folders and pages around it (the owner, 26 Nov). Its page holds the whole of it.
    ...(item.kind === 'word' ? { head: { ...headword(text, fieldOf(item.fields, 'definition')), where: item.medium || undefined }, wrap: false } : {})
  }
}

/**
 * What arrived since you last looked (a capture kept as a gem, say): its row
 * glows once as the list opens, a 600ms tint that fades, the landing to the
 * flight the capture took out of the Inbox. Never on a first visit, and not
 * with Motion off.
 */
function useArrivals(tier: string, all: Item[]): void {
  const looked = useRef(false)
  const glow = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    const key = `arrivals:${tier}`
    const mark = (): void => {
      try {
        localStorage.setItem(key, new Date().toISOString())
      } catch {
        // Glows again next time, which does no harm.
      }
    }
    if (looked.current || unloaded(all)) return
    looked.current = true
    let seen: string | null = null
    try {
      seen = localStorage.getItem(key)
    } catch {
      seen = null
    }
    mark()
    const since = seen
    const fresh = since ? all.filter((one) => one.createdAt > since).map((one) => one.id) : []
    if (!fresh.length || document.documentElement.dataset.motion === 'off') return
    // Set apart from this effect: the list reloading a moment later must not cancel it.
    glow.current = setTimeout(() => {
      for (const id of fresh)
        document.querySelectorAll<HTMLElement>(`[data-row][data-id="${CSS.escape(id)}"]`).forEach((row) => {
          row.dataset.arrived = ''
          row.animate([{ backgroundColor: 'color-mix(in oklab, var(--tt-brand-color-400) 20%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 600, easing: 'ease-in-out' })
        })
    }, 220)
  }, [all, tier])
  // Leaving counts as looking too: what arrived while you were here does not glow again.
  // Written a moment after, and only if the page did not come straight back: the
  // development build's practice unmount would otherwise mark everything seen
  // before the list had even loaded, and nothing new would ever glow.
  const leaving = useRef<{ tier: string; timer: ReturnType<typeof setTimeout> } | null>(null)
  useEffect(() => {
    if (leaving.current?.tier === tier) clearTimeout(leaving.current.timer)
    return () => {
      clearTimeout(glow.current)
      leaving.current = { tier, timer: setTimeout(() => {
        try {
          localStorage.setItem(`arrivals:${tier}`, new Date().toISOString())
        } catch {
          // As above.
        }
      }, 0) }
    }
  }, [tier])
}

/**
 * Gems and articles: the kept tiers. A gem reads as its own words, two
 * lines of them, with a line saying how it comes back; an article as a titled
 * document. Same row underneath, so one view, drawn two ways.
 */

/**
 * Groups already named for their notes once (or named by you), kept between launches: none is renamed twice. A new
 * key since the model's answers were read right (group-name.ts cleanName, 19 Nov): every group tried before was
 * refused, so each "Group N" is tried once more.
 */
const AUTO_TRIED = 'groups:auto-named-2'
const autoTried = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(AUTO_TRIED) ?? '[]') as string[] } catch { return [] } })())
const triedNaming = (id: string): void => {
  autoTried.add(id)
  try { localStorage.setItem(AUTO_TRIED, JSON.stringify([...autoTried].slice(-2000))) } catch { /* kept for this run only */ }
}

export function ItemsView({ tier, focus, folder: sideFolder, onFolder, onOpen, only , ask = 'open', onAsk, inFolder, lead: givenLead, said, under, menu, sidebar }: {
  /**
   * Drawn as the sidebar (Notes first's "List" view, home.tsx): the same list, rows, groups, Display, sort and filters,
   * with its search and ⋯ on one short line and no page round it; a row pressed opens its note in the page, never beside
   * the list. Mounted in a pane of its own (`PaneContext` "sidebar"), so the page's list keeps the keys.
   */
  sidebar?: { onOpen: (type: string, id: string) => void; lit?: string; /** Rows of the sidebar's own at the foot of the empty room's right-click ("Writing as", the way back to the tree). */ room?: RowItem[] }
  /** A folder's own rows in the page's ⋯, after Read through (folder-view.tsx). */
  menu?: React.ReactNode
  tier: 'nugget' | 'article'
  /** A folder of Folders: this same list, its rows, groups, keys and the note beside it, holding only what the folder
   *  keeps (folder-view.tsx). A folder's page is Writing's (or Gems', or Questions') list, never a list of its own. */
  inFolder?: { id: string; name: string; /** The folders shown over its list, said with the count ("2 pages, 1 folder"). */ folders?: number
    /** Folders there are, drawn as the sidebar's tree instead of over the list (folder-view.tsx): an empty list says where they are. */ aside?: number
    /** The sidebar's tree is beside the page: a note opened here takes the whole page, with no list column of the same notes beside it. */ beside?: boolean }
  /** At the line's left, before the count: a folder's kinds. */
  lead?: React.ReactNode
  /** Over the list: a folder's fact line and the folders inside it. */
  said?: React.ReactNode
  /** Under the filter, over the list: a folder's own folders (folder-view.tsx). */
  under?: React.ReactNode
  focus?: string
  /** The folder opened from the sidebar: the list narrowed to what it holds, a chip back out through `onFolder`. */
  folder?: string
  /** `reveal`: gone into to show the note open there, not asked for: the place you are at, never a step of its own. */
  onFolder?: (id: string | null, reveal?: boolean) => void
  onOpen?: (type: string, id: string) => void
  only?: 'questions'
  /** In Questions: which ones, open or answered (Words is its own page, WordsView in questions-view.tsx). */
  ask?: Asked
  onAsk?: (one: Asked) => void
}): React.JSX.Element {
  const own = useLive(() => haligtree.items(tier), [] as Item[], [tier], ['item'], 'items')
  useArrivals(tier, own)
  // Questions are a page of their own (a row under Writing in the sidebar): Writing holds your pages alone, and
  // Questions, drawn by this same list, holds the questions, open first, each with its answer or none yet.
  const writing = tier === 'article'
  const questionsOnly = writing && only === 'questions'
  // Read on Questions only: Writing lists pages alone, so its count is the sidebar's (a question lives in Questions).
  const held = useLive(() => (questionsOnly ? haligtree.items('question') : Promise.resolve([] as Item[])), [] as Item[], [questionsOnly], ['item'], 'writing-questions')
  const filed = useGroups(tier)
  // Where each row lives, for its quiet folder label (`placed`).
  const everyFolder = useFolders()
  const folderById = useMemo(() => new Map(everyFolder.map((one) => [one.id, one])), [everyFolder])
  const folderOfItem = useFolderOf()
  const pinnedQuestions = useLive(haligtree.pinnedQuestions, [] as Awaited<ReturnType<typeof haligtree.pinnedQuestions>>)
  const inView = new Set(pinnedQuestions.map((one) => one.id))
  // Whether open questions come back at all, so each row's "can come back" line is true (question:back).
  const backSettings = useLive(haligtree.settings, null as Settings | null)
  const backOn = backOf(backSettings?.comeBack, 'questions').on && backSettings?.hintRate !== 0
  const all = useMemo(() => (unloaded(own) || unloaded(held) ? unread([] as Item[]) : !writing ? own : questionsOnly ? (onAsk ? held.filter((one) => (ask === 'answered' ? !!one.closedAt : !one.closedAt)) : held) : own),
    [own, held, writing, questionsOnly, ask, onAsk])
  // A folder opened from the sidebar: the list as ever, with only what the folder holds (its subfolders' too).
  // Only what is shown narrows: the layout is still read from every note, so a move inside keeps the rest in place.
  const shelf = useGroups(tier)
  const opened = sideFolder ? shelf.find((one) => one.id === sideFolder) : undefined
  const [query, setQuery] = useState('')
  const listed = useMemo(() => {
    // Searched, with the folders shown in the sidebar and not as rows here (`folders` 0), the page finds what is kept
    // anywhere under it, each row naming its folder: Gems' top level said "No title here" for a gem in its own folder.
    if (inFolder && query.trim() && !inFolder.folders) {
      return all.filter((one) => inFolder.id === 'unfiled' || pathOf(everyFolder, folderOfItem[one.id] ?? null).some((up) => up.id === inFolder.id))
    }
    // A page's or gem's top level ('unfiled') holds what is in none of its own page's folders: a gem kept in a Writing
    // folder (one from before Writing and Gems kept their folders apart) stays on the Gems page, loose, never lost.
    if (inFolder) return all.filter((one) => (inFolder.id === 'unfiled' ? folderById.get(folderOfItem[one.id] ?? '')?.side !== (writing ? 'writing' : 'gems') : folderOfItem[one.id] === inFolder.id))
    if (!opened) return all
    const under = new Set([opened.id])
    for (let grew = true; grew; ) {
      grew = false
      for (const one of shelf) if (one.parent && under.has(one.parent) && !under.has(one.id)) (under.add(one.id), (grew = true))
    }
    const held = new Set(shelf.filter((one) => under.has(one.id)).flatMap((one) => one.members))
    return all.filter((one) => held.has(one.id))
  }, [all, shelf, opened, inFolder, folderOfItem, folderById, everyFolder, writing, query])
  const { groups: arranged, sortAs, display, sorts, chips, density, view, setView, move, moveBy, ownOrder, order, mine, heads: sourceHeads, sourceSaid, dateOf, groupings } = useItemDisplay(questionsOnly ? 'question' : tier, listed, !questionsOnly, !(inFolder && inFolder.id !== 'unfiled'), !!inFolder && inFolder.id !== 'unfiled')
  // The list's width: beside the note, over the whole page, or a rail of pictures.
  const pane = view.pane ?? 'list'
  // As the sidebar: its search, shown once asked for in its right-click (or ⌘F), gone again when emptied and left.
  const [searching, setSearching] = useState(false)
  // Opened from elsewhere with its words already read: on them from the first frame.
  const [open, setOpen] = useState<ItemFull | null>(() => (focus ? readNow<ItemFull>(only === 'questions' ? 'question' : tier, focus) ?? readNow<ItemFull>(tier, focus) ?? null : null))
  const spread = pane === 'wide' && !open
  // A page shown as a board folds the list to a rail, a click from coming back.
  const [boarded, setBoarded] = useState(false)
  const [listOut, setListOut] = useState(false)
  useEffect(() => setListOut(false), [boarded])
  // Not grouped, or grouped by kind with only one kind: a plain list, with no sections.
  const plain = arranged.length <= 1 && !arranged[0]?.[0]
  const groups = query.trim() ? arranged.map(([name, list]) => [name, list.filter((one) => matches(one.title, query, one.fields))] as [string, Item[]]).filter(([, list]) => list.length) : arranged
  // x, ⌘-click and ⇧-click pick rows: several gems make one article, and any rows make a group.
  const [chosen, setChosen] = useState<string[]>([])
  // Groups show as groups in every sort and every grouping, as Finder's folders do. Grouped by kind or date, they come
  // first in your own order, then the loose notes in their sections; inside a group its notes go by kind (or date) too.
  // Order: folders, then your own groups with their notes, then the rest in Display's grouping (kind, date) or none.
  const heads = plain ? undefined : new Map(groups.flatMap(([name, list]) => list.map((one) => [one.id, name] as const)))
  const everyShown = groups.flatMap(([, list]) => list)
  // A note in a folder lives there alone (memory: folders-isolate): the list's top level is its folders, then the loose
  // notes, in every order; a folder's notes show only once it is opened. Groups are the one way a note shows twice.
  // Questions is a view by kind, not a place: every question is a plain row there, and a folder (Writing's or Gems')
  // shows only in the section that owns it. A question in one says so on its row (`inFolder`, qa/questions-no-folders.mjs).
  const folding = useFolding(tier, all, ownOrder, order, !questionsOnly && (density === 'list' || density === 'compact') && !query.trim() ? everyShown : null,
    view.sort === 'manual' && plain, () => setChosen([]), chosen, mine, heads, opened?.id, undefined, heads ? (id) => heads.get(id) : undefined, !!inFolder && inFolder.id !== 'unfiled')
  // Under headings (by kind, by date) the list's own rule says which heading a row stands under: carried over another
  // heading's rows it is refused in words, as Tasks' rows are (carry.tsx's useTargets), never offered a place it would not keep.
  const underHeads = heads ? {
    of: (id: string) => heads.get(id),
    take: (_id: string, part: string) => ({ refused: `Grouped by ${view.group === 'letter' ? 'first letter' : view.group}: that puts a ${tier === 'nugget' ? 'gem' : 'page'} under “${part}”, not where it is dropped` }),
    drop: () => undefined
  } : undefined
  // As tiles, each group is one folder card; opened, the grid shows only its notes, under a chip back.
  const noteGroups = questionsOnly ? NO_GROUPS : filed
  const tiled = (density === 'grid' || density === 'small') && !query.trim()
  const [inGroup, setInGroup] = useState<string | null>(null)
  const folder = tiled && inGroup ? noteGroups.find((one) => one.id === inGroup) : undefined
  const flat = groups.flatMap(([, list]) => list)
  const tiles = tiled && !folder && !questionsOnly ? folding.tiles(flat) : null
  const folders = new Map(tiles?.flatMap((one) => ('group' in one ? [[KEY + one.group.id, one] as const] : [])))
  const items = folding.rows
    ?? (folder ? flat.filter((one) => folder.members.includes(one.id))
      : tiles ? tiles.map((one) => ('group' in one ? ({ ...(one.items[0] ?? EMPTY(tier)), id: KEY + one.group.id, title: one.group.name } as Item) : one.item))
      : flat)
  // A page opened from under a folder unfolded over the list, left where it is (folder-view.tsx): not one of the list's
  // own rows, so ↓↑ and "1 / 2" walk the rows as they stand on the page, the folders' pages among them.
  const [walk, setWalk] = useState<string[] | null>(null)
  useEffect(() => {
    if (!open || items.some((one) => one.id === open.id)) return void setWalk((was) => (was ? null : was))
    const row = document.querySelector(`[data-folder-rows] button[data-row][data-id="${CSS.escape(open.id)}"]`)
    const page = row?.closest('[data-page]')
    const rows = page ? [...page.querySelectorAll<HTMLElement>('button[data-row][data-id]')].filter((one) => one.closest('[data-folder-rows], [data-sortable-id]')).map((one) => one.dataset.id!) : null
    const next = rows && rows.includes(open.id) ? rows : null
    // Set only when it changed: a new array each time drew the list again, which read it again, without end.
    setWalk((was) => (was?.join() === next?.join() ? was : next))
  }, [open?.id, items]) // eslint-disable-line react-hooks/exhaustive-deps
  const onMove = (id: string, target: string, after: boolean): void => move(all.map((one) => one.id), id, target, after)
  // Spread out, a click looks at a note beside the list; Enter opens it.
  const [peek, setPeek] = useState<string | null>(null)
  // The one asked for while its words are read: its pane and name shown at once, never the one before.
  const [coming, setComing] = useState<string | null>(() => (focus && !open ? focus : null))
  // However it was opened, the open one's row shows: its group opened, or its folder card gone into, quietly.
  const showing = spread ? peek : coming ?? open?.id
  // A note in a folder shows only inside it (folders isolate): opened from anywhere (a link in another note, search,
  // Recent), the list goes into its folder, where the sidebar already shows it. Left at the top, the list had no row
  // for it while the sidebar named it under its folder (the user, 14 Nov: "notice the sidebar loses its way").
  const intoItsFolder = (id: string): boolean => {
    const home = onFolder && !questionsOnly ? folding.home(id) : null
    if (!home || home.id === sideFolder) return false
    onFolder?.(home.id, true)
    return true
  }
  useReveal(showing, items.some((one) => one.id === showing), () => {
    if (!showing) return false
    if (intoItsFolder(showing)) return true
    if (folding.rows) return folding.reveal(showing)
    if (!tiled || questionsOnly) return false
    const card = folding.tiles(flat).find((one) => 'group' in one && one.items.some((item) => item.id === showing))
    if (card && 'group' in card) return (setInGroup(card.group.id), true)
    // In another group's folder: out of it, and looked for again among the cards.
    if (folder) setInGroup(null)
    return false
  })
  // Only the last pick lands: a late answer for the gem before is dropped.
  const asked = useLastAsked()
  // A row's own tier, so a question in Pages is read as a question.
  const typeOfRef = useRef<(id: string) => string>(() => tier)
  const typeOf = (id: string): string => typeOfRef.current(id)
  // Sent here for one note: the note is drawn first and the list beside it
  // the frame after, whole (Page's `apart`), so the words never wait behind
  // every row of a big book.
  const sent = !!focus && (coming ?? open?.id) === focus
  const [listFirst] = useState(!focus)
  const listLater = useAfterFirstPaint()
  const listShown = listFirst || listLater
  // A row pressed: the page turns on the press, not once the note has been
  // read, so the row's own click never sounds first (two sounds for one open).
  const pickRow = (id: string): void => (sidebar && !isGroup(id) ? (openAlready(id) || chime('page'), sidebar.onOpen(typeOf(id), id)) : (isGroup(id) ? undefined : pageTurn(false, id), pick(id)))
  const pick = (id: string): void => {
    // A folder card opens the folder, as a row's click does (only its contents, under the path bar); in place where there is no path.
    if (isGroup(id)) return onFolder ? (chime('untuck'), onFolder(groupId(id)), setCursor(0)) : (chime('untuck'), setInGroup(groupId(id)), setCursor(0))
    // Opening a note brings the list back beside it.
    if (view.pane === 'wide') setView({ ...view, pane: 'list' })
    const type = typeOf(id)
    const ready = readNow<ItemFull>(type, id)
    if (ready) return (asked(), setComing(null), setOpen(ready))
    if (id !== open?.id) setComing(id)
    asked(readFresh(type, id, haligtree.item), (got) => (setComing(null), setOpen(got)))
  }
  const setPane = (next: typeof pane): void => {
    if (next === 'wide') {
      setPeek(open?.id ?? null)
      asked()
      setComing(null)
      setOpen(null)
    }
    if (pane === 'wide' && next === 'list' && peek) asked(haligtree.item(peek), setOpen)
    setView({ ...view, pane: next })
  }
  // Opened in a window of its own: closed here, so only one editor saves it.
  useEffect(() => {
    const onApart = (event: Event): void => setOpen((was) => (was?.id === (event as CustomEvent).detail ? (hush(), null) : was))
    window.addEventListener('haligtree:opened-apart', onApart)
    return () => window.removeEventListener('haligtree:opened-apart', onApart)
  }, [])
  const [cursor, setCursor] = useListKeys(items.length, {
    onOpen: (index) => pick(items[index].id),
    opened: items.findIndex((one) => one.id === (coming ?? open?.id)),
    onExtend: (from, to) => picking.extend(items[from]?.id, items[to].id),
    // Escape empties the search, and that is all: it never puts the note away,
    // changes the layout or leaves a group's folder. ⌘[ or the back button is the way back.
    onEscape: () => void (query && setQuery('')),
    // The sidebar's List is walked row by row, its folders among them (SideShell).
    enabled: !sidebar
  })
  // A search cleared: the keyboard back on the one looked at, and it in view, wherever it is in the whole list.
  useEffect(() => void (!query && spread && peek && setCursor(items.findIndex((one) => one.id === peek))), [query]) // eslint-disable-line react-hooks/exhaustive-deps
  // ⌘[ inside a group's folder steps back out of it, before the page's own Back hears it.
  useEffect(() => {
    if (!folder) return
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.key !== '[' || event.shiftKey || event.altKey || event.ctrlKey || typing()) return
      event.preventDefault()
      event.stopPropagation()
      chime('tuck')
      setInGroup(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [folder])
  // The open folder's path, as Finder's path bar shows it: the list itself, then each folder down to this one.
  const path: NoteGroup[] = []
  for (let at = opened; at && !path.includes(at); at = shelf.find((one) => one.id === at!.parent)) path.unshift(at)
  // ⌘↑ goes to the folder that holds this one, as in Finder. Writing and Gems make no folders (Folders does).
  const keysRef = useRef({ up: (): void => undefined })
  keysRef.current = {
    up: () => opened && (chime('tuck'), onFolder?.(opened.parent && shelf.some((one) => one.id === opened.parent) ? opened.parent : null))
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.altKey || event.ctrlKey || typing()) return
      const which = event.key === 'ArrowUp' && !event.shiftKey ? 'up' : null
      if (!which) return
      event.preventDefault()
      event.stopPropagation()
      keysRef.current[which]()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  // An open folder with nothing in it: no notes and no folders.
  const folderEmpty = !!opened && !listed.length && !shelf.some((one) => one.parent === opened.id)
  // ; on the row under the cursor, with nothing open: a thought written under it.
  const glossAfter = useRowGloss(items[cursor]?.id, !open)
  // Back from the Bin by Undo: open again if a note was open, else the keyboard on its row.
  useCameBack(all.map((one) => one.id), (id) => (open ? pick(id) : setCursor(items.findIndex((one) => one.id === id))))
  // “Show in list” (⌥⌘L): the list brought out, a filter or search hiding it cleared (Undo puts it back), its group or folder opened.
  const showOpen = useShowInList(open?.id, () => {
    const id = open?.id
    if (!id) return
    const hidden = !flat.some((one) => one.id === id) && Object.entries(view.filter).some(([key, list]) => key !== 'flags' && list?.length)
    const was = view
    if (hidden || view.pane !== 'list') setView({ ...view, pane: 'list', ...(hidden ? { filter: { flags: view.filter.flags ?? [] } } : {}) })
    setListOut(false)
    if (query) setQuery('')
    if (hidden) toast('Filters cleared to show it in the list', () => setView(was))
    if (intoItsFolder(id)) return
    if (folding.rows) folding.reveal(id)
    else if (folder && !folder.members.includes(id)) setInGroup(null)
  })
  // ⌥↑ and ⌥↓ (or ⌥K and ⌥J) move the row under the cursor in your own order.
  // Split, only the pane in front answers keys.
  const here = useListHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (!event.altKey || event.metaKey || event.ctrlKey || typing()) return
      const by = event.key === 'ArrowUp' || event.code === 'KeyK' ? -1 : event.key === 'ArrowDown' || event.code === 'KeyJ' ? 1 : 0
      const row = items[cursor]
      if (!by || !row) return
      event.preventDefault()
      // Sorted some other way, moving a row would change the sort under you: ask instead.
      if (view.sort !== 'manual')
        return toast('Moving rows needs “Custom order”. Switch?', undefined, 'info', { label: 'Switch', key: 'S', run: () => (chime('shift'), setView({ ...view, sort: 'manual' })) })
      // Among groups, a step can go into one or out of it: the row is followed wherever it lands.
      if (folding.rows) {
        const to = folding.step(row.id, by)
        if (to !== null && to >= 0) setCursor(to)
        return
      }
      if (moveBy(items.map((one) => one.id), row.id, by)) setCursor(cursor + by)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  // Reading through what is shown, one at a time with nothing else on screen.
  const [readFrom, setReadFrom] = useState<number | null>(null)
  // "Sort these": a pass through imported notes not yet sorted, a group's or every one in the list.
  const [sorting, setSorting] = useState<string[] | null>(null)
  // Every imported note left to sort, those inside folders too: since folders hold their notes, the list's rows are
  // the folders and loose notes alone, and read from them the count missed every note an import filed.
  // Writing's top level lists only the loose notes (`inFolder` 'unfiled'), so it counts from every note; a folder's page, from its own.
  const unsorted = (inFolder && inFolder.id !== 'unfiled' ? listed : all).filter((one) => one.unsorted && !one.archivedAt && !isGroup(one.id)).map((one) => one.id)
  const markSorted = (ids: string[], sorted: boolean): void =>
    void haligtree.sorted(ids, sorted).then(() => {
      chime(sorted ? 'done' : 'undo')
      if (sorted) toast(ids.length === 1 ? 'Sorted' : `${num(ids.length)} sorted`, () => void haligtree.sorted(ids, false).then(() => chime('undo')))
    })
  useReadKey(() => setReadFrom(startAt(items, open?.id, cursor)), items.length)
  // The Luhmann move: two unrelated gems side by side, for the connection
  // nobody would have gone looking for.
  // ⌘-click, ⇧-click, ⇧↑ and ⇧↓ pick as Finder does; a folder is not a note to pick.
  // What hangs in the folders over the list is the list's too (inside-folders.tsx): one set of picks, one order, one menu.
  const kept = useKept(!!under)
  const drawn = useRef<string[]>([])
  const picking = usePicking(() => [...drawn.current, ...items.map((one) => one.id)], chosen, setChosen, { can: (id) => !isGroup(id) })
  const toggle = picking.toggle
  const at = useRef(cursor)
  at.current = cursor
  // ⌘A picks every note in the list (never a folder card), those in a folded group or a folder card too; Escape lets them go.
  // Inside a folder, the list is that folder's notes.
  const pickable = folder ? flat.filter((one) => folder.members.includes(one.id)) : flat
  // ⌫ on what is picked (or the row under the cursor): to the Bin at once, with Undo.
  // Each one by its id at once: a find through every item for each of 10,000 picked took most of a second.
  const byId = useMemo(() => new Map<string, Kept>([...kept.byId.values(), ...all].map((one) => [one.id, one])), [all, kept.byId])
  typeOfRef.current = (id) => byId.get(id)?.tier ?? (questionsOnly ? 'question' : tier)
  const binRefs = (ids: string[]): { type: string; id: string; status?: string }[] => ids.filter((id) => !isGroup(id)).map((id) => ({ type: byId.get(id)?.tier ?? tier, id, status: byId.get(id)?.capture?.status }))
  // The row with the keys: the one with the focus in the sidebar or under a folder, a folder's own row being none, else the cursor's.
  const keyed = (): string | undefined => {
    const focused = document.activeElement?.closest<HTMLElement>('[data-side-list] button, [data-folder-rows] button')
    return focused ? (focused.matches('[data-row][data-id]') ? focused.dataset.id : undefined) : items[at.current]?.id
  }
  const thing = (id: string): { type: FolderKind; id: string } => ({ type: kindOfKept(byId.get(id) ?? ({ tier: typeOf(id) } as Kept)), id })
  const acted = (): string[] => (chosen.length ? chosen : [keyed()].filter((id): id is string => !!id))
  const toBin = (ids: string[]): void => void moveToBin(binRefs(ids)).then((n) => n && setChosen([]))
  const selectAll = useSelectAll(() => [...new Set([...drawn.current, ...pickable.map((one) => one.id)])], chosen, setChosen, { here, onDelete: toBin, current: () => keyed(), titleOf: (id) => byId.get(id)?.title })
  // A Set, read once a row: with thousands picked, a list's includes on every row froze the window for minutes.
  const chosenSet = new Set(chosen)
  const allPicked = pickable.length + drawn.current.length > 0 && pickable.every((one) => chosenSet.has(one.id)) && drawn.current.every((id) => chosenSet.has(id))
  // The picked ones into a folder, asked by the button that was pressed (or in the middle, from the folded menu).
  const keepInFolder = (at: Element | null): void => askFolder(chosen.map(thing), at)
  const startPage = (ids = chosen): void => void haligtree.article(ids).then((id) => {
    // The same words and the same landing as the prompt's: the article opens.
    chime('promote')
    toast(ids.length > 1 ? `A page, from ${num(ids.length)} gems` : 'A page, from this gem')
    setChosen([])
    // Opened in Writing, where pages live: opened here, beside the gems, it read as nothing having happened, and a second press made a second page.
    onOpen ? onOpen('article', id) : pick(id)
  })
  // A study task for each one picked, linked to it, as "Plan to study it" makes one.
  const makeEach = (): void => {
    const notes = chosen.flatMap((id) => {
      const item = byId.get(id)
      return item ? [{ id, title: item.title, private: !!item.private, ...(item.capture ? { capture: true as const, open: item.capture.status === 'open' } : {}) } as TaskNote] : []
    })
    void makeTasks(notes).then((made) => made && setChosen([]))
  }
  // ⌘K's "Group the picked notes" and "Ungroup": the same as ⌘G and ⇧⌘G.
  // Under an unfolded folder too, where the group is drawn (side-folder-section.tsx): a group is of this list's own
  // kind, and of one place.
  const group = (these: string[], ungroup = false): void =>
    these.some((id) => drawn.current.includes(id) && byId.get(id)?.tier !== tier) ? refuse(`Only ${tier === 'nugget' ? 'gems' : 'pages'} can be grouped here`)
      : !ungroup && new Set(these.map((id) => kept.homes[id] ?? '')).size > 1 ? refuse('Pick notes in one folder to group them')
        : ungroup ? folding.ungroup(these) : folding.groupNew(these)
  const groupKeys = useRef<(ungroup: boolean) => void>(() => undefined)
  groupKeys.current = (ungroup) => {
    group(acted(), ungroup)
  }
  useEffect(() => {
    const onGroup = (event: Event): void => void (here() && groupKeys.current(!!(event as CustomEvent<boolean>).detail))
    window.addEventListener('haligtree:group', onGroup)
    return () => window.removeEventListener('haligtree:group', onGroup)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing()) return
      // ⇧⌘M: "Keep in folder…" for the rows picked, or the one under the cursor.
      if (event.shiftKey && event.metaKey && !event.ctrlKey && !event.altKey && event.code === 'KeyM') {
        const these = acted()
        if (!these.length) return
        event.preventDefault()
        event.stopPropagation()
        return these.some((id) => drawn.current.includes(id)) ? askFolder(these.map(thing), document.querySelector(`[data-row][data-id="${CSS.escape(these[0])}"]`)) : folding.gatherNew(these)
      }
      // ⌃⌘N: a new folder for the rows picked, as Finder's "New Folder with Selection". The row lit at rest is no pick:
      // taken as one, ⌃⌘N on any list with rows filed its first note and never made the empty folder asked for.
      if (event.ctrlKey && event.metaKey && event.code === 'KeyN') {
        const these = chosen
        // None picked: an empty folder, named in place, as anywhere else (side-folder-section.tsx).
        if (!these.length) return
        event.preventDefault()
        event.stopPropagation()
        return these.some((id) => drawn.current.includes(id)) ? askFolder(these.map(thing), document.querySelector(`[data-row][data-id="${CSS.escape(these[0])}"]`)) : folding.gatherNew(these)
      }
      // ⌘G groups the picked rows where they are, as Figma does (⌘K's "Group the picked notes" too); ⇧⌘G takes apart the group they (or the row under the cursor) are in.
      if (event.metaKey && !event.ctrlKey && !event.altKey && event.code === 'KeyG' && folding.rows) {
        event.preventDefault()
        event.stopPropagation()
        return group(acted(), event.shiftKey)
      }
      // Escape lets the selection go, and only that: taken first, so the
      // list does not also close what is open.
      if (escapeLetsGo(event, chosen.length, () => (chime('off'), setChosen([])))) return
      if (event.key !== 'x' || event.metaKey || event.ctrlKey || event.altKey) return
      const id = keyed()
      if (id) toggle(id)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  // Opening one, or putting it away, is a step Back returns from.
  const hush = useOpened(open?.id, focus, pick, () => (asked(), setComing(null), setOpen(null)), { shown: items.map((one) => one.id), kind: 'item' })
  // The open one moved to another folder (the place chip, ⇧⌘M, a drag onto the sidebar) and so gone from this list: the
  // pane follows the list to the one beside it, as Mail's does, never left on a page no longer here (item 175).
  const sat = useRef<{ id: string; at: number; folder?: string } | null>(null)
  const openAt = items.findIndex((one) => one.id === open?.id)
  const openFolder = open ? folderOfItem[open.id] : undefined
  useEffect(() => {
    const before = sat.current
    if (open && openAt >= 0) sat.current = { id: open.id, at: openAt, folder: openFolder }
    if (!open || openAt >= 0 || before?.id !== open.id || before.folder === openFolder) return
    const next = items[before.at] ?? items[before.at - 1]
    if (next && !isGroup(next.id)) pick(next.id)
    else (asked(), setComing(null), setOpen(null))
  }, [open?.id, openAt, openFolder]) // eslint-disable-line react-hooks/exhaustive-deps
  // The ones either side, read ahead for the stepper's ↓ and ↑.
  useEffect(() => {
    const at = items.findIndex((one) => one.id === open?.id)
    if (at >= 0) for (const one of [items[at - 1], items[at + 1]]) if (one && !isGroup(one.id)) readAhead(one.tier, [one.id])
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // A gem or a piece of writing opened: a page turned, as a book is. Stepped to
  // with ↓ and ↑ (the Stepper over the page), a lighter page; a quick run turns only one.
  const stepped = useRef(false)
  useEffect(() => {
    if (open?.id) pageShown(open.id, stepped.current)
    stepped.current = false
  }, [tier, open?.id])
  // Re-read the open one when anything changes, so a gloss or a prompt shows.
  useEffect(() => window.api.captures.onChange(() => open && pick(open.id)), [open?.id])
  // The right-click menu: the same on a row and on a card.
  // Right-clicked among several picked: the menu speaks for all of them. Made once, not once a row.
  // A new page, in the folder you are in (the sidebar's, or a folder tile opened), as the sidebar's "+" makes it: the
  // header's "New page" and the list's own right-click both make it here.
  const newPage = (): void => void haligtree.newArticle().then(async (id) => {
    const here = folder?.id ?? opened?.id
    if (here) await noteGroupsApi.place([{ id, group: here }])
    chime('promote')
    pick(id)
  })
  const newWriting = (): void => (questionsOnly ? void startQuestion((type, id) => (type === 'question' ? pick(id) : onOpen?.(type, id))) : newPage())
  // The list's own menu, on its empty space (a row's own menu answers on a row): a page or a folder made here, and the
  // list's order, the same orders as its "Sort".
  const sortItem: RowItem | false = sorts.length > 1 && { label: 'Sort', items: everySort(sorts).map((one) => ({ label: one.label, trail: view.sort === one.id ? <Check className="size-3.5" /> : undefined, run: () => (chime('tap'), setView({ ...view, sort: one.id })) })) }
  const listMenu: RowItem[] = sidebar ? [
    // As the sidebar, the bar's and the head's actions in one menu, in islands: making, then the list's own ways.
    { island: 'New', rows: [writing && { label: 'New page', run: newPage }, { label: 'New folder', keys: '⌃⌘N', run: () => newFolderHere(null, writing ? 'writing' : 'gems') }] },
    { island: 'This list', rows: [
      ...(sortItem ? [sortItem] : []),
      { label: 'Group', items: groupings.map((one) => ({ label: one.label, trail: (view.group ?? 'none') === one.id ? <Check className="size-3.5" /> : undefined, run: () => (chime('tap'), setView({ ...view, group: one.id })) })) },
      { label: writing ? 'Search in Writing' : 'Search in Gems', run: () => (chime('tap'), setSearching(true)) },
      { label: 'Read through', run: () => setReadFrom(startAt(items, open?.id, cursor)) }
    ] },
    ...(sidebar.room ?? [])
  ] : [
    writing && !questionsOnly && { label: 'New page', run: newPage },
    // A folder made here too, in the folder this list is (Writing's own place), named as it is made: Finder's right-click.
    writing && !questionsOnly && { label: 'New folder', keys: '⌃⌘N', run: () => newFolderHere(folder?.id ?? null) },
    // Gems keep their own folders (the owner, 17 Dec): one made on the Gems page, or inside a Gems folder, is a Gems folder.
    !writing && { label: 'New folder', keys: '⌃⌘N', run: () => newFolderHere(inFolder && inFolder.id !== 'unfiled' ? inFolder.id : null, 'gems') },
    sortItem
  ]
  // A row's right-click menu, the same on a row and on a card: one builder for one and for several picked (gemMenu,
  // questionRowMenu), handed every picked row when the one right-clicked is among two or more picked (lib/one-or-many.ts).
  const menuFor = (item: Kept, open = (): void => pick(item.id)): RowItem[] => {
    const on = actsOn(item.id, chosen)
    const acted = on.flatMap((id) => byId.get(id) ?? [])
    const these = acted.length ? acted : [item]
    const selecting: Selecting = { picked: chosenSet.has(item.id), all: allPicked, toggle: () => toggle(item.id), selectAll, clear: () => (chime('off'), setChosen([])) }
    const after = (): void => setChosen([])
    const unsorted = these.filter((one) => one.unsorted).map((one) => one.id)
    const nested = on.some((id) => drawn.current.includes(id))
    return noteMenu(these, {
      open,
      shown: inView.has(item.id) || kept.inView.has(item.id),
      onOpen: (type, id) => ((questionsOnly ? type === 'question' : type === tier) ? pick(id) : onOpen?.(type, id)),
      keep: [unsorted.length > 0 && { label: unsorted.length === 1 ? 'Mark as sorted' : `Mark ${num(unsorted.length)} as sorted`, hint: 'Kept where it is', run: () => (markSorted(unsorted, true), these.length > 1 && after()) }, ...(nested && !these.every((one) => one.tier === tier) ? placeLines(on.map(thing), kept.homes, kept.folders, after) : folding.menu(on))],
      pick: selecting,
      after,
      page: () => startPage(these.map((one) => one.id))
    })
  }
  // What each folder holds, read once for all of them, in this list's order and through its filters and its search.
  const inside = useMemo(() => {
    const by = new Map<string, Kept[]>()
    for (const one of kept.byId.values()) {
      const home = kept.homes[one.id]
      if (home && !one.archivedAt && one.capture?.status !== 'discarded') (by.get(home) ?? by.set(home, []).get(home)!).push(one)
    }
    return by
  }, [kept.byId, kept.homes])
  const round: RoundRows = {
    things: (id) => sortAs(inside.get(id) ?? []).filter((one) => !query.trim() || matches(one.title, query, one.fields)),
    entry: (one, open) => keptEntry(one, () => menuFor(one, open), kept.inView.has(one.id), dateOf(one as Item)),
    picked: (one) => chosenSet.has(one.id),
    click: (event, one) => picking.click(event, one.id),
    query: query.trim(),
    drawn,
    grouped: folding.grouped,
    folds: folding.marks
  }

  // Where the open page lives, said over it: its folder in Folders, or the list's own name, with the lines its row's
  // menu has ("Keep in folder…", "Take out of …"), so the move, its notice and its Undo are the one way (lib/folders.ts).
  const placeOf = (one: Item): React.ReactNode => {
    const section = SECTIONS.find((each) => each.id === (one.tier === 'question' ? 'questions' : tier === 'article' ? 'articles' : 'nuggets'))
    if (!section) return null
    const folder = folderById.get(folderOfItem[one.id] ?? '')
    const thing = { type: (one.tier === 'question' ? 'question' : tier === 'article' ? 'article' : 'nugget') as FolderKind, id: one.id }
    // On a folder's own page the chip names that folder; at Writing's or Gems' top level ('unfiled'), the page.
    const ownPage = !!inFolder && inFolder.id !== 'unfiled'
    return (
      // The chip names the list ↓ ↑ step through: the folder on its own page, else Writing or Gems; where it is kept is said
      // in its menu (one chip naming a folder while stepping through all of Writing read as a contradiction, 20 Nov).
      <PlaceChip label={ownPage && folder ? folder.name : section.label} tip={folder ? `In ${folder.name}` : 'Keep in folder'}
        icon={ownPage && folder ? <FolderIcon folder={folder} /> : <section.icon aria-hidden className="size-3.5 shrink-0" style={{ color: `var(--tt-color-text-${section.tint})` }} />}
        items={[
          folder && !ownPage && { heading: `Kept in ${folder.name}` },
          { label: folder ? 'Move to another folder…' : 'Keep in folder…', run: () => askFolder([thing]) },
          folder && { label: `Take out of ${folder.name}`, hint: tier === 'article' ? 'Stays in Writing' : 'Stays in Gems', run: () => void keepIn([thing], null) }
        ]} />
    )
  }
  const thingOfPick = useRef(thing)
  thingOfPick.current = thing
  // A picked row carried onto a folder of Folders: every picked row goes with it, one notice and one Undo (split-drop.tsx).
  useEffect(() => {
    const onKeep = (event: Event): void => {
      const { folder, thing } = (event as CustomEvent<{ folder: { id: string; name: string }; thing: { type: FolderKind; id: string } }>).detail
      if (chosen.length < 2 || !chosen.includes(thing.id)) return
      event.preventDefault()
      void keepIn(chosen.map(thingOfPick.current), folder).then(() => setChosen([]))
    }
    window.addEventListener('haligtree:keep-drop', onKeep)
    return () => window.removeEventListener('haligtree:keep-drop', onKeep)
  }, [chosen])
  // A row (or every picked row, it among them) carried onto one of this list's folders in the sidebar (split-drop.tsx).
  const moveIntoRef = useRef(folding.moveInto)
  moveIntoRef.current = folding.moveInto
  useEffect(() => {
    const onDrop = (event: Event): void => {
      const { group, ids } = (event as CustomEvent<{ group: string; ids: string[] }>).detail
      const many = ids.length === 1 && chosen.includes(ids[0]) ? chosen : ids
      if (moveIntoRef.current(group, many)) setChosen([])
    }
    window.addEventListener('haligtree:folder-drop', onDrop)
    return () => window.removeEventListener('haligtree:folder-drop', onDrop)
  }, [chosen])
  // A question is drawn as one, with its "?" mark, how long it has been held and its clues.
  // Writing, Gems and Questions list every one of their kind, filed or not (the user, 19 Nov: Gems is "a kind of
  // premium list of things already in my folders"): one in a folder says which, quietly, at the row's right edge,
  // unless Display's "Show folder" is off for this list.
  const placed = (entry: Entry, one: Item): Entry => {
    // On the folder's own page every row is in it: saying so on each row only repeats the page's name.
    // At a page's top level a row kept in the other page's folder (a gem from before Writing and Gems kept theirs apart) names it.
    const home = (inFolder && inFolder.id !== 'unfiled') || view.folders === false ? undefined : folderById.get(folderOfItem[one.id] ?? '')
    return home ? { ...entry, end: <FolderCue home={home} /> } : entry
  }
  const sourced = (entry: Entry, one: Item): Entry => {
    const from = sourceSaid(one)
    return from ? { ...entry, sub: <span className="flex min-w-0 items-center gap-1.5"><span data-row-source className="min-w-0 max-w-[50%] shrink truncate">{from}</span>{entry.sub ? <><span aria-hidden>·</span><span className="min-w-0 truncate">{entry.sub}</span></> : null}</span> } : entry
  }
  const entryOf = (one: Item): Entry => placed(one.tier === 'question' ? questionEntry(one, inView.has(one.id), menuFor(one) as MenuItem[], backOn, questionsOnly && density === 'compact') : sourced(itemEntry(one, () => menuFor(one), dateOf(one)), one), one)
  const entries: [string, Entry[]][] = !listShown && !(open && (pane === 'rail' || boarded)) ? [] : tiles || folder
    ? items.reduce<[string, Entry[]][]>((sections, one) => {
        const card = folders.get(one.id)
        // A folder: the group's own colour and icon, and its first notes small inside it.
        const entry = !card ? entryOf(one) : { ...itemEntry(card.items[0] ?? one), id: one.id, title: card.group.name, tags: [], menu: undefined, sub: plural(card.items.length, tier === 'nugget' ? 'gem' : 'page'), marks: undefined, private: false, wrap: false,
          folder: { icon: card.group.icon, color: card.group.color, count: card.items.length, members: card.items.slice(0, 4).map((item) => itemEntry(item)) } }
        // Grouped by kind or date, the folders first, then the loose tiles in their sections.
        const name = (!card && !folder && heads?.get(one.id)) || ''
        if (sections.at(-1)?.[0] === name) sections.at(-1)![1].push(entry)
        else sections.push([name, [entry]])
        return sections
      }, [])
    : groups.map(([name, list]) => [name, list.map(entryOf)] as [string, Entry[]])
  // Until the notes, your groups and your own order are read, the list and where a note sits in it are not known.
  const listUnread = unloaded(all) || unloaded(noteGroups) || unloaded(order) || (writing && unloaded(pinnedQuestions))
  // Page reads only its own props: `menu` is the side shell's (its one right-click).
  const Shell = (sidebar ? SideShell : Page) as typeof SideShell
  return (
    // The list and the note open beside it come in together, once both are read (lib/reads-in.tsx); sent here for a note, the note never waits for the list.
    <ReadsIn className="contents">
      {/* Folded to a rail: by you, or by a board that needs the room. */}
      {inFolder?.beside && (open || coming) ? null : open && (boarded ? !listOut : pane === 'rail') ? (
        <NoteRail entries={entries.flatMap(([, list]) => list)} cursor={cursor} selected={open.id} onPick={pickRow} onShow={() => (boarded ? setListOut(true) : setPane('list'))} />
      ) : (
      <Shell menu={listMenu} {...(sidebar && { onExtend: picking.extend, onLeaveSearch: () => setSearching(false) })} aside={!!open || !!coming}
        // The count, Display's sort and the list come with the notes and your groups, together.
        waiting={listUnread || !listShown}
        // Sent here for one note: the note is on show at once, and the list comes in whole beside it once read.
        apart={sent}
        title={inFolder?.name ?? (tier === 'nugget' ? 'Gems' : questionsOnly ? 'Questions' : 'Writing')}
        // Questions' lists at the line's left before the count, the pill on the list's box edge and its words on the ink edge as Tasks' tabs (qa/list-edges.mjs).
        // Kept while rows are picked, so picking never moves the line.
        // Questions' tabs float at the pane's foot (FloatingSwitch), so they are no lead: given as one, they left the line's left
        // empty and pushed the count right behind a hairline with nothing before it (3 Dec). The count opens the line, as in Gems.
        lead={givenLead}
        // Every note on show, a folded group's too.
        count={chosen.length || groups.reduce((sum, [, list]) => sum + list.length, 0)}
        search={!chosen.length && (!sidebar || searching || !!query) && <ListSearch fold={sidebar ? false : 'always'} className={sidebar ? 'w-full' : undefined} value={query} onChange={(words) => (setQuery(words), setCursor(-1))} onDone={() => setCursor(0)} placeholder={`Search in ${inFolder?.name ?? (tier === 'nugget' ? 'Gems' : questionsOnly ? 'Questions' : 'Writing')}`} />}
        // One toolbar in every state (qa/list-toolbar-steady.mjs): the page's main action on the line, and its tools
        // (Sort, View as, Read through, Display) always behind the one ⋯, never moved onto the line or off it.
        main={writing && !chosen.length ? (
          // One button, as wide for either word, so nothing beside it moves when the chip changes.
          <Button variant="ghost" size="default" data-new-writing={questionsOnly ? 'question' : 'article'} onClick={newWriting}>
            <Plus className="size-3.5" />
            {/* Words where the line has room; beside a note (a line under 36rem) the icon, its name in the tip and to a screen reader. */}
            <span className="grid @max-[36rem]/line:sr-only [&>*]:col-start-1 [&>*]:row-start-1">
              <span className={questionsOnly ? 'invisible' : undefined}>New page</span>
              <span className={questionsOnly ? undefined : 'invisible'} aria-hidden={!questionsOnly}>New question</span>
            </span>
          </Button>
        ) : undefined}
        tools={chosen.length ? undefined : (
          <>
            {cloneElement(display, { middle: <>
              <Act group="go" icon={BookOpen} label="Read through" tip="One note at a time, full screen, from the highlighted one" keys="⇧⌘R" onSelect={() => setReadFrom(startAt(items, open?.id, cursor))} disabled={!items.length} />
              {menu}
            </> })}
          </>
        )}
        // What is picked always shows: the buttons may fold into ⋯ in a narrow window, the count never does.
        // In a folder holding folders, they are said too: "2 pages" over a list led by a folder of 3 read as a miscount (25 Nov).
        unit={chosen.length ? ['selected', 'selected'] : (tier === 'nugget' ? ['gem', 'gems'] : questionsOnly ? ['question', 'questions'] : ['page', 'pages']).map((word) => (inFolder?.folders ? `${word}, ${plural(inFolder.folders, 'folder')}` : word)) as [string, string]}
        actions={
          chosen.length ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <Act icon={ListTodo} label={chosen.length === 1 ? 'Make it a task' : `Make ${num(chosen.length)} tasks`} tip="A study task for each, linked to its note" onSelect={makeEach}>
                {chosen.length === 1 ? 'Make it a task' : `Make ${num(chosen.length)} tasks`}
              </Act>
              {/* The bar's ⌥-click reads them next; the folded menu says both. */}
              <Tip label="At the end of your reading queue; ⌥-click to read them next">
                <Button variant="ghost" size="default" onClick={(event) => void enqueue(chosen, event.altKey)}>Add to queue</Button>
              </Tip>
              <MenuRows><FoldItem icon={ListPlus} label="Add to the queue" onSelect={() => void enqueue(chosen, false)} /><FoldItem icon={ListStart} label="Read them next" onSelect={() => void enqueue(chosen, true)} /></MenuRows>
              <Act icon={Group} label="Group" tip="Group them here" keys="⌘G" onSelect={() => group(chosen)}>Group</Act>
              <Tip label="Keep them in a folder you pick or make  ⇧⌘M">
                <Button variant="ghost" size="default" onClick={(event) => keepInFolder(event.currentTarget)}>Keep in folder…</Button>
              </Tip>
              <MenuRows><FoldItem icon={FolderInput} label="Keep in folder…" keys="⇧⌘M" onSelect={() => keepInFolder(null)} /></MenuRows>
              {tier === 'nugget' && chosen.every((id) => typeOf(id) === 'nugget') && <Act variant="secondary" icon={FilePlus} label="Start a page" onSelect={() => startPage()}>Start a page</Act>}
              <Act icon={Trash2} label="Move to the Bin" tip={`Into the Bin, where ${chosen.length === 1 ? 'it' : 'they'} can come back`} keys="⌫" onSelect={() => toBin(chosen)}>Move to the Bin</Act>
              {!allPicked && <Act group="select" icon={ListChecks} label="Select all" tip="Every note on show" keys="⌘A" onSelect={selectAll}>Select all</Act>}
              <Act group="select" icon={X} words={false} label="Clear the selection" keys="Esc" onSelect={() => (chime('off'), setChosen([]))} />
            </span>
          ) : (
            <>
              {/* Imported notes left to sort, every group's: the pass through all of them. */}
              {tier === 'article' && unsorted.length > 0 && (
                <Act variant="outline" icon={Inbox} label={`${num(unsorted.length)} to sort`} tip="Go through every imported note not yet sorted: keep, tag, move or bin each" data-sort-all={unsorted.length} onSelect={() => setSorting(unsorted)}>
                  <span aria-hidden className="size-1.5 rounded-full shrink-0 bg-[var(--tt-color-text-orange)]" /><span><Rolling text={unsorted.length} /> to sort</span>
                </Act>
              )}
              {/* Only beside a note, or spread with one set aside: a list on its own has nothing to spread. */}
              <PaneButtons pane={spread ? 'wide' : 'list'} onPane={setPane} open={!!open} back={spread && !!peek} />
            </>
          )
        }
      >
        {!givenLead && questionsOnly && onAsk && <QuestionTabs on={ask ?? 'open'} pick={(one) => (onAsk(one), setCursor(-1))} />}
        <div data-kind-chips className="list-words pt-4 pb-2 empty:hidden">
          {said}
          {questionsOnly && onAsk && <QuestionsSaid on={ask} />}
          {opened && !folder && (
            // Finder's path bar: each part a way up to it (and a place to drop notes into), the last one where you are.
            <nav data-path-bar="" data-folder-open={opened.id} aria-label="Folder path" className="mb-2 flex min-w-0 items-center gap-0.5 text-body">
              {[null, ...path].map((one, at) => {
                const here = at === path.length
                return (
                  <Fragment key={one?.id ?? 'all'}>
                    {at > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground/60" />}
                    <Tip label={here ? '' : at === 0 ? 'Back to everything  ⌘[' : at === path.length - 1 ? `Up to ${one!.name}  ⌘↑` : `Up to ${one!.name}`}>
                    <button type="button" data-path-part={one?.id ?? ''} data-folder-back={at === 0 ? '' : undefined} aria-current={here ? 'page' : undefined} disabled={here}
                      // A note carried onto a part goes up to it (split-drop.tsx), lit while it is over it, as a sidebar folder is.
                      data-folder-drop={here ? undefined : one?.id ?? TOP} data-folder-list={tier}
                      onClick={() => (chime('tuck'), onFolder?.(one?.id ?? null))}
                      // The way back to everything is never cut short ("Wr…"): the places under it give way first.
                      className={`flex ${at === 0 ? 'shrink-0' : 'min-w-0'} items-center gap-1.5 rounded-md px-1.5 py-0.5 ${here ? 'font-medium text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'} data-[queue-hot]:bg-[color-mix(in_oklab,var(--tt-color-text-blue)_16%,transparent)] data-[queue-hot]:text-foreground data-[queue-hot]:ring-1 data-[queue-hot]:ring-[color-mix(in_oklab,var(--tt-color-text-blue)_45%,transparent)]`}>
                      {one && <GroupIcon icon={one.icon} color={one.color} className="size-3.5" />}
                      <span className="truncate">{one ? one.name : tier === 'nugget' ? 'Gems' : 'Writing'}</span>
                    </button>
                    </Tip>
                  </Fragment>
                )
              })}
            </nav>
          )}
          {/* What a folder is, said as a group's rule is: the two told apart by their first line. */}
          {opened && !folder && <p data-folder-said className="-mt-1 mb-2 text-body text-foreground/90"><strong className="font-semibold">A folder:</strong> the one place these notes live. Drag a note in to move it here.</p>}
          {folder && (
            <Tip label="Back out of the folder  ⌘[">
            <button type="button" data-folder-back="" onClick={() => (chime('tuck'), setInGroup(null))}
              className="list-out mb-2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
              <ArrowLeft className="size-3.5" />
              <GroupIcon icon={folder.icon} color={folder.color} className="size-3.5" />
              <span className="font-medium text-foreground">{folder.name}</span>
            </button>
            </Tip>
          )}
          <div className="list-out empty:hidden">{chips}</div>
          {/* A folder's own folders, under its filter, on the list's own edge as they were under its name. */}
          {under && <RoundRowsContext.Provider value={round}>{under}</RoundRowsContext.Provider>}
        </div>
        {/* A folded group shows as its heading even when nothing loose is left, so the list is not empty then.
            Until your groups are read too, nothing: the notes alone would flash as a plain list first. */}
        {unloaded(noteGroups) || !listShown ? null : folderEmpty && !query.trim() ? (
          // An empty folder, opened: the page's own quiet state under its path bar, on the same left edge as it
          // and as every other page's empty block; the folder's own icon for its picture, the button named as the toolbar's.
          <Empty title={`Nothing in ${opened!.name} yet`} arrow={false}
              art={<div data-empty-art="" aria-hidden className="mb-3 flex size-14 items-center">{opened!.icon && !opened!.icon.startsWith('kind:') ? <span className="text-[3.25rem] leading-none">{opened!.icon}</span> : <GroupIcon icon={opened!.icon} color={opened!.color} className="size-14" />}</div>}
              action={<Button variant="secondary" size="sm" data-folder-new-note="" onClick={() => void noteGroupsApi.note(opened!.id).then((id) => id && (chime('promote'), pick(id)))}><Plus className="size-3.5" />{tier === 'nugget' ? 'New gem' : 'New page'}</Button>}>
              Drag notes here, or start one.
            </Empty>
        ) : items.length || (folding.rows && noteGroups.some((one) => one.members.some((id) => all.some((item) => item.id === id && !item.archivedAt)))) ? (
          <SectionHeads.Provider value={sourceHeads}>
          {/* The menu's trigger is the list's own space: round the context's provider, which draws nothing, a right
              click on the empty space found nothing to open on. */}
          <RowMenu list items={listMenu}>
          {/* In the sidebar the room left under the list, never a sidebar's height more under its last row: that let the
              List scroll far past its end, the ↓ saying more was below (the owner, 16 Dec: "why can i scroll that far?"). */}
          <div data-list-space="" className={sidebar ? 'flex-1 pb-6' : 'min-h-full pb-24'}>
          <NoteList groups={entries} density={density} table="nuggets" selected={sidebar ? sidebar.lit : spread ? peek ?? undefined : coming ?? open?.id} cursor={cursor} onCursor={sidebar ? undefined : setCursor} chosen={chosen}
            onPick={pickRow}
            picking={picking} onMove={view.sort === 'manual' ? onMove : undefined} after={glossAfter} columns={questionsOnly && density === 'compact'} className={spread ? 'list-edge my-3' : 'list-edge my-2'}
            folds={folding.rows ? { ...folding.folds(menuFor, entryOf), onNewNote: pick, onSort: setSorting, onSorted: markSorted, onOpenFolder: onFolder ?? undefined, parts: underHeads,
              // Already in your own order, under headings: a row moves among the rows under its own.
              ...(view.sort === 'manual' && heads ? { hint: { name: 'grouped-drag', said: 'Drag a row to move it among the rows under its heading. Hold it on another row to make a group.' } } : {}) } : undefined} />
          </div>
          </RowMenu>
          </SectionHeads.Provider>
        ) : questionsOnly && !unloaded(all) && !all.length ? (
          // No questions yet: the page as it will look, as every other list shows itself.
          <Example tryIt={'press H on a note in your Inbox, or “New question” above. It is held here, gathering dated clues until you know.'}>
            <NoteList groups={[['', exampleQuestions().filter((one) => (ask === 'answered' ? !!one.closedAt : !one.closedAt)).map((one) => questionEntry(one, false, undefined, true, density === 'compact'))]]} density={density} table="nuggets" cursor={-1} onPick={() => undefined} columns={density === 'compact'} className="list-edge my-2" />
          </Example>
        ) : all.length && query.trim() ? (
          (sidebar || inFolder?.folders) && [...inside.entries()].some(([id, list]) => (inFolder?.id === 'unfiled' || (id !== inFolder?.id && pathOf(kept.folders, id).some((one) => one.id === inFolder?.id))) && list.some((one) => matches(one.title, query, one.fields))) ? null : <NoMatch typed={query} what="No title here" />
        ) : inFolder?.aside && !unloaded(all) ? (
          // A folder holding only folders, which the sidebar beside the page already shows: words only, no made-up pages.
          <Empty found title="Only folders in here">Its folders are in the sidebar, under {inFolder.name}.</Empty>
        ) : unloaded(all) ? null : (inFolder && inFolder.id !== 'unfiled') || (!opened && noteGroups.length) ? null : (
          // A folder made, even an empty one, is something made here: its own row stands alone above, its "Empty" saying
          // the rest, and the made-up pages go (the owner, 28 Nov: "should placeholder content be still showing now that
          // i've created a folder").
          // Nothing on show. Only archived ones (after "Start fresh", say): where they went, in words. The made-up gems are
          // for a book that never kept one: among a real book's own, Neo and Marcus Aurelius read as the person's own
          // gems (the owner, 18 Dec, Gems after "Start fresh": "ive just started afresh...?").
          // One empty page either way: a second one, laid out apart, showed for a moment before this one.
          // As the sidebar, one quiet line: the page beside it says the rest. The sidebar drew the same painting and words
          // as the page, word for word (the owner, 18 Dec, Gems after "Start fresh": "what even is this").
          sidebar ? (
            <p data-side-empty="" className="px-2 py-1 text-control text-muted-foreground">
              {all.length && all.every((one) => one.archivedAt) ? 'All in the Archive' : tier === 'nugget' ? 'No gems yet' : 'No pages yet'}
            </p>
          ) : all.length && all.every((one) => one.archivedAt) ? (
            <Empty title={tier === 'nugget' ? 'Your gems are in the Archive' : 'Your pages are in the Archive'}>
              {`Every one you kept is put away, nothing lost. Bring any back from the Archive, or ${tier === 'nugget' ? 'keep a new one from your Inbox with P' : 'start a new one with “New page”'}.`}
            </Empty>
          ) : <Example tryIt={tier === 'nugget' ? 'pick a note in your Inbox list and press P. It lands here, ready to come back to you.' : 'press “New page” above, or pick a few gems with X and choose “Start a page”.'}>
            <NoteList groups={[['', (tier === 'nugget' ? exampleIdeas() : exampleWriting()).map((one) => itemEntry(one))]]} density={density} table="nuggets" cursor={-1} onPick={() => undefined} className="list-edge my-2" />
          </Example>
        )}
      </Shell>
      )}
      {sorting && (
        <ReadThrough items={sorting.map((id) => ({ type: typeOf(id), id }))} sorting onClose={() => setSorting(null)} />
      )}
      {readFrom !== null && (
        <ReadThrough
          items={items.filter((one) => !isGroup(one.id)).map((one) => ({ type: one.tier, id: one.id }))}
          start={readFrom}
          onClose={() => setReadFrom(null)}
          onEdit={(_, id) => {
            setReadFrom(null)
            pick(id)
          }}
        />
      )}
      {coming && coming !== open?.id ? <NoteComing id={coming} title={all.find((one) => one.id === coming)?.title} /> : open && <ShowInListContext.Provider value={showOpen}><Apart type={open.tier} id={open.id} title={open.title} hidden={!!open.private} onBack={() => haligtree.item(open.id).then((fresh) => fresh && setOpen(fresh))}><ItemDetail top={<div data-head-left className="flex min-w-0 items-center gap-2">{placeOf(open)}<ReadsIn apart reading={listUnread} className="contents" data-apart="stepper"><Stepper turns at={walk ? walk.indexOf(open.id) : items.findIndex((one) => one.id === open.id)} total={walk ? walk.length : items.length} onStep={(to) => ((stepped.current = true), pick(walk ? walk[to] : items[to].id))} /></ReadsIn></div>} key={open.id} item={open} board={{ onShown: setBoarded, list: listOut, onList: setListOut }} onOpen={(type, id) => ((questionsOnly ? type === 'question' : type === tier) ? pick(id) : onOpen?.(type, id))} /></Apart></ShowInListContext.Provider>}
    </ReadsIn>
  )
}

/** The open gem, article or question, wherever it is opened: a question is drawn its own way. */
/** What a gem or an article offers besides opening and pinning: its row menu and its note's dots share it. */
/** The ways to open a gem or a page besides a click, for its row's “Open” island and its note's “Open and look”. */
const itemOpens = (item: Item): (MenuItem | { label: string; items: MenuItem[] })[] => [
  // A Word kept as a gem is one word and its meaning, as in the Inbox: nothing to read through or queue up.
  item.kind !== 'word' && { label: 'Read', hint: 'Read it through, its links open in place', run: () => openRead(`${item.tier}:${item.id}`) },
  ...openItems(item.tier, item.id, true),
  // A goal sticks as its own card, with its countdown, not as a gem's.
  { label: 'Stick on the desktop', run: () => stickOnDesktop(item.tier === 'goal' ? 'goal' : 'nugget', item.id) },
  item.kind !== 'word' && queueMenu(item.id)
]

/** What a gem or an article offers besides opening and pinning, for its note's dots, which group the lines by name. */
const itemMenu = (item: Item): (MenuItem | { label: string; items: RowItem[] })[] => [
  { label: item.private ? 'Make it not private' : 'Make it private', run: () => void haligtree.setPrivate('nuggets', item.id, !item.private) },
  ...itemOpens(item),
  item.tier === 'nugget' && { label: 'Change kind…', run: () => void changeKind('nuggets', item.id, item.kind) },
  { label: item.archivedAt ? 'Unarchive' : 'Archive', hint: item.archivedAt ? 'Back in sight' : 'Kept, out of sight', run: () => void archive('nuggets', [item.id], !item.archivedAt) },
  itemExport(item)
]

/**
 * Taking it elsewhere, together, so the menu stays short. In three groups (owner, 27 Nov, "there are issues here"):
 * copying it, its one picture line (the sheet copies or saves, a card or the whole note as it reads), then its files.
 * “Copy title” is here only, not beside it too.
 */
const itemExport = (item: Item): { label: string; items: RowItem[] } => (
  { label: 'Export', items: [
    { label: 'Copy title', run: () => copy(item.title) },
    'separator',
    cardItem({ ...item, body: () => haligtree.item(item.id).then((one) => one?.body), document: `item-${item.id}` }),
    'separator',
    { label: 'Save attachments…', hint: 'Its pictures and files, to a folder', run: () => void saveAttachments([{ table: 'nuggets', id: item.id }]) },
    { label: 'Publish as a website…', hint: 'With the notes it links to, as web pages', run: () => void publishSite(item.id) }
  ] }
)

/**
 * A gem's or a piece of writing's right-click menu, on its own list and on any other (a tag page, the sidebar), in the
 * islands a capture's has (capture-list.tsx `captureMenu`, item 183): keeping it in order, making something of it,
 * opening it, sharing it, the Bin last. A gem is already dealt with, so it has no “Deal with it”. One builder for one and
 * for several picked together (the owner, 12 Dec: "the same job written twice, and the copies disagree"): with several,
 * each line acts on all of them and says how many; what only makes sense for one (Open, Change kind, its link) is left
 * out. `keep`: the list's own lines for them (grouping, marking sorted), with keeping them; `pick`: picking in the list;
 * `after`: with several, lets the picks go once something is done to them.
 */
export const gemMenu = (picked: Item | Item[], open: () => void, { keep = [], turn = [], pick, after = () => undefined, page }: { keep?: RowItem[]; /** The list's own lines for making something of them (a thought, a test). */ turn?: RowItem[]; pick?: Selecting; after?: () => void; /** Gems: a new page from them. */ page?: () => void } = {}): RowItem[] => {
  const all = Array.isArray(picked) ? picked : [picked]
  const item = all[0]
  const one = all.length === 1
  const n = all.length
  const ids = all.map((each) => each.id)
  const things = all.map((each) => ({ type: (each.tier === 'question' ? 'question' : each.tier === 'article' ? 'article' : 'nugget') as FolderKind, id: each.id }))
  const every = (test: (each: Item) => boolean): boolean => all.every(test)
  // Several picked: done to all of them at once, then the picks let go.
  const then = (work: () => unknown): (() => void) => (): void => void Promise.resolve(work()).then(() => one || after())
  const words = every((each) => each.kind === 'word')
  return [
    one && { label: 'Open', keys: '↵', run: open },
    { island: 'Keep', rows: [
      ...keepLines(n, {
        pin: { on: every((each) => !!each.pinnedAt), run: then(() => pinMany('nuggets', ids, !every((each) => !!each.pinnedAt))) },
        folder: () => askFolder(things),
        kind: item.tier === 'nugget' ? () => void changeKind('nuggets', item.id, item.kind) : undefined,
        private: { on: every((each) => !!each.private), run: then(() => privateMany('nuggets', ids, !every((each) => !!each.private))) },
        archive: { on: every((each) => !!each.archivedAt), run: then(() => archive('nuggets', ids, !every((each) => !!each.archivedAt))) }
      }),
      ...keep
    ] },
    { island: 'Turn it into', rows: [
      ...turn,
      ...taskLines(n, () => void makeTasks(all.map((each) => ({ id: each.id, title: each.title, private: !!each.private }))).then((made) => made && after())),
      !!page && every((each) => each.tier === 'nugget') && { label: 'Start a page', hint: one ? 'From this gem' : 'From all of them', run: page }
    ] },
    // Where else it goes, as Tasks' menu names it: under an "Open" row of its own an "Open" heading said the word twice (13 Dec frames).
    { island: 'Elsewhere', rows: one ? itemOpens(item) : [!words && queueMenu(ids)] },
    { island: 'Share', rows: [one && copyLinkItem(`${item.tier}:${item.id}`, item.title), one && itemExport(item), moveToBookItem(ids.map((id) => ({ table: 'nuggets' as const, id })), things)] },
    ...(pick ? ['separator' as const, ...pickLines(n, pick)] : []),
    'separator',
    binItem(all.map((each) => ({ type: each.tier, id: each.id })), one ? undefined : after)
  ]
}

/** Where a page shown as a board is: told whether it shows, and whether the list beside it is out. */
type BoardPlace = { onShown: (shown: boolean) => void; list: boolean; onList: (out: boolean) => void }

export function ItemDetail(props: { item: ItemFull; onOpen?: (type: string, id: string) => void; top?: React.ReactNode; back?: React.ReactNode; board?: BoardPlace }): React.JSX.Element {
  return props.item.tier === 'question' ? <QuestionDetail {...props} /> : <GemDetail {...props} />
}

/** The open gem or article: its words, its glosses, and down the right how it comes back. */
function GemDetail({ item, onOpen, top, back, board: place }: { item: ItemFull; onOpen?: (type: string, id: string) => void; top?: React.ReactNode; back?: React.ReactNode; board?: BoardPlace }): React.JSX.Element {
  // What is around its words (who links to it, its map, the notes like it) comes the frame after them.
  const later = useAfterFirstPaint()
  // A card whose words start with its who (a deck's "Artist?" card answers "Max Ernst") does not say the name again in the margin; "Open Max Ernst's page" stays under it.
  const leadIsWho = typeof item.body === 'string' && !!item.attribution?.trim() && item.body.split('\n').find((line) => line.trim())?.trim() === item.attribution.trim()
  const [prompt, setPrompt] = useState(item.prompt ?? '')
  // Who said it, as typed: saved as the field is left.
  const [source, setSource] = useState(item.attribution ?? '')
  useEffect(() => setSource(item.attribution ?? ''), [item.id, item.attribution])
  const [where, setWhere] = useState(item.medium ?? '')
  useEffect(() => setWhere(item.medium ?? ''), [item.id, item.medium])
  // Each source row is a link until its pencil turns it into its field.
  const [editingWho, setEditingWho] = useState(false)
  const [editingWhere, setEditingWhere] = useState(false)
  useEffect(() => (setEditingWho(false), setEditingWhere(false)), [item.id])
  // Esc leaves a source field as it was: its blur then saves nothing.
  const escaped = useRef(false)
  const leaveOnKeys = (revert: () => void) => (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') return void event.currentTarget.blur()
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    escaped.current = true
    revert()
    event.currentTarget.blur()
  }
  // The page of a PDF its words were kept from: the link in its body is the one truth of which page.
  const pdf = useMemo(() => pdfIn(item.body), [item.body])
  const glossWords = item.glosses.filter((one) => one.author === 'user').reduce((sum, one) => sum + one.body.split(/\s+/).filter(Boolean).length, 0)
  const editor = useRef<Editor | null>(null)
  // A page's margin: who it names, read again a moment after the typing stops, and only when that changed.
  const [named, setNamed] = useState<string[]>([])
  const naming = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(naming.current), [])
  const readNames = (instance: Editor, wait = 600): void => {
    if (item.tier !== 'article') return
    clearTimeout(naming.current)
    naming.current = setTimeout(() => setNamed((was) => {
      const next = namesIn(instance.state.doc, item.attribution)
      return next.join('\n') === was.join('\n') ? was : next
    }), wait)
  }
  // The words as opened or last saved, to tell a real edit from the editor settling.
  const seen = useRef<{ body: string; line: string } | null>(null)
  // An earlier version, shown in place of the editor while you look back; and
  // the words read again after one is restored, with a new key so the editor
  // opens on them.
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  const [restored, setRestored] = useState<{ body: unknown; rev: number } | null>(null)
  // Its words put in whole by the book (two notes joined, and that taken back): read again with a new key, its name
  // and the one loader in their place meanwhile (note-coming.tsx).
  const [rereading, setRereading] = useState(false)
  const reread = (id: string): void => {
    setRereading(true)
    void readAgain(haligtree.item(id), (fresh) => (setRestored((was) => ({ body: fresh ? fresh.body : (was ? was.body : item.body), rev: (was?.rev ?? 0) + 1 })), setRereading(false)))
  }
  // Saved only over the words it was opened on: another window's never lost.
  const words = useSameWords('nuggets', item.id, restored ? restored.body : item.body, (id, words, wordsBase) => haligtree.saveItem(id, { words, wordsBase }), reread)
  useOpenNote({ table: 'nuggets', type: item.tier, id: item.id, kind: item.kind, archived: !!item.archivedAt })
  // Its words seen as a board, in their place, as an Inbox note can be (board-view.tsx).
  const [ready, setReady] = useState<Editor | null>(null)
  // A note opens at its top, not at the last note's scroll: the scroller outlives the note in it. Its own kept place, or Back's, is put back after this.
  useLayoutEffect(() => {
    const box = ready?.view.dom.parentElement
    if (box) box.scrollTop = 0
  }, [item.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const board = useBoard('nuggets', item.id, ready, item.fields)
  // A piece of Writing can be written in the quiet room: only its title and words, over the whole window.
  const room = useWritingRoom(item.tier === 'article' ? ready : null)
  useWritingSound(ready, room.on)
  const boardShown = board.on && !past && !!ready && !ready.isDestroyed
  // The board needs the room: the details step aside while it shows, a click away.
  const [propsOut, setPropsOut] = useState(false)
  // Named by its first line until given a title of its own (`line` is set only then).
  const titled = item.line === null || (item.line === undefined && !!item.title && item.title.trim() !== 'Untitled')
  // What it is called: its title, or with none its first line, or "New note" while empty.
  const name = titled ? item.title : item.line || 'New note'
  const [titling, setTitling] = useState(false)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  useEffect(() => setPropsOut(false), [boardShown])
  // The page's name over the board, not its first heading, which the hidden page reports.
  const onBoard = useRef(false)
  onBoard.current = boardShown
  useEffect(() => {
    if (!boardShown || item.private) return
    showTopTitle(name)
    return () => showTopTitle(null)
  }, [boardShown, name, item.private])
  // What the bar names the page by once its first line is out of sight: nothing while a title of its own stands over
  // the words (always in sight, above the scrolling page), else its title, else that line. Given a title while the line
  // is out, the bar is told at once: the editor tells only when its line changes, and the bar kept the old first line
  // beside the tabs under the new title (13 Dec frames, "Give it a title").
  const lineOut = useRef<string | null>(null)
  const barName = (line: string | null): string | null => (!line || (titled && item.tier === 'article') ? null : titled ? item.title : line)
  useEffect(() => void (lineOut.current && !onBoard.current && showTopTitle(barName(lineOut.current))), [titled, item.title]) // eslint-disable-line react-hooks/exhaustive-deps
  const onShown = place?.onShown
  useEffect(() => {
    onShown?.(boardShown)
    return () => onShown?.(false)
  }, [boardShown, onShown])
  // A cloze: the words you selected, blanked. Two keystrokes and no writing,
  // the cheapest way to make something testable, and right for a name or a
  // number; anything with a "because" in it is better as a question.
  // Picked again with a blank already there, it is one more blank on the same
  // card; a number keeps its unit outside, an "a" or "an" goes in, and an
  // item of a list says what blanking it teaches (lib/blanks.ts).
  const [blankNotes, setBlankNotes] = useState<string[]>([])
  const cloze = (): void => {
    const view = editor.current
    const { from, to } = view?.state.selection ?? { from: 0, to: 0 }
    const words = view?.state.doc.textBetween(from, to).trim()
    if (!view || !words) return refuse('Select the words to blank out first')
    const body = view.getText()
    const had = prompt.includes(BLANK) ? prompt : null
    const made = addBlank(had ?? body, words)
    if (!made) return refuse(had ? 'Those words are already blanked, or the question no longer has them' : 'Select the words to blank out first')
    // The question it had before, back with Undo: a blank never costs the old one.
    const before = item.prompt ?? null
    const list = listItemCount(body, words)
    // One line per blank, naming it, so a second blank's note never hides the first's.
    const said = [
      made.unit ? `the number is blanked and ${quoted(made.unit, 80)} stays showing as the cue` : '',
      made.article ? `${quoted(made.article, 80)} went inside the blank, as it would give the answer away` : '',
      list ? `it is one item of a list of ${list}: blanked one at a time, items teach their place in the list, not the idea, so ask for the whole list, or why each belongs` : ''
    ].filter(Boolean)
    const note = said.length ? `${quoted(made.blanked, 80)}: ${said.join('; ')}.` : ''
    const notesBefore = blankNotes
    setBlankNotes((was) => [...(had ? was : []), ...(note ? [note] : [])])
    setPrompt(made.prompt)
    sayNow(haligtree.saveItem(item.id, { prompt: made.prompt }), had ? 'One more blank on this card' : 'A fill-in-the-blank card: Review will ask it', () => (setPrompt(before ?? ''), setBlankNotes(notesBefore), void haligtree.saveItem(item.id, { prompt: before })))
  }
  const savePrompt = (): void => {
    if ((item.prompt ?? '') === prompt.trim()) return
    const before = item.prompt ?? null
    // Anki's blanks typed with two or more numbers: a card for each number, as Anki makes them.
    const numbers = clozeNumbers(prompt)
    if (numbers.length > 1 && editor.current) {
      const typed = prompt.trim()
      void cardPerNumber(item.id, typed, editor.current.getText(), editor.current.getJSON()).then((split) => {
        if (!split) return
        setPrompt(split.prompt)
        sayNow(haligtree.saveItem(item.id, { prompt: split.prompt }), `${numbers.map((n) => `c${n}`).join(', ')}: ${num(numbers.length)} cards, one for each number`, () => {
          for (const one of split.made) void haligtree.unlift('nugget', one)
          setPrompt(before ?? '')
          void haligtree.saveItem(item.id, { prompt: before })
        })
      })
      return
    }
    void haligtree.saveItem(item.id, { prompt: prompt.trim() || null }).then(() =>
      toast(prompt.trim() ? 'Now tested: it will come up in review' : 'Back to coming up on its own', () => (setPrompt(before ?? ''), void haligtree.saveItem(item.id, { prompt: before })))
    )
  }

  // The quote's own caption, right under it in the page and apart from your words (25 Nov: the owner read four places
  // to write on a gem's page): who said it, signed in a pen's hand (a click changes it), then the page it is on.
  const signed = item.kind === 'quote' && !!item.attribution
  const facts = <SourceFoot part="caption" page={pageIn(item.pageUrl, item.pageName)} who={item.attribution} where={item.medium} quote={item.kind === 'quote'} gem={item.tier === 'nugget'} cite={{ table: 'nuggets', id: item.id, fields: item.fields }} body={item.body} />
  const caption = (signed || item.tier === 'nugget' || item.kind === 'quote') ? (
    <>
      {signed && (
        <Tip label={`Their name opens ${item.attribution}’s page; “said by” changes who said it`}>
          <button type="button" data-signed-edit className="rounded hover:bg-accent" onClick={() => focusField(() => sourceField(document, 'source', '[data-gem-source]'))}>
            <span {...hoverNote('person', item.attribution!)}><Signed who={item.attribution!} where={item.medium} year={fieldOf(item.fields, 'year')} className="private-text" /></span>
          </button>
        </Tip>
      )}
      {facts}
    </>
  ) : undefined

  return (
    <div data-open={item.id} className="note-pane flex min-w-0 flex-[1.4] flex-col overflow-y-auto [--mf-padding:1rem_3.25rem] [--mf-foot-left:2.75rem] [--mf-foot-right:2.75rem] @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[40rem]/page:[--mf-padding:1rem_4.75rem] @[40rem]/page:[--mf-foot-left:4.25rem] @[40rem]/page:[--mf-foot-right:4.25rem] @[56rem]/page:border-l [&>*:first-child]:min-h-[16rem] [&>*:first-child]:shrink-0 @[40rem]/page:[&>*:first-child]:min-h-0 @[40rem]/page:[&>*:first-child]:shrink">
      <div data-voice={voiceOf({ type: item.tier, kind: item.kind, attribution: item.attribution, medium: item.medium, label: name })} data-voice-edge {...room.room} className={`flex min-h-0 min-w-0 flex-1 flex-col pt-6 ${boardShown ? '!min-h-full' : ''}`}>
        <NoteHeader className="-mt-3 mb-1" left={top} back={back} type={item.tier} table="nuggets" id={item.id} copyKey={noteLinkText(`${item.tier}:${item.id}`, name)} onShow={(body, key) => setPast(body === null ? null : { body, key: key ?? '' })}
          onRestored={() => void haligtree.item(item.id).then((fresh) => fresh && setRestored((was) => ({ body: fresh.body, rev: (was?.rev ?? 0) + 1 })))}
          edited={item.updatedAt} captured={item.createdAt} made={item.tier === 'article' ? 'Started' : 'Saved'}
          source={{ who: item.attribution, where: item.medium, year: fieldOf(item.fields, 'year') }}
          pinned={!!item.pinnedAt} onPin={() => pin('nuggets', item.id, !item.pinnedAt)}
          board={board} details={!boardShown} tools={boardShown ? <span ref={setTools} className="contents" /> : undefined} size={past ? undefined : <NoteSize editor={ready} body={item.body} />}
          menu={[
            ...(boardShown ? [
              ...(place ? [{ label: place.list ? 'Hide the list' : 'Show the list', run: () => (chime('tap'), place.onList(!place.list)) }] : []),
              { label: propsOut ? 'Hide details' : 'Show details', run: () => (chime('tap'), setPropsOut(!propsOut)) },
              'separator' as const
            ] : []),
            ...(item.tier === 'article' && !titled && !titling ? [{ label: 'Give it a title', run: () => setTitling(true) }] : []),
            ...(item.tier === 'article' && !boardShown ? [{ label: room.on ? 'Leave the quiet room' : 'Quiet room', keys: '⇧⌘↵', run: room.toggle }, { label: 'Writing tools', items: writerMenu(ready, (text) => toast(text, undefined, 'info')) }, 'separator' as const] : []),
            // Proofread when asked, on any page, in its “Writing tools” as a piece of Writing has it above: never a line of its own too.
            ...(item.tier !== 'article' ? [{ label: 'Writing tools', items: writerMenu(ready, (text) => toast(text, undefined, 'info'), false) }] : []),
            // Where it lives: the one folder picker, beside this menu's button.
            { label: 'Keep in folder…', run: () => askFolder([{ type: item.tier === 'question' ? 'question' : item.tier === 'article' ? 'article' : 'nugget', id: item.id }]) },
            moveToBookItem([{ table: 'nuggets', id: item.id }], [{ type: item.tier === 'question' ? 'question' : item.tier === 'article' ? 'article' : 'nugget', id: item.id }]),
            ...itemMenu(item),
            // Housekeeping last, as on every card's menu.
            'separator', binItem([{ type: item.tier, id: item.id }])
          ]} />
        {room.on && <RoomFoot editor={ready} title={name} id={item.id} proof={item.tier === 'article'} />}
        {/* Any page can be proofread when asked; only Writing offers checking as you write. */}
        <Proofread editor={ready} ask={item.tier !== 'article'} />
        {item.tier === 'article' && (titled || titling) && (
          // As in Apple Notes, a page is named by its first line; a title of its own is shown
          // only once given ("Give it a title" in the page's menu). Cleared, the first line names it again.
          // Wraps as a heading does, so a long title is never cut off at the edge; Enter ends it.
          // Over a board, on the board's own left edge (board-view.tsx's lists and its head), not the reading column's.
          <div className={`${boardShown ? 'px-3 @[40rem]/page:px-6' : 'note-column'} mb-2 shrink-0`}>
          <PlainField
            line
            data-page-title
            label="Title"
            className="block w-full font-heading text-title font-semibold tracking-[-0.018em] text-balance"
            value={titled ? item.title : ''}
            onKey={(event) => event.key === 'Escape' && (event.preventDefault(), (event.target as HTMLElement).blur())}
            autoFocus={titling}
            placeholder={item.line || 'New note'}
            onLeave={() => setTitling(false)}
            onSave={(title) => void (title !== (titled ? item.title : '') && haligtree.saveItem(item.id, { title }))}
          />
          </div>
        )}
        {/* A shared deck's card opened from its gallery or Media: its question first, as Review asks it (the painting, "Artist?"), then its answer. */}
        {item.tier === 'deck' && /!\[[^\]]*\]\([^)]+\)/.test(item.prompt ?? '') && (
          <div data-deck-question className="note-column mb-4 grid shrink-0 justify-items-start gap-2">
            <p className="text-body font-medium text-foreground">{(item.prompt ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()}</p>
            {[...(item.prompt ?? '').matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((one) => (
              <img key={one[1]} src={one[1]} alt="" className="max-h-[55vh] w-auto max-w-full rounded-lg" />
            ))}
          </div>
        )}
        {/* Any other card: its question over its answer, as Review asks it. The answer alone read as a stray line of yours
            (the owner, 16 Dec: "how is this a gem?"). The app's words, set apart: Review's sign and a quiet label. */}
        {item.prompt && !(item.tier === 'deck' && /!\[[^\]]*\]\([^)]+\)/.test(item.prompt)) && !item.lineOf && (
          <div data-card-question data-app-meta className="note-column mb-3 flex shrink-0 items-baseline gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 text-meta text-muted-foreground"><Brain className="size-3.5 translate-y-0.5" />Asks</span>
            <p className="text-body font-medium text-foreground">{item.prompt.replace(/\s+/g, ' ').trim()}</p>
          </div>
        )}
        {past ? (
          <HaligtreeEditor
            key={`past-${past.key}`}
            defaultContent={(past.body as JSONContent | string | null) ?? ''}
            kind="preview"
          />
        ) : rereading ? <NoteWaiting title={name} /> : (
        <div className={boardShown ? 'hidden' : 'contents'}>
        <HaligtreeEditor
          key={restored?.rev ?? 0}
          kind="note"
          backToTop
          // A new page with no name starts in its words: its first line is its name.
          {...(item.tier === 'article' && !titled && !item.line ? { autofocus: 'start' as const } : {})}
          // A tag opens its page: everything carrying it.
          {...notePowers({ table: 'nuggets', id: item.id, kind: item.kind, fields: item.fields, text: name, body: item.body, titled: item.tier === 'article', created: item.createdAt, updated: item.updatedAt, origin: { captureId: item.captureId ?? undefined, attribution: item.attribution, from: item.id }, cites: leadIsWho ? undefined : { who: item.attribution, where: item.medium }, onOpen: (type, id) => onOpen?.(type, id), caption })}
          caretOnOpen
          // A gem's page is a canvas under its quote: one quiet line says where your words go, and a press anywhere
          // in the empty page under it puts the caret there (extensions/body-hint.ts, 25 Nov).
          {...(item.tier === 'nugget' ? { bodyHint: 'What you make of it, in your own words' } : {})}
          // Its first line gone under the bar, the bar names the page as its tab does: by its own title when it has one
          // (an imported page's file name), never by a first heading that says something else.
          onTitleOut={(line) => ((lineOut.current = line), !onBoard.current && showTopTitle(barName(line)))}
          defaultContent={((restored ? restored.body : item.body) as JSONContent | string | null) ?? ''}
          onOpenNote={(link, heading) => onOpen && follow(link, onOpen, heading)}
          after={<ReadsIn apart reading={!later} data-apart="foot">
            {/* What sits under the words (its source, what links here) comes in whole, once its reads are in: a part arriving a beat late moved the foot from the page's bottom up under the words. */}
            {/* Why it was kept, a line of your own: what the Feed brings back with it. */}
            {/* No question yet: the way into Review, said once under the words. */}
            {/* Offered on the day it was kept only: after that, it is not asked again. */}
            {item.tier === 'nugget' && !prompt && !item.supersededBy && recallOffered(item.createdAt) && (
              <AskLine onAsk={(question) => {
                setPrompt(question)
                chime('promote')
                void haligtree.saveItem(item.id, { prompt: question }).then(() =>
                  toast('In Review now: it comes back as a new card', () => (setPrompt(''), void haligtree.saveItem(item.id, { prompt: null }))))
              }} />
            )}
            {/* A card written as a line of a note: the way back to that line, as Review's "Open it at the line" (R). */}
            {item.lineOf && (
              <div data-card-line-from data-app-meta className="note-column mt-5 flex items-center gap-1.5 text-meta text-muted-foreground">
                <Brain className="size-3.5 shrink-0" />
                <span className="whitespace-nowrap text-meta">A line of a note, written as a card</span>
                <button type="button" data-card-line-open onClick={() => openLine(item.lineOf!, item.prompt)}
                  className="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md px-1.5 text-meta font-medium text-(--mf-muted-strong) transition-colors duration-80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.97]">
                  Open it at the line
                </button>
              </div>
            )}
            {/* A gem that is also tested says so, under its words; a study card (made while reading) is in Review only. One click either way.
                The app's own words, never the person's: a small quiet row with Review's sign, set apart from the words above (26 Nov). */}
            {item.prompt && canMoveTier(item) && (
              <div data-gem-or-card={item.tier} data-app-meta className="note-column mt-5 flex items-center gap-1.5 text-meta text-muted-foreground">
                <Brain className="size-3.5 shrink-0" />
                <span className="whitespace-nowrap text-meta">{item.tier === 'card' ? 'A study card: in Review only' : 'Also in Review'}</span>
                {/* A small button, sized to its words: never a field-wide bar, which reads as something to type in. */}
                <Tip label={item.tier === 'card' ? 'In Gems, the Feed and Home too, and still in Review' : 'In Review only: out of Gems, the Feed and Home'}>
                  <button type="button" data-gem-or-card-switch onClick={() => moveTier(item.id, item.tier === 'card' ? 'nugget' : 'card')}
                    className="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md px-1.5 text-meta font-medium text-(--mf-muted-strong) transition-colors duration-80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.97]">
                    {item.tier === 'card' ? 'Keep as a gem' : 'Study only'}
                  </button>
                </Tip>
              </div>
            )}
            <PageThoughts id={item.id} />
            {/* The note's foot band (note-foot.tsx), its source's links last in it: everything by them and from that work. */}
            <NoteFoot id={item.id} editor={ready} related={later} onOpen={onOpen}>
              <div data-chrome data-source-foot className="page-narrow mx-auto mt-10 mb-6 w-full border-t px-[4.5rem] pt-3 empty:hidden [[data-mentions]+&]:-mt-2 [[data-mentions]+&]:border-t-0 [[data-mentions]+&]:pt-0">
                <SourceFoot part="links" page={pageIn(item.pageUrl, item.pageName)} who={item.attribution} where={item.medium} />
              </div>
            </NoteFoot>
          </ReadsIn>}
          onGone={(gone) => {
            if (editor.current === gone) editor.current = null
            setReady((now) => (now === gone ? null : now))
          }}
          onReady={(instance) => {
            editor.current = instance
            setReady(instance)
            readNames(instance, 0)
            seen.current = { body: JSON.stringify(instance.getJSON()), line: firstLineOf(instance.state.doc)?.text ?? '' }
            words.ready(instance)
          }}
          onChange={(body, instance) => {
            editor.current = instance
            readNames(instance)
            // The editor can tidy a document as it opens (a list first, say);
            // that is not an edit, and saving it once wiped a gem's title.
            // Its first line as kept: an open "/" search on it is not yet words of the note (keptDoc).
            const now = { body: JSON.stringify(body), line: firstLineOf(keptDoc(instance.state))?.text ?? '' }
            if (now.body === seen.current?.body) return
            // Named for its first line with words, and only when that line
            // changed: a blank one, or one the title never came from, keeps it.
            const title = item.tier === 'nugget' && now.line && now.line !== seen.current?.line ? now.line : undefined
            seen.current = now
            words.save(body, instance)
            if (title) void haligtree.saveItem(item.id, { title })
          }}
        />
        </div>
        )}
        {boardShown && <Board key={`${item.id}-${restored?.rev ?? 0}`} editor={ready} id={item.id} tools={tools} />}
        {/* A thought on it, pinned under the page, its earlier ones a click away. */}
        {/* From the first frame: its height is the same whatever it holds, and coming a frame late it pushed the page up. */}
        <ThoughtDock id={item.id} hidden={boardShown} />
      </div>

      {/* Written from a folder: what it keeps beside the page to quote from, while its details are put away. */}
      {item.tier === 'article' && !boardShown && <FolderMargin beside id={item.id} editor={() => editor.current} />}
      {(!boardShown || propsOut) && <Props fold={!boardShown}>
        {/* The note's properties head its details, as Linear's issues have them. */}
        <PropertyStrip panel table="nuggets" id={item.id} kind={item.kind} fields={item.fields} text={item.title} created={item.createdAt} updated={item.updatedAt} sourced={!!(item.attribution?.trim() || item.medium?.trim())} cited={!!item.medium?.trim()} />
        {item.tier === 'article' && <Marginalia id={item.id} names={named} editor={() => editor.current} />}
        {/* Written from a folder: what it keeps, to quote from (main/folder-gems.ts). */}
        {item.tier === 'article' && <FolderMargin id={item.id} editor={() => editor.current} />}
        {item.tier === 'nugget' && (
          <>
            <Island compact title="Kind">
              <CaptureKindPicker flat value={item.kind as CaptureType} onChange={(kind) => void changeKind('nuggets', item.id, item.kind, kind)} />
            </Island>
            <KindFields table="nuggets" id={item.id} kind={item.kind} onOpen={onOpen} />
          </>
        )}
        <Aliases table="nuggets" id={item.id} />

        {/* How it comes back, one choice: with a question it is tested in
            Review; without one, a hint now and then, or often (a standing
            principle, the note-to-self's way); or not at all (suspended). */}
        <Island compact title="Comes back">
          <Chips className="flex-wrap px-1 pb-1"
            options={item.prompt
              ? [{ id: 'tested', label: 'In Review, on a schedule' }, { id: 'off', label: 'Not at all' }]
              : [{ id: 'encounter', label: 'Now and then' }, { id: 'pushed', label: 'Often' }, { id: 'off', label: 'Not at all' }]}
            on={(id) => (item.suspended ? id === 'off' : item.prompt ? id === 'tested' : id === (item.mode === 'pushed' ? 'pushed' : 'encounter'))}
            pick={(id) => {
              const now = item.suspended ? 'off' : item.prompt ? 'tested' : item.mode === 'pushed' ? 'pushed' : 'encounter'
              if (id === now) return
              const said: Record<string, string> = { off: 'It will not come back until you choose again', tested: 'Back in Review', encounter: 'It comes back now and then', pushed: 'It comes back often' }
              const back = { suspended: !!item.suspended, mode: item.mode }
              void haligtree.saveItem(item.id, id === 'off' ? { suspended: true } : { suspended: false, ...(id === 'tested' ? {} : { mode: id }) })
                .then(() => (chime(id === 'off' ? 'off' : 'on'), toast(said[id], () => void haligtree.saveItem(item.id, back))))
            }} />
          {/* "Less of this" (the Feed's, or a hint's thumbs down) said in words, with the way back. */}
          <FadedLine type="nugget" id={item.id} className="px-2 pb-1" />
          <Does does="Filled in, Review tests it on a schedule; empty, it comes back now and then" set={!!prompt}>
          <Textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onBlur={savePrompt}
            rows={3}
            placeholder="A question this answers"
            data-ghost-field={prompt ? undefined : ""}
            aria-label="A question this answers"
            className={`resize-none text-control ${GHOST}`}
          />
          </Does>
          <Tip label="Select words in the note first: Review asks you to fill them in">
            <div><Prop icon={SquareDashed} onClick={cloze}>{prompt.includes(BLANK) ? 'Blank more of the selected words' : 'Blank the selected words'}</Prop></div>
          </Tip>
          {prompt.includes(BLANK) && editor.current && (
            <BlankPanel key={prompt} id={item.id} prompt={prompt} text={editor.current.getText()} body={editor.current.getJSON()} notes={blankNotes}
              onPrompt={(next) => (setPrompt(next), void haligtree.saveItem(item.id, { prompt: next }))} />
          )}
          {item.dueAt && <Prop icon={Calendar}>Next review {whenInLine(item.dueAt, false)}</Prop>}
          {!!item.reviewed && <div className="px-2 py-1.5 text-muted-foreground"><ReviewHistory id={item.id} /></div>}
          {item.lapses >= 4 && (
            <p className="px-2 py-1.5 text-xs leading-relaxed text-[var(--tt-color-text-orange)]">
              <Typed text={`Forgotten ${item.lapses} times. That is usually the question, not you: try rewriting it.`} step={28} />
            </p>
          )}
        </Island>

        <Island compact name="Surfacing" title={<Term>Surfacing</Term>}>
          <Prop icon={item.private ? EyeOff : Eye} active={!!item.private} onClick={() => void haligtree.setPrivate('nuggets', item.id, !item.private)}>
            {item.private ? 'Private' : 'Not private'}
          </Prop>
          <Prop icon={Pin} active={!!item.pinnedAt} onClick={() => pin('nuggets', item.id, !item.pinnedAt)} tip="Kept in the sidebar and in quick capture">
            {item.pinnedAt ? 'In Favorites' : 'Add to Favorites'}
          </Prop>
          <RemindMe table="nuggets" id={item.id} at={item.remindAt} />
          <Prop icon={item.archivedAt ? ArchiveRestore : Archive} active={!!item.archivedAt} onClick={() => void archive('nuggets', [item.id], !item.archivedAt)} tip={item.archivedAt ? 'Bring it back' : 'Kept, out of sight'}>
            {item.archivedAt ? 'Unarchive' : 'Archive'}
          </Prop>
        </Island>

        {item.tier === 'nugget' ? (
          <>
            {/* One field for what used to be Context and Why: people could not tell them apart. */}
            <Island compact title="Behind the answer" filled={!!behindOf(item)}>
              <Does does="The picture, the bigger story, why it is so. Shown after the answer in Review" set={!!behindOf(item)}>
              <ContextField id={item.id} value={behindOf(item) || null} className={`resize-none text-control ${GHOST}`} />
              </Does>
            </Island>
            <Island compact title="Grow it">
              {/* Two hundred words of your own beside it is an article written
                  without noticing: said, never automated. */}
              {glossWords >= 200 && (
                <p className="px-2 py-1.5 text-xs leading-relaxed text-[var(--tt-color-text-purple)]">
                  Your thoughts on this gem run to {num(glossWords)} words: that is a page already. Start one and they come with it.
                </p>
              )}
              <Prop icon={Plus} onClick={() => void haligtree.article([item.id]).then((id) => { chime('promote'); toast('A page, from this gem'); onOpen?.('article', id) })}>
                Start a page
              </Prop>
              <StudyThis item={item} />
            </Island>
          </>
        ) : null}
        {later && <Lineage id={item.id} onOpen={onOpen} />}
        {later && <LocalGraph id={item.id} title={item.title} onOpen={onOpen} />}
        {later && pdf && <SameBook pdf={pdf} here={item.id} title={bookOf(item.medium)} />}
        {later && <SimilarNotes id={item.id} onOpen={onOpen} />}
        <Island compact title="Wrong?">
          {item.supersededBy ? (
            <Prop icon={TriangleAlert}>Replaced: out of Review, kept beside what is true</Prop>
          ) : (
            <Supersede item={item} />
          )}
        </Island>
        <Island compact title="Where it came from" filled={!!(item.attribution?.trim() || item.medium?.trim() || pdf)}>
          {/* Who said it opens their page in Sources; the pencil turns it into its field. */}
          <SourceRow icon={Quote} name="source" editing={editingWho} setEditing={setEditingWho}
            label={item.attribution?.trim() ?? ''} tip="Open their page in Sources"
            open={() => (chime('page'), openSource('attribution', item.attribution ?? ''))}>
            {/* Asked the way its kind asks it (Who said it, Who made it), with the names used before offered. */}
            <Remembered key={`w${item.id}`} field="attribution" value={source} data-gem-source autoFocus={editingWho}
              placeholder={asksFor(item.kind as CaptureType, item.title).who ?? 'Who, or where from'}
              className="min-w-0 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground"
              onChange={setSource}
              onKeyDown={leaveOnKeys(() => setSource(item.attribution ?? ''))}
              onBlur={() => {
                setEditingWho(false)
                if (escaped.current) return void (escaped.current = false)
                const next = source.trim() || null
                if (!next && item.kind === 'quote' && item.attribution?.trim()) return askClearWho(item.attribution.trim(), () => haligtree.saveItem(item.id, { attribution: null }), () => setSource(item.attribution ?? ''))
                if (next !== (item.attribution ?? null)) void haligtree.saveItem(item.id, { attribution: next }).then(() => chime('noted')) }} />
          </SourceRow>
          {/* Where it came from (a book, a site): a PDF opens at its page (⌥ beside this one), with its pages previewed on hover; any other source opens its page in Sources. */}
          <SourceRow icon={BookOpen} name="where" editing={editingWhere} setEditing={setEditingWhere}
            label={pdf ? `${bookOf(item.medium) || pdf.name.replace(/\.pdf$/i, '')}, p. ${pdf.page}` : item.medium?.trim() ?? ''}
            tip={pdf ? `Open it at p. ${pdf.page}. ⌥-click opens it beside this` : 'Open its page in Sources'}
            peek={pdf ?? undefined}
            open={(aside) => (pdf ? (chime('page'), openPdf(pdf.src, pdf.name, pdf.page, pdf.mark, aside)) : (chime('page'), openSource('medium', item.medium ?? '')))}>
            <Remembered key={`m${item.id}`} field="medium" value={where} data-gem-where autoFocus={editingWhere}
              placeholder={asksFor(item.kind as CaptureType, item.title).where ?? 'Where from'}
              className="min-w-0 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground"
              onChange={setWhere}
              onKeyDown={leaveOnKeys(() => setWhere(item.medium ?? ''))}
              onBlur={() => { setEditingWhere(false); if (escaped.current) return void (escaped.current = false); const next = where.trim() || null; if (next !== (item.medium ?? null)) void haligtree.saveItem(item.id, { medium: next }).then(() => chime('noted')) }} />
          </SourceRow>
        </Island>
        <Island compact title="Details">
          <Prop icon={Calendar}>Saved {whenInLine(item.createdAt)}</Prop>
          {/* An article made from ideas says so here, with the rest of what it is; one written from scratch needs no line. */}
          {item.tier === 'article' && item.origins.length > 0 && <Prop icon={Layers}>Made from {num(item.origins.length)} gem{item.origins.length === 1 ? '' : 's'}</Prop>}
          <WritingSpent id={item.id} />
          {item.revisions > 0 && <Prop icon={History}>Rewritten {item.revisions === 1 ? 'once' : `${item.revisions} times`}</Prop>}
          <Prop icon={Download} onClick={() => void saveAttachments([{ table: 'nuggets', id: item.id }])}>Save its pictures and files…</Prop>
        </Island>

        {/* Glosses: present-you beside the material, one row each and never an
            edit, so the history of your thinking about it stays readable. */}
        <GlossTimeline id={item.id} />
      </Props>}
    </div>
  )
}


/**
 * A source of a gem, as a link: a click opens it (⌥ beside the page, where it
 * can), and the pencil that shows on hover turns the row into its field,
 * where Enter keeps what is typed and Esc leaves it as it was. Empty, the row
 * is the field, waiting to be filled.
 */
/**
 * The field for who or where beside the page. While it shows as a link it has
 * no field: the row is turned into its field first (quietly, as the click that
 * asked for it already sounded), and it is there to find a moment later.
 * Meant for `focusField`, which asks again until it is.
 */
export function sourceField(scope: ParentNode | null | undefined, name: 'source' | 'where', field: string): HTMLInputElement | null {
  const input = scope?.querySelector<HTMLInputElement>(field)
  if (input) return input
  scope?.querySelector(`[data-source-row="${name}"]`)?.dispatchEvent(new CustomEvent('mf-source-edit'))
  return null
}

export function SourceRow({ icon: Icon, name, label, tip, open, peek, editing, setEditing, children }: {
  icon: React.ComponentType<{ className?: string }>
  name: 'source' | 'where'
  label: string
  tip: string
  open: (aside: boolean) => void
  peek?: { src: string; name: string; page: number }
  editing: boolean
  setEditing: (on: boolean) => void
  children: React.ReactNode
}): React.JSX.Element {
  // Asked for from elsewhere (a quote's signature): turned into its field (`sourceField`).
  const row = useRef<HTMLDivElement>(null)
  const edit = useRef(setEditing)
  edit.current = setEditing
  const shown = !(editing || !label)
  useEffect(() => {
    const at = row.current
    if (!shown || !at) return
    const asked = (): void => edit.current(true)
    at.addEventListener('mf-source-edit', asked)
    return () => at.removeEventListener('mf-source-edit', asked)
  }, [shown])
  if (editing || !label) {
    return (
      <label className="flex cursor-text items-center gap-2 px-2 py-1.5 focus-within:text-foreground hover:bg-accent">
        <Icon className="size-4 shrink-0" />
        {children}
      </label>
    )
  }
  return (
    <div ref={row} data-source-row={name} className="group/source flex items-center hover:bg-accent">
      <Tip label={tip}>
        <button type="button" data-source-link={name}
          data-pdf-peek={peek?.src} data-pdf-peek-name={peek?.name} data-pdf-peek-page={peek?.page}
          onClick={(event) => open(event.altKey)}
          className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-control text-foreground">
          <Icon className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate underline decoration-foreground/25 underline-offset-[3px] group-hover/source:decoration-foreground/60">{label}</span>
        </button>
      </Tip>
      <Tip label="Edit">
        <button type="button" data-source-edit={name} aria-label={name === 'source' ? 'Edit who it came from' : 'Edit where it came from'}
          onClick={() => (chime('tap'), setEditing(true))}
          className="mr-1 shrink-0 rounded-md p-1 text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/source:opacity-100 hover:bg-background/60 hover:text-foreground focus-visible:opacity-100">
          <Pencil className="size-3.5" />
        </button>
      </Tip>
    </div>
  )
}

/**
 * Under a gem with no question: one line saying what a question would do,
 * and a click turns it into the field to write one. Enter keeps it, and the
 * gem joins Review; Escape leaves it as it was.
 */
function AskLine({ onAsk }: { onAsk: (question: string) => void }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  return (
    <div data-chrome data-ask-line className="page-narrow mx-auto mt-6 w-full px-[4.5rem]">
      {asking ? (
        <Input autoFocus placeholder="What question does this answer? Enter keeps it"
          onBlur={() => setAsking(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') return (event.stopPropagation(), setAsking(false))
            const question = event.currentTarget.value.trim()
            if (event.key !== 'Enter' || !question) return
            event.preventDefault()
            setAsking(false)
            onAsk(question)
          }}
          className="h-9 text-control" />
      ) : (
        <button type="button" onClick={() => (chime('tap'), setAsking(true))}
          className="group flex items-center gap-2 rounded-md px-2 py-1 text-left text-control text-muted-foreground transition-colors hover:text-foreground">
          <Brain className="size-4 shrink-0 text-[var(--tt-color-text-purple)]" />
          <span><strong className="font-semibold text-foreground/85 group-hover:text-foreground">Ask yourself something about this,</strong> and it comes back in Review.</span>
        </button>
      )}
    </div>
  )
}

/**
 * A reminder is a pin with a date: pick a time and the item pins itself to the
 * prompt when it comes round. The only kind of nudge that runs on your clock.
 * It can carry a question ("Was it worth it?"), kept as the note's `ask` with its day as `back`: on that day Home's
 * "Returning" shelf asks it and takes your answer in place (kind-back.tsx). This is what the Check back kind was.
 */
export function RemindMe({ table, id, at }: { table: 'captures' | 'nuggets'; id: string; at: string | null }): React.JSX.Element {
  // Linear's picker: say when in words, or take one of four, each showing the
  // date it lands on.
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState('')
  // The question it asks on its day, read when the picker opens.
  const [ask, setAsk] = useState('')
  useEffect(() => void (open && notes.fields(table, id).then((all) => setAsk(typeof all.ask === 'string' ? all.ask : ''))), [open, table, id])
  const nine = (days: number): Date => dayjs().add(days, 'day').hour(9).startOf('hour').toDate()
  const presets: [string, Date][] = [
    ['An hour from now', dayjs().add(1, 'hour').toDate()],
    ['Tomorrow', nine(1)],
    ['Next week', nine(7)],
    ['A month from now', nine(30)]
  ]
  const typed = words.trim() ? (datesIn(/^\d+ \w+$/.test(words.trim()) ? `in ${words}` : words)[0]?.date ?? null) : null
  const set = (date: Date | null): void => {
    setOpen(false)
    setWords('')
    // The reminder it had, back with Undo: a cleared or moved date is never lost to a slip.
    const was = at
    // Its question asked on the day; cleared, nothing asks. A new day asks afresh.
    const question = ask.trim()
    void Promise.all(date && question
      ? [notes.setField(table, id, 'ask', question), notes.setField(table, id, 'back', date.toISOString()), notes.setField(table, id, 'answeredAt', null)]
      : [notes.setField(table, id, 'back', null)])
    void haligtree.remind(table, id, date ? date.toISOString() : null).then(() =>
      (chime(date ? 'pin' : 'off'), toast(date ? `Joins your Favorites ${whenInLine(date.toISOString(), false)}, with a “waiting” chip at the top of quick capture` : 'Reminder cleared', () => void haligtree.remind(table, id, was))))
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent hover:text-foreground">
          <AliveIcon icon={AlarmClockPlusIcon} size={16} />
          <span className="text-control">{at ? `Reminds ${whenInLine(at, false)}` : 'Remind me…'}</span>
        </button>
      </PopoverTrigger>
      {/* The list's Sort / View popover's anatomy (display.tsx), as the marked day's popover has it: the field on top,
          then a small heading over the choices in an island, the way to take it off quietly on the left of the foot. */}
      <PopoverContent align="start" className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`}>
        <input
          autoFocus
          value={words}
          onChange={(event) => setWords(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && typed && set(typed)}
          placeholder="Try: 4 pm, 2 days, in 5 weeks…"
          aria-label="When to remind you"
          className="mb-2 h-9 w-full rounded-lg border bg-transparent px-3 text-body text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-foreground/25"
        />
        <input
          value={ask}
          onChange={(event) => setAsk(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && typed && set(typed)}
          placeholder="Ask me then (optional): was it worth it?"
          aria-label="What to ask you then"
          data-remind-ask
          className="mb-3 h-9 w-full rounded-lg border bg-transparent px-3 text-body text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-foreground/25"
        />
        {/* What it is set to now beside the heading, as the Calendar's Reminder island says it (calendar-events.tsx RemindPicker). */}
        <Island compact title={typed ? 'Reads as' : 'Remind me'} actions={at && !typed ? <span className="text-control font-medium text-foreground">{when(at, false)}</span> : undefined}>
          {/* Typing turns four choices into the one it reads: the island's height glides, as the marked day's found notes do. */}
          <Grows inner="flex flex-col p-1">
            {(typed ? [[words, typed] as [string, Date]] : presets).map(([label, date]) => (
              <button key={label} type="button" onClick={() => set(date)} className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-foreground hover:bg-accent">
                <span className="min-w-0 truncate">{label}</span>
                <span className="shrink-0 text-(--mf-muted-strong) tabular-nums">{moment(date)}{typed && <AskKey label="Return">↵</AskKey>}</span>
              </button>
            ))}
          </Grows>
        </Island>
        {at && (
          <div className="mt-3 flex items-center">
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => set(null)}>Clear the reminder</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Plan to study it: a task to read it by a date, linked, so it is waiting when the task opens. */
function StudyThis({ item }: { item: ItemFull }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  if (!asking) return <Prop icon={BookOpen} onClick={() => setAsking(true)}>Plan to study it…</Prop>
  return (
    <Input
      autoFocus
      placeholder="When will you study it? e.g. thursday 9am"
      onBlur={() => setAsking(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setAsking(false)
        if (event.key !== 'Enter') return
        // One wording with the prompt's: the title, the toast, the sound.
        void makeTask({ item: item.id, text: `Study ${quoted(item.title, 200)} ${event.currentTarget.value}` }, 'A task, with this linked').then(() => setAsking(false))
      }}
      className="h-8 w-auto text-control"
    />
  )
}

/**
 * This turned out to be wrong: write what is true, and the correction becomes a
 * gem of its own while this one leaves review. A falsehood recalled with
 * confidence is worse than one forgotten, and meetings are not textbooks.
 */
function Supersede({ item }: { item: ItemFull }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  if (!open) return <Prop icon={TriangleAlert} onClick={() => setOpen(true)}>This turned out wrong…</Prop>
  return (
    <Textarea
      autoFocus
      rows={2}
      placeholder="What is actually true? Enter to save"
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
        if (event.key !== 'Enter' || event.shiftKey || !event.currentTarget.value.trim()) return
        event.preventDefault()
        const suspended = !!item.suspended
        void haligtree.supersede(item.id, event.currentTarget.value.trim()).then((fixed) => toast('Corrected: the new version is a gem, this one is out of review', () => void haligtree.unsupersede(item.id, fixed, suspended)))
      }}
      className="resize-none text-control"
    />
  )
}

/** A gem's status and rating, read from its kind's fields. */
const propOf = (one: Item): { status?: string; rating?: number } => {
  try {
    const kept = one.fields ? JSON.parse(one.fields) : {}
    return { status: typeof kept.status === 'string' && kept.status.trim() ? kept.status.trim() : undefined, rating: Number(kept.rating) || undefined }
  } catch {
    return {}
  }
}

/**
 * Filter, sort and group for gems or articles, with the Display menu that
 * sets them: the same in the main window and the prompt's Kept tab.
 */

/** `folderCue`: the list's rows say their folder (ItemsView's, off a folder's own page), so Display offers "Show folder". */
export function useItemDisplay(name: string, every: Item[], withGroups = false, folderCue = false, /** A folder's own list: no date headings. */ nested = false): {
  groups: [string, Item[]][]
  display: React.JSX.Element
  /** The orders the list can take, as Display's "Sort" offers them: the list's own right-click offers the same. */
  sorts: Choice[]
  /** The filters set, as chips over the list, and the kinds a click away. */
  chips: React.JSX.Element
  density: Density
  view: View
  setView: (view: View) => void
  /** Drop a row before or after another, in your own order. */
  move: (ids: string[], id: string, target: string, after: boolean) => void
  /** One step up or down in your own order, from the keyboard; false at an end. */
  moveBy: (shown: string[], id: string, by: number) => boolean
  /** Things that stand under a folder in this list, filtered and sorted as it is. */
  sortAs: (list: Kept[]) => Kept[]
  /** Your own order, as a sort: what groups are laid out by. */
  ownOrder: (a: Item, b: Item) => number
  /** Every row and group placed in your own order: where an empty group stands. */
  order: string[]
  /** Switch to your own order, as moving a row does: the way back, when it did switch. */
  mine: () => (() => void) | undefined
  /** Grouped by source: each section's own head (its face, its person, its count, the way to its page). */
  heads: ((name: string, count: number, first: boolean) => React.ReactNode) | null
  /** Grouped by source, a row in "One gem each" names its book or site quietly. */
  sourceSaid: (one: Item) => string | undefined
  /** The date a row stands for: its heading's and its age's. */
  dateOf: (one: Item) => string
  groupings: Choice[]
} {
  // Newest first under date headings to start, as Notebook Navigator's list (Today, Previous 7 days, Previous 30 days,
  // then each year): a sort or grouping the person chose is kept as theirs (useView).
  const [kept, keep] = useView(name, { sort: name === 'article' ? 'changed' : 'newest', group: 'date' })
  // Inside a folder, no date headings: its pages read the same opened as unfolded under it, folders first then its pages
  // (the owner, 26 Nov: one folder's pages under "Previous 7 days" in one place and bare in another broke continuity).
  // Dates head the top of Writing and Gems, where loose recency matters. The kind's one view is shared with the top, so
  // a change made here never writes "None" over the top's dates.
  const view: View = nested && kept.group === 'date' ? { ...kept, group: 'none' } : kept
  // The one date a row stands for, its heading's and its age's alike: its last change where the list goes by change, else its making.
  const dateOf = (one: Item): string => (view.sort === 'changed' || view.sort === 'untouched' ? one.updatedAt ?? one.createdAt : one.createdAt)
  const setView = (next: View): void => keep(nested && kept.group === 'date' && next.group === 'none' ? { ...next, group: 'date' } : next)
  // Archived ones are out of sight until Display's Marked asks for them.
  // Archived ones (and what Start fresh put away) are out of sight everywhere until brought back, or until Display's
  // Marked asks for them (the owner, 24 Nov: "they do not appear anywhere until I have explicitly chosen to resurrect them").
  // Archived ones live only on the Archive page (archive-view.tsx), never in a list, whatever Display says.
  const all = every.filter((one) => !one.archivedAt)
  const folderOf = useFolderOf()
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
    own.move(every.map((one) => one.id), id, target, by > 0, true, view.sort !== 'manual' ? shown : undefined, unsort)
    return true
  }
  const facets: Facet<Item>[] = [
    { key: 'kind', label: 'Kind', options: CAPTURE_TYPES.filter((type) => all.some((one) => one.kind === type.id)).map(({ id, label, icon, tint }) => ({ id, label, icon, tint })), test: (one, kind) => one.kind === kind },
    { key: 'when', label: 'Saved', options: AGES, test: (one, when) => inAge(one.createdAt, when) },
    { key: 'tested', label: 'Review', options: [{ id: 'tested', label: 'Tested' }, { id: 'not', label: 'Not tested' }, { id: 'leech', label: 'Forgotten often' }], test: (one, how) => (how === 'leech' ? one.lapses >= 4 : !!one.prompt === (how === 'tested')) },
    { key: 'flags', label: 'Marked', options: [{ id: 'pinned', label: 'Favorites' }, { id: 'private', label: 'Private' }, { id: 'pushed', label: 'Note to self' }], test: (one, flag) => (flag === 'pinned' ? !!one.pinnedAt : flag === 'private' ? !!one.private : one.mode === 'pushed') },
    // The view before 19 Nov, for anyone who wants it: only what has no folder yet.
    { key: 'folder', label: 'Folder', options: [{ id: 'unfiled', label: 'Only ones not in a folder' }], test: (one) => !folderOf[one.id] }
  ]
  // Status and rating, the properties a kind asks for: filtered and sorted by once any gem has them.
  const statuses = [...new Set(all.map((one) => propOf(one).status).filter((one): one is string => !!one))].sort()
  const rated = all.some((one) => propOf(one).rating)
  if (statuses.length) facets.push({ key: 'status', label: 'Status', options: statuses.map((id) => ({ id, label: id })), test: (one, status) => propOf(one).status === status })
  if (rated) facets.push({ key: 'rating', label: 'Rating', options: [5, 4, 3, 2, 1].map((n) => ({ id: String(n), label: '★'.repeat(n) })), test: (one, n) => propOf(one).rating === Number(n) })
  const ownOrder = (a: Item, b: Item): number => own.compare(a.id, b.id) || b.createdAt.localeCompare(a.createdAt)
  const kinds = facets[0].options.length > 1
  // A word files under its headword ("Petrichor: the smell of rain" under P); anything else under its title.
  const word = (one: Item): string => (one.kind === 'word' ? headword(splitTags(one.title).text).word : one.title)
  // Any property in use is a way to sort (lib/property-sorts.ts).
  const byProp = propertySorts(all, (a, b) => b.createdAt.localeCompare(a.createdAt))
  // Gems by where they came from: its book or site, else its person. Sources with one gem gather in one section,
  // so dozens of one-off websites never bury the books; gems with no source come last.
  const sourced = name === 'nugget' && all.some((one) => !!sourceOf(one))
  // Each source once, however it is spelt (its first spelling names it), as Sources counts it; by the name shown, too.
  const tally = new Map<string, { field: SourceField; name: string; count: number; people: Map<string, number> }>()
  if (sourced && view.group === 'source')
    for (const one of all) {
      const from = sourceOf(one)
      if (!from) continue
      const had = tally.get(from.key) ?? { field: from.field, name: from.name, count: 0, people: new Map<string, number>() }
      had.count++
      const who = one.attribution?.trim()
      if (from.field === 'medium' && who && who !== UNATTRIBUTED) had.people.set(who, (had.people.get(who) ?? 0) + 1)
      tally.set(from.key, had)
    }
  const named = new Map([...tally.values()].map((one) => [one.name, one]))
  const sectionOf = (one: Item): string => {
    const from = sourceOf(one)
    const source = from && tally.get(from.key)
    return !source ? NO_SOURCE : source.count > 1 ? source.name : ONE_EACH
  }
  const orders: Record<string, (a: Item, b: Item) => number> = {
    ...byProp.compare,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    // Newest turned round ('first': a kept 'oldest' is read as Longest unchanged, display.tsx useView).
    first: (a, b) => a.createdAt.localeCompare(b.createdAt),
    changed: (a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt),
    untouched: (a, b) => (a.updatedAt ?? a.createdAt).localeCompare(b.updatedAt ?? b.createdAt),
    name: (a, b) => word(a).localeCompare(word(b), undefined, { sensitivity: 'base' }),
    kind: (a, b) => byKind(a.kind, b.kind) || b.createdAt.localeCompare(a.createdAt),
    due: (a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'),
    rating: (a, b) => (propOf(b).rating ?? 0) - (propOf(a).rating ?? 0) || b.createdAt.localeCompare(a.createdAt),
    manual: ownOrder
  }
  const sortAs = (list: Kept[]): Kept[] => arrange(list as Item[], { ...view, group: 'none' }, facets, orders)[0][1] as Kept[]
  const arranged = arrange(all, view, facets, orders, {
    kind: (one) => CAPTURE_TYPES.find((type) => type.id === one.kind)?.many ?? 'Notes',
    // A list ordered by when it was last touched is headed by that day, or its headings would not run in order.
    date: (one) => period(dateOf(one)),
    letter: (one) => letterOf(word(one)),
    ...(sourced ? { source: sectionOf } : {})
  })
  // Sources by their newest gem (the sort's own order inside each); "One gem each", then "No source", last.
  const newest = (list: Item[]): string => list.reduce((most, one) => (one.createdAt > most ? one.createdAt : most), '')
  const rank = (key: string): number => (key === ONE_EACH ? 1 : key === NO_SOURCE ? 2 : 0)
  const bySource = view.group === 'source' && sourced
  const groups: [string, Item[]][] = !bySource ? arranged
    : arranged.length === 1 && arranged[0][0] === NO_SOURCE ? [['', arranged[0][1]]]
      : [...arranged].sort(([a, one], [b, two]) => rank(a) - rank(b) || newest(two).localeCompare(newest(one)))
  const heads = !bySource ? null : (key: string, count: number, first: boolean): React.ReactNode => {
    const source = named.get(key)
    const room = first ? 'mt-1' : 'mt-5'
    const gems = <span className="shrink-0 font-normal text-muted-foreground tabular-nums">· {plural(count, 'gem')}</span>
    if (!source || rank(key))
      return <div data-group-head={key} data-group-count={count} className={`flex min-h-8 items-center gap-2 px-2 pb-1 text-control font-semibold text-foreground ${room}`}>{key}{gems}</div>
    // The person most of a book's gems name, said after it, quietly.
    const person = [...source.people].sort((a, b) => b[1] - a[1])[0]?.[0]
    return (
      <Tip label={`Open ${key}’s page in Sources`}>
        <button type="button" data-group-head={key} data-group-count={count} data-source-head={source.field} onClick={() => (chime('page'), openSource(source.field, key))}
          className={`group/head mb-1 flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-control transition-colors hover:bg-accent/50 focus-visible:bg-accent/60 focus-visible:outline-none ${room}`}>
          {source.field === 'attribution' ? <Avatar name={key} size={20} /> : <span className="flex size-5 shrink-0 items-center justify-center"><Library aria-hidden className="size-4 text-muted-foreground" /></span>}
          <span className="min-w-0 truncate font-semibold text-foreground">{key}</span>
          {person && <span className="min-w-0 shrink truncate text-muted-foreground">{person}</span>}
          {gems}
          <ArrowUpRight aria-hidden className="ml-auto size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/head:opacity-100 group-focus-visible/head:opacity-100" />
        </button>
      </Tip>
    )
  }
  const sourceSaid = (one: Item): string | undefined => {
    if (!bySource || sectionOf(one) !== ONE_EACH) return undefined
    const from = sourceOf(one)
    // A person is already said on the row; a book or site is not.
    return from?.field === 'medium' ? from.name : undefined
  }
  // Questions are one-line rows in newspaper columns, or the List with each row's picture boxed at its left, and no
  // grid (the user, 20 Nov: "Remove the grid views", then the List back); every other list starts on rows, and a
  // choice made in Display is kept.
  const columned = name === 'question'
  // Columns are for a long list: a few questions are laid down the page as the List, each with how long it has been held,
  // its clues and when it comes back under it. Two questions side by side over an empty page, a line each, read as a grid
  // for two items with no sense of where each stood (3 Dec critique).
  const shownCount = groups.reduce((sum, [, list]) => sum + list.length, 0)
  const density = columned ? (shownCount < FEW_FOR_COLUMNS ? 'list' : columnsOrList(view)) : view.density ?? 'list'
  // By kind only where there is more than one kind; by next review only where something is due for one (pieces of writing never are).
  // Named once: Display's "Sort" and the list's own right-click "Sort" offer the same orders.
  // Recently changed turns round to Longest unchanged on its own row's arrow; Custom order says, while chosen, where folders go.
  const sorts: Choice[] = [{ id: 'newest', label: 'Newest', reverse: { id: 'first', label: 'Oldest' } }, { id: 'changed', label: 'Recently changed', reverse: { id: 'untouched', label: 'Longest unchanged' } }, { id: 'name', label: 'A to Z' }, ...(kinds ? [{ id: 'kind', label: 'Kind' }] : []), ...(all.some((one) => one.dueAt) ? [{ id: 'due', label: 'Next review' }] : []), ...(rated ? [{ id: 'rating', label: 'Highest rated' }] : []), ...byProp.choices, { id: 'manual', label: 'Custom order', hint: withGroups ? 'Folders on top, in your order; then the loose pages, where you put them' : undefined }]
  const groupings: Choice[] = [...(kinds ? [{ id: 'kind', label: 'Kind' }] : []), { id: 'none', label: 'None' }, { id: 'date', label: 'Date' }, ...(sourced ? [{ id: 'source', label: 'Source' }] : []), ...(all.length && all.every((one) => one.kind === 'word') ? [{ id: 'letter', label: 'First letter' }] : [])]
  const display = (
    <Display
      view={view}
      onChange={setView}
      facets={facets}
      // Archived ones too, so Marked can still ask for them.
      items={every}
      count={all.length}
      sorts={sorts}
      // Grouping cuts the loose notes into sections (by kind or date) under the folders: a group is never a folder (qa/list-grouping.mjs).
      groups={groupings}
      density={density}
      onDensity={(next) => setView({ ...view, density: next })}
      {...(columned ? COLUMNS_OR_LIST : {})}
      // Only where a row says its folder: on a folder's own page, in a book with no folders, in a grid of tiles, or a list that draws no cue, it hid nothing.
      folders={folderCue && (density === 'list' || density === 'compact') && every.some((one) => !!folderOf[one.id])}
    />
  )
  const chips = <FilterChips view={view} onChange={setView} facets={facets} />
  return { groups, sortAs, display, sorts, chips, density, view, setView, move, moveBy, ownOrder, order: own.order, mine, heads, sourceSaid, dateOf, groupings }
}

/** Where a gem came from, as Sources files it (main/sources.ts): its book or site, else its person; `key` as Sources keys a page, whatever the case. */
const sourceOf = (one: Item): { field: SourceField; name: string; key: string } | null => {
  const where = one.medium?.trim()
  if (where) return { field: 'medium', name: where, key: `medium:${personKey(where)}` }
  const who = one.attribution?.trim()
  return who && who !== UNATTRIBUTED ? { field: 'attribution', name: who, key: `attribution:${personKey(who)}` } : null
}
const ONE_EACH = 'One gem each'
const NO_SOURCE = 'No source'

/** Each layout's reading order, kept while that layout is the one drawn. */
const ORDER = new WeakMap<Layout, Map<string, number>>()

/**
 * Groups in a kept list. In your own order, as rows, they are drawn: `rows`
 * is what is on show (a folded group's notes left out, which is what the
 * keyboard walks), and `folds` the lines to draw. In any other sort the list
 * is flat, but grouping still works from the menu and ⌃⌘N: it puts the list
 * back in your own order (`toOwn`) to show what it did.
 *
 * What was just done is drawn at once and held until the saved order comes
 * back the same, so nothing jumps back while the save is on its way. Every
 * change says so with a way back.
 */
/** The list itself, as a drop place in the path bar: no folder. */
const TOP = ':top'

export function useFolding(tier: string, every: Item[], ownOrder: (a: Item, b: Item) => number, order: string[], shown: Item[] | null, ordered: boolean, done: () => void, chosen: string[], toOwn: () => (() => void) | undefined, heads?: Map<string, string>, within?: string,
  /** Another kind of list using these groups (Goals): what its rows are called, its menu only the group lines, and its rows kept in the list's own sort (a drag joins or leaves a group, or orders the rows of one part among themselves). */
  kind?: { noun: [string, string] },
  /**
   * The part of the list each row stands in, where a rule of the list's own says so (a goal's day, a page's kind
   * under its heading): a drop never puts a row among another part's rows. In a list of another kind, the rows of
   * one part stand in your own order.
   */
  part?: (id: string) => string | undefined,
  /** A folder's page: only groups holding something of the folder's stand (Writing's empty ones are Writing's). */
  onlyFilled = false): {
  rows: Item[] | null
  /** The list as tiles: each group as one folder, at the top, then the loose notes. */
  tiles: (list: Item[]) => ({ group: NoteGroup; items: Item[] } | { item: Item })[]
  step: (id: string, by: number) => number | null
  /** The group lines of a row's menu: for that row, or every row picked. */
  menu: (ids: string[]) => RowItem[]
  /** A new group of these, named at once. */
  gatherNew: (ids: string[]) => void
  /** The rows drawn by `entryOf` where given (a question as a question), else as a note. */
  folds: (menuFor: (item: Item) => RowItem[], entryOf?: (item: Item) => Entry) => Omit<Folds, 'onNewNote'>
  reveal: (id: string) => boolean
  /** These notes carried onto a folder in the sidebar: into that group, at its end. */
  moveInto: (group: string, ids: string[]) => boolean
  /** A new, empty folder in the one open (or the list itself), its name open for typing. */
  newFolder: () => void
  /** These rows of an unfolded folder in the groups they are in, each group where the first of its rows here stands. */
  grouped: (ids: string[]) => Grouped[]
  marks: Pick<Folds, 'renaming' | 'suggested' | 'onRenaming' | 'born' | 'onFold' | 'noun'>
  /** The folder a note lives in (through any group it is in there), or null for one loose in the list. */
  home: (id: string) => NoteGroup | null
  /** The picked notes (or one) gathered into a new group in place, Figma's ⌘G. */
  groupNew: (ids: string[]) => void
  /** The groups these notes (or groups) are in taken apart, their notes staying where they are: Figma's ⇧⌘G. */
  ungroup: (ids: string[]) => void
} {
  const list = useGroups(tier)
  const folderOf = useFolderOf()
  const everyFolder = useFolders()
  // What a row is, as Folders files it: a question kept in Writing's list is still a question.
  const thingOf = (id: string): FolderKind => (every.find((one) => one.id === id)?.tier === 'question' ? 'question' : tier === 'article' ? 'article' : 'nugget')
  const [held, setHeld] = useState<Layout | null>(null)
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const [renaming, setRenaming] = useState<string | null>(null)
  const [born, setBorn] = useState<string | null>(null)
  const [suggested, setSuggested] = useState<{ id: string; name: string } | null>(null)
  // The groups' keys go in too, where they were put: an empty one stands there, as in the sidebar.
  // Sorted once for the notes, their order and the groups, never on every draw: 2,500 notes took 14 ms a draw.
  const saved = useMemo(() => {
    const rank = new Map(order.map((id, at) => [id, at]))
    return layoutOf([...[...every].sort(ownOrder).map((one) => one.id), ...order.filter(isGroup)].sort((a, b) => (rank.get(a) ?? -1) - (rank.get(b) ?? -1)), list)
  }, [every, order, list]) // eslint-disable-line react-hooks/exhaustive-deps
  // Groups coming apart, drawn going (the Separate fade and slide) before the list closes over them.
  const [parting, setParting] = useState<string[]>([])
  // Every group seen, so one coming apart keeps its name and colour while it goes, and Undo can bring it back as it was.
  const known = useRef(new Map<string, NoteGroup>())
  for (const one of list) known.current.set(one.id, one)
  // What is in each group as well as the order: a group emptied in place reads the same row for row, and was let go
  // before its save came back, so the rows went back into it until then (2,500 "Remove from group" showed late).
  const shape = (one: Layout): string => [flatten(one).join(), ...Object.keys(one.groups).sort().map((id) => `${id}:${one.groups[id].join()}`)].join('\n')
  const savedOrder = shape(saved)
  useEffect(() => void (held && shape(held) === savedOrder && setHeld(null)), [savedOrder, held]) // eslint-disable-line react-hooks/exhaustive-deps
  // Never held for long: a save that came back otherwise is the truth.
  useEffect(() => {
    if (!held) return
    const late = setTimeout(() => setHeld(null), 1500)
    return () => clearTimeout(late)
  }, [held])
  useEffect(() => {
    if (!born) return
    const grown = setTimeout(() => setBorn(null), 900)
    return () => clearTimeout(grown)
  }, [born])
  const layout = held ?? saved
  // The folders in the sidebar's order (side-folders.tsx), so the list and the sidebar never disagree: the list's own
  // layout put a folder where its newest note stood, and 30 folders read upside down beside the sidebar's.
  const sideRank = useMemo(() => {
    const ranked = new Set(order)
    // A drop's layout, held until its save comes back, ranks them as it was let go: ranked by the saved order alone, a
    // group carried to the top was drawn back in its old place until the save came back, then jumped (58).
    const side = held ?? layoutOf([...order, ...list.flatMap((one) => one.members.filter((id) => !ranked.has(id)))], list)
    const rank = new Map<string, number>()
    const walk = (keys: string[]): void => keys.forEach((key) => isGroup(key) && (rank.set(groupId(key), rank.size), walk(side.groups[groupId(key)] ?? [])))
    walk(side.top)
    return rank
  }, [order, list, held])
  // Folders first, then groups, each in the sidebar's order; one just made (not saved yet) after the rest of its kind, so
  // it never shows above the folders for a frame and then jumps down.
  const bySide = (a?: string, b?: string): number => {
    const kind = Number(isFolder(info.get(b ?? '') ?? (list.find((one) => one.id === b)))) - Number(isFolder(info.get(a ?? '') ?? (list.find((one) => one.id === a))))
    return kind || (sideRank.get(a ?? '') ?? Number.MAX_SAFE_INTEGER) - (sideRank.get(b ?? '') ?? Number.MAX_SAFE_INTEGER)
  }
  const info = new Map([...known.current].filter(([id]) => list.some((one) => one.id === id) || parting.includes(id)))
  // A folder is a place: it never unfolds in the list, and what it holds shows only on its own page (folders isolate).
  // A group is a panel in the list, open unless you folded it, as it always was.
  const folders = new Set(list.filter(isFolder).map((one) => one.id))
  const isOpen = (id: string): boolean => !folders.has(id) && (opened[id] ?? !info.get(id)?.folded)
  const shut = new Set(list.filter((one) => !isOpen(one.id)).map((one) => one.id))
  // In your own order, as you laid it out. In any other sort, the groups stay
  // together at the top in your own order, and the sort orders the notes in
  // each and the loose rows under them.
  // A group's `parts` are its notes and its subgroups in order; `items` every note in it, subgroups' too.
  // A subgroup's `items` are every note in it, its own subgroups' too; `parts` how they show.
  type Part = { item: Item } | { sub: string; items: Item[]; parts: Part[] }
  type Block = { group?: string; items: Item[]; parts?: Part[] }
  // A folder opened from the sidebar shows what it holds: its subfolders as the groups, its own notes loose.
  // `own`: drawn in your own order, as it will be once a drop in a sorted list has switched it to “Custom order”.
  const blocks = (from: Layout, list = shown ?? every, root: string | null | undefined = within, own = ordered): Block[] => {
    const visible = new Map(list.map((one) => [one.id, one]))
    const rank = new Map(list.map((one, at) => [one.id, at]))
    // A list of another kind with parts (Goals, by day): the rows of one part stand in your own order, as the layout
    // has them (a drop just made is read off the layout held, so the row is at once where it was put); the list's own
    // sort decides between parts. Rows never placed stand first in their part, as `ownOrder` has them.
    const spot = kind && part ? new Map(flatten(from).map((key, at) => [key, at])) : null
    const bySort = (a: Item, b: Item): number => (spot && part!(a.id) !== undefined && part!(a.id) === part!(b.id) ? (spot.get(a.id) ?? -1) - (spot.get(b.id) ?? -1) : 0) || (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
    // A group's parts, its subgroups' within them, three levels deep; an empty group stands, as a folder does.
    const partsIn = (group: string, depth: number): Part[] => {
      const parts = (from.groups[group] ?? []).flatMap((id): Part[] => {
        if (!isGroup(id)) return visible.has(id) ? [{ item: visible.get(id)! }] : []
        if (depth >= DEPTH) return []
        const inner = partsIn(groupId(id), depth + 1)
        const items = inner.flatMap((one) => ('item' in one ? [one.item] : one.items))
        return kind && !items.length ? [] : [{ sub: groupId(id), items, parts: inner }]
      })
      return own ? parts : [...parts.filter((one): one is Extract<Part, { sub: string }> => 'sub' in one).sort((a, b) => bySide(a.sub, b.sub)), ...parts.filter((one): one is { item: Item } => 'item' in one).sort((a, b) => bySort(a.item, b.item))]
    }
    const laid = (root ? from.groups[root] ?? [] : from.top).flatMap((key): Block[] => {
      if (!isGroup(key)) return visible.has(key) ? [{ items: [visible.get(key)!] }] : []
      const sorted = partsIn(groupId(key), 1)
      const items = sorted.flatMap((one) => ('item' in one ? [one.item] : one.items))
      return [{ group: groupId(key), items, parts: sorted }]
    })
    // Folders first, in your order, as Finder keeps them on top. In your own order a group is a panel among the notes,
    // where you put it (a drop's line showed it there, and the list drew every group above the loose notes: 58); sorted
    // some other way the groups stay together under the folders, and the sort orders the loose notes under them.
    const first = laid.filter((one) => one.group && (!own || folders.has(one.group)))
    const rest = laid.filter((one) => !first.includes(one))
    return [...first.sort((a, b) => bySide(a.group, b.group)), ...(own ? rest : rest.sort((a, b) => bySort(a.items[0], b.items[0])))]
  }
  // What a group shows open: its notes, and each subgroup's while that is open too.
  const onShow = (one: { parts?: Part[] }): Item[] => (one.parts ?? []).flatMap((part) => ('item' in part ? [part.item] : isOpen(part.sub) ? onShow(part) : []))
  // A hand-made group folded shows its heading alone: its notes are not rows until it is unfolded.
  // A list of another kind (Goals' tabs) shows a group only where it holds some of what is on show.
  // A group (a panel, not a folder) stands only where some of its notes are: one whose notes all live in a folder shows
  // on that folder's page, never as an empty box at the top of Writing (25 Nov, groups the folders' move lifted out).
  const stands = (one: Block): boolean => (one.group ? (!kind && !onlyFilled && folders.has(one.group)) || one.items.length > 0 : true)
  const level = (from: Layout, own = ordered): Block[] => blocks(from, undefined, undefined, own).filter(stands)
  const rowsOf = (from: Layout): Item[] => level(from).flatMap((one) => (!one.group ? one.items : isOpen(one.group) ? onShow(one) : []))
  // The rows on show, in order, groups' own rows too: what the list draws, and what a drop's preview says it will draw.
  const keysOf = (from: Block[]): string[] => from.flatMap((one) => (one.group
    ? [KEY + one.group, ...(isOpen(one.group) ? (one.parts ?? []).flatMap((part) => ('item' in part ? [part.item.id] : [KEY + part.sub, ...(isOpen(part.sub) ? part.items.map((item) => item.id) : [])])) : [])]
    : [one.items[0].id]))
  const now = level(layout)
  const keys = keysOf(now)
  // Sorted some other way, a drop starts from the order you see, and switches the list to your own order to keep it, as moving a plain row does.
  const base = ordered ? layout : reorderAs(layout, now.flatMap((one) => (one.group ? [KEY + one.group, ...(one.parts ?? []).flatMap((part) => ('item' in part ? [part.item.id] : [KEY + part.sub, ...part.items.map((item) => item.id)]))] : [one.items[0].id])))
  // A group left unnamed is named for what its notes share: a tag on all of
  // them, or their kind, or else the next free "Group 2", so no two read the same.
  const byId = new Map(every.map((one) => [one.id, one]))
  const titleOf = (one: Item): string => splitTags(one.title).text
  // A name that only counts (Group 3) gets a better one: from what its notes share, else the Mac's Apple Intelligence,
  // if it has it. Asked from its open name field (`loud`), it is offered there, as before. Groups still called "Group 3"
  // when the list opens are named for good, quietly: before, a group clicked away from, or made earlier, stayed
  // "Group 1" (10 Nov).
  const AUTO = /^(Group|Folder) \d+$/
  const namedNow = useRef<{ id: string; name: string; was: string }[]>([])
  const namedSay = useRef<ReturnType<typeof setTimeout>>(undefined)
  const live = useRef({ list, renaming })
  live.current = { list, renaming }
  const offerName = (group: { id: string; name: string; folder?: boolean }, members: string[], loud = true): void => {
    if (!AUTO.test(group.name)) return
    const apply = (name: string): void => {
      // A group made a moment ago may not be in the list yet (a name found at once, with no model to wait on): it still
      // has the name it was made with, and main checks that name again before writing (`ifName`).
      const now = live.current.list.find((one) => one.id === group.id) ?? { name: group.name }
      if (!AUTO.test(now.name) || name.toLowerCase() === now.name.toLowerCase()) return
      // Asked from its name field (a new group, "Rename…"): put in the field, picked, while it is open; left before the
      // answer with the counting name kept, the group takes it all the same (before, it stayed "Group 3" for good).
      if (loud && live.current.renaming === group.id) return void setSuggested({ id: group.id, name })
      // Written only if the group still has the counting name seen here (main/groups.ts `ifName`): a name you typed and
      // kept while the answer was on its way reaches main first, and this one is then dropped (22 Nov, qa/groups.mjs).
      namedByApp(group.id, name)
      void noteGroupsApi.set(group.id, { name, ifName: now.name })
      // Named while you were elsewhere: said once, with Undo, for every group named in the same moment.
      namedNow.current.push({ id: group.id, name, was: now.name })
      clearTimeout(namedSay.current)
      namedSay.current = setTimeout(() => {
        const all = namedNow.current.splice(0)
        if (!all.length) return
        news(all.length === 1 ? `Named “${all[0].name}” from its notes` : `${plural(all.length, 'group')} named from their notes`, () => {
          // Back only where the name is still the one given here: a name typed since stays.
          for (const one of all) void noteGroupsApi.set(one.id, { name: one.was, ifName: one.name })
          chime('undo')
        })
      }, 400)
    }
    const local = naming(members, !!group.folder)
    if (!AUTO.test(local)) return apply(local)
    const titles = members.flatMap((id) => (byId.has(id) ? [titleOf(byId.get(id)!)] : [])).filter((one) => one.trim() && one !== 'Untitled')
    if (titles.length < 2) return
    const taken = (): Set<string> => new Set(live.current.list.map((one) => one.name.toLowerCase()))
    // No model on this Mac, or no answer from it: the main word of each note, never left at "Group 3".
    const fallback = (): void => {
      const name = namesOf(titles)
      if (name && !taken().has(name.toLowerCase())) apply(name)
    }
    void window.api.haligtree<string | null>('ai:group-name', titles).then((said) => {
      const name = cleanName(said, titles, taken())
      if (name) apply(name)
      else fallback()
    }, fallback)
  }
  // Groups still called "Group 3" when the list opens are named quietly, each once ever: a name you give it, even
  // "Group 4", is yours and left alone.
  useEffect(() => {
    for (const group of list) {
      if (!AUTO.test(group.name) || autoTried.has(group.id) || !(layout.groups[group.id]?.length)) continue
      triedNaming(group.id)
      offerName({ id: group.id, name: group.name, folder: isFolder(group) }, layout.groups[group.id] ?? [], false)
    }
  }, [list, layout]) // eslint-disable-line react-hooks/exhaustive-deps
  const naming = (ids: string[], folder = false): string => {
    const notes = ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
    const taken = new Set(list.map((one) => one.name.toLowerCase()))
    const tags = notes.map((one) => splitTags(one.title).tags)
    const tag = tags[0]?.find((one) => tags.every((them) => them.includes(one)))
    const kind = notes.length && notes.every((one) => one.kind === notes[0].kind) && notes[0].kind !== 'note' ? CAPTURE_TYPES.find((one) => one.id === notes[0].kind)?.label : undefined
    const said = tag ? tag[0].toUpperCase() + tag.slice(1) : kind ? `${kind}s` : null
    if (said && !taken.has(said.toLowerCase())) return said
    const shared = sharedWords(notes.map(titleOf))
    if (shared && !taken.has(shared.toLowerCase())) return shared
    const word = folder ? 'Folder' : 'Group'
    let n = list.filter((one) => isFolder(one) === folder).length + 1
    while (taken.has(`${word.toLowerCase()} ${n}`)) n++
    return `${word} ${n}`
  }
  // A drop on a note's middle, or ⌘G, makes a group; ⌃⌘N and "New folder" make a folder.
  const make = (ids: string[] = [], folder = false) => (): { id: string; name: string; folder: boolean } => { const id = crypto.randomUUID(); triedNaming(id); return { id, name: naming(ids, folder), folder } }
  const commit = (raw: Layout, cue: Cue, said?: string, unsort?: () => void, loud = false): void => {
    const was = layout
    // A group this change leaves with one note comes apart, in the same step, and the same Undo. One that already stood
    // with one or none stays: taken apart by a drop somewhere else, the rows under it jumped up as the drop landed.
    const short = Object.keys(was.groups).filter((id) => was.groups[id].length < 2)
    const { layout: next, dissolved } = tidy(raw, new Set([...folders, ...short, ...(raw.make?.folder ? [raw.make.id] : [])]))
    chime(dissolved.length ? 'separate' : cue)
    if (dissolved.length && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.motion !== 'off') {
      setHeld(raw)
      setParting(dissolved)
      setTimeout(() => (setHeld(next), setParting([])), 240)
    } else setHeld(next)
    if (next.make) (setRenaming(next.make.id), setBorn(next.make.id), setSuggested(null), offerName(next.make, next.groups[next.make.id] ?? []))
    done()
    const gone = Object.keys(was.groups).filter((id) => !next.groups[id])
    const revive = gone.flatMap((id) => (known.current.has(id) ? [(({ name, icon, color, folded, folder }) => ({ id, name, icon, color, folded, folder }))(known.current.get(id)!)] : []))
    const apart = dissolved.map((id) => known.current.get(id)?.name).filter(Boolean)
    const back = (): void => {
      // Drawn back at once, as the change itself was.
      setHeld({ top: was.top, groups: was.groups })
      unsort?.()
      // A group this made goes again: emptied, it would stay, as a folder does.
      const made = Object.keys(next.groups).filter((id) => !(id in was.groups))
      void noteGroupsApi.arrange(tier, { top: was.top, groups: was.groups, revive }).then(() => made.forEach((id) => void noteGroupsApi.separate(id)))
    }
    // A new group is drawn in front of you with its name open for typing: no toast, ⌘Z still takes it back. One a drop
    // made (`loud`) says so, with its Undo: a drag can make one you did not mean to.
    // A group gone from the list's shape (taken apart, or left with one note) goes from the book too; a folder stays, as a place.
    // Undo brings it back as it was (`revive`).
    const ended = gone.filter((id) => !folders.has(id))
    void noteGroupsApi.arrange(tier, next).then(() => Promise.all(ended.map((id) => noteGroupsApi.remove(id)))).then(() => said && (next.make && !apart.length && !loud ? quietly(back) : toast(apart.length ? `${said}: ${apart.join(', ')} came apart` : said, back)))
  }
  // A folder never goes inside a group: a group is a panel in a list, a folder a place.
  const folderInGroup = (from: Layout): boolean => Object.entries(from.groups).some(([group, keys]) => !folders.has(group) && keys.some((key) => isGroup(key) && folders.has(groupId(key))))
  // In an open folder, every move keeps what it moves inside that folder.
  const inside = (from: Layout, key: string): boolean => {
    if (!within) return true
    for (let group = groupOf(from, key); group; group = groupOf(from, KEY + group)) if (group === within) return true
    return false
  }
  const step = (id: string, by: number): number | null => {
    // Sorted some other way, there is no own place to step to.
    if (!ordered) return null
    const next = stepLayout(layout, keys, id, by, shut)
    if (!next || !inside(next, id)) return null
    commit(next, 'shift')
    return rowsOf(next).findIndex((one) => one.id === id)
  }
  // Every row's menu asks, so one row needs no sorting, and the order is read
  // once per layout: worked out afresh for each of 2,500 rows, a big list took
  // seconds to open.
  const inOrder = (ids: string[]): string[] => {
    if (ids.length < 2) return ids
    let at = ORDER.get(layout)
    if (!at) ORDER.set(layout, (at = new Map(flatten(layout).map((one, index) => [one, index]))))
    return [...ids].sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0))
  }
  const notes = (n: number): string => (kind ? (n === 1 ? kind.noun[0] : `${num(n)} ${kind.noun[1]}`) : n === 1 ? 'note' : `${num(n)} notes`)
  // Kept in a folder of Folders, picked or made in the one picker (folder-picker.tsx).
  // Beside the first of them, where the keys or the right click left it.
  const gatherNew = (ids: string[]): void => askFolder(inOrder(ids).map((id) => ({ type: thingOf(id), id })), ids[0] ? document.querySelector(`[data-row][data-id="${CSS.escape(ids[0])}"]`) : null)
  // Figma's ⌘G: the picked notes gathered into a group where the first of them is, in the list or folder you are in.
  const groupNew = (ids: string[]): void => {
    const these = inOrder(ids.filter((id) => !isGroup(id)))
    if (these.length < 2) return refuse(`Pick two or more ${kind?.noun[1] ?? 'notes'} to group them`)
    const own = groupOf(layout, these[0])
    // Inside a group already, they make a group inside it (three levels at most); else one where the first note is.
    const next = gather(layout, these[0], these, make(these)(), own ?? null)
    if (!inside(next, these[0])) return refuse(`Pick ${kind?.noun[1] ?? 'notes'} in this folder to group them`)
    commit(next, 'gather', `Grouped ${notes(these.length)}`)
  }
  // Figma's ⇧⌘G: each group the picks are in (or a group's own row) comes apart; its notes stay where it was. One Undo.
  const ungroup = (ids: string[]): void => {
    const apart = new Set<string>()
    for (const id of ids) {
      if (isGroup(id) && !folders.has(groupId(id))) { apart.add(groupId(id)); continue }
      for (let at = groupOf(layout, id); at; at = groupOf(layout, KEY + at)) if (!folders.has(at)) { apart.add(at); break }
    }
    if (!apart.size) return refuse(ids.length > 1 ? 'None of these is in a group' : 'Not in a group')
    const open = (key: string): string[] => (isGroup(key) && apart.has(groupId(key)) ? (layout.groups[groupId(key)] ?? []).flatMap(open) : [key])
    const groups: Record<string, string[]> = {}
    for (const [group, keys] of Object.entries(layout.groups)) if (!apart.has(group)) groups[group] = keys.flatMap(open)
    const names = [...apart].map((id) => info.get(id)?.name).filter(Boolean)
    commit({ top: layout.top.flatMap(open), groups }, 'separate', apart.size === 1 ? `Ungrouped ${names[0] ?? 'the group'}` : `Ungrouped ${num(apart.size)} groups`)
  }
  const menu = (ids: string[]): RowItem[] => {
    const these = inOrder(ids)
    const n = these.length
    const inGroups = these.some((one) => { const at = groupOf(layout, one); return !!at && !folders.has(at) })
    // All in one pass, at the group's end: one at a time went over the whole list for each, and 2,500 took seconds.
    const picked = new Set(these)
    // Groups on show where these notes are (the list, or the open folder), not the one they are all in already.
    const here = groupOf(layout, these[0]) ?? null
    // Only those kept where these notes are: a group in a folder is no place for a note outside it.
    const homeOf = (id?: string): string => (id && folderOf[id]) || ''
    const groupsHere = list.filter((one) => !isFolder(one) && layout.groups[one.id] && (!one.members.length || homeOf(one.members[0]) === homeOf(these[0])) && inside(layout, KEY + one.id) && !these.every((id) => groupOf(layout, id) === one.id) && (groupOf(layout, KEY + one.id) ?? null) === (here && !folders.has(here) ? groupOf(layout, KEY + here) ?? null : here))
    const groupLines: RowItem[] = [
      n > 1 && { label: `Group ${notes(n)}`, keys: '⌘G', run: () => groupNew(these) },
      // The groups in this list (or folder) to put them in, as the old "Move to group" did.
      groupsHere.length > 0 && {
        label: 'Move to group',
        items: groupsHere.map((one) => ({
          label: one.name,
          icon: <GroupIcon icon={one.icon} color={one.color} className="size-3.5" />,
          run: () => commit(moveMany(layout, these, { group: one.id, after: (layout.groups[one.id] ?? []).filter((id) => !picked.has(id)).at(-1) ?? null }), 'gather', `Moved ${notes(n)} to ${one.name}`)
        }))
      },
      inGroups && {
        label: 'Remove from group',
        // Out of each group, just after it, in whatever holds it, in their order: the group stays if two are left.
        run: () => {
          const groupsOf = new Set(these.map((one) => groupOf(layout, one)).filter((one): one is string => !!one && !folders.has(one)))
          commit([...groupsOf].reduce<Layout>((next, own) => moveMany(next, these.filter((one) => groupOf(layout, one) === own), { group: groupOf(next, KEY + own) ?? null, after: KEY + own }), layout), 'separate', `Removed ${notes(n)} from ${groupsOf.size === 1 ? info.get([...groupsOf][0])?.name ?? 'the group' : 'their groups'}`)
        }
      },
      inGroups && { label: 'Ungroup', keys: '⇧⌘G', run: () => ungroup(these) }
    ]
    if (kind) return groupLines
    return [
      ...groupLines,
      // The row's menu (gemMenu) has “Keep in folder…”, “Archive” and “Move to book”, for one or for several, said with
      // the count: not again here (13 Dec, four picked pages offered each of them twice).
      ...placeLines(these.map((id) => ({ type: thingOf(id), id })), folderOf, everyFolder, done)
    ]
  }
  // Between rows, a list with parts (or of another kind) takes one move only: a row among the rows of its own part.
  // Anywhere else its own rule would put the row straight back, so nothing is offered there (the list says why: kept-groups).
  const amongOwn = (ids: string[], target: string): boolean => (part ? !isGroup(target) && ids.every((id) => part(id) !== undefined && part(id) === part(target)) : !kind)
  // Grouped by kind or date, each section of loose notes under its name, with how many are loose in it.
  const sectionOf = (one: Block): string | undefined => (one.group ? undefined : heads?.get(one.items[0].id))
  const loose = new Map<string, number>()
  for (const one of now) if (sectionOf(one)) loose.set(sectionOf(one)!, (loose.get(sectionOf(one)!) ?? 0) + 1)
  const headOf = (one: Block, at: number): [string, number] | undefined => {
    const name = sectionOf(one)
    return name && (at === 0 || sectionOf(now[at - 1]) !== name) ? [name, loose.get(name)!] : undefined
  }
  // Only a move within where it already is needs your own order, laid out as you saw it: sorted, letting go there
  // switches the list to “Custom order”, so what the drop shows is drawn that way (a list of another kind, Goals, keeps
  // its own sort and is drawn so). Joining or leaving a group keeps the sort.
  const reorders = (next: Layout, ids: string[]): boolean => !next.make && groupOf(base, ids[0]) === groupOf(next, ids[0])
  const viewOf = (id: string, members: string[]): GroupView => {
    const group = info.get(id)
    const folder = group ? isFolder(group) : !!layout.make?.folder
    return { id, name: group?.name ?? layout.make?.name ?? (folder ? 'Folder' : 'Group'), folder, icon: group?.icon ?? null, color: group?.color ?? null, open: isOpen(id), members, parting: parting.includes(id), unsorted: members.filter((one) => { const item = byId.get(one); return item?.unsorted && !item.archivedAt }) }
  }
  // What a group's heading answers to, wherever it is drawn: the list, or under an unfolded folder.
  const marks: Pick<Folds, 'renaming' | 'suggested' | 'onRenaming' | 'born' | 'onFold' | 'noun'> = {
    onFold: (group, open) => {
      if (group.folder) return
      setOpened((was) => ({ ...was, [group.id]: open }))
      void noteGroupsApi.set(group.id, { folded: !open })
    },
    renaming,
    suggested,
    // "Rename…" or F2 on a group still called "Group 3" asks for a better name
    // as a new group does, so one made before, or named while Apple
    // Intelligence was slow, can still get one.
    onRenaming: (id) => {
      // Renamed by you: never named for its notes again.
      if (id) triedNaming(id)
      setRenaming(id)
      setSuggested(null)
      const group = id ? info.get(id) : undefined
      if (id && group) offerName({ id, name: group.name }, layout.groups[id] ?? [])
    },
    born,
    noun: kind ? kind.noun[0] : tier === 'nugget' ? 'gem' : 'page',
  }
  const folds = (menuFor: (item: Item) => RowItem[], entryOf: (item: Item) => Entry = (item) => itemEntry(item, () => menuFor(item))): Omit<Folds, 'onNewNote'> => ({
    bundles: now.map((one, at): Bundle => {
      return {
        head: headOf(one, at),
        group: one.group ? viewOf(one.group, one.items.map((item) => item.id)) : undefined,
        entries: one.items.map((item) => entryOf(item)),
        parts: one.parts?.map(function shape(part: Part): KeptPart {
          return 'item' in part ? { entry: entryOf(part.item) } : { group: viewOf(part.sub, part.items.map((item) => item.id)), entries: part.items.map((item) => entryOf(item)), parts: part.parts.map(shape) }
        })
      }
    }),
    preview: (ids, target, how) => {
      const next = dropMany(base, ids, target, how, shut, () => ({ id: 'new', name: '' }))
      // Where the list's own rule places a row, a drop joins, leaves or makes a group, or moves it among the rows of its own part.
      if (next && !next.make && ids.every((id) => groupOf(base, id) === groupOf(next, id)) && !amongOwn(ids, target)) return null
      return next && !sameLayout(next, base) && ids.every((id) => inside(next, id)) && !folderInGroup(next) ? { before: base, after: next, shown: keysOf(level(next, ordered || (!kind && reorders(next, ids)))), root: within ?? null, folders: new Set([...info].filter(([, one]) => isFolder(one)).map(([id]) => id)) } : null
    },
    onDrop: (ids, target, how) => {
      const seen = dropMany(base, ids, target, how, shut, make([target, ...ids]))
      if (!seen || sameLayout(seen, base) || !ids.every((id) => inside(seen, id)) || folderInGroup(seen) || (!seen.make && ids.every((id) => groupOf(base, id) === groupOf(seen, id)) && !amongOwn(ids, target))) return chime('stay')
      // Only a move within where it already is needs your own order, laid out as you saw it. Joining or leaving a
      // group keeps the sort, and your own order as it was: the row takes its sorted place in its new group.
      const reorder = !ordered && reorders(seen, ids)
      const next = ordered || reorder ? seen : dropMany(layout, ids, target, how, shut, make([target, ...ids])) ?? seen
      const unsort = reorder ? toOwn() : undefined
      const active = ids[0]
      const was = isGroup(active) ? undefined : groupOf(layout, active)
      const lands = isGroup(active) ? undefined : groupOf(next, active)
      const name = (id?: string): string => (id && (info.get(id)?.name ?? next.make?.name)) || 'the group'
      const n = ids.length > 1 ? ` ${num(ids.length)}` : ''
      // A group made by a drop shows in front of you with its name open for typing, as it always did: no toast, ⌘Z takes it back.
      // Into a folder they leave the list for its page, as the card said: moved, not added, in the words its menu's
      // “Move to” and a drop on the sidebar's folder say it.
      const away = !!lands && isFolder(info.get(lands))
      commit(next, next.make || (lands && lands !== was) ? 'gather' : was && !lands ? 'separate' : 'shift',
        next.make ? 'Grouped' : lands && lands !== was ? (away ? `Moved ${notes(ids.length)} to ${name(lands)}` : `Added${n} to ${name(lands)}`) : was && !lands ? `Removed${n} from ${name(was)}` : `Moved${n}`, unsort)
    },
    picked: chosen,
    onLetGo: () => done(),
    ordered,
    own: !!kind,
    // Sorted some other way, a row still carries: what that does is said once over the list, so the grip promises nothing else.
    hint: ordered || kind ? undefined : { name: 'sorted-drag', said: 'Drag a row to move it: that puts this list in “Custom order”. Hold it on another row to make a group.' },
    ...marks,
    list: tier,
  })
  const tiles = (list: Item[]): ({ group: NoteGroup; items: Item[] } | { item: Item })[] =>
    blocks(layout, list).filter(stands).flatMap((one): ({ group: NoteGroup; items: Item[] } | { item: Item })[] => (one.group && info.get(one.group) ? [{ group: info.get(one.group)!, items: one.items }] : one.items.map((item) => ({ item }))))
  // The open note's group (and subgroup) opened for now, quietly, when it is shut: its row is never out of sight.
  const reveal = (id: string): boolean => {
    const one = blocks(layout).find((block) => block.group && block.items.some((item) => item.id === id))
    if (!one?.group) return false
    // Every subgroup on the way to it, outermost first.
    const path: string[] = []
    for (let parts = one.parts; parts; ) {
      const sub = parts.find((part): part is Extract<Part, { sub: string }> => 'sub' in part && part.items.some((item) => item.id === id))
      if (!sub) break
      path.push(sub.sub)
      parts = sub.parts
    }
    const shutOnes = [one.group, ...path].filter((group): group is string => !!group && !isOpen(group))
    if (shutOnes.length) setOpened((was) => ({ ...was, ...Object.fromEntries(shutOnes.map((group) => [group, true])) }))
    return true
  }
  const moveInto = (group: string, ids: string[]): boolean => {
    // Onto the list's own name in the path bar: out of every folder, to the list itself.
    if (group === TOP) {
      const these = inOrder(ids.filter((id) => groupOf(layout, id)))
      if (!these.length) return (refuse('Already in no folder'), true)
      commit(moveMany(layout, these, { group: null, after: layout.top.filter((one) => !these.includes(one)).at(-1) ?? null }), 'separate', `Moved ${notes(these.length)} out of its folder`)
      return true
    }
    const target = list.find((one) => one.id === group)
    const these = inOrder(ids.filter((id) => groupOf(layout, id) !== group))
    if (!target || !layout.groups[group]) return false
    if (!these.length) return (refuse(`Already in ${target.name}`), true)
    const picked = new Set(these)
    commit(moveMany(layout, these, { group, after: (layout.groups[group] ?? []).filter((one) => !picked.has(one)).at(-1) ?? null }), 'gather', `Moved ${notes(these.length)} to ${target.name}`)
    return true
  }
  const newFolder = (): void => newFolderHere(null, tier === 'nugget' ? 'gems' : 'writing')
  const home = (id: string): NoteGroup | null => {
    for (let at = groupOf(layout, id), up = 0; at && up < 8; at = groupOf(layout, KEY + at), up++) if (folders.has(at)) return info.get(at) ?? null
    return null
  }
  const grouped = (ids: string[]): Grouped[] => {
    const here = new Set(ids)
    const within = (group: string): Grouped[] => (layout.groups[group] ?? []).flatMap((key): Grouped[] => {
      if (!isGroup(key)) return here.has(key) ? [key] : []
      const parts = within(groupId(key))
      return parts.length ? [{ group: viewOf(groupId(key), parts.flatMap(idsIn)), parts }] : []
    })
    const drawn = new Set<string>()
    return ids.flatMap((id): Grouped[] => {
      let outer: string | undefined
      for (let at = groupOf(layout, id); at && !folders.has(at); at = groupOf(layout, KEY + at)) outer = at
      if (!outer) return [id]
      if (drawn.has(outer)) return []
      drawn.add(outer)
      const parts = within(outer)
      return [{ group: viewOf(outer, parts.flatMap(idsIn)), parts }]
    })
  }
  return { rows: shown ? rowsOf(layout) : null, grouped, marks, tiles, step, menu, gatherNew, groupNew, ungroup, folds, reveal, moveInto, newFolder, home }
}

