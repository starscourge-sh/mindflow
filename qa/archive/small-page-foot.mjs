// An everyday user opens a short page in a small window from its row's menu ("Open in a small window"): the window
// is never shorter than its least height (280px), and its thought bar sits at the window's foot, no empty band of
// paper under it (16 and 18 Nov: "about 100 px blank under the thought bar"); a long page grows the window and the bar
// is still at the foot. Light and dark pictures to SHOTS when given.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/small-page-foot.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'

const { check, done } = checks()
const s = await sandbox({ width: 1200, height: 860 })
const { h, v, go, close, electron } = s
const wait = (ms) => h.waitForTimeout(ms)
const smalls = () => electron.windows().filter((w) => /[?&]small=/.test(w.url()))
const until = async (fn, ms = 8000) => { for (let t = 0; t < ms; t += 100) { const got = await fn(); if (got) return got; await wait(100) } return null }
// Under the bar: from its foot to the window's, in the window's own pixels.
const under = (page) => page.evaluate(() => {
  const dock = document.querySelector('[data-thought-dock]')
  return dock ? Math.round(innerHeight - dock.getBoundingClientRect().bottom) : null
})
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // A short page: its name and a line of words.
  const id = await v('article:new')
  await v('item:save', id, { title: 'A short thought', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One line.' }] }] } })
  await go('home'); await go('articles'); await wait(1200)
  const row = h.locator(`[role="main"] [data-sortable-id="${id}"]`).first()
  const before = smalls().length
  if (await row.count()) {
    await row.click({ button: 'right' }); await wait(400)
    // The row's menu keeps its ways to open under "Open in…" (as qa/small-window.mjs finds it in the Inbox).
    const openIn = h.getByRole('menuitem', { name: /^Open in…/ })
    if (await openIn.count()) { await openIn.first().hover(); await wait(400) }
    const line = h.getByRole('menuitem', { name: 'Open in a small window' })
    check('the page\'s row menu says “Open in a small window”', (await line.count()) > 0)
    if (await line.count()) await line.first().click()
    else { await h.keyboard.press('Escape'); await h.evaluate((id) => window.api.haligtree('small:open', `article:${id}`, null), id) }
  } else await h.evaluate((id) => window.api.haligtree('small:open', `article:${id}`, null), id)
  const win = await until(() => smalls().length > before && smalls().at(-1))
  check('the page opens in a small window', !!win)
  if (win) {
    await win.waitForSelector('[data-thought-dock]', { timeout: 15000 }).catch(() => {})
    await wait(1200)
    const gap = await under(win)
    const tall = await win.evaluate(() => innerHeight)
    check('a short page: its thought bar at the window\'s foot, no band of paper under it', gap !== null && gap <= 16, `${gap}px under the bar, window ${tall}px`)
    if (process.env.SHOTS) for (const theme of ['light', 'dark']) { await s.look(theme); await wait(300); await win.screenshot({ path: `${process.env.SHOTS}/small-page-short-${theme}.png` }) }
    // Written longer: the window grows with it, the bar still at its foot.
    await win.locator('.tiptap.ProseMirror.haligtree-editor').first().click()
    await win.keyboard.press('Meta+ArrowDown')
    for (let i = 0; i < 8; i++) { await win.keyboard.press('Enter'); await win.keyboard.type(`Line ${i + 2} of a page that keeps going.`, { delay: 5 }) }
    await wait(1500)
    const later = await under(win)
    const grown = await win.evaluate(() => innerHeight)
    check('written longer, it grows and the bar stays at the foot', grown > tall && later !== null && later <= 16, `${later}px under the bar, ${tall} to ${grown}px`)
    await s.look('light')
  }
} finally {
  await close()
}
done()
