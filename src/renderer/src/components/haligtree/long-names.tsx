import { useEffect, useState, useSyncExternalStore } from 'react'
import { useHas } from '@/lib/needs'
import { call } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Setting } from './settings-view'
import { Orb } from './orb'
import { namedByApp, news, TickBox, toast, VirtualList } from './ui'
import { num, plural } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

type Long = { kind: 'capture' | 'task' | 'article'; id: string; name: string; /** A recording named after its event, not by what was said. */ fromEvent?: boolean }
type Row = Long & { to: string; on: boolean }

/** A long name and, on, the short one Apple Intelligence gives it, the long one kept under it. */
const LongNamesSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="long-names" data-on={on || undefined} className="flex h-9 w-40 flex-col justify-center overflow-hidden rounded-md border bg-background px-2 leading-none">
    <span className={`truncate text-[0.5882rem] font-semibold text-foreground transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>Build a database in Go</span>
    <span className="mt-[0.1765rem] truncate text-[0.5294rem] text-muted-foreground">Go: Code a database in 45 steps: a series of…</span>
  </span>
)

type Was = { id: string; title: string }

/**
 * Each list's naming and the names it found, kept here and not in Settings' rows (the owner, 16 Dec, seeing "Naming 3 of
 * 437 on this Mac…"): held in the row, leaving Settings or its section threw the list away, and the naming went on
 * unseen with nothing to show for it. Kept here, it goes on while you are elsewhere and the list is there when you come
 * back, ticks and typed names as you left them; finished out of sight, a quiet notice says how many to look over.
 */
type Run = { rows: Row[] | null; asking: { done: number; of: number } | null }
const IDLE: Run = { rows: null, asking: null }
const runs = new Map<string, Run>()
const stopped = new Set<string>()
/** How many of each list are drawn now: none, and its end is said in a notice. */
const drawn = new Map<string, number>()
const heard = new Set<() => void>()
const listen = (one: () => void): (() => void) => (heard.add(one), () => void heard.delete(one))
const put = (key: string, run: Run): void => {
  runs.set(key, run)
  for (const one of heard) one()
}
const change = (key: string, how: (run: Run) => Run): void => put(key, how(runs.get(key) ?? IDLE))

async function look(key: string, list: () => Promise<Long[]>, ask: (one: Long) => Promise<string | null>, where: string): Promise<void> {
  if (runs.get(key)?.asking) return
  stopped.delete(key)
  const long = await list()
  if (!long.length) return void toast('Nothing left to name: every one is named already')
  put(key, { rows: [], asking: { done: 0, of: long.length } })
  // One at a time, each shown as it comes: the model answers in about a second each.
  for (const [at, one] of long.entries()) {
    if (stopped.has(key)) break
    const to = await ask(one).catch(() => null)
    change(key, (run) => ({ rows: to ? [...(run.rows ?? []), { ...one, to, on: true }] : run.rows, asking: { done: at + 1, of: long.length } }))
  }
  change(key, (run) => ({ ...run, asking: null }))
  const found = runs.get(key)?.rows?.length ?? 0
  if (found && !drawn.get(key)) {
    news(`${plural(found, 'new name')} to look over`, undefined, 'info',
      { label: 'Look over', key: 'L', run: () => window.dispatchEvent(new CustomEvent('haligtree:settings-at', { detail: where })) })
  }
}

/**
 * A list of names the app would give, looked over before any is changed: each shown as Apple Intelligence names it,
 * ticked to be renamed, its new name changeable; “Rename all” up front, so a long list is skimmed and a few unticked,
 * then one notice with Undo for the lot. "Rename the long ones I have…" and "Name 12 recordings by what was said" are both this.
 */
function RenamePreview({ run: key, where, offer, list, ask, done, kind, after }: {
  /** Which list: its naming outlives this row (runs above). */
  run: string
  /** Settings' place for it (settings-view.tsx `asked`), opened from the notice when it finished out of sight. */
  where: string
  /** The button that starts it. */
  offer: string
  list: () => Promise<Long[]>
  ask: (one: Long) => Promise<string | null>
  /** The notice once renamed. */
  done: (count: number, picked: Row[]) => string
  /** What a row is, said before the name it had: "Note", "Task", "Recording". */
  kind: (one: Long) => string
  /** Run once names were given, and again once Undo put them back. */
  after?: () => void
}): React.JSX.Element {
  const { rows, asking } = useSyncExternalStore(listen, () => runs.get(key) ?? IDLE)
  useEffect(() => {
    drawn.set(key, (drawn.get(key) ?? 0) + 1)
    return () => void drawn.set(key, (drawn.get(key) ?? 1) - 1)
  }, [key])
  const apply = async (): Promise<void> => {
    const picked = (rows ?? []).filter((one) => one.on && one.to.trim())
    // Each new name rolls in over the old one wherever it is shown, and back again on Undo.
    for (const one of picked) namedByApp(one.id, one.to.trim())
    put(key, IDLE)
    const was = await call<Was[]>('names:apply', picked)
    chime('noted')
    after?.()
    toast(done(was.length, picked), () => {
      for (const one of picked) namedByApp(one.id, one.name)
      void call('names:undo', was).then(() => (chime('undo'), after?.()))
    })
  }
  const edit = (at: number, to: Partial<Row>): void => change(key, (run) => (run.rows?.[at] ? { ...run, rows: run.rows.with(at, { ...run.rows[at], ...to }) } : run))
  const picked = rows?.filter((one) => one.on).length ?? 0
  const all = rows?.length ?? 0
  return (
    <div data-rename-preview data-rename-run={asking ? 'naming' : rows ? 'ready' : 'idle'} className="mt-2 space-y-2">
      {rows === null && !asking && <Button size="sm" variant="outline" className="h-8 cursor-pointer px-3" data-rename-look onClick={() => void look(key, list, ask, where)}>{offer}</Button>}
      {asking && <Orb label={`Naming ${num(Math.min(asking.done + 1, asking.of))} of ${num(asking.of)} on this Mac…`} stop={() => void stopped.add(key)} />}
      {rows !== null && !asking && (
        <div className="flex items-center gap-3">
          <Button size="sm" className="h-8 cursor-pointer px-3" data-rename-apply disabled={!picked} onClick={() => void apply()}>
            {!picked ? 'None picked' : picked === all ? `Rename all ${num(all)}` : `Rename ${num(picked)} of ${num(all)}`}
          </Button>
          <Button size="sm" variant="ghost" className="h-8 cursor-pointer px-3" onClick={() => (chime('fold'), put(key, IDLE))}>Leave them</Button>
          {!all && <span className="text-control text-muted-foreground">Hal AI found no better name for any of them.</span>}
        </div>
      )}
      {!!rows?.length && (
        // Thousands of rows, only those in sight drawn.
        <div data-rename-list className="max-h-[22rem] overflow-y-auto rounded-xl border bg-background">
          <VirtualList items={rows} keyOf={(one) => `${one.kind}:${one.id}`} estimate={52} rowClass="">
            {(one, at) => (
              <div data-long-name={one.id} data-ticked={one.on || undefined} className="flex items-start gap-3 border-b px-3 py-2">
                <button type="button" role="checkbox" aria-checked={one.on} aria-label={`Rename ${quoted(one.name, 60)}`} data-long-tick
                  onClick={() => (chime(one.on ? 'off' : 'on'), edit(at, { on: !one.on }))}
                  className="mt-0.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-sm outline-none focus-visible:[&>span]:border-ring">
                  <TickBox on={one.on} />
                </button>
                <span className="min-w-0 flex-1">
                  <input aria-label="Its new name" value={one.to} disabled={!one.on} onChange={(event) => edit(at, { to: event.target.value })}
                    className="w-full rounded-sm bg-transparent text-control font-medium text-foreground outline-none disabled:text-muted-foreground" />
                  {/* What it is and the name it had: "was", so the long words never read as the new name. */}
                  <span data-long-was className="block truncate text-meta text-muted-foreground" title={one.name}>{kind(one)} · was {quoted(one.name, 90)}</span>
                </span>
              </div>
            )}
          </VirtualList>
        </div>
      )}
    </div>
  )
}

/**
 * Settings' "Name long notes for me" (main/long-names.ts): on, each note or task made with a long name is named
 * short by Apple Intelligence on this Mac, its long name kept. "Rename the long ones…" does those already kept:
 * a list to look over first, each name changeable or left out, then one notice with Undo.
 */
export function LongNamesSetting({ on, set, suggest, setSuggest }: { on: boolean; set: (on: boolean) => void; suggest: boolean; setSuggest: (on: boolean) => void }): React.JSX.Element | null {
  // Not drawn at all on a Mac without Apple Intelligence: Settings' "Apple Intelligence" line says what it would add.
  if (!useHas('ai')) return null
  return (
    <div data-mac-needs="ai">
      {/* Asked, one note at a time, under a long note (note-offers.tsx); its banner's “Stop suggesting names” turns this off. */}
      <Setting title="Suggest names for long notes" note="Open a note whose name runs past seven words or 56 letters, and Hal AI offers a short one under it; you choose."
        keywords="suggest name rename shorter long title offer stop suggesting">
        <Switch aria-label="Suggest names for long notes" checked={suggest} onCheckedChange={setSuggest} />
      </Setting>
      <Setting title="Name long notes for me" note="A note or task made with a name past seven words or 56 letters gets a short one from Hal AI; the long one stays."
        more="A note keeps its long first line under the short name, and is found by either. A task's long words move to its description. On this Mac, with nothing sent anywhere."
        keywords="rename long name title short apple intelligence alias backfill task description auto name"
        below={(
          <div data-long-names>
            <RenamePreview run="long-names" where="long-names" offer="Rename the long ones I have…" list={() => call<Long[]>('names:long')} ask={(one) => call<string | null>('names:ask', one.name)}
              done={(count) => `Renamed ${plural(count, 'note or task', 'notes and tasks')}, their long names kept`} kind={(one) => (one.kind === 'task' ? 'Task' : one.kind === 'article' ? 'Page' : 'Note')} />
          </div>
        )}>
        <LongNamesSample on={on} />
        <Switch aria-label="Name long notes for me" checked={on} onCheckedChange={set} />
      </Setting>
    </div>
  )
}

/** How recordings were (or would be) named: after their events, by what was said, or some each way. */
const namedHow = (list: Long[]): string => (list.every((one) => one.fromEvent) ? 'after their events' : list.some((one) => one.fromEvent) ? 'after their events or by what was said' : 'by what was said')

/**
 * Under Settings' "Apple Intelligence": the recordings kept before it named them ("Recording, 8 Nov at 15:28"),
 * offered while there are any, each named after its event or by what was said in its first minutes, after a look over the list.
 * Nothing at all where it is off or this Mac lacks it (main/long-names.ts gives none).
 */
export function RecordingNames({ on }: { on: boolean }): React.JSX.Element | null {
  const [offered, setOffered] = useState<Long[]>([])
  const count = offered.length
  const [seen, setSeen] = useState(0)
  useEffect(() => {
    if (!on) return setOffered([])
    let live = true
    void call<Long[]>('names:recordings').then((list) => live && setOffered(list))
    return () => void (live = false)
  }, [on, seen])
  if (!on || !count) return null
  return (
    <div data-recording-names>
      <RenamePreview run="recording-names" where="recording-names" offer={`Name ${plural(count, 'recording')} ${namedHow(offered).replace('their events', count === 1 ? 'its event' : 'their events')}…`} list={() => call<Long[]>('names:recordings')} ask={(one) => call<string | null>('names:recording', one.id)}
        done={(n, picked) => `Named ${plural(n, 'recording')} ${namedHow(picked)}, their old names kept`} kind={() => 'Recording'} after={() => setSeen((at) => at + 1)} />
    </div>
  )
}
