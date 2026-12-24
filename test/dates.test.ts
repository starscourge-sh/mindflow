// Run with: node --test test/dates.test.ts
// "Today" and "yesterday" go by the calendar, never by 24 hours.
process.env.TZ = 'Europe/London'
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
const { age, ago, heldFor, daysAgo, when, short, moment, dated, clock, useTwelveHour, spelled, hourWords, clockInName, weekNumber } = await import('../src/main/dates.ts')

test('a moment late last night is yesterday, even under 24 hours ago', () => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-07T09:00:00+01:00') })
  try {
    const lastNight = '2026-10-06T22:00:00+01:00'
    assert.equal(daysAgo(lastNight), 1)
    assert.equal(ago(lastNight), 'yesterday')
    assert.equal(heldFor(lastNight), 'open since yesterday')
    assert.equal(ago('2026-10-07T00:30:00+01:00'), 'today')
    assert.equal(heldFor('2026-10-07T00:30:00+01:00'), 'open since today')
    // Two to six days back: counted, as a longer wait is, so two questions in a list compare at a glance.
    assert.equal(heldFor('2026-10-05T23:00:00+01:00'), 'open for 2 days')
    assert.equal(ago('2026-10-04T12:00:00+01:00'), '3 days ago')
    assert.equal(heldFor('2026-09-20T12:00:00+01:00'), 'open for 2 weeks')
    // A list says the same day in its short form: thirty-four hours read “1d” there and “2 days” on the page (24 Dec).
    assert.equal(age('2026-10-05T23:00:00+01:00'), '2d')
    assert.equal(age(lastNight), '11h')
  } finally {
    mock.timers.reset()
  }
})

test('a date in another year says its year, so 1999 never reads like this year', () => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-07T09:00:00+01:00') })
  try {
    assert.equal(when('1999-01-01T14:00:00Z', false), '1 Jan 1999 14:00')
    assert.equal(when('2025-09-02T12:00:00+01:00'), '2 Sept 2025')
    assert.equal(when('2099-12-31T10:00:00Z'), '31 Dec 2099')
    assert.equal(when('2026-12-31T10:00:00Z'), '31 Dec')
    assert.equal(short('1999-01-01T14:00:00Z', true), '1 Jan 1999')
    assert.equal(moment('2025-03-04T15:00:00Z'), 'Tue 4 Mar 2025, 15:00')
    assert.equal(moment('2026-03-04T15:00:00Z'), 'Wed 4 Mar, 15:00')
    assert.equal(dated('2026-03-04', 'ddd D MMM'), 'Wed 4 Mar')
  } finally {
    mock.timers.reset()
  }
})

test('times follow the Mac: 24 hours to start, 12 once it is set so', () => {
  const at = '2026-10-07T21:05:00+01:00'
  assert.equal(clock(at), '21:05')
  useTwelveHour(true)
  try {
    assert.equal(clock(at), '9:05 PM')
    assert.equal(clock('2026-10-07T00:30:00+01:00'), '12:30 AM')
    // A voice note's file, an hour in Stats, and a recording kept before the clock was changed.
    assert.equal(clockInName(at), '9.05 PM')
    assert.deepEqual([0, 9, 12, 15].map(hourWords), ['midnight', '9 am', 'noon', '3 pm'])
    assert.equal(clock(at, false), '21:05')
  } finally {
    useTwelveHour(false)
  }
  // Focus, Stats and the digest said "3 pm" on a Mac whose every other time read "15:00".
  assert.equal(clockInName(at), '21.05')
  assert.deepEqual([0, 9, 12, 15].map(hourWords), ['midnight', '9:00', 'noon', '15:00'])
})

// The digest's ticket counted from 1 January: the week of 4 January 2027 was No. 2 there and week 1 on the Calendar.
test('a week has one number everywhere, the one the Mac’s Calendar gives it', () => {
  assert.deepEqual(['2026-12-21', '2026-12-28', '2027-01-03', '2027-01-04', '2027-06-07', '2024-12-30'].map((day) => weekNumber(day)), [52, 53, 53, 1, 23, 1])
})

// Home's "Start here", the Journal's day and Close the day each kept their own list of number words; the day's stopped at
// nine and said "several" for ten clues or more.
test('a count in a sentence is said in words up to twelve, then in figures, never "several"', () => {
  assert.equal(spelled(0), 'no')
  assert.equal(spelled(10), 'ten')
  assert.equal(spelled(12), 'twelve')
  assert.equal(spelled(13), '13')
  assert.equal(spelled(1204), '1,204')
})
