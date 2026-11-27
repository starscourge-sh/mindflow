// The reader in a note's own window (found 10 Nov): a PDF opened from a note in its own window went elsewhere (a PDF
// block handed it to the Mac's viewer, a link to the main window), and Back could not come back to the note. An
// everyday reader: a reading note holds a book as its PDF block; opened in its own window, they click the book's
// name on the block, read it there (the main window stays where it was), then ⌘[ is back on the note, its words as
// they were; the "Back" button does the same from a second opening.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/read-in-note-window.mjs
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

// A small real PDF of three pages, made here.
const pdfBytes = () => {
  const pages = [1, 2, 3]
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((p) => `${2 + p * 2 - 1} 0 R`).join(' ')}] /Count ${pages.length} >>`]
  for (const p of pages) {
    const stream = `BT /F1 28 Tf 40 300 Td (Walking, page ${p}) Tj ET`
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents ${objects.length + 2} 0 R /Resources << /Font << /F1 ${2 + pages.length * 2 + 1} 0 R >> >> >>`)
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  }
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => (at.push(out.length), (out += `${i + 1} 0 obj\n${body}\nendobj\n`)))
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out)
}
const dir = mkdtempSync(join(tmpdir(), 'haligtree-qa-read-here-'))
const file = join(dir, 'On Walking.pdf')
writeFileSync(file, pdfBytes())

const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, electron, close } = s
const noteWindow = `BrowserWindow.getAllWindows().find((w) => /[?&]note=/.test(w.webContents.getURL()))`
/** Runs `code` in the note's own window and hands back what it says. */
const inWindow = (code) => electron.evaluate(async ({ BrowserWindow }, [find, code]) => eval(find)?.webContents.executeJavaScript(code), [noteWindow, code])
/** A real press, as a hand makes it, at a place in the note's window. */
const press = (at, type = 'mouse') => electron.evaluate(async ({ BrowserWindow }, [find, at, type]) => {
  const win = eval(find)
  if (!win) return
  if (type === 'key') return (win.webContents.sendInputEvent({ type: 'keyDown', keyCode: at, modifiers: ['meta'] }), win.webContents.sendInputEvent({ type: 'keyUp', keyCode: at, modifiers: ['meta'] }))
  win.webContents.sendInputEvent({ type: 'mouseDown', x: at.x, y: at.y, button: 'left', clickCount: 1 })
  win.webContents.sendInputEvent({ type: 'mouseUp', x: at.x, y: at.y, button: 'left', clickCount: 1 })
}, [noteWindow, at, type])
/** The book's name on its block, where a person clicks it; and what is under that point. */
const bookName = () => inWindow(`(() => { const el = document.querySelector('.tiptap-attachment.is-pdf .tiptap-attachment-name'); if (!el) return null; const r = el.getBoundingClientRect(); const x = Math.round(r.left + Math.min(20, r.width / 2)), y = Math.round(r.top + r.height / 2); const hit = document.elementFromPoint(x, y); return { x, y, hit: hit ? hit.tagName + '.' + String(hit.className).slice(0, 60) : null } })()`)
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const added = await h.evaluate((path) => window.api.haligtree('media:add', [{ path }]), file)
  const book = (await v('media:list')).find((one) => one.name === 'On Walking.pdf')
  check('the book is in Files', !!book, JSON.stringify(added))
  if (book) {
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Reading notes on the walking book.' }] }, { type: 'attachment', attrs: { src: book.src, name: book.name } }] }
    const id = await h.evaluate((body) => window.api.captures.create({ title: 'Reading notes', body }), body)
    const mainBefore = await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page'))
    await h.evaluate((id) => window.api.haligtree('notes:window', 'capture', id, null, null), id)
    await h.waitForTimeout(3000)
    const at = await bookName()
    check('the note opens in its own window, the book on its block', !!at, JSON.stringify(at))
    if (at) {
      await press(at)
      await h.waitForTimeout(3000)
      check('a click on the book\'s name reads it in the note\'s window', await inWindow('!!document.querySelector("[data-read-here=pdf] .pdf-reader")'), JSON.stringify(at))
      check('its pages draw there', await inWindow('document.querySelectorAll("[data-read-here=pdf] .pdf-page").length') >= 1)
      check('the main window stayed where it was', (await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page'))) === mainBefore)
      await press('[', 'key')
      await h.waitForTimeout(900)
      check('⌘[ is back on the note, its words as they were', await inWindow('document.querySelector("[data-read-here]") === null && /Reading notes on the walking book/.test(document.querySelector(".ProseMirror")?.textContent ?? "")'))
      // Again, and back with the button this time, pressed where it is drawn.
      await press(await bookName())
      await h.waitForTimeout(2500)
      const back = await inWindow(`(() => { const r = document.querySelector('[data-read-back]')?.getBoundingClientRect(); return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null })()`)
      check('"Back" shows over the book', !!back)
      if (back) await press(back)
      await h.waitForTimeout(900)
      check('"Back" is back on the note', await inWindow('document.querySelector("[data-read-here]") === null'))
    }
    await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /[?&]note=/.test(w.webContents.getURL())).forEach((w) => w.close()))
  }
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await close()
  rmSync(dir, { recursive: true, force: true })
}
done()
