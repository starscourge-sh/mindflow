import { behindOf, picturesIn, wordsOf } from '@/lib/answer-picture'
import { ProgressBar } from './progress-bar'
import { fieldOf } from '../capture-list'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { chime, pageTurn } from '@/lib/sound'
import { FLOAT } from '@/lib/float'
import type { Editor, JSONContent } from '@tiptap/core'
import { AnimatePresence, motion } from 'motion/react'
import { byKeys, EASE, shift, still, TURN } from '@/lib/motion'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { notePowers } from './note-powers'
import { useLive, haligtree, when } from '@/lib/haligtree'
import { readAgain, useSameWords } from '@/lib/same-words'
import { cn } from '@/lib/cn'
import { CAPTURE_TYPES } from '@/components/capture-kinds/capture-kind-picker'
import { makeTask } from '@/lib/tasks'
import { BackToTop, Kbd, Rolling, Tip, listEnd } from './ui'
import { BlurEdge, useDockRoom } from './blur-edge'
import { exit } from '@/lib/capture-links'
import { GlossComposer, openGloss } from './gloss-line'
import { ThoughtBar } from './thought-bar'
import { Signed } from './signature'
import { dequeue, finish, moveSaid, openLink, readingQueue, type QueueRow } from '@/lib/reading-queue'
import { QueuePanel } from './queue-panel'
import { TAG, tagsIn } from '../../../../main/tag-words'
import { ArrowDown, ArrowUp, X as ReadDone } from '@/components/ui/icons'
import { ChevronDown, Link2, ListVideo, Lock, LockOpen, Plus, Repeat2 } from 'lucide-react'
import { EmbeddedNote } from '@/components/note-link/note-embed-view'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useGroups, type NoteGroup as Group } from '@/lib/groups'
import { moveToBin } from '@/lib/to-bin'
import { toast } from './ui'
import { TagRow } from './pass'
import { TagChip } from './tag-icon'
import { dayjs, howLong, num, plural } from '../../../../main/dates'
import { useCounts } from '@/components/count/word-count'
import { minutesToRead } from '@/lib/note-size'

/** Whether the queue panel was left open, for the next time the queue is read. */
const PANEL = 'readQueuePanel'

/** How reading ends is said the first three times it opens, then trusted to be known. */
const TOLD = 'readExitTold'
const firstReads = (): boolean => {
  try {
    return Number(localStorage.getItem(TOLD) ?? 0) < 3
  } catch {
    return true
  }
}
const countRead = (): void => {
  try {
    localStorage.setItem(TOLD, String(Number(localStorage.getItem(TOLD) ?? 0) + 1))
  } catch {
    // Said again next time, which does no harm.
  }
}

/** Whether its linked notes were last left open in place, for the rest of this session. */
const LINKS = 'readLinksInPlace'
const linksLeftOpen = (): boolean => {
  try {
    return sessionStorage.getItem(LINKS) === '1'
  } catch {
    return false
  }
}

type Doc = { type?: string; attrs?: Record<string, unknown>; content?: Doc[] }

/** The notes a body links to, in order, once each; embeds left out, since they show in place already. */
function linkedIn(body: unknown, self: string): string[] {
  const links: string[] = []
  const embedded = new Set<string>()
  const walk = (node: Doc | undefined): void => {
    if (!node || typeof node !== 'object') return
    const id = typeof node.attrs?.id === 'string' ? node.attrs.id : ''
    if (node.type === 'noteEmbed' && id) embedded.add(id)
    if (node.type === 'noteLink' && id && !/^(person|tag|task|day|week|month|question|goal):/.test(id)) links.push(id)
    node.content?.forEach(walk)
  }
  walk(body as Doc)
  return [...new Set(links)].filter((id) => id !== self && !embedded.has(id))
}

/**
 * Read one note, its linked notes open in place, from a menu anywhere: the
 * main window shows it; another window asks it to (home.tsx, `read`). A
 * link is a note's id alone, or `nugget:` and a gem's id.
 */
export function openRead(link: string): void {
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:read', { detail: link }))
  else window.api.openInHome('read', link)
}

/** The main window's Read for one note asked for by openRead. */
export function ReadSheet(): React.JSX.Element | null {
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => {
    const open = (event: Event): void => setLink((event as CustomEvent<string>).detail)
    window.addEventListener('haligtree:read', open)
    return () => window.removeEventListener('haligtree:read', open)
  }, [])
  if (!link) return null
  const item = link.includes(':') ? { type: link.slice(0, link.indexOf(':')), id: link.slice(link.indexOf(':') + 1) } : { type: 'capture', id: link }
  return <ReadThrough key={link} items={[item]} links onClose={() => setLink(null)} />
}

/** `body`: words read as they are, never changed here, like a question's clues. */
export type Readable = { type: string; id: string; body?: string; title?: string }

type Page = { id: string; title?: string; body: JSONContent | string | null; meta?: string[]; /** A card's Context pictures, drawn under its line. */ pictures?: string[]; private?: boolean;
  /** What the property strip and the selection bar need, as every note surface has them (note-powers.tsx). */
  kind?: string; fields?: string | null; label?: string; created?: string | null; updated?: string | null; captureId?: string; attribution?: string | null; /** Who said it, for a quote: signed under the words. */ who?: string; /** Where it is from: its source's year signs it too. */ where?: string | null }

/** The #tags in a note's words, the first few, for the line under its title. */
const tagsOf = (body: unknown): string[] => {
  const words: string[] = []
  const walk = (node: JSONContent | null | undefined): void => {
    if (!node) return
    if (node.text) words.push(node.text)
    node.content?.forEach(walk)
  }
  if (typeof body === 'string') words.push(body)
  else walk(body as JSONContent)
  return tagsIn(words.join(' ')).map((tag) => `#${tag}`).slice(0, 4)
}

/** What it is, when it came, where from, and its tags: the quiet line under the title. */
const metaOf = (kind: string | undefined, at: string | null | undefined, from: (string | null | undefined)[]): string[] => {
  const name = kind && (CAPTURE_TYPES.find((one) => one.id === kind)?.label ?? kind[0].toUpperCase() + kind.slice(1))
  const source = from.find((one) => one && one.trim())
  return [name, at ? when(at) : '', source ? source.split('/').pop()! : ''].filter((one): one is string => !!one)
}

/** A quote's name, signed under its words rather than said in the meta line. */
const said = (kind: string | undefined, who: string | null | undefined): { who?: string } => (kind === 'quote' && who?.trim() ? { who: who.trim() } : {})

/** The first line, when it is short (or a heading) and there is no title: it reads as one. */
const leads = (page: Page): boolean => {
  if (page.title) return false
  if (typeof page.body === 'string') return page.body.length <= 120 && !page.body.includes('\n')
  const first = page.body?.content?.[0]
  if (first?.type === 'heading' && (first.attrs?.level ?? 1) <= 2) return true
  if (first?.type !== 'paragraph') return false
  const text = (first.content ?? []).map((one) => one.text ?? '').join('')
  return text.length > 0 && text.length <= 120
}


/** Words with their #tags as buttons that open the tag's page, the way a tag in the body does. */
function Tagged({ text, onTag }: { text: string; onTag: (tag: string) => void }): React.JSX.Element {
  const parts = text.split(new RegExp(`((?:^|(?<=\\s))#${TAG})`, 'u'))
  return (
    <>
      {parts.map((part, n) => (n % 2 === 1
        ? <button key={n} type="button" data-read-tag={part.slice(1).toLowerCase()} onClick={(event) => (event.stopPropagation(), onTag(part.slice(1).toLowerCase()))}
            className="cursor-pointer rounded-[0.25rem] decoration-current/40 underline-offset-2 hover:underline">{part}</button>
        : part))}
    </>
  )
}

