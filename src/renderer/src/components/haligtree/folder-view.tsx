import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { isNodeEmpty, type Editor, type JSONContent } from '@tiptap/react'
import { HaligtreeEditor } from './haligtree-editor'
import { saveImage } from '@/extensions/image-drop'
import { pickFiles } from '@/lib/pick-files'
import { isKey } from '@/lib/keys'
import { sayNow, undoably } from './ui'
import { ChevronRight, ListTodo, PenLine, FolderPlus, ImagePlus, Layers, MoreHorizontal, Text } from 'lucide-react'
import { OnceHint } from './page-hint'
import { folderProjectItem, useProjects } from '@/lib/projects'
import { FolderGems, FolderGemsOffer, useGemsOfferItem } from './folder-gems'
import { CoverBlur, CoverDrag, CoverMenu, useCoverY } from './scenery'
import { Act, Grows, Island, Page, Tip, refuse } from './ui'
import { Example } from './example'
import { EXAMPLE, exampleIdeas, exampleInbox } from '@/lib/examples'
import { FinderDrop } from './carry'
import { quoted } from '../../../../main/clip'
import { FolderCue } from './items-view'
import { fromCapture, keptEntry, type Kept } from './inside-folders'
import { useCaptures } from '../capture-list'
import { NoteList, type Entry } from './note-list'
import { CapturesView } from './captures-view'
import { TabChips } from './tab-chips'
import { FolderIcon } from './kept-groups'
import { RowMenu, openFromGrip, type RowItem } from './row-menu'
import { cn } from '@/lib/cn'
import { useFullMenu } from './side-menu'
import { chime } from '@/lib/sound'
import { showIn } from '@/lib/same-words'
import { NO_TASKS, haligtree, unloaded, useLive, type KeptNote } from '@/lib/haligtree'
import { folders, gatherItem, writeFrom, pathOf, passagesItem, useCaptureFolderOf, useFolders, usePassages, type Folder, type FolderItem, type FolderKind, type Side } from '@/lib/folders'
import { FolderRows, TOP_DROP, folderDrop, newFolderHere, pageOf } from './side-folder-section'
import { calendarInk, events, useCalendars } from '@/lib/events'
import { clock } from '@/lib/clock'
import { dayjs, num } from '../../../../main/dates'
import { InkDot } from './dot'


/**
 * Writing, one place for what you write and keep, as Apple Notes and Finder have it: at its top level (`focus` empty)
 * the folders first, then the notes in no folder, loose; a folder opens to its own page with the same look, the folders
 * inside it first. Every note is one kind (18 Dec): a note kept here is a note of the Inbox's, drawn by the Inbox's own
 * row. Recent (its ribbon icon or row) is every note and gem, newest first. A folder shows only what is inside it
 * (folders isolate). What is archived stays in its folder, under "Show archived (N)".
 */
export function FoldersView({ focus, note, tab, onTab, onOpen, onPlace, sideTree }: { focus?: string; /** The note open beside the folder's list (the step's focus, as Writing keeps it). */ note?: string; tab?: string; onTab: (tab: string) => void; /** With `folder`: opened in that folder's page (a subfolder's own row unfolded here). */ onOpen: (type: string, id: string, folder?: string) => void; onPlace: (id: string | null) => void
  /** The sidebar beside the page shows Writing's folders as a tree: Writing's top level draws no folder rows then. A
   *  folder's own page always shows the folders inside it (the owner, 16 Dec: "if a folder has folders, i should see
   *  them in their page"; they were left to the sidebar's tree alone). Writing's top level lists every page and gem, newest-edited first, each naming its folder; a folder's page lists only its own notes. */
  sideTree?: boolean }): React.JSX.Element {
  const all = useFolders()
  const top = !focus || focus === 'all' || focus === 'unfiled'
  const page = <OneFolder key={top ? TOP : focus} id={top ? TOP : focus} note={note} all={all} tab={tab} onTab={onTab} onOpen={onOpen} onPlace={onPlace} beside={sideTree} />
  return <FinderDrop words="Drop to add to Writing" onDrop={(files) => void toWriting(files)}>{page}</FinderDrop>
}

/** What Writing takes from a drop: what the menu bar's import makes notes of (Markdown, text and Word files). */
const WRITES = /\.(md|markdown|txt|docx|doc|rtf|odt)$/i

/**
 * Files carried in from Finder onto Writing: Markdown, text and Word files come in as notes by the menu bar's own import,
 * whose card says where they went ("kept in “Markdown”, in Writing"). Any other file is said back plainly, with where it
 * does go, never dropped in silence.
 */
