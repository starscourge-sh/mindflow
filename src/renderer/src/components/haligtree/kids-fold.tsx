import { useLayoutEffect, useRef, type RefObject } from 'react'
import { EASING } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { useKidFolds } from '@/lib/tasks'
import { openRows, shutRows } from '@/lib/row-folds'
import { ChevronRight } from 'lucide-react'
import { ListTodo as ListChecks } from '@/components/ui/icons'
import { num } from '../../../../main/dates'
import { Rolling, Tip } from './ui'

/**
 * A task's subtasks, counted ("1/3"): the count is their fold, its chevron turning, on every list that draws them under
 * their task (Tasks, the Week's page, a day to come, Home, quick capture, the Today sticky). In a row that is a button
 * itself it is no button of its own (a button in a button loses its clicks); on a sticky, where it stands alone, it is.
 */
export function KidsFold({ id, kids, open, onTurn, everyone = false, small = false }: {
  id: string
  kids: { done: number; all: number }
  open: boolean
  onTurn: (event: React.MouseEvent) => void
  /** An ⌥-click here turns every task's at once, as Finder's on a disclosure does. */
  everyone?: boolean
  /** On a sticky: the count and its chevron alone. */
  small?: boolean
}): React.JSX.Element {
  const Box = (small ? 'button' : 'span') as 'span'
  const turns = open ? 'Fold its subtasks' : 'Show its subtasks'
  return (
    // The count and its chevron say what it is. Its tip, over the task's own name, said the same again and hid the name:
    // now only the ⌥-click has words, beside it.
    <Tip side="right" label={everyone ? `${turns}. ⌥-click for every task’s` : ''}>
      {/* Its marks go on its card when it is carried (sortable.tsx marksOf), drawn folded. */}
      <Box role="button" tabIndex={small ? 0 : -1} data-kids-fold={id} data-carry-mark="" data-own-alt={everyone ? '' : undefined} aria-expanded={open} aria-label={`${turns}, ${num(kids.done)} of ${num(kids.all)} done`}
        onClick={(event) => (event.stopPropagation(), event.preventDefault(), onTurn(event))}
        className={`flex shrink-0 cursor-pointer items-center rounded tabular-nums hover:text-foreground ${small ? 'gap-0.5 px-0.5 pt-px text-xs text-muted-foreground' : '-mx-1 gap-1 px-1 hover:bg-accent'}`}>
        {!small && <ListChecks className="size-3" />}<Rolling text={`${num(kids.done)}/${num(kids.all)}`} />
        <ChevronRight aria-hidden className={`size-3 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} style={{ transitionTimingFunction: EASING }} />
      </Box>
    </Tip>
  )
}

/** The same count where a card or a chip has no room for its subtasks under it: said, never pressed. */
export function KidsCount({ id, kids, bare = false }: { id: string; kids?: { done: number; all: number }; /** The numbers alone, on a chip a line tall. */ bare?: boolean }): React.JSX.Element | null {
  if (!kids?.all) return null
  return <span data-kids-count={id} className={`flex shrink-0 items-center gap-1 tabular-nums ${bare ? 'text-xs text-muted-foreground' : ''}`}>{!bare && <ListChecks className="size-3" />}{num(kids.done)}/{num(kids.all)}</span>
}

/**
 * Subtasks folded open or shut under their task in the list `box`, gliding as Tasks' do (lib/row-folds.ts): opened, they
 * are drawn and open out from nothing; shut, their places close first, and then they go. Each row stands in a place of
 * its own (`data-index`) and says whose it is (`data-twig-of`).
 */
export function useKidsTurn(box: RefObject<HTMLElement | null>): (id: string, open: boolean) => void {
  const [, setFolds] = useKidFolds()
  const opening = useRef<string | null>(null)
  const rowsOf = (id: string): HTMLElement[] => [...(box.current?.querySelectorAll<HTMLElement>(`[data-twig-of="${CSS.escape(id)}"]`) ?? [])]
  useLayoutEffect(() => {
    if (!opening.current) return
    openRows(rowsOf(opening.current))
    opening.current = null
  })
  return (id, open) => {
    chime(open ? 'slide' : 'fold')
    const turn = (): void => setFolds((all) => new Map(all).set(id, open))
    if (!open) return shutRows(rowsOf(id), turn)
    opening.current = id
    turn()
  }
}
