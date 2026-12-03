import { useState } from 'react'
import { chime } from '@/lib/sound'
import { clock } from '@/lib/clock'
import { haligtree, type Overrun } from '@/lib/haligtree'
import { howLong } from '../../../../main/dates'
import { Tip, toast } from './ui'

/**
 * Time's up and you kept going (main/overrun.ts): the active minutes past a
 * session's end, not counted yet. A dashed bar where its sessions are shown
 * (the task's Sessions, Today by the hour); a click offers the pill's two
 * answers, each with Undo. Left alone past the day's turn, it is left out.
 */

/** The overrun in whole minutes, at least one. */
export const overMinutes = (ms: number): number => Math.max(1, Math.round(ms / 60_000))

/** Count it or leave it out, with Undo back to the draft. */
export const chooseOver = (id: string, ms: number, state: 'counted' | 'left'): Promise<void> =>
  haligtree.chooseOver(id, state).then((was) => {
    if (!was) return void chime('nope')
    chime(state === 'counted' ? 'resolve' : 'away')
    toast(state === 'counted' ? `${howLong(overMinutes(ms))} past time counted` : 'Left out, not counted', () =>
      void haligtree.chooseOver(id, was).then((back) => chime(back ? 'undo' : 'nope')))
  })

/** The dashed bar of a draft: what it is, from when to when, and, opened, the two answers. */
export function OverDraft({ session, className = '' }: { session: { id: string; endedAt: string | null } & Overrun; className?: string }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  if (session.overState !== 'draft' || !session.overMs || !session.endedAt) return null
  const minutes = howLong(overMinutes(session.overMs))
  const span = `${clock(session.endedAt)} to ${clock(session.overTo ?? session.endedAt)}`
  return (
    <div data-over-draft={session.id} data-open={open || undefined}
      className={`rounded-md border border-dashed border-[color-mix(in_oklab,var(--tt-brand-color-400)_55%,var(--border))] ${className}`}>
      <Tip label={open ? '' : 'Count it, or leave it out'}>
        <button type="button" aria-expanded={open} onClick={() => (chime(open ? 'fold' : 'tap'), setOpen(!open))}
          className="flex w-full flex-wrap items-baseline gap-x-2 px-2.5 py-1.5 text-left text-sm">
          {/* Its name never gives way to its times: in a narrow panel the times go to a line of their own. */}
          <span className="font-medium text-foreground">Kept going {minutes} past time</span>
          <span className="text-xs text-muted-foreground tabular-nums">{span} · not counted yet</span>
        </button>
      </Tip>
      {open && (
        <div className="flex items-center justify-end gap-1 px-1.5 pb-1.5">
          <button type="button" data-over-leave onClick={() => void chooseOver(session.id, session.overMs!, 'left')}
            className="flex h-7 items-center rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Leave it out
          </button>
          <button type="button" data-over-count onClick={() => void chooseOver(session.id, session.overMs!, 'counted')}
            className="flex h-7 items-center rounded-full bg-[var(--tt-brand-color-400)] px-3 text-xs font-semibold mf-on-accent transition-[filter] hover:brightness-110">
            Count {minutes}
          </button>
        </div>
      )}
    </div>
  )
}
