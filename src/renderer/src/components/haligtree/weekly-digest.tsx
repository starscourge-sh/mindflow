import { useEffect, useState } from 'react'
import { eveningAt } from '@/lib/sun'
import { useReading } from '@/lib/reads-in'
import { ChevronRight, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { useLive, haligtree, type Settings } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { dayjs, dayKey, num, plural } from '../../../../main/dates'
import { openCloseWeek, weekDue } from './close-week'
import { Rolling, Tip } from './ui'
import { openWrap, useWrapReady, worthWrapping } from './wrap-story'

/**
 * The weekly digest, on Home on Sundays: the seven days to now as four
 * numbers (caught, kept, reviewed, finished) and the week's page a click
 * away. Put away until next Sunday with its ×. Nothing is sent anywhere.
 */
type Week = { caught: number; kept: number; reviewed: number; finished: number; /** Of those kept, the pages. */ pages?: number; /** Of those kept, the ones lifted out of notes in one go (main's digest): said apart. */ lifted?: { passages: number; notes: number } }
type Label = 'caught' | 'kept' | 'reviewed' | 'finished'
const AWAY ='weekly-digest:away'

/**
 * What moved most against the week before, said plainly: "12 finished, up from 4 the week before". Only against a
 * figure the week before had: "60 finished, 60 more than the week before" said nothing when that week had none (the
 * owner, 29 Nov). Nothing to set it against, no line.
 */
function weekChange(week: Week, last: Week | null): string | null {
  if (!last) return null
  const labels: Label[] =['finished', 'reviewed', 'kept', 'caught']
  const moved = labels.filter((label) => last[label] > 0 && week[label] > 0).map((label) => ({ label, now: week[label], was: last[label], by: week[label] - last[label] })).sort((a, b) => Math.abs(b.by) / b.was - Math.abs(a.by) / a.was)[0]
  if (!moved) return null
  if (!moved.by) return 'Much the same as the week before.'
  return `${num(moved.now)} ${moved.label}, ${moved.by > 0 ? 'up' : 'down'} from ${num(moved.was)} the week before.`
}

export function WeeklyDigest({ onView, force = false }: { onView: (id: string) => void; force?: boolean }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const read = useLive(() => window.api.haligtree<Week>('digest:week'), null as Week | null)
  // What was lifted in one go is not a week of keeping: out of "kept", said on its own line.
  const lifted = read?.lifted?.passages ? read.lifted : null
  const week = read && lifted ? { ...read, kept: read.kept - lifted.passages } : read
  // Its wrap on Home's cover until seen (wrap-story.tsx WrapArrival); seen, a line here opens it again.
  const ready = useWrapReady()
  const last = useLive(() => window.api.haligtree<Week>('digest:last'), null as Week | null)
  useReading(!settings || !week || !last)
  const wrapId = `week:${dayKey(dayjs().startOf('week'))}`
  // Asked once for this week's figures, never on every save: it reads what the whole story reads.
  const [worth, setWorth] = useState(false)
  const shows = !!week && week.caught + week.kept + week.reviewed + week.finished > 0
  useEffect(() => {
    if (!shows) return
    let live = true
    void worthWrapping(wrapId).then((yes) => live && setWorth(yes))
    return () => void (live = false)
  }, [wrapId, shows, week?.caught, week?.kept, week?.reviewed, week?.finished])
  // Closed this week: the offer to close it goes.
  const [, heard] = useState(0)
  useEffect(() => {
    const again = (): void => heard((n) => n + 1)
    window.addEventListener('haligtree:week-closed', again)
    return () => window.removeEventListener('haligtree:week-closed', again)
  }, [])
  const [away, setAway] = useState(() => {
    try {
      return localStorage.getItem(AWAY) === dayKey()
    } catch {
      return false
    }
  })
  const sunday = new Date().getDay() === 0
  // A week with nothing in it has nothing to say: a new book's first Sunday showed four zeros, "Much the same as the week before."
  const empty = week && !lifted && week.caught + week.kept + week.reviewed + week.finished === 0
  if (!settings || settings.weeklyDigest === false || !week || away || !(sunday || force) || (empty && !force)) return null
  const hide = (): void => {
    chime('fold')
    setAway(true)
    try {
      localStorage.setItem(AWAY, dayKey())
    } catch {
      // Back on the next look, then.
    }
  }
  // Only the figures that are not nought: a row of zeros says nothing (the user, 22 Nov: "0 caught · 1 kept · 0 reviewed · 0 finished").
  const parts = ([['caught', week.caught], ['kept', week.kept], ['reviewed', week.reviewed], ['finished', week.finished]] as [Label, number][]).filter(([, n]) => n > 0)
  // One figure alone is a sentence, not a tile: "1 page kept this week".
  const pages = week.pages ?? 0
  const keptSaid = (): string => (pages === week.kept ? plural(pages, 'page') : pages ? `${plural(week.kept - pages, 'gem')} and ${plural(pages, 'page')}` : plural(week.kept, 'gem')) + ' kept'
  const said: Record<Label, () => string> = {
    caught: () => `${plural(week.caught, 'thing')} caught`, kept: keptSaid,
    reviewed: () => `${plural(week.reviewed, 'card')} reviewed`, finished: () => `${plural(week.finished, 'task')} finished`
  }
  const one = parts.length === 1 ? `${said[parts[0][0]]()} this week.` : parts.length === 0 && lifted ? `${plural(lifted.passages, 'passage')} kept from ${plural(lifted.notes, 'saved link')}, in one go.` : null
  const change = !one ? weekChange(week, last) : null
  return (
    <section data-weekly-digest aria-label="Your week" className="rounded-xl border bg-background p-4">
      <div className="mb-3 flex items-center gap-2">
        {/* Its name opens the week's page: no ghost buttons beside it, the same weight as its × (the owner, 29 Nov). */}
        <Tip label="Open the week's page"><button type="button" data-digest-week onClick={() => (chime('season'), onView('weekpage'))} className="cursor-pointer font-heading text-heading font-semibold text-foreground decoration-foreground/30 underline-offset-4 hover:underline">Your week</button></Tip>
        <span className="text-meta text-muted-foreground">Monday to today</span>
        <span className="flex-1" />
        {/* Sunday evening: the week's own ending, as the evening has Close the day. */}
        {weekDue(eveningAt(settings)) && <Button size="sm" className="h-7 px-2.5 text-control" onClick={openCloseWeek}>Close the week</Button>}
        <button type="button" aria-label="Put this away" onClick={hide} className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground">
          <X className="size-3.5" />
        </button>
      </div>
      {one ? (
        <p data-digest-line className="font-heading text-lead font-semibold text-foreground">{one}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 @[30rem]/page:grid-cols-4">
          {parts.map(([label, n]) => (
            <p key={label} data-digest={label} className="flex flex-col">
              <span className="font-heading text-[1.75rem] leading-none font-semibold text-foreground tabular-nums">{/* Written as the page paints; a figure rolls only when it changes in front of you (lib/motion.ts, rule 3). */}<Rolling text={num(n)} /></span>
              <span className="mt-1 text-control text-muted-foreground">{label}</span>
            </p>
          ))}
        </div>
      )}
      {/* The change against last week, unless the one line already says the week's only figure. */}
      {change && <p data-digest-change className="mt-3 text-body font-medium text-foreground">{change}</p>}
      {lifted && parts.length > 0 && <p data-digest-lifted className="mt-2 text-body text-foreground/85">And {plural(lifted.passages, 'passage')} kept from {plural(lifted.notes, 'saved link')}, in one go.</p>}
      {/* Seen (or put aside) on Home's cover: one small line to open it again. Offered only when the week has a story (wrap-story.tsx `enough`). */}
      {worth && ready?.id !== wrapId && (
        <button type="button" data-digest-wrap onClick={() => (chime('open'), openWrap(wrapId))}
          className="mt-3 flex cursor-pointer items-center gap-1.5 text-control font-medium text-foreground decoration-foreground/30 underline-offset-4 hover:underline">
          Your week, wrapped<ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />
        </button>
      )}
    </section>
  )
}
