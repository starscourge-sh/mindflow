// Run with: node --test test/length-words.test.ts
// One reader for every box that asks how long (src/main/length-words.ts). ⌘K heard "I have 20" and not "I have 1 hour";
// quick capture heard "timer 1h30m" and not "timer 1h30", "timer 1:30" or "timer 90" (22 Dec): each had its own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { minutesRead } from '../src/main/length-words.ts'
import { fitsHeard, focusHeard, timerFrom } from '../src/renderer/src/lib/timer.ts'
import { commandFor, lengthApart } from '../src/main/task-words.ts'
import { readEvent } from '../src/main/event-words.ts'

const HOUR_AND_HALF = ['1h30', '1h30m', '1h 30', '1h 30m', '1 h 30 min', '1 hour 30 minutes', '1.5h', '1.5 hours', '1:30', '90', '90m', '90 min', 'an hour and a half']

test('an hour and a half, written any way a person writes it, is the same in every box that asks how long', () => {
  for (const said of HOUR_AND_HALF) {
    assert.equal(minutesRead(said), 90, said)
    assert.equal(timerFrom(`timer ${said}`)?.ms, 90 * 60_000, `timer ${said}`)
    assert.equal(focusHeard(`focus ${said}`), 90, `focus ${said}`)
    assert.equal(fitsHeard(`I have ${said}`), 90, `I have ${said}`)
  }
  assert.equal(fitsHeard('i’ve got about an hour free'), 60)
  assert.equal(fitsHeard('i have 1 hour'), 60)
  // A task's length after "~", its open page's box, and an event's "for".
  assert.deepEqual(lengthApart('Prep for the interview ~1h30'), { text: 'Prep for the interview', minutes: 90 })
  const task = { dueAt: new Date(2026, 11, 22, 15).toISOString(), allDay: 0 } as Parameters<typeof commandFor>[1]
  assert.deepEqual(commandFor('make it 1h30', task), { kind: 'length', minutes: 90 })
  assert.deepEqual(commandFor('push 1h30', task), { kind: 'move', due: new Date(2026, 11, 22, 16, 30).toISOString(), allDay: false })
  const event = readEvent('Lunch with Sam tomorrow 1pm for 1h30', new Date(2026, 11, 22, 9))
  assert.equal((Date.parse(event.end!) - Date.parse(event.start!)) / 60_000, 90)
})

test('a power user names the timer, before or after its length, and the words lit are only the ones that made it', () => {
  assert.deepEqual([timerFrom('timer 1h30 essay')?.goal, timerFrom('timer essay 1h30')?.goal, timerFrom('1h30 essay')?.goal], ['essay', 'essay', 'essay'])
  assert.equal(timerFrom('1m 30s egg')?.ms, 90_000)
  assert.deepEqual(timerFrom('timer 90')?.spans, [{ from: 0, to: 8 }])
})

test('words that only start with a number stay a note, a search or a time of day', () => {
  for (const said of ['90', '1:30 call mum', 'an hour later', '3 essays', '2p stamps', 'start 3', 'start 3 essays', 'timer 4x25', 'timer 1:30 pm']) assert.equal(timerFrom(said), null, said)
  for (const said of ['90', '20 mice', 'i have 3 ideas', 'have a look', '1984']) assert.equal(fitsHeard(said), null, said)
  assert.equal(minutesRead('1h 5 essays'), null)
  assert.equal(readEvent('Table for 4 people tomorrow 7pm', new Date(2026, 11, 22, 9)).ends, false)
})
