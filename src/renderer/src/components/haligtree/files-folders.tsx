import { useRef, useState } from 'react'
import './files-folders.css'
import { chime } from '@/lib/sound'
import { heroOpen } from '@/lib/hero'
import { realMove } from '@/lib/real-move'
import { useSmallPicture } from '@/lib/notes'
import { num, whenInLine } from '../../../../main/dates'
import type { Media } from '../../../../main/media'
import { countWords, Cover, shapeOf, shapes, type SHELVES } from './files-shelves'
import { Tape } from './files-records'
import { useListKeys } from './ui'

/**
 * Files' All: each kind a folder, one row under the other (the owner, 23 Dec, on the drawing "Files folders": "just this
 * view is what i need. and when hover, items should slightly lift up"). The newest few stand behind the folder's front,
 * each at its own shape; the front is milky, their colours coming through it. Pointed at, or reached by the keys, what is
 * inside comes up a little, in place, one thing just after the other. The folder itself, and the row, stay still.
 */

type Folder = { shelf: (typeof SHELVES)[number]; files: Media[] }

/** A folder's width on the page, and the height of what stands in it, drawn half again as large and brought down (SMALL), so a tape keeps its reels. */
const WIDE = 122
const TALL = 87
const SMALL = 0.68
/** Where each stands, front first: how far down, how it leans, and how far it comes up. Never two alike beside each other. */
const PLACES = [[9, -5, 13], [5, 3, 10], [11, -2, 14], [7, 5, 9], [10, -3, 12]]
const BACK = 'M0 14V9Q0 0 9 0H40C46 0 45 8 53 8H113Q122 8 122 17V84H0Z'

/** The newest five, front first; Pictures keeps its newest film among them when it holds one, second from the front. */
const newest = ({ shelf, files }: Folder): Media[] => {
  const film = shelf.id === 'picture' ? files.find((one) => one.kind === 'video') : undefined
  if (!film) return files.slice(0, PLACES.length)
  const stills = files.filter((one) => one.kind !== 'video').slice(0, PLACES.length - 1)
  return [...stills.slice(0, 1), film, ...stills.slice(1)]
}

const sizeOf = (one: Media): [number, number] => {
  if (one.kind === 'audio') return [(TALL * 0.93 * 160) / 103, TALL * 0.93]
  if (one.kind === 'document') return [TALL * 0.75, TALL]
  return [(TALL - 10) * (one.kind === 'video' ? 4 / 3 : shapeOf(one)) + 10, TALL]
}

/** A picture on its paper mount: its own proportions, known once it has loaded. */
function Print({ one, onShape }: { one: Media; onShape: () => void }): React.JSX.Element | null {
  const made = useSmallPicture(one.gone ? null : one.src, true)
  const image = made === '' ? one.src : made
  return image ? (
    <img src={image} alt="" draggable={false} decoding="async" className="size-full object-cover object-top"
      onLoad={({ currentTarget: img }) => { if (img.naturalWidth && !shapes.has(one.src)) (shapes.set(one.src, img.naturalWidth / img.naturalHeight), onShape()) }} />
  ) : null
}

function FolderRow({ folder, at, onOpen }: { folder: Folder; at: boolean; onOpen: () => void }): React.JSX.Element {
  const { shelf, files } = folder
  const [, reshape] = useState(0)
  const heard = useRef(false)
  const things = newest(folder)
  const added = files.reduce((last, one) => (one.at > last ? one.at : last), '')
  const when = added ? `last added ${whenInLine(added)}` : ''
  const stand = (one: Media, i: number): React.CSSProperties => {
    const [width, height] = sizeOf(one), [down, lean, up] = PLACES[i]
    const along = things.length === 1 ? 0.3 : i / (things.length - 1)
    return { '--x': `${(8 + along * (WIDE - 18 - width * SMALL)).toFixed(1)}px`, '--y': `${down}px`, '--w': `${width.toFixed(1)}px`, '--h': `${height.toFixed(1)}px`, '--lean': `${lean}deg`, '--up': `${-up}px`, '--after': `${i * 14}ms`, zIndex: PLACES.length - i } as React.CSSProperties
  }
  return (
    <button type="button" data-pile={shelf.id} data-count={files.length} data-cursor={at || undefined} aria-label={[shelf.label, countWords(shelf, files), when].filter(Boolean).join(', ')}
      // The folder grows into its page, not the whole row it stands on.
      onClick={({ currentTarget, metaKey, altKey, shiftKey, ctrlKey }) => (chime('open'), heroOpen({ currentTarget: currentTarget.querySelector('[data-hero]'), metaKey, altKey, shiftKey, ctrlKey }, onOpen))}
      onPointerMove={(event) => { if (!heard.current && realMove(event)) (heard.current = true), chime('fan') }}
      onPointerLeave={() => (heard.current = false)}
      className="files-folder">
      <span aria-hidden data-stack={shelf.id} data-hero={`files-folder:${shelf.id}`} className="files-folder-art">
        <svg viewBox="0 0 122 92" className="files-folder-back"><path d={BACK} /></svg>
        {things.map((one, i) => (
          <span key={one.src} data-pile-thing={one.kind} data-shaped={(one.kind !== 'picture' && one.kind !== 'gif') || one.gone || shapes.has(one.src) || undefined} style={stand(one, i)}
            className={`files-folder-thing ${one.private ? 'private-text' : ''} ${one.kind === 'audio' ? '' : one.kind === 'document' ? 'files-folder-sheet' : 'files-folder-print'}`}>
            {one.kind === 'audio' ? <Tape one={one} size="small" /> : one.kind === 'video' || one.kind === 'document' ? <Cover one={one} className="size-full" tiny={one.kind === 'video'} /> : <Print one={one} onShape={() => reshape((n) => n + 1)} />}
          </span>
        ))}
        <span className="files-folder-front">
          <span className="files-folder-shade" />
          <span data-pile-pocket="" className="files-folder-stuff">
            {/* The same things once more, only their colours: a film and a picture blurred, a page and a tape by what they are made of. */}
            <span inert data-pile-through="" className="files-folder-haze">
              {things.map((one, i) => <span key={one.src} data-haze={one.kind} style={stand(one, i)} className="files-folder-thing">{one.kind === 'picture' || one.kind === 'gif' || one.kind === 'video' ? <Cover one={one} className="size-full" /> : <i />}</span>)}
            </span>
            <span className="files-folder-wash" />
          </span>
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-px">
        <span className="files-folder-name truncate text-body font-medium text-foreground">{shelf.label}</span>
        <span className="truncate text-control text-muted-foreground tabular-nums">{[num(files.length), when].filter(Boolean).join(' · ')}</span>
      </span>
    </button>
  )
}

export function Folders({ folders, keys = true, onOpen }: { folders: Folder[]; /** Whether ↑ ↓ and ↵ are this list's: not while something in front has them, nor on the made-up page. */ keys?: boolean; onOpen: (shelf: Folder['shelf']['id']) => void }): React.JSX.Element {
  const [cursor] = useListKeys(folders.length, { enabled: keys, onOpen: (at) => folders[at] && (chime('open'), onOpen(folders[at].shelf.id)) })
  return (
    <div data-files-piles className="files-folders">
      {folders.map((one, at) => <FolderRow key={one.shelf.id} folder={one} at={at === cursor} onOpen={() => onOpen(one.shelf.id)} />)}
    </div>
  )
}
