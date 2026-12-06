import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { chime } from '@/lib/sound'

/** Folded or not, kept on this Mac by name (a Journal part someone would rather not see, the owner, 27 Nov). */
export function useFolded(name: string, shut = false): [boolean, () => void] {
  const key = `fold:${name}`
  // `shut`: folded until opened once, then as it was left.
  const [folded, setFolded] = useState(() => { try { return (localStorage.getItem(key) ?? (shut ? '1' : '0')) === '1' } catch { return shut } })
  const toggle = (): void => {
    chime('fold')
    setFolded((was) => {
      try { localStorage.setItem(key, was ? '0' : '1') } catch { /* folded for now only */ }
      return !was
    })
  }
  return [folded, toggle]
}

/** A part's title that folds it: the app's chevron before its words, turned down while open (study.tsx's "How it decides"). */
export function FoldTitle({ folded, onToggle, className = '', children }: { folded: boolean; onToggle: () => void; className?: string; children: ReactNode }): React.JSX.Element {
  return (
    <button type="button" data-fold-title aria-expanded={!folded} onClick={onToggle} className={`group/fold -ml-5 inline-flex cursor-pointer items-center gap-1 text-left ${className}`}>
      <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground opacity-0 transition-[rotate,opacity] duration-150 ease-in-out group-hover/fold:opacity-100 group-focus-visible/fold:opacity-100 motion-reduce:transition-none ${folded ? 'opacity-100' : 'rotate-90'}`} />
      {children}
    </button>
  )
}
