import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { byKeys } from '@/lib/motion'
import { call } from '@/lib/haligtree'
import { capsNow, meets } from '@/lib/needs'
import { chime } from '@/lib/sound'
import { Button } from '@/components/ui/button'
import { working } from './beam'
import { Orb } from './orb'
import type { RowItem } from './row-menu'
import { namedByApp, news, refuse, TickBox, toast, VirtualList, whyFailed } from './ui'
import { num, plural } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'
import { isLong } from '../../../../main/long-rule'

/**
 * Names Apple Intelligence gives long notes and tasks (main/long-names.ts), wherever they are asked for: the one list
 * looked over first (Settings' “Rename the long ones I have…”, “Tidy names…” on the Inbox and Tasks, recordings), and
 * the few named where they stand (a row's “Shorten the name”, “Tidy tabs”).
 */
export type Long = { kind: 'capture' | 'task'; id: string; name: string; /** A recording named after its event, not by what was said. */ fromEvent?: boolean }
type Row = Long & { to: string; on: boolean }

type Was = { id: string; title: string }

/** The names given, each rolling in over the old one wherever it is shown: how many took, and the one Undo for the lot. */
async function giveNames(picked: (Long & { to: string })[]): Promise<{ count: number; undo: () => Promise<unknown> }> {
  for (const one of picked) namedByApp(one.id, one.to.trim())
  const was = await call<Was[]>('names:apply', picked)
  return { count: was.length, undo: () => {
    for (const one of picked) namedByApp(one.id, one.name)
    return call('names:undo', was)
  } }
}

/**
 * Those of `ids` whose names are long, named short at once with nothing to look over: one row's “Shorten the name”, and the
 * open tabs' (home.tsx “Tidy tabs”), few enough to see change where they stand. `failed`: why the model could not answer,
 * for the first it could not.
 */
export async function shortNames(ids: string[]): Promise<{ count: number; to: string; undo: () => Promise<unknown>; failed: unknown }> {
  const picked: (Long & { to: string })[] = []
  let failed: unknown = null
  for (const one of ids.length ? await call<Long[]>('names:long', { ids }) : []) {
    const to = await call<string | null>('names:ask', one.name).catch((error: unknown) => ((failed ??= error), null))
    if (to) picked.push({ ...one, to })
  }
  return { ...(picked.length ? await giveNames(picked) : { count: 0, undo: async () => undefined }), to: picked[0]?.to ?? '', failed }
}

async function shorten(id: string): Promise<void> {
  const { count, to, undo, failed } = await working(shortNames([id]))
  if (!count) return refuse(failed ? `It keeps its name. Hal AI couldn't read it: ${whyFailed(failed)}.` : 'Hal AI found no better name for it')
  chime('noted')
  toast(`Named ${quoted(to, 60)}, its long name kept`, () => void undo().then(() => chime('undo')))
}

/** “Shorten the name”, in the menu of a note or task whose name is long. Not offered without Apple Intelligence, nor for a private one, which it never reads. */
export const shortenLine = (id: string, name: string, hidden: boolean): RowItem =>
  !hidden && isLong(name) && meets(capsNow(), 'ai') && { label: 'Shorten the name', hint: 'Hal AI gives it a short one; the long one stays with it', run: () => void shorten(id) }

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

async function look(key: string, list: () => Promise<Long[]>, ask: (one: Long) => Promise<string | null>, again: () => void): Promise<void> {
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
      { label: 'Look over', key: 'L', run: again })
  }
}

/**
 * A list of names the app would give, looked over before any is changed: each shown as Apple Intelligence names it,
 * ticked to be renamed, its new name changeable; “Rename all” up front, so a long list is skimmed and a few unticked,
 * then one notice with Undo for the lot. "Rename the long ones I have…" and "Name 12 recordings by what was said" are both this.
 */