async function toWriting(files: File[]): Promise<void> {
  const left = files.filter((file) => !WRITES.test(file.name))
  if (left.length) refuse(`${left.length === 1 ? quoted(left[0].name, 41) : `${num(left.length)} files`} did not come in. Writing takes Markdown, text and Word files; books go on Books, and any other file on Files.`)
  const kept = files.filter((file) => WRITES.test(file.name))
  if (!kept.length) return
  // By path, as Finder gives them; a Markdown or text file another app handed over with no path, by its words.
  const items = await Promise.all(kept.map(async (file) => {
    const path = window.api.pathOf(file)
    return path ? { path } : { name: file.name, text: await file.text() }
  }))
  await window.api.importWriting(items)
}

/** Writing's top level: what is in no folder (folders.ts `folderItems`), never a folder of its own. */
const TOP = 'unfiled'

/**
 * A folder's kinds: its notes (a gem and a question are notes, kept things, 19 Dec), and at Writing's top, Edited.
 * Tasks stay in Tasks.
 */
type KindTab = 'notes' | 'recent'
const KIND_TABS: { id: KindTab; label: string; types: FolderKind[] }[] = [
  { id: 'notes', label: 'Notes', types: ['capture'] }
]
/** The tab of a folder's page that holds a kind of thing (a note is under Notes): for opening one there. */
export const tabOfKind = (type: string): KindTab | undefined => KIND_TABS.find((kind) => kind.types.includes(type as FolderKind))?.id

/**
 * One folder's page (or Writing's top level): Writing's own list, Gems' or the Inbox's, each the same component with
 * its rows, pictures, groups, sort, display, keys, picking and the note opened beside it, holding only what this
 * folder keeps. A switch at the line's left picks the kind (one shown at a time, as Tasks' tabs are); over the list,
 * where the folder is, its one fact and the folders inside it. Never a list of its own (the user, 19 Nov: "what a
 * downgrade", beside Writing).
 */
