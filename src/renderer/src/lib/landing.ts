/**
 * Moves in flight: a drop shows where it lands in the frame it is let go, and the book catches up behind it. A move
 * says, for each list that shows what moved (named as `useLive` names it: its `keep`, or the read itself), how that
 * list's last answer looks with the move made. Every list shows it at once. A write that fails or is refused lets go
 * of all of it: every row goes back to where it was.
 *
 * Before, a drop changed nothing on screen until the write came back and every list in every window had read again,
 * a trip and a wave of reads late: the row was gone from where it was, the notice came, and only then did it appear
 * where it was dropped (the owner, 16 Dec: "it first disappears, then i see the toast ... and then i see it pop in").
 *
 * Every read and every move is numbered in the order asked, and main answers in that order: an answer asked after a
 * move has it in it, one asked before has not. So each view makes the moves its own answer is too old for, and nothing
 * else. Once told for the whole list instead, the first view to read again let the move go for all of them, and the
 * others stood on their old answer till theirs came: a note just filed was back in its old folder for a tenth of a
 * second (23 Dec).
 *
 * No React here: `useLive` (haligtree.ts) and `useCaptures` (capture-list.tsx) are the views.
 */
type By = object | string
type Apply = (value: never) => unknown
export type Landing = [by: By, apply: Apply]

/** Everything asked of main, in order. */
let asks = 0
const askedAt = new WeakMap<Promise<unknown>, number>()
/** A read, numbered as it is asked. */
export function numbered<T>(ask: () => Promise<T>): Promise<T> {
  const at = ++asks
  const read = ask()
  askedAt.set(read, at)
  return read
}
export const numberOf = (read: Promise<unknown>): number => askedAt.get(read) ?? 0

/** What each read last said, by its deps, and the number it was asked at: the start of the same page opened again (`useLive`). */
type Answer = { value: unknown; json: string; sent: number }
type Answers = Map<string, Answer>
let byRead = new WeakMap<object, Answers>()
const byName = new Map<string, Answers>()
/** Kept by the read itself (forgotten with it) or by a name. */
const answersOf = (by: By): Answers | undefined => (typeof by === 'string' ? byName.get(by) : byRead.get(by))
export const answerOf = (by: By, key: string): Answer | undefined => answersOf(by)?.get(key)
export function keepAnswer(by: By, key: string, answer: Answer): void {
  let all = answersOf(by)
  if (!all) (all = new Map()), typeof by === 'string' ? byName.set(by, all) : byRead.set(by, all)
  // One that comes back after a newer one never takes its place.
  if ((all.get(key)?.sent ?? 0) <= answer.sent) all.set(key, answer)
}

/** `written`: main has said yes. */
type Flight = { lands: Map<By, Apply>; sent: number; written: boolean }
const flights = new Set<Flight>()

/** Let go of every answer kept: after Start fresh, a page opened again began on the book just put away. */
export function forgetSaid(): void {
  byRead = new WeakMap()
  byName.clear()
  flights.clear()
}

/** A view of a list: the number its drawn answer was asked at, and how to have it drawn again. */
export type Shows = { sent: number; tell: () => void }
const shows = new Map<By, Set<Shows>>()
const stamps = new Map<By, number>()
/** Goes up each time a move over this list starts or is taken back. */
export const landStamp = (by: By): number => stamps.get(by) ?? 0
const tell = (by: By): void => {
  stamps.set(by, landStamp(by) + 1)
  shows.get(by)?.forEach((one) => one.tell())
}
export function showing(by: By, view: Shows): () => void {
  const all = shows.get(by) ?? shows.set(by, new Set()).get(by)!
  all.add(view)
  return () => {
    all.delete(view)
    if (!all.size && shows.get(by) === all) shows.delete(by)
    letGo()
  }
}

/** An answer asked at `sent`, with every move it is too old for made. One not come back yet (0) is left as it is. */
export function withLanded<T>(by: By, value: T, sent: number): T {
  if (!sent) return value
  let now: unknown = value
  for (const flight of flights) {
    const apply = flight.sent > sent && flight.lands.get(by)
    if (apply) now = (apply as (value: unknown) => unknown)(now)
  }
  return now as T
}
/** Whether a move over this list was made between two numbers: an answer the same as the last must still be taken then. */
export const landedBetween = (by: By, from: number, to: number): boolean => [...flights].some((one) => one.sent > from && one.sent < to && one.lands.has(by))

/**
 * A move is let go, list by list and oldest first, once its write is done and every view of the list has drawn an
 * answer with the move in it. Answers kept that nobody shows take it in, so a page opened again starts with it made.
 */
export function letGo(): void {
  const waits = new Set<By>()
  for (const flight of flights) {
    for (const [by, apply] of flight.lands) {
      if (!flight.written || waits.has(by) || [...(shows.get(by) ?? [])].some((one) => one.sent < flight.sent)) {
        waits.add(by)
        continue
      }
      answersOf(by)?.forEach((one, key, all) => {
        if (one.sent >= flight.sent) return
        const value = (apply as (value: unknown) => unknown)(one.value)
        all.set(key, { value, json: JSON.stringify(value), sent: flight.sent })
      })
      flight.lands.delete(by)
    }
    if (!flight.lands.size) flights.delete(flight)
  }
}

/**
 * Shows `lands` on every list at once, then writes. The write's answer says whether it moved anything: `kept(answer)`
 * false (refused, nothing changed) or a failed write, and every list goes back to its last answer.
 */
export async function landing<T>(lands: Landing[], write: () => Promise<T>, kept: (answer: T) => boolean = () => true): Promise<T> {
  if (!lands.length) return write()
  const flight: Flight = { lands: new Map(lands), sent: ++asks, written: false }
  flights.add(flight)
  for (const by of flight.lands.keys()) tell(by)
  const off = (): void => {
    flights.delete(flight)
    for (const by of flight.lands.keys()) tell(by)
    letGo()
  }
  try {
    const answer = await write()
    if (!kept(answer)) return (off(), answer)
    flight.written = true
    letGo()
    return answer
  } catch (error) {
    off()
    throw error
  }
}

/** The name moves give the captures' lists (capture-list.tsx `useCaptures`), kept and with the archived alike. */
export const CAPTURES = 'captures'
/** What a list named `by` (its name, or the read itself) says now, for each thing it was asked (its deps): for a move to work out how it lands there. */
export const liveAll = <T,>(by: By): T[] => [...(answersOf(by)?.values() ?? [])].map((one) => withLanded(by, one.value as T, one.sent))
/** What a list named `by` asked of nothing else (no deps, or its one id in its name) says now. */
export const liveNow = <T,>(by: By): T | undefined => liveAll<T>(by).at(-1)
