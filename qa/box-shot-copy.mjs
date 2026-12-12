// Quick capture's screenshot and "Collect what I copy", as an everyday user meets them (the owner, 12 Dec 2026: "why
// does the screen shot feature all fail and tell me to 'open a note',why am i difcovering this myself...? what are
// the tests for then...?", "im clicking cmd+c on the screenshot i have just created...? ... the collect what i copy
// func is buggy", and, of "1 copy kept in “Copied · 12 Dec”  Open", "where is it?").
// They open the box, empty, and take an area, then the whole screen, from its camera: both pictures land in the box,
// in order, and nothing says "Open a note first". They put it away and open it again, and the camera still works.
// They turn on Collect what I copy and, with the box still holding the keys, copy a picture in another app: the chip
// says "1 copy". A line copied inside the box itself is not collected. Stop says "1 copy kept in “Copied · …”" with
// Open; Open brings the main window up on that note, the picture in it, and the note keeps its picture.
// The screen capture is main's stand-in under a test run (index.ts shots:screen); copies come through main's test hook
// (collect.ts qaCollect) onto the stand-in clipboard, never the Mac's.
//   qa/run-one.sh out-x box-shot-copy            (or +book with BOOK_MASTER=<a copy of a real data folder>)
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'

const { check, done } = checks()
const book = !(process.env.QA_ARGS ?? '').includes('--sandbox')
const c = await sandbox({ width: 1100, height: 760, seeded: !book, at: CALM_HOUR })
const { page, h, electron } = c
const shot = (name, target = page) => (process.env.QA_SHOTS ? target.screenshot({ path: join(process.env.QA_SHOTS, `box-shot-copy-${name}.png`) }) : undefined)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const waitFor = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(100)) if (await test().catch(() => false)) return true; return false }
const notices = (win) => win.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent?.replace(/\s+/g, ' ').trim()).join(' | '))
const pictures = () => page.evaluate(() => document.querySelectorAll('.tiptap.ProseMirror img').length)
const chip = () => page.evaluate(() => document.querySelector('[data-collecting] [data-collect-count]')?.textContent ?? '')
const body = (id) => electron.evaluate((_, id) => globalThis.qaBook.database().prepare('select body from captures where id = ?').get(id)?.body ?? '', id)
// A 2 x 2 PNG, as a screenshot copied in another app would put on the clipboard.
const PNG = [...Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDqzG1hQAAAABJRU5ErkJggg==', 'base64')]

async function openBox() {
  await h.evaluate(() => window.api.showPrompt())
  await page.waitForSelector(EDITOR, { state: 'visible' })
  await page.waitForTimeout(600)
}
/** The camera, then one of its two choices, by pointer as a person picks. */
async function camera(choice) {
  await page.click('[data-shot-button] button[aria-label="Take a screenshot"]')
  await page.waitForSelector(`[data-shot="${choice}"]`, { state: 'visible' })
  await page.waitForTimeout(350)
  await page.click(`[data-shot="${choice}"]`)
}

try {
  // 1. The box opened empty: an area, then the whole screen, from the camera.
  await openBox()
  await camera('area')
  check('an area from the camera lands in the empty box', await waitFor(async () => (await pictures()) === 1), `${await pictures()} pictures; notices: ${await notices(page)}`)
  await camera('screen')
  check('the whole screen lands after it', await waitFor(async () => (await pictures()) === 2), `${await pictures()} pictures`)
  check('nothing says “Open a note first”', !(await notices(page)).includes('Open a note'), await notices(page))
  await shot('two-shots')
  // Put away and opened again, as a person does many times a day: still works (the draft keeps the two).
  await page.keyboard.press('Escape')
  await page.waitForTimeout(900)
  await openBox()
  await camera('area')
  check('opened again, the camera still adds to the box', await waitFor(async () => (await pictures()) === 3), `${await pictures()} pictures; notices: ${await notices(page)}`)

  // 2. Collect what I copy, on from the box, the box holding the keys while a picture is copied elsewhere.
  const on = await page.evaluate(() => window.api.collect.start())
  await page.click(EDITOR)
  const focused = await electron.evaluate(({ BrowserWindow }) => !!BrowserWindow.getFocusedWindow())
  await electron.evaluate((_, png) => globalThis.qaCollect.copy({ 'image/png': png }, 'Screenshot'), PNG)
  check('a picture copied in another app, with the box holding the keys: the chip says “1 copy”', await waitFor(async () => (await chip()) === '1 copy'), `chip “${await chip()}”, a window focused: ${focused}`)
  // A line copied inside the box itself is the app's own, not collected.
  await page.keyboard.type('a line of my own')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('Meta+c')
  await page.waitForTimeout(300)
  await electron.evaluate(() => globalThis.qaCollect.look())
  check('a line copied in the box is not collected', (await chip()) === '1 copy', `chip “${await chip()}”`)
  await shot('one-copy')

  // 3. Stop, then Open on its notice: the main window on that note, with the picture.
  await page.click('[data-collect-stop]')
  const said = () => Promise.all([notices(page), notices(h)]).then((all) => all.join(' | '))
  check('Stop says “1 copy kept in “Copied · …”” with Open', await waitFor(async () => (await said()).includes(`1 copy kept in “${on.title}”`) && /Open/.test(await said())), await said())
  const where = (await notices(page)).includes('kept in') ? page : h
  await where.locator('[data-toast] button', { hasText: /^Open/ }).first().click()
  const home = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.isVisible() ?? false)
  check('Open brings the main window up', await waitFor(home))
  const opened = () => h.evaluate((title) => {
    const editor = [...document.querySelectorAll('.tiptap.ProseMirror')].find((one) => one.closest('[data-note-id], main, [role="main"]') && one.querySelector('img'))
    return !!editor && document.body.innerText.includes(title)
  }, on.title)
  check('on the kept note, its name and the picture in view', await waitFor(opened, 8000))
  await shot('opened', h)
  await h.waitForTimeout(2500)
  check('the note still holds the picture once open (the owner’s note had lost it)', (await body(on.id)).includes('"type":"image"'), (await body(on.id)).slice(0, 300))
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the journey ran to its end', false, error?.stack ?? error)
} finally {
  await c.close()
}
done()
