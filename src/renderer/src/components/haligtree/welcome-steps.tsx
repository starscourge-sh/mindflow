import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Play } from 'lucide-react'
import { EASE, glideWay } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { DEMOS, DemoLive } from './power-demos'
import { PermissionCount, PermissionRows, usePermissions } from './permissions'
import { Island } from './ui'

/**
 * The right-hand side of the welcome's own steps (welcome.tsx, Split), shown
 * rather than told: the tiles of Out of the box, each a real feature's small
 * demo (power-demos.tsx, the Powers page's own); the Permissions list, each
 * asked for in place with its state read live; and the Plan's placeholder.
 */

/**
 * What it does with nothing set up, one tile each. Book wins first (read, come
 * back, remember, find, look back), dated tasks last. `ms` is one run of its
 * demo so the next starts as it ends.
 */
const TILES: { id: string; name: string; line: string; ms: number }[] = [
  { id: 'pdfcard', name: 'Reading', line: 'Words picked in a PDF become a card for Review.', ms: 5300 },
  { id: 'feed', name: 'The Feed', line: 'Kept lines and gems come back as posts, until you are caught up.', ms: 5600 },
  { id: 'review', name: 'Review', line: 'A gem asks its question as you start to forget it.', ms: 4600 },
  { id: 'lookitup', name: '⌘K', line: 'Find a note, a quote, or look the words up.', ms: 5300 },
  { id: 'wrapped', name: 'Digest', line: 'Your month in the book, played back like a scrapbook.', ms: 4900 },
  { id: 'taskwords', name: 'Dated plans', line: 'When you need it: words become a task, day and time read from them.', ms: 6600 }
]

/**
 * The tiles, playing in turn: the one playing is ringed in gold with a line filling along its foot for as long as
 * its demo runs, then the next one plays, scrolled to if it is out of sight; never while the pointer is on them, so
 * none is scrolled out from under a person reading it. A click plays a tile from its start.
 * The first waits for the step's words to be read; until then, and still (Motion off, Reduce motion), none plays and
 * each holds its last step, which shows what it gives you.
 */
export function Tiles({ still, wait }: { still: boolean; /** How long the step's words are read before the first tile plays: nothing moves while they are. */ wait: number }): React.JSX.Element {
  const [on, setOn] = useState(-1)
  useEffect(() => {
    if (still) return
    const timer = setTimeout(() => setOn(0), wait)
    return () => clearTimeout(timer)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Each start of a tile counted, so a click on the one playing plays it again from its start.
  const [round, setRound] = useState(0)
  // The round each tile last started on: its demo is drawn afresh only as it starts, so one that stops settles in place, gliding to its last step.
  const started = useRef<Record<number, number>>({})
  const grid = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (on < 0 || over) return
    // Still, a tile plays only when clicked, and only once.
    const timer = setTimeout(() => (setOn(still ? -1 : (on + 1) % TILES.length), setRound((n) => n + 1)), TILES[on].ms)
    // Out of sight in a short window: brought into view, gliding (at once with Reduce motion).
    grid.current?.querySelector<HTMLElement>(`[data-tile="${TILES[on].id}"]`)?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : glideWay() })
    return () => clearTimeout(timer)
  }, [on, round, still, over])
  return (
    <div ref={grid} data-tiles onPointerMove={() => setOver(true)} onPointerLeave={() => setOver(false)} className="mf-more -m-1 grid max-h-[calc(100%+0.5rem)] w-[calc(100%+0.5rem)] auto-rows-max grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-3 overflow-y-auto overscroll-contain p-1">
      {TILES.map((tile, i) => {
        const Demo = DEMOS[tile.id]
        const live = i === on
        if (live) started.current[i] = round
        return (
          <button key={tile.id} type="button" data-tile={tile.id} data-playing={live || undefined} aria-label={`${tile.name}: ${tile.line}${live ? ' Playing.' : ' Play it.'}`}
            // A click leaves the keys where they were: ↵ after it still means Continue, not this tile again.
            onMouseDown={(event) => event.preventDefault()} onClick={() => (chime('tap'), setOn(i), setRound((n) => n + 1))}
            className={`group relative flex flex-col overflow-hidden rounded-lg border bg-popover text-left text-popover-foreground shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_10%,transparent)] transition-[border-color,box-shadow] duration-300 ease-(--mf-ease) hover:shadow-(--mf-panel-shadow) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${live ? 'border-[color-mix(in_oklab,var(--primary)_55%,transparent)]' : 'border-foreground/10 hover:border-foreground/20'}`}>
            {/* The demo's stage: one height for all six, so none moves the tile as it plays, lower in a lower window (all six stay in
                sight at 800px) but never too low for a demo to stand whole: left to give way to the rows, it cut “Forgot” and
                “Got it” in half (22 Dec). */}
            {/* Played again from its start: the run under way fades out as the new one fades in, in the same place, never a cut. */}
            <span aria-hidden className="pointer-events-none grid h-[clamp(7.0625rem,15dvh,9.5rem)] shrink-0 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--foreground)_3%,var(--popover))] px-3">
              <AnimatePresence initial={false}>
                <motion.span key={started.current[i] ?? -1} className="flex w-full justify-center [grid-area:1/1]"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}>
                  <DemoLive.Provider value={live}>{Demo && <Demo live={live} />}</DemoLive.Provider>
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="flex items-start gap-2 px-3 pt-2.5 pb-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[0.9375rem] leading-snug font-semibold text-foreground">{tile.name}</span>
                <span className="text-[0.875rem] leading-snug text-pretty text-(--mf-wl-body)">{tile.line}</span>
              </span>
              {/* Play, on a tile waiting its turn; gone while it plays, the line along its foot saying so instead. */}
              <motion.span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground group-hover:text-foreground"
                initial={false} animate={{ opacity: live ? 0 : 1, scale: live ? 0.8 : 1 }} transition={{ duration: 0.2, ease: EASE }}>
                <Play className="size-3 translate-x-px" fill="currentColor" />
              </motion.span>
            </span>
            <AnimatePresence>
              {live && (
                <motion.span key={round} aria-hidden data-tile-progress className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-primary"
                  initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} exit={{ opacity: 0, transition: { duration: 0.2, ease: [0.42, 0, 0.58, 1] as const } }} transition={{ duration: tile.ms / 1000, ease: 'easeInOut' }} />
              )}
            </AnimatePresence>
          </button>
        )
      })}
    </div>
  )
}

/** What macOS must allow, a row each (permissions.tsx, the same rows as Settings' Permissions island), with how many are given. */
export function Grants(): React.JSX.Element {
  const { stands, grant, reopen } = usePermissions()
  return (
    // Its own heading row carries the count, so the count belongs to the list rather than floating over its corner; the
    // list scrolls inside a short window, its heading's top level with the step's tag.
    <div data-grants className="mf-more max-h-full w-full max-w-[44rem] overflow-y-auto overscroll-contain">
      <Island title="Each one is optional" actions={<PermissionCount stands={stands} />}>
        <PermissionRows stands={stands} grant={grant} reopen={reopen} />
      </Island>
    </div>
  )
}
