// Run with: node --test test/dated.test.ts
// A history reader dates notes the way people write dates: a year, years, a month, a day in either order, or a
// stretch between two. Each must read as the days it covers, and only a single day counts for "Dated this day".
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { readDated } from '../src/main/dated.ts'

test('dates as people write them read as the days they cover, and nonsense reads as nothing', () => {
  assert.deepEqual(readDated('1831'), { from: '1831-01-01', to: '1831-12-31', day: false })
  assert.deepEqual(readDated('1818 to 1831'), { from: '1818-01-01', to: '1831-12-31', day: false })
  assert.deepEqual(readDated('1818–1831'), { from: '1818-01-01', to: '1831-12-31', day: false })
  assert.deepEqual(readDated('1818-1831'), { from: '1818-01-01', to: '1831-12-31', day: false })
  assert.deepEqual(readDated('February 1992'), { from: '1992-02-01', to: '1992-02-29', day: false })
  assert.deepEqual(readDated('12 March 1990'), { from: '1990-03-12', to: '1990-03-12', day: true })
  assert.deepEqual(readDated('March 12, 1990'), { from: '1990-03-12', to: '1990-03-12', day: true })
  assert.deepEqual(readDated('1990-03-12'), { from: '1990-03-12', to: '1990-03-12', day: true })
  assert.deepEqual(readDated('12 March 1990 to 3 April 1991'), { from: '1990-03-12', to: '1991-04-03', day: false })
  for (const wrong of ['', 'soon', '31 February 1990', '1831 to 1818', 'Marchember 1990']) assert.equal(readDated(wrong), null, wrong)
})
