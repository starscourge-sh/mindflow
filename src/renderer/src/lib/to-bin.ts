import { createElement, useEffect, useRef, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { chime, binSound } from './sound'
import { haligtree } from './haligtree'
import { refuse, toast, whyFailed } from '@/components/haligtree/ui'
import { num, plural } from '../../../main/dates'
import { binFlight, leaveRoom, leaveRoomOf, type Gone } from './fly-home'
import { backOpened, expectBack, leaveRows, stays } from './room'
import { byKeys } from './motion'
import { shownByFollowing } from './reads-in'

/**
 * One way to the Bin for every kind of thing, from every list: picked rows
 * and ⌫, a right-click, a button. Said the same way each time: how many went,
 * that they are in the Bin, an Undo (⌘Z too), and the Bin one key away.
 *
 * A capture goes from wherever it is (open, resolved, saved as a gem) and
 * comes back there; a gem it was saved as stays in Gems. A task is closed
 * without doing; a gem, writing, question or goal is put in the Bin.
 */
export type BinRef = { type: string; id: string; status?: string }

/** What a pane can hold open beside a list, asked the same way. */
export type BinKind = 'task' | 'capture' | 'item'

/** Whether one is in the Bin now (or gone for good). */
export async function inBin(kind: BinKind, id: string): Promise<boolean> {
  if (kind === 'task') {
    const task = await haligtree.task(id)
    return !task || task.status === 'dropped'
  }
  if (kind === 'capture') {
    const capture = await window.api.captures.get(id)
    return !capture || capture.status === 'discarded'
  }
  const item = await haligtree.item(id)
  return !item || !!(item as { binnedAt?: string | null }).binnedAt
}

/** The page every “Move to the Bin” points to, in one key. */
export const seeTheBin = { label: 'Open the Bin', key: 'B', run: () => window.api.openInHome('view', 'discarded') }

const saidOf = (n: number): string => (n === 1 ? 'Moved to the Bin' : `Moved ${num(n)} to the Bin`)

/**
 * Move each one to the Bin, at once, with one notice and one undo for the lot. Gives back how many went.
 * `dropped`: carried there by hand and let go on it (split-drop.tsx), its rows out of sight already (fly-home.ts `goneAtOnce`).
 */
export async function moveToBin(refs: BinRef[], onUndo?: () => void, said?: string, dropped?: Gone): Promise<number> {
  // A capture already in the Bin, or a task already closed without doing, is there already.
  const going = refs.filter((one) => !(one.type === 'capture' && one.status === 'discarded') && !(one.type === 'task' && one.status === 'dropped'))
  if (!going.length) {
    dropped?.back()
    refuse(refs.length === 1 ? 'It is in the Bin already' : 'They are in the Bin already')
    return 0
  }
  for (const holds of lists) holds(going.map((one) => one.id))
  // Each row still on screen (the first four) crumples and flies to the Bin once it is there, wherever it was binned from
  // (a list, a menu, the box's tabs): its picture is taken now, while it is still there. By a key it simply goes.
  // Carried there by hand, it was seen going in: nothing crumples where it came from, and every row's room closes in a glide.
  // By a key, nothing crumples: what was picked fades as its place folds shut (a tile fades, the tiles after it gliding
  // to their new places), all of it in one motion, before the write (lib/room.ts `leaveRows`), so the lists are read
  // again, and the counts change, once it is out of sight. Let go on the Bin by hand, it leaves its list the same way:
  // its room was held open and closed after the write instead, so the list showed a blank place for a frame, then jumped
  // up as it was read again (the owner, 19 Dec, a word carried to the Bin).
  const foldable = going.slice(0, 60).map((one) => one.id)
  const folding = dropped || byKeys() ? leaveRows(foldable, 'discarded') : null
  const folds = new Set(folding ? foldable.filter((id) => !folding.rest.includes(id)) : [])
  const flights = dropped || folding ? [] : going.slice(0, 4).map((one) => binFlight(one.id))
  // A row carried from where it is not found by its name (the sidebar's tree) closes its room as before.
  for (const row of dropped?.rows ?? []) if (!folds.has(row.dataset.id ?? '')) leaveRoomOf(row)
  // The rest of what was picked and is on show leaves with them: every gap closes in the one move, as the paper lifts off.
  for (const one of dropped || folding ? [] : going.slice(4, 60)) leaveRoom(one.id)
  // The writes go once the rows have folded (at once where none fold).
  const folded = folding?.done ?? Promise.resolve()
  // Captures, and gems, pages and the rest, each kind in one write with one change told, and back the same way:
  // one call a row made 95 rows take two seconds of every list reloading, going and coming back.
  const captures = going.filter((one) => one.type === 'capture')
  const others = going.filter((one) => one.type !== 'capture' && one.type !== 'task')
  const tasks = going.filter((one) => one.type === 'task')
  // Every write at once, each giving back what went. Settled one by one, so a part that fails leaves the rest moved
  // and still undoable. Main notes how each stood as it goes in (main/before-bin.ts), and the Undo is the Bin's own
  // “Restore” for all of them: a done task comes back done, a filed note filed, a pinned gem pinned.
  const back = (list: BinRef[]): { type: string; id: string }[] => list.map((one) => ({ type: one.type, id: one.id }))
  const parts: { count: number; write: Promise<{ type: string; id: string }[]> }[] = [
    ...(captures.length ? [{ count: captures.length, write: folded.then(() => window.api.captures.saveMany(captures.map((one) => ({ id: one.id, patch: { status: 'discarded', bin: true } })))).then(() => back(captures)) }] : []),
    ...(others.length ? [{ count: others.length, write: folded.then(() => haligtree.toBinMany(others.map((one) => one.id))).then(() => back(others)) }] : []),
    ...tasks.map((one) => ({ count: 1, write: folded.then(() => haligtree.saveTask(one.id, { status: 'dropped' })).then(() => back([one])) }))
  ]
  const settled = Promise.allSettled(parts.map((part) => part.write))
  const gems = going.filter((one) => one.type === 'capture' && one.status === 'promoted').length
  const already = refs.length - going.length
  const extra = [
    gems ? `${gems === 1 ? 'its gem stays' : 'their gems stay'} in Gems` : '',
    already ? `${plural(already, 'was', 'were')} in the Bin already` : ''
  ].filter(Boolean).join('; ')
  // Undo at any moment, even with writes still landing: it waits for them, then puts back every one that went.
  const undo = (): void => {
    if (last?.undo === undo) last = null
    // As they are drawn again, the rows part for them on the clock they closed on.
    expectBack(going.map((one) => one.id))
    void settled
      .then((all) => haligtree.restoreMany(all.flatMap((one) => (one.status === 'fulfilled' ? one.value : []))))
      .then(() => (onUndo?.(), window.dispatchEvent(new CustomEvent('haligtree:came-back', { detail: going.map((one) => one.id) }))))
  }
  last = { ids: going.map((one) => one.id), undo, at: Date.now(), page: pageInFront(), visit }
  // Said as the writes go out, before the first lands: the rows never leave ahead of the notice and its Undo.
  // Carried there by hand, it is seen going in first and said once the Bin's lid has shut on it (`dropped.shut`, a third
  // of a second): the notice came up over a thing still in the air, then it landed (the owner, 16 Dec). ⌘Z takes it back
  // from the first moment all the same (`last`, above). A failure is said as it is known, and nothing after it.
  const say = (): void => toast(said ?? `${saidOf(going.length)}${extra ? `: ${extra}` : ''}`, undo, 'success', said ? undefined : seeTheBin, { type: 'view', id: 'discarded', at: going.map((one) => one.id).join(',') })
  let failedSaid = false
  if (dropped) void dropped.shut.then(() => void (failedSaid || say()))
  else say()
  const all = await settled
  let count = going.length
  const failed = all.flatMap((one, at) => (one.status === 'rejected' ? [{ count: parts[at].count, why: one.reason }] : []))
  if (failed.length) {
    failedSaid = true
    // Some did not go: the notice says so, with what did, and Undo still takes back what went.
    const stayed = failed.reduce((sum, one) => sum + one.count, 0)
    const moved = going.length - stayed
    chime('nope')
    toast(moved
      ? `${saidOf(moved)}; ${num(stayed)} could not be moved: ${whyFailed(failed[0].why)}.`
      : `Not moved to the Bin: ${whyFailed(failed[0].why)}.`, moved ? undo : undefined, 'error')
    // None went: each row is itself again under the pointer (lib/room.ts), and in sight again if it was carried here.
    if (!moved) return (stays(going.map((one) => one.id)), folding?.back(), dropped?.back(), 0)
    count = moved
  }
  for (const land of flights) land?.()
  folding?.landed()
  dropped?.landed()
  // Heard by each page with one open beside its list (lib/nav.ts useOpened): off it, onto the next.
  binned(going.map((one) => one.id))
  // The Bin's one sound, from every list and every kind: as its lid shuts, when the thing was carried there.
  if (dropped) await dropped.shut
  binSound()
  return count
}

/** Said to every page once these are in the Bin, by any way there: what is open moves off them. False once a page has moved on. */
export const binned = (ids: string[]): boolean => window.dispatchEvent(new CustomEvent('haligtree:binned', { detail: ids, cancelable: true }))

/** The last move to the Bin, for a page it emptied to offer its Undo. Taken back, it is gone. */
let last: { ids: string[]; undo: () => void; at: number; page: string | null; visit: number } | null = null
/**
 * The pages moved through (home.tsx calls `movedOn` as the page in front changes). A page emptied into the Bin says where
 * its things went for as long as the person stays on it, not for a few seconds: 846 archived notes took longer than that
 * to go, and the emptied Archive showed the first-timer's example under "Moved 846 to the Bin" (R1, 13 Dec).
 */
let visit = 0
export const movedOn = (): void => void visit++
export const lastBinned = (): { ids: string[]; undo: () => void } | null => last
/** The page the keys were on (home.tsx marks each with data-page). */
const pageInFront = (): string | null => (document.activeElement?.closest('[data-page]') ?? document.querySelector('[data-page]'))?.getAttribute('data-page') ?? null
/** The move to the Bin that emptied this page a moment ago, if one did: its example waits, so nothing looks as if it stayed. */
export const justEmptied = (page: string | null): { ids: string[]; undo: () => void } | null => (last && last.page === page && last.visit === visit ? last : null)

/** A right-click line for the lot: “Move 12 to the Bin”, its keys shown. */
export const binItem = (refs: BinRef[], after?: () => void): { id: string; label: string; keys: string; danger: true; icon: ReactNode; run: () => void } => ({
  id: 'bin',
  label: refs.length === 1 ? 'Move to the Bin' : `Move ${num(refs.length)} to the Bin`,
  keys: '⌫',
  danger: true,
  // The Feed's trash, on every menu that bins.
  icon: createElement(Trash2, { className: 'size-4' }),
  run: () => void moveToBin(refs).then((n) => n && after?.())
})

/** Each list on a page, told what is leaving for the Bin while it still holds it (`useCameBack`). */
const lists = new Set<(going: string[]) => void>()

/**
 * Rows Undo took back out of the Bin, met as they come back into a list, as
 * Mail selects a message it undeleted: `land` is called once, with the first
 * of them `ids` (the list, whole) held as they went, as soon as it is there again, within a few seconds. Notes and
 * tasks are read apart, and whichever came first was landed on: 166 taken back in the Inbox opened the 62nd of them,
 * a task, with the list scrolled down to it (24 Dec).
 */
export function useCameBack(ids: string[], land: (id: string) => void): void {
  const waiting = useRef<{ ids: string[]; until: number } | null>(null)
  const latest = useRef({ ids, land })
  latest.current = { ids, land }
  useEffect(() => {
    let first: string | undefined
    const holds = (going: string[]): void => void (first = going.find((id) => latest.current.ids.includes(id)))
    const heard = (event: Event): void => {
      const back = (event as CustomEvent<string[]>).detail
      waiting.current = { ids: first && back.includes(first) ? [first] : back, until: Date.now() + 4000 }
    }
    lists.add(holds)
    window.addEventListener('haligtree:came-back', heard)
    return () => (lists.delete(holds), window.removeEventListener('haligtree:came-back', heard))
  }, [])
  useEffect(() => {
    const now = waiting.current
    if (!now) return
    if (Date.now() > now.until) return void (waiting.current = null)
    const back = now.ids.find((id) => ids.includes(id))
    // Met, not chosen: what it opens leaves the keys where they are (lib/reads-in.tsx). Once the rows have opened
    // (lib/room.ts `backOpened`), never inside their glide.
    if (back) (waiting.current = null, void backOpened().then(() => (shownByFollowing(), latest.current.land(back))))
  })
}