function OneFolder({ id, note, all, tab, onTab, onOpen, onPlace, beside }: { id: string; note?: string; all: Folder[]; tab?: string; onTab: (tab: string) => void; onOpen: (type: string, id: string, folder?: string) => void; onPlace: (id: string | null) => void; /** The sidebar's tree is beside the page: a note opened here has the page to itself, no list of the same notes beside it. */ beside?: boolean }): React.JSX.Element {
  const items = useLive(() => folders.items(id), null as FolderItem[] | null, [id], undefined, `folders:items:${id}`)
  // "Add words" asked for from the head's actions: the words' editor opens under the path, the caret in it.
  const [writing, setWriting] = useState(false)
  // The lines its gem offer opened ("See them"), under the head.
  const [gemsOpen, setGemsOpen] = useState(false)
  const ofCaptures = useLive(() => folders.of('captures'), {} as Record<string, string>, [], undefined, 'folders:of:captures')
  useCalendars()
  const top = id === TOP
  const coming = useLive(() => (top ? Promise.resolve(null) : events.ofFolder(id)), null as Awaited<ReturnType<typeof events.ofFolder>> | null, [id])
  // The Anki decks brought in here: listed in an island of their own, each studied on Review's Decks shelf.
  const decks = useLive(() => (top ? Promise.resolve([]) : folders.decks(id)), [] as { deck: string; cards: number }[], [id], undefined, `folders:decks:${id}`)
  const folder = all.find((one) => one.id === id)
  const projects = useProjects()
  const path = top ? [] : pathOf(all, id)
  // Every folder is Writing's since kept things (19 Dec): Gems keeps groups, never folders.
  const side = 'writing' as const
  const inside = all.filter((one) => (one.parent ?? null) === (top ? null : id) && !one.archived)
  const passages = usePassages()
  const name = top ? 'Writing' : folder?.name ?? 'Folder'
  const shown = (items ?? []).filter((one) => !one.archived && one.type !== 'task')
  const counted = KIND_TABS.map((kind) => ({ ...kind, n: shown.filter((one) => kind.types.includes(one.type)).length }))
  // Only the kinds it holds are tabs ("Pages 0" offered nothing); holding nothing, its list is Pages', where "New page"
  // is. Writing's top level always has Edited last: every page and gem, wherever it is kept.
  // The kind on show stays a tab while you are on it, emptied or not (the owner, 6 Dec: the last page in Writing put in
  // the Bin, and the page under "Writing" turned into its Gems, the Pages tab gone): it goes once you leave it.
  // The tabs are read from what this folder holds alone, never from whether the sidebar's tree is beside the page: with
  // Writing unfolded in the sidebar the row read "Edited Gems", Pages gone and the rest moved under the pointer (the
  // owner, 16 Dec: "this is an obvious bug"). Beside the tree only the folder rows go (`rows`, below); the tabs stay put.
  const [showing, setShowing] = useState<{ id: string; on: string } | null>(null)
  // Only what was on show in this visit: the tab kept from an earlier one (`tab`) brought back an empty "Notes" with
  // "Nothing here yet" under Writing's folders (the owner, 6 Dec: "why do you keep doing half jobs").
  const stay = showing?.id === id ? showing.on : null
  const islands = counted.filter((one) => one.n || one.id === stay)
  // "Edited": newest edited first. "Recent" is the Recent page's word for what was opened lately and "Newest" quick
  // capture's for what was made lately, one meaning a word (13 Dec).
  const recentTab = { id: 'recent' as const, label: 'Edited', types: [] as FolderKind[], n: undefined }
  const tabs = [...(islands.length ? islands : counted.filter((one) => one.id === 'notes')), ...(top ? [recentTab] : [])]
  // The note open beside it says which kind is on show, when no tab was asked for: a gem opened here is among the gems.
  const noteKind = tabOfKind(shown.find((one) => one.id === note)?.type ?? '')
  const on = (tabs.find((one) => one.id === tab) ?? tabs.find((one) => one.id === noteKind) ?? tabs[0]).id
  // Only once its list has come in: while it loads every kind counts 0, so the tab on show is the empty Pages, and
  // keeping that held an empty "Pages" open over a folder of notes, hit or miss with how fast the list came (6 Dec).
  if (items !== null && (showing?.id !== id || showing.on !== on)) setShowing({ id, on })
  const kinds = tabs.length > 1 ? (
    <div data-list-tabs data-folder-kinds="" className="flex shrink-0" style={{ marginLeft: 'calc(var(--list-edge) - var(--list-ink))' }}>
      {/* At Writing's top level the tabs hold only what is in no folder (folders.ts, 'unfiled'), while the sidebar's
          "Gems 122" counts them all: "Gems 115" beside it read as a wrong number (3 Dec). So the tab carries no count:
          it is the plain "Notes" or "Gems" (the owner, 3 Dec, of "Unfiled pages": "wtf is this?"), the count is the
          line's ("11 notes, 7 folders"), and its tip says it holds what is in no folder. */}
      <TabChips name="folder-kinds" tabs={tabs.map((one) => ({ value: one.id, label: one.label, count: top ? undefined : one.n, ...(top && one.n !== undefined ? { tip: `${num(one.n)} in no folder; the sidebar counts those inside folders too` } : {}) }))} value={on} onChange={(next) => onTab(next)} />
    </div>
  ) : undefined
  // Asked for, never offered as chips: quiet icons in the head's actions, seen while the head is pointed at (the user,
  // 21 Nov: "Add a cover" over the path and "Add words" under it read as bolted on). Their room is kept, so nothing moves.
  const quiet = 'flex size-6 cursor-pointer items-center justify-center rounded-md opacity-0 transition-opacity duration-150 group-hover/head:opacity-100 focus-within:opacity-100 focus-visible:opacity-100 hover:bg-accent hover:text-foreground'
  // In a narrow list (beside an open page) the head is one line: the path, then one "…" holding what the wide head
  // shows as buttons (the owner, 25 Nov: four stacked rows over a narrow list). Narrow is the head's own width (@container).
  const gemsItem = useGemsOfferItem(folder, () => setGemsOpen(true))
  const narrowMenu = (): RowItem[] => {
    return [
      gemsItem && { label: gemsItem.label, hint: gemsItem.hint, run: gemsItem.run },
      gemsItem && 'separator',
      folder && gatherItem(folder),
      path.length < 6 && { label: 'New folder', run: () => newFolderHere(top ? null : id) },
      // Writing's own ⋯: the app-kept Passages folder shown or hidden (the owner, 19 Dec: "make it initially hidden").
      top && passagesItem(passages)
    ]
  }
  const head = (
    <div data-folder-head="" className="group/head @container/head">
      {/* Over its name, its cover, as a Notion page's. */}
      {folder?.cover && <FolderFront key={`${folder.id}:cover`} folder={folder} part="cover" />}
      <FolderPath trail={top ? null : path.slice(0, -1)} side={side} onPlace={onPlace} here={<>{folder && <FolderIcon folder={folder} />}<span className="min-w-0 truncate">{name}</span></>}
        more={<RowMenu items={narrowMenu}><span className="flex"><Tip label="More"><button type="button" data-folder-head-more="" aria-label={`${name} menu`} onClick={openFromGrip} className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-foreground"><MoreHorizontal className="size-3.5" /></button></Tip></span></RowMenu>}>
        {folder && !folder.cover && (
          <Tip label="Add a cover"><CoverPick folder={folder} data-folder-cover-add="" aria-label="Add a cover" className={quiet}><ImagePlus aria-hidden className="size-3.5" /></CoverPick></Tip>
        )}
        {folder && !folder.front && !writing && (
          <Tip label="Add words"><button type="button" data-folder-words-add="" aria-label="Add words" onClick={() => (chime('tap'), setWriting(true))} className={quiet}><Text aria-hidden className="size-3.5" /></button></Tip>
        )}
        {/* Lines in its notes that could be gems: offered once, with the other actions at the right, so it moves nothing in. */}
        {folder && <FolderGemsOffer key={`${folder.id}:offer`} folder={folder} onSee={() => setGemsOpen(true)} />}
        {path.length < 6 && (
          <button type="button" data-folder-new-inside={top ? undefined : ''} data-folders-new-page={top ? '' : undefined} onClick={() => newFolderHere(top ? null : id)} className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground"><FolderPlus className="size-3.5" />New folder</button>
        )}
      </FolderPath>
      {/* The first folder: how it differs from a project, once, where folders are made; never in a narrow list. On the
          list's box edge, as the rows' lit fill is, its words on their ink edge. */}
      {folder && <div className="mt-2 empty:hidden @max-[36rem]/head:hidden" style={{ marginInline: 'calc(var(--list-edge) - var(--list-ink))' }}><OnceHint name="projects-folders" when plain /></div>}
      {/* Under its name, its words and link cards, as a Notion page's sit under its title. */}
      {/* Its words glide open under the name and away again, never popped in (smooth-not-jump). Already there as the
          folder opens, they are simply there. */}
      <AnimatePresence initial={false}>
        {folder && (!!folder.front || writing) && (
          <motion.div key={`${folder.id}:words`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.42, 0, 0.58, 1] as const }} className="overflow-hidden">
            <FolderFront folder={folder} part="words" onLeave={() => setWriting(false)} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* The lines it offered, opened with "See them" (folder-gems.tsx). */}
      {folder && <FolderGems key={folder.id} folder={folder} open={gemsOpen} onClose={() => setGemsOpen(false)} />}
      {/* Empty: one line saying how something gets in. "Nothing in it yet" over an empty page said what the page shows. */}
      {!top && items && !shown.length && !inside.length && !decks.length && <p data-folder-fact="" className="mt-4 text-control text-muted-foreground">Drag a note onto {name} in the sidebar, or choose “Move to…” on it.</p>}
      {/* Anki decks imported into this folder: each deck and its cards, opening Review, where decks are studied. */}
      {decks.length > 0 && (
        <Island title={`Anki decks · ${num(decks.reduce((all, one) => all + one.cards, 0))} cards`}>
          {decks.map((one) => (
            <button key={one.deck} type="button" data-folder-deck={one.deck} onClick={() => (chime('open'), onOpen('view', 'review'))}
              className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 px-3 py-2 text-left hover:bg-accent/60">
              <Layers aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{one.deck.split('::').at(-1)?.trim() || 'Deck'}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{num(one.cards)} {one.cards === 1 ? 'card' : 'cards'}</span>
            </button>
          ))}
        </Island>
      )}
      {/* The calendars that keep their notes here: their next four weeks, each opening on the Calendar. */}
      {!!coming?.calendars.length && (
        <Island title={`Coming up on ${coming.calendars.map((one) => one.name).join(', ')} · ${num(coming.events.length)}`}>
          {coming.events.length ? coming.events.map((one) => (
            <button key={one.key} type="button" data-folder-event={one.key} onClick={() => (chime('open'), onOpen('event', one.key))}
              className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 px-3 py-2 text-left hover:bg-accent/60">
              <InkDot ink={calendarInk(coming.calendars.find((cal) => cal.id === one.calendarId))} />
              <span className="min-w-0 flex-1 truncate">{one.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{dayjs(one.start).format('ddd D MMM')}{one.allDay ? '' : ` ${clock(one.start)}`}</span>
            </button>
          )) : <p className="px-3 py-2 text-body text-muted-foreground">Nothing on {coming.calendars.length === 1 ? 'it' : 'them'} in the next four weeks.</p>}
        </Island>
      )}
    </div>
  )
  // The folders here, as the first rows of its list: the sidebar tree's own rows, at the list's size. Recent is every
  // page and gem by date, so no folders over it. Apart from the head, so a list's filter (Gems' Note, Quote, Term) sits
  // between the two, over the folders, never tucked under them (the owner, 29 Nov: "weird place to put the filter").
  // 16px under the path: in and out, nothing moves. Always there (a folder made here is named in its row, FolderRows),
  // its height gliding as folders come and go.
  // Beside the sidebar's own tree of the same folders as well: left to the tree, Writing's top level listed its pages with
  // no folders over them until the sidebar was closed (the owner, 18 Dec: "why are they only appearing if i close the sidebar").
  const rows = on !== 'recent' && (
    <Grows className="-mx-7 px-7" inner={inside.length ? 'pt-4' : undefined}><FolderRows parent={top ? null : id} onPlace={(one) => onPlace(one)} onOpenItem={onOpen} listOf={id} lit={note} /></Grows>
  )
  const box = { id, name, folders: inside.length, beside }
  // A folder's two bigger moves, in the page's ⋯ rather than a second line of buttons over its list (the owner, 5 Dec:
  // "too busy"); the path's line keeps the gem offer and "New folder".
  const project = folder ? folderProjectItem(folder, projects, (one) => onOpen('project', one)) : null
  const menu = folder && <>
    <Act group="folder" icon={PenLine} label="Write from this folder" tip="A new note with what this folder keeps beside it to quote from" onSelect={() => void writeFrom(folder)} />
    {project && <Act group="folder" icon={ListTodo} label={project.label} tip={project.hint} onSelect={project.run} />}
    {/* Also here, not only as the quiet button seen while the folder's name is pointed at (the owner, 6 Dec, looking in
        this menu: "wherent there a feature to give a folder a notion style banner?"). */}
    <Act group="folder" icon={ImagePlus} label={folder.cover ? 'Change the cover…' : 'Add a cover…'} tip="A picture across the top of this folder, as a Notion page has" onSelect={() => void pickCover(folder)} />
  </>
  const said = <>{head}{rows}</>
  // Edited is every page and gem by date, wherever kept: no folder's head ("Writing", "New folder") over it, which
  // belongs to Pages' folders (the owner, 16 Dec).
  if (on === 'recent') return <RecentList key="recent" lead={kinds} onOpen={onOpen} />
  // Its notes: the Inbox's own list, rows and menus, holding what this folder keeps; at Writing's top, every note kept
  // (filed) in no folder. A note in the Inbox is in no folder, and never here until it is kept.
  return <CapturesView key={`${id}:notes`} title={name} keep={top ? (one) => one.status === 'filed' && !ofCaptures[one.id] : (one) => ofCaptures[one.id] === id && one.status !== 'discarded'}
    focus={note} lead={kinds} said={said} onOpen={onOpen} nested={!top} menu={menu} beside={!!beside} writingGroups={{ folder: top ? null : id }} folders={box.folders} newNote={() => void haligtree.newPage(top ? null : id).then((made) => (chime('promote'), onOpen('capture', made, top ? undefined : id)))} />
}

/** Recent's parts, newest first: what is said over each. */
const recentPart = (at: string): string => {
  const day = dayjs(at).startOf('day')
  const today = dayjs().startOf('day')
  if (!day.isBefore(today)) return 'Today'
  if (!day.isBefore(today.subtract(1, 'day'))) return 'Yesterday'
  if (!day.isBefore(today.subtract(6, 'day'))) return 'This week'
  return 'Earlier'
}
const touched = (one: Kept): string => one.updatedAt ?? one.createdAt

/** Notes and gems under Today, Yesterday, This week and Earlier, newest first, each naming its folder first on its meta line. */
function editedGroups(list: Kept[], home: (one: Kept) => Folder | undefined, menu?: (one: Kept) => () => RowItem[]): [string, Entry[]][] {
  const out: [string, Entry[]][] = []
  for (const one of list) {
    const part = recentPart(touched(one))
    const kept = home(one)
    // Each by its own list's row (inside-folders.tsx `keptEntry`): a note as the Inbox draws it, a gem as Gems does.
    const row = keptEntry(one, menu?.(one) ?? (() => []), false, touched(one))
    // Where it is kept, first on its meta line, before the line Pages and Gems give it.
    const entry: Entry = kept ? { ...row, sub: <><FolderCue home={kept} />{row.sub ? <> · {row.sub}</> : null}</> } : row
    if (out.at(-1)?.[0] !== part) out.push([part, []])
    out.at(-1)![1].push(entry)
  }
  return out
}

/** A made-up folder for the example's rows to name: never saved, its id an example's. */
const exampleFolder = (id: string, name: string, color: string | null): Folder => ({
  id: `${EXAMPLE}folder-${id}`, name, icon: null, color, parent: null, starred: 0, archived: 0, side: 'writing',
  notes: 0, tasks: 0, hidden: 0, used: 0, lastUsed: null, edited: null, cover: null, front: null
})
const hoursAgo = (n: number): string => new Date(Date.now() - n * 3_600_000).toISOString()
/** Edited with nothing written yet: a week of notes and gems, some kept in folders, as the tab will look. */
const exampleEdited = (): { list: Kept[]; home: (one: Kept) => Folder | undefined } => {
  const plays = exampleFolder('plays', 'Shakespeare', 'purple')
  const gothic = exampleFolder('gothic', 'Gothic novels', 'green')
  // Notes kept in Writing, drawn as the Inbox draws a note (one kind of note since 18 Dec).
  const notes = exampleInbox().map((one) => fromCapture({ ...one, status: 'filed' }))
  const [frankenstein, dune, hamlet] = [notes[1], notes[2], notes[3]]
  const [neo, , soliloquy] = exampleIdeas() as Kept[]
  const list = [
    { ...hamlet, updatedAt: hoursAgo(1) },
    { ...neo, updatedAt: hoursAgo(3) },
    { ...frankenstein, updatedAt: hoursAgo(26) },
    { ...soliloquy, updatedAt: hoursAgo(80) },
    { ...dune, updatedAt: hoursAgo(24 * 12) }
  ]
  const homes: Record<string, Folder> = { [hamlet.id]: plays, [soliloquy.id]: plays, [frankenstein.id]: gothic }
  return { list, home: (one) => homes[one.id] }
}

/**
 * Writing's Recent: every note kept in Writing and every gem, wherever it is kept, newest first, under Today, Yesterday,
 * This week and Earlier. Each drawn by its own list's row (inside-folders.tsx `keptEntry`: a note as the Inbox draws it,
 * a gem as Gems does): the same thumbnail, height and meta line, its folder first on that line. ↑↓ (j/k) step, ↵ opens.
 */
function RecentList({ lead, onOpen }: { lead?: React.ReactNode; onOpen: (type: string, id: string, folder?: string) => void }): React.JSX.Element {
  const notes = useCaptures()
  const gems = useLive(() => haligtree.gems(), [] as KeptNote[], [], NO_TASKS, 'recent:gems')
  const all = useFolders()
  // Every note lives in captures, a gem too (kept things, 19 Dec): one map says where each is kept.
  const folderOf = useCaptureFolderOf()
  const byId = useMemo(() => new Map(all.map((one) => [one.id, one])), [all])
  const [cursor, setCursor] = useState(-1)
  const fullMenu = useFullMenu()
  const menuNow = useRef(fullMenu)
  menuNow.current = fullMenu
  const loading = unloaded(notes) || unloaded(gems)
  // A gem is a note (kept things, 19 Dec): one row each, its note's. One in a folder out of sight (Passages, hidden until
  // Writing's menu shows it) is not listed either.
  const recent = useMemo(() => {
    if (loading) return []
    const filed = notes.filter((one) => one.status === 'filed').map(fromCapture)
    const ids = new Set(filed.map((one) => one.id))
    return [...filed, ...(gems as Kept[]).filter((one) => !ids.has(one.id))].filter((one) => !one.archivedAt && (!folderOf[one.id] || byId.has(folderOf[one.id])))
      .sort((a, b) => (touched(a) < touched(b) ? 1 : -1))
  }, [notes, gems, loading, folderOf, byId])
  const groups = useMemo(() => editedGroups(recent, (one) => byId.get(folderOf[one.id] ?? ''),
    (one) => () => menuNow.current('capture', one.id, () => onOpen('capture', one.id, folderOf[one.id])) ?? []), [recent, byId, folderOf]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: string): void => {
    const one = recent.find((item) => item.id === id)
    if (one) onOpen('capture', one.id, folderOf[one.id])
  }
  // Nothing written yet: the tab as it will look, a week of made-up pages and gems, as Pages shows its own (items-view.tsx).
  const example = !loading && !recent.length
  const shown = useMemo(() => (example ? (({ list, home }) => editedGroups(list, home))(exampleEdited()) : groups), [example, groups])
  return (
    <Page title="Writing" lead={lead} count={loading ? undefined : recent.length} unit={['note or gem', 'notes and gems']} waiting={loading}>
      {example ? (
        <Example tryIt="press “New note” above and write, or W on a note in your Inbox. The one you touched last is always at the top here.">
          <NoteList groups={shown} density="list" table="captures" cursor={-1} onPick={() => undefined} className="list-edge mb-2" />
        </Example>
      ) : (
        // ↑↓ (j/k) step from row to row, ↵ opens one (the row's own button), as on every list.
        <div data-recent="" className="flex flex-col" onKeyDown={(event) => {
          const step = event.key === 'ArrowDown' || isKey(event, 'J') ? 1 : event.key === 'ArrowUp' || isKey(event, 'K') ? -1 : 0
          if (!step || event.metaKey || event.ctrlKey || event.altKey) return
          const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button[data-row]')]
          const next = rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(document.activeElement as HTMLElement) + step))]
          if (!next) return
          event.preventDefault()
          next.focus()
          next.scrollIntoView({ block: 'nearest' })
        }}>
          <NoteList groups={shown} density="list" table="captures" cursor={cursor} onCursor={setCursor} onPick={open} className="list-edge mb-2" />
        </div>
      )}
    </Page>
  )
}

