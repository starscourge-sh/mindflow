// Your pace through a book (main/pace.ts): the day you finish at the pages a day you go at, from the pages really read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { finishBy } from '../src/main/pace.ts'

test('two days of reading say when you finish', () => {
  // A book taken up again at p. 81: 20 pages that day and 20 over the two days after, so 10 a day; 80 left: 8 days on from 3 Nov.
  assert.equal(finishBy([{ day: '2026-11-01', pages: 20, from: 81 }, { day: '2026-11-03', pages: 20, from: 101 }], 120, 200, '2026-11-03'), '2026-11-11')
})
test('a jump to the index near the back is a page read, not a book read', () => {
  // 10 pages one day, 10 the next and a look at p. 190 of 200: 11 a day, 179 left, 17 days more. Never done tomorrow.
  assert.equal(finishBy([{ day: '2026-11-01', pages: 10, from: 1 }, { day: '2026-11-02', pages: 11, from: 11 }], 190, 200, '2026-11-02'), '2026-11-19')
})
test('one day, no pages gone, a finished book or a year away say nothing', () => {
  assert.equal(finishBy([{ day: '2026-11-01', pages: 10, from: 1 }], 10, 200, '2026-11-01'), null)
  assert.equal(finishBy([], 10, 200, '2026-11-02'), null)
  assert.equal(finishBy([{ day: '2026-11-01', pages: 10, from: 1 }, { day: '2026-11-02', pages: 190, from: 11 }], 200, 200, '2026-11-02'), null)
  assert.equal(finishBy([{ day: '2026-01-01', pages: 10, from: 1 }, { day: '2026-11-02', pages: 1, from: 11 }], 11, 2000, '2026-11-02'), null)
})
