// An everyday writer: in a note, picks a word and looks it up. The word stays lit for as long as its card (meaning and
// Wikipedia) is open, and the lit goes when Esc closes the card. Then quick capture, summoned over another app: words
// typed, a click away, and the box puts itself away as Spotlight does, its words kept for next time.
// (The sidebar's fold-all button has its own journey: qa/side-folds.mjs.)
//
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seed> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/look-up-and-away.mjs [shots]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

// A test run's box sits parked and never puts itself away unless asked (index.ts `boxMayGo`).
process.env.HALIGTREE_QA_AUTOHIDE = '1'
const { check, done } = checks()
const SHOTS = process.argv[2]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1200, height: 820 })
const { page, h, electron, v, send, both } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && both(join(SHOTS, name))
const WORD = 'petrichor'
/** What the page marks as looked up: the words in the highlight, and how many bands are drawn over them. */
const marked = () => h.evaluate(() => {
  const lit = typeof CSS !== 'undefined' && CSS.highlights?.get('look-up')
  return { words: lit ? [...lit].map((one) => one.toString()).join(' ') : '', bands: document.querySelectorAll('.mf-look-up-marks > span').length }
})
try {
  await v('settings:set', { hintRate: 0, comeBack: { captures: { on: false } }, sounds: false, boxAutoHide: true })

  // --- A word looked up in a note stays lit while its card is open -------------------------------------------------
  const id = await h.evaluate((text) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } }), `After the storm the air smelt of ${WORD} and wet stone`)
  await send('capture', id)
  await wait(1600)
  const picked = await h.evaluate((word) => {
    const editor = [...document.querySelectorAll('.ProseMirror')].find((one) => one.textContent.includes(word))?.editor
    if (!editor) return false
    let at = -1
    editor.state.doc.descendants((node, pos) => void (at < 0 && node.isText && node.text.includes(word) && (at = pos + node.text.indexOf(word))))
    return at >= 0 && editor.chain().focus().setTextSelection({ from: at, to: at + word.length }).run()
  }, WORD)
  await wait(500)
  const look = h.locator('[data-look-up]:visible')
  check('the word is picked and the bar offers "Look up"', picked && (await look.count()) > 0)
  await look.first().click()
  await h.waitForSelector('[data-look-up-host] .look-up', { timeout: 8000 }).catch(() => {})
  await wait(800)
  const open = await marked()
  check('with its card open, the word is lit', open.words === WORD && open.bands > 0, JSON.stringify(open))
  // Clicked into the card (Keep's "why", a link): the word stays lit though the note lost its selection.
  await h.evaluate(() => window.getSelection()?.removeAllRanges())
  await wait(300)
  check('it stays lit once the note\'s own selection is gone', (await marked()).words === WORD, JSON.stringify(await marked()))
  await shot('word-lit')
  await h.keyboard.press('Escape')
  await wait(600)
  const shut = await marked()
  check('Esc closes the card, and the lit goes with it', (await h.locator('[data-look-up-host] .look-up').count()) === 0 && !shut.words && shut.bands === 0, JSON.stringify(shut))

  // --- Quick capture, clicked away from, puts itself away; its words are kept ------------------------------------
  const shown = () => electron.evaluate(({ BrowserWindow }) => !!BrowserWindow.getAllWindows().find((one) => !one.webContents.getURL().includes('view='))?.isVisible())
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => !one.webContents.getURL().includes('view='))?.showInactive())
  await page.waitForTimeout(800)
  check('the box is up', await shown())
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.type('Half a thought about the storm', { delay: 15 })
  await page.waitForTimeout(600)
  // Summoned over another app, the box is a panel that never makes Haligtree the active app: a click on another app or
  // the desktop takes its keys and no Haligtree window gets them. That is the blur heard here.
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => !one.webContents.getURL().includes('view='))?.emit('blur'))
  await page.waitForTimeout(800)
  check('clicked away from, the box puts itself away', !(await shown()))
  const kept = await page.evaluate(() => localStorage.getItem('capture-draft') ?? '')
  check('its words are kept for when it comes back', kept.includes('Half a thought about the storm'), kept.slice(0, 120))
} catch (error) {
  check('threw', false, error.message.split('\n')[0])
} finally {
  await c.close()
}
done()
