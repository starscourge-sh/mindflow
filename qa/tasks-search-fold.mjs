// A first-timer on a small window (900 wide) opens a project in Tasks. The bar has its tabs, List | Board, and the
// search: with too little room the search is its magnifier alone, never a field squeezed to "Fi". They click it: it
// glides open and takes the keys; they type and the list narrows; Esc empties it and it folds back. A power user
// then presses ⌘F with the list in front of them and the field opens the same way.
//   qa/run-one.sh out-x tasks-search-fold
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 900, height: 760 })
const { h, v, go, errors, electron } = c
const sql = (q, ...args) => electron.evaluate((_, [q, args]) => globalThis.qaFeedSql(q, ...args), [q, args])
try {
  await v('settings:set', { sounds: false })
  const hab = (await sql("select id from projects where name like '%Hab%' limit 1"))[0]?.id
  await go('projects')
  await c.send('project', hab)
  await h.waitForTimeout(1500)
  const search = h.locator('label[data-list-search="fold"]').first()
  await search.waitFor({ timeout: 10_000 })
  const shut = await search.boundingBox()
  check('with little room the search is its magnifier alone', shut && shut.width <= 30, shut?.width)
  await search.click()
  await h.waitForTimeout(400)
  const open = await search.boundingBox()
  const typing = await h.evaluate(() => document.activeElement?.closest('label[data-list-search]') !== null)
  check('clicked, it glides open and takes the keys', open && open.width >= 120 && typing, `${open?.width} ${typing}`)
  const before = await h.locator('[data-task-row]').count()
  await h.keyboard.type('potato')
  await h.waitForTimeout(500)
  const after = await h.locator('[data-task-row]').count()
  check('typing narrows the list', after > 0 && after < before, `${before} to ${after}`)
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  check('Esc empties it and it folds back', ((await search.boundingBox())?.width ?? 99) <= 30)
  await h.keyboard.press('Meta+f')
  await h.waitForTimeout(400)
  const keyed = await h.evaluate(() => document.activeElement?.closest('label[data-list-search]') !== null)
  check('⌘F opens it with the keys in it', keyed)
  check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
