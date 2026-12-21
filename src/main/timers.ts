/**
 * Every timer of the main process still to run, kept so they all stop as the book is shut (captures.ts `shutDatabase`).
 * One still due in the moments after (the alerts check every 30s, the menu bar's "Put back" running out) read the
 * closed database and threw "database is not open". Imported first, so every timer after is counted, whichever file
 * makes it. Only the repeating ones were, and one that ran once still threw as the app quit (20 Dec).
 */
import { named } from './stalls'

const running = new Set<ReturnType<typeof setInterval>>()
const made = globalThis.setInterval
const cleared = globalThis.clearInterval

globalThis.setInterval = ((run: (...given: unknown[]) => void, ms?: number, ...args: unknown[]) => {
  // Each tick is timed under the timer's name (stalls.ts): its function's, or the file and line that made it, read once here.
  const where = /([^/\\()\s]+:\d+):\d+\)?$/.exec(new Error().stack?.split('\n')[2] ?? '')?.[1] ?? 'somewhere'
  const name = `timer ${run.name || where} every ${ms ?? 0} ms`
  const timer = made((...given: unknown[]) => named(name, () => run(...given)), ms, ...args)
  running.add(timer)
  return timer
}) as typeof setInterval
const once = globalThis.setTimeout
// With what Node hangs on its own (`promisify` reads it there).
globalThis.setTimeout = Object.assign(((run: (...given: unknown[]) => void, ms?: number, ...args: unknown[]) => {
  const timer = once((...given: unknown[]) => (running.delete(timer), run(...given)), ms, ...args)
  running.add(timer)
  return timer
}) as typeof setTimeout, once)
// One clears either kind, as Node's own do.
globalThis.clearInterval = globalThis.clearTimeout = ((timer?: ReturnType<typeof setInterval>) => {
  if (timer) running.delete(timer)
  cleared(timer)
}) as typeof clearInterval

/** Stop every timer still to run: the book is being shut. */
export function stopTimers(): void {
  for (const timer of running) cleared(timer)
  running.clear()
}
