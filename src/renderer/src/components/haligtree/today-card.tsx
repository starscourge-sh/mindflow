import { useLayoutEffect, useRef } from 'react'
import { ListChecks, Pin } from 'lucide-react'

import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { SANDBOX } from '@/lib/sandbox'
import { useAppearance } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { SandboxStamp } from '@/components/haligtree/sandbox'
import { num } from '../../../../main/dates'
import { Rolling } from './ui'
import { ProgressBar } from './progress-bar'
import { StickyCelebration } from './celebrate'
import { CARD, Controls } from './goal-beacon'
import { DRAG, STILL } from './sticky-note'
import { TodayLate, TodayRows, openToday, useTodayList } from './today-list'

/** How short and how tall Today stands open in the strip: a goal's card is 396. */
export const TODAY_TALL = { least: 232, most: 460 }

/**
 * Today's tasks open out of the strip at the screen's edge, in a goal's own card: its head, the one large number (tasks
 * left, as its ring says), the fine bar of what is done, then the list itself, each task ticked where it stands (the
 * owner, 23 Dec: "shoulldnt the tasks be made to be more native like the way you did goals here. we can still have
 * stickies for when i want to keep them on screen"). “Keep on screen” is that sticky: the yellow note, beside the strip.
 *
 * `onTall`: how tall it needs to be, said once, as its rows arrive. It then keeps that height until it is folded, so
 * folding a task's subtasks or adding one never slides the list from under the pointer: past it, the list scrolls.
 */
export function TodayCard({ onTall }: { onTall: (tall: number) => void }): React.JSX.Element {
  useAppearance()
  const list = useTodayList()
  const { loaded, todos, finished, left } = list
  const card = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const settled = useRef(false)
  useLayoutEffect(() => {
    if (!loaded || settled.current || !card.current || !scroller.current || !words.current) return
    settled.current = true
    // All but the list as it now stands, and the whole of the list.
    const needs = card.current.clientHeight - scroller.current.clientHeight + words.current.offsetHeight
    onTall(Math.round(Math.min(TODAY_TALL.most, Math.max(TODAY_TALL.least, needs))))
  }, [loaded, onTall])
  return (
    <div ref={card} data-today-card data-flat={wornStyle() === 'paper' ? '' : undefined} style={DRAG} className={CARD}>
      <span data-card-head className="flex min-w-0 items-start gap-2">
        <ListChecks aria-hidden className="mt-[0.2rem] size-4 shrink-0" style={{ color: 'var(--tt-color-text-green)' }} />
        <span data-card-title className="min-w-0 flex-1 text-body font-medium text-foreground">Today</span>
        <Controls openLabel="Open Today" onOpen={openToday} />
      </span>
      {todos.length > 0 && (
        <span className="flex flex-col gap-2.5">
          <span className="flex items-baseline gap-2">
            <span data-today-left className="font-heading text-[2.25rem] leading-none font-semibold tabular-nums">{left ? <Rolling text={num(left)} /> : 'All done'}</span>
            {left > 0 && <span className="text-control text-muted-foreground">{left === 1 ? 'task left' : 'tasks left'}</span>}
            {finished > 0 && left > 0 && <span data-today-done className="ml-auto text-xs text-muted-foreground tabular-nums"><Rolling text={`${num(finished)} done`} by="word" /></span>}
          </span>
          <ProgressBar value={finished / todos.length} label="Today's tasks done" thick={3} silent />
        </span>
      )}
      {/* Its side room holds the dot of a running session and a pressed circle's ring; its edges fade while there is more past them. */}
      <div ref={scroller} style={STILL} className="mf-more -mx-3 min-h-0 flex-1 overflow-y-auto px-3 [scrollbar-width:none]">
        <div ref={words}><TodayRows list={list} /></div>
      </div>
      <span className="flex min-w-0 items-center justify-between gap-2" style={STILL}>
        <Button variant="outline" size="sm" data-today-keep className="h-7 cursor-pointer px-3" onClick={() => (chime('stick'), window.api.pinSticky(true))}>
          <Pin className="size-3.5" />Keep on screen
        </Button>
        <TodayLate list={list} />
      </span>
      {/* The practice book's stamp, in a goal's own place for it. */}
      {SANDBOX && <span className="-mt-1 flex self-start"><SandboxStamp inline /></span>}
      {/* Framed inside the glass, its corners following the glass's own (26, less the 8 between them). */}
      {list.cheer && <div className="pointer-events-none absolute inset-2 z-20 rounded-[18px]"><StickyCelebration moment={list.cheer} onDone={list.cheered} /></div>}
    </div>
  )
}
