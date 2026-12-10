// "Make it a task" on the capture open in the Inbox moves on to the next one, every way in (the user, 17 Nov: "i
// converted to task, why am i still seeing open"; ⌘K's left it open as "Resolved"). The notice says it is a task,
// with Undo; Undo brings it back open. Ways in: ⌘K, and the row's right-click menu.
// From the menu (a pointer), the press answers at once: the picked line blinks within 100 ms (macOS's 160 ms blink,
// menu-blink.ts, is the menu's own answer), and the card's fold starts within 100 ms of the blink's end, never after the
// save and the lists' redraw (6 Nov: it started 130 to 520 ms late, "seems a bit laggy"; 27 Nov: 194 to 211 ms from the
// press, of which 160 ms is the blink).
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=/abs/dir] node qa/task-moves-on.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h, go, errors } = c
const wait = (ms = 900) => h.waitForTimeout(ms)
const ROWS = '[class*="@container/page"] button[data-row][data-id]'
const paneWords = () => h.evaluate(() => (document.querySelector('[class*="@container/page"] .note-pane .ProseMirror')?.firstElementChild?.textContent ?? '').trim())
const rowWords = (n) => h.evaluate(([s, i]) => (document.querySelectorAll(s)[i]?.innerText ?? '').split('\n')[0].trim(), [ROWS, n])
const toast = () => h.evaluate(() => [...document.querySelectorAll('[data-sonner-toast], [role=status]')].map((one) => one.innerText.replace(/\s+/g, ' ')).join(' | '))
const cases = [
  ['⌘K', async () => {
    await h.keyboard.press('Meta+k'); await h.keyboard.type('Make it a task', { delay: 30 })
    await h.waitForFunction(() => [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-action-label]')].some((one) => /^Make it a task/.test(one.textContent ?? '')), null, { timeout: 8000 })
    await h.keyboard.press('Enter')
  }],
  ['the row’s right-click menu', async () => {
    // The open one's own row, the second.
    await h.locator(ROWS).nth(1).click({ button: 'right' })
    // "Make it a task" is under "Turn it into", as a person finds it.
    await h.locator('[role^="menuitem"]:has-text("Turn it into")').first().hover()
    // From the press to the flight's first motion on screen: the card laid over the page (fixed, z 60) and its animation running.
    await h.evaluate(() => {
      window.__flight = null
      window.__blink = null
      window.addEventListener('pointerdown', () => void (window.__pressed = performance.now()), { capture: true, once: true })
      // The second, real click the blink ends with: the choice running.
      window.addEventListener('click', (event) => void (event.target?.closest?.('[role^="menuitem"]') && (window.__chosen = performance.now())), true)
      new MutationObserver((all, watch) => { if (all.some((one) => one.target.hasAttribute?.('data-blink'))) (window.__blink = Math.round(performance.now() - window.__pressed)), watch.disconnect() }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-blink'] })
      const real = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        const run = real.apply(this, args)
        if (window.__flight === null && this.parentElement === document.body && this.style?.position === 'fixed' && this.style?.zIndex === '60') {
          window.__flight = -1
          void run.ready.then(() => void (window.__flight = Math.round(performance.now() - (window.__chosen ?? window.__pressed))))
        }
        return run
      }
    })
    await h.locator('[role^="menuitem"]:has-text("Make it a task")').first().click()
    await h.waitForFunction(() => (window.__flight ?? -1) >= 0, null, { timeout: 3000 }).catch(() => undefined)
    const { ms, blink } = await h.evaluate(() => ({ ms: window.__flight, blink: window.__blink }))
    check('the menu: the picked line blinks within 100 ms of the press', blink !== null && blink <= 100, `ms from press to blink: ${blink}`)
    check('the menu: the card starts going within 100 ms of the choice running', ms !== null && ms >= 0 && ms <= 100, `ms from the blink's end to motion: ${ms}`)
  }]
]
try {
  await go('inbox')
  for (const [way, act] of cases) {
    await h.locator(ROWS).nth(1).click(); await wait(1200)
    const was = await paneWords()
    const next = await rowWords(2)
    await act(); await wait(1600)
    const now = await paneWords()
    check(`${way}: the pane moves on from "${was.slice(0, 30)}" to the next capture`, now && now !== was && now === next, `now "${now.slice(0, 40)}", next row "${next.slice(0, 40)}"`)
    const said = await toast()
    check(`${way}: a notice says it is a task, with Undo`, /task/i.test(said) && /Undo/.test(said), said)
    if (process.env.SHOTS) await h.screenshot({ path: `${process.env.SHOTS}/q1-task-${cases.findIndex((one) => one[0] === way)}.png` })
    await h.keyboard.press('Escape')
    await h.keyboard.press('Meta+z'); await wait(1500)
  }
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
