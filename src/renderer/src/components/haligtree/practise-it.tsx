import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { useLive } from '@/lib/haligtree'
import { honestSaid, practices, startPractice, type PracticeSwitch } from '@/lib/practices'
import { plural } from '../../../../main/dates'
import { Pick } from './display'
import { Island, PanelRow, Tip, toast } from './ui'

const MINUTES = [5, 15, 30, 60]

/**
 * "Practise it" on a repeating task: at the task's time it offers 5 minutes on the timer (never starts by itself),
 * and after it a line goes in the log and it asks "What stuck?". Just the timer: what to practise with is the
 * person's own (the owner, 20 Dec: "ill always just want the timer, ill handle the rest"). Off, it keeps its minutes
 * and its log for when it is on again.
 */
export function PractiseIt({ taskId }: { taskId: string }): React.JSX.Element {
  const on = useLive(() => practices.ofTask(taskId), null as PracticeSwitch | null, [taskId], ['item'])
  const set = (patch: Parameters<typeof practices.set>[1], said?: string): void => {
    const was = on
    void practices.set(taskId, patch).then(() => {
      chime(patch.on === false ? 'off' : patch.on ? 'on' : 'tap')
      if (said) toast(said, was ? () => void practices.set(taskId, { on: was.on, targetMin: was.targetMin }).then(() => chime('undo')) : undefined)
    })
  }
  // Rows and hint as the panel's other islands have them (Details' hint, Hide until's last row): the owner, 20 Dec,
  // "spaceing feels off and ui seems slightly inconsistent with our standards".
  return (
    <Island compact title="Practise it">
      <PanelRow label="At its time" data-practise-it>
        <Switch aria-label="Practise it" className="justify-self-end" checked={!!on?.on} onCheckedChange={(next) => set({ on: next }, next ? 'At its time it offers you 5 minutes' : 'No longer offered. Its log is kept')} />
      </PanelRow>
      <p className="px-2 py-1.5 text-xs leading-relaxed">Offers 5 minutes on the timer, then asks “What stuck?”</p>
      {on?.on && on.honest && <p data-practice-honest className="px-2 py-1.5 text-control font-medium text-foreground">{honestSaid(on.honest)}</p>}
      {on?.on && (
        <>
          <PanelRow label="Aim for">
            <Pick options={MINUTES.map((n) => ({ id: String(n), label: `${n} min` }))} chosen={[String(on.targetMin)]} many={false} onPick={(id) => set({ targetMin: Number(id) })} />
          </PanelRow>
          <PanelRow label={on.runs ? `Practised ${plural(on.runs, 'time')}` : 'Not practised yet'}>
            <Tip label="Start now: 5 minutes to begin, the timer runs as long as you like">
              <Button size="sm" variant="ghost" className="h-7 justify-self-end px-2 text-control" data-practise-now onClick={() => on.id && void startPractice(on.id)}>Start now</Button>
            </Tip>
          </PanelRow>
          {on.lastNote && <p className="px-2 py-1.5 text-xs leading-relaxed"><span>What stuck last time:</span> <span className="private-text text-foreground">{on.lastNote}</span></p>}
        </>
      )}
    </Island>
  )
}