/**
 * The one head of Writing and of each folder's page: where you are on the left ("Writing" alone, or "Writing › 🎬
 * Films and books"), what to do here on the right, drawn alike at the same place on both, so going in and out moves
 * nothing (the user, 21 Nov: the page "kinda moves between pages"; qa/folder-head.mjs measures it). Each step of the
 * way back takes a folder carried onto it (into that folder; "Writing": to the top) and a page, note or gem (kept there).
 */
function FolderPath({ trail, side = 'writing', here, onPlace, children, more }: { /** The folders above this one; null on Writing's top level itself. */ trail: Folder[] | null; /** Whose page: the way back reads "Writing" or "Gems". */ side?: Side; here: React.ReactNode; onPlace: (id: string | null) => void; children?: React.ReactNode; /** In a narrow head, in the actions' place: one "…" holding them. */ more?: React.ReactNode }): React.JSX.Element {
  const step = 'cursor-pointer rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground mf-drop-place data-[drop-hot]:text-foreground data-[queue-hot]:text-foreground'
  return (
    // Short of room (a narrow list beside an open page), its actions go to a line of their own under the path, at the
    // right, rather than off the column's edge ("New f…", 25 Nov); the path keeps its line.
    <nav aria-label={trail ? 'Where this folder is' : 'Writing'} data-folder-path="" className="-ml-1.5 flex min-h-7 min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 text-control text-muted-foreground @max-[36rem]/head:flex-nowrap">
      {trail && <button type="button" data-path-top={side} data-row-drop={TOP_DROP} data-keep-drop="none" onClick={() => (chime('page'), onPlace(null))} className={cn(step, 'min-w-0 truncate')}>{pageOf(side)}</button>}
      {trail?.map((one) => (
        <span key={one.id} className="flex min-w-0 items-center gap-1"><ChevronRight className="size-3 shrink-0" /><button type="button" data-row-drop={folderDrop(one.id)} data-keep-drop={one.id} data-folder-name={one.name} onClick={() => (chime('page'), onPlace(one.id))} className={cn(step, 'truncate')}>{one.name}</button></span>
      ))}
      {trail && <ChevronRight className="size-3 shrink-0" />}
      {/* On Writing's top level its word sits where the way back to it sits on a folder's (the same 6px in). */}
      {/* Its own name whole: the way back gives way first (each step truncates), never the folder you are in. */}
      <h1 {...(trail ? { 'data-folder-title': '' } : { 'data-folders-title': '' })} className={cn('flex h-7 max-w-full shrink-0 items-center gap-1.5 text-control font-medium text-foreground', trail ? 'px-1' : 'px-1.5')}>{here}</h1>
      <span data-folder-actions="" className="ml-auto flex min-h-7 min-w-0 flex-wrap items-center justify-end gap-1 @max-[36rem]/head:hidden">{children}</span>
      {more && <span data-folder-actions-more="" className="ml-auto flex shrink-0 items-center @[36rem]/head:hidden">{more}</span>}
    </nav>
  )
}

