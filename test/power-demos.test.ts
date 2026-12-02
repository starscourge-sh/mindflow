// Run with: node --test test/power-demos.test.ts
// A first-timer opens “What Haligtree can do” to learn what the app does. Every card there must show its feature
// working; a card with no demo draws an empty dark sheet on its painting (owner, 2 Dec, on “A ribbon to keep your
// place”: "...?"). The cards are lib/powers.ts's POWERS; their demos are power-demos.tsx's DEMOS, by the same id.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const powers = readFileSync('src/renderer/src/lib/powers.ts', 'utf8')
const demos = readFileSync('src/renderer/src/components/haligtree/power-demos.tsx', 'utf8')

test('every card on What Haligtree can do has a demo', () => {
  const list = powers.slice(powers.indexOf('export const POWERS'))
  const ids = [...list.matchAll(/\{ id: '([^']+)'/g)].map((one) => one[1])
  assert.ok(ids.length > 100, `read ${ids.length} cards from lib/powers.ts`)
  const table = demos.slice(demos.indexOf('export const DEMOS'))
  const has = new Set(
    [...table.matchAll(/(?:^|[\s,{])'?([\w]+)'?: \w+Demo\b/g)].map((one) => one[1])
  )
  const missing = ids.filter((id) => !has.has(id))
  assert.deepEqual(
    missing,
    [],
    `these cards draw an empty sheet: add a demo to DEMOS in power-demos.tsx for ${missing.join(', ')}`
  )
})
