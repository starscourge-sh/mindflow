import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useBeforePaint } from '@/lib/before-paint'
import { useGridPinch } from './grid-pinch'
import { detent } from '@/lib/haptics'
import { isKey } from '@/lib/keys'
import { createPortal } from 'react-dom'
import { useNav, useStepped } from '@/lib/nav'
import { AudioLines, Check, Copy, Eye, Files, Image as ImageIcon, Layers, LayoutGrid, Plus, Unlink, X } from 'lucide-react'
import { openFileLook } from '@/components/attachment/file-look'
import { FileText } from '@/components/ui/icons'
import { call, unloaded, useLive } from '@/lib/haligtree'
import { useSmallPicture } from '@/lib/notes'
import { headingIn } from '@/lib/capture-links'
import { isPdfHref } from '@/components/pdf/pdf-reader'
import { showBook } from '@/lib/reading-shelf'
import { openLook } from '@/components/image/image-look'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { MenuGlyph } from '@/components/ui/menu-icon'
import { Search } from '@/components/search'
import { HOLDERS, addDropped, addFromPicker, binFiles, binUnlinked, keepInFiles, noteTitle, putInNote, readFiles, takeMediaFile, takeUnlinked } from '@/lib/media-files'
import { useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { GRACE } from '@/components/pdf/pdf-peek'
import { canSplit, openAside } from '@/lib/split'
import { chime } from '@/lib/sound'
import { pictureLines } from '@/lib/picture-actions'
import { renameRecording } from '@/lib/sound-names'
import { batchNow, onTranscribing, stopBatch, transcribeAll } from '@/lib/transcribe'
import { isMac } from '@/lib/tiptap-utils'
import { Orb } from './orb'
import { FoldItem, Kbd, MenuRows, NewButton, Page, refuse, toast, typing, useListKeys, VirtualList } from './ui'
import { Example } from './example'
import { EXAMPLE } from '@/lib/examples'
import adamUrl from '@/assets/sandbox/creation-of-adam.webp'
import ermineUrl from '@/assets/sandbox/lady-with-an-ermine.webp'
import idealCityUrl from '@/assets/sandbox/ideal-city.webp'
import vasariUrl from '@/assets/sandbox/giorgio-vasari.webp'
import { heroOpen } from '@/lib/hero'
import { DENSE, AudioDays, FileFace, kindWord, letGoWhen, nameOf, useFileFace, PICTURE, PICTURE_GAP, PictureMonths, pictureFilterOf, pictureSpans, RECENT_CARD, RECENT_GAP, RecentGrid, SHELVES, shelfOf, stepLine, UnlinkedDays, unlinkedOrder, unlinkedSpans, useTileWays, type PictureFilter, type Shelf, type TileWays } from './files-shelves'
import { TabChips } from './tab-chips'
import { FinderDrop } from './carry'
import { Chip, Display, arrange, useView, type Density, type Facet } from './display'
import { FILE_SORTS, FilesTable, fileOrder, playFile, stopFile, type FileFacts } from './files-table'
import { openedHere } from '@/lib/media-opened'
import { ListSearch, tileClass } from './note-list'
import { SoundPlayer } from './sound-player'
import { RowMenu, type RowItem } from './row-menu'
import { NOTE_ISLANDS, actsOn, pickLines, type Selecting } from '@/lib/one-or-many'
import { num, plural, whenInLine } from '../../../../main/dates'
import { Folders } from './files-folders'
import type { Media, MediaKind, MediaUse } from '../../../../main/media'
import { quoted } from '../../../../main/clip'

/** The tabs over the page: every kind at once, then each shelf (a GIF sits with the pictures). */
const ICONS: Record<Shelf, React.ComponentType<{ className?: string }>> = { picture: ImageIcon, audio: AudioLines, document: Files }
/** What each tab's own view is called in Display's "View as", beside Table. */
const OWN_VIEW: Record<'all' | Shelf, string> = { all: 'Folders', picture: 'Grid', audio: 'List', document: 'Grid' }
/** Pictures' quiet filter: every picture and film, the stills, the films. */
const PICTURE_FILTERS: { value: PictureFilter; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'images', label: 'Images' }, { value: 'videos', label: 'Videos' }]
/** The latest of some dates, written as ISO text; '' when none. */
const later = (...all: (string | null | undefined)[]): string => all.reduce<string>((most, one) => (one && one > most ? one : most), '')
/** A tile as wide as a note's in Gems' grid, with the same room between. */
const TILE = 184
/** Photos' steps for a grid of pictures, pinched: its years and months mosaics (files-shelves.tsx), then nine, seven, five and three across. */
const PINCH_STEPS = [DENSE.years, DENSE.months, 9, 7, 5, 3]
const GAP = 12

/**
 * A few made-up files, as a book soon holds them: pictures from the sandbox's paintings, two documents and a recording,
 * each kept in a made-up note. Drawn by Files' own folders and Recent on the empty page, faded, and never saved.
 */
const exampleFiles = (): Media[] => ([
  [adamUrl, 'picture', 'The Creation of Adam.webp', 'Michelangelo and the ceiling'],
  [ermineUrl, 'picture', 'Lady with an Ermine.webp', 'Leonardo’s portraits'],
  [idealCityUrl, 'picture', 'The Ideal City.webp', 'Vasari’s Lives: notes'],
  [vasariUrl, 'picture', 'Giorgio Vasari.webp', 'Vasari’s Lives: notes'],
  [`${EXAMPLE}hamlet.docx`, 'document', 'Hamlet, Act III, scene 1.docx', 'To be, or not to be'],
  [`${EXAMPLE}reading.txt`, 'document', 'Classics to read this year.txt', 'Read twelve classics this year'],
  [`${EXAMPLE}frankenstein.m4a`, 'audio', 'Frankenstein, chapter 5, read aloud.m4a', 'Frankenstein: the dreary night']
] as const).map(([src, kind, name, title], at): Media => ({
  src, kind, name, size: kind === 'picture' ? 0 : 48_000 + at * 9_000, type: 'capture', id: `${EXAMPLE}file-${at}`, title, private: false, near: '',
  at: new Date(Date.now() - at * 3 * 3_600_000).toISOString(), uses: [{ type: 'capture', id: `${EXAMPLE}file-${at}`, title, private: false }],
  added: false, gone: false, how: 'attachment', seconds: kind === 'audio' ? 94 : undefined
}))

/** Any kind asked for, as one of the shelves or every kind: a GIF, an image or a video is a picture, a word it does not know is everything, never an empty page. */
const asShelf = (kind: string | null | undefined): 'all' | Shelf => kind === 'gif' || kind === 'image' || kind === 'video' ? 'picture' : SHELVES.find((one) => one.id === kind)?.id ?? 'all'
let nextKind: 'all' | Shelf | null = null
const takeKind = (): 'all' | Shelf | null => ((kind) => ((nextKind = null), kind))(nextKind)
/** Media, opened (or already open) on one kind. */
export function showMediaKind(kind: MediaKind | string): void {
  nextKind = asShelf(kind)
  window.dispatchEvent(new CustomEvent('haligtree:media-kind', { detail: nextKind }))
}

