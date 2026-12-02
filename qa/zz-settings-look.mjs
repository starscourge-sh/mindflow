// A look script for the lead (items 263, 264, 265): pictures to read by eye, not a pass/fail probe.
//   1. Every Settings sample, section by section, in light and dark (each row with a sample, as its own picture).
//   2. “Accent” under Theme: a hue pointed at (tried on the theme tiles and the dial), then picked, then the theme's own again.
//      The sandbox has no book colour, so the row is not there: run once more on a copy of a real book for this part
//      (QA_ARGS= QA_DATA=<a clone of book-master>); the script says SKIP when the row is missing.
//   3. The book menu at the sidebar's foot: its "Sidebar" row (two icon segments, each with its card beside the menu), then Right picked and Left again, a frame every 50 ms
//      across each glide.
//
//   qa/run-one.sh out-gate zz-settings-look QA_SHOTS=/tmp/settings-look
import { mkdirSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? '/tmp/zz-settings-look'
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 800, seeded: process.env.QA_ARGS === '--sandbox' })
const { h } = c
const name = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
// Frames every 50 ms for `ms`, of the whole window: at most 30, so the loop always ends.
const film = async (tag, ms = 700) => {
  for (let i = 0; i < Math.min(30, Math.ceil(ms / 50)); i++) {
    const at = Date.now()
    await h.screenshot({ path: `${SHOTS}/${tag}-${String(i).padStart(2, '0')}.png` })
    await h.waitForTimeout(Math.max(0, 50 - (Date.now() - at)))
  }
}
try {
  // 1. Every sample, light then dark.
  await c.go('settings')
  const sections = await h.locator('[data-section]').evaluateAll((all) => all.map((one) => one.dataset.section))
  check('Settings shows its sections', sections.length > 3, sections.join(', '))
  let shot = 0
  for (const look of ['light', 'dark']) {
    await c.look(look)
    for (const section of sections) {
      await h.locator(`[data-section="${section}"]`).first().click()
      await h.waitForTimeout(500)
      const rows = h.locator('[data-setting]').filter({ has: h.locator('[data-choices], [data-win], [data-theme-tiles], [data-accent-row], [data-preview], [aria-hidden="true"]:not(svg)') })
      const count = Math.min(await rows.count(), 60)
      for (let i = 0; i < count; i++) {
        const row = rows.nth(i)
        const title = (await row.getAttribute('data-setting-title')) ?? `row-${i}`
        await row.scrollIntoViewIfNeeded().catch(() => {})
        await row.screenshot({ path: `${SHOTS}/sample-${look}-${name(section)}-${String(i).padStart(2, '0')}-${name(title)}.png` }).then(() => shot++, () => {})
      }
    }
  }
  check('every sample photographed in light and dark', shot > 20, `${shot} pictures`)
  await c.look('light')

  // 2. Accent: pointed at, then picked, then back to the theme's own.
  await h.locator('[data-section="Appearance"]').first().click().catch(() => {})
  await h.waitForTimeout(500)
  const row = h.locator('[data-accent-row]')
  if (!(await row.count())) console.log('SKIP accent: no “Accent” row here (the sandbox has no book colour); run again with QA_ARGS= on a copy of a real book')
  else {
    await row.scrollIntoViewIfNeeded()
    await h.locator('[data-theme-tiles]').scrollIntoViewIfNeeded()
    await h.screenshot({ path: `${SHOTS}/accent-0-rest.png` })
    await h.locator('[data-accent="green"]').hover()
    await h.waitForTimeout(350)
    const tried = await h.evaluate(() => [document.documentElement.dataset.accentTry, getComputedStyle(document.querySelector('[data-tile-accent]')).backgroundColor, getComputedStyle(document.querySelector('[data-dial-accent]')).backgroundColor])
    check('a hue pointed at is tried on the tiles and the dial', tried[0] === 'green' && tried[1] === tried[2], tried.join(' | '))
    await h.screenshot({ path: `${SHOTS}/accent-1-pointed-green.png` })
    await h.mouse.move(5, 5)
    await h.waitForTimeout(350)
    check('leaving the row puts the tiles back', !(await h.evaluate(() => document.documentElement.dataset.accentTry)))
    await h.locator('[data-accent="purple"]').click()
    await h.waitForTimeout(500)
    check('a hue picked is the open book’s colour', (await h.evaluate(() => document.documentElement.dataset.bookHue)) === 'purple')
    await h.screenshot({ path: `${SHOTS}/accent-2-picked-purple.png` })
    await h.locator('[data-accent="own"]').click()
    await h.waitForTimeout(500)
    await h.screenshot({ path: `${SHOTS}/accent-3-theme-own.png` })
  }

  // 3. The book menu's Left / Right, and the glide across.
  await c.go('home')
  for (const [side, back] of [['right', 'left'], ['left', 'right']]) {
    await h.getByRole('button', { name: 'Haligtree menu' }).click()
    await h.waitForTimeout(300)
    await h.screenshot({ path: `${SHOTS}/menu-${back}-open.png` })
    check(`the menu lights the side on show (${back})`, (await h.locator(`[data-side-pick="${back}"]`).getAttribute('aria-checked')) === 'true')
    // One row with the menu's others: its icon on the same left edge as "Customize sidebar…"'s, the same height.
    const rows = await h.evaluate(() => {
      const pair = document.querySelector('[data-side-pair]')
      const near = document.querySelector('[data-peek="customize"]')
      const icon = (el) => el.querySelector('[data-menu-icon]').getBoundingClientRect().left
      // Its control ends where the shortcuts end (⌥⌘S on "Safe mode", ? on "Keyboard shortcuts").
      const keys = document.querySelector('[data-peek="shortcuts"] [data-slot="dropdown-menu-shortcut"]').getBoundingClientRect().right
      const seg = document.querySelector('[data-side-pick="right"]').parentElement.getBoundingClientRect().right
      return { edge: Math.round(icon(pair) - icon(near)), tall: Math.round(pair.getBoundingClientRect().height - near.getBoundingClientRect().height), end: Math.round(seg - keys) }
    })
    check('the Sidebar row starts, ends and stands as the rows beside it', rows.edge === 0 && rows.tall === 0 && rows.end === 0, `left ${rows.edge}px, right ${rows.end}px, height ${rows.tall}px off`)
    // The segment not lit, pointed at: the menu's own card beside it says what it does (no tip opens inside a menu).
    await h.locator(`[data-side-pick="${side}"]`).hover()
    await h.waitForTimeout(900)
    check(`pointing at "${side}" shows its card`, /Sidebar on the/.test((await h.locator('[data-menu-peek]').textContent().catch(() => '')) ?? ''))
    await h.screenshot({ path: `${SHOTS}/menu-${back}-card-${side}.png` })
    await h.locator(`[data-side-pick="${side}"]`).click()
    await film(`glide-to-${side}`)
    const at = await h.evaluate(() => document.querySelector('aside[data-book-tint]').getBoundingClientRect().left)
    check(`the sidebar ends on the ${side}`, side === 'right' ? at > 600 : at < 100, `left ${Math.round(at)}`)
  }
} finally {
  if (c.errors.length) console.log(c.errors.join('\n'))
  await c.close()
}
done()
