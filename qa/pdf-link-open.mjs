// An everyday reader follows a link in a note to a page deep in a book: the book opens at that page, its picture on
// screen, within 300 ms (asked: about 0.9 s on a first open). Timed from the link's ask (the event a note's link
// sends, pdf-reader.tsx `openPdf`) to the first frame with that page's canvas on screen. Twice: the book's first
// open in this run (cold), then, after going back to the note, another page of it (warm).
//   qa/run-one.sh out-x pdf-link-open
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900, seeded: !!process.env.QA_ARGS })
const { h } = c
try {
  await c.v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})
  // The biggest PDF in the book (its page count is known only once it has been read, so by its size).
  const books = (await c.v('pdf:library')).sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0))
  console.log(books.map((one) => `${one.title}: ${one.pages ?? '?'} pages, ${Math.round((one.bytes ?? 0) / 1024)} KB`).join('\n'))
  const book = books[0]
  check('the book has a PDF', !!book, `${books.length}`)
  // Not opened yet in this run, so not read: a page known to be in any book of a dozen pages or more.
  book.pages ??= 15
  await c.go('captures'); await h.waitForTimeout(1500)
  const follow = (page) => h.evaluate(([src, name, page]) => new Promise((resolve) => {
    const t0 = performance.now()
    const look = () => {
      const sheet = document.querySelector(`.pdf-page[data-page="${page}"]`)
      const r = sheet?.getBoundingClientRect()
      if (sheet?.querySelector('canvas') && r.top < innerHeight && r.bottom > 0) return requestAnimationFrame(() => setTimeout(() => resolve(Math.round(performance.now() - t0))))
      if (performance.now() - t0 < 10000) requestAnimationFrame(look)
      else resolve(99999)
    }
    window.dispatchEvent(new CustomEvent('haligtree:pdf', { detail: { src, name, page } }))
    requestAnimationFrame(look)
  }), [book.src, book.name, page])
  const deep = Math.min(book.pages - 3, 12)
  const cold = await follow(deep)
  await h.keyboard.press('Meta+BracketLeft'); await h.waitForTimeout(1500)
  const warm = await follow(Math.min(book.pages, deep + 3))
  console.log(`"${book.title}" (${book.pages} pages): page ${deep} cold ${cold} ms, page ${deep + 3} warm ${warm} ms`)
  check('a link to a page deep in a book shows that page within 300 ms, cold and warm', cold <= 300 && warm <= 300, `${cold}, ${warm} ms`)
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