const keyOf = (one: Media): string => `${one.deck ? 'deck:' : ''}${one.src}`

/** A file's name without its ending, as a person says it. */
const bare = (name: string): string => name.replace(/\.[^.]+$/, '') || name

/**
 * "Add": a box in the page, as "Cards from a picture" has one: the Mac's picker for one file or many, or drop them on
 * it, or paste with ⌘V. Whatever comes in is shown at once, and the box closes; Esc or "Add" again closes it.
 */
function AddBox({ onShow, onClose }: { onShow: (src: string) => void; onClose: () => void }): React.JSX.Element {
  const done = (src: string): void => (onShow(src), onClose())
  useEffect(() => {
    const paste = (event: ClipboardEvent): void => {
      const files = [...(event.clipboardData?.files ?? [])]
      if (!files.length) return
      event.preventDefault()
      void addDropped(files, done)
    }
    const key = (event: KeyboardEvent): void => void (event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), chime('fold'), onClose()))
    window.addEventListener('paste', paste)
    window.addEventListener('keydown', key, true)
    return () => (window.removeEventListener('paste', paste), window.removeEventListener('keydown', key, true))
  }) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-media-add-box
      onDragOver={(event) => event.dataTransfer.types.includes('Files') && event.preventDefault()}
      onDrop={(event) => { if (!event.dataTransfer.files.length) return; event.preventDefault(); event.stopPropagation(); void addDropped([...event.dataTransfer.files], done) }}
      className="mb-4 grid gap-1.5 rounded-[6px] border border-dashed border-foreground/20 px-4 py-4">
      <span className="flex flex-wrap items-center gap-3 text-control text-(--mf-muted-strong)">
        <Button size="sm" className="h-8 cursor-pointer gap-1.5 px-3" data-media-choose onClick={() => void addFromPicker(done)}><Plus className="size-4" />Choose files…</Button>
        <span>or drop them on this box, or paste with <Kbd>⌘V</Kbd></span>
      </span>
      <span className="text-xs text-muted-foreground">Pictures, videos, audio, Word, Pages and spreadsheets, ZIPs.</span>
    </div>
  )
}

/**
 * Every picture, screenshot, GIF, video, recording and document in the book (a PDF or an EPUB is a book, and is on the Books
 * page), one tile a file, newest first: what its notes hold, and what was added here with no
 * note. A tile says where it is used, each a way to that note; clicked, the
 * newest note opens on it (⌥-click: to the side), or, used nowhere, the file
 * itself opens. It picks and goes to the Bin as every list's rows do.
 */
