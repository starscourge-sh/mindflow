import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { useReading } from '@/lib/reads-in'
import { useLive, haligtree, type Settings } from '@/lib/haligtree'
import { openPass } from './pass'
import { dayjs, num } from '../../../../main/dates'

const HIDDEN = 'inbox-lines:hidden'
const today = (): string => dayjs().format('YYYY-MM-DD')
const hiddenToday = (): string[] => {
  try {
    const kept = JSON.parse(localStorage.getItem(HIDDEN) ?? 'null') as { day: string; lines: string[] } | null
    return kept?.day === today() ? kept.lines : []
  } catch {
    return []
  }
}

type Nudge = Awaited<ReturnType<typeof haligtree.nudge>>
const NUDGE = 'inbox-lines:nudge'
/**
 * Today's nudge (the daily tidy, a goal gone quiet, an exam falling behind):
 * main gives one a day at most, so the one given is kept for the rest of the
 * day and shows each time the Inbox is opened. undefined while asked.
 */
function useNudge(): Nudge | undefined {
  const [nudge, setNudge] = useState<Nudge | undefined>(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(NUDGE) ?? 'null') as { day: string; nudge: Nudge } | null
      return kept?.day === today() ? kept.nudge : undefined
    } catch {
      return undefined
    }
  })
  useEffect(() => {
    if (nudge !== undefined) return
    void haligtree.nudge().then((given) => {
      try {
        localStorage.setItem(NUDGE, JSON.stringify({ day: today(), nudge: given }))
      } catch {
        // Asked again next time.
      }
      setNudge(given)
    }, () => setNudge(null))
  }, [nudge])
  return nudge
}

/**
 * What quick capture used to hold up on top of its Inbox, now here at the top
 * of the Inbox page, one quiet line each: a few old captures to tidy, on
 * deciding day what you set aside, and today's nudge (the daily tidy, a goal
 * gone quiet, an exam falling behind). Quick capture only catches. Each line can
 * be put away until tomorrow; the page waits for them, so none pops in late.
 * `held`: how many the Inbox lists now; past 20, a line offers to tidy them,
 * unless the old captures' line or the daily tidy already does.
 */
const FULL = 20
export function InboxLines({ held = 0 }: { held?: number }): React.JSX.Element | null {
  const old = useLive(haligtree.rotWaiting, null as number | null)
  const waiting = useLive(haligtree.passWaiting, null as { tidy: number; decide: number } | null)
  const settings = useLive(haligtree.settings, null as Settings | null)
  const nudge = useNudge()
  useReading(old === null || waiting === null || settings === null || nudge === undefined)
  const [hidden, setHidden] = useState(hiddenToday)
  if (old === null || waiting === null || settings === null) return null
  const deciding = settings.weeklyReview !== false && dayjs().day() === settings.weeklyDay && waiting.decide > 0
  const hide = (line: string): void => {
    chime('fold')
    const next = [...hidden, line]
    setHidden(next)
    try {
      localStorage.setItem(HIDDEN, JSON.stringify({ day: today(), lines: next }))
    } catch {
      // Back on the next look, then.
    }
  }
  const tidy = (): void => {
    chime('open')
    void window.api.captures.rot().then((cards) => openPass('tidy', cards.length ? cards.map((one) => one.id) : undefined))
  }
  const lines = [
    // "Older" is the Inbox's word for what is past its days ("81 older captures"); these are today's few picked from
    // what has waited, so they say that, never "old" too (3 Dec pass: three counts, "old" in two of them).
    old > 0 && !hidden.includes('old') && { id: 'old', text: `${num(old)} ${old === 1 ? 'capture' : 'captures'} picked for today's tidy.`, act: 'Tidy them', run: tidy },
    // The daily tidy is the same walk as the old captures' line: said once, by that line, when both would show.
    nudge && !(nudge.kind === 'tidy' && old > 0) && !hidden.includes('nudge') && { id: 'nudge', text: nudge.text, act: nudge.kind === 'tidy' ? 'Tidy now' : nudge.kind === 'goal' ? 'Open it' : 'Review now',
      run: () => (chime('open'), nudge.kind === 'tidy' ? openPass('tidy') : nudge.kind === 'goal' && nudge.id ? window.api.openInHome('goal', nudge.id) : window.api.openInHome('view', nudge.view)) },
    // A full Inbox: Tidy offered once a day, at most, and gone for the day once put away.
    held > FULL && !(old > 0) && !(nudge && nudge.kind === 'tidy') && waiting.tidy > 0 && !hidden.includes('full') && { id: 'full', text: `${num(held)} captures in your Inbox.`, act: 'Tidy them', run: () => (chime('open'), openPass('tidy')) },
    deciding && !hidden.includes('decide') && { id: 'decide', text: 'Deciding day: what you set aside waits for a keep or the Bin.', act: 'Decide now', run: () => (chime('open'), openPass('decide')) }
  ].filter((one): one is { id: string; text: string; act: string; run: () => void } => !!one)
  if (!lines.length) return null
  const link = 'mf-hit relative font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60'
  return (
    <div data-inbox-lines className="mx-5 mt-2 flex flex-col">
      {lines.map((line) => (
        <p key={line.id} data-inbox-line={line.id} className="group/line flex min-h-8 items-center gap-2 py-1 text-body text-(--mf-muted-strong)">
          <span className="min-w-0">
            {line.text}{' '}
            <button type="button" className={link} onClick={line.run}>{line.act}</button>
          </span>
          <button type="button" aria-label="Not today" title="Not today" onClick={() => hide(line.id)}
            className="mf-hit relative rounded-md p-1 text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 ease-out group-hover/line:opacity-100 focus-visible:opacity-100 hover:bg-foreground/[0.05] hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </p>
      ))}
    </div>
  )
}
