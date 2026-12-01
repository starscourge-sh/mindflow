import { motion } from 'motion/react'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { num } from '../../../../main/dates'
import { DROP_LIT } from './sortable'
import { Rolling, Tip } from './ui'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'

/** One tab: its words, and, where a tab is a list, how many are in it. */
export type TabChip<T extends string> = { value: T; label: string; count?: number; tip?: string }

/**
 * A page's own tabs, the one switch every page uses (Review, Stats, Goals,
 * Tasks, Questions, the Feed): a 32px track of quiet ink holding 28px tabs, the
 * chosen one a raised pill of the page's colour that slides under its word.
 * Fixed at the left of the page's line, where they stay put (DESIGN.md, Chip tabs).
 */
export function TabChips<T extends string>({ name, tabs, value, onChange, className, drops, data, quiet = false, float = false }: {
  /** Floating over the page (Tasks' when-switch): a raised pill, the chosen tab filled solid in ink. */
  float?: boolean
  name: string
  tabs: readonly TabChip<T>[]
  value: T | null
  onChange: (value: T) => void
  className?: string
  /** Tabs a dragged row can be dropped on (sortable.tsx's places), by the place each one is. */
  drops?: Partial<Record<string, string>>
  /** Each tab also named as `data-<data>="<value>"`, for a page whose own words for its tabs came first (data-review-tab). */
  data?: string
  /** The page decides and sounds every press itself, the chosen tab's too (Review: pressed again, it shuts a form open over it). */
  quiet?: boolean
}): React.JSX.Element {
  // Two looks, one switch (Settings › Appearance › Page tabs): plain pills, the Journal's compact row, to start; or a
  // boxed bar with a raised pill.
  const boxed = useLive(haligtree.settings, null as Settings | null)?.tabLook === 'boxed'
  return (
    <span role="tablist" data-chips={name} data-tab-look={float ? 'float' : boxed ? 'boxed' : 'plain'} className={cn('flex w-fit shrink-0 items-center text-control', float ? 'isolate h-11 gap-1 rounded-full border border-foreground/10 bg-popover p-1 text-body shadow-[0_8px_30px_-8px_rgb(0_0_0/0.45)]' : boxed ? 'h-8 rounded-lg border border-foreground/10 bg-accent/40 p-0.5' : 'h-8 gap-0.5', className)}>
      {tabs.map((one) => (
        <Tip key={one.value} label={one.tip ?? ''}>
          <button type="button" role="tab" data-chip={one.value} {...(data ? { [`data-${data}`]: one.value } : {})} aria-selected={value === one.value}
            aria-label={one.count === undefined ? one.label : `${one.label} ${num(one.count)}`} data-row-drop={drops?.[one.value]}
            onClick={() => void (quiet ? onChange(one.value) : value !== one.value && (chime('tap'), onChange(one.value)))}
            className={cn('relative cursor-pointer whitespace-nowrap', float ? 'h-9 rounded-full px-5' : 'h-7 px-3', !float && boxed ? 'rounded-md' : 'rounded-full', ' transition-[color,transform] duration-[120ms] ease-out active:scale-[0.97]', drops?.[one.value] && DROP_LIT, value === one.value ? (float ? 'text-background' : 'text-foreground') : 'text-muted-foreground hover:text-foreground')}>
            {value === one.value && <motion.span layoutId={`${name}-tab`} className={cn('absolute inset-0 -z-10', float ? 'rounded-full bg-foreground' : boxed ? 'rounded-md border border-foreground/15 bg-background shadow-sm' : 'rounded-full bg-accent')} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            {one.label}
            {one.count !== undefined && <span data-chip-count className="ml-1.5 text-muted-foreground tabular-nums"><Rolling text={num(one.count)} /></span>}
          </button>
        </Tip>
      ))}
    </span>
  )
}
