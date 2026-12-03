import { useEffect, useState } from 'react'

import { call } from '@/lib/haligtree'
import { folders } from '@/lib/folders'
import { chime } from '@/lib/sound'
import { openLook } from '@/components/image/image-look'
import { Orb } from './orb'
import './gallery-wall.css'

/**
 * A gallery wall (item 254, the owner's oxblood and green walls, 29 Nov): a folder's pictures, or the whole book's,
 * hung in mixed frames (gilt, carved, dark wood, light wood, round) with mats, shadows falling down and right from a
 * light at the top left, laid as a tight masonry on a deep wall, a title under it in a typewriter serif. Opened from
 * ⌘K's “Gallery wall” (home.tsx); Esc or a click on the wall's edge closes it. Frames are drawn, never pictures of
 * frames, so nothing here needs a licence.
 */
type Picture = { src: string; kind: string; uses: { id: string }[]; deck?: boolean; gone: boolean }
export type GalleryAsk = { folder?: { id: string; name: string } }
const FRAMES = ['gilt', 'carved', 'walnut', 'oak', 'round', 'gilt', 'ebony'] as const
const WALLS = [
  { id: 'oxblood', label: 'Oxblood' },
  { id: 'green', label: 'Green' },
  { id: 'ink', label: 'Ink' }
] as const
const MOST = 60

/** The same picture always hangs in the same frame. */
const frameOf = (src: string): (typeof FRAMES)[number] => {
  let hash = 0
  for (const letter of src) hash = (hash * 31 + letter.charCodeAt(0)) | 0
  return FRAMES[Math.abs(hash) % FRAMES.length]
}

export const askGallery = (ask: GalleryAsk = {}): void => void window.dispatchEvent(new CustomEvent<GalleryAsk>('haligtree:gallery', { detail: ask }))

export function GalleryWall(): React.JSX.Element | null {
  const [ask, setAsk] = useState<GalleryAsk | null>(null)
  const [hung, setHung] = useState<string[] | null>(null)
  const [wall, setWall] = useState<(typeof WALLS)[number]['id']>(() => (localStorage.getItem('gallery-wall') as (typeof WALLS)[number]['id']) ?? 'oxblood')

  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent<GalleryAsk>).detail ?? {}
      chime('open')
      setAsk(detail)
      setHung(null)
      void Promise.all([call<Picture[]>('media:list'), detail.folder ? folders.items(detail.folder.id) : Promise.resolve(null)]).then(([all, inside]) => {
        const ids = inside ? new Set(inside.map((one) => one.id)) : null
        setHung((all ?? []).filter((one) => (one.kind === 'picture' || one.kind === 'gif') && !one.gone && !one.deck && (!ids || one.uses.some((use) => ids.has(use.id)))).slice(0, MOST).map((one) => one.src))
      }, () => setHung([]))
    }
    window.addEventListener('haligtree:gallery', onAsk)
    return () => window.removeEventListener('haligtree:gallery', onAsk)
  }, [])

  useEffect(() => {
    if (!ask) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      chime('fold')
      setAsk(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [ask])

  if (!ask) return null
  const title = ask.folder ? ask.folder.name : 'Gallery Wall'
  const close = (): void => (chime('fold'), setAsk(null))
  const pick = (id: (typeof WALLS)[number]['id']): void => (chime('tap'), setWall(id), localStorage.setItem('gallery-wall', id))
  return (
    <div role="dialog" aria-label={`${title}, a gallery wall`} data-gallery-wall={wall} className="fixed inset-0 z-50 animate-in overflow-y-auto fade-in-0 duration-200" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div data-gallery-tools>
        <div role="radiogroup" aria-label="Wall" className="flex gap-1.5">
          {WALLS.map((one) => (
            <button key={one.id} type="button" role="radio" aria-checked={wall === one.id} aria-label={one.label} title={one.label} data-wall-swatch={one.id} onClick={() => pick(one.id)} />
          ))}
        </div>
        <button type="button" data-gallery-close onClick={close}>Close <kbd>esc</kbd></button>
      </div>
      {hung === null ? (
        <div className="flex min-h-full items-center justify-center"><Orb label="Hanging the pictures" /></div>
      ) : hung.length === 0 ? (
        <div data-gallery-empty>
          <p>No pictures {ask.folder ? `in ${ask.folder.name}` : 'in your book'} yet.</p>
          <p>Paste or drop a picture into a note, and it hangs here.</p>
        </div>
      ) : (
        <>
          <div data-gallery-frames onMouseDown={(event) => event.target === event.currentTarget && close()}>
            {hung.map((src) => (
              <button key={src} type="button" data-gallery-frame={frameOf(src)} aria-label="Look at this picture" onClick={(event) => void openLook(src, event.currentTarget.querySelector('img'))}>
                <span data-mat><img src={src} alt="" loading="lazy" decoding="async" draggable={false} /></span>
              </button>
            ))}
          </div>
          <h2 data-gallery-title>{title}</h2>
        </>
      )}
    </div>
  )
}
