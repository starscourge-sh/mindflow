import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { runAt, type Run } from '@/lib/picked-run'
import { PICKED } from './row-shape'
import './files.css'
import { smallPicture, useSmallPicture } from '@/lib/notes'
import { useMade } from '@/lib/decoded'
import { chime } from '@/lib/sound'
import { heroOpen } from '@/lib/hero'
import { realMove } from '@/lib/real-move'
import { scrollerOf } from '@/lib/note-place'
import { VirtualList } from './ui'
import { RowMenu, type RowItem } from './row-menu'
import { SoundPlayer, soundTitle } from './sound-player'
import { useMotionValue } from 'motion/react'
import { Tape, TapeFace } from './files-records'
import { Play } from 'lucide-react'
import { call } from '@/lib/haligtree'
import { dayMonth, daysFromToday, num, plural } from '../../../../main/dates'
import type { Media, MediaUse } from '../../../../main/media'

/**
 * The shelves Files sorts everything onto: Pictures holds the stills, the GIFs and the videos (a film is a picture that
 * plays; its page filters them, files-shelves' PictureFilter), Audio the recordings, and Documents every other file
 * (Word, Pages, a spreadsheet, a slideshow, a ZIP, anything). A PDF or an EPUB is a book and is never on a shelf here: it
 * is on the Books page only (media-view.tsx keeps books out of the list it draws).
 */
export type Shelf = 'picture' | 'audio' | 'document'
export const shelfOf = (one: Media): Shelf => (one.kind === 'gif' || one.kind === 'video' || one.kind === 'picture' ? 'picture' : one.kind === 'audio' ? 'audio' : 'document')
export const SHELVES: { id: Shelf; label: string; one: string; many: string }[] = [
  { id: 'picture', label: 'Pictures', one: 'picture', many: 'pictures' },
  { id: 'document', label: 'Documents', one: 'document', many: 'documents' },
  { id: 'audio', label: 'Audio', one: 'recording', many: 'recordings' }
]
/** What Pictures shows: every picture and film, the stills alone, or the films alone. */
export type PictureFilter = 'all' | 'images' | 'videos'
export const pictureFilterOf = (one: Media, filter: PictureFilter): boolean => filter === 'all' || (one.kind === 'video') === (filter === 'videos')
/** A shelf's count in words: Pictures says its films apart when it holds both ("51 pictures · 1 video"). */
export const countWords = (shelf: (typeof SHELVES)[number], files: Media[]): string => {
  const films = shelf.id === 'picture' ? files.filter((one) => one.kind === 'video').length : 0
  if (!films || films === files.length) return films ? plural(films, 'video') : plural(files.length, shelf.one, shelf.many)
  return `${plural(files.length - films, shelf.one, shelf.many)} · ${plural(films, 'video')}`
}

/** What a file is, in a word: a document by its own ending ("DOCX", "ZIP"), as Finder's Kind column starts; a picture is an
 * "Image", as Files' own tab and filter call them. */
/**
 * What a file's tile carries to "Open on the left/right" (split-drop.tsx `data-drag-open`): what a click on it opens.
 * A file in a note, its note; anything else opens in a look of its own, never in a pane, so it carries nothing.
 */
export const dragOpenOf = (one: Pick<Media, 'uses' | 'type' | 'id'>): string | undefined =>
  one.uses.length ? `${one.type}:${one.id}` : undefined

export const kindWord = (one: Pick<Media, 'kind' | 'name' | 'src'>): string => {
  if (one.kind !== 'document') return ({ picture: 'Image', gif: 'GIF', audio: 'Recording', video: 'Video' } as Partial<Record<Media['kind'], string>>)[one.kind] ?? 'File'
  const end = /\.([a-z0-9]{1,8})$/i.exec(one.name)?.[1] ?? /\.([a-z0-9]+)$/.exec(one.src)?.[1]
  return end && end !== 'bin' ? end.toUpperCase() : 'File'
}

const WEBM = /\.webm$/
/** Faces found so far, by file and size: a tile scrolled away and back shows its face at once. */
const faces = new Map<string, { image: string; icon: boolean }>()
/** A file's face already drawn on a tile, the larger first, for a preview to open with at once. */
export const faceOf = (src: string): { image: string; icon: boolean } | undefined => faces.get(`true:${src}`) ?? faces.get(`false:${src}`)
/**
 * A video's or a document's face, made in the main process (notes.ts, quickLook): a frame of the video, a document's
 * first page as Quick Look draws it, or for a file Quick Look cannot draw, the Mac's own icon for its kind (`icon`).
 * Null while it is asked for; asked only once its tile is drawn.
 */
export function useFileFace(one: Media | null, large: boolean): { image: string; icon: boolean } | null {
  // A WebM is a film the Mac's Quick Look cannot open (it draws a QuickTime icon): its first frame comes from the window's own player instead (FileFace).
  const key = one && !one.gone && (one.kind === 'document' || (one.kind === 'video' && !WEBM.test(one.src))) ? `${large}:${one.src}` : null
  // Made and decoded before its tile is first drawn (its page waits, 150 ms at most), so it is whole in that frame.
  const made = useMade(key && `face:${key}`, () =>
    smallPicture(one!.src, large)
      .then(async (image) => (image ? { image, icon: false } : { image: await call<string>('media:icon', one!.src).catch(() => ''), icon: true }))
      .then((face) => (faces.set(key!, face), face.image)))
  return key && typeof made === 'string' ? faces.get(key) ?? null : null
}

