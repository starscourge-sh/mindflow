import type { ReactNode } from 'react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/cn'

/** One choice of a few of a kind, as a tile: a small drawing of it over its short name. */
export type Tile = { id: string; /** Its short name, under the drawing. */ word: string; /** Its whole name, for a screen reader (“Continuous scroll”). */ label?: string; on: boolean; run: () => void; art?: ReactNode; /** Names for it on the page, for a probe. */ data?: Record<`data-${string}`, string | undefined> }

/**
 * Choices of one kind in a dropdown menu, as one row of tiles, the one in use lit: the reader's Page, Type and Layout
 * tiles (epub-reader.tsx ReadingSettings), never one radio line each. A pick keeps the menu open, so what it changed is
 * seen behind it and the next can be tried; Esc or a click away shuts it. Its sound is the choice's own (`run`). Set in a `MenuIsland` that names the row.
 */
export function MenuTiles({ name, tiles, className }: { name: string; tiles: Tile[]; className?: string }): React.JSX.Element {
  return (
    <div role="group" aria-label={name} data-menu-tiles={name} className={cn('grid gap-1', className)} style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(min-content, 1fr))` }}>
      {tiles.map((one) => (
        <DropdownMenuItem key={one.id} role="menuitemradio" aria-checked={one.on} aria-label={one.label ?? one.word} {...one.data}
          onSelect={(event) => (event.preventDefault(), one.on || one.run())}
          className={cn('min-h-0 min-w-0 flex-col justify-center gap-1 rounded-md px-1 pt-1.5 pb-1', one.on ? 'bg-accent text-foreground' : 'text-muted-foreground focus:bg-accent/50 focus:text-foreground')}>
          {one.art}
          <span className="text-[0.6471rem] leading-none whitespace-nowrap">{one.word}</span>
        </DropdownMenuItem>
      ))}
    </div>
  )
}