export function MediaView({ onOpen }: { onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const all = useLive(readFiles, [] as Media[])
  const [query, setQuery] = useState('')
  // Opened on a kind, or the one its step holds (Back, Forward, ⌘K on a file), else every kind.
  const nav = useNav()
  const stepKind = (): Shelf | undefined => (nav?.here.id === 'media' ? SHELVES.find((one) => one.id === nav.here.tab)?.id : undefined)
  const [kind, setKind] = useState<'all' | Shelf>(() => takeKind() ?? stepKind() ?? 'all')
  useEffect(() => {
    const on = (event: Event): void => setKind(asShelf((event as CustomEvent<string>).detail))
    window.addEventListener('haligtree:media-kind', on)
    return () => window.removeEventListener('haligtree:media-kind', on)
  }, [])
  useStepped(kind, (held: string) => setKind(asShelf(held)))
  // Pictures' filter: its stills and films together, or either alone.
  const [pictureFilter, setPictureFilter] = useState<PictureFilter>('all')
  // How each tab is drawn, ordered and filtered, kept per tab as every list keeps its own (display.tsx): its own view, or Table.
  const [view, setView] = useView(`files:${kind}`, { sort: 'newest', group: 'none' })
  const table = view.density === 'compact'
  const ownView: Density = kind === 'audio' ? 'list' : 'grid'
  // Search reaches inside: a picture's words as the Mac read them and a recording's transcript, from main's index (media.ts), one pass a search.
  const asked = query.trim()
  const [inside, setInside] = useState<{ query: string; keys: Set<string> } | null>(null)
  useEffect(() => {
    if (!asked) return void setInside(null)
    let live = true
    void call<string[]>('media:find', asked).then((keys) => live && setInside({ query: asked, keys: new Set(keys) }), () => undefined)
    return () => void (live = false)
  }, [asked, all])
  // A file opened in this window since the list was read: its "Opened" and its place in Recent move at once.
  const [openedTick, setOpenedTick] = useState(0)
  useEffect(() => {
    const on = (): void => setOpenedTick((n) => n + 1)
    window.addEventListener('haligtree:media-opened', on)
    return () => window.removeEventListener('haligtree:media-opened', on)
  }, [])
  // A recording the table started stops as the page goes.
  useEffect(() => stopFile, [])
  const facts = useMemo<FileFacts>(() => ({ opened: (one) => later(openedHere(one.src), one.openedAt) }), [openedTick]) // eslint-disable-line react-hooks/exhaustive-deps
  // "Unlinked": attachments the last note let go of, newest let go first; a filter on whatever kind is open.
  const [unlinkedOnly, setUnlinkedOnly] = useState(takeUnlinked)
  useEffect(() => {
    const on = (): void => (takeUnlinked(), setUnlinkedOnly(true), setQuery(''))
    window.addEventListener('haligtree:media-unlinked', on)
    return () => window.removeEventListener('haligtree:media-unlinked', on)
  }, [])
  // A shared deck's pictures (hundreds of paintings) wait under their own chip, so the book's own stay in view.
  const [decks, setDecks] = useState(false)
  const anyDeck = all.some((one) => one.deck)
  // What each picture shows and its near copies, read by the Mac in quiet minutes (main/picture-sight.ts).
  const labels = useLive(() => call<Record<string, string[]>>('pictures:sight'), {}, [], ['capture'])
  const near = useLive(() => call<string[][]>('pictures:near'), [], [], ['capture'])
  const [seeing, setSeeing] = useState<string | null>(null)
  const [copiesOnly, setCopiesOnly] = useState(false)
  // "More like this": a picture, and the ones most like it, closest first.
  const [like, setLike] = useState<{ src: string; title: string; srcs: string[] } | null>(null)
  const nearSet = useMemo(() => new Set(near.flat()), [near])
  const showLike = (one: Media): void => void call<{ src: string }[]>('pictures:like', one.src).then((list) => {
    if (!list.length) return refuse('Nothing kept looks like it yet')
    chime('tap')
    setLike({ src: one.src, title: one.name ? bare(one.name) : 'this picture', srcs: [one.src, ...list.map((each) => each.src)] })
  })
  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    // Its own words here at once; the words inside it (a picture's, a transcript) as main's index answers, a moment later.
    const within = inside?.query === query.trim() ? inside.keys : null
    // Pictures' own chips (what a picture shows, near copies) narrow Pictures alone, where they are drawn: kept for a
    // return there, never carried out to All or another kind (the owner, 6 Dec: "Diagram" left All showing one kind).
    const inPictures = kind === 'picture'
    const found = all.filter((one) => !!one.deck === decks && (kind === 'all' || (shelfOf(one) === kind && (!inPictures || pictureFilterOf(one, pictureFilter)))) && (!unlinkedOnly || isUnlinked(one)) &&
      (!inPictures || !seeing || !!labels[one.src]?.includes(seeing)) && (!inPictures || !copiesOnly || nearSet.has(one.src)) && (!like || like.srcs.includes(one.src)) &&
      (words.every((word) => `${one.title} ${one.name} ${one.near}`.toLowerCase().includes(word)) || !!within?.has(keyOf(one))))
    // On Unlinked, by the day each was let go, newest first, and in a day pictures, recordings, books, as they are drawn.
    if (unlinkedOnly && !table) return unlinkedOrder(found)
    // More like this: the picture first, then the closest.
    if (like) return found.sort((a, b) => like.srcs.indexOf(a.src) - like.srcs.indexOf(b.src))
    // Newest first, so a month's or a day's files sit together under its heading.
    return found.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
  }, [all, query, inside, kind, pictureFilter, decks, unlinkedOnly, table, seeing, copiesOnly, like, labels, nearSet])
  // Table's filters, from Display: what kind (where there is more than one), and whether a note holds it.
  const facets = useMemo<Facet<Media>[]>(() => [
    ...(kind === 'all' ? [{ key: 'kind', label: 'Kind', options: [{ id: 'picture', label: 'Images' }, { id: 'gif', label: 'GIFs' }, { id: 'audio', label: 'Recordings' }, { id: 'video', label: 'Videos' }, { id: 'document', label: 'Documents' }].filter((option) => all.some((one) => one.kind === option.id)), test: (one: Media, id: string) => one.kind === id }]
      : kind === 'picture' ? [{ key: 'kind', label: 'Kind', options: [{ id: 'picture', label: 'Images' }, { id: 'gif', label: 'GIFs' }, { id: 'video', label: 'Videos' }].filter((option) => all.some((one) => one.kind === option.id)), test: (one: Media, id: string) => one.kind === id }] : []),
    { key: 'where', label: 'In a note', options: [{ id: 'used', label: 'In a note' }, { id: 'free', label: 'In no note' }], test: (one, id) => (one.uses.length > 0) === (id === 'used') }
  ], [kind, all])
  // In Table, in the order Display or a column asks for; else as each view draws its own.
  const shown = useMemo(() => (table ? arrange(found, view, facets, fileOrder(facts))[0][1] : found), [table, found, view, facets, facts])
  const unlinkedCount = useMemo(() => all.filter(isUnlinked).length, [all])
  // "All" shows a folder per kind and the Recent row; a search there lists what it found, any kind, as tiles.
  const inFolders = kind === 'all' && !query.trim() && !unlinkedOnly && !table
  // Unlinked draws each kind as that kind's own view does, by the day it was let go.
  const mixed = unlinkedOnly && !table

  // How many tiles fit across, worked out from the grid's own width.
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  // Once the page is laid out, before that frame is painted: asked as the tiles were put in, the whole page was laid out
  // there and then, and again with them at their size (47 ms, 23 Dec).
  useBeforePaint(() => [box.current], () => box.current && setWidth(box.current.clientWidth), [all.length > 0, kind])
  // Pictures pinched closer or further, as Photos does, in its steps; ⌘0 back to as many as fit (null).
  const pictures = !table && (kind === 'picture' || mixed)
  const [pinched, setPinched] = useState<number | null>(null)
  const fit = Math.max(3, Math.floor((width + PICTURE_GAP) / (PICTURE + PICTURE_GAP)))
  const across = table ? 1 : pictures ? (pinched ?? fit) : kind === 'audio' ? 1 : Math.max(1, Math.floor((width + GAP) / (TILE + GAP)))
  // Pinched, the grid follows the fingers and settles on the nearest of Photos' counts (grid-pinch.ts). The mosaics
  // are the pictures' own shelf's: a mixed page of files keeps to the grid's steps.
  const pinchBody = useRef<HTMLDivElement>(null)
  const steps = pictures ? [...new Set([...(kind === 'picture' ? PINCH_STEPS : PINCH_STEPS.filter((n) => n < DENSE.months)), fit])] : null
  useGridPinch(box, pinchBody, steps, across, (to) => setPinched(to === fit ? null : to))
  // ⌘0: as many across as fit again, before it reaches the app's own size (⌘0 there).
  useEffect(() => {
    if (pinched === null) return
    const key = (event: KeyboardEvent): void => {
      if (!isKey(event, '⌘0')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      detent()
      setPinched(null)
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [pinched])
  const lines = useMemo(() => {
    const out: { key: string; tiles: Media[] }[] = []
    for (let at = 0; at < shown.length; at += across) out.push({ key: keyOf(shown[at]), tiles: shown.slice(at, at + across) })
    return out
  }, [shown, across])

  const open = (one: Media): void => {
    if (one.uses.length) {
      onOpen(one.type, one.id)
      headingIn(one.type, one.id, one.src)
    } else openFile(one)
  }

  const [putting, setPutting] = useState<Media[] | null>(null)
  // Picking, as every list has it: click, ⌘-click, ⇧-click, ⌘A, ⌫, Esc, and the keys across the grid.
  const here = useHere()
  const order = useMemo(() => shown.map(keyOf), [shown])
  const [chosenAll, setChosen] = useState<string[]>([])
  const chosen = useMemo(() => chosenAll.filter((key) => order.includes(key)), [chosenAll, order])
  const srcOf = (key: string): string => key.replace(/^deck:/, '')
  const toBin = (keys: string[]): void => void binFiles(keys.map(srcOf), () => setChosen([]))
  const picking = usePicking(order, chosen, setChosen)
  // Pictures go by month, and a month's last line is often short: ↑ and ↓ go line to line, over the month's heading.
  const spans = useMemo(() => (table ? null : mixed ? unlinkedSpans(shown, across) : kind === 'picture' ? pictureSpans(shown, across) : null), [table, mixed, kind, shown, across])
  const [cursor, setCursor] = useListKeys(shown.length, { across, upDown: spans ? (at, by) => stepLine(spans, at, by) : undefined, enabled: !inFolders && !putting, onOpen: (at) => shown[at] && (table ? openAsFile(shown[at]) : open(shown[at])), onExtend: (from, to) => shown[to] && picking.extend(shown[from] && keyOf(shown[from]), keyOf(shown[to])) })
  useSelectAll(() => order, chosen, setChosen, { enabled: !inFolders && !putting, here, onDelete: toBin, current: () => (shown[cursor] ? keyOf(shown[cursor]) : null), titleOf: (key) => { const one = all.find((each) => keyOf(each) === key); return one ? nameOf(one) : undefined } })
  const clear = (): void => setChosen([])
  // Esc lets the picked ones go, before it does anything else. X picks the tile the keys are on, or lets it go, as on
  // every list (the menu's "Select" says so).
  const pickedNow = useRef(0)
  pickedNow.current = chosen.length
  const keyed = useRef<string | null>(null)
  keyed.current = !inFolders && !putting && shown[cursor] ? keyOf(shown[cursor]) : null
  const toggleNow = useRef(picking.toggle)
  toggleNow.current = picking.toggle
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (isKey(event, 'X') && keyed.current && here() && !typing() && !menuOpen() && !event.defaultPrevented)
        return void (event.preventDefault(), toggleNow.current(keyed.current))
      if (event.key !== 'Escape' || !pickedNow.current || !here() || typing() || menuOpen() || event.defaultPrevented) return
      event.preventDefault()
      event.stopPropagation()
      chime('off')
      setChosen([])
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [here])

  // A file asked for by name (⌘K), just added, or already here when added again: the keys on that tile, in view, whatever was narrowing the page.
  const [showing, setShowing] = useState<string | null>(takeMediaFile)
  useEffect(() => {
    const on = (event: Event): void => setShowing((event as CustomEvent<string>).detail)
    window.addEventListener('haligtree:media-file', on)
    return () => window.removeEventListener('haligtree:media-file', on)
  }, [])
  useEffect(() => {
    if (!showing || !all.some((one) => one.src === showing)) return
    const one = all.find((each) => each.src === showing)!
    // On its own kind, where it is drawn as a tile (All draws folders): Pictures, Audio or Documents.
    const want = shelfOf(one)
    if (kind !== want || !shown.includes(one)) {
      setQuery('')
      setUnlinkedOnly(false)
      setPictureFilter('all')
      setDecks(!!one.deck)
      // The kind only through the step (useStepped follows it), never set here too: the two fought on a remount (React #185).
      if (kind !== want && nav?.here.tab !== want) nav ? nav.step({ tab: want }) : setKind(want)
      return
    }
    setShowing(null)
    takeMediaFile()
    setCursor(shown.indexOf(one))
    if (playWhenShown === one.src) {
      playWhenShown = null
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-media][data-src="${CSS.escape(one.src)}"] [data-sound-play]`)?.dispatchEvent(new MouseEvent('click', { bubbles: true }))))
    }
  }, [showing, all, shown, kind, setCursor]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Put in a note…": the picker over the page, for one file or everything picked. While it is up, the page's keys are its own.
  const pickedFiles = shown.filter((one) => chosen.includes(keyOf(one)))
  /**
   * The right-click on a tile: one builder for one file and for several picked (the owner, 12 Dec: "why the
   * inconsistency"), handed every picked file when the one right-clicked is among two or more picked, else it alone
   * (lib/one-or-many.ts `actsOn`), so the lines, their words and their order agree, said with the count for several.
   */
  const menuFor = (one: Media): RowItem[] => {
    const keys = actsOn(keyOf(one), chosen)
    const these = keys.length > 1 ? pickedFiles.filter((each) => keys.includes(keyOf(each))) : [one]
    const listed = order.includes(keyOf(one))
    return mediaMenu(these, {
      open: () => open(one),
      put: () => setPutting(these),
      bin: () => toBin(keys),
      asFile: table ? () => openAsFile(one) : undefined,
      moreLike: labels[one.src] ? () => showLike(one) : undefined,
      // Only on a tile of the page's own list ("Recent pictures" stands outside it).
      pick: listed ? { picked: chosen.includes(keyOf(one)), all: order.length > 0 && chosen.length === order.length, toggle: () => picking.toggle(keyOf(one)), selectAll: () => (chime('tick'), setChosen(order)), clear: () => (chime('off'), clear()) } : undefined
    })
  }
  // Clicked as Finder has it: ⌘ and ⇧ pick; plain opens.
  const clickTile = (one: Media, event: React.MouseEvent): void => {
    setCursor(shown.indexOf(one))
    if (picking.click(event, keyOf(one))) return
    openFrom(one, event)
  }
  // A row of the table opens the file itself, whatever holds it: a book in the reader at your page, a picture in the viewer, a recording played where it is.
  const openAsFile = (one: Media): void => {
    if (one.kind === 'audio' && !one.gone) return playFile(one.src)
    openFile(one)
  }
  const clickRow = (one: Media, event: React.MouseEvent): void => {
    setCursor(shown.indexOf(one))
    if (picking.click(event, keyOf(one))) return
    openAsFile(one)
  }
  // A note holding the file grows out of its tile (lib/hero.ts); a picture lifts into its own viewer, and a recording plays where it is.
  const openFrom = (one: Media, event: React.MouseEvent): void => (one.uses.length ? heroOpen(event, () => open(one)) : open(one))

  // A book dropped here is not a file: the notice says it is on the Books page, and the page goes there to show it.
  const onShow = (src: string): void => (isPdfHref(src) ? showBook(src) : setShowing(src))
  // The grid's tiles take the page's ways through one held ref, so a scroll draws no tile again (files-shelves.tsx).
  const tileWays = useTileWays(menuFor, clickTile, (use, src) => openUse(use, src, onOpen))
  // The "Add" box, open in the page.
  const [adding, setAdding] = useState(false)
  // In the page's column, over the kinds, on every tab alike (its place in each layout below).
  const addBox = adding && <AddBox onShow={onShow} onClose={() => setAdding(false)} />

  // The tabs: All, then each shelf the book holds (a tab for something you have none of leads to nothing; one asked for by name still shows, to say so).
  // The words the most pictures share, up to eight, each with how many show it (main leaves out the words that say nothing).
  const labelChips = useMemo(() => {
    const counts = new Map<string, number>()
    let pictures = 0
    for (const one of all) if (shelfOf(one) === 'picture' && !one.deck) (pictures++, (labels[one.src] ?? []).forEach((label) => counts.set(label, (counts.get(label) ?? 0) + 1)))
    // A word every picture has picks nothing out: not a chip.
    return [...counts].filter(([label, count]) => (count >= 2 && count < pictures) || label === seeing).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8)
  }, [all, labels, seeing])
  // A group's copies, its newest note's first: the one kept.
  const newestFirst = (group: string[]): string[] => [...group].sort((a, b) => (all.find((one) => one.src === b)?.at ?? '').localeCompare(all.find((one) => one.src === a)?.at ?? ''))
  const spare = near.reduce((sum, group) => sum + group.length - 1, 0)
  const held = SHELVES.filter((one) => one.id === kind || all.some((item) => shelfOf(item) === one.id && !item.deck))
  // None over the folders: each folder is that way in already (the owner, 23 Dec: "i dont think we need filters on this
  // top level page"). What is no folder, the unlinked files and the decks' pictures, is a line in the page's ⋯ there.
  // Asked for from there, the decks' pictures come with their one chip, lit, which is the way back.
  const kinds = inFolders ? decks && (
    <div data-media-kinds className="flex flex-wrap gap-1 pb-3 text-xs"><span data-media-decks="" className="contents"><Chip on onClick={() => (chime('off'), setDecks(false))} mark={<X className="size-3.5" />}>Deck pictures</Chip></span></div>
  ) : held.length + (anyDeck ? 1 : 0) + (unlinkedCount || unlinkedOnly ? 1 : 0) < 2 ? kind === 'audio' && <div className="flex pb-3"><TranscribeAll files={shown} /></div> : (
    <div data-media-kinds className="flex flex-wrap gap-1 pb-3 text-xs">
      {/* "All" is lit only when nothing narrows the view: on Unlinked, "All" and "Unlinked" lit together read as two choices at once. */}
      <Chip on={kind === 'all' && !unlinkedOnly} onClick={() => (kind !== 'all' || unlinkedOnly) && (chime('tap'), setKind('all'), setUnlinkedOnly(false))} mark={<LayoutGrid className="size-3.5" />}>All</Chip>
      {held.map((one) => {
        const Icon = ICONS[one.id]
        return <Chip key={one.id} on={kind === one.id} onClick={() => kind !== one.id && (chime('tap'), setKind(one.id))} mark={<Icon className="size-3.5" />}>{one.label}</Chip>
      })}
      {anyDeck && (
        <span data-media-decks="" className="contents"><Chip on={decks} onClick={() => (chime(decks ? 'off' : 'on'), setDecks(!decks))} mark={<Layers className="size-3.5" />}>Deck pictures</Chip></span>
      )}
      {/* Attachments no note holds any more, with how many: a filter beside the kinds, shown once there is one. */}
      {(unlinkedCount > 0 || unlinkedOnly) && (
        <span data-media-unlinked="" className="contents"><Chip on={unlinkedOnly} onClick={() => (chime(unlinkedOnly ? 'off' : 'on'), setUnlinkedOnly(!unlinkedOnly))} mark={<Unlink className="size-3.5" />}>Unlinked <span className="tabular-nums text-(--mf-muted-strong)">{num(unlinkedCount)}</span></Chip></span>
      )}
      {/* What the pictures show, the Mac's own words, most held first: one picks the pictures showing it. */}
      {kind === 'picture' && labelChips.map(([label, count]) => (
        <span key={label} data-media-seeing={label} className="contents"><Chip on={seeing === label} onClick={() => (chime(seeing === label ? 'off' : 'on'), setSeeing(seeing === label ? null : label))} mark={<Eye className="size-3.5" />}>{label} <span className="tabular-nums text-(--mf-muted-strong)">{num(count)}</span></Chip></span>
      ))}
      {/* Pictures that are the same picture, give or take a cursor or a clock: gathered, for one clean-up. */}
      {kind === 'picture' && spare > 0 && (
        <span data-media-near="" className="contents"><Chip on={copiesOnly} onClick={() => (chime(copiesOnly ? 'off' : 'on'), setCopiesOnly(!copiesOnly))} mark={<Copy className="size-3.5" />}>Near copies <span className="tabular-nums text-(--mf-muted-strong)">{num(nearSet.size)}</span></Chip></span>
      )}
      {like && (
        <span data-media-like="" className="contents"><Chip on onClick={() => (chime('off'), setLike(null))} mark={<X className="size-3.5" />}>Like {quoted(like.title, 40)}</Chip></span>
      )}
      {kind === 'picture' && copiesOnly && spare > 0 && (
        <Button variant="ghost" size="sm" data-media-bin-near className="-my-0.5 ml-auto h-7 cursor-pointer px-2.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => void binFiles(near.flatMap((group) => newestFirst(group).slice(1)))}>Keep the newest of each, move {num(spare)} to the Bin</Button>
      )}
      {kind === 'audio' && !unlinkedOnly && <TranscribeAll files={shown} />}
      {/* What acts on the view sits at the end of the row, on its own: only on Unlinked, and only with something to move. */}
      {unlinkedOnly && unlinkedCount > 0 && (
        <Button variant="ghost" size="sm" data-media-bin-unlinked className="-my-0.5 ml-auto h-7 cursor-pointer px-2.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => void binUnlinked()}>Move all to the Bin</Button>
      )}
    </div>
  )
  // The last few opened or added, any kind, two lines of as many as fit: a book counts from when it was last read.
  const recentAcross = Math.max(1, Math.floor((width + RECENT_GAP) / (RECENT_CARD + RECENT_GAP)))
  const recentAll = useMemo(() => (inFolders ? shown.filter((one) => !one.gone).sort(fileOrder(facts).opened) : []), [inFolders, shown, facts])
  const recent = recentAll.slice(0, recentAcross * 2)
  const recentWhen = (one: Media): string => ((opened) => (opened && opened >= one.at ? `Opened ${whenInLine(opened)}` : `Added ${whenInLine(one.at)}`))(facts.opened(one))
  // "Show all": every file in Table, the last opened first.
  const showAllRecent = (): void => (chime('open'), setView({ ...view, density: 'compact', sort: 'opened' }))
  const folders = useMemo(() => SHELVES.map((shelf) => ({ shelf, files: shown.filter((one) => shelfOf(one) === shelf.id) })).filter((one) => one.files.length), [shown])
  // What is true when nothing shows: said for the kind that is open.
  const shelf = SHELVES.find((one) => one.id === kind)
  // Pictures holding both stills and films: a quiet filter over its grid, All, Images, Videos (the app's one switch).
  const films = kind === 'picture' ? all.filter((one) => one.kind === 'video' && !!one.deck === decks).length : 0
  const pictureTabs = kind === 'picture' && (pictureFilter !== 'all' || (films > 0 && all.some((one) => shelfOf(one) === 'picture' && one.kind !== 'video' && !!one.deck === decks))) && (
    <div data-picture-filter={pictureFilter} className="pb-2"><TabChips name="files-pictures" tabs={PICTURE_FILTERS} value={pictureFilter} onChange={setPictureFilter} /></div>
  )
  const unitOf: [string, string] | null = kind === 'picture' && pictureFilter !== 'all' ? (pictureFilter === 'videos' ? ['video', 'videos'] : ['image', 'images']) : null
  const nothing = query.trim() ? <>Nothing here has {quoted(query.trim(), 80)} in its name, its note, the words around it or the words in it.</>
    : table && found.length ? <>Nothing here matches the filters in Display.</>
    : unlinkedOnly ? <>Nothing unlinked{kind === 'all' ? '' : ` among the ${shelf?.many ?? 'files'}`}. A picture or file pasted into a note shows here once no note holds it, until you move it to the Bin.</>
    : <>No {shelf?.many ?? 'files'} here yet. Press “Add”, or drop {shelf?.one === 'image' ? 'an' : 'a'} {shelf?.one ?? 'file'} anywhere on this page.</>
  return (
    // Files carried in from Finder: the whole page takes them, as Books and Writing take theirs (carry.tsx FinderDrop).
    <FinderDrop data-media-page="" words="Drop to add to Files" onDrop={(files) => void addDropped(files, onShow)}>
    <Page title="Files" waiting={unloaded(all)} count={unloaded(all) || !all.length ? undefined : chosen.length || shown.length} unit={chosen.length ? ['selected', 'selected'] : unitOf ?? (shelf ? [shelf.one, shelf.many] : ['file', 'files'])}
      search={all.length > 0 && <ListSearch fold="always" value={query} placeholder="Find by note, name or words" onChange={setQuery} onDone={() => shown[0] && open(shown[0])} />}
      // The list toolbar every list page has: “Add” on the line, picked or not, so nothing on it moves; View as (this
      // tab's own view or Table), and in Table its orders and filters, behind the one ⋯ (what acts on the picked is in
      // their right-click and keys).
      main={<NewButton data-media-add aria-pressed={adding} onClick={() => (chime(adding ? 'fold' : 'open'), setAdding(!adding))}>Add</NewButton>}
      tools={all.length > 0 ? (
        <span data-files-display className="contents">
          <Display view={view} onChange={setView} facets={table ? facets : []} items={table ? found : undefined} count={table ? found.length : undefined} sorts={table ? FILE_SORTS : []}
            density={table ? 'compact' : ownView} onDensity={(density) => setView({ ...view, density })} densities={[ownView, 'compact']} names={{ [ownView]: OWN_VIEW[kind], compact: 'Table' }} />
          {inFolders && !decks && (unlinkedCount > 0 || anyDeck) && (
            <MenuRows group="kinds">
              {unlinkedCount > 0 && <FoldItem icon={Unlink} label={plural(unlinkedCount, 'unlinked file')} onSelect={() => (chime('on'), setUnlinkedOnly(true))} />}
              {anyDeck && <FoldItem icon={Layers} label="Deck pictures" onSelect={() => (chime('on'), setDecks(true))} />}
            </MenuRows>
          )}
        </span>
      ) : undefined}>
      {all.length ? (
        <div ref={box} data-media-grid data-media-shelf={inFolders ? 'all' : kind} className={`mx-5 mb-4 ${mixed ? 'files-unlinked' : kind === 'audio' ? 'files-audio-list' : ''}`}>
          {addBox}
          {kinds}
          {pictureTabs}
          {!shown.length ? (
            <p data-media-nothing className="my-4 text-control text-muted-foreground">{nothing}</p>
          ) : table ? (
            <FilesTable kind={kind} rows={shown} facts={facts} sort={view.sort} onSort={(sort) => setView({ ...view, sort })} cursor={cursor} chosen={chosen} keyOf={keyOf} menuFor={menuFor} onClick={clickRow} onUse={(use, src) => openUse(use, src, onOpen)} />
          ) : inFolders ? (
            <div className="flex flex-col gap-8 pb-6">
              <Folders folders={folders} keys={!putting} onOpen={setKind} />
              <RecentGrid files={recent} across={recentAcross} when={recentWhen} more={recentAll.length > recent.length} onShowAll={showAllRecent} onOpen={openFrom} menuFor={menuFor} />
            </div>
          ) : mixed ? (
            <div ref={pinchBody} data-pinch-body><UnlinkedDays files={shown} across={across} cursor={cursor} chosen={chosen} keyOf={keyOf} menuFor={menuFor} onClick={clickTile} onUse={(use, src) => openUse(use, src, onOpen)} /></div>
          ) : kind === 'picture' ? (
            <div ref={pinchBody} data-pinch-body><PictureMonths files={shown} across={across} width={width} cursor={cursor} chosen={chosen} keyOf={keyOf} menuFor={menuFor} onClick={clickTile} /></div>
          ) : kind === 'audio' ? (
            <AudioDays files={shown} cursor={cursor} chosen={chosen} keyOf={keyOf} menuFor={menuFor} onClick={clickTile} onUse={(use, src) => openUse(use, src, onOpen)} />
          ) : (
            <VirtualList items={lines} keyOf={(line) => line.key} holds={(line, key) => line.tiles.some((one) => keyOf(one) === key)} cursor={cursor >= 0 ? Math.floor(cursor / across) : undefined} estimate={TILE * 0.75 + 52 + GAP} rowClass="">
              {(line, row) => (
                <div className="grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap: GAP, paddingBottom: GAP }}>
                  {line.tiles.map((one, at) => <Tile key={keyOf(one)} one={one} at={row * across + at === cursor} picked={chosen.includes(keyOf(one))} ways={tileWays} />)}
                </div>
              )}
            </VirtualList>
          )}
        </div>
      ) : unloaded(all) ? null : (<>
        {addBox && <div className="mx-5">{addBox}</div>}
        {/* Nothing kept yet: the page as it will look, its folders and Recent drawn by the page's own parts with made-up files. */}
        <Example acts={[{ label: 'Add a file', run: () => (chime('open'), setAdding(true)), attrs: { 'data-media-add-empty': '' } }]} tryIt={<><strong>add a file, or drop one anywhere on this page.</strong> A picture or file pasted into a note shows up here too.</>}>
          <div className="flex flex-col gap-8 px-[var(--list-ink)] pb-6">
            <Folders keys={false} folders={SHELVES.map((shelf) => ({ shelf, files: exampleFiles().filter((one) => shelfOf(one) === shelf.id) }))} onOpen={() => undefined} />
            <RecentGrid files={exampleFiles().slice(0, 6)} across={3} when={(one) => `Added ${whenInLine(one.at)}`} more={false} onShowAll={() => undefined} onOpen={() => undefined} menuFor={() => []} />
          </div>
        </Example>
      </>)}
    </Page>
    {putting && createPortal(
      <Search menus={false} takes={HOLDERS} placeholder={putting.length === 1 ? `Put ${quoted(nameOf(putting[0]), 80)} in which note?` : `Put ${num(putting.length)} files in which note?`}
        onClose={() => setPutting(null)}
        onOpen={(type, id) => {
          const files = putting
          setPutting(null)
          setChosen([])
          void noteTitle(type, id).then((title) => putInNote(files, type, id, title))
        }} />,
      document.body
    )}
    </FinderDrop>
  )
}

/** A recording asked to play from where it has no row: played once Audio shows it. */
let playWhenShown: string | null = null
/** A file used by no note, opened as itself: a picture in the app's viewer, a video or document in its look, a recording played where it sits. */
function openFile(one: Media): void {
  if (one.gone) return refuse(`${one.name || 'That file'} is gone from the book's files. Add it again to bring it back`)
  chime('open')
  const tile = document.querySelector(`[data-media][data-src="${CSS.escape(one.src)}"]`)
  // A recording plays on its own row, where its player and its stop are. From All (Recent, a folder), where it has no row,
  // the page goes to Audio on it and it plays there (the owner, 4 Dec: "clicking on voice notes does nothing").
  const play = tile?.querySelector<HTMLElement>('[data-sound-play]')
  if (one.kind === 'audio') {
    if (play) return void play.click()
    playWhenShown = one.src
    return void window.dispatchEvent(new CustomEvent('haligtree:media-file', { detail: one.src }))
  }
  if (one.kind === 'video' || one.kind === 'document') return void openFileLook(one, tile?.querySelector('img') ?? tile)
  void openLook(one.src, tile?.querySelector('img') ?? tile, bare(one.name))
}

/** One way to a note that holds a file: opened on it. */
function openUse(use: MediaUse, src: string, onOpen: (type: string, id: string) => void): void {
  chime('open')
  onOpen(use.type, use.id)
  headingIn(use.type, use.id, src)
}

/**
 * “Transcribe 12 recordings”, at the end of Audio's row: every recording a note holds that has no words yet, one at a
 * time on this Mac, its place taken by how far it is and “Stop”. Nothing old is ever started but by this press.
 */
function TranscribeAll({ files }: { files: Media[] }): React.JSX.Element | null {
  const now = useSyncExternalStore(onTranscribing, batchNow)
  const waiting = files.filter((one) => one.wordless && !one.gone).map((one) => one.src)
  if (now) return <span data-transcribe-run className="-my-0.5 ml-auto flex h-7 items-center text-xs"><Orb state="listening" label={now.of === 1 ? 'Transcribing…' : `Transcribing ${num(now.at)} of ${num(now.of)}…`} stop={stopBatch} /></span>
  if (!waiting.length || !isMac()) return null
  return (
    <Button variant="ghost" size="sm" data-transcribe-all className="-my-0.5 ml-auto h-7 cursor-pointer px-2.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => (chime('tap'), void transcribeAll(waiting))}>
      Transcribe {plural(waiting.length, 'recording')}
    </Button>
  )
}

/** An attachment no note holds any more: Unlinked, in Files' own words. */
const isUnlinked = (one: Media): boolean => !one.deck && !one.uses.length && one.how === 'attachment'


/**
 * A picture's or a file's right-click menu, on its tile and in the "Recent pictures" row: for one file, or for every
 * one picked (`these`), the same lines in the same order, said with the count for several. A line about one file
 * (opening it, copying it, its words) is left out for several here, never by each place that asks.
 */
export function mediaMenu(these: Media[], { open: onOpen, put: onPut, bin: onBin, asFile, moreLike, pick }: {
  open: () => void
  put: () => void
  bin: () => void
  /** In Table, where ↵ opens the file itself and its note is the second way. */
  asFile?: () => void
  /** Files only, once the Mac has looked at it: the pictures most like it. */
  moreLike?: () => void
  /** Picking in the page's list: Select, Select all, Clear the selection. */
  pick?: Selecting
}): RowItem[] {
  const one = these[0]
  const n = these.length
  const alone = n === 1
  const picture = one.kind === 'picture' || one.kind === 'gif'
  const used = one.uses.length > 0
  const fileWord = picture ? 'Look at it' : one.kind === 'document' ? 'Preview it' : 'Play it'
  // A video or a document opens in its own app too, as Finder's double-click would.
  const ownApp = (one.kind === 'video' || one.kind === 'document') && !one.gone
  // On, it stays in Files when no note holds it; off, the last note to let it go leaves it under Unlinked.
  const keepable = these.filter((each) => !each.gone)
  const allKept = keepable.length > 0 && keepable.every((each) => each.how === 'library')
  // What a note holds stays with that note: only a file used nowhere goes.
  const free = these.filter((each) => !each.uses.length).length
  // In islands, as a note's menu is: its ways in, what to do with it, its copies; picking in the list, then the Bin.
  return [
    { island: NOTE_ISLANDS.look, rows: [
      alone && asFile && { label: fileWord, keys: '↵', run: asFile },
      alone && asFile && used && { label: 'Open note', run: onOpen },
      alone && !asFile && (used
        ? { label: 'Open note', keys: '↵', run: onOpen }
        : { label: fileWord, keys: '↵', run: onOpen }),
      alone && used && canSplit() && { label: 'Open to the side', keys: '⌥-click', run: () => (openAside(one.type, one.id), headingIn(one.type, one.id, one.src)) },
      alone && one.uses.length > 1 && { label: 'Used in', items: one.uses.map((use) => ({ label: use.title || 'New note', icon: <FileText className="size-3.5" />, run: () => (window.api.openInHome(use.type, use.id), headingIn(use.type, use.id, one.src)) })) },
      alone && ownApp && { label: 'Open in its app', run: () => void window.api.openFile(one.src, one.name).then((done) => (done ? chime('open') : refuse('No app on this Mac opens it'))) },
      // Its words' lines under one, as on a picture in a note.
      alone && picture && pictureLines(one.src).length > 0 && { label: 'Text in it', items: pictureLines(one.src) },
      alone && picture && moreLike && { label: 'More like this', hint: 'The pictures that look most like it', run: moreLike }
    ] },
    { island: 'Use it', rows: [
      alone && one.kind === 'audio' && !one.gone && { label: 'Rename…', hint: 'In its note and here', run: () => void renameRecording(one.src, one.name, document.querySelector(`[data-src="${CSS.escape(one.src)}"] :is([data-media-name], [data-table-name])`)) },
      alone && one.kind === 'audio' && !one.gone && one.wordless && { label: 'Transcribe', hint: 'Its words under it, in its note', run: () => void transcribeAll([one.src]) },
      { label: alone ? 'Put in a note…' : `Put ${num(n)} in a note…`, run: onPut },
      keepable.length > 0 && { label: keepable.length === 1 ? 'Keep in Files' : `Keep ${num(keepable.length)} in Files`, hint: allKept ? 'On: stays here without a note' : 'Off: waits under Unlinked without a note', trail: allKept ? <Check className="size-3.5" /> : undefined, run: () => void keepInFiles(keepable.map((each) => each.src), !allKept) }
    ] },
    { island: NOTE_ISLANDS.copy, rows: [
      alone && { label: 'Copy link', hint: 'Paste it into any note to show it there too', run: () => void copyMedia(one) },
      alone && picture && { label: 'Copy image', run: () => void window.api.copyImage(one.src).then((done) => (done ? (chime('copy'), toast('Copied the picture')) : refuse('Could not copy it', 'error'))) }
    ] },
    ...(pick ? ['separator' as const, ...pickLines(n, pick)] : []),
    'separator',
    free > 0 && { label: alone ? 'Move to the Bin' : `Move ${num(free)} to the Bin`, keys: '⌫', danger: true, run: onBin }
  ]
}

/** Drawn again only when what it shows changes, its menu made as it opens (files-shelves.tsx, Square). */
const Tile = memo(function Tile({ one, at, picked, ways }: { one: Media; at: boolean; picked: boolean; ways: TileWays }): React.JSX.Element {
  const onClick = (event: React.MouseEvent): void => ways.current.onClick(one, event)
  const onUse = (use: MediaUse): void => ways.current.onUse?.(use, one.src)
  // A recording by its name without ".wav", as its player names it.
  const label = nameOf(one)
  const audio = one.kind === 'audio'
  const Press = (audio ? 'div' : 'button') as React.ElementType
  return (
    <RowMenu items={() => ways.current.menuFor(one)}>
      <div data-cursor={at || undefined} data-picked={picked || undefined} data-id={one.src} className={tileClass(at, false, picked)}>
        {/* A recording's face holds its player's own buttons, and a button cannot hold a button. */}
        <Press data-media={one.kind} data-src={one.src} data-drag-file={audio ? undefined : one.src} data-drag-title={label} data-note={one.uses.length ? `${one.type}:${one.id}` : undefined} onClick={onClick} {...(audio ? { role: 'button', tabIndex: 0, onKeyDown: (event: React.KeyboardEvent) => event.key === 'Enter' && event.target === event.currentTarget && onClick(event as unknown as React.MouseEvent) } : { type: 'button' })} className="flex min-w-0 cursor-pointer flex-col text-left">
          <Face one={one} />
          <span dir="auto" data-media-name className={`truncate px-2.5 pt-2 text-sm font-medium ${one.private ? 'private-text' : ''}`}>{label}</span>
        </Press>
        <Where one={one} label={label} onUse={onUse} />
      </div>
    </RowMenu>
  )
})

/**
 * Where a file is used, under its name: each note a way there. Used nowhere, it
 * says so. A tile named after its one note (a picture with no name of its own)
 * already says where, so it does not say it twice.
 */
function Where({ one, label, onUse }: { one: Media; label: string; onUse: (use: MediaUse) => void }): React.JSX.Element {
  const line = 'flex min-w-0 items-baseline gap-1 px-2.5 pt-0.5 pb-2.5 text-xs text-muted-foreground'
  if (one.gone) return <span data-media-where="gone" className={`${line} text-foreground`}>File gone from the book</span>
  if (!one.uses.length && one.how === 'attachment' && one.letGoAt) return <span data-media-where="unlinked" className={line}>Unlinked {letGoWhen(one.letGoAt)}</span>
  if (!one.uses.length) return <span data-media-where="none" className={line}>{one.added ? 'In no note yet' : 'In no note'}</span>
  const others = label === one.uses[0].title ? one.uses.slice(1) : one.uses
  if (!others.length) return <span data-media-where="own" className={line}>{kindWord(one)}</span>
  const way = 'cursor-pointer underline decoration-foreground/25 underline-offset-2 hover:text-foreground hover:decoration-foreground'
  return (
    <span data-media-where="used" className={line}>
      <span className="shrink-0">{others.length < one.uses.length ? 'Also in' : 'In'}</span>
      <button type="button" data-media-use className={`min-w-0 truncate ${way} ${others[0].private ? 'private-text' : ''}`} onClick={() => onUse(others[0])}>{others[0].title || 'New note'}</button>
      {others.length > 1 && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild><button type="button" data-media-more-uses className={`shrink-0 tabular-nums ${way}`}>+{num(others.length - 1)}</button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
            {others.slice(1).map((use) => <DropdownMenuItem key={`${use.type}:${use.id}`} onSelect={() => onUse(use)}><MenuGlyph label="Open note" small /><span className={`truncate ${use.private ? 'private-text' : ''}`}>{use.title || 'New note'}</span></DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </span>
  )
}

/** The tile's top: the picture made small, a video's frame or a document's page, or a clean card for a file with none. */
function Face({ one }: { one: Media }): React.JSX.Element {
  // A video's frame or a document's page, from Quick Look in the main process, or the Mac's icon for its kind.
  const file = one.kind === 'video' || one.kind === 'document'
  const face = useFileFace(file ? one : null, true)
  // Asked for only once the tile is drawn (a row of the grid out of sight never asks), made small and decoded before
  // the tile is first drawn (its page waits, 150 ms at most), so it is whole in that frame.
  const small = useSmallPicture(one.kind === 'audio' || file || one.gone ? null : one.src, true) ?? null
  const [moving, setMoving] = useState(false)
  const rest = useRef(0)
  useEffect(() => () => clearTimeout(rest.current), [])
  const frame = `relative aspect-[4/3] w-full overflow-hidden bg-accent ${one.private ? 'private-text' : ''}`
  if (one.gone) return <span className={`${frame} flex flex-col items-center justify-center gap-1.5 px-3 text-muted-foreground`}><FileText className="size-7" /><span className="text-xs font-medium text-foreground">{kindWord(one)}</span></span>
  if (one.kind === 'audio') return <span className={frame}><AudioFace one={one} /></span>
  if (file) return (
    <span className={frame} data-file-kind={one.kind}>
      <FileFace one={one} face={face} />
      {/* Its kind on its face, as a GIF's: a video always (a WebM's frame is drawn by the player, with no face from main), a document over its page (its icon says it already). */}
      {(one.kind === 'video' || (face && !face.icon)) && <span className="absolute bottom-1.5 left-1.5 rounded bg-background px-1.5 py-px text-xs font-medium">{kindWord(one)}</span>}
    </span>
  )
  if (small)
    return (
      // A GIF stands still until rested on, then moves: a page of them never runs at once, and a sweep across sets none off.
      <span className={frame} onPointerEnter={() => one.kind === 'gif' && (clearTimeout(rest.current), (rest.current = window.setTimeout(() => setMoving(true), GRACE)))} onPointerLeave={() => (clearTimeout(rest.current), setMoving(false))}>
        <img src={moving ? one.src : small} alt="" draggable={false} decoding="async" className="size-full object-cover" />
        {one.kind !== 'picture' && <span className="absolute bottom-1.5 left-1.5 rounded bg-background px-1.5 py-px text-xs font-medium">{kindWord(one)}</span>}
      </span>
    )
  return (
    <span className={`${frame} flex flex-col items-center justify-center gap-1.5 px-3 text-muted-foreground`}>
      {small === '' && (
        <>
          <FileText className="size-7" />
          <span className="text-xs font-medium text-foreground">{kindWord(one)}</span>
        </>
      )}
    </span>
  )
}

/** A recording: plays where it sits, without opening its note, in the one sound player every recording wears. */
function AudioFace({ one }: { one: Media }): React.JSX.Element {
  return (
    // Played where it sits: a press anywhere on it is the player's, never the tile's (which opens the note).
    <span className="flex size-full items-center px-4" onClick={(event) => event.stopPropagation()}>
      <SoundPlayer src={one.src} className="w-full" />
    </span>
  )
}

/**
 * "Copy link": the picture or file itself, as copying it out of its note puts
 * it on the clipboard, so pasted into another note it shows there too. The
 * store keeps one copy of the file, which both notes point at.
 */
async function copyMedia(one: Media): Promise<void> {
  const quote = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const picture = one.kind === 'picture' || one.kind === 'gif'
  const html = picture
    ? `<img src="${quote(one.src)}">`
    : `<a data-attachment="" data-name="${quote(one.name)}" data-size="${one.size}" href="${quote(one.src)}">${quote(one.name)}</a>`
  const text = picture ? `![](${one.src})` : `[${one.name}](${one.src})`
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
    chime('copy')
    toast(picture ? 'Copied: paste it into any note to show the picture there' : 'Copied: paste it into any note to show the file there')
  } catch {
    refuse('Could not copy it', 'error')
  }
}
