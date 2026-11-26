// The reader in a note's own window (found 10 Nov): a PDF opened from a note in its own window went to the main
// window, and Back could not come back to the note. An everyday reader: opens a reading note in its own window,
// clicks the PDF link in it, reads the book there (the main window stays where it was), then ⌘[ is back on the note,
// its words as they were; the "Back" button does the same from a second opening.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/read-in-note-window.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, electron, close } = s
/** The note's own window: runs `code` in it and hands back what it says. */
const inWindow = (code) => electron.evaluate(async ({ BrowserWindow }, code) => {
  const win = BrowserWindow.getAllWindows().find((w) => /[?&]note=/.test(w.webContents.getURL()))
  return win ? win.webContents.executeJavaScript(code) : null
}, code)
const keyInWindow = (key, modifiers = []) => electron.evaluate(async ({ BrowserWindow }, [key, modifiers]) => {
  const win = BrowserWindow.getAllWindows().find((w) => /[?&]note=/.test(w.webContents.getURL()))
  if (!win) return
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: key, modifiers })
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: key, modifiers })
}, [key, modifiers])
/** A real click on the note's PDF link, at its place, as a hand makes it (ProseMirror hears only real presses). */
const clickLink = async () => {
  const at = await inWindow(`(() => { const r = document.querySelector('.ProseMirror a[href*=".pdf"]')?.getBoundingClientRect(); return r ? { x: Math.round(r.left + 6), y: Math.round(r.top + r.height / 2) } : null })()`)
  if (!at) return false
  await electron.evaluate(async ({ BrowserWindow }, at) => {
    const win = BrowserWindow.getAllWindows().find((w) => /[?&]note=/.test(w.webContents.getURL()))
    win?.webContents.sendInputEvent({ type: 'mouseDown', x: at.x, y: at.y, button: 'left', clickCount: 1 })
    win?.webContents.sendInputEvent({ type: 'mouseUp', x: at.x, y: at.y, button: 'left', clickCount: 1 })
  }, at)
  return true
}
try {
  const book = (await v('pdf:library'))[0]
  check('the sandbox has a book', !!book)
  if (book) {
    const link = `${book.src}#page=2&mark=none&name=${encodeURIComponent(book.name)}`
    const id = await h.evaluate((link) => window.api.captures.create({ title: 'Reading notes', markdown: `Reading notes\n\nOn [the book](${link}), page two.` }), link)
    const mainBefore = await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page'))
    await h.evaluate((id) => window.api.haligtree('notes:window', 'capture', id, null, null), id)
    await h.waitForTimeout(2500)
    check('the note opens in its own window', !!(await inWindow('!!document.querySelector(".ProseMirror")')))

    check('the note shows its link to the book', await clickLink())
    await h.waitForTimeout(2500)
    check('the book is read in the note\'s window', await inWindow('document.querySelector("[data-read-here=pdf] .pdf-reader") !== null'))
    check('the main window stayed where it was', (await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page'))) === mainBefore)

    await keyInWindow('[', ['meta'])
    await h.waitForTimeout(800)
    check('⌘[ is back on the note', await inWindow('document.querySelector("[data-read-here]") === null && /Reading notes/.test(document.querySelector(".ProseMirror")?.textContent ?? "")'))

    // Again, and back with the button this time.
    await clickLink()
    await h.waitForTimeout(2000)
    await inWindow(`document.querySelector('[data-read-back]')?.click()`)
    await h.waitForTimeout(800)
    check('"Back" is back on the note', await inWindow('document.querySelector("[data-read-here]") === null'))
    await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /[?&]note=/.test(w.webContents.getURL())).forEach((w) => w.close()))
  }
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await close()
}
done()
