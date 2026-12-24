import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { watchInView } from '../src/renderer/src/lib/in-view.ts'

// A person flings through thousands of cards: the page is busy, and the browser hands over several changes at once,
// "gone" first and "in view" after it. The run on the screen has to be drawn (24 Dec: it stayed an empty stretch).
test('the last of several changes is where things stand, and a list in a box of its own is told ahead too', (t) => {
  let hand: (all: { isIntersecting: boolean }[]) => void = () => undefined
  let asked: Record<string, unknown> = {}
  const world = globalThis as Record<string, unknown>
  // A page on the screen, not one being printed (windows/digest.tsx).
  world.document = { documentElement: { hasAttribute: () => false } }
  t.after(() => (delete world.IntersectionObserver, delete world.document))
  world.IntersectionObserver = class {
    constructor(tell: typeof hand, options: Record<string, unknown>) { hand = tell; asked = options }
    observe(): void {}
    disconnect(): void {}
  }
  const said: boolean[] = []
  watchInView({} as Element, (seen) => void said.push(seen), { ahead: '100% 0px' })
  hand([{ isIntersecting: false }, { isIntersecting: true }])
  hand([{ isIntersecting: true }, { isIntersecting: false }])
  assert.deepEqual(said, [true, false])
  assert.equal(asked.scrollMargin, '100% 0px')
})

// Nobody reads the first of the changes again: every place asks the one watcher, or reads them all.
test('no watcher of what is in view reads the oldest change', () => {
  const root = join(import.meta.dirname, '../src/renderer/src')
  const wrong = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && /new IntersectionObserver\(\s*\(\[/.test(readFileSync(join(root, f), 'utf8')))
  assert.deepEqual(wrong, [])
})
