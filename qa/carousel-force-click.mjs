// A force click on a cover opens the book over the page and the release never reaches the row (the owner, 11 Dec: "if i do a force click, and then close the pdf mini window, the slider assumes im still dragging"). Moves with no button held must not drag it.
// Runs in a narrow window, where "Continue reading" is the moving row (a wide one fits its few books and stands still).
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 640, height: 900 })
const { h, v } = c
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await h.waitForTimeout(1500); await h.evaluate(() => window.api.openInHome('view', 'media')); await h.waitForTimeout(3000)
  for (const name of ['Reading', 'Books', 'PDFs']) { const b = h.locator('button, [role=tab]', { hasText: new RegExp('^' + name + '$') }).first(); if (await b.count()) { await b.click().catch(() => {}); await h.waitForTimeout(2500); if (await h.locator('[data-shelf-continue]').count()) break } }
  await h.waitForTimeout(4000)
  const found = await h.evaluate(() => { const els = [...document.querySelectorAll('[data-shelf-continue] [class*="cursor-grab"]')]; return els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }) })
  check('a carousel of covers is on the page', found.length > 0)
  if (found.length) {
    const r = await h.evaluate(async () => {
      const box = document.querySelector('[data-shelf-continue] [class*="cursor-grab"]'); const b = box.getBoundingClientRect()
      const x = b.x + b.width / 2, y = b.y + b.height / 2
      const ev = (t, o) => box.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: x, clientY: y, ...o }))
      ev('pointerdown', { button: 0, buttons: 1 })
      box.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })) // what a force click asks for (untrusted)
      await new Promise((r) => setTimeout(r, 300))
      const out = []
      for (let i = 1; i <= 6; i++) { ev('pointermove', { button: -1, buttons: 0, clientX: x + i * 40 }); await new Promise((r) => setTimeout(r, 30)) }
      return { dragging: box.hasAttribute('data-dragging') }
    })
    console.log('AFTER', JSON.stringify(r))
    check('moving with no button held after a force click does not drag the row', r.dragging === false)
  }
} finally { await c.close?.() }
done()