export function RenamePreview({ run: key, again, offer, list, ask, done, kind, after }: {
  /** Which list: its naming outlives this row (runs above). */
  run: string
  /** Opens it again, from the notice when it finished out of sight. */
  again: () => void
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
    put(key, IDLE)
    const { count, undo } = await giveNames(picked)
    chime('noted')
    after?.()
    toast(done(count, picked), () => void undo().then(() => (chime('undo'), after?.())))
  }
  const edit = (at: number, to: Partial<Row>): void => change(key, (run) => (run.rows?.[at] ? { ...run, rows: run.rows.with(at, { ...run.rows[at], ...to }) } : run))
  const picked = rows?.filter((one) => one.on).length ?? 0
  const all = rows?.length ?? 0
  return (
    <div data-rename-preview data-rename-run={asking ? 'naming' : rows ? 'ready' : 'idle'} className="mt-2 space-y-2">
      {rows === null && !asking && <Button size="sm" variant="outline" className="h-8 cursor-pointer px-3" data-rename-look onClick={() => void look(key, list, ask, again)}>{offer}</Button>}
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

/** “Tidy names…” on the Inbox and on Tasks: that page's own long ones, in the one preview. */
type Page = 'inbox' | 'tasks'
const PAGES: Record<Page, { title: string; said: string; thing: [string, string] }> = {
  inbox: { title: 'Tidy the Inbox’s names', said: 'A short name for each long one, given only when you say so. A note keeps its long name under it, and is found by either.', thing: ['note', 'notes'] },
  tasks: { title: 'Tidy your tasks’ names', said: 'A short name for each long one, given only when you say so. The long words move to the task’s description.', thing: ['task', 'tasks'] }
}
export const tidyNames = (page: Page): void => void window.dispatchEvent(new CustomEvent('haligtree:tidy-names', { detail: page }))

/** The sheet “Tidy names…” opens (mounted once, home.tsx). Closed while it is still naming, that goes on, and a notice says when there are names to look over. */
export function TidyNames(): React.JSX.Element | null {
  const [page, setPage] = useState<Page | null>(null)
  // Asked for by Enter in a menu, it is simply there; by a click it fades and grows in, as the other sheets do.
  const [keyed, setKeyed] = useState(false)
  const key = page && `tidy-${page}`
  const { rows, asking } = useSyncExternalStore(listen, () => (key && runs.get(key)) || IDLE)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const asked = (event as CustomEvent<Page>).detail
      setKeyed(byKeys())
      setPage(asked)
      // One left open to be looked over is there as it was left.
      if (!runs.get(`tidy-${asked}`)?.rows) void look(`tidy-${asked}`, () => call<Long[]>('names:long', asked), (one) => call<string | null>('names:ask', one.name), () => tidyNames(asked))
    }
    window.addEventListener('haligtree:tidy-names', onAsk)
    return () => window.removeEventListener('haligtree:tidy-names', onAsk)
  }, [])
  const open = !!page && (!!asking || rows !== null)
  useEffect(() => void (open && chime('open')), [open])
  const close = (): void => (chime('fold'), setPage(null))
  // Esc closes and ⌘↵ renames, wherever focus is, caught before the page sees them.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
      else if (event.key === 'Enter' && event.metaKey) box.current?.querySelector<HTMLElement>('[data-rename-apply]')?.click()
      else return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!open || !page || !key) return null
  const { title, said, thing } = PAGES[page]
  return (
    <div className={`fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[8vh] ${keyed ? '' : 'animate-in fade-in-0 duration-150'}`} onMouseDown={close}>
      <div ref={box} role="dialog" aria-label={title} data-tidy-names={page}
        className={`flex max-h-[80vh] w-[min(40rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-(--mf-panel-shadow) ${keyed ? '' : 'animate-in zoom-in-95 duration-150'}`}
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="border-b px-4 py-3">
          <h2 className="text-heading">{title}</h2>
          <p className="text-meta text-muted-foreground">{said}</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
          <RenamePreview run={key} again={() => tidyNames(page)} offer="" list={() => call<Long[]>('names:long', page)} ask={(one) => call<string | null>('names:ask', one.name)}
            done={(count) => `Renamed ${plural(count, ...thing)}, ${count === 1 ? 'its long name' : 'their long names'} kept`} kind={() => (page === 'tasks' ? 'Task' : 'Note')} />
        </div>
      </div>
    </div>
  )
}
