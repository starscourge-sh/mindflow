// An everyday user types a task with a web address in its name (the owner's screenshot, 3 Dec: "extract feature
// requests from woday comments https://www.woday.app/roadmap" drew its link's icon as a 235px black square in the
// middle of the row). The page's icon comes back large (sites give 512 and 1024px icons), as real sites do. The row
// stays one line tall plus its small line, and the link's icon is a chip icon, never over 16px, on Tasks, Home, the
// Calendar's day and ⌘K. The cause was the gallery wall's `[data-frame] img { width: 100% }`, which also matched the
// app's own frame (`data-frame="dark"` on the window's root) and so every picture in the main window.
// Main's link lookup is stood in for: nothing is asked of the web, and the clipboard is never touched.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=/abs/dir] node qa/task-link-icon.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { electron, h, go, both, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const sql = (q, ...args) => electron.evaluate((_, [q, args]) => globalThis.qaFeedSql(q, ...args), [q, args])
const HREF = 'https://www.woday.app/roadmap'
const WORDS = 'extract feature requests from woday comments'
const ADD = 'form input[data-task-input]'
// A site's icon as large as real ones come (1024px), black with a white mark, drawn here.
const BIG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 16 16"><rect width="16" height="16" fill="#000"/><path d="M4 4l8 8M12 4l-8 8" stroke="#fff" stroke-width="1.6"/></svg>')}`
// Every link icon and site icon in view, by its drawn size: none may be over 16px.
const icons = (page) => page.evaluate(() => [...document.querySelectorAll('[data-task-link] img, [data-task-site] img')]
  .map((img) => { const box = img.getBoundingClientRect(); return { w: Math.round(box.width), h: Math.round(box.height) } }))
const small = (list) => list.length > 0 && list.every((one) => one.w <= 16 && one.h <= 16)
try {
  await electron.evaluate(({ ipcMain }, icon) => {
    ipcMain.removeHandler('fetch-link-metadata')
    ipcMain.handle('fetch-link-metadata', (_event, href) => ({ href, title: 'Roadmap · Woday', description: '', image: '', icon, site: 'woday.app' }))
  }, BIG)
  await go('today')

  // 1 Typed as a person types it, the address at the end of the words, then ↵.
  await h.click(ADD)
  await h.keyboard.type(`${WORDS} ${HREF}`, { delay: 5 })
  await h.keyboard.press('Enter')
  await wait(1800)
  const made = (await sql('select id, title, link, link_icon as icon from tasks where link = ?', HREF))[0]
  check('1 the task keeps the words as its name and the address beside it, its icon fetched', made?.title === WORDS && !!made.icon, JSON.stringify({ ...made, icon: made?.icon ? `${made.icon.slice(0, 30)}…` : made?.icon }))

  // 2 Its row: one line for the name, one small line under it, and the icon a chip's size.
  const row = h.locator('[data-task-row]', { hasText: WORDS }).first()
  await row.scrollIntoViewIfNeeded()
  const height = Math.round((await row.boundingBox())?.height ?? 0)
  const others = await h.locator('[data-task-row]').evaluateAll((rows) => rows.map((one) => Math.round(one.getBoundingClientRect().height)))
  check('2 the row is one line plus its small line (no taller than 72px)', height > 0 && height <= 72, `row ${height}px; others ${JSON.stringify(others.slice(0, 8))}`)
  const inRow = await row.evaluate((el) => [...el.querySelectorAll('img')].map((img) => { const box = img.getBoundingClientRect(); return { w: Math.round(box.width), h: Math.round(box.height) } }))
  check('2 every picture in the row is 16px or smaller (the link chip\'s icon)', small(inRow), JSON.stringify(inRow))
  if (process.env.SHOTS) await both(`${process.env.SHOTS}/link-icon-1-today`)

  // 3 The window itself is laid out as before: its frame is a column, not a block with a hand over everything.
  const frame = await h.evaluate(() => { const el = document.querySelector("[data-frame='dark']"); return el ? { display: getComputedStyle(el).display, cursor: getComputedStyle(el).cursor } : null })
  check('3 the app\'s frame keeps its own layout (no picture-frame rules on it)', !frame || (frame.display === 'flex' && frame.cursor !== 'pointer'), JSON.stringify(frame))

  // 4 The same task wherever it shows: Home, the Calendar's day, ⌘K.
  await go('home')
  await wait(1500)
  const home = await icons(h)
  check('4 Home: any link icon is 16px or smaller', home.every((one) => one.w <= 16 && one.h <= 16), JSON.stringify(home))
  await go('calendar')
  await wait(1200)
  await h.locator('[data-chips="calendar-view"] [data-chip="day"]').click().catch(() => {})
  await wait(1200)
  const cal = await icons(h)
  check('4 Calendar: the task\'s icon shows, 16px or smaller', small(cal), JSON.stringify(cal))
  if (process.env.SHOTS) await both(`${process.env.SHOTS}/link-icon-2-calendar`)
  await h.keyboard.press('Meta+k'); await wait(500)
  await h.keyboard.type('woday comments', { delay: 20 }); await wait(1200)
  const found = await icons(h)
  check('4 ⌘K: the task found shows its icon, 16px or smaller', small(found), JSON.stringify(found))
  if (process.env.SHOTS) await both(`${process.env.SHOTS}/link-icon-3-cmdk`)
  await h.keyboard.press('Escape'); await wait(300)

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
