// Run with: node --test test/clock-change.test.ts
// A student in New York, and one in London, looks at Review the week the clocks go forward: a day is a day on the
// calendar, 23 hours long that Sunday, so nothing due or studied stands a day out (22 Dec). Each city is a run of its
// own, as the clock is read once by a program: this file starts itself with that city's clock, and ends it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const CITIES = { 'America/New_York': '2027-03-14', 'Europe/London': '2027-03-28' } as const
const city = process.env.CLOCK_CITY as keyof typeof CITIES | undefined

if (!city) {
  for (const one of Object.keys(CITIES)) test(`a student in ${one.split('/')[1].replace('_', ' ')} finds every card and every day where the calendar has it, the clocks gone forward or not`, () => {
    // The run is on its own here: told it is part of a bigger one, node's test runner would skip it.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env
    const ran = spawnSync(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url)], { env: { ...env, TZ: one, CLOCK_CITY: one }, encoding: 'utf8', timeout: 30_000, killSignal: 'SIGKILL' })
    assert.equal(ran.status, 0, ran.stderr)
  })
} else {
  // The app's own files name each other without their ending, as its bundler reads them.
  registerHooks({
    resolve: (name, context, next) => {
      const file = name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
      return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
    }
  })
  const { mock } = await import('node:test')
  const change = CITIES[city]
  const [y, m, d] = change.split('-').map(Number)
  /** A moment on the calendar, `days` from the day the clocks change. */
  const at = (days: number, hour: number, minute = 0): Date => new Date(y, m - 1, d + days, hour, minute)
  assert.notEqual(at(0, 0).getTimezoneOffset(), at(1, 0).getTimezoneOffset(), 'the clocks do change that day here')

  // Friday evening, two days before.
  mock.timers.enable({ apis: ['Date'], now: at(-2, 21) })
  const { daysApart, daysFromToday, startOfDay, dayKey } = await import('../src/main/dates.ts')
  assert.equal(daysApart(at(-60, 9), at(60, 9)), 120)
  assert.deepEqual([at(-3, 23, 30), at(-2, 0, 15), at(-1, 0, 15), at(1, 0, 15), at(5, 23, 45)].map((one) => daysFromToday(one.toISOString())), [-1, 0, 1, 3, 7])
  assert.equal(daysApart(change, dayKey(at(1, 12))), 1, 'days by their names too')
  assert.equal(startOfDay(3), at(1, 0).getTime())

  const { studyReadInParts } = await import('../src/main/book-cards.ts')
  const { offerWords } = await import('../src/main/meeting-left.ts')
  const db = new DatabaseSync(':memory:')
  db.exec(`create table nuggets (id text, title text, private integer default 0, prompt text, body text, state text, deck text, medium text, due_at text, created_at text, suspended integer default 0, superseded_by text, archived_at text, binned_at text);
    create table review_log (item_id text, reviewed_at text, grade integer, first integer default 0, ms integer);
    create table captures (id text, status text, kind text, source text, imported_at text, archived_at text, captured_at text, remembered_at text); create table tasks (id text, origin_capture_id text); create table settings (key text, value text)`)
  // One card due just after midnight on each of the next ten days, and one late last night.
  for (const days of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    db.prepare('insert into nuggets (id, prompt, body, due_at, created_at) values (?, ?, ?, ?, ?)').run(`card${days}`, 'Which year?', '1066', at(days - 2, days < 0 ? 23 : 0, 20).toISOString(), at(-30, 9).toISOString())
  // Studied every day from the Monday before to the Monday after, late in the evening.
  for (let days = -6; days <= 1; days++) db.prepare('insert into review_log (item_id, reviewed_at, grade, ms) values (?, ?, 3, 5000)').run('card0', at(days, 21).toISOString())
  const read = async (): Promise<Awaited<ReturnType<typeof studyReadInParts>>> => studyReadInParts(db, async () => {})
  assert.deepEqual((await read()).due.slice(0, 11), [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], 'a card a day, last night’s with today’s')

  // Monday night, the day after.
  mock.timers.setTime(at(1, 22).getTime())
  const after = await read()
  assert.deepEqual([after.days.reviewed, after.days.of], [8, 8], 'eight days studied, of the eight since the first')
  assert.equal(after.growth.at(-1)!.end, dayKey(at(1, 12)), 'the last week ends today')
  assert.match(offerWords(at(0, 0, 30).toISOString(), 600, at(1, 0, 10)), /^A recording from yesterday/)
  mock.timers.reset()
}
