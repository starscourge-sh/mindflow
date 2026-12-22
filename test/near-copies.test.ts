import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nearCopies } from '../src/main/near-copies.ts'

/** A picture's print as Vision gives one: 768 numbers, any two pictures about 1 apart, the same one shot twice a hair apart. */
let seed = 7
const next = (): number => ((seed = (seed * 48271) % 2147483647) / 2147483647) - 0.5
const print = (): Float32Array => Float32Array.from({ length: 768 }, () => next() * 0.09)
const again = (one: Float32Array): Float32Array => one.map((n) => n + next() * 0.01)

test('someone with 1,500 pictures opens Files: the copies are gathered while the app goes on answering', async () => {
  const all = Array.from({ length: 1500 }, (_, n): [string, Float32Array] => [`p${n}`, print()])
  all.push(['p3 again', again(all[3][1])], ['p900 again', again(all[900][1])], ['p3 a third time', again(all[3][1])], ['not looked at', new Float32Array()], ['nor this', new Float32Array()])
  let longest = 0
  let last = performance.now()
  let over = false
  const beat = (): void => {
    longest = Math.max(longest, performance.now() - last)
    last = performance.now()
    if (!over) setImmediate(beat)
  }
  setImmediate(beat)
  const groups = await nearCopies(all)
  over = true
  assert.deepEqual(groups, [['p3', 'p3 again', 'p3 a third time'], ['p900', 'p900 again']])
  assert.ok(longest < 120, `nothing else was answered for ${Math.round(longest)} ms`)
})
