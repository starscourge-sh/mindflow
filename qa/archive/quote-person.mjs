// An everyday reader on a quote's page points at who said it, then clicks the name: that person's page opens and the hover card goes with the click (the owner, 9 Dec: "is there a reason clicking on lord henry does not take me to his page").
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, go } = c
try {
  await v('settings:set', { sounds: false })
  let name = null
  // The example book's "Lines from books" folder: quotes, each signed by who said it.
  await h.getByText('Lines from books', { exact: true }).first().click(); await h.waitForTimeout(1500)
  for (let n = 0; n < 6 && !name; n++) {
    const rows = h.locator('[data-folder-item], [data-row], [data-item-row]')
    if ((await rows.count()) <= n) break
    await rows.nth(n).click().catch(() => {}); await h.waitForTimeout(1500)
    const one = h.locator('[data-signed-name]').first()
    if (await one.count()) { name = (await one.innerText()).trim(); await one.hover(); await h.waitForTimeout(1200); await one.click() }
    else { await h.keyboard.press('Meta+['); await h.waitForTimeout(800) }
  }
  await h.waitForTimeout(1500)
  const page = await h.locator('[data-source-name]').first().innerText().catch(() => '')
  const card = await h.locator('[data-note-card], [data-note-preview]').count()
  check('the signed name opens their page', !!name && page.includes(name), JSON.stringify({ name, page }))
  check('no hover card left over the page', card === 0, String(card))
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/signed.png` })
} catch (error) { check('ran', false, String(error).slice(0, 300)) } finally { await c.close(); done() }
