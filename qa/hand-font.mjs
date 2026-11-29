// An everyday user finds their digest's handwriting hard to read. They open Settings › Appearance, find "Handwriting" with
// the type settings, see each hand write "Lines worth keeping" in its own tile, and click Kalam. Then they open their
// month's digest in ⌘K and turn to the page of lines they kept: every line is written in Kalam (its computed font-family
// starts with Kalam), not La Belle Aurore. Reopened after a reload, the hand is still Kalam.
//   qa/run-one.sh out-x hand-font [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h, v, send, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `hand-${name}.png`) })
/** Every kept line on the page showing: its words and the face it is drawn in. */
const hands = () => h.evaluate(() => [...([...document.querySelectorAll('[data-wrap-sheet]')].at(-1)?.querySelectorAll('[data-wrap-hand]') ?? [])]
  .map((one) => ({ text: one.getAttribute('aria-label'), font: getComputedStyle(one).fontFamily })))

try {
  await v('settings:set', { sounds: false, hintRate: 0 }); await wait(600)
  await send('view', 'settings')
  await h.waitForSelector('[data-sections] [data-section="Appearance"]', { timeout: 10000 })
  await h.locator('[data-sections] [data-section="Appearance"]').click(); await wait(900)
  const row = h.locator('[data-setting-title="Handwriting"]')
  await row.scrollIntoViewIfNeeded(); await wait(500)
  const tiles = await row.locator('[data-choice]').evaluateAll((all) => all.map((one) => ({ id: one.getAttribute('data-choice'), on: one.getAttribute('aria-checked'), words: one.querySelector('[data-preview]')?.textContent?.trim(), font: getComputedStyle(one.querySelector('[data-preview] span') ?? one).fontFamily })))
  check('Handwriting offers six hands, Caveat chosen to start', tiles.length === 6 && tiles.find((one) => one.on === 'true')?.id === 'caveat', JSON.stringify(tiles.map((one) => [one.id, one.on])))
  check('…each tile writes "Lines worth keeping" in its own hand', tiles.every((one) => one.words === 'Lines worth keeping') && new Set(tiles.map((one) => one.font)).size === 6, JSON.stringify(tiles.map((one) => one.font)))
  await shot('01-settings')

  await row.locator('[data-choice="kalam"]').click(); await wait(500)
  check('clicking Kalam chooses it at once', (await row.locator('[data-choice="kalam"]').getAttribute('aria-checked')) === 'true' && (await h.evaluate(() => document.documentElement.dataset.hand)) === 'kalam')
  await shot('02-kalam-picked')

  // The month's digest, found in ⌘K (“Your month’s digest”), turned to its page of lines.
  const lines = async () => {
    await h.keyboard.press('Meta+k'); await wait(500)
    await h.keyboard.type("Your month's digest", { delay: 15 }); await wait(600)
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 }); await wait(900)
    for (let i = 0; i < 20 && (await h.locator('[data-wrap-story]').getAttribute('data-wrap-card')) !== 'lines'; i++) {
      await h.locator('button[aria-label="Next page"]').click({ force: true }); await wait(900)
    }
    await wait(1200)
    const said = await hands()
    await h.keyboard.press('Escape')
    await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 })
    return said
  }
  const first = await lines()
  check('the month\'s digest has a page of kept lines', first.length > 0, JSON.stringify(first))
  check('…every line written in Kalam', first.length > 0 && first.every((one) => /^"?Kalam/.test(one.font)), JSON.stringify(first.map((one) => one.font)))

  // Reloaded, the window wears Kalam from the start.
  await h.reload(); await h.waitForSelector('[data-sections], main', { timeout: 15000 }); await wait(1500)
  check('after a reload the hand is still Kalam', (await h.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mf-hand').trim())).replace(/^['"]/, '').startsWith('Kalam'))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
