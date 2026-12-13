import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fsrs, generatorParameters, createEmptyCard, type Grade } from 'ts-fsrs'
import { gradesInOrder } from '../src/main/grade-days.ts'

// An everyday learner keeps missing one card (Good, Good, then Again five times), as the study walk does with the
// Lagrange points. The scheduler, set up as the app's is, offers Good and Easy on the same day ("in 24 hours" on
// both buttons); in order, Easy comes back later than Good, and every button says a later day than the one before.
test('a card missed again and again offers Easy later than Good', () => {
  const s = fsrs(generatorParameters({ request_retention: 0.9, learning_steps: ['10m', '1d'], enable_fuzz: true }))
  let at = new Date('2026-12-01T10:00:00Z')
  let card = createEmptyCard(at)
  for (const grade of [3, 3, 1, 1, 1, 1, 1] as Grade[]) { card = s.repeat(card, at)[grade].card; at = new Date(at.getTime() + 11 * 60000) }
  const record = s.repeat(card, at)
  const raw = Object.fromEntries([1, 2, 3, 4].map((grade) => [grade, record[grade as Grade].card.due]))
  const days = gradesInOrder(raw, at)
  const hours = (grade: number): number => (days[grade].getTime() - at.getTime()) / 3600000
  assert.ok(hours(1) < hours(2) && hours(2) < hours(3) && hours(3) < hours(4), [1, 2, 3, 4].map(hours).join(' < '))
  assert.ok(hours(4) - hours(3) >= 20, `Easy ${hours(4)} h, Good ${hours(3)} h`)
})

// A card well along, with days already a day apart, keeps the scheduler's own days.
test('days already apart are left as the scheduler set them', () => {
  const at = new Date('2026-12-01T10:00:00Z')
  const day = (n: number): Date => new Date(at.getTime() + n * 86400000)
  const days = { 1: new Date(at.getTime() + 600000), 2: day(2), 3: day(3), 4: day(4) }
  assert.deepEqual(gradesInOrder(days, at), days)
})
