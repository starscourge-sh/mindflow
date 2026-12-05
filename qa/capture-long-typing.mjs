// An everyday person filling quick capture all day: long captures typed at speed, with every kind of word the box
// lights (#tags, days and times, >a project, links, [[a note]], a list, a question and its answer), corrected as they
// go (⌥⌫), with a passage pasted in from a page and the "/" menu and a [[ link list opened and left mid-word, some
// sent, most cleared. The owner saw "Maximum update depth exceeded" once while typing a capture (24 Nov),
// never reproduced. Every round, every window: no console error and no page error. Run it on the dev build too, where
// React says more (electron.vite.dev-qa.config.ts): QA_ROUNDS=50.
//   qa/run-one.sh out-gate capture-long-typing
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'
const ROUNDS = Math.min(Number(process.env.QA_ROUNDS ?? 24), 60)
const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760, at: CALM_HOUR })
const { page, h, electron } = c
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const seen = []
const hook = (win, name) => {
  win.on('console', (m) => { if (m.type() === 'error' || /Maximum update depth/i.test(m.text())) seen.push(`${name}: ${m.text().slice(0, 300)}`) })
  win.on('pageerror', (e) => seen.push(`${name} PAGEERROR: ${e.message.slice(0, 300)}`))
}
hook(page, 'box')
hook(h, 'home')
electron.on('window', (w) => hook(w, w.url().split('?')[1]?.slice(0, 30) ?? 'window'))
const words = [
  (i) => `Call Ana tomorrow at 3pm about #thesis chapter ${i} >Reading list`,
  (i) => `Read https://example.org/paper-${i} before friday #reading #to-read`,
  (i) => `[[Seneca]] on time, letter ${i}: "it is not that we have a short time" #stoics`,
  () => 'Buy ink next monday 9am >Errands #home',
  (i) => `Every week on tuesday review notes ${i} #review`,
  () => 'Q: what is anagnorisis? A: the moment of recognition #literature',
  () => 'remind me in 2 hours to stretch, then 20 min walk',
  (i) => `#project Haligtree idea ${i}: guides for goals, see https://example.com/guides`
]
try {
  await h.evaluate(() => window.api.haligtree('settings:set', { sounds: false, hintRate: 0 })).catch(() => {})
  let typedAll = 0
  for (let i = 0; i < ROUNDS; i++) {
    await h.evaluate(() => window.api.showPrompt())
    await page.waitForSelector(EDITOR, { state: 'visible', timeout: 8000 })
    await page.click(EDITOR)
    const lines = [words[i % words.length](i), ...(i % 3 === 0 ? ['- first point', '- second point with #tag', '- third by 25 dec'] : [])]
    for (const [n, line] of lines.entries()) {
      if (n) await page.keyboard.press('Enter')
      await page.keyboard.type(line, { delay: 4 })
    }
    await page.keyboard.press('Alt+Backspace')
    await page.keyboard.type('again', { delay: 4 })
    // A passage copied from a page, pasted mid-capture (a synthetic paste: never the Mac's clipboard), then typed on.
    await page.keyboard.press('Enter')
    await paste(page, { 'text/plain': `Pasted passage ${i}: the readers of #seneca, see https://example.org/${i}`, 'text/html': `<p>Pasted passage ${i}: the readers of <b>#seneca</b>, see <a href="https://example.org/${i}">the page</a></p><ul><li>one</li><li>two</li></ul>` })
    await page.keyboard.type(' and more after it', { delay: 4 })
    // The "/" menu and a [[ link list, opened while typing fast, narrowed, and left with Esc or by typing past them.
    if (i % 2 === 0) {
      await page.keyboard.press('Enter')
      await page.keyboard.type('/hea', { delay: 4 })
      await page.waitForTimeout(120)
      await page.keyboard.press(i % 4 === 0 ? 'Escape' : 'Backspace')
      await page.keyboard.type(' [[Sen', { delay: 4 })
      await page.waitForTimeout(120)
      await page.keyboard.type(' no link after all', { delay: 4 })
    }
    await page.waitForTimeout(300)
    typedAll++
    if (i % 5 === 4) await page.keyboard.press('Meta+Enter')
    else { await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Escape') }
    await page.waitForTimeout(250)
  }
  check(`${typedAll} long captures typed, corrected, sent or cleared: no console error or page error in any window`, typedAll === ROUNDS && !seen.length, [...new Set(seen)].slice(0, 4).join(' || '))
  check('never "Maximum update depth exceeded"', !seen.some((one) => /Maximum update depth/i.test(one)))
} finally {
  await c.close()
}
done()