/** A folder's cover, set or taken away, said with Undo. */
function setCover(folder: Folder, src: string | null): void {
  const was = folder.cover
  chime(src ? 'promote' : 'separate')
  sayNow(folders.set(folder.id, { cover: src }), src ? `${folder.name} has a cover` : `Took ${folder.name}'s cover away`, () => void folders.set(folder.id, { cover: was }))
}

/** The Mac's file sheet, for a folder's cover: from a menu line and from the head's own button (CoverPick). */
async function pickCover(folder: Folder): Promise<void> {
  const [file] = await pickFiles({ title: `Choose a cover for ${folder.name}`, accept: 'image/png,image/jpeg,image/gif,image/webp,image/avif' })
  if (file) void saveImage(file).then((src) => src && setCover(folder, src), () => chime('nope'))
}

/** The head's "Add a cover" button: the Mac's file sheet, the picture kept as a page's is. */
function CoverPick({ folder, children, ...rest }: { folder: Folder; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> } & Record<`data-${string}`, string>): React.JSX.Element {
  return <button type="button" {...rest} onClick={(event) => (rest.onClick?.(event), void pickCover(folder))}>{children}</button>
}

/** A folder's words as they are stored, or none. */
const wordsIn = (front: string | null | undefined): JSONContent | null => { try { return front ? (JSON.parse(front) as JSONContent) : null } catch { return null } }

