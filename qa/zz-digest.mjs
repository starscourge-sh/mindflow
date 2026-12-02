// A look script, not a test (work list 303, 310, 311, 244): screenshots for the lead to read by eye. Stats' three tabs
// (each one span), then the month's, week's and year's digest page by page, then the share sheet in its three shapes
// (Spread, Square, Story) drawn as a stamp. Every loop is capped; the app is closed in `finally`.
//   qa/run-one.sh out-gate zz-digest QA_SHOTS=/tmp/digest-shots
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? '/tmp/zz-digest'
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1400, height: 900 })
const { h, v, go } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = (name) => h.screenshot({ path: join(SHOTS, `${name}.png`) })
try {
  await v('settings:set', { motion: false })
  await go('stats')
  await wait(1500)
  for (const [chip, name] of [['now', 'glance'], ['month', 'month'], ['year', 'year']]) {
    await h.locator(`[data-chips="stats"] [data-chip="${chip}"]`).first().click()
    await wait(1200)
    // The whole column, top to bottom, a screen at a time (at most 8).
    const tall = await h.evaluate(() => document.querySelector('[data-page-scroll], main [class*="overflow-y-auto"]')?.scrollHeight ?? 0)
    for (let at = 0, n = 0; n < 8; n++, at += 800) {
      await h.evaluate((y) => document.querySelector('[data-page-scroll], main [class*="overflow-y-auto"]')?.scrollTo(0, y), at)
      await wait(300)
      await shot(`stats-${name}-${n}`)
      if (at + 800 >= tall) break
    }
    const zeros = await h.$$eval('section[data-group]', (all) => all.filter((one) => /(^|\s)0\s+(things?|cards?|tasks?|steps?|gems?|captures?|days?)\b/.test(one.innerText)).map((one) => one.dataset.group))
    check(`Stats "${name}": no card says a 0`, !zeros.length, zeros.join(', '))
    check(`Stats "${name}": its one digest in the bar`, (await h.locator('[data-stats-recap] button').count()) === 1)
  }

  // Each span's digest, every page (at most 20).
  const month = await h.evaluate(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return `month:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
  const monday = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7); return `week:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const year = await h.evaluate(() => `year:${new Date().getFullYear()}`)
  for (const id of [month, monday, year]) {
    await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), id)
    await h.waitForSelector('[data-wrap-card]:not([data-wrap-card="loading"])', { timeout: 20000 }).catch(() => {})
    await wait(1500)
    const kinds = []
    for (let i = 0; i < 20; i++) {
      const kind = await h.getAttribute('[data-wrap-story]', 'data-wrap-card').catch(() => 'gone')
      kinds.push(kind)
      await shot(`digest-${id.replace(':', '-')}-${String(i).padStart(2, '0')}-${kind}`)
      const next = h.locator('button[aria-label="Next page"]')
      if (!(await next.count()) || (await next.isDisabled())) break
      await next.click({ force: true })
      await wait(900)
    }
    console.log(`     ${id}: ${kinds.join(' > ')}`)
    const said = await h.evaluate(() => document.querySelector('[data-wrap-story]')?.innerText ?? '')
    check(`${id}: the last page says no 0`, !/(^|\s)0\s+(things?|gems?|cards?|days?|tasks?)\b/.test(said), said.slice(0, 200))
    // The share sheet, from the last page's foot, in each shape.
    if (await h.locator('[data-wrap-share]').count()) {
      await h.locator('[data-wrap-share]').click()
      await h.waitForSelector('[data-share-card] [data-card-canvas]', { timeout: 5000 }).catch(() => {})
      for (const size of ['spread', 'square', 'story']) {
        await h.locator(`[data-card-size="${size}"]`).click().catch(() => {})
        await wait(700)
        await shot(`share-${id.replace(':', '-')}-${size}`)
      }
      await h.keyboard.press('Escape')
      await wait(400)
    }
    await h.keyboard.press('Escape')
    await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).catch(() => {})
    await wait(500)
  }

  // Home: no "card by card" line, only the digest.
  await go('home')
  await wait(1200)
  check('Home announces no old month slideshow', !(await h.locator('[data-home-your-month]').count()))
  await shot('home')
  check('no page errors', !c.errors.length, c.errors.slice(0, 2).join(' | '))
} finally {
  await c.close()
}
done()
