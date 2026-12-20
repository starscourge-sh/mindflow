import { useState } from 'react'
import { small } from '@/lib/small-picture'
import { chime } from '@/lib/sound'
import { Decoded } from './ui'
import { num } from '../../../../main/dates'

/** How many tiles a row shows before the last tile says how many more. */
const SHOWN = 4

export type TilePicture = { key: string; src: string; caption: string }

/**
 * Pictures gathered into one row (a TV app's "Continue watching" row): the first few, each with a word under it (the
 * note it was found in on a tag's page, the day on a goal's log), then a last tile that says "+N" for the rest. A tile
 * pressed calls onOpen with its key and itself; the "+N" tile, where onOpen takes it, opens the first one it stands for.
 * The tag page's row and a goal's log pictures are this one row (the owner, 20 Dec: "like the tags page").
 */
export function PictureTiles({ pictures, onOpen, moreOpens = false, className = 'list-words' }: {
  pictures: TilePicture[]
  onOpen: (key: string, tile: HTMLElement) => void
  /** The "+N" tile opens the first picture it stands for, when the rest are nowhere else to be seen. */
  moreOpens?: boolean
  className?: string
}): React.JSX.Element | null {
  const [broken, setBroken] = useState<string[]>([])
  const all = pictures.filter((one) => !broken.includes(one.src))
  if (!all.length) return null
  // All of them when they fit the row (the 5th tile is the "+N" only when there are more than five).
  const more = all.length > SHOWN + 1 ? all.length - SHOWN : 0
  const shown = more ? all.slice(0, SHOWN) : all
  const TILE = 'w-[clamp(5.5rem,18%,9.5rem)] shrink-0'
  const FRAME = 'block aspect-[16/10] w-full overflow-hidden rounded-md bg-foreground/[0.05] ring-1 ring-foreground/10'
  return (
    <div data-picture-row className={`${className} flex items-start gap-3 pt-3 pb-1`}>
      {shown.map((one) => (
        <button key={one.src} type="button" data-picture-tile={one.key} title={one.caption} onClick={(event) => (chime('open'), onOpen(one.key, event.currentTarget))} className={`${TILE} group/pic flex cursor-pointer flex-col gap-1.5 text-left`}>
          <span className={`${FRAME} transition-[filter] duration-150 ease-in-out group-hover/pic:brightness-110`}>
            <Decoded src={small(one.src, 320)} onError={() => setBroken((list) => [...list, one.src])} className="size-full object-cover" />
          </span>
          <span className="private-text truncate text-meta text-muted-foreground">{one.caption}</span>
        </button>
      ))}
      {more > 0 && (moreOpens ? (
        <button type="button" data-picture-more onClick={(event) => (chime('open'), onOpen(all[SHOWN].key, event.currentTarget))} className={`${TILE} group/pic cursor-pointer`}>
          <span className={`${FRAME} flex items-center justify-center text-lead font-semibold text-muted-foreground tabular-nums transition-[filter] duration-150 group-hover/pic:brightness-110`}>+{num(more)}</span>
        </button>
      ) : (
        <span data-picture-more className={TILE}>
          <span className={`${FRAME} flex items-center justify-center text-lead font-semibold text-muted-foreground tabular-nums`}>+{num(more)}</span>
        </span>
      ))}
    </div>
  )
}
