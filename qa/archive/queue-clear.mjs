// An everyday reader whose Up next has grown long (the user, 25 Nov: "Up next (8 here) must be emptied row by row").
// They press "Clear all N from Up next" at its foot: the queue empties, every note stays where it was, and ⌘Z puts
// the rows back in their order. Then, as a power user on keys, ⌘A and ⌫ over the list empty it the same way, and ⌘Z
// again brings it back. Last, a sideways two-finger swipe on a row takes nothing off (swipe-to-remove is gone).
//
//   cp -cR <seeded sandbox> <copy>
//   QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/queue-clear.mjs
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1180, height: 800 })
const { h, v } = c
const wait = (ms = 400) => h.waitForTimeout(ms)
const order = async () => (await v('queue')).queue.map((row) => row.itemId)
const until = async (ask) => { for (let i = 0; i < 40; i++) { if (await ask()) return true; await wait(100) } return ask() }

try {
  // A queue of at least five, from the sandbox's own notes, if it has fewer.
  if ((await order()).length < 5) {
    const ids = (await h.evaluate(() => window.api.captures.list())).slice(0, 6).map((one) => one.id)
    await v('queue:add', ids, false)
  }
  const was = await order()
  const notes = (await h.evaluate(() => window.api.captures.list())).length
  await c.go('queue'); await wait(800)

  // The button at Up next's foot says how many it clears.
  const button = h.locator('[data-queue-clear-next]')
  check('"Clear all N from Up next" sits at the foot of Up next', (await button.count()) === 1 && (await button.textContent()).includes(`${was.length}`), await button.textContent().catch(() => 'none'))
  await button.click()
  check('pressed, Up next is empty', await until(async () => (await order()).length === 0), JSON.stringify(await order()))
  check('every note stays where it was', (await h.evaluate(() => window.api.captures.list())).length === notes)
  await h.mouse.move(5, 5)
  await h.keyboard.press('Meta+z')
  check('⌘Z puts every row back, in its order', await until(async () => JSON.stringify(await order()) === JSON.stringify(was)), JSON.stringify(await order()))
  await wait(600)

  // ⌘A then ⌫ over the list, the pointer on it so the keys go to Up next.
  const first = h.locator('[data-queue-row]').first()
  const box = await first.boundingBox()
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await h.keyboard.press('Meta+a'); await wait()
  await h.keyboard.press('Backspace')
  check('⌘A then ⌫ empties Up next', await until(async () => (await order()).length === 0), JSON.stringify(await order()))
  await h.keyboard.press('Meta+z')
  check('⌘Z brings them all back, in order', await until(async () => JSON.stringify(await order()) === JSON.stringify(was)), JSON.stringify(await order()))
  await wait(600)

  // A sideways swipe on a row: nothing comes off, and the row never slides out of its column.
  const row = await h.locator('[data-queue-row]').first().boundingBox()
  await h.mouse.move(row.x + row.width / 2, row.y + row.height / 2)
  for (let i = 0; i < 12; i++) (await h.mouse.wheel(-30, 0), await wait(16))
  // The swipe may now take the page back, as it does everywhere: then no row is left to slide.
  const shift = await h.evaluate(() => { const one = document.querySelector('[data-queue-row]'); return one ? getComputedStyle(one).transform : 'none' })
  await wait(800)
  check('a sideways swipe on a row takes nothing off the queue', (await order()).length === was.length, `${(await order()).length} of ${was.length}`)
  check('the row never slides sideways', shift === 'none', shift)

  check('no errors', c.errors.length === 0, c.errors.slice(0, 2).join(' | '))
} finally {
  await c.close()
}
done()