/** A face as a video's or a document's is drawn: the frame or page whole on its card, or the Mac's icon with its kind under it. */
export function FileFace({ one, face, tiny = false }: { one: Media; face: { image: string; icon: boolean } | null; tiny?: boolean }): React.JSX.Element | null {
  if (one.kind === 'video' && WEBM.test(one.src) && !one.gone) {
    return (
      <span data-file-face="video" className="relative block size-full bg-black">
        {/* Its first frame, as the player draws it: loads only what that frame needs, and never plays. */}
        <video src={`${one.src}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} className="pointer-events-none size-full object-cover" />
        {!tiny && <span aria-hidden className="absolute inset-0 m-auto flex size-9 shrink-0 items-center justify-center rounded-full bg-black/55 text-white"><Play className="size-4 translate-x-px fill-current" /></span>}
      </span>
    )
  }
  if (!face) return null
  if (face.icon || !face.image) {
    return (
      <span data-file-face="icon" className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
        {face.image && <img src={face.image} alt="" draggable={false} className={tiny ? 'size-full object-contain p-0.5' : 'size-12 object-contain'} />}
        {!tiny && <span className="text-xs font-medium tracking-wide">{kindWord(one)}</span>}
      </span>
    )
  }
  return (
    <span data-file-face={one.kind} className="relative block size-full">
      {/* A document's page on paper, as a book's cover is (pdf.css): the whole face one sheet, never a page between two
          bars. A page (taller than wide) shows its top across the face, where its title is, large enough to read; a
          square face (the icon Quick Look draws for a ZIP) shows whole. */}
      <img src={face.image} alt="" draggable={false} decoding="async"
        onLoad={(event) => { const img = event.currentTarget; if (one.kind === 'document' && img.naturalHeight > img.naturalWidth * 1.15) img.dataset.page = ''; if (one.kind === 'video' && img.naturalHeight > img.naturalWidth) img.dataset.upright = '' }}
        className={`size-full ${one.kind === 'video' ? 'object-cover' : 'bg-white object-contain data-[page]:object-cover data-[page]:object-top'}`} />
      {one.kind === 'video' && !tiny && (
        <span aria-hidden className="absolute inset-0 m-auto flex size-9 shrink-0 items-center justify-center rounded-full bg-black/55 text-white"><Play className="size-4 translate-x-px fill-current" /></span>
      )}
    </span>
  )
}

/** A file's name without its ending, as a person says it. */
const bare = (name: string): string => name.replace(/\.[^.]+$/, '') || name
/** What a file is called on its face: a recording by its own name, a picture by its name or else its note's. */
export const nameOf = (one: Media): string => (one.kind === 'audio' && one.name ? soundTitle(one.name, null) : one.name ? bare(one.name) : one.title) || (one.kind === 'audio' ? 'Voice note' : one.kind === 'video' ? 'Video' : one.kind === 'document' ? 'Document' : 'Picture')


/** A file's face, as small as it is drawn: a picture's cached small copy, a video's frame or a document's page, a recording's bars. */
export function Cover({ one, className = '', tiny = false }: { one: Media; className?: string; /** Drawn a few dozen pixels across (a table's face): the 96px copy, not the 320px one. */ tiny?: boolean }): React.JSX.Element {
  const file = one.kind === 'video' || one.kind === 'document'
  const face = useFileFace(file ? one : null, !tiny)
  // Made small and decoded before its tile is first drawn (its page waits, 150 ms at most), so it is whole in that frame.
  const made = useSmallPicture(one.kind === 'audio' || file || one.gone ? null : one.src, !tiny)
  // No small copy could be made (a format the cache cannot shrink): the picture itself, never an empty square.
  const image = made === '' ? one.src : made
  return (
    <span data-cover={one.kind} className={`${one.kind === 'audio' ? 'flex items-center px-[8%] ' : 'block '}overflow-hidden bg-accent ${one.private ? 'private-text' : ''} ${className}`}>
      {one.kind === 'audio' ? <TapeFace one={one} /> : file ? <FileFace one={one} face={face} tiny={tiny} /> : image ? <img src={image} alt="" draggable={false} decoding="async" className="size-full object-cover" /> : null}
    </span>
  )
}

/** Where the things stand, back to front, by how many there are, as a share of the pile's width from its middle: level, one beside the next, each overlapping the one behind. */
// Spread so the outermost thing's far edge stays inside the pocket: a picture at its widest (a postcard's shape) is
// 57% of the pile, so its middle stands at most 21% out (the owner's 02.03 look: the first picture stood past the
// pocket's left edge, the last tape past its right).
const LEVEL: number[][] = [[], [0], [-10, 10], [-16, 0, 16], [-21, -7, 7, 21]]
/** The four newest a stack shows, back to front; Pictures keeps its newest film among them when it holds one. */
const stackOf = (shelf: Shelf, files: Media[]): Media[] => {
  const film = shelf === 'picture' ? files.find((one) => one.kind === 'video') : undefined
  const stills = film ? files.filter((one) => one.kind !== 'video').slice(0, 3) : files.slice(0, 4)
  // The film second from the front: seen among the prints, never hiding them all.
  const top = film && stills.length ? [...stills.slice(0, 1), film, ...stills.slice(1)] : film ? [film] : stills
  return top.reverse()
}

/** A still picture in a pile, as against a film, a page or a tape. */
const still = (one: Media): boolean => one.kind === 'picture' || one.kind === 'gif'

/**
 * A picture standing in a pile's pocket at its own proportions, as it stands in Recent (RecentPrint): cut to a square,
 * a wide screenshot showed as a thin slice of itself the moment it went in the pocket (the owner, 18 Dec: "dont like how
 * thin images get suddenly just because its now in the slits"). It keeps a square's height, so as much of it shows above
 * the pocket, and is as wide as its shape asks, from a portrait print's to a postcard's.
 */
function PileStill({ one }: { one: Media }): React.JSX.Element {
  const [shape, setShape] = useState(() => shapes.get(one.src) ?? 0)
  const ratio = Math.min(PRINT_MAX, Math.max(PRINT_MIN, shape || 1))
  const made = useSmallPicture(one.gone ? null : one.src, true)
  const image = made === '' ? one.src : made
  return (
    <span data-cover={one.kind} data-pile-still={ratio.toFixed(2)} className={`block bg-accent ${one.private ? 'private-text' : ''}`}
      style={{ width: `calc(var(--pile-w) * ${Math.max(1, ratio)})`, aspectRatio: String(ratio) }}>
      {image && <img src={image} alt="" draggable={false} decoding="async" className="size-full object-cover object-top"
        onLoad={(event) => { const img = event.currentTarget; if (!img.naturalWidth) return; const own = img.naturalWidth / img.naturalHeight; shapes.set(one.src, own); setShape(own) }}
        onError={() => setShape(1)} />}
    </span>
  )
}

/**
 * One kind as a pile: its newest few fanned out of a frosted pocket with a stud at each corner, the kind and its count
 * under it, on the column's left edge (as it was on 10 Nov; the owner, 16 Dec: "these shelves looked better"). The frost
 * is painted and opaque: the things' own colours, blurred, under the pocket's paint. See-through glass let the sharp
 * thing behind it show as a ghost through its own blur (the same day: "what the fuck?").
 * A tape shows its label's drawing with no words: four names cut short in a row said nothing.
 */
export function Pile({ shelf, files, onOpen }: { shelf: (typeof SHELVES)[number]; files: Media[]; onOpen: () => void }): React.JSX.Element {
  const top = stackOf(shelf.id, files)
  const heard = useRef(false)
  const face = shelf.id === 'document' ? 'aspect-[3/4]' : 'aspect-square'
  // The things, level, side by side as files stand in a drawer: each larger than when they were fanned and leaning,
  // which read as cartoonish, a picture or a page a thin sliver among them (the owner, 18 Dec: "try a version where
  // contents a level and larger"). Drawn twice: sharp above the pocket's top edge, and again under the pocket's frosted
  // pane, blurred, so their lower part comes through it ("i want some of it to come through the container"). They stand
  // on the pocket's floor, a short pocket: standing high in a tall one with no shadow lifting them, they read as
  // hovering in it (the owner, 19 Dec: "looks tacky because the items inside almost look like they are hovering",
  // "make the shelves shorter").
  const things = (through: boolean): React.ReactNode => top.map((one, at) => (
    <span key={one.src} data-pile-thing={through ? undefined : ''} className={`files-pile-thing ${shelf.id === 'audio' ? 'bottom-[5%] w-[56%]' : `bottom-[4%] ${still(one) ? '' : shelf.id === 'document' ? 'w-[44%] ' : 'w-[46%] '}overflow-hidden rounded-[4px] shadow-[0_1px_2px_rgb(0_0_0/0.12)] ring-1 ring-foreground/10`}`}
      style={{ '--x': `${LEVEL[top.length][at]}%`, '--r': '0deg', '--y': '0%' } as React.CSSProperties}>
      {shelf.id === 'audio' ? <Tape one={one} size="small" /> : still(one) ? <PileStill one={one} /> : <Cover one={one} className={face} tiny={one.kind === 'video'} />}
    </span>
  ))
  return (
    <button type="button" data-pile={shelf.id} data-count={files.length} onClick={(event) => (chime('open'), heroOpen(event, onOpen))}
      onPointerMove={(event) => { if (!heard.current && realMove(event)) (heard.current = true), chime('fan') }}
      onPointerLeave={() => (heard.current = false)}
      className="files-pile group/pile flex w-[82%] max-w-[280px] min-w-0 cursor-pointer flex-col gap-2.5 text-left outline-none">
      <span data-stack={shelf.id} className="files-pile-box relative block aspect-[41/30] w-full [container-type:inline-size] [--pile-w:40cqw]">
        <span className="files-pile-above absolute inset-0 block">{things(false)}</span>
        <span aria-hidden inert data-pile-through="" className="files-pile-through absolute inset-0 block">{things(true)}</span>
        <span data-pile-pocket="" className="files-pile-front absolute inset-x-0 bottom-0 block h-[30%] overflow-hidden rounded-[8px]">
          {['top-2 left-2', 'top-2 right-2', 'bottom-2 left-2', 'bottom-2 right-2'].map((at) => <span key={at} aria-hidden className={`files-pile-stud absolute ${at}`} />)}
        </span>
      </span>
      <span className="flex min-w-0 items-baseline gap-1.5 px-0.5 text-body">
        <span className="files-pile-name font-medium text-foreground">{shelf.label}</span>{' '}
        <span role="img" aria-label={countWords(shelf, files)} className="text-muted-foreground tabular-nums">· {num(files.length)}</span>
      </span>
    </button>
  )
}

/** How wide a Recent card is, and the room between. */
export const RECENT_CARD = 136
export const RECENT_GAP = 16

/**
 * The last few opened or added, any kind, laid out like things set down on the page: each at its own shape, standing
 * on one line (a picture as a mounted print at its own proportions, a screenshot cropped to a small print, a book by
 * its cover, a recording by its sleeve, a film as a print of its frame, a document as its page), a little larger or
 * smaller each, never a row of equal tall boxes. Under each, something true: a picture by the note it is in, anything
 * else by its name, then when. As many across as fit, two lines at most, and "Show all" for the rest, in Table by last
 * opened.
 */
export function RecentGrid({ files, across, when, onOpen, menuFor, onShowAll, more }: {
  files: Media[]
  across: number
  /** What its quiet line says of when: "Opened today", "Added 9 Nov". */
  when: (one: Media) => string
  onOpen: (one: Media, event: React.MouseEvent) => void
  menuFor: (one: Media) => RowItem[]
  onShowAll: () => void
  /** Whether there are more than the grid holds. */
  more: boolean
}): React.JSX.Element {
  return (
    <section data-files-recent className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-body font-medium text-foreground">Recent</h3>
        {more && (
          <button type="button" data-files-recent-all onClick={onShowAll}
            className="cursor-pointer rounded-sm text-control text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">Show all</button>
        )}
      </div>
      {/* A masonry (the owner, 4 Dec, pointing at React Bits' Masonry): each thing at its own shape, full width of its
          column, the columns filled shortest first so they end near level and read left to right, row by row; each rises
          in after the one before. */}
      <div data-files-recent-grid className="flex items-start" style={{ gap: RECENT_GAP * 0.75 }}>
        {masonry(files, across).map((column, c) => (
        <div key={c} className="flex min-w-0 flex-1 flex-col" style={{ gap: RECENT_GAP * 0.5 }}>
        {column.map(({ one, at }) => {
          const picture = one.kind === 'picture' || one.kind === 'gif'
          const note = one.uses[0]?.title || one.title
          // A picture goes by its own name if it came with one, else by its note, else by when; never "Picture" under
          // every one, with "Image" said again under that.
          const own = one.name ? bare(one.name) : ''
          // With neither, it is an untitled picture: its date as its name read as a caption missing (3 Dec critique).
          const title = picture ? own || note || 'Untitled picture' : nameOf(one)
          // A tape, a book cover and a frame with its play mark already say what they are: the kind word only repeated
          // it, and cut the date short ("Recording · Added ..."). A document's face may be only its kind's icon, so it keeps it.
          // Its date alone under it: "· in no note" was cut at a tile's width, and the "Unlinked" chip above gathers those.
          const meta = picture ? when(one) : one.kind === 'document' ? `${kindWord(one)} · ${when(one)}` : when(one)
          // A little larger or smaller each, the same for the same file, so the line reads as things set down by hand.
          const scale = 0.84 + (hashText(one.src) % 17) / 100
          return (
            <RowMenu key={one.src} items={menuFor(one)}>
              <button type="button" data-recent-file={one.kind} data-src={one.src} data-drag-open={dragOpenOf(one)} data-drag-title={title} onClick={(event) => onOpen(one, event)} className="pdf-book files-recent min-w-0" style={{ animationDelay: `${at * 55}ms` }}>
                <span className="files-recent-stage" style={{ '--s': scale } as React.CSSProperties}>
                  {picture ? (
                    <RecentPrint one={one} />
                  ) : one.kind === 'audio' ? (
                    // Its sleeve, the clear record peeking out at its side.
                    <span data-recent-face="audio" className="files-recent-record"><Tape one={one} size="large" /></span>
                  ) : (
                    <span data-recent-face={one.kind} className="files-recent-face">
                      <Cover one={one} className="size-full" />
                    </span>
                  )}
                </span>
                <span dir="auto" data-media-name className={`pdf-book-title ${one.private ? 'private-text' : ''}`}>{title}</span>
                <span className="pdf-book-meta">{meta}</span>
              </button>
            </RowMenu>
          )
        })}
        </div>
        ))}
      </div>
    </section>
  )
}

/** A number from words, the same for the same words. */
const hashText = (text: string): number => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h
}
/** The shapes a print may take: its own, but never thinner than a portrait print or wider than a postcard. */
/** How tall a thing stands for its width, before its picture is read: a guess good enough to fill columns evenly. */
const tallness = (one: Media): number => {
  if (one.kind === 'picture' || one.kind === 'gif') return 1 / Math.min(1.42, Math.max(0.72, shapes.get(one.src) ?? 1))
  return one.kind === 'document' ? 1.33 : one.kind === 'audio' ? 0.64 : 0.8
}
/** Into `across` columns, each next one into the shortest so far, with its place in the order kept for its stagger. */
function masonry(files: Media[], across: number): { one: Media; at: number }[][] {
  const columns = Array.from({ length: Math.max(1, across) }, () => ({ height: 0, items: [] as { one: Media; at: number }[] }))
  files.forEach((one, at) => {
    const low = columns.reduce((best, column) => (column.height < best.height - 0.01 ? column : best), columns[0])
    low.items.push({ one, at })
    low.height += tallness(one) + 0.32
  })
  return columns.map((column) => column.items)
}
const PRINT_MIN = 0.72
const PRINT_MAX = 1.42
/** Proportions found so far, so a print scrolled away and back keeps its shape from its first frame. */
const shapes = new Map<string, number>()

/** A picture as a mounted print: its own proportions inside a margin of paper; a long screenshot cropped to a print's. */
function RecentPrint({ one }: { one: Media }): React.JSX.Element {
  const made = useSmallPicture(one.gone ? null : one.src, true)
  const image = made === '' ? one.src : made
  const [shape, setShape] = useState(() => shapes.get(one.src) ?? 0)
  const ratio = Math.min(PRINT_MAX, Math.max(PRINT_MIN, shape || 1))
  return (
    <span data-recent-face="picture" data-shaped={shape || (made !== undefined && !image) ? '' : undefined} className={`files-recent-print ${one.private ? 'private-text' : ''}`}
      style={{ aspectRatio: String(ratio), ...(ratio >= 1 ? { width: '100%' } : { height: '100%' }) }}>
      {image && <img src={image} alt="" draggable={false} decoding="async" className="size-full object-cover object-top"
        onLoad={(event) => { const img = event.currentTarget; if (!img.naturalWidth) return; const own = img.naturalWidth / img.naturalHeight; shapes.set(one.src, own); setShape(own) }}
        onError={() => setShape(1)} />}
    </span>
  )
}

const MONTH =new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const monthOf = (iso: string): string => (iso ? MONTH.format(new Date(iso)) : 'Undated')
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const dayOf = (iso: string): string => {
  if (!iso) return 'Undated'
  const date = new Date(iso)
  const today = new Date()
  const days = Math.round((new Date(today.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : DAY.format(date)
}
const TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

type Line = { key: string; head: string; count: number } | { key: string; files: Media[]; from: number }

/** Files cut into groups by a heading (a month, a day), each group then into lines `across` wide. */
function grouped(files: Media[], headOf: (one: Media) => string, across: number): Line[] {
  const out: Line[] = []
  let at = 0
  while (at < files.length) {
    const head = headOf(files[at])
    let end = at
    while (end < files.length && headOf(files[end]) === head) end++
    out.push({ key: `h:${head}:${at}`, head, count: end - at })
    // Keyed by the count too: a line's height is kept by its key, and the line that starts at the same picture at another count is another height.
    for (let from = at; from < end; from += across) out.push({ key: `${across}:${files[from].src}`, files: files.slice(from, Math.min(from + across, end)), from })
    at = end
  }
  return out
}

/** A heading over a group: its name, and how many under it. */
const Head = ({ line, held = false }: { line: { head: string; count: number }; /** The copy held at the top. */ held?: boolean }): React.JSX.Element => (
  <h3 data-files-group={held ? undefined : ''} data-files-held={held ? '' : undefined} aria-hidden={held || undefined} className="flex items-baseline gap-1.5 pt-5 pb-2 text-body">
    <span className="font-medium text-foreground">{line.head}</span>{' '}
    <span className="text-muted-foreground tabular-nums">· {num(line.count)}</span>
  </h3>
)

/** Where each line of Pictures' grid starts and ends among the files, month by month: a month's last line is often short. */
export const pictureSpans = (files: Media[], across: number): [number, number][] =>
  grouped(files, (one) => monthOf(one.at), across).flatMap((line) => ('files' in line ? [[line.from, line.from + line.files.length] as [number, number]] : []))

/**
 * Up or down in a grid cut into months: to the line above or under, in the same column, over a month's heading as
 * Photos goes; onto a shorter line, its last picture. At the first or the last line it stays.
 */
export function stepLine(spans: [number, number][], at: number, by: 1 | -1): number {
  const line = spans.findIndex(([from, end]) => at >= from && at < end)
  const to = spans[line + by]
  if (line < 0 || !to) return at
  return Math.min(to[0] + (at - spans[line][0]), to[1] - 1)
}

/** A heading's height in the list, as `sizeOf` has it. */
const HEAD = 52
/** The island's surface, as ui.tsx's Island draws it (Queue's "Up next"), its sides on every piece. */
const ISLAND_SURFACE = 'mf-island overflow-hidden border-x bg-accent/25'

/**
 * The heading of the group at the top of the list, held there while its group scrolls under it, as Photos holds the
 * month: drawn over the list (no room of its own), opaque, and pushed up by the next heading as it arrives. Read from
 * the rows drawn, so it costs nothing however long the list is.
 */
function StuckHead({ lines }: { lines: Line[] }): React.JSX.Element {
  const at = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState<{ head: string; count: number; push: number } | null>(null)
  useLayoutEffect(() => {
    const mark = at.current
    // The page's scroller, found even while it is held still because the shelves fit (scrollerOf).
    const scroller = mark ? scrollerOf(mark) : null
    const list = mark?.nextElementSibling
    if (!mark || !scroller || !list) return
    const read = (): void => {
      const top = mark.getBoundingClientRect().top
      const rows = [...list.querySelectorAll<HTMLElement>(':scope > div > [data-index]')]
      const first = rows.find((row) => row.getBoundingClientRect().bottom > top + 0.5)
      if (!first) return setHeld(null)
      let index = Number(first.dataset.index)
      while (index > 0 && !('head' in lines[index])) index--
      const line = lines[index]
      const own = rows.find((row) => Number(row.dataset.index) === index)
      // Its own heading still in sight at the top: that one is the heading, nothing is held over it.
      if (!line || !('head' in line) || (own && own.getBoundingClientRect().top >= top - 0.5)) return setHeld(null)
      const next = rows.find((row) => Number(row.dataset.index) > index && 'head' in lines[Number(row.dataset.index)])
      const tall = (mark.firstElementChild as HTMLElement | null)?.offsetHeight || HEAD
      const push = next ? Math.min(0, Math.round(next.getBoundingClientRect().top - top - tall)) : 0
      setHeld((was) => (was && was.head === line.head && was.count === line.count && was.push === push ? was : { head: line.head, count: line.count, push }))
    }
    read()
    scroller.addEventListener('scroll', read, { passive: true })
    const sized = new ResizeObserver(read)
    sized.observe(list)
    return () => (scroller.removeEventListener('scroll', read), sized.disconnect())
  }, [lines])
  return (
    <div ref={at} data-files-stuck className="pointer-events-none sticky top-0 z-10 h-0">
      {held && <div className="bg-background" style={{ transform: held.push ? `translateY(${held.push}px)` : undefined }}><Head line={held} held /></div>}
    </div>
  )
}

/** Its note, said in a word: where a file is, or that it is in none. */
export const whereOf = (one: Media): string => (one.gone ? 'File gone from the book' : one.uses.length ? `In ${one.uses[0].title || 'New note'}${one.uses.length > 1 ? ` and ${num(one.uses.length - 1)} more` : ''}` : one.how === 'attachment' && one.letGoAt ? `Unlinked ${letGoWhen(one.letGoAt)}` : one.added ? 'In no note yet' : 'In no note')
/** When the last note let a file go: today, yesterday, or since the day. */
export const letGoWhen = (at: string): string => ((days) => (days === 0 ? 'today' : days === -1 ? 'yesterday' : `since ${dayMonth(at)}`))(daysFromToday(at))

export const PICTURE = 148
export const PICTURE_GAP = 10

/**
 * Pictures as Photos keeps them: by month, newest first, a heading and its
 * count over each, then a grid of squares with small gaps and no words under them.
 * Pointed at, a picture's name and note rise out of a soft shade at its foot. Only the
 * rows in sight are drawn, so five thousand scroll as five do.
 */
export function PictureMonths({ files, across, width, cursor, chosen, keyOf, menuFor, onClick }: {
  files: Media[]; across: number; /** The grid's width, so each line's height is known before it is drawn. */ width: number; cursor: number; chosen: string[]; keyOf: (one: Media) => string
  menuFor: (one: Media) => RowItem[]; onClick: (one: Media, event: React.MouseEvent) => void
}): React.JSX.Element {
  const ways = useTileWays(menuFor, onClick)
  // Pinched in past Photos' nine across: every picture in one close mosaic, no headings, as Photos' "Years" and
  // "Months": the first picture of each month (or year) carries its name on a small pill over it.
  const dense = across >= DENSE.years ? 'years' : across >= DENSE.months ? 'months' : null
  const lines = useMemo(() => (dense ? mosaicLines(files, across) : grouped(files, (one) => monthOf(one.at), across)), [files, across, dense])
  const gap = dense === 'years' ? 1 : dense ? 2 : PICTURE_GAP
  // A line is a square and the gap under it: known exactly from the width, so a pinch that lands on a new count draws
  // every line at its place in the first frame, never at a guess that the measure then moves.
  const line = width > 0 ? Math.round((width - (across - 1) * gap) / across + gap) : PICTURE + PICTURE_GAP
  const cursorKey = files[cursor] ? keyOf(files[cursor]) : null
  const name = (one: Media): string => (one.at ? (dense === 'years' ? YEAR : MONTH_SHORT).format(new Date(one.at)) : 'Undated')
  // The grid and the mosaics are one list, so a pinch from one to the other keeps the list, its scroll and its place.
  return (
    <>
    <StuckHead lines={lines} />
    <VirtualList items={lines} keyOf={(line) => line.key} rowClass="" estimate={line}
      sizeOf={(one) => ('head' in one ? HEAD : line)}
      holds={(line, key) => 'files' in line && line.files.some((one) => keyOf(one) === key)}
      cursor={cursorKey ? lines.findIndex((line) => 'files' in line && line.files.some((one) => keyOf(one) === cursorKey)) : undefined}>
      {(line) => 'head' in line ? <Head line={line} /> : dense ? (
        <div data-mosaic={dense} className="grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap, paddingBottom: gap }}>
          {line.files.map((one, at) => {
            const index = line.from + at
            const label = index === 0 || name(files[index - 1]) !== name(one) ? name(one) : null
            return (
              <span key={keyOf(one)} className="relative block">
                <Square one={one} here={index === cursor} picked={chosen.includes(keyOf(one))} ways={ways} small />
                {label && <span data-mosaic-label className="pointer-events-none absolute top-1 left-1 z-[1] rounded-full bg-background px-1.5 py-px text-[0.6471rem] font-semibold whitespace-nowrap text-foreground shadow-sm">{label}</span>}
              </span>
            )
          })}
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap: PICTURE_GAP, paddingBottom: PICTURE_GAP }}>
          {line.files.map((one, at) => {
            const key = keyOf(one)
            const here = line.from + at === cursor
            const picked = chosen.includes(key)
            return (
              <Square key={key} one={one} here={here} picked={picked} ways={ways} />
            )
          })}
        </div>
      )}
    </VirtualList>
    </>
  )
}

/** The mosaics' lines: every picture, `across` a line, no headings. */
const mosaicLines = (files: Media[], across: number): Line[] => {
  const out: Line[] = []
  for (let from = 0; from < files.length; from += across) out.push({ key: `${across}:${files[from].src}`, files: files.slice(from, from + across), from })
  return out
}

/** How many across a grid of pictures turns into Photos' close mosaics: by month, then by year. */
export const DENSE = { months: 15, years: 30 }
const YEAR = new Intl.DateTimeFormat('en-GB', { year: 'numeric' })
const MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' })

/** The page's ways in, held still for its tiles, as FilesTable holds them for its rows. */
type Ways = { menuFor: (one: Media) => RowItem[]; onClick: (one: Media, event: React.MouseEvent) => void; onUse?: (use: MediaUse, src: string) => void }
export type TileWays = React.RefObject<Ways>
export const useTileWays = (menuFor: Ways['menuFor'], onClick: Ways['onClick'], onUse?: Ways['onUse']): TileWays => {
  const ways = useRef<Ways>({ menuFor, onClick, onUse })
  ways.current = { menuFor, onClick, onUse }
  return ways
}

/**
 * A picture as Photos draws it: a square, its name and note rising out of a frosted foot when pointed at. Drawn again
 * only when what it shows changes, its menu made as it opens: drawn afresh on each frame of a scroll, with a menu
 * built for each, the squares in sight cost a frame its whole budget (qa/files-table.mjs).
 */
const Square = memo(function Square({ one, here, picked, ways, small = false }: { one: Media; here: boolean; picked: boolean; ways: TileWays; /** In a close mosaic: squarer corners, and no name rising on hover. */ small?: boolean }): React.JSX.Element {
  return (
    <RowMenu items={() => ways.current.menuFor(one)}>
      <button type="button" data-media={one.kind} data-src={one.src} data-id={one.src} data-drag-open={dragOpenOf(one)} data-cursor={here || undefined} data-picked={picked || undefined}
        onClick={(event) => ways.current.onClick(one, event)}
        className={`files-square group/sq relative block aspect-square w-full cursor-pointer overflow-hidden ${small ? 'rounded-[2px]' : 'rounded-[6px]'} bg-accent text-left outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[6px] after:ring-inset ${picked ? 'after:bg-[color-mix(in_srgb,var(--tt-brand-color-400)_22%,transparent)] after:ring-2 after:ring-[var(--tt-brand-color-400)]' : here ? 'after:ring-2 after:ring-ring' : 'after:ring-1 after:ring-foreground/10'}`}>
        <Cover one={one} className="size-full" />
        {(one.kind === 'gif' || one.kind === 'video') && <span className="absolute top-1.5 left-1.5 rounded-[3px] bg-background px-1 text-[0.6471rem] font-medium">{kindWord(one)}</span>}
        {/* Pointed at, its name rises out of a frosted foot, the blur thinning as it rises (the Map's own): no band. */}
        {!small && <span data-square-foot className="files-square-foot pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end px-2 pt-8 pb-1.5 text-white">
          <span aria-hidden className="mf-blur-edge files-square-blur"><span /><span /><span /><span /></span>
          {/* A picture with no name of its own is called after its note: then the note is said once. */}
          {nameOf(one) !== one.uses[0]?.title && <span dir="auto" data-media-name className={`relative truncate text-xs font-medium ${one.private ? 'private-text' : ''}`}>{nameOf(one)}</span>}
          <span data-media-where className={`relative truncate ${nameOf(one) !== one.uses[0]?.title ? 'text-[0.6471rem] text-white' : 'text-xs font-medium'}`}>{whereOf(one)}</span>
        </span>}
      </button>
    </RowMenu>
  )
})

/**
 * Recordings as Voice Memos lists them: by day, newest first, one line each
 * with its player (play, its waveform and its length), its name, the note it
 * is in and the time it was made.
 */
export function AudioDays({ files, cursor, chosen, keyOf, menuFor, onClick, onUse }: {
  files: Media[]; cursor: number; chosen: string[]; keyOf: (one: Media) => string
  menuFor: (one: Media) => RowItem[]; onClick: (one: Media, event: React.MouseEvent) => void; onUse: (use: MediaUse, src: string) => void
}): React.JSX.Element {
  const lines = useMemo(() => grouped(files, (one) => dayOf(one.at), 1), [files])
  const ways = useTileWays(menuFor, onClick, onUse)
  const cursorKey = files[cursor] ? keyOf(files[cursor]) : null
  return (
    <>
    <StuckHead lines={lines} />
    <VirtualList items={lines} keyOf={(line) => line.key} rowClass="" estimate={64}
      sizeOf={(line) => ('head' in line ? HEAD : 64)}
      holds={(line, key) => 'files' in line && keyOf(line.files[0]) === key}
      cursor={cursorKey ? lines.findIndex((line) => 'files' in line && keyOf(line.files[0]) === cursorKey) : undefined}>
      {(line, index) => {
        if ('head' in line) return <Head line={line} />
        const one = line.files[0]
        const key = keyOf(one)
        const here = line.from === cursor
        const picked = chosen.includes(key)
        const first = 'head' in lines[index - 1]
        const after = lines[index + 1]
        const last = !after || 'head' in after
        // Its place among the picked recordings next to it in its day (lib/picked-run.ts).
        const run = runAt(lines, index, (each) => !!each && 'files' in each && chosen.includes(keyOf(each.files[0])))
        return <AudioPiece key={key} one={one} here={here} picked={picked} run={run} island={first && last ? 'one' : first ? 'top' : last ? 'end' : 'mid'} ways={ways} />
      }}
    </VirtualList>
    </>
  )
}

/** A recording's row, one piece of its day's island (Queue's "Up next"): the first with its top, the last with its foot. Drawn again only when it changes (Square). */
const AudioPiece = memo(function AudioPiece({ one, here, picked, run, island, ways }: {
  one: Media; here: boolean; picked: boolean; run?: Run; island: 'one' | 'top' | 'mid' | 'end'; ways: TileWays
}): React.JSX.Element {
  const onClick = (event: React.MouseEvent): void => ways.current.onClick(one, event)
  const onUse = (use: MediaUse): void => ways.current.onUse?.(use, one.src)
  // Its record turns while it plays here.
  const [playing, setPlaying] = useState(false)
  // Where its player is, for the tape's spools: a value the tape reads as it moves, never a redraw of the row.
  const played = useMotionValue(0)
  // Its length as its player reads it from the sound: the list does not have a new recording's yet, and without it
  // every new tape was drawn equally full.
  const [heard, setHeard] = useState<number | null>(null)
  const known = one.seconds || !heard ? one : { ...one, seconds: heard }
  return (
    <div data-audio-island={island} className={`files-audio-piece ${ISLAND_SURFACE} ${island === 'one' || island === 'top' ? 'rounded-t-xl border-t' : ''} ${island === 'one' || island === 'end' ? 'rounded-b-xl border-b' : ''}`}>
    <RowMenu items={() => ways.current.menuFor(one)}>
      <div data-media="audio" data-src={one.src} data-id={one.src} data-cursor={here || undefined} data-picked={picked || undefined} data-run={run} role="button" tabIndex={-1}
        onClick={onClick}
        className={`files-audio-row grid min-h-[60px] cursor-pointer items-center gap-x-4 rounded-md px-3 py-3 transition-[background-color] duration-150 ${picked ? PICKED : here ? 'bg-accent/50' : 'hover:bg-accent/50'}`}>
        <Tape one={known} playing={playing} played={played} size="small" className="files-audio-record" />
        <span className="flex min-w-0 flex-col">
          <span dir="auto" data-media-name className={`truncate text-body font-medium text-foreground ${one.private ? 'private-text' : ''}`}>{nameOf(one)}</span>
          {one.uses.length ? (
            <button type="button" data-media-use data-media-where className="w-fit max-w-full cursor-pointer truncate text-left text-xs text-muted-foreground underline decoration-foreground/25 underline-offset-2 hover:text-foreground hover:decoration-foreground" onClick={(event) => (event.stopPropagation(), onUse(one.uses[0]))}>{whereOf(one)}</button>
          ) : <span data-media-where className="text-xs text-muted-foreground">{whereOf(one)}</span>}
        </span>
        {/* Played where it sits: a press on the player is the player's, never the row's (which opens the note). */}
        <span className="files-audio-player min-w-0" onClick={(event) => event.stopPropagation()}><SoundPlayer src={one.src} className="w-full" inline onPlaying={setPlaying} onPlace={(share) => played.set(share)} onLength={setHeard} /></span>
        <span className="files-audio-time text-right text-xs text-muted-foreground tabular-nums">{one.at ? TIME.format(new Date(one.at)) : ''}</span>
      </div>
    </RowMenu>
    </div>
  )
})

/** When the last note let a file go, as a heading: "Let go today", "Let go yesterday", "Let go on 6 Nov". */
const letGoHead = (one: Media): string => {
  if (!one.letGoAt) return 'Let go'
  const days = daysFromToday(one.letGoAt)
  return days === 0 ? 'Let go today' : days === -1 ? 'Let go yesterday' : `Let go on ${dayMonth(one.letGoAt)}`
}
const KIND_ORDER: Record<Shelf, number> = { picture: 0, audio: 1, document: 2 }
/** Unlinked, in the order it is drawn: by the day it was let go, newest first; in a day, pictures and films, recordings, documents. */
export const unlinkedOrder = (files: Media[]): Media[] => {
  const day = new Map(files.map((one) => [one.src, one.letGoAt ? -daysFromToday(one.letGoAt) : Number.MAX_SAFE_INTEGER]))
  return [...files].sort((a, b) => day.get(a.src)! - day.get(b.src)! || KIND_ORDER[shelfOf(a)] - KIND_ORDER[shelfOf(b)] || (b.letGoAt ?? '').localeCompare(a.letGoAt ?? '') || (b.at ?? '').localeCompare(a.at ?? ''))
}

type UnlinkedLine = { key: string; head: string; count: number } | { key: string; files: Media[]; from: number; shelf: Shelf; island?: 'one' | 'top' | 'mid' | 'end' }

/** Unlinked's lines: a heading for each day, then that day's pictures and documents as squares, recordings as an island. */
function unlinkedLines(files: Media[], across: number): UnlinkedLine[] {
  const out: UnlinkedLine[] = []
  for (const line of grouped(files, letGoHead, Number.MAX_SAFE_INTEGER)) {
    if ('head' in line) {
      out.push(line)
      continue
    }
    for (const shelf of ['picture', 'audio', 'document'] as Shelf[]) {
      const these = line.files.filter((one) => shelfOf(one) === shelf)
      if (!these.length) continue
      const from = line.from + line.files.indexOf(these[0])
      // Videos and documents as squares, as the pictures are: each its face.
      const wide = shelf === 'audio' ? 1 : across
      for (let at = 0; at < these.length; at += wide) {
        const island = shelf !== 'audio' ? undefined : these.length === 1 ? 'one' : at === 0 ? 'top' : at === these.length - 1 ? 'end' : 'mid'
        out.push({ key: these[at].src, files: these.slice(at, at + wide), from: from + at, shelf, island })
      }
    }
  }
  return out
}
/** Where each of Unlinked's lines starts and ends among the files, for the keys up and down. */
export const unlinkedSpans = (files: Media[], across: number): [number, number][] =>
  unlinkedLines(files, across).flatMap((line) => ('files' in line ? [[line.from, line.from + line.files.length] as [number, number]] : []))

/**
 * Unlinked: what the last note let go of, by the day it went, each kind drawn as its own view draws it (pictures as
 * the Pictures squares, recordings as the Audio islands), so the page reads the same.
 * Only the rows in sight are drawn.
 */
export function UnlinkedDays({ files, across, cursor, chosen, keyOf, menuFor, onClick, onUse }: {
  files: Media[]; across: number; cursor: number; chosen: string[]; keyOf: (one: Media) => string
  menuFor: (one: Media) => RowItem[]; onClick: (one: Media, event: React.MouseEvent) => void; onUse: (use: MediaUse, src: string) => void
}): React.JSX.Element {
  const lines = useMemo(() => unlinkedLines(files, across), [files, across])
  const ways = useTileWays(menuFor, onClick, onUse)
  const cursorKey = files[cursor] ? keyOf(files[cursor]) : null
  const size = (line: UnlinkedLine): number => ('head' in line ? HEAD : line.shelf === 'audio' ? 64 : PICTURE + PICTURE_GAP)
  return (
    <>
    <StuckHead lines={lines as Line[]} />
    <VirtualList items={lines} keyOf={(line) => line.key} rowClass="" estimate={PICTURE + PICTURE_GAP} sizeOf={size}
      holds={(line, key) => 'files' in line && line.files.some((one) => keyOf(one) === key)}
      cursor={cursorKey ? lines.findIndex((line) => 'files' in line && line.files.some((one) => keyOf(one) === cursorKey)) : undefined}>
      {(line) => {
        if ('head' in line) return <Head line={line} />
        const tile = (one: Media, at: number): React.JSX.Element => {
          const key = keyOf(one)
          const here = line.from + at === cursor
          const picked = chosen.includes(key)
          return line.shelf === 'audio' ? <AudioPiece key={key} one={one} here={here} picked={picked} island={line.island ?? 'one'} ways={ways} />
            : <Square key={key} one={one} here={here} picked={picked} ways={ways} />
        }
        // A day's recordings end their island with the room a line of squares leaves under it.
        if (line.shelf === 'audio') return <div style={{ paddingBottom: line.island === 'end' || line.island === 'one' ? PICTURE_GAP : 0 }}>{tile(line.files[0], 0)}</div>
        return (
          <div className="grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap: PICTURE_GAP, paddingBottom: PICTURE_GAP }}>
            {line.files.map(tile)}
          </div>
        )
      }}
    </VirtualList>
    </>
  )
}
