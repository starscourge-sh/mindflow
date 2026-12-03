import { useState } from 'react'
import { chime, binSound } from '@/lib/sound'
import { haligtree, useLive, type PeriodPage } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { Island, toast } from './ui'
import { hoverNote } from './note-preview'
import { dayMonth, num, plural } from '../../../../main/dates'

type Quiet = Awaited<ReturnType<typeof haligtree.letGo>>

/**
 * Let go, once a month on the month's page: the gems you kept three months ago and more and never came back to,
 * the oldest 40 at a time. Tick the ones to keep; the rest go to the Bin in one move, with Undo, never deleted for
 * good. Kept ones rest another three months before they are asked about again. Done, the month says what went.
 */
export function LetGo({ period, page }: { period: string; page: PeriodPage }): React.JSX.Element | null {
  const quiet = useLive(haligtree.letGo, null as Quiet | null)
  const [keep, setKeep] = useState<Set<string>>(new Set())
  const said = page.fields.letGo ? (JSON.parse(page.fields.letGo) as { kept: number; binned: number }) : null
  if (said) {
    return (
      <section data-let-go="done" className="mt-8">
        <h2 className="mb-1 text-body font-semibold text-foreground">Let go</h2>
        <p className="text-body text-foreground/85">
          <strong className="font-semibold text-foreground">Done for this month:</strong> {plural(said.binned, 'gem')} to the Bin{said.kept ? `, ${num(said.kept)} kept` : ''}. Anything in the Bin can be brought back.
        </p>
      </section>
    )
  }
  if (!quiet?.total) return null
  const { total, rows } = quiet
  const going = rows.filter((row) => !keep.has(row.id))
  const toggle = (id: string): void => {
    const on = !keep.has(id)
    chime(on ? 'pin' : 'off')
    setKeep((was) => {
      const next = new Set(was)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }
  const letGo = async (): Promise<void> => {
    const kept = rows.filter((row) => keep.has(row.id)).map((row) => row.id)
    const ids = going.map((row) => row.id)
    if (kept.length) await haligtree.letGoKeep(kept)
    if (ids.length) await haligtree.toBinMany(ids)
    await haligtree.savePeriod(period, { fields: { letGo: JSON.stringify({ kept: kept.length, binned: ids.length }) } })
    if (ids.length) binSound()
    else chime('settled')
    setKeep(new Set())
    toast(ids.length ? `${plural(ids.length, 'gem')} moved to the Bin${kept.length ? `, ${num(kept.length)} kept` : ''}` : `${plural(kept.length, 'gem')} kept`, async () => {
      if (ids.length) await haligtree.restoreMany(ids.map((id) => ({ type: 'nugget', id })))
      if (kept.length) await haligtree.letGoKeep(kept, true)
      await haligtree.savePeriod(period, { fields: { letGo: null } })
    })
  }
  return (
    <section data-let-go="asking" className="mt-8">
      <h2 className="mb-1 text-body font-semibold text-foreground">Let go</h2>
      <p className="mb-2 text-body text-foreground/85">
        <strong className="font-semibold text-foreground">{plural(total, 'gem')} you kept and never came back to,</strong> each kept three months ago or more.
        {total > rows.length ? ` The oldest ${num(rows.length)} are here; the other ${num(total - rows.length)} wait for next month.` : ''} Keep any?
      </p>
      <Island className="list-out">
        {rows.map((row) => (
          <div key={row.id} data-let-go-row={row.id} className="flex items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1" {...hoverNote('nugget', row.id, { kind: row.kind })}>
              <span className="block truncate text-body text-foreground">{row.title}</span>
              <span className="block truncate text-control text-muted-foreground">Kept {dayMonth(row.made, 'always')}{row.who ? ` · ${row.who}` : ''}</span>
            </span>
            <button type="button" aria-pressed={keep.has(row.id)} onClick={() => toggle(row.id)}
              className={`h-7 shrink-0 cursor-pointer rounded-md px-2.5 text-control font-medium transition-colors active:scale-[0.97] ${keep.has(row.id) ? 'bg-foreground text-background' : 'text-foreground hover:bg-accent'}`}>
              {keep.has(row.id) ? 'Kept' : 'Keep'}
            </button>
          </div>
        ))}
      </Island>
      <div className="mt-3 flex justify-end">
        <Button data-let-go-go size="sm" variant={going.length ? 'destructive' : 'default'} onClick={() => void letGo()}>
          {going.length ? `Move ${going.length === rows.length ? (rows.length === 1 ? 'it' : `all ${num(rows.length)}`) : `the other ${num(going.length)}`} to the Bin` : `Keep ${rows.length === 1 ? 'it' : `all ${num(rows.length)}`}`}
        </Button>
      </div>
    </section>
  )
}
