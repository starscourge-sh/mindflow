import { chime, binSound } from '@/lib/sound'
import { useLive, haligtree, type Item, type PeriodPage, type Task } from '@/lib/haligtree'
import { taskName } from '@/lib/tasks'
import { Island, SectionHead, toast } from './ui'
import { GIVE_UP, openOnes } from './goals-view'
import { HoldButton } from './hold-button'
import { isDaily, overCap } from '../../../../main/cadence'
import { num } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

/**
 * Keep or drop: in the periodic review, each routine and each goal
 * asked once, at its own cadence. Routines kept every day come up in the week's
 * review; slower routines and goals in the month's, so nothing is asked twice.
 * Past seven active ones, a soft line says so; nothing is
 * stopped. Drop sends a routine to the Bin and lets a goal go, each with Undo.
 */
const DROP = 'h-7 rounded-md px-2.5 text-control font-medium text-[var(--tt-color-text-red)] transition-colors hover:bg-accent'

export function KeepOrDrop({ scale, period, page }: { scale: 'week' | 'month'; period: string; page: PeriodPage | null }): React.JSX.Element | null {
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const goals = openOnes(useLive(() => haligtree.items('goal'), [] as Item[], [], ['item']))
  const routines = tasks.filter((task) => task.status === 'open' && !!task.recurrence)
  const daily = routines.filter((task) => isDaily(task.recurrence))
  type Row = { id: string; name: string; how: string; type: 'routine' | 'goal' }
  const rows: Row[] = scale === 'week'
    ? daily.map((task) => ({ id: task.id, name: taskName(task.title).text, how: task.recurrence!, type: 'routine' }))
    : [
        ...routines.filter((task) => !isDaily(task.recurrence)).map((task) => ({ id: task.id, name: taskName(task.title).text, how: task.recurrence!, type: 'routine' as const })),
        ...goals.map((goal) => ({ id: goal.id, name: goal.title, how: 'a goal', type: 'goal' as const }))
      ]
  const active = routines.length + goals.length
  // Past seven routines and goals at once, the page says so softly: one number, no setting (cut list #53).
  const cap = 7
  const over = overCap(active, cap)
  const kept = new Set<string>(JSON.parse(page?.fields.kept ?? '[]') as string[])
  if (!page || (!rows.length && !over)) return null
  const keep = (row: Row): void => {
    const on = !kept.has(row.id)
    chime(on ? 'pin' : 'off')
    const next = on ? [...kept, row.id] : [...kept].filter((id) => id !== row.id)
    void haligtree.savePeriod(period, { fields: { kept: next.length ? JSON.stringify(next) : null } })
  }
  const drop = async (row: Row): Promise<void> => {
    if (row.type === 'routine') {
      await haligtree.saveTask(row.id, { status: 'dropped' })
      binSound()
      toast(`${quoted(row.name, 80)} is in the Bin`, () => void haligtree.restore('task', row.id))
    } else {
      await haligtree.closeGoal(row.id, 'let go')
      chime('away')
      toast(`${quoted(row.name, 80)} let go`, () => void haligtree.reopenGoal(row.id))
    }
  }
  return (
    <section data-keep-drop={scale} className="mt-8">
      <SectionHead chip="Routines" title="Keep or drop" className="mb-2" />
      <p className="mb-2 text-body text-foreground/85">
        {scale === 'week' ? 'Your daily routines, once a week: still worth it?' : 'Your weekly and monthly routines, and your goals: still worth it?'}
        {scale === 'month' && daily.length > 0 && ` The ${num(daily.length)} daily ${daily.length === 1 ? 'one is' : 'ones are'} asked in the week's review instead.`}
      </p>
      {over > 0 && (
        <p data-over-cap className="list-out mb-3 rounded-lg border px-3 py-2 text-body text-foreground" style={{ borderColor: 'color-mix(in oklab, var(--tt-color-text-orange) 45%, transparent)' }}>
          <strong className="font-semibold" style={{ color: 'var(--tt-color-text-orange)' }}>{num(active)} going at once,</strong> {num(over)} past the {num(cap)} you set. Dropping one or two leaves more room for the rest.
        </p>
      )}
      {rows.length > 0 && (
        <Island className="list-out">
          {rows.map((row) => (
            <div key={row.id} data-keep-row={row.id} className="flex items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body text-foreground">{row.name}</span>
                <span className="block text-control text-muted-foreground">{row.how}</span>
              </span>
              <button type="button" aria-pressed={kept.has(row.id)} onClick={() => keep(row)}
                className={`h-7 rounded-md px-2.5 text-control font-medium transition-colors ${kept.has(row.id) ? 'bg-foreground text-background' : 'text-foreground hover:bg-accent'}`}>
                {kept.has(row.id) ? 'Kept' : 'Keep'}
              </button>
              {row.type === 'goal' ? <HoldButton variant={null} done={GIVE_UP.done} onHold={() => void drop(row)} className={DROP}>{GIVE_UP.say}</HoldButton>
                : <button type="button" onClick={() => void drop(row)} className={DROP}>Drop</button>}
            </div>
          ))}
        </Island>
      )}
    </section>
  )
}
