// The capture box with a drawing in it (the owner, 9 Dec): typing a heading under the drawing keeps the writing still
// (a guessed kind's "Where you met it" row came and went with each key, jolting it up and down), and full screen on the
// drawing opens its own window, which can be resized (the box is a panel that never resizes).
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${String(detail).slice(0, 900)})` : ''}`))
const c = await sandbox({ width: 1100, height: 760, at: CALM_HOUR })
const { page, v, electron } = c
const S = process.env.QA_SHOTS
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await page.evaluate(() => window.api.showPrompt()); await page.waitForTimeout(1200)
  await page.locator('.tiptap.ProseMirror.haligtree-editor').first().click(); await page.waitForTimeout(300)
  await page.evaluate(() => {
    const ed = document.querySelector('.tiptap.ProseMirror.haligtree-editor').editor
    ed.chain().focus().insertContent([{ type: 'paragraph' }, { type: 'excalidraw', attrs: { height: 260 } }, { type: 'paragraph' }, { type: 'paragraph' }, { type: 'heading', attrs: { level: 1 } }]).run()
  })
  await page.waitForTimeout(1500)
  const read = () => page.evaluate(() => {
    const ed = document.querySelector('.tiptap.ProseMirror.haligtree-editor')
    let s = ed; while (s && !(s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
    const frame = document.querySelector('.tiptap-excalidraw-frame')?.getBoundingClientRect()
    const h1 = ed.querySelector('h1')?.getBoundingClientRect()
    return { top: s ? Math.round(s.scrollTop) : null, sh: s?.scrollHeight, ch: s?.clientHeight, frame: frame && Math.round(frame.top), fh: frame && Math.round(frame.height), h1: h1 && Math.round(h1.top), inner: innerHeight }
  })
  const win = () => electron.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((w) => !/view=/.test(w.webContents.getURL())); return w && w.getBounds() })
  const seen = []
  for (const ch of 'SSeller') {
    await page.keyboard.type(ch); await page.waitForTimeout(700)
    seen.push({ ...(await read()), ghost: await page.evaluate(() => (document.querySelector('[data-define]')?.getAttribute('data-define') ?? '-') + ':' + (document.querySelector('[data-define]')?.textContent?.slice(0, 20) ?? '')), win: (await win())?.y + '/' + (await win())?.height })
  }
  console.log('DEBUG', JSON.stringify(seen))
  const h1s = seen.slice(1).map((one) => one.h1)
  check('typing a heading under a drawing in the box, the line stays put', Math.max(...h1s) - Math.min(...h1s) <= 2, h1s.join(','))
  if (S) await page.screenshot({ path: `${S}/box-jolt.png` })
  // Full screen on a drawing in the box: its own window, which can be resized, not the box filled.
  await page.locator('.tiptap-excalidraw-frame').first().hover(); await page.waitForTimeout(300)
  await page.locator('[aria-label="Open in full screen"]').first().click({ force: true }); await page.waitForTimeout(2000)
  const opened = await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /drawing=/.test(w.webContents.getURL())).map((w) => ({ resizable: w.isResizable(), size: w.getBounds() })))
  const boxFull = await page.evaluate(() => !!document.querySelector('.mf-canvas-frame.is-full'))
  check('in the box, full screen opens the drawing in its own window, which resizes', opened.length === 1 && opened[0].resizable && !boxFull, JSON.stringify({ opened, boxFull }))
} catch (error) { check('ran', false, String(error).slice(0, 400)) } finally { await c.close(); process.exitCode = results.every(Boolean) ? 0 : 1; console.log(`${results.filter(Boolean).length}/${results.length} passed`) }