/**
 * A folder's front, as the top of a Notion page: a cover picture and a few words with link cards, both optional,
 * nothing at all until asked for from the head's actions (FolderPath). The words are a page's own editor (link cards,
 * pictures, every way a page is written), kept with the folder as it is left.
 */
function FolderFront({ folder, part, onLeave }: { folder: Folder; /** The cover goes over the folder's name, its words under it (Notion's page). */ part: 'cover' | 'words'; /** Left empty: the words go away again, as they came (the user, 22 Nov: "how do I get out of this"). */ onLeave?: () => void }): React.JSX.Element {
  const doc = useMemo(() => wordsIn(folder.front), [folder.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useRef<JSONContent | null>(doc)
  // Read off the editor itself as it is left: a change it has not yet told (a dev build's slower editor) is kept too.
  const editor = useRef<Editor | null>(null)
  // The words as they were last read or kept here: leaving writes only what was written since. Told by the folder it was
  // given instead, a field on its way out (⌘Z took its first words back) still held the old folder, and wrote the words
  // taken back in again as it went.
  const read = useRef<Editor['state']['doc'] | null>(null)
  const save = (left = false): void => {
    // The words' own part only: the cover's part never holds them (it would put back what it read at first).
    if (part !== 'words') return
    const next = editor.current ? editor.current.state.doc.toJSON() : latest.current
    // Nothing written: no words kept, and the field goes, back to the head's "Add words". A picture or a link alone is
    // something: read as nothing for having no letters, it was thrown away on leaving (24 Dec).
    const empty = !editor.current || isNodeEmpty(editor.current.state.doc, { ignoreWhitespace: true })
    const words = next && !empty ? JSON.stringify(next) : null
    // Only a person leaving it (Esc, a click away) closes it: an unmount's save (StrictMode's first editor in the
    // dev build) closed it the moment "Add words" opened it (the user, 22 Nov: "not doing anything").
    if (!words && left) onLeave?.()
    if (words === (folder.front ?? null) || (editor.current && read.current?.eq(editor.current.state.doc))) return
    const was = folder.front
    if (editor.current) read.current = editor.current.state.doc
    void undoably(folders.set(folder.id, { front: words }), () => void folders.set(folder.id, { front: was }).then(() => show(was)))
  }
  // Shown here as they are kept now, unless they are being written in.
  const show = (front: string | null | undefined): void => {
    const one = editor.current
    if (!one || one.isDestroyed || one.isFocused) return
    latest.current = wordsIn(front)
    showIn(one, latest.current)
    read.current = one.state.doc
  }
  // Left once, however it is left: Esc blurs the words, and that blur is a way out too. Both ran the leaving, so an
  // empty field told its page twice that it was gone while the note under it was still handling the key. Written in
  // again (a field with words stays), it can be left again.
  const left = useRef(false)
  const leave = (): void => {
    if (left.current) return
    left.current = true
    save(true)
  }
  // Kept as it is left: the words leaving the field, or the page left with them in it.
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => () => saveRef.current(), [])
  // The words changed from outside their field (the other window): shown. Left as they were, the page went on showing
  // what had been undone, and wrote it back as it was left. ⌘Z shows them itself (`save`): pressed at once after
  // leaving the field, both changes reach this page as one, and nothing here has changed (23 Dec).
  useEffect(() => show(folder.front), [folder.front]) // eslint-disable-line react-hooks/exhaustive-deps
  // Where its cover shows, as "Reposition" left it: kept by the folder, as a day's banner keeps its own.
  const coverPage = `folder:${folder.id}`
  const y = useCoverY(coverPage)
  return (
    <div data-folder-front={part} className="group/front">
      {part === 'cover' && folder.cover && (
        <div className="mf-over-host relative mb-3">
          <CoverBlur url={folder.cover} y={y} rounded="rounded-xl" />
          {/* Where “Reposition” left it, else cut round its faces as every picture is (lib/picture-focus.ts). */}
          <img key={y === undefined ? 'cut' : 'kept'} data-folder-cover="" src={folder.cover} alt="" draggable={false} className="relative h-36 w-full rounded-xl object-cover" style={y === undefined ? undefined : { objectPosition: `center ${y}%` }} />
          {/* The one cover menu every banner has (scenery.tsx): a painting or your own picture, "Reposition", "Remove cover". */}
          <span className="mf-over absolute right-2 bottom-2 flex rounded-lg bg-popover p-0.5 shadow-sm">
            <CoverMenu page={coverPage} kept={{ cover: folder.cover, set: (src) => setCover(folder, src) }} />
          </span>
          <CoverDrag page={coverPage} rounded="rounded-xl" />
        </div>
      )}
      {part === 'words' && (
        <div data-folder-words="" data-vim-esc-out="" onFocus={() => void (left.current = false)} onBlur={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && leave()}
          // Esc leaves the words (after Vim's own Esc to Normal): out of the field, and gone if empty. The blur leaves them
          // where the window has the keys; where it has not, no blur is heard (owner setup), so Esc leaves them itself.
          // One leaving either way (`leave`), and the key is the field's alone: the note's own Esc went on to step out of
          // an editor already let go of, as it was taken off the page.
          onKeyDownCapture={(event) => {
            const words = event.currentTarget.querySelector<HTMLElement>('[contenteditable]')
            if (event.key !== 'Escape' || (words?.getAttribute('data-vim-mode') ?? 'normal') !== 'normal') return
            event.preventDefault()
            event.stopPropagation()
            words?.blur()
            leave()
          }} style={{ '--mf-padding': '0.25rem 0' } as React.CSSProperties}>
          <HaligtreeEditor kind="field" defaultContent={doc ?? ''} toolbar={false} autofocus={doc ? false : 'end'} placeholder="A few words about this folder, and links to keep with it"
            // Asked for by "Add words": the caret in it at once, as a new page's is (once ready, StrictMode's second editor too).
            onGone={(gone) => void (editor.current === gone && (editor.current = null))}
            onReady={(ready) => void ((editor.current = ready), (read.current = ready.state.doc), !doc && ready.commands.focus('end'))}
            onChange={(next) => void (latest.current = next)} />
        </div>
      )}
    </div>
  )
}
