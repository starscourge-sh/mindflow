// Quick capture's screenshot and "Collect what I copy", as an everyday user meets them (the owner, 12 Dec 2026: "why
// does the screen shot feature all fail and tell me to 'open a note',why am i difcovering this myself...? what are
// the tests for then...?", "im clicking cmd+c on the screenshot i have just created...? ... the collect what i copy
// func is buggy", and, of "1 copy kept in “Copied · 12 Dec”  Open", "where is it?").
// They open the box, empty, and take an area, then the whole screen, from its camera: both pictures land in the box,
// in order, and nothing says "Open a note first". They put it away and open it again, and the camera still works.
// They turn on Collect what I copy and, with the box still holding the keys, copy a picture in another app: the chip
// says "1 copy". A line copied inside the box itself is not collected. Stop says "1 copy kept in a new note in the Inbox"
// with Open; Open brings the main window up on that note, the picture in it, and the note keeps its picture.
// The screen capture is main's stand-in under a test run (index.ts shots:screen); copies come through main's test hook
// (collect.ts qaCollect) onto the stand-in clipboard, never the Mac's.
//   qa/run-one.sh out-x box-shot-copy            (or +book with BOOK_MASTER=<a copy of a real data folder>)
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'

const { check, done } = checks()
const book = !(process.env.QA_ARGS ?? '').includes('--sandbox')
const c = await sandbox({ width: 1100, height: 760, seeded: !book, at: CALM_HOUR })
const { page, h, electron, boxUp, boxAway } = c
const shot = (name, target = page) => (process.env.QA_SHOTS ? target.screenshot({ path: join(process.env.QA_SHOTS, `box-shot-copy-${name}.png`) }) : undefined)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const waitFor = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(100)) if (await test().catch(() => false)) return true; return false }
const notices = (win) => win.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent?.replace(/\s+/g, ' ').trim()).join(' | '))
const pictures = () => page.evaluate(() => document.querySelectorAll('.tiptap.ProseMirror img').length)
const chip = () => page.evaluate(() => document.querySelector('[data-collecting] [data-collect-count]')?.textContent ?? '')
const body = (id) => electron.evaluate((_, id) => globalThis.qaBook.database().prepare('select body from captures where id = ?').get(id)?.body ?? '', id)
// A picture the size of a real one, as a screenshot copied in another app would put on the clipboard: the app's own
// 1024px icon. The 2 x 2 PNG it was drew a pasted "screenshot" as a dot two pixels across (13 Dec sheets).
const PNG = [...readFileSync(new URL('../build/icon.png', import.meta.url))]

