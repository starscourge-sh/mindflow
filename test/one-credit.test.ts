// Run with: node --test test/one-credit.test.ts
// A person drags quotes about on a commonplace page. Before 18 Dec each join of two lists saved the second list's
// credit into the first's note again, so Leonardo's credit stood five times under Seneca's (editor-stress crowd,
// sheet 08). Opened now, the note keeps each credit once; a note whose own words repeat nothing is left as written.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oneCredit } from '../src/renderer/src/lib/one-credit.ts'

const seneca = 'letter, about 65 AD\nfrom Seneca’s Letter 84, On gathering ideas, tr. Richard M. Gummere'
const leonardo = 'notebook, 1508\nfrom Leonardo’s notebooks, tr. Jean Paul Richter'

test('a credit saved again and again under another is kept once, the other untouched', () => {
  assert.equal(oneCredit([seneca, leonardo, leonardo, leonardo, leonardo].join('\n')), `${seneca}\n${leonardo}`)
  assert.equal(oneCredit([leonardo, leonardo].join('\n')), leonardo)
})

test('a note in the person’s own words is never changed, a short word said twice included', () => {
  for (const own of [seneca, `${seneca}\n${leonardo}`, 'yes\nyes', 'read again\nlater\nread again', `${leonardo}\n${seneca}\n${leonardo}`]) assert.equal(oneCredit(own), own)
})
