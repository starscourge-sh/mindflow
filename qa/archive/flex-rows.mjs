// Flex Carousel rows (React Bits): Continue reading's covers on Home ("p. 134
// of 336", a click opens the book at that page); its "Show all" lands on
// Media's Reading shelf with the books in sight.
// The row keeps its room from the first paint (nothing below moves as it
// loads), never flips between still and moving at the width where it stops
// fitting, takes ↵ from the keyboard, and with Motion off is a still row.
// 0, 1 and 3 books; phone width. Frames with QA_SHOTS.
//
//   npx electron-vite build --outDir out-r
//   QA_ARGS=--sandbox QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-r/main/index.js HALIGTREE_QA_AWAY=1 node qa/flex-rows.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900 })
const { h, go, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.QA_SHOTS
const shot = (name) => shots && h.screenshot({ path: `${shots}/${name}.png` })

const COVERS = { Meditations: '0.55 0.18 0.16', Walden: '0.16 0.38 0.30', Middlemarch: '0.18 0.24 0.48' }
const PDF = (word) => {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 420] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const stream = `${COVERS[word] ?? '0.4 0.4 0.4'} rg 0 0 300 420 re f 0.95 0.9 0.8 rg 24 24 252 3 re f 1 1 1 rg BT /F1 30 Tf 30 340 Td (${word}) Tj ET BT /F1 12 Tf 30 316 Td (A NOVEL) Tj ET`
  objects[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => (at.push(out.length), (out += `${i + 1} 0 obj\n${body}\nendobj\n`)))
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return [...Buffer.from(out)]
}
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const make = (body) => h.evaluate((b) => window.api.captures.create({ kind: 'note', body: b }), { type: 'doc', content: body })
const row = (where) => h.evaluate((where) => {
  const box = document.querySelector(`${where} [data-picture-row]`)
  if (!box) return null
  const r = box.getBoundingClientRect()
  const car = box.querySelector('[data-flex-carousel]')
  const words = car ? [...box.querySelectorAll('[data-flex-carousel-caption] span:not(.mf-caption-out)')].map((one) => one.textContent) : [...box.querySelectorAll('[data-still-picture] span')].map((one) => one.textContent).filter(Boolean)
  return { mode: box.dataset.pictureRow, top: Math.round(r.top), height: Math.round(r.height), canvas: !!car?.querySelector('canvas'), fetched: Number(car?.dataset.fetched ?? 0), active: Number(car?.dataset.active ?? -1), words, still: box.querySelectorAll('[data-still-picture]').length }
}, where)
const see = async (where) => (await h.evaluate((where) => document.querySelector(`${where} [data-picture-row]`)?.scrollIntoView({ block: 'center' }), where), await wait(2500))
/** The lines of the right-click menu now open, then shut it. */
const menuLines = async () => {
  await wait(400)
  const lines = await h.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem]')].map((one) => one.textContent.trim()))
  await h.keyboard.press('Escape'); await wait(300)
  return lines
}
const below = (sel) => h.evaluate((sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().top ?? -1), sel)