async function openBox() {
  await boxUp()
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
  // In the order taken, the area first (the owner, 7 Dec: "you are always adding backwards").
  const order = await page.evaluate(() => {
    const walk = document.createTreeWalker(document.querySelector('.tiptap.ProseMirror'), NodeFilter.SHOW_TEXT)
    const found = []
    for (let one = walk.nextNode(); one; one = walk.nextNode()) { const said = /^(Area|Screen),/.exec(one.textContent.trim()); if (said) found.push(said[1]) }
    return found
  })
  check('the two pictures sit in the order they were taken, the area first', order[0] === 'Area' && order[1] === 'Screen', order.join(' then '))
  check('nothing says “Open a note first”', !(await notices(page)).includes('Open a note'), await notices(page))
  await shot('two-shots')
  // Put away and opened again, as a person does many times a day: still works (the draft keeps the two).
  await boxAway()
  await page.waitForTimeout(600)
  await openBox()
  await camera('area')
  check('opened again, the camera still adds to the box', await waitFor(async () => (await pictures()) === 3), `${await pictures()} pictures; notices: ${await notices(page)}`)

  // 2. Collect what I copy, on from the box's ⌘K as a person turns it on, the box holding the keys while a picture is
  // copied elsewhere.
  await page.click(EDITOR)
  await page.keyboard.press('Meta+k'); await page.waitForTimeout(600)
  await page.keyboard.type('Collect what I copy', { delay: 20 }); await page.waitForTimeout(900)
  await page.locator('[role=dialog][aria-label=Search] [data-action-label]', { hasText: /^Collect what I copy/ }).first().click()
  await waitFor(async () => !!(await page.evaluate(() => window.api.collect.now())))
  const on = await page.evaluate(() => window.api.collect.now()) ?? { title: '' }
  check('Collect what I copy turns on from the box’s ⌘K, into a new note', !!on.made, JSON.stringify(on))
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
  // The main window's own "Collecting" pill stands on New's line beside it, its foot on New's foot (collect-pill.tsx),
  // never 20px off the window's foot, where a hint line under the page put it on the hint's words (13 Dec frames). Where
  // beside New it would cover a control (the Journal's Day / Week / Month / Year switch, 13 Dec frames), it stands just
  // over New instead: either way it covers no control.
  const placed = await h.evaluate(() => {
    const el = document.querySelector('[data-collecting]')
    const pill = el?.getBoundingClientRect()
    const fab = document.querySelector('div[data-new-float]:not(:root)')
    const fresh = fab?.querySelector('button')?.getBoundingClientRect()
    if (!pill?.height || !fresh?.height) return null
    const over = new Set()
    for (let y = pill.top + 3; y < pill.bottom - 2; y += 6) for (let x = pill.left + 3; x < pill.right - 2; x += 10) {
      const under = document.elementsFromPoint(x, y).find((one) => !el.contains(one) && !fab.contains(one))
      const control = under?.closest('button, a[href], input, textarea, [role="button"], [role="tab"], [role="radio"], [contenteditable="true"]')
      // A row of a list that scrolls on under New is not lost: it can scroll up clear of the pill, as it does from under
      // New itself (13 Dec, the owner's Today list: the pill over "Today 1"'s row, which scrolls up past it). Only a
      // control that cannot get out from under counts: a tab bar, a switch, a row at its list's very end.
      let scroller = control?.parentElement
      while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement
      const left = scroller ? scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight : 0
      if (control && scroller && left >= control.getBoundingClientRect().bottom - pill.top) continue
      if (control && control.getBoundingClientRect().height <= 96) over.add((control.getAttribute('aria-label') || control.textContent || control.tagName).trim().slice(0, 30))
    }
    return { beside: Math.abs(pill.bottom - fresh.bottom) <= 2 && pill.right <= fresh.left, above: pill.bottom <= fresh.top && Math.abs(pill.right - fresh.right) <= 2, over: [...over] }
  })
  check('main window: the "Collecting" pill stands on New\'s line (or just over New), covering no control', !!placed && (placed.beside || placed.above) && placed.over.length === 0, JSON.stringify(placed))
  await shot('one-copy')

  // 3. Stop, then Open on its notice: the main window on that note, with the picture.
  await page.click('[data-collect-stop]')
  const said = () => Promise.all([notices(page), notices(h)]).then((all) => all.join(' | '))
  // Few words, one fact (the work list: "say it in fewer words, so it fits one line in the box"): a made note is named
  // by where it is, not by its long dated name.
  check('Stop says “1 copy kept in a new note in the Inbox” with Open', await waitFor(async () => (await said()).includes('1 copy kept in a new note in the Inbox') && !(await said()).includes(`kept in “${on.title}”`) && /Open/.test(await said())), await said())
  const where = (await notices(page)).includes('kept in') ? page : h
  await shot('stopped', where)
  await where.locator('[data-toast] button', { hasText: /^Open/ }).first().click()
  const home = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.isVisible() ?? false)
  check('Open brings the main window up', await waitFor(home))
  const opened = () => h.evaluate((title) => {
    const editor = [...document.querySelectorAll('.tiptap.ProseMirror')].find((one) => one.closest('[data-note-id], main, [role="main"]') && one.querySelector('img'))
    return !!editor && document.body.innerText.includes(title)
  }, on.title)
  check('on the kept note, its name and the picture in view', await waitFor(opened, 8000))
  await shot('opened', h)
  // What the owner did next is not known, only that 12 s after "Open" a save left the note with neither (their book,
  // 08:20:28 opened from quick capture, 08:20:40 saved): the likely next moves, each followed by the same question.
  const kept = async () => { const now = await body(on.id); return now.includes('"type":"image"') && now.includes('"type":"blockquote"') }
  await h.waitForTimeout(2500)
  check('the note still holds its quote and picture once open (the owner’s note had lost them)', await kept(), (await body(on.id)).slice(0, 300))
  // ⌘Z, which the notice had offered, pressed in the main window now in front.
  await h.keyboard.press('Meta+z')
  await h.waitForTimeout(1500)
  check('⌘Z in the main window right after Open leaves the quote and picture', await kept(), (await body(on.id)).slice(0, 300))
  // Back to the box: words typed there, and the box put away.
  await openBox()
  await page.click(EDITOR)
  await page.keyboard.type(' and one more thought')
  await page.waitForTimeout(800)
  await boxAway()
  await h.waitForTimeout(1500)
  check('typing in the box and putting it away leaves the kept note as it was', await kept(), (await body(on.id)).slice(0, 300))
  // ⇧⌘. from another app: an area picked, the box up with it in a new note, and what is typed at once goes under the
  // picture, however slow the note is to open (it was looked for every 50 ms for a second, then given up: 22 Dec).
  await electron.evaluate(() => globalThis.areaIntoBox())
  check('⇧⌘. brings the box up with the area in a new note', await waitFor(async () => (await pictures()) === 1 && page.evaluate(() => !!document.activeElement?.closest('.tiptap'))), `${await pictures()} pictures; notices: ${await notices(page)}`)
  await page.keyboard.type('Under the picture')
  const under = await page.evaluate(() => { const at = [...document.querySelectorAll('.tiptap.ProseMirror > :not(.mf-caption)')]; const pic = at.findIndex((one) => one.matches('img') || one.querySelector('img')); return { pic, words: at.findIndex((one) => one.textContent.includes('Under the picture')), first: at[0]?.textContent ?? '' } })
  check('typed at once, the words go on the line under the picture, a line of its own left above it', under.pic === 1 && under.words === 2 && !under.first, JSON.stringify(under))
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the journey ran to its end', false, error?.stack ?? error)
} finally {
  await c.close()
}
done()
