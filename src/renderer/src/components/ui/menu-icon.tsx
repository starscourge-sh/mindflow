import { Children, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { MENU_LINE } from '@/lib/float'
import { Cabinet } from '@/components/ui/icons'
import { TapedPrint } from '@/components/ui/taped-print'
import { CABINET, menuRule, TAPED } from './menu-icon-rules'

/**
 * A line with no drawing of its own keeps the icons' column clear, its words in line with its neighbours': a bare dot
 * there read as a broken icon (the owner, 29 Nov and 1 Dec: "Everything rated", "Footer as a strip", "Smooth scrolling").
 */
// Marked, so a line no rule knows is found wherever it is drawn: every test run lists it beside its pictures (qa/page-audit.mjs).
const Blank = ((props: { className?: string }) => <span aria-hidden data-menu-icon="missing" className={props.className} />) as unknown as LucideIcon

/** The drawing for a menu line's words (menu-icon-rules.ts), or a blank of an icon's size for words no rule knows yet. */
export function menuIcon(label: string): LucideIcon {
  const rule = menuRule(label)
  return rule === CABINET ? Cabinet : rule === TAPED ? TapedPrint : (rule ?? Blank)
}

/**
 * A menu line's children, its icon set in front: only when the line begins
 * with its words. A line that brings its own drawing (a theme's swatch, a
 * group's dot, an icon passed in) keeps it, and gets no second one. Its words
 * are cut where they run long, so a long title never widens the whole menu.
 */
export function withMenuIcon(children: ReactNode): ReactNode {
  const parts = Children.toArray(children)
  let words = ''
  let count = 0
  for (const part of parts) {
    if (typeof part !== 'string' && typeof part !== 'number') break
    words += String(part)
    count++
  }
  if (!words.trim()) return children
  const Icon = menuIcon(words)
  return [<Icon key="menu-icon" aria-hidden data-menu-icon="" className="size-3.5 shrink-0 text-muted-foreground" />, <span key="menu-words" className={MENU_LINE}>{words}</span>, ...parts.slice(count)]
}

/**
 * What ends a menu line, at its right edge: its keys, then its tick or what it holds now (Kind's “Note”). The line puts
 * it there, not whoever writes the line: a tick given bare stood against its own words (22 Dec).
 */
export const MenuEnd = ({ children }: { children: ReactNode }): React.JSX.Element => (
  <span data-menu-trail="" className="ml-auto flex shrink-0 items-center gap-2 pl-2">{children}</span>
)

/** A menu line's drawing on its own, by its words, for a menu whose lines bring their own markup (the block menu). */
export function MenuGlyph({ label, small = false }: { label: string; /** At a menu row's size, beside a line that brings a hint under its words. */ small?: boolean }): React.JSX.Element {
  const Icon = menuIcon(label)
  return <Icon aria-hidden data-menu-icon="" className={`${small ? 'size-3.5' : 'size-4'} shrink-0 text-muted-foreground`} />
}
