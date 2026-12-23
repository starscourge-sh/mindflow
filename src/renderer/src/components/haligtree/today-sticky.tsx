import { useEffect, useRef, type CSSProperties } from 'react'

import '@/assets/styles/_variables.scss'
import './sticky-note.scss'
import { chime } from '@/lib/sound'
import { useStickyDo } from '@/lib/sticky-do'
import { todaySaid } from '@/lib/tasks'
import { useAppearance } from '@/lib/haligtree'
import { Rolling } from './ui'
import { StickyCelebration } from './celebrate'
import { SandboxStamp } from '@/components/haligtree/sandbox'
import { Frost } from './frost'
import { Tape } from './tape'
import { Grabber } from './grabber'
import { CARD, CardControls, DRAG, Grip, PAPER, STILL, StickyHead, tiltOf, useStickyMotion } from './sticky-note'
import { TodayLate, TodayRows, openToday, useTodayList } from './today-list'
import { useRingWords } from './ring-words'

/**
 * Today's tasks as one sticky on the desktop, for keeping them on screen: what is due today or late,
 * live, each tickable where it is. A tick strikes it through by hand and it
 * stays, so the count reads "2/5"; the done ones fade out when the day ends.
 * A task added for today joins on its own. All ticked, it is celebrated as a
 * sticky's list is. The same paper, tape and rules as any sticky. Its list is
 * today-list.tsx's, as the strip's own card of it is (today-card.tsx).
 */
export function TodaySticky(): React.JSX.Element {
  useAppearance()
  const list = useTodayList()
  const { loaded, todos, finished, left, allDone } = list
  const card = useRef<HTMLDivElement>(null)
  const tilt = tiltOf('today', Number(new URLSearchParams(location.search).get('nth')) || 0)
  useStickyMotion(card, tilt)
  // Its right-click menu's own lines: open Today as its ↗ does, and take it down as ⌘W does: peeled off at once, and the
  // window in sight offers "Put it back".
  useStickyDo({
    open: () => (chime('open'), window.api.openSticky('view', 'today', 'Today', false)),
    down: () => (chime('unstick'), window.api.takeDownSticky('Today'))
  })
  // A see-through window: only the card is drawn.
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    document.body.dataset.sticky = 'paper'
  }, [])
  // In the notch: its ring of ticks with the open tasks counted in its middle; its pill says the
  // card's own count beside its name ("6 open · 1 done", lib/tasks.ts todaySaid). Said by this window alone, folded or not.
  useRingWords(!loaded ? null : { words: 'Today', number: String(left), said: !todos.length ? 'Nothing due' : todaySaid(left, finished), ring: { gone: todos.length ? finished / todos.length : 0, ink: 'var(--tt-color-text-green)' } })

  return (
    <div data-clear className="h-screen p-[1.1765rem]">
      <div ref={card} className={CARD}
        style={{ ...DRAG, '--tilt': `${tilt}deg`, ...PAPER } as unknown as CSSProperties}>
        <Frost tint="--mf-paper-tint" lift />
        <SandboxStamp />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20"><Tape /></div>
        <Grabber label="Move this sticky" />
        <StickyHead title="Today"
          count={todos.length > 0 && (
            <span role="img" className="text-xs whitespace-nowrap tabular-nums" style={{ color: allDone ? 'var(--tt-color-text-green)' : 'var(--muted-foreground)' }} aria-label={todaySaid(left, finished)}>
              <Rolling text={todaySaid(left, finished)} by="word" />
            </span>
          )}
          controls={<CardControls openLabel="Open Today" onOpen={openToday} />} />
        <div style={STILL} onScroll={(event) => event.currentTarget.toggleAttribute('data-scrolled', event.currentTarget.scrollTop > 0)}
          className="sticky-text min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-6 [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.75rem),transparent)]">
          <TodayRows list={list} />
          <TodayLate list={list} className="mt-1.5" />
        </div>
        {/* Its size, from the corner: shown on hover. */}
        <Grip />
        {list.cheer && <StickyCelebration moment={list.cheer} onDone={list.cheered} />}
      </div>
    </div>
  )
}
