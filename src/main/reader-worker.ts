import { parentPort, workerData } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { bookFunctions } from './book-words'
import { bookJobs, type FromThread, type ToThread } from './reader-jobs'
import { pictureLines, pictureNamed, type Pictures } from './picture-lines'
import { warmEmoji } from './lazy/emoji'

/**
 * The reading thread: the book read on a thread of its own, so a search
 * through every note's words, or matching every name against a long note,
 * never holds main (whose one thread carries every key and click to every
 * window). It has its own connection to the book, read-only: main stays the
 * one writer, and with the log beside the file (db-open.ts) a reader never
 * makes a save wait. Started, asked and ended by reader.ts; no Electron here.
 */

const { file, keptFile, clock } = workerData as { file: string; keptFile: string; clock: number }

/**
 * A test's moved clock, followed here as main and every window follow it (qa/sandbox-lib.mjs shiftClock). Without it
 * a probe set to Sunday evening read Home and the Week's page on this thread by the real Monday: nothing was caught
 * "this week" (14 Dec). Only ever sent by a test run (reader.ts).
 */
function moveClock(offset: number): void {
  const Real = (globalThis as { realDate?: DateConstructor }).realDate ?? Date
  Object.assign(globalThis, { realDate: Real })
  class Moved extends Real {
    constructor(...args: (string | number | Date)[]) { super(...((args.length ? args : [Real.now() + offset]) as [number])) }
    static now(): number { return Real.now() + offset }
  }
  globalThis.Date = Moved as DateConstructor
}
if (clock) moveClock(clock)
const port = parentPort!
const say = (said: FromThread): void => port.postMessage(said)

// A test run only: the thread's own work as a CPU profile (qa/review-scale.mjs), to say what a page waited on here.
let profiling: import('node:inspector').Session | null = null
async function profileThread(on: boolean): Promise<void> {
  const { Session } = await import('node:inspector')
  const post = (method: string, params?: object): Promise<unknown> => new Promise((done, failed) => profiling!.post(method, params, (error, got) => (error ? failed(error) : done(got))))
  if (on) {
    if (profiling) return
    profiling = new Session()
    profiling.connect()
    await post('Profiler.enable')
    await post('Profiler.setSamplingInterval', { interval: 500 })
    await post('Profiler.start')
    return
  }
  if (!profiling) return say({ profiled: null })
  const got = (await post('Profiler.stop')) as { profile: unknown }
  profiling.disconnect()
  profiling = null
  say({ profiled: got.profile })
}
const db = new DatabaseSync(file, { readOnly: true })
// A read never waits for a save. The one moment the book can be shut to it is while main folds the log into the
// file: it waits that out here, on this thread, rather than failing.
db.exec('pragma busy_timeout = 2000')

// Every picture's words known so far, by file name; one with none yet is named to main, which reads it.
let known: Map<string, string> | null = null
const unread = new Set<string>()
const pictures: Pictures = {
  known: () => {
    if (known) return known
    try {
      known = new Map((db.prepare('select name, text from picture_words').all() as { name: string; text: string }[]).map((row) => [row.name, row.text]))
    } catch {
      // No picture has been read in this book yet.
      known = new Map()
    }
    return known
  },
  wordsOf: (src) => {
    const name = pictureNamed(src)
    if (!name) return ''
    const kept = pictures.known().get(name)
    if (kept !== undefined) return pictureLines(kept)
    unread.add(name)
    return ''
  }
}
const forgetWords = bookFunctions(db, pictures.wordsOf)

// The Mac's reading of some words: main asks its helper (understand.ts) and sends the answer back.
let needs = 0
const waiting = new Map<number, (answer: Record<string, unknown>) => void>()
const understand = (op: string, body: Record<string, unknown>): Promise<Record<string, unknown>> =>
  new Promise((done) => {
    const need = ++needs
    waiting.set(need, done)
    say({ need, op, body })
  })

// A whole-book read (every card, the year of study) goes on between its parts only once no short ask is waiting or in
// hand: one picked up between two parts still had the next part to wait out, and a page's asks come a few at a time, so
// after an import Home's pictures waited 0.7 s behind the card list read ahead (haligtree.ts `readAhead`).
let shortInHand = 0
const calm: (() => void)[] = []
const busy = (): boolean => shortInHand > 0 || asked.some((one) => !WHOLE.has(one.kind))
const breathe = (): Promise<void> => new Promise((done) => setImmediate(() => (busy() ? calm.push(done) : done())))
// A digest's count goes on only once nothing else at all is asked: Home counts each digest that is out (in late December
// the year's too, 1.5 s of a big book) for its stamp alone, and shared turn and turn about with it, Decks' own reads of
// 30,000 cards took twice as long (25 Dec, review-scale).
let digests = 0
const quiet: (() => void)[] = []
const others = (): boolean => inHand.size > digests || asked.some((one) => one.kind !== 'report')
const breatheLast = (): Promise<void> => new Promise((done) => setImmediate(() => (others() ? quiet.push(done) : done())))
const calmed = (): void => {
  if (!busy()) for (const done of calm.splice(0)) done()
  if (!others()) for (const done of quiet.splice(0)) done()
}
const book = bookJobs(db, pictures, { keptFile, understand, named: (_name, run) => run() }, breathe, breatheLast)
/** The asks in hand, and those among them whose asker has left. */
const inHand = new Set<number>()
const left = new Set<number>()
// A name read before the emoji table has loaded is missing its emoji (book-words.ts): nothing is read until it has.
const ready = warmEmoji()

