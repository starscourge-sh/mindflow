import { Children, type ReactNode } from 'react'

import { cn } from '@/lib/cn'
import { ISLAND } from '@/lib/float'

/**
 * A labelled rounded island of menu lines: the one way every menu groups its rows (a task's When, Do and Elsewhere, a
 * note's “…”, a block's Change, Add and Copy and move), whatever menu kind draws the rows inside it. Its name sits over
 * it in small bold muted words, unless `said` is false; nothing is drawn when none of its lines is.
 * A file of its own that loads almost nothing: a face's menu (avatar.tsx) took it from row-menu.tsx, which brought most of
 * the app in before lib/haligtree.ts it stands on, and no window opened (22 Dec).
 */
export function MenuIsland({ title, said = true, children }: { title: string; said?: boolean; children: ReactNode }): React.JSX.Element | null {
  if (!Children.toArray(children).length) return null
  return (
    // A line that draws nothing (a component with no lines here) leaves its body empty: the island hides itself then.
    // The first in a menu comes after the row's gliding light, which is no line: it stands at the top as at the foot.
    // One line alone in it (whatever menu drew it, the block menu's too) stands without the name: never a named
    // group of one line. A row of picks keeps it, the name saying what they are.
    <div role="group" aria-label={title} data-menu-group={title} className="mt-1.5 first:mt-0 [[data-glide]+&]:mt-0 has-[[data-island-body]:empty]:hidden [&:has(>[data-island-body]>:only-child:not([role=group]))>[data-menu-island-label]]:hidden">
      {said && <div data-menu-island-label className="px-2 pt-0.5 pb-1 text-meta font-semibold text-muted-foreground select-none">{title}</div>}
      <div data-island-body className={cn(ISLAND, 'divide-y-0 rounded-sm p-0.5')}>{children}</div>
    </div>
  )
}
