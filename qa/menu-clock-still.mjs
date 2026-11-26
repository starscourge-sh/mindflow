// An everyday writer on a big book types steadily in a note for a minute and a half. The menu bar's half-minute
// clock (the due count, the goal cards) must never hold the main process 50 ms or more meanwhile: main answers every
// window, so each such hold is a moment no window can open a note or save. It counted every card again after each
// save of the note (19 to 25 Nov freeze logs: 100 to 500 ms, once 6.5 s). Read from main's own table of stalls.
//   qa/run-one.sh out-x menu-clock-still+book      (a copy of a real book: its cards are what cost)
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860, seeded: false })
const { h, electron } = c
const clock = () => electron.evaluate(() => globalThis.mainStalls().rows.filter((row) => /every 30000 ms/.test(row.name)).map((row) => ({ name: row.name, calls: row.calls, worst: row.worst, slow: row.slow })))
try {
  await c.v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})
  // A note of its own to type in, opened as a person opens one.
  const id = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Notes from today' }] }] } }))
  await c.send('capture', id); await h.waitForTimeout(2500)
  const ed = h.locator('.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)').first()
  await ed.click(); await h.keyboard.press('Meta+ArrowDown')
  const before = await clock()
  // 95 s of typing, a sentence every 5 s (each one saved), so three ticks of the clock fall among the saves.
  for (let i = 0; i < 19; i++) {
    await h.keyboard.press('Enter')
    await h.keyboard.type(`Line ${i + 1}: a thought written down as it came.`, { delay: 12 })
    await h.waitForTimeout(5000 - 600)
  }
  const after = await clock()
  const calls = after.reduce((n, row) => n + row.calls, 0) - before.reduce((n, row) => n + row.calls, 0)
  // Only the holds while typing: the clock's first count, as the app starts, is not counted here.
  const slowOf = (rows) => rows.reduce((n, row) => n + (row.slow ?? 0), 0)
  console.log(JSON.stringify(after))
  check('the half-minute clocks ran while typing', calls >= 3, `${calls} runs`)
  check('none of them held main 50 ms or more while typing', slowOf(after) === slowOf(before), after.map((row) => `${row.name}: worst ${row.worst} ms, ${row.slow ?? 0} slow`).join('; '))
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