try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: true })
  await h.evaluate(() => window.addEventListener('haligtree:pdf', (e) => (window.__opened = e.detail)))

  // --- 0 books: no row at all.
  await go('home'); await wait(1500)
  check('0 books part way: no covers row on Home', !(await h.evaluate(() => document.querySelector('[data-reading-row]'))))

  // --- 1 book, then 3.
  const books = []
  for (const [i, word] of ['Meditations', 'Walden', 'Middlemarch'].entries()) {
    const src = await h.evaluate((bytes) => window.api.saveFile(`${bytes.name}.pdf`, new Uint8Array(bytes.data)), { name: word, data: [...PDF(word), ...Buffer.from(`% ${i}\n`)] })
    await make([para(`Reading ${word}`), { type: 'attachment', attrs: { src, name: `${word}.pdf`, size: 900 } }])
    books.push(src)
  }
  // The test books have one real page: opening one in the reader marks it read, so their places are put back.
  const reset = async () => { await v('pdf:read', books[0], 134, 336); await v('pdf:read', books[1], 12, 280); await v('pdf:read', books[2], 401, 880) }
  await v('pdf:read', books[0], 134, 336)
  await go('media'); await go('home'); await wait(1500)
  await see('[data-continue-reading]')
  const one = await row('[data-continue-reading]')
  // A row that fits whole is still, like Home's other shelves; only more than fit makes it flow.
  check('1 book: a still covers row on Home, no carousel', one?.mode === 'still' && !one.canvas && one.still === 1, JSON.stringify(one))
  check('its title and "p. 134 of 336" under the cover', one?.words.includes('Meditations') && one.words.includes('p. 134 of 336'), JSON.stringify(one?.words))
  const flush = await h.evaluate(() => { const head = document.querySelector('[data-continue-reading] h2, [data-continue-reading] h3'); const card = document.querySelector('[data-continue-reading] [data-still-picture]'); return head && card ? Math.round(card.getBoundingClientRect().left - head.getBoundingClientRect().left) : null })
  check("the cover starts exactly under its heading", flush !== null && Math.abs(flush) <= 2, flush)
  await shot('home-1-book')
  await v('pdf:read', books[1], 12, 280)
  await v('pdf:read', books[2], 401, 880)
  await go('media'); await wait(300)

  // Stillness: the row's box and what is below it, at first paint and after the covers are in.
  await go('home')
  await h.evaluate(() => document.querySelector('[data-continue-reading]')?.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const frames = []
  for (let i = 0; i < 40; i++) {
    frames.push(await h.evaluate(() => {
      const box = document.querySelector('[data-continue-reading] [data-picture-row]')
      const next = document.querySelector('[data-continue-reading]')?.nextElementSibling
      return box ? `${Math.round(box.getBoundingClientRect().height)}:${Math.round(next?.getBoundingClientRect().top ?? -1)}` : 'none'
    }))
    if (shots && i % 4 === 0) await h.screenshot({ path: `${shots}/home-load-${String(i).padStart(2, '0')}.png`, clip: { x: 0, y: 0, width: 1300, height: 900 } })
    await wait(50)
  }
  check('nothing moves as the covers load: the row keeps 250px and the section below stays put, 40 frames 50ms apart', new Set(frames).size === 1 && frames[0].startsWith('250:'), [...new Set(frames)].join(' | '))
  const three = await row('[data-continue-reading]')
  check('3 books: three still covers, each with its title and page', three?.mode === 'still' && three.still === 3 && ['Middlemarch', 'Walden', 'Meditations'].every((t) => three.words.includes(t)), JSON.stringify(three))
  await shot('home-3-books')

  // A window just wide enough for the covers: the row picks still or moving once and keeps it. It flipped between the
  // two many times a second there (the moving row's box was 16px wider than the still one's, so each made the other
  // fit), a new drawing surface each time and the covers fetched again: blank cards (the owner, 6 Dec, on their book).
  // Where it stops fitting is found as a person finds it, narrowing the window by its edge (Home's column has a cap,
  // so sums from the window's width miss it); then that edge is crossed in 3px steps, each held 700ms and watched for
  // any change of mode.
  const hold = (w, ms) => c.size(w, 900).then(() => h.evaluate((ms) => new Promise((done) => {
    const box = document.querySelector('[data-continue-reading] [data-picture-row]')
    let n = 0
    const seen = new MutationObserver(() => n++)
    seen.observe(box, { attributes: true, attributeFilter: ['data-picture-row'] })
    setTimeout(() => (seen.disconnect(), done({ box: Math.round(box.getBoundingClientRect().width), mode: box.dataset.pictureRow, n })), ms)
  }), ms)).then((one) => ({ w, ...one }))
  let edge = 0
  for (let w = 1300; w >= 400 && !edge; w -= 40) if ((await hold(w, 300)).mode === 'moving') edge = w
  const flips = []
  if (edge) for (let w = edge - 6; w <= edge + 45; w += 3) flips.push(await hold(w, 700))
  check('on the edge of fitting, the covers row keeps one mode at each width (both modes met on the way)',
    edge && flips.every((one) => one.n === 0) && new Set(flips.map((one) => one.mode)).size === 2,
    edge ? flips.map((one) => `${one.w}:${one.box}px ${one.mode} ${one.n}`).join(' | ') : 'never left the still row down to a 400px window')
  await c.size(1300, 900); await wait(800)

  // A click on a cover opens it at once; right-click is the book's own menu; the hand shows.
  await go('home'); await wait(1000)
  await see('[data-continue-reading]')
  await h.evaluate(() => (window.__opened = null))
  const first = h.locator('[data-continue-reading] [data-still-picture="0"]')
  // Books read within the same moment may sit in either order, so the first cover is read, not assumed.
  const firstTitle = await first.evaluate((el) => [...el.querySelectorAll('span')].map((one) => one.textContent).find(Boolean))
  const AT = { Meditations: [books[0], 134], Walden: [books[1], 12], Middlemarch: [books[2], 401] }
  await first.hover(); await wait(200)
  check('the hand over a cover', await h.evaluate(() => getComputedStyle(document.querySelector('[data-continue-reading] [data-still-picture="0"]')).cursor) === 'pointer')
  await first.click({ button: 'right' })
  const coverMenu = await menuLines()
  check('right-click on a cover: the book\'s own menu (Continue at its page), and no "Show in Finder"', coverMenu.some((l) => l.startsWith(`Continue at p. ${AT[firstTitle]?.[1]}`)) && !coverMenu.some((l) => /Finder/.test(l)), JSON.stringify(coverMenu))
  await first.click(); await wait(400)
  const clicked = await h.evaluate(() => window.__opened)
  check('a click opens the book under it at its page', clicked?.src === AT[firstTitle]?.[0] && clicked.page === AT[firstTitle]?.[1], JSON.stringify(clicked))
  await h.keyboard.press('Escape'); await wait(600)

  // Keyboard: each cover is a button; Tab to one and ↵ opens it at its page.
  await reset()
  await go('media'); await go('home'); await wait(1000)
  await see('[data-continue-reading]')
  await h.focus('[data-continue-reading] [data-still-picture="1"]')
  const picked = await h.evaluate(() => [...(document.activeElement?.querySelectorAll('span') ?? [])].map((one) => one.textContent).find(Boolean))
  await h.evaluate(() => (window.__opened = null))
  await h.keyboard.press('Enter'); await wait(400)
  const opened = await h.evaluate(() => window.__opened)
  const SRC = { Meditations: books[0], Walden: books[1], Middlemarch: books[2] }
  check('↵ on a focused cover opens that book', !!picked && opened?.src === SRC[picked], JSON.stringify({ picked, opened }))

  // The Reading shelf with three books: each shows once, on the shelf, and no Continue reading row repeats them over
  // it (the owner's rule, 10 Nov, 653a88d16: "Continue reading waits until the shelf is too long to see at once";
  // pdf-library.tsx draws it past FEW, 4 books).
  await go('media'); await wait(800)
  await h.locator('[data-page=media] [data-media-kinds]').getByText('Reading', { exact: true }).first().click(); await wait(4500)
  const onShelf = await h.evaluate(() => ({ row: !!document.querySelector('[data-shelf-continue]'), books: document.querySelectorAll('[data-library] [data-book]').length }))
  // A book with a place kept (Meditations, p. 134): the menu only says "Continue at p." where there is a place to go on from.
  await h.locator('[data-library] [data-book]', { hasText: 'Meditations' }).first().click({ button: 'right' })
  const shelfMenu = await menuLines()
  check('the shelf\'s book card has the same menu', shelfMenu.some((l) => /^Continue at p\./.test(l)) && !shelfMenu.some((l) => /Finder/.test(l)), JSON.stringify(shelfMenu))
  check('Media\'s Reading shelf with three books: each once, no covers row over them', !onShelf.row && onShelf.books === 3, JSON.stringify(onShelf))
  await shot('media-pdf-shelf')

  // (Wrapped's pictures page is checked in qa/wrap-first.mjs.)

  // --- Dark: every row, and the grain on the Journal banner.
  if (shots) {
    const dark = (on) => h.evaluate((on) => { localStorage.setItem('theme', on ? 'dark' : 'paper'); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })) }, on)
    await reset()
    await dark(true); await wait(600)
    await go('media'); await go('home'); await wait(1000); await see('[data-continue-reading]')
    await shot('dark-home-continue')
    await go('media'); await wait(800)
    await h.locator('[data-page=media] [data-media-kinds]').getByText('Reading', { exact: true }).first().click(); await wait(3500)
    await shot('dark-media-pdf-shelf')
    await go('day'); await wait(2500)
    await h.evaluate(() => document.documentElement.toggleAttribute('data-awake', true))
    const banner = await h.evaluate(() => { const r = document.querySelector('[data-scene]')?.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height } })
    if (banner) await h.screenshot({ path: `${shots}/dark-grain-banner.png`, clip: banner })
    await dark(false); await wait(600)
  }

  // --- Show all: Continue reading's "Show all" goes to Media.
  await reset()
  await go('media'); await go('home'); await wait(1200); await see('[data-continue-reading]')
  await h.locator('[data-continue-reading] button', { hasText: 'Show all' }).first().click(); await wait(1200)
  // With three books they are the shelf itself (no row over it, see above): every one must be in sight as Media opens.
  const landed = await h.evaluate(() => { const tops = [...document.querySelectorAll('[data-page=media] [data-library] [data-book]')].map((one) => Math.round(one.getBoundingClientRect().top)); return { media: !!document.querySelector('[data-page=media]'), pdfs: !!document.querySelector('[data-library]'), tops, inView: tops.length === 3 && tops.every((top) => top >= 0 && top < innerHeight - 100) } })
  check('Continue reading\'s "Show all" opens Media on the PDF shelf, its books in progress in view', landed.media && landed.pdfs && landed.inView, JSON.stringify(landed))
  await shot('show-all-media')

  // --- Motion off: a still row of the same height. (Media's picture carousel and its Motion-off and 5,000-picture
  // checks went with it on 8 Nov, cb7198140: "Pictures go by month as Photos keeps them... the picture carousel is
  // gone"; months at 5,000 are checked in qa/files-piles.mjs.)
  await reset()
  await v('settings:set', { motion: false })
  await go('media'); await go('home'); await wait(1200)
  await see('[data-continue-reading]')
  const homeStill = await row('[data-continue-reading]')
  await shot('home-still')
  console.log('  still row box', await h.evaluate(() => { const el = document.querySelector('[data-continue-reading] [data-picture-row] [role=list]'); return el && { cw: el.clientWidth, sw: el.scrollWidth } }))
  check('Motion off on Home: still covers, the same 250px, all three drawn', homeStill?.mode === 'still' && homeStill.height === 250 && homeStill.still === 3, JSON.stringify(homeStill))
  await h.evaluate(() => (window.__opened = null))
  const firstStill = await h.locator('[data-continue-reading] [data-still-picture="0"]').innerText()
  await h.locator('[data-continue-reading] [data-still-picture="0"]').click(); await wait(400)
  const stillOpened = await h.evaluate(() => window.__opened)
  check('a still cover opens its book at its page too', !!stillOpened && firstStill.includes(`p. ${stillOpened.page} of`), JSON.stringify([firstStill, stillOpened]))
  await h.keyboard.press('Escape'); await wait(600)
  await v('settings:set', { motion: true })

  // --- Phone width.
  await c.size(390, 844)
  await reset()
  await go('media'); await go('home'); await wait(1500)
  await see('[data-continue-reading]')
  const phone = await h.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: innerWidth, row: Math.round(document.querySelector('[data-continue-reading] [data-picture-row]')?.getBoundingClientRect().width ?? 0) }))
  check('phone width: the covers row fits, no sideways scroll', phone.wide <= phone.view + 1 && phone.row > 0 && phone.row <= phone.view, JSON.stringify(phone))
  await shot('home-phone')
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