port.on('message', (said: ToThread) => {
  if ('answer' in said) {
    waiting.get(said.answer)?.(said.value)
    waiting.delete(said.answer)
  } else if ('gone' in said) {
    if (inHand.has(said.gone) || asked.some((one) => one.id === said.gone)) left.add(said.gone)
  } else if ('forget' in said) {
    known = null
    forgetWords()
    book.forget()
  } else if ('end' in said) {
    // Quitting: the book let go of, so main can fold its log into the file with no reader left.
    db.close()
    Atomics.store(said.end, 0, 1)
    Atomics.notify(said.end, 0)
    process.exit(0)
  } else if ('crash' in said) {
    setImmediate(() => { throw new Error('asked to stop, by a test') })
  } else if ('clock' in said) {
    moveClock(said.clock)
  } else if ('profile' in said) {
    void profileThread(said.profile)
  } else {
    asked.push(said)
    pump()
  }
})

// What a person is typing (⌘K, `@`, a link by name) is answered before the reads a page or a start-up asks for: the
// asks wait here and the next is picked after each one, so a search typed just after start no longer waits behind
// every list, file and first-line read queued before it (8.6 s for the first key on a big book). A read already
// running is never cut short.
const TYPED = new Set<string>(['find', 'search', 'items', 'named'])
// The whole-book reads behind Review (every card, every review: 100 to 500 ms each on a 30,000-card deck), and every
// note's tags (`related:all`) or words gone through for a link (`links:in`), go after every other ask, so a page they are not for never waits behind them: after an import or a session of study, Home's own
// short reads (50 ms) queued behind every card, the year of study, Review's end and the first lines, and Home came
// seconds late. The one already running still finishes first.
// Every job that rests between its parts (`breathe`) is named here: one counted as short waits there for itself, and no
// answer ever comes (a digest stood on “Gathering your pages…” for good).
const WHOLE = new Set<string>(['cards:all', 'cards:own', 'cards:art', 'study:stats', 'grown:proofs', 'grown:days', 'glance', 'related:all', 'links:in', 'over', 'over:lists', 'report'])
const asked: Extract<ToThread, { kind: unknown }>[] = []
let pumping = false
// Nothing is picked until the emoji table has loaded (answer waits for it too): picked before, every ask would start
// and then wait in the order it came.
let warm = false
const warmed = (): void => ((warm = true), pump())
void ready.then(warmed, warmed)
function pump(): void {
  if (pumping || !asked.length || !warm) return
  pumping = true
  // Its own turn of the event loop, so asks that came in while the last one ran are in the queue to be picked from.
  setImmediate(() => {
    const typed = asked.findIndex((one) => TYPED.has(one.kind))
    const short = typed < 0 ? asked.findIndex((one) => !WHOLE.has(one.kind)) : typed
    pumping = false
    // One whole-book read at a time, in the order they were asked, a digest's last of all: two taking turns part by part
    // both came as late as the slower, and Decks' year of study waited out every card read ahead for All cards (25 Dec).
    const whole = short >= 0 || inHand.size - shortInHand > digests ? -1 : asked.findIndex((one) => one.kind !== 'report')
    const at = short >= 0 ? short : whole >= 0 ? whole : inHand.size ? -1 : asked.findIndex((one) => one.kind === 'report')
    // None to begin yet: asked again as the one in hand ends (`answer`).
    if (at < 0) return
    // Started, not awaited: one waiting on main (the Mac's reading of words) lets the next begin, as before.
    void answer(asked.splice(at, 1)[0])
    pump()
  })
}

// After a search, while nothing else is asked, the words of the notes a slip is looked for in are split a few at a
// time (book-find.ts `warm`): each turn a few milliseconds, never in an ask's way.
let warming: NodeJS.Timeout | null = null
function warmNear(): void {
  warming = null
  if (asked.length || inHand.size) return
  if (book.warm()) warming = setTimeout(warmNear, 0)
}

async function answer({ id, kind, args }: Extract<ToThread, { kind: unknown }>): Promise<void> {
  inHand.add(id)
  const short = !WHOLE.has(kind)
  if (short) shortInHand++
  if (kind === 'report') digests++
  try {
    await ready
    const value = await (book.jobs[kind] as (gone: () => boolean, ...args: unknown[]) => unknown)(() => left.has(id), ...args)
    say({ id, value, reads: book.reads() })
  } catch (error) {
    say({ id, error: error instanceof Error ? error.stack ?? error.message : String(error) })
  }
  inHand.delete(id)
  left.delete(id)
  if (short) shortInHand--
  if (kind === 'report') digests--
  // Picked next, if any: the pump's own turn comes first, so a short ask still waiting is started before a whole read goes on.
  setImmediate(calmed)
  pump()
  if (kind === 'find' && !warming) warming = setTimeout(warmNear, 0)
  if (unread.size) {
    say({ unread: [...unread] })
    unread.clear()
  }
}
