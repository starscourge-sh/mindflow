import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
const { check, done } = checks()
const c = await sandbox({ width: 1500, height: 900 })
const h = c.h; const wait = (ms) => h.waitForTimeout(ms)
h.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 1500)) })
h.on('pageerror', (e) => console.log('PAGEERR', String(e.stack ?? e).slice(0, 2500)))
try {
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Michelangelo', { delay: 20 }); await wait(1200)
  await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Michelangelo' }).first().click(); await wait(2500)
  await h.locator('[data-open] .ProseMirror p', { hasText: 'One figure from the ceiling' }).first().click(); await h.keyboard.press('End')
  await h.keyboard.type(' A line added today.', { delay: 15 }); await wait(2500)
  await h.locator('[data-open] [data-note-head] [aria-label="More"]').last().click(); await wait(500)
  await h.locator('[role="menu"][data-state="open"] [data-menu-line="Version history"]').last().click(); await wait(2000)
  const more = h.getByText('Show what went wrong'); if (await more.count()) { await more.first().click(); await wait(500) }
  console.log('BOX', (await h.evaluate(() => document.body.innerText)).slice(0, 3000))
  check('ran', true)
} catch (e) { console.log('THREW', String(e).slice(0, 300)); check('ran', false) }
done()
