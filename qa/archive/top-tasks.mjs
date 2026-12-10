// An everyday user who wants five top tasks a day, not three: picks 5 in Today's ⋯ menu, sees five, then back to 3.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const shots = process.env.QA_SHOTS
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, go } = c
const heading = () => h.locator('[data-row-part="Today\'s three"]').first().innerText().catch(() => '')
const places = () => h.evaluate(() => document.querySelectorAll('[data-three], [data-three-slot]').length)
try {
  await v('settings:set', { sounds: false })
  await go('today'); await h.waitForTimeout(1500)
  check('starts as three', /Today’s three/.test(await heading()) && (await places()) === 3, `${await heading()} / ${await places()}`)
  await h.getByRole('button', { name: 'More', exact: true }).last().click(); await h.waitForTimeout(400)
  await h.locator('[data-top-tasks="5"]').click(); await h.waitForTimeout(900)
  await h.keyboard.press('Escape'); await h.waitForTimeout(500)
  check('picked 5: five places under "Today’s five"', /Today’s five/.test(await heading()) && (await places()) === 5, `${await heading()} / ${await places()}`)
  if (shots) await h.screenshot({ path: `${shots}/five.png` })
  await h.getByRole('button', { name: 'More', exact: true }).last().click(); await h.waitForTimeout(400)
  if (shots) await h.screenshot({ path: `${shots}/menu.png` })
  await h.locator('[data-top-tasks="3"]').click(); await h.waitForTimeout(900)
  await h.keyboard.press('Escape'); await h.waitForTimeout(500)
  check('back to 3: three places again', /Today’s three/.test(await heading()) && (await places()) === 3, `${await heading()} / ${await places()}`)
  await go('settings'); await h.waitForTimeout(1200)
  await h.getByText('What comes back to you', { exact: true }).first().click(); await h.waitForTimeout(900)
  const row = h.locator('[data-setting-title="Top tasks"]').first()
  await row.scrollIntoViewIfNeeded(); await h.waitForTimeout(500)
  check('Settings says it in words', /Today’s three/.test(await row.innerText()), (await row.innerText()).slice(0, 120))
  if (shots) await row.screenshot({ path: `${shots}/settings.png` })
} catch (error) {
  check('ran to the end', false, String(error).slice(0, 400))
} finally { await c.close(); done() }
