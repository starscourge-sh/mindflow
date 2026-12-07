// Any note, from quick capture, without the big window (the owner, 7 Dec: "if i took a note, even if its not recent, i
// feel i should be able to quickly reopen it, add to it and close, without having to move to the big app").
// A power user on keys: ⌘K in quick capture, types part of an old note's name, ↵. The note opens in the small window
// as itself, a line typed there is in the same note in the main window, and Esc puts the small window away.
// QA_SHOTS keeps the box with its search out and with the note open.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 820 })
const { page, h } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => page.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
try {
  await h.evaluate(() => window.api.showPrompt()); await wait(1200)
  await page.keyboard.press('Meta+k'); await wait(900)
  const input = page.locator('[data-keeps-size] input').first()
  check('⌘K opens search inside quick capture', await input.isVisible().catch(() => false))
  check('the main window shows no search for it', (await h.locator('[data-keeps-size], [role="dialog"] input[placeholder*="earch"]').count()) === 0)
  await page.keyboard.type('Kepler, drawn', { delay: 30 }); await wait(900)
  if (shots) await page.screenshot({ path: `${shots}/box-search.png` })
  await page.keyboard.press('Enter'); await wait(1500)
  const text = await page.locator(EDITOR).first().textContent().catch(() => '')
  check('↵ opens the old note in the small window', /Kepler's first law/.test(text ?? ''), (text ?? '').slice(0, 80))
  check('search is put away', !(await input.isVisible().catch(() => false)))
  await page.locator(EDITOR).first().click(); await page.keyboard.press('Meta+ArrowDown')
  await page.keyboard.press('Enter'); await page.keyboard.type('Added from the small window', { delay: 20 }); await wait(2000)
  if (shots) await page.screenshot({ path: `${shots}/box-note.png` })
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(1000)
  const boxUrl = page.url()
  const shown = await c.electron.evaluate(({ BrowserWindow }, url) => BrowserWindow.getAllWindows().some((w) => w.isVisible() && w.webContents.getURL() === url), boxUrl)
  check('Esc puts the small window away', !shown, boxUrl)
  await h.getByText('Kepler, drawn', { exact: false }).first().click(); await h.waitForTimeout(1800)
  const big = await h.locator(EDITOR).first().textContent().catch(() => '')
  check('the line typed small is in the same note in the main window', /Added from the small window/.test(big ?? ''))
} finally { await c.close(); done() }
