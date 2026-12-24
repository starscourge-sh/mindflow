import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { MoveLeft } from 'lucide-react'

import { chime } from '@/lib/sound'
import { clock, dayName } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'
import { ImportSheet, SheetKey } from './import-sheet'
import './print.css'

/** The part of a day an hour is in, as you would say it afterwards. */
const partOf = (hour: number): string => (hour < 5 || hour >= 22 ? 'that night' : hour < 12 ? 'that morning' : hour < 17 ? 'that afternoon' : 'that evening')

/** A day, as a leaf off a calendar. */
function Leaf({ day, foot, now }: { day: Date; foot: string; now?: boolean }): React.JSX.Element {
  return (
    <div className="ims-leaf mf-stockpaper mf-printed" data-stock="plain" data-now={now ? '' : undefined}>
      <header><span>{day.toLocaleDateString('en-GB', { month: 'long' })}</span></header>
      <b>{day.getDate()}</b>
      <small className="mf-clear">{foot}</small>
    </div>
  )
}

/**
 * "Go back to 12 December?": the two days side by side, the backup's and today. Main picks the file, then waits here for
 * the answer (main/index.ts, restore). Esc, “Stay on today” or a press outside keeps everything as it is.
 */
export function RestoreAsker(): React.JSX.Element {
  const [asked, setAsked] = useState<{ name: string; token: string; made: string } | null>(null)
  useEffect(() => {
    const onAsk = (event: Event): void => (chime('open'), setAsked((event as CustomEvent<{ name: string; token: string; made: string }>).detail))
    window.addEventListener('haligtree:restore-ask', onAsk)
    return () => window.removeEventListener('haligtree:restore-ask', onAsk)
  }, [])
  const answer = (ok: boolean): void => {
    chime(ok ? 'tap' : 'fold')
    if (asked) window.api.answerRestore(asked.token, ok)
    setAsked(null)
  }
  const made = new Date(asked?.made ?? Date.now())
  const today = new Date()
  // A copy from earlier today: told apart by its hour.
  const same = made.toDateString() === today.toDateString()
  const day = `${made.getDate()} ${made.toLocaleDateString('en-GB', { month: 'long' })}${made.getFullYear() === today.getFullYear() ? '' : ` ${made.getFullYear()}`}`
  const title = same ? `Go back to ${clock(made)} today?` : `Go back to ${day}?`
  return (
    <AnimatePresence>
      {asked && (
        <ImportSheet key="restore" label={title} role="alertdialog" width={400} data-restore-ask={asked.name} first="[data-restore-yes]" onLeave={() => answer(false)}>
          <div className="ims-leaves" title={`${asked.name}, ${dayName(made)}`}>
            <Leaf day={made} foot={`at ${clock(made)}`} />
            <MoveLeft aria-hidden strokeWidth={1.7} />
            <Leaf day={today} foot={same ? 'now' : 'today'} now />
          </div>
          <h2>{title}</h2>
          <p className="ims-say">Your book becomes as it was {same ? 'then' : partOf(made.getHours())}. A copy of today is kept first, so you can come forward again. {APP_NAME} starts again to do it.</p>
          <div className="ims-foot">
            <SheetKey look="bare" data-restore-no="" onClick={() => answer(false)}>{same ? 'Stay as it is' : 'Stay on today'}</SheetKey>
            <SheetKey look="main" data-restore-yes="" onClick={() => answer(true)}>Go back</SheetKey>
          </div>
        </ImportSheet>
      )}
    </AnimatePresence>
  )
}
