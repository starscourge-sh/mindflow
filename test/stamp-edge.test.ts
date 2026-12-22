// Run with: node --test test/stamp-edge.test.ts
// The owner's dev app took in a new version and a goal's window threw "Cannot access 'cutTo' before initialization" 139
// times (22 Dec): the postcard cuts its edge as it loads, so the file it asks must itself need nothing of the app's.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cutTo, stampEdge } from '../src/renderer/src/components/haligtree/stamp-edge.ts'

test('the postcard cuts its edge while the rest of the app is still loading', () => {
  const file = readFileSync('src/renderer/src/components/haligtree/stamp-edge.ts', 'utf8')
  assert.deepEqual([...file.matchAll(/^import (?!type )/gm)], [], 'stamp-edge.ts imports something')
  const edge = stampEdge(33, 22, 33 / 42)
  // A bite for every step round it, and the line closed.
  assert.equal([...edge.matchAll(/A/g)].length, 2 * (42 + 28))
  assert.ok(edge.startsWith('M0.00 0.00') && edge.endsWith('Z'))
  assert.match(String(cutTo(edge, 33, 22).maskImage), /^url\("data:image\/svg\+xml,/)
})
