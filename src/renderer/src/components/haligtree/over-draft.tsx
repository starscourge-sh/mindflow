import { chime } from '@/lib/sound'
import { clock } from '@/lib/clock'
import { haligtree, type Overrun } from '@/lib/haligtree'
import { howLong } from '../../../../main/dates'
import { toast } from './ui'

/**
 * Time's up and you kept going (main/overrun.ts): the active minutes past a
 * session's end, not counted yet. A dashed bar where its sessions are shown
 * (the task's Sessions, Today by the hour), with the pill's two answers on it,
 * each with Undo. Left alone past the day's turn, it is left out.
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

/**
 * The dashed bar of a draft: what it is, from when to when, and its two answers in sight. The minutes away inside
 * that stretch are said, so the numbers add up ("14:11 to 14:35" is 24 minutes; 23 counted, one away), and the way
 * to count it is on the bar itself, not behind a click nobody knew to make (13 Dec, read in a test's frames).
 */
export function OverDraft({ session, className = '' }: { session: { id: string; endedAt: string | null } & Overrun; className?: string }): React.JSX.Element | null {
  if (session.overState !== 'draft' || !session.overMs || !session.endedAt) return null
  const minutes = howLong(overMinutes(session.overMs))
  const to = session.overTo ?? session.endedAt
  const away = Math.round((Date.parse(to) - Date.parse(session.endedAt)) / 60_000) - overMinutes(session.overMs)
  const span = `${clock(session.endedAt)} to ${clock(to)}${away >= 1 ? `, not counting ${howLong(away)} away from the Mac` : ''}`
  return (
    <div data-over-draft={session.id}
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-dashed border-[color-mix(in_oklab,var(--tt-brand-color-400)_55%,var(--border))] py-1 pr-1 pl-2.5 text-sm ${className}`}>
      {/* Its name never gives way to its times: in a narrow panel the times, then the answers, go to a line of their own. */}
      <span className="font-medium text-foreground">Kept going {minutes} past time</span>
      <span data-over-span className="text-xs text-muted-foreground tabular-nums">{span}</span>
      <span className="ml-auto flex items-center gap-1">
        <button type="button" data-over-leave onClick={() => void chooseOver(session.id, session.overMs!, 'left')}
          className="flex h-7 items-center rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          Leave it out
        </button>
        <button type="button" data-over-count onClick={() => void chooseOver(session.id, session.overMs!, 'counted')}
          className="flex h-7 items-center rounded-full bg-[var(--tt-brand-color-400)] px-3 text-xs font-semibold mf-on-accent transition-[filter] hover:brightness-110">
          Count {minutes}
        </button>
      </span>
    </div>
  )
}