/**
 * With no title, the short first line stands as one and the meta line sits
 * under it, inside the words' first block (as its ::after, which keeps its
 * room). Laid over that room here, as real words, so its tags can be clicked.
 */
function MetaUnderLead({ host, meta, onTag }: { host: HTMLElement | null; meta: string; onTag: (tag: string) => void }): React.JSX.Element | null {
  const [top, setTop] = useState<number | null>(null)
  useEffect(() => {
    if (!host) return
    const place = (): void => {
      const first = host.querySelector('.tiptap.ProseMirror > :first-child')
      if (!first) return setTop(null)
      const words = document.createRange()
      words.selectNodeContents(first)
      const bottom = words.getBoundingClientRect().bottom
      setTop(bottom - host.getBoundingClientRect().top + parseFloat(getComputedStyle(first, '::after').marginTop || '0'))
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(host)
    return () => watch.disconnect()
  }, [host, meta])
  if (top === null) return null
  return <p data-read-meta="" className="absolute inset-x-0 z-[1] truncate text-meta text-muted-foreground" style={{ top }}><Tagged text={meta} onTag={onTag} /></p>
}

/**
 * Reading, and nothing else: the notes of the list you were on, one at a
 * time, in a quiet column over the whole window. No lists, no panels, no
 * buttons. j and k (or the arrows) turn the page, e or the lock at the top
 * right (⌘L) opens the one in front of you to change it, Escape goes back to
 * where you were.
 */
/** Read as a long piece, Substack's way: a serif column, its first line and its length under the title, and its own bar at the foot. */
type Longform = {
  dek: string
  minutes: number
  /** When it was written. */
  made: string
  /** A line chosen in the words, to restack. */
  onLine: (line: string) => void
  /** The bar at the foot: reply, restack, open to edit. */
  foot: React.ReactNode
}

export function ReadThrough({ items: given, start = 0, onClose, queue: started, clueTo, sorting, longform, links }: {
  items: Readable[]
  /** Its linked notes open in place from the start, as a menu's "Read" asks; L opens and closes them either way. */
  links?: boolean
  longform?: Longform
  /** "Sort these": imported notes not yet sorted, each kept, tagged, moved or binned in turn. */
  sorting?: boolean
  start?: number
  onClose: () => void
  /** Reading a question's clues: the question, which the composer adds new clues to. */
  clueTo?: string
  /** Reading the queue: its entries, one for each item, for the Up next bar under the page. */
  queue?: QueueRow[]
  /** No longer used: a note is changed in place, here. */
  onEdit?: (type: string, id: string) => void
}): React.JSX.Element | null {
  // Reading the queue: its order here, changed by a drag or a removal in the
  // queue panel (and saved to the queue), so the next page is always the next row.
  const [line, setLine] = useState(started)
  const queue = started && line
  const items: Readable[] = queue ? queue.map((row) => ({ type: row.type, id: row.itemId })) : given
  const [at, setAt] = useState(Math.min(Math.max(0, start), Math.max(0, given.length - 1)))
  // The queue panel at the right, Spotify's way: open or shut as you last left it.
  const [panel, setPanel] = useState(() => {
    try {
      return localStorage.getItem(PANEL) === '1'
    } catch {
      return false
    }
  })
  const togglePanel = (): void => {
    const next = !panel
    chime(next ? 'on' : 'off')
    setPanel(next)
    try {
      localStorage.setItem(PANEL, next ? '1' : '0')
    } catch {
      // Remembered for this reading only.
    }
  }
  /** Up next dragged into a new order: here at once, and saved to the queue. */
  const reorder = (id: string, target: string, after: boolean): void => {
    const was = line
    setLine((rows) => {
      if (!rows) return rows
      const moved = rows.find((row) => row.id === id)
      if (!moved) return rows
      const rest = rows.filter((row) => row.id !== id)
      const to = rest.findIndex((row) => row.id === target)
      if (to < 0) return rows
      rest.splice(after ? to + 1 : to, 0, moved)
      return rest
    })
    // Said, with Undo: back where it stood, here and in the queue.
    moveSaid((was ?? []).map((row) => row.id), id, target, after, () => setLine(was))
  }
  /** Out of the queue from the panel: gone from this reading too, the page in front of you kept. */
  const unqueue = (row: QueueRow): void => {
    const where = line?.findIndex((one) => one.id === row.id) ?? -1
    if (where < 0 || where === at) return
    setLine((rows) => rows?.filter((one) => one.id !== row.id))
    if (where < at) setAt((n) => n - 1)
    void dequeue(row)
  }
  // Pages moved to the Bin while reading (D): stepped over both ways, until Undo brings one back.
  const [binned, setBinned] = useState<string[]>([])
  // Sorting: the ones dealt with, stepped over the same way until an Undo brings one back.
  const [sortedHere, setSortedHere] = useState<string[]>([])
  const [tagging, setTagging] = useState(false)
  const [moving, setMoving] = useState(false)
  const groups = useGroups('writing')
  /** The next page that way not in the Bin, or -1 at the end. */
  const stepFrom = (from: number, by: 1 | -1, skip = [...binned, ...sortedHere]): number => {
    for (let n = from + by; n >= 0 && n < items.length; n += by) if (!skip.includes(items[n].id)) return n
    return -1
  }
  // Which note the page is: a load that comes back after the page has turned
  // is thrown away, so one note's words are never shown, or saved, as another's.
  const [page, setPage] = useState<Page | null>(null)
  // The page reads first: the count, the hints, the thought field and the
  // pager come up while the pointer moves, and settle away again a moment
  // after it stops, or as soon as the keys turn a page.
  const [awake, setAwake] = useState(true)
  const sleep = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wake = (): void => {
    setAwake(true)
    clearTimeout(sleep.current)
    sleep.current = setTimeout(() => setAwake(false), 1800)
  }
  useEffect(() => {
    wake()
    return () => clearTimeout(sleep.current)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The first few times, the way out stays at full strength a while before it quietens.
  const [told, setTold] = useState(() => !firstReads())
  useEffect(() => {
    if (told) return
    countRead()
    const gone = setTimeout(() => setTold(true), 4200)
    return () => clearTimeout(gone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Where a click landed in the words, so writing starts with the caret there.
  const reader = useRef<Editor | null>(null)
  // The page's editor as drawn, for its length in the line under the title.
  const [pageEditor, setPageEditor] = useState<{ id: string; editor: Editor } | null>(null)
  const caret = useRef<number | null>(null)
  const item = items[at]
  // Its length, from the editor drawing this page alone: the page before's says nothing of this one.
  const size = useCounts(pageEditor?.id === item?.id ? pageEditor.editor : null)
  // What the composer under the page adds to: the question whose clues these
  // are, or the note in front of you. A question's own page takes clues.
  const composerFor = clueTo ?? (item && item.body === undefined ? item.id : undefined)
  const clueMode = !!clueTo || item?.type === 'question'
  // The bar for a thought for later, switched off in Settings (or by the “Notes first” look): a question keeps its clue bar.
  const thoughtBar = useLive(haligtree.settings, null)?.thoughtBar !== false
  // The way out shows when the pointer comes near the top, as a video's
  // controls do, and the soft line at the top says how far down you are.
  const [near, setNear] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement | null>(null)
  const [scrollBox, setScrollBox] = useState<HTMLDivElement | null>(null)
  const measure = (): void => {
    const box = scroller.current
    if (!box) return
    const room = box.scrollHeight - box.clientHeight
    setProgress(room > 48 ? Math.min(1, box.scrollTop / room) : null)
  }
  useEffect(() => {
    const box = scroller.current
    if (!box) return
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    if (box.firstElementChild) watch.observe(box.firstElementChild)
    return () => watch.disconnect()
  }, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Reading the queue: which entries were read here, and the moves the Up next bar and its keys make.
  const [read, setRead] = useState<Set<string>>(new Set())
  // The whole queue read: what you marked and how long it took, on a page of its own,
  // then a fade back to the Queue.
  const began = useRef(Date.now())
  const [ended, setEnded] = useState<{ titles: { id: string; title: string; private: boolean }[]; minutes: number; last: QueueRow } | null>(null)
  const [leaving, setLeaving] = useState(false)
  // The foot's bar (a thought, what is up next, where you are) floats over the page's foot: the page keeps its height as room.
  const readDock = useRef<HTMLDivElement>(null)
  useDockRoom(readDock, !ended)
  const leave = (): void => {
    if (leaving) return
    const flat = still()
    setLeaving(true)
    setTimeout(onClose, flat ? 0 : 300)
  }
  const putBack = (): void => {
    if (!ended) return
    const { last } = ended
    void readingQueue.undone(last.id, true).then(() => chime('undo'))
    setRead((was) => {
      const next = new Set(was)
      next.delete(last.id)
      return next
    })
    setEnded(null)
  }
  const upNext = {
    skip: (): void => {
      if (at >= items.length - 1) return void chime('nope')
      chime('page')
      setAt(at + 1)
    },
    done: (): void => {
      const row = queue?.[at]
      if (!row) return
      if (!read.has(row.id)) void finish(row, true)
      setRead((was) => new Set(was).add(row.id))
      chime('done')
      if (at >= items.length - 1) {
        // The last one: a closing page rather than a toast and gone.
        const marked = queue.filter((one) => one.id === row.id || read.has(one.id))
        setEnded({ titles: marked.map((one) => ({ id: one.id, title: one.title, private: !!one.private })), minutes: (Date.now() - began.current) / 60000, last: row })
        setTimeout(() => chime('wrapped'), 380)
        return
      }
      // On to the next: a sheet slid across, the last one put aside.
      pageTurn(true)
      setAt(at + 1)
    },
    open: (): void => {
      const row = queue?.[at]
      if (!row?.url) return
      setRead((was) => new Set(was).add(row.id))
      openLink(row, () => setAt((now) => (now === at && now < items.length - 1 ? now + 1 : now)))
    }
  }
  /**
   * Dealt with, so on to the next one still to sort (or back, at the end);
   * the last one ends the reading. Undo brings it back to this page, to sort again.
   */
  const settled = (id: string, said: string | null, undo?: () => Promise<unknown>): void => {
    const here = at
    const skip = [...binned, ...sortedHere, id]
    setSortedHere((all) => [...all, id])
    setTagging(false)
    const back = (): void => (setSortedHere((all) => all.filter((one) => one !== id)), setAt(here))
    if (said && undo) toast(said, () => void undo().then(() => (chime('undo'), back())))
    const to = stepFrom(here, 1, skip) >= 0 ? stepFrom(here, 1, skip) : stepFrom(here, -1, skip)
    if (to >= 0) return void (pageTurn(true), setAt(to))
    // None left: the reading ends, and the group's count rolls to nothing behind it.
    setTimeout(() => chime('wrapped'), 200)
    onClose()
  }
  // An imported note waiting in the Inbox is sorted by leaving it, kept in Writing (every note one kind, 18 Dec); a gem
  // or question an import brought by its own mark.
  const note = item?.type === 'capture'
  const sorted = (id: string, on: boolean): Promise<unknown> => (note ? window.api.captures.save(id, { status: on ? 'filed' : 'open' }) : haligtree.sorted([id], on))
  const sort = {
    keep: (): void => {
      if (!item) return
      const id = item.id
      chime('done')
      void sorted(id, true).then(() => settled(id, note ? 'Kept in Writing, and sorted' : 'Kept, and sorted', () => sorted(id, false)))
    },
    tag: (name: string): void => {
      if (!item) return
      const id = item.id
      // A save the page still has waiting goes first, or it would land after the tag and write over it.
      flush()
      void haligtree.passTag(id, name, true).then((doc) => {
        if (doc === null) return void chime('nope')
        chime('tag')
        void (note ? sorted(id, true) : Promise.resolve())
        settled(id, `Tagged #${name}, and sorted`, () => Promise.all([haligtree.passTag(id, name, false), sorted(id, false)]))
      })
    },
    move: (group: string | null, name: string): void => {
      if (!item) return
      const id = item.id
      setMoving(false)
      void window.api.haligtree<unknown>('imports:move', id, group).then((was) => {
        if (!was) return void chime('nope')
        chime('move')
        settled(id, group ? `Moved to ${name}` : 'Moved out of the group', () => window.api.haligtree('imports:unmove', was))
      })
    },
    bin: (): void => {
      if (!item) return
      const id = item.id
      const here = at
      void moveToBin([{ type: item.type, id }], () => (setSortedHere((all) => all.filter((one) => one !== id)), setAt(here))).then((n) => n && settled(id, null))
    }
  }
  // Writing in place: the same page, the same quiet, the words now editable.
  // E, Enter or a click starts it; Escape puts the keys back to reading.
  // Sorting, the note is open to write in from the start: the caret is already in it.
  const [writing, setWriting] = useState(!!sorting)
  useEffect(() => (setWriting(!!sorting), setOpenAt(null)), [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Where the caret goes in on unlocking: the spot last clicked, or the end. */
  const [openAt, setOpenAt] = useState<number | null>(null)
  // The save waiting to happen, kept with the note it belongs to, and made at
  // once when the page turns rather than dropped by the next page's typing.
  const saving = useRef<{ timer: ReturnType<typeof setTimeout>; run: () => void } | null>(null)
  const flush = (): void => {
    if (!saving.current) return
    clearTimeout(saving.current.timer)
    saving.current.run()
    saving.current = null
  }
  // Saved as every editor of writing is (lib/same-words.ts): each save says the words it was made from, so the same
  // note open in its own page or the other window is never written over, and what is written there shows here. A
  // capture's Markdown copy goes with its words, as from its own page. Which table a note is in is kept by its id, for
  // a save still on its way as the page turns to a note in the other.
  const kinds = useRef(new Map<string, string>())
  useEffect(() => void (item && kinds.current.set(item.id, item.type)), [item?.id, item?.type]) // eslint-disable-line react-hooks/exhaustive-deps
  const [again, setAgain] = useState(0)
  const words = useSameWords(item?.type === 'capture' ? 'captures' : 'nuggets', item && item.body === undefined && page?.id === item.id ? item.id : undefined, page?.body ?? null,
    (id, typed, wordsBase, markdown) => (kinds.current.get(id) === 'capture' ? window.api.captures.save(id, { words: typed, wordsBase, markdown }) : haligtree.saveItem(id, { words: typed, wordsBase })),
    // Its words put in whole by the book (two notes joined, and that taken back): read again, with a new key.
    (id) => void readAgain<{ body: unknown } | null>(kinds.current.get(id) === 'capture' ? window.api.captures.get(id) : haligtree.item(id), (found) => {
      if (found) setPage((was) => (was?.id === id ? { ...was, body: found.body as JSONContent } : was))
      setAgain((n) => n + 1)
    }))
  const save = (doc: JSONContent, editor: Editor): void => {
    if (saving.current) clearTimeout(saving.current.timer)
    const run = (): void => words.save(doc, editor)
    saving.current = { run, timer: setTimeout(() => ((saving.current = null), run()), 400) }
  }
  useEffect(() => flush, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Asked for the words now (a note about to move to another window, two notes about to be joined): this one's save
  // waiting its 400 ms goes now too, after the editor's own (lib/join-notes.ts).
  useEffect(() => {
    const now = (): void => flush()
    window.addEventListener('haligtree:flush', now)
    return () => window.removeEventListener('haligtree:flush', now)
  })

  useEffect(() => {
    if (!item) return
    setPage(null)
    if (item.body !== undefined) return setPage({ id: item.id, title: item.title, body: item.body })
    const load: Promise<Omit<Page, 'id'> | null> = item.type === 'capture'
      ? window.api.captures.get(item.id).then((found) => found && { body: found.body as JSONContent, private: !!found.private, ...said(found.kind, found.attribution), where: found.medium, meta: metaOf(found.kind, found.capturedAt, [said(found.kind, found.attribution).who ? null : found.attribution, found.medium, found.source]), kind: found.kind, fields: found.fields, label: found.label, created: found.capturedAt, updated: found.editedAt })
      : haligtree.item(item.id).then((found) => found && { title: found.tier === 'question' ? found.title : undefined, body: found.body as JSONContent, private: !!found.private, ...said(found.kind, found.attribution), where: found.medium, meta: metaOf(found.kind, found.createdAt, [said(found.kind, found.attribution).who ? null : found.attribution, wordsOf(behindOf(found))]), pictures: picturesIn(behindOf(found)), kind: found.kind, fields: found.fields, label: found.title, created: found.createdAt, updated: found.updatedAt, captureId: found.captureId ?? undefined, attribution: found.attribution })
    let current = true
    void load.then((next) => current && setPage({ id: item.id, ...(next ?? { body: null }) }))
    return () => void (current = false)
  }, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Locked, the page is only read; unlocked, the same page takes the keys,
   * at the spot last clicked or at the end, the scroll where it was. Saved as
   * you go either way; locking again only puts the keys back to reading.
   */
  const keptScroll = useRef<number | null>(null)
  const toggleLock = (): void => {
    if (!item || item.body !== undefined) return void chime('nope')
    keptScroll.current = scroller.current?.scrollTop ?? null
    if (writing) {
      flush()
      ;(document.activeElement as HTMLElement | null)?.blur()
      chime('off')
      if (sorting) return onClose()
      return setWriting(false)
    }
    chime('on')
    setOpenAt(caret.current)
    caret.current = null
    setWriting(true)
  }
  /** A tag in the title, the meta line or the words: reading ends and the tag's page opens. */
  const openTag = (tag: string): void => {
    flush()
    chime('open')
    onClose()
    window.api.openInHome('tag', tag)
  }
  const [wordsBox, setWordsBox] = useState<HTMLDivElement | null>(null)
  // The notes it links to, open under it in place (L), so the whole of it reads in one scroll; kept as left for the session.
  const [inPlace, setInPlace] = useState(() => !!links || linksLeftOpen())
  const toggleLinks = (): void => {
    if (!item || item.body !== undefined) return void chime('nope')
    const next = !inPlace
    chime(next ? 'on' : 'off')
    setInPlace(next)
    try {
      sessionStorage.setItem(LINKS, next ? '1' : '0')
    } catch {
      // Kept for this reading only.
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // The closing page: Enter, Space or Escape go back to the Queue; nothing else reaches underneath.
      if (ended) {
        if (event.metaKey || event.ctrlKey) return
        event.preventDefault()
        event.stopPropagation()
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') leave()
        return
      }
      // ⇧⌘U: the queue panel, open or shut, locked or writing.
      if (queue && event.metaKey && event.shiftKey && !event.altKey && !event.ctrlKey && event.code === 'KeyU') {
        event.preventDefault()
        event.stopPropagation()
        return togglePanel()
      }
      // ⌘L: the lock at the top right, either way.
      if (event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && event.code === 'KeyL' && item && item.body === undefined && !document.querySelector('.tiptap-suggestion-popup, [role="menu"]')) {
        event.preventDefault()
        event.stopPropagation()
        return toggleLock()
      }
      // Writing: every key is the note's, but Escape, which stops writing, and ⌥⌘↓ or ⌥⌘↑, which turn the page (sorting writes as it reads).
      if (writing && event.altKey && event.metaKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault()
        event.stopPropagation()
        const to = stepFrom(at, event.key === 'ArrowDown' ? 1 : -1)
        if (to >= 0) (flush(), chime('page'), setAt(to))
        return
      }
      if (writing) {
        // With Vim, Escape is first Vim's, out of insert or visual to normal; from normal it stops writing.
        const vimNow = (document.activeElement as HTMLElement | null)?.closest('[data-vim-mode]')?.getAttribute('data-vim-mode')
        if (event.key === 'Escape' && vimNow && !/normal/i.test(vimNow)) return
        if (event.key === 'Escape' && !document.querySelector('.tiptap-suggestion-popup, [role="menu"]')) {
          event.preventDefault()
          event.stopPropagation()
          ;(document.activeElement as HTMLElement | null)?.blur()
          chime('off')
          // Sorting has nothing to read apart from writing: Escape ends it.
          if (sorting) return onClose()
          setWriting(false)
        }
        return
      }
      // A thought being written on the page has the keys, Escape too; so does a tag being written to sort it.
      if (document.activeElement?.closest('[data-gloss], [data-sort-tag], [data-feed-composer]')) return
      // The Move menu, open, has the keys.
      if (moving) return
      // ⌘; as well as ;: the composer under the page.
      if (event.key === ';' && event.metaKey && !event.ctrlKey && !event.altKey && composerFor) {
        event.preventDefault()
        event.stopPropagation()
        return openGloss(composerFor)
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // A letter is the same key with ⇧ or without: the list writes them as capitals (E, J, L).
      const letter = event.key.length === 1 ? event.key.toLowerCase() : event.key
      // A question asked over the page (who said it?) has the keys.
      if (document.querySelector('[role="dialog"]:not([aria-label="Reading"])')) return
      // The queue's own: ] the next one, ⇧→ this one read and the next, O a link's page.
      if (queue && ((event.key === 'ArrowRight' && event.shiftKey) || event.key === ']' || (letter === 'o' && queue[at]?.url))) {
        event.preventDefault()
        event.stopPropagation()
        if (event.key === ']') return upNext.skip()
        if (letter === 'o') return upNext.open()
        return upNext.done()
      }
      // G and g g: the last note to read, and the first.
      const end = listEnd(event)
      if (end) {
        event.preventDefault()
        event.stopPropagation()
        const to = end === 'last' ? stepFrom(items.length, -1) : stepFrom(-1, 1)
        if (to >= 0 && to !== at) (chime('page'), setAt(to))
        return
      }
      const next = letter === 'j' || event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === ' '
      const back = letter === 'k' || event.key === 'ArrowUp' || event.key === 'ArrowLeft'
      // Every plain key is Read's while it is open: none reaches the list
      // or the note underneath, where a stray letter would act or type.
      if (event.key.length === 1 || next || back || event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
      // A page turned sounds like one; at either end there is no page to turn.
      if ((next && stepFrom(at, 1) >= 0) || (back && stepFrom(at, -1) >= 0)) chime('page')
      // Reading by the keys: nothing but the words.
      if (next || back) {
        clearTimeout(sleep.current)
        setAwake(false)
      }
      if (next) setAt((n) => (stepFrom(n, 1) >= 0 ? stepFrom(n, 1) : n))
      else if (back) setAt((n) => (stepFrom(n, -1) >= 0 ? stepFrom(n, -1) : n))
      else if (event.key === 'Escape') onClose()
      // ? the keys for reading, over the page.
      else if (event.key === '?') (event.stopImmediatePropagation(), window.dispatchEvent(new CustomEvent('haligtree:shortcuts', { detail: 'Reading' })))
      // ; a thought on the page in front of you, kept beside it, dated.
      else if (event.key === ';' && composerFor) openGloss(composerFor)
      else if ((letter === 'e' || event.key === 'Enter') && item && item.body === undefined) {
        event.preventDefault()
        toggleLock()
      }
      // L: the notes it links to, open under it in place, or shut again.
      else if (letter === 'l') toggleLinks()
      // Deal with it while it is in front of you: an exit or a task, then the
      // next page. ⌘Z still takes it back.
      // ⌫ is the Bin, as on every list; D too.
      else if (item?.type === 'capture' && (event.key === 'Backspace' || event.key === 'Delete' || (event.key.length === 1 && 'prdthw'.includes(letter)))) {
        event.preventDefault()
        const key = event.key === 'Backspace' || event.key === 'Delete' ? 'd' : letter
        const next = (): void => setAt((n) => (stepFrom(n, 1) >= 0 ? stepFrom(n, 1) : n))
        // Undone, it is back where you left it: the page you took it from.
        const here = at
        const gone = item.id
        const back = (): void => (setBinned((all) => all.filter((one) => one !== gone)), setAt(here))
        if (key === 't') void makeTask({ capture: item.id }, 'Now a task', { onUndo: back }).then((made) => made && next())
        else if (key === 'd') void exit(item.id, 'discarded', back).then(() => {
          // In the Bin, its page goes: on to the next, back to the one before at the end, or the reading ends with none left.
          const skip = [...binned, gone]
          setBinned(skip)
          const to = stepFrom(here, 1, skip) >= 0 ? stepFrom(here, 1, skip) : stepFrom(here, -1, skip)
          if (to >= 0) setAt(to)
          else onClose()
        })
        else void exit(item.id, { p: 'promoted', r: 'resolved', h: 'question', w: 'writing' }[key as 'p' | 'r' | 'h' | 'w'], back).then(next)
      }
    }
    // Taken first, so the lists and the editor underneath never see the keys.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [items.length, item, at, onClose, writing, queue, ended, leaving, sortedHere, binned, moving, panel, inPlace]) // eslint-disable-line react-hooks/exhaustive-deps

  // The focus comes here while reading, and goes back where it was after.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null
    box.current?.focus()
    // Reading opens out and folds away, like a panel.
    chime('read')
    return () => {
      chime('unread')
      was?.focus?.()
    }
  }, [])

  if (!item) return null
  const group = sorting ? groups.find((one) => one.members.includes(item.id)) : undefined
  // Its own words can be written in, and thought about; a clue is read only.
  const own = item.body === undefined
  const shown = page && page.id === item.id ? page : null
  // Private words blur like everywhere else, clear where you point or write.
  const hidden = shown?.private ? '' : undefined
  const lead = !!shown && leads(shown)
  // No words of its own yet (a question only asked): the thoughts follow the title closely, with no empty page between.
  const blank = !!shown && (typeof shown.body === 'string' ? !shown.body.trim() : !JSON.stringify(shown.body ?? null).includes('"text":"'))
  // A click while locked only marks the spot: unlocking puts the caret there.
  const mark = (event: React.MouseEvent): void => {
    if (writing || !own) return
    // Words being selected to copy are being read, not marked.
    if (!window.getSelection()?.isCollapsed) return
    caret.current = reader.current?.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null
  }
  // Its tags read live from the words, so one typed in shows here at once.
  // How long it takes to read, as the note's bar says it (note-size.tsx) and the Feed's pages do: after its date.
  const metaParts = shown ? [...(shown.meta ?? []), ...(size?.words ? [`${howLong(minutesToRead(size.words))} read`] : []), ...tagsOf(shown.body)] : []
  const meta = metaParts.join(' · ')
  const linked = own && inPlace && shown ? linkedIn(shown.body, item.type === 'capture' ? item.id : `${item.type}:${item.id}`) : []
  // Over the whole window, not inside the pane it was opened from: no
  // sidebar, no other pane, no header. Nothing underneath moves, so leaving
  // puts back the layout exactly as it was.
  return createPortal(
    <div
      ref={box}
      tabIndex={-1}
      data-awake={awake || undefined}
      onPointerMove={(event) => {
        wake()
        setNear(event.clientY < 96)
      }}
      onPointerLeave={() => setNear(false)}
      className={cn('mf-read fixed inset-0 z-[45] isolate flex flex-col bg-background text-foreground outline-none transition-opacity duration-300 ease-in-out', leaving && 'pointer-events-none opacity-0')}
      role="dialog"
      aria-label="Reading"
    >
      {/* Somewhere to hold the window by, where its title bar was. */}
      <div data-drag-strip="" aria-hidden className="absolute inset-x-0 top-0 h-10 [-webkit-app-region:drag]" />
      {/* How far down the page you are: a hairline, only on a page long enough to scroll. */}
      {progress !== null && (
        <div data-read-progress className="pointer-events-none absolute inset-x-0 top-0 z-10">
          <ProgressBar edge square value={progress} label="How far down the page" thick={2} duration={0} silent fill="color-mix(in oklab, var(--foreground) 20%, transparent)" track="transparent" />
        </div>
      )}
      {/* The way out: unseen while you read, there as soon as the pointer
          comes near the top (or the keys reach it). Esc does the same. */}
      {/* The lock always shows, so it is plain which state the page is in; "Done reading" fades while you read. */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2 [-webkit-app-region:no-drag]">
        {/* The queue panel's switch, left of the lock so the lock never moves. */}
        {queue && !ended && (
          <Tip label={panel ? 'Hide the queue  ⇧⌘U' : 'Show the queue  ⇧⌘U'}>
            <button
              type="button"
              data-read-queue-toggle={panel ? 'open' : 'shut'}
              aria-label={panel ? 'Hide the queue' : 'Show the queue'}
              aria-pressed={panel}
              onClick={togglePanel}
              className={cn('flex size-7 items-center justify-center rounded-full shrink-0 border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', panel && 'bg-accent text-foreground')}
            >
              {/* The Queue's own drawing, as in the sidebar. */}
              <ListVideo className="size-4" />
            </button>
          </Tip>
        )}
        {/* Its linked notes in place, left of the lock so the lock never moves. */}
        {own && !ended && (
          <Tip label={inPlace ? 'Close its links  L' : 'Open its links in place  L'}>
            <button
              type="button"
              data-read-links-toggle={inPlace ? 'open' : 'shut'}
              aria-label={inPlace ? 'Close its links' : 'Open its links in place'}
              aria-pressed={inPlace}
              onClick={toggleLinks}
              className={cn('flex size-7 items-center justify-center rounded-full shrink-0 border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', inPlace && 'bg-accent text-foreground')}
            >
              <Link2 className="size-4" />
            </button>
          </Tip>
        )}
        {/* Reading or writing, like Obsidian's: one button, the same spot either way, its icon swapped in place. */}
        {own && !ended && (
          <Tip label={writing ? 'Lock: back to reading  ⌘L' : 'Unlock to edit  ⌘L'}>
            <button
              type="button"
              data-read-lock={writing ? 'open' : 'locked'}
              aria-label={writing ? 'Lock: back to reading' : 'Unlock to edit'}
              aria-pressed={writing}
              onClick={toggleLock}
              className={cn('flex size-7 items-center justify-center rounded-full shrink-0 border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', writing && 'text-foreground')}
            >
              {writing ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
            </button>
          </Tip>
        )}
        <span className={cn('transition-opacity duration-300 ease-in-out has-focus-visible:opacity-100', near || writing || !told ? 'opacity-100' : 'opacity-0')}>
        <Tip label="Stop reading">
          <button
            type="button"
            onClick={() => onClose()}
            className="flex h-7 items-center gap-1.5 rounded-full border bg-background px-3 text-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ReadDone className="size-3.5" />
            {sorting ? 'Done sorting' : 'Done reading'}
          </button>
        </Tip>
        </span>
      </div>
      {longform && !writing && <LineRestack host={wordsBox} onLine={longform.onLine} />}
      {ended ? <QueueDone ended={ended} onBack={leave} onPutBack={putBack} /> : <>
      <div ref={(el) => void ((scroller.current = el), setScrollBox(el))} onScroll={measure} data-dock-scroll className={cn('min-h-0 flex-1 overflow-y-auto', queue && panel && 'xl:pr-80')}>
        {/* j and k turn the page hundreds of times: by key the next one is
            simply there; by the arrows it rises in. */}
        <AnimatePresence mode="wait" initial={false} custom={byKeys()}>
          <motion.article
            key={item.id}
            custom={byKeys()}
            variants={TURN}
            initial={byKeys() ? false : 'from'}
            animate="here"
            exit="gone"
            transition={{ duration: 0.16, ease: EASE }}
            // A page, not a card: the words straight on the window, in the
            // column the note's own text sets (36em of it, about seventy
            // characters), the title over it. A short note sits in the upper
            // third, not lost in the middle of an empty page. At least as tall as the window's page, so a short
            // note's thoughts sit at its foot, as on the note's own page; a long one pushes them on after its words.
            className="mx-auto flex min-h-full w-full max-w-[calc(36em+3rem)] flex-col px-6 pt-[clamp(4rem,15vh,8.5rem)] pb-16 text-[length:calc(1.1875rem*var(--mf-text-scale,1))] sm:max-w-[calc(36em+8rem)] sm:px-16"
          >
            {/* Sorting: the group it came in with, quietly over the page. */}
            {sorting && group && <p data-sort-group="" className="mb-3 truncate text-meta text-muted-foreground">{group.name}</p>}
            {shown?.title && <h1 data-private={hidden} className="private-text font-heading text-[2.25rem] leading-[1.15] font-semibold tracking-[-0.022em] text-balance"><Tagged text={shown.title} onTag={openTag} /></h1>}
            {/* What it is, when, from where, its tags: under the title. With no
                title and no short first line to stand as one, above the words. */}
            {longform && shown?.title && (
              <div data-read-longform="" className="mt-3 mb-9 flex flex-col gap-3">
                {/* Its dek, when it is not the words' own opening, which follow at once. */}
                {longform.dek && !JSON.stringify(shown.body ?? '').includes(JSON.stringify(longform.dek.replace(/…$/, '')).slice(1, 40)) && <p data-read-dek="" data-private={hidden} className="private-text font-serif text-[1.3rem] leading-snug text-pretty text-muted-foreground">{longform.dek}</p>}
                <p data-read-minutes="" className="text-meta text-muted-foreground tabular-nums">{longform.minutes} min read · {dayjs(longform.made).format(dayjs(longform.made).year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY')}</p>
              </div>
            )}
            {!longform && meta && (shown?.title || !lead) && <p data-read-meta="" className={cn('truncate text-meta text-muted-foreground', shown?.title ? 'mt-3 mb-9' : 'mb-6')}><Tagged text={meta} onTag={openTag} /></p>}
            {/* Its Context's pictures, drawn, never written out. */}
            {!!shown?.pictures?.length && <div data-read-context-pictures="" className="-mt-3 mb-6 flex flex-wrap gap-2">{shown.pictures.map((src) => <img key={src} src={src} alt="" className="h-24 max-w-48 rounded-md border object-cover" />)}</div>}
            {shown && (
              <div data-private={hidden}>
                <div
                  ref={setWordsBox}
                  onClick={mark}
                  // With no title, the short first line is the title: the meta line goes right under it.
                  style={lead && meta ? ({ '--meta': JSON.stringify(meta) } as React.CSSProperties) : undefined}
                  className={cn(
                    'private-text relative',
                    // A long read sets its words in the serif, as a printed essay is.
                    longform && '[&_.tiptap.ProseMirror_:is(p,li,blockquote)]:font-serif [&_.tiptap.ProseMirror_p]:leading-[1.7]',
                    // The ::after keeps the meta line's room; MetaUnderLead draws its words over it.
                    lead && !!meta && '[&_.tiptap.ProseMirror>:first-child]:after:text-transparent [&_.tiptap.ProseMirror>:first-child]:after:select-none [&_.tiptap.ProseMirror>:first-child]:after:mt-3 [&_.tiptap.ProseMirror>:first-child]:after:mb-9 [&_.tiptap.ProseMirror>:first-child]:after:block [&_.tiptap.ProseMirror>:first-child]:after:font-sans [&_.tiptap.ProseMirror>:first-child]:after:text-meta [&_.tiptap.ProseMirror>:first-child]:after:font-normal [&_.tiptap.ProseMirror>:first-child]:after:tracking-normal [&_.tiptap.ProseMirror>:first-child]:after:content-[var(--meta)]',
                    // The column sets the margins, not the editor's own gutter.
                    '[--mf-padding:0] [&_.haligtree-editor-content]:p-0 [&_.tiptap.ProseMirror>:first-child]:mt-0!',
                    // Reading, an empty last line is not shown; writing, it is the line the caret is on (and where / opens its menu).
                    !writing && '[&_.ProseMirror>p:last-child:has(>br:only-child)]:hidden',
                    // The short first line, set as the title is.
                    lead && '[&_.tiptap.ProseMirror>:first-child]:font-heading [&_.tiptap.ProseMirror>:first-child]:text-[2.25rem]! [&_.tiptap.ProseMirror>:first-child]:leading-[1.15]! [&_.tiptap.ProseMirror>:first-child]:font-semibold! [&_.tiptap.ProseMirror>:first-child]:tracking-[-0.022em] [&_.tiptap.ProseMirror>:first-child]:border-0! [&_.tiptap.ProseMirror>:first-child]:p-0! [&_.tiptap.ProseMirror>:first-child]:text-balance',
                  )}
                >
                  {lead && !!meta && <MetaUnderLead host={wordsBox} meta={meta} onTag={openTag} />}
                  <HaligtreeEditor
                    key={`${item.id}-${writing}-${again}`}
                    // The line under the title says how long it is, as a note's bar does: no second count under the
                    // last line while writing here; words picked still show theirs (lib/editor-kinds.ts).
                    kind="read"
                    shape="document"
                    // The same powers as its page in Pages; locked, words can still be kept.
                    {...(own && shown
                      ? notePowers({ table: item.type === 'capture' ? 'captures' : 'nuggets', id: item.id, kind: shown.kind ?? item.type, fields: shown.fields, text: shown.label, titled: !!shown.title, created: shown.created, updated: shown.updated, origin: item.type === 'capture' ? { captureId: item.id, from: item.id } : { captureId: shown.captureId, attribution: shown.attribution, from: item.id }, onOpen: (type, id) => (type === 'tag' ? openTag(id) : window.api.openInHome(type, id)), reading: !writing })
                      // A clue is read only: no dock of block tools (headings, lists, align). Left to its default, the
                      // editor's dock sat at the foot of the clue's short box, over its first words, as if words were
                      // picked on open (item 338).
                      : { host: window.api, readOnly: true, toolbar: false as const, tokens: TAGS, onTokenClick: (token: { name: string; value: string }) => token.name === 'tag' && openTag(token.value) })}
                    // Where the click was, or the end when E asked.
                    // Kept in state, not read from the click's ref at each render: an editor made again (StrictMode) is made with the same spot.
                    // Sorting writes as it reads, so it starts at the top of each note; E asks for the end.
                    autofocus={writing && openAt === null ? (sorting ? 'start' : 'end') : false}
                    onGone={(gone) => {
                      if (reader.current === gone) reader.current = null
                      setPageEditor((now) => (now?.editor === gone ? null : now))
                    }}
                    onReady={(editor) => {
                      if (own) words.ready(editor)
                      reader.current = editor
                      setPageEditor({ id: item.id, editor })
                      // Locked or unlocked, the page stays where it was scrolled to.
                      const kept = keptScroll.current
                      keptScroll.current = null
                      if (kept !== null) requestAnimationFrame(() => scroller.current && (scroller.current.scrollTop = kept))
                      if (writing && openAt !== null) editor.commands.focus(Math.min(openAt, editor.state.doc.content.size), { scrollIntoView: false })
                    }}
                    defaultContent={shown.body ?? ''}
                    onChange={(doc, editor) => {
                      setPage((now) => (now && now.id === item.id ? { ...now, body: doc } : now))
                      save(doc, editor)
                    }}
                    slash={writing}
                    // Writing here, Vim as everywhere else (if you have it on): a quiet place to work text over. Reading, the keys are Read's.
                    vim={writing ? undefined : false}
                  />
                </div>
              </div>
            )}
            {/* The notes it links to, each whole under it, locked or written in as the page is: saved where each lives. */}
            {own && inPlace && shown && (
              <section data-read-links={linked.length} className="mt-12 flex flex-col gap-3">
                <h2 className="text-meta text-muted-foreground">{linked.length ? 'Linked from here' : 'No notes linked from here'}</h2>
                {linked.map((one) => <EmbeddedNote key={`${one}-${writing}`} link={one} label="" powers reading={!writing} onLeave={onClose} />)}
              </section>
            )}
            {shown?.who && <p data-private={hidden} className="mt-5 text-control text-muted-foreground"><Signed who={shown.who} where={shown.where} year={fieldOf(shown.fields, 'year')} className="private-text" /></p>}
            {/* Thoughts kept on it stay with the words; a new one goes in the
                composer under the page. */}
            {longform && shown && <div data-read-foot="" className="mt-14">{longform.foot}</div>}
            {shown && own && <div data-private={hidden} data-read-thoughts="" className={cn('mt-auto', blank && !writing ? 'pt-2' : longform ? 'pt-8' : 'pt-16')}><GlossComposer id={item.id} field={false} /></div>}
          </motion.article>
        </AnimatePresence>
      </div>
      <BackToTop target={scrollBox} />
      {/* A thought (or a clue) the moment it comes, without leaving the page. */}
      {/* Sorting writes in the note itself, so it has no thought bar under it. */}
      {/* What sits at the foot, floated over the page's foot as it blurs out under it; the page keeps room to scroll clear. */}
      <div ref={readDock} data-read-dock className="relative z-10 shrink-0">
      <BlurEdge bar />
      {composerFor && !sorting && (clueMode || thoughtBar) && <div className="relative shrink-0 px-6 pt-1 pb-2 sm:px-16"><ThoughtBar key={composerFor} id={composerFor} clue={clueMode} /></div>}
      {queue && <UpNext queue={queue} at={at} read={read} onSkip={upNext.skip} onDone={upNext.done} onOpen={upNext.open} />}
      {sorting && item && (
        <SortBar left={items.filter((one) => !sortedHere.includes(one.id) && !binned.includes(one.id)).length} tagging={tagging} moving={moving} groups={note ? [] : groups} own={note ? undefined : group}
          onTagging={setTagging} onMoving={setMoving} onKeep={sort.keep} onTag={sort.tag} onMove={sort.move} onBin={sort.bin} />
      )}
      {/* The only furniture: where you are, and the way to the next. Quiet until the pointer moves. */}
      <footer className="mf-fade relative flex shrink-0 items-center justify-center gap-4 pt-2 pb-3 text-meta text-muted-foreground">
        {/* One note read alone has nowhere to step: no "1 / 1" and two dead arrows. */}
        {items.length > 1 && <span className="flex items-center gap-1 tabular-nums">
          <span className="text-foreground"><Rolling text={at + 1} /></span> / {num(items.length)}
          <Tip label="Next"><button type="button" aria-label="Next" disabled={stepFrom(at, 1) < 0} onClick={() => (chime('page'), setAt(stepFrom(at, 1)))} className="ml-1 flex size-6 items-center justify-center rounded-md hover:bg-accent hover:text-foreground disabled:opacity-35"><ArrowDown className="size-3.5" /></button></Tip>
          <Tip label="Back"><button type="button" aria-label="Previous" disabled={stepFrom(at, -1) < 0} onClick={() => (chime('page'), setAt(stepFrom(at, -1)))} className="flex size-6 items-center justify-center rounded-md hover:bg-accent hover:text-foreground disabled:opacity-35"><ArrowUp className="size-3.5" /></button></Tip>
        </span>}
        {writing && <span>Saved as you go</span>}
      </footer>
      </div>
      {queue && panel && (
        <QueuePanel queue={queue} at={at} read={read} onJump={(to) => to !== at && (flush(), chime('page'), setAt(to))} onMove={reorder} onRemove={unqueue} onClose={togglePanel}
          onOpen={(row) => (flush(), chime('open'), onClose(), window.api.openInHome(row.type, row.itemId))} onTag={openTag} />
      )}
      </>}
    </div>,
    document.body
  )
}

/**
 * Words chosen in a long read: "Say this line again" under them, the choice
 * kept as it is pressed, so the line goes into a restack as it was chosen.
 */
function LineRestack({ host, onLine }: { host: HTMLElement | null; onLine: (line: string) => void }): React.JSX.Element | null {
  const [at, setAt] = useState<{ left: number; top: number; line: string } | null>(null)
  useEffect(() => {
    if (!host) return
    const watch = (): void => {
      const chosen = window.getSelection()
      if (!chosen || chosen.isCollapsed || !chosen.rangeCount || !host.contains(chosen.anchorNode)) return setAt(null)
      const line = chosen.toString().replace(/\s+/g, ' ').trim()
      if (!line) return setAt(null)
      const box = chosen.getRangeAt(0).getBoundingClientRect()
      setAt({ left: box.left + box.width / 2, top: box.bottom + 10, line })
    }
    document.addEventListener('selectionchange', watch)
    return () => document.removeEventListener('selectionchange', watch)
  }, [host])
  if (!at) return null
  return (
    <button type="button" data-read-restack-line="" onMouseDown={(event) => event.preventDefault()}
      onClick={() => (chime('tap'), onLine(at.line), window.getSelection()?.removeAllRanges(), setAt(null))}
      style={{ left: at.left, top: at.top }}
      className="fixed z-20 flex h-7 -translate-x-1/2 items-center gap-1.5 rounded-full border bg-background px-3 text-control text-foreground shadow-sm transition-colors hover:bg-accent">
      <Repeat2 className="size-3.5" /> Say this line again
    </button>
  )
}

/** Minutes as you would say them: "under a minute", "1 minute", "38 minutes", "1 hour 5 minutes". */
const took = (minutes: number): string => {
  const whole = Math.round(minutes)
  if (whole < 1) return 'under a minute'
  if (whole < 60) return `${plural(whole, 'minute')}`
  const hours = Math.floor(whole / 60)
  const rest = whole % 60
  return `${plural(hours, 'hour')}${rest ? ` ${plural(rest, 'minute')}` : ''}`
}

/**
 * The end of the queue, on the reading page itself: how many you read and in
 * how long, the ones you marked, and the way back. The last one can be put
 * back, for a Done pressed too soon.
 */
function QueueDone({ ended, onBack, onPutBack }: { ended: { titles: { id: string; title: string; private: boolean }[]; minutes: number }; onBack: () => void; onPutBack: () => void }): React.JSX.Element {
  const flat = still()
  const count = ended.titles.length
  return (
    <div data-queue-done className="min-h-0 flex-1 overflow-y-auto">
      <motion.div initial={flat ? false : { opacity: 0, transform: shift('translateY(8px)') }} animate={{ opacity: 1, transform: shift('translateY(0px)') }} transition={{ duration: 0.32, ease: EASE }}
        className="mx-auto flex w-full max-w-[calc(36em+3rem)] flex-col px-6 pt-[clamp(4rem,15vh,8.5rem)] pb-16 sm:max-w-[calc(36em+8rem)] sm:px-16">
        <h1 className="font-heading text-[2.25rem] leading-[1.15] font-semibold tracking-[-0.022em] text-balance">That was the whole queue.</h1>
        <p className="mt-3 text-[1.1875rem] text-muted-foreground">
          <strong className="font-semibold text-foreground">{num(count)} read in {took(ended.minutes)}.</strong> Each one waits under “Read” on the Queue page, dated.
        </p>
        {count > 0 && (
          <ol className="mt-8 flex flex-col gap-1.5 border-l-2 border-foreground/10 pl-4">
            {ended.titles.map((one, n) => (
              <motion.li key={one.id} initial={flat ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: flat ? 0 : 0.15 + Math.min(n, 8) * 0.04, ease: [0.42, 0, 0.58, 1] as const }}
                data-private={one.private ? '' : undefined} className="private-text flex items-baseline gap-2 text-body text-foreground/85">
                <span className="text-[var(--tt-color-text-green)]">✓</span>
                <span className="min-w-0 truncate">{one.title}</span>
              </motion.li>
            ))}
          </ol>
        )}
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <button type="button" autoFocus onClick={onBack} className="flex h-9 items-center gap-2 rounded-full bg-foreground px-4 text-control font-medium text-background transition-colors hover:bg-foreground/85">
            Back to the Queue <Kbd className="bg-background/15 text-current">↵</Kbd>
          </button>
          <button type="button" onClick={onPutBack} className="h-9 rounded-full px-3 text-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Not finished with the last one? Put it back
          </button>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * Reading the queue: a small bar under the page with what comes next, Next to
 * go on and Done, next to count this one read on the way. A link that is only
 * a link offers its page in the browser, counted read once you come back.
 */
function UpNext({ queue, at, read, onSkip, onDone, onOpen }: { queue: QueueRow[]; at: number; read: Set<string>; onSkip: () => void; onDone: () => void; onOpen: () => void }): React.JSX.Element {
  const now = queue[at]
  const next = queue[at + 1]
  const kind = next ? CAPTURE_TYPES.find((one) => one.id === next.kind) : undefined
  const button = 'flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-control transition-colors hover:bg-accent hover:text-foreground'
  return (
    <div data-up-next className="relative z-10 flex shrink-0 justify-center px-4 pb-1">
      <div className={`flex max-w-full min-w-0 items-center gap-1 rounded-full py-1 pr-1 pl-3.5 text-control ${FLOAT}`}>
        <span className="shrink-0">{next ? 'Up next:' : 'Last in the queue'}</span>
        {next && (
          <span className="flex min-w-0 items-center gap-1.5 pl-1.5 text-foreground">
            {kind && <kind.icon className="size-3.5 shrink-0" style={{ color: kind.tint }} />}
            <span data-private={next.private ? '' : undefined} className="private-text max-w-[22ch] truncate font-medium">{next.title}</span>
          </span>
        )}
        <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-border" />
        {now?.url && (
          <Tip label={<span className="flex items-center gap-2">Read the page in your browser; read once you are back<Kbd>O</Kbd></span>}>
            <button type="button" onClick={onOpen} className={button}>Open the page</button>
          </Tip>
        )}
        {next && (
          <Tip label={<span className="flex items-center gap-2">Next, keeping this one in the queue<Kbd>]</Kbd></span>}>
            <button type="button" onClick={onSkip} className={button}>Next</button>
          </Tip>
        )}
        <Tip label={<span className="flex items-center gap-2">{next ? 'This one read, and on to the next' : 'This one read, and the queue done'}<Kbd>⇧→</Kbd></span>}>
          <button type="button" onClick={onDone} className={cn(button, 'bg-foreground text-background hover:bg-foreground/85 hover:text-background')}>
            {now && read.has(now.id) ? 'Read' : next ? 'Done, next' : 'Done'}
          </button>
        </Tip>
      </div>
    </div>
  )
}

/**
 * Sorting what came in from Apple Notes or Obsidian: a small bar under the
 * page with how many are left and plain buttons: Keep, Move, Bin, and the
 * tags you use most as chips, a click giving it that tag (+ to type another).
 * Each one sorts it and turns to the next; Undo brings it back.
 */
function SortBar({ left, tagging, moving, groups, own, onTagging, onMoving, onKeep, onTag, onMove, onBin }: {
  left: number
  tagging: boolean
  moving: boolean
  groups: Group[]
  own: Group | undefined
  onTagging: (on: boolean) => void
  onMoving: (on: boolean) => void
  onKeep: () => void
  onTag: (name: string) => void
  onMove: (group: string | null, name: string) => void
  onBin: () => void
}): React.JSX.Element {
  const others = groups.filter((one) => one.id !== own?.id && one.members.length > 1)
  const tags = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>).slice(0, 5)
  const field = useRef<HTMLInputElement>(null)
  // The + asked for, the tag field takes the keys at once.
  useEffect(() => void (tagging && requestAnimationFrame(() => field.current?.focus())), [tagging])
  const button = 'flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-control text-foreground transition-colors hover:bg-accent'
  return (
    <div data-sort-bar={left} className="relative z-10 flex shrink-0 flex-col items-center gap-1.5 px-4 pb-1">
      {/* The tags you use most, a click away; + for one of your own. */}
      <div data-sort-tags="" className="flex max-w-full flex-wrap items-center justify-center gap-1.5 text-xs">
        {tagging ? (
          <div data-sort-tag="" className="flex min-w-48 items-center gap-1 pt-3 [&>div]:mb-0">
            <TagRow tags={[]} field={field} autoFocus onAdd={onTag} onRemove={() => undefined} onDone={() => (chime('off'), onTagging(false))} />
          </div>
        ) : (
          <>
            {tags.map((one) => (
              <button key={one.tag} type="button" data-sort-tag-pick={one.tag} onClick={() => onTag(one.tag)} className="rounded-full transition-[filter] hover:brightness-95">
                <TagChip tag={one.tag} color={one.color} className="h-6 pr-2" />
              </button>
            ))}
            <Tip label="Another tag">
              <button type="button" aria-label="Another tag" data-sort-tag-button="" onClick={() => (chime('on'), onTagging(true))}
                className="flex size-6 items-center justify-center rounded-full shrink-0 border border-dashed border-foreground/25 text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground">
                <Plus className="size-3.5" />
              </button>
            </Tip>
          </>
        )}
      </div>
      <div className={`flex max-w-full min-w-0 flex-wrap items-center justify-center gap-1 rounded-2xl py-1 pr-1 pl-3.5 text-control ${FLOAT}`}>
        <span className="flex shrink-0 items-center gap-1.5 font-medium text-foreground">
          <span aria-hidden className="size-1.5 rounded-full shrink-0 bg-[var(--tt-color-text-orange)]" />
          <span><Rolling text={left} /> left</span>
        </span>
        <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-border" />
        <button type="button" data-sort-keep="" onClick={onKeep} className={cn(button, 'bg-foreground text-background hover:bg-foreground/85 hover:text-background')}>Keep</button>
        <DropdownMenu open={moving} onOpenChange={onMoving}>
          <DropdownMenuTrigger asChild>
            <button type="button" data-sort-move="" className={button}>Move<ChevronDown className="size-3.5 text-muted-foreground" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" side="top" className="max-h-72 w-60 overflow-y-auto">
            {others.map((one) => (
              <DropdownMenuItem key={one.id} data-move-to={one.name} onSelect={() => onMove(one.id, one.name)}>
                <span className="truncate">{one.name}</span>
              </DropdownMenuItem>
            ))}
            {own && others.length > 0 && <DropdownMenuSeparator />}
            {own && <DropdownMenuItem data-move-out="" onSelect={() => onMove(null, 'Writing')}>No group</DropdownMenuItem>}
            {!own && !others.length && <DropdownMenuItem disabled>No other groups in Pages</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" data-sort-bin="" onClick={onBin} className={button}>Bin</button>
      </div>
    </div>
  )
}
