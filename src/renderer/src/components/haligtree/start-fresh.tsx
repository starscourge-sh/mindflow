import { useEffect, useState } from 'react'
import { call, forgetSaid, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Button } from '@/components/ui/button'
import { HoldButton } from './hold-button'
import { Chips } from './display'
import { Setting } from './settings-view'
import { Grows, news, refuse, toast, whyFailed } from './ui'
import { dayMonth, dayjs, num, plural } from '../../../../main/dates'
import type { Plan, Result } from '../../../../main/start-fresh'

/** The Archive page, from the notice's "Show me": where everything archived waits to be brought back. */
const showArchive = (): void => window.api.openInHome('view', 'archived')

/**
 * Start fresh, in Settings › Your book: what it would do, each kind with its count read from the book now, under
 * the row as it unfolds; a hold, never a click; then one notice of what was done. Main does the work (start-fresh.ts).
 */
export function StartFresh({ point }: { /** Asked for from ⌘K: unfolded. */ point?: number }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [running, setRunning] = useState(false)
  // The Inbox's captures from before a day go too, into one dated folder in Archived (main's putaway:before); '' keeps them.
  const befores = [1, 3, 12].map((months) => dayjs().subtract(months, 'month').format('YYYY-MM-DD'))
  const [before, setBefore] = useState('')
  const unfold = (): void => {
    chime('open')
    setOpen(true)
    void call<Plan>('fresh:plan').then(setPlan)
  }
  useEffect(() => void (point && unfold()), [point]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (): Promise<void> => {
    setRunning(true)
    // A failure inside the run (the book refusing a change) rolls every change back: said with its own words, never silent.
    const done = await call<Result>('fresh:run').catch((error: unknown) => ({ done: false as const, why: `Start fresh stopped: ${String((error as Error)?.message ?? error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}` })).finally(() => setRunning(false))
    if (!done.done) return refuse(`${done.why}. Your book was left as it was.`)
    const inbox = before ? await call<{ moved: number }>('putaway:before', before).catch(() => ({ moved: 0 })) : { moved: 0 }
    // No page opens on what it said before: Home drew the notes just put away for a moment.
    forgetSaid()
    chime('anew')
    // The open tabs (home.tsx) and the digests told of the old book (wrap-story.tsx) go, and a milestone still up with them.
    window.dispatchEvent(new Event('haligtree:fresh'))
    window.dispatchEvent(new Event('haligtree:uncelebrate'))
    setOpen(false)
    setPlan(null)
    news(`Started fresh: ${plural(done.away, 'thing')} put away${inbox.moved ? `, and ${plural(inbox.moved, 'capture')} from the Inbox` : ''}, ${plural(done.gone, 'record')} of reading places and stats deleted. A whole copy is in “${done.backup.split('/').pop()}” in your backup folder.`, undefined, 'success', { label: 'Open Archive', key: 'V', run: showArchive })
  }
  // The Journal and the rest that no page lists while it is away: said here, where it was put away, with the way back.
  const waiting = useLive(() => call<{ n: number; at: string | null }>('fresh:rows'), { n: 0, at: null }, [], ['item'])
  const bringBack = async (): Promise<void> => {
    const { came } = await call<{ came: string[] }>('fresh:rows-back')
    if (!came.length) return
    chime('noted')
    toast(`Back where they were: ${came.length === 1 ? 'the one' : `all ${num(came.length)}`}, in your Journal, Calendar, People and Sources`, () => void call('fresh:rows-again', came))
  }
  const list = (lines: Plan['away']): React.JSX.Element => (
    <ul className="mt-2 grid gap-1.5">
      {lines.map((one) => (
        <li key={one.key} data-fresh-line={one.key} data-n={one.n} className="flex items-baseline gap-2 text-body text-foreground">
          <span className="min-w-14 text-right font-medium tabular-nums">{num(one.n)}</span>
          <span>{one.words}</span>
        </li>
      ))}
    </ul>
  )
  return (
    <Setting title="Archive almost everything" anchor="start-fresh" note="All at once, then bring back only what you choose: from the Archive page, your highlights and the passages kept from them too; from here, the Journal, the Calendar’s own events and milestones. **Deleted for good:** your place in each book, PDFs with no note and no highlight, and every stat. A whole copy is made first."
      more="Every folder, page, gem, deck and project is archived where it is, open tasks wait in their archived projects, those in none in one called “From before”, goals with a day go on ice, and the Journal, the Calendar’s own events, milestones and the pages of people with nothing left in sight are put away, to bring back from here. Highlights wait in Archive under their book, and come back where they stood in it, with the passages kept from them. Apple Calendar is left as it is. The Inbox stays as it is, or its captures from before a day you pick go into one dated folder in Archived. A whole copy of the book is made first."
      keywords="start fresh over clean slate reset archive put away bring back own obsidian test pdf highlights passages stats"
      below={<>
        {waiting.n > 0 && (
          <div data-fresh-rows={waiting.n} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3 text-body text-foreground">
            <span><strong className="font-semibold">Still put away:</strong> {plural(waiting.n, 'Journal page, event, milestone or other thing', 'Journal pages, events, milestones and other things')} from before {dayMonth(waiting.at!)}.</span>
            <Button variant="outline" size="sm" data-fresh-rows-back="" onClick={() => void bringBack().catch((error) => refuse(`Not brought back: ${whyFailed(error)}`))}>{waiting.n === 1 ? 'Bring it back' : 'Bring them back'}</Button>
          </div>
        )}
        {open && (
        <Grows inner="pt-3" data-fresh-plan="">
          {!plan ? <p className="text-body text-muted-foreground">Counting what is in your book…</p> : (
            <div className="grid gap-4 rounded-[6px] bg-accent/40 p-4">
              <section data-fresh-group="away">
                <p className="text-body text-foreground"><strong className="font-semibold">Put away.</strong> Nothing deleted: it all waits out of sight until you bring it back. Open tasks wait in their projects, under Projects’ “Archived”; goals under “On ice”; notes, gems and cards in the Archive; the Journal and the rest come back from here.</p>
                {plan.away.length ? list(plan.away) : <p className="mt-2 text-body text-foreground">Nothing to archive.</p>}
                <div data-fresh-inbox className="mt-2 flex flex-wrap items-center gap-2 text-body text-foreground">
                  <span>Captures in the Inbox:</span>
                  <Chips options={[{ id: '', label: 'Stay' }, ...befores.map((id) => ({ id, label: `Before ${dayjs(id).format(dayjs(id).year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY')}` }))]} on={(id) => id === before} pick={setBefore} />
                </div>
              </section>
              <section data-fresh-group="gone">
                <p className="text-body text-foreground"><strong className="font-semibold">Deleted for good.</strong> Your place in each book, PDFs with no note and no highlight, and every stat.</p>
                {plan.gone.length ? list(plan.gone) : <p className="mt-2 text-body text-foreground">Nothing to delete.</p>}
                {plan.stay > 0 && <p className="mt-2 text-body text-foreground">{plural(plan.stay, 'PDF')} {plan.stay === 1 ? 'stays' : 'stay'}: {plan.stay === 1 ? 'a note of yours holds it, or you highlighted in it' : 'a note of yours holds each, or you highlighted in it'}. Only your place in {plan.stay === 1 ? 'it' : 'them'} goes.</p>}
              </section>
              <p data-fresh-backup className="text-body text-foreground"><strong className="font-semibold">A whole copy first,</strong> as “{plan.backup.split('/').pop()}” in your backup folder. If it can’t be made, nothing changes.</p>
              <div className="flex items-center gap-2">
                <HoldButton variant="destructive" hint="Copy the book, then archive it all" done="Starting fresh…" cue={null} disabled={running} onHold={() => void run()}>Hold to start fresh</HoldButton>
                <Button variant="ghost" size="sm" onClick={() => (chime('off'), setOpen(false))}>Not now</Button>
              </div>
            </div>
          )}
        </Grows>
        )}
      </>}>
      {!open && <Button variant="outline" size="sm" data-fresh-open="" onClick={unfold}>Start fresh…</Button>}
    </Setting>
  )
}
