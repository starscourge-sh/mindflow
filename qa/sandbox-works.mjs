// The example book's works arrive whole, as its people do: every work on the Sources page (and Gandalf's book, which his
// page opens) has what kind it is, its year where one can be given, who wrote it and a line about it from the first
// frame its page shows; opening every one of them asks Wikipedia nothing (counted on a stand-in address). A where that
// names its year already is never given it twice under a quote. A source you add yourself is still looked up when its
// page is first opened, and never before.
//
// Run on a sandbox seeded by this build: an empty QA_DATA seeds one (about 160 s), HALIGTREE_QA_STORY names its story.
//   QA_ARGS=--sandbox QA_DATA=<empty or a seeded copy> HALIGTREE_QA_STORY=frankenstein QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/sandbox-works.mjs
// QA_SHOTS=<folder>: the Sources page's works and three works' pages, light and dark, and frames of one opening.
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { reachGrip } from './grip-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_STORY ??= 'frankenstein'

// Every ask is counted; only A Book of My Own has an article (this stand-in for Wikipedia's, written like one).
const asks = []
const server = createServer((req, res) => {
  asks.push(decodeURIComponent(req.url))
  res.setHeader('content-type', 'application/json')
  if (req.url.startsWith('/wiki/A_Book_of_My_Own')) return void res.end(JSON.stringify({ type: 'standard', title: 'A Book of My Own', description: 'Book', extract: 'A Book of My Own is a 1931 collection of essays on reading and keeping notes.', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/A_Book_of_My_Own' } } }))
  res.statusCode = 404
  res.end('{}')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
process.env.HALIGTREE_QA_WIKI = `http://127.0.0.1:${server.address().port}/wiki/`

// A few read in full: [where, kind, year, who wrote it]. The rest need a kind and a line.
const SURE = [['Pride and Prejudice, chapter 1', 'Novel', '1813', 'Jane Austen'], ['Frankenstein, chapter 4 (1831)', 'Novel', '1831', 'Mary Shelley'],
  ['Hamlet, Act 1, Scene 3', 'Play', '', 'William Shakespeare'], ['The Odyssey, Book 1, tr. Samuel Butler (1900)', 'Epic poem', '1900', 'Homer'], ["Grandad's shelf", 'Bookshelf', '', '']]
const STORY = { sherlock: 'A Scandal in Bohemia', frankenstein: 'Frankenstein', dracula: 'Dracula', pride: 'Pride and Prejudice', odyssey: 'The Odyssey' }
const story = process.env.HALIGTREE_QA_STORY
const GANDALF_BOOK = 'The Fellowship of the Ring'

const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, v, size, look, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
// A work's own row on Sources, by the id it is listed under. The list draws only the rows in view, so its page is
// scrolled down until the row is drawn (`reveal`), as a person scrolls to find it.
const rowOf = (name) => h.locator(`[data-row][data-id=${JSON.stringify(`medium:${name}`)}]`).first()
// With the pointer over the list and the wheel, as a person does: up to its top, then down until the row is in view.
// (It set the scroller's scrollTop once: sent to the top from a place where the row was drawn, the row was still in the
// page for that frame and taken as found, then the list drew its top and the press waited on a row that had gone.)
const placeOf = (id) => h.evaluate((id) => {
  let box = document.querySelector('[data-row]')?.parentElement
  while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
  if (!box) return null
  const at = box.getBoundingClientRect()
  const row = document.querySelector(`[data-row][data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect()
  return { x: at.left + at.width / 2, y: at.top + Math.min(200, at.height / 2), top: box.scrollTop, room: box.clientHeight, end: box.scrollTop >= box.scrollHeight - box.clientHeight - 1, shown: !!row && row.top >= at.top && row.bottom <= at.bottom - 48 }
}, id)
const reveal = async (name) => {
  const id = `medium:${name}`
  let at = await placeOf(id)
  if (!at) return false
  await h.mouse.move(at.x, at.y)
  for (let n = 0; n < 20 && at.top > 1; n++) (await h.mouse.wheel(0, -Math.max(at.top, 400)), await wait(200), (at = await placeOf(id)))
  for (let n = 0; n < 60 && at && !at.shown && !at.end; n++) (await h.mouse.wheel(0, at.room * 0.6), await wait(250), (at = await placeOf(id)))
  return !!at?.shown
}
// One work's page from just before it is asked for: the first frame it can be seen, its line (words, the wait for
// Wikipedia, or the ask for one), its kind and year as typed in its line, and who wrote it; whether any of it changes
// in the half second after. `open` is how it is asked for: the app's own event, or a press on something.
const firstFrame = (name, how = 'event') => h.evaluate(([name, how]) => new Promise((resolve) => {
  const start = performance.now()
  if (how === 'event') window.dispatchEvent(new CustomEvent('haligtree:source', { detail: `medium:${name}` }))
  const read = () => {
    const page = document.querySelector('[data-source-page="medium"]')
    const head = page?.querySelector('[data-source-name]')
    if (!page || !head || !page.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || head.textContent.trim() !== name) return null
    const line = page.querySelector('[data-bio-room], [data-bio], [data-bio-add]')
    const fact = (label) => page.querySelector(`[data-fact="${label}"]`)?.value ?? ''
    // Its name cut short while the row still had room for all of it.
    const room = head.parentElement.parentElement.getBoundingClientRect().right - head.getBoundingClientRect().left - 24
    const cut = head.scrollWidth > head.clientWidth + 1 && head.scrollWidth <= room
    return { cut, line: line ? (line.hasAttribute('data-bio-room') ? 'looking up' : line.hasAttribute('data-bio') ? 'words' : 'add') : 'none', kind: fact('Kind'), year: fact('Year'),
      by: page.querySelector('[data-work-line]')?.textContent.trim() ?? '', words: page.querySelector('[data-bio-text] [contenteditable="true"]')?.textContent?.slice(0, 60) ?? '' }
  }
  let first = null
  let steady = true
  const tick = setInterval(() => {
    const now = performance.now() - start
    const seen = read()
    if (seen && !first) first = { t: Math.round(now), ...seen }
    else if (seen && first && (seen.line !== first.line || seen.kind !== first.kind || seen.by !== first.by)) steady = false
    if ((first && now - first.t > 500) || now > 3500) (clearInterval(tick), resolve(first ? { ...first, steady } : null))
  }, 50)
}), [name, how])

try {
  // ---- A first-timer arriving in the sandbox looks around before anything else (13 Dec frames: faults no check asked about).
  await wait(2500)
  // Where they are is said over the Sandbox menu at the sidebar's foot (which holds "Back to my notes"), never as a bar at
  // the page's foot where a note's thought bar stands.
  // Readable there: its words stand out from what lies under them (13 Dec: a light card under the sidebar's light ink
  // showed only “Got it”).
  const arrival = await h.evaluate(() => {
    const note = document.querySelector('[data-corner-dock] [data-sandbox-arrival]')
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const rgba = (css) => { paint.clearRect(0, 0, 1, 1); paint.fillStyle = '#000'; paint.fillStyle = css; paint.fillRect(0, 0, 1, 1); return [...paint.getImageData(0, 0, 1, 1).data] }
    const light = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    let under = note
    while (under && rgba(getComputedStyle(under).backgroundColor)[3] < 128) under = under.parentElement
    const words = note?.querySelector('p')
    const apart = (el) => (el && under ? Math.round(Math.abs(light(rgba(getComputedStyle(el).color)) - light(rgba(getComputedStyle(under).backgroundColor))) * 100) : 0)
    const done = note?.querySelector('button')
    return { corner: !!note, foot: !!document.querySelector('[data-hint-line="sandbox-arrival"]'), apart: apart(words), done: done?.textContent, doneApart: apart(done),
      // No box drawn round it: the stock button drew an empty outline on the sidebar's cloth (14 Dec).
      doneBox: done ? getComputedStyle(done).borderTopWidth !== '0px' || rgba(getComputedStyle(done).backgroundColor)[3] > 0 : null }
  })
  check('arriving: "You’re in the sandbox" is said, readable, in the sidebar over its Sandbox menu, not as a bar at the page foot', arrival.corner && !arrival.foot && arrival.apart >= 40, JSON.stringify(arrival))
  check('its “Got it” is as readable as its words, a word in their ink, not an empty box', arrival.done === 'Got it' && arrival.doneApart >= 40 && arrival.doneBox === false, JSON.stringify(arrival))
  // A week's digest in the corner says what it is in words of the sidebar's size, not only in the ticket's 6-point print.
  const corner = await h.evaluate(() => {
    const said = document.querySelector('[data-wrap-corner-said]')
    return document.querySelector('[data-wrap-corner]') ? { said: said?.innerText.replace(/\s+/g, ' ') ?? '', size: said ? parseFloat(getComputedStyle(said).fontSize) : 0 } : null
  })
  if (corner) check('the digest in the sidebar corner says what it is, readable', /digest is out/.test(corner.said) && corner.size >= 12, JSON.stringify(corner))
  // A reader who keeps quotes opens the sample page of them: each quote is in another voice than their own writing (the
  // display italic, a step larger, under an opening mark in the quote's ink), and the line that says who said it is its
  // credit: upright, smaller, on the quote's own left edge. They were one slanted sans under a plain bar, the source in
  // the same voice as the quote (the owner, 16 Dec: "quotes look dry - remember i want premium delightful design").
  // Then they add a quote of their own under the last one, as they would on any page.
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('time given us'); await wait(900)
  const timeRow = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /the time given us/ }).first()
  if (await timeRow.count()) await timeRow.click()
  else await h.keyboard.press('Escape')
  await h.waitForFunction(() => [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].some((one) => one.checkVisibility() && one.textContent.includes('a-fishing')), null, { timeout: 12000 }).catch(() => {})
  await wait(1200)
  const readQuotes = () => h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('a-fishing'))
    if (!words) return null
    const own = getComputedStyle(words)
    return {
      own: { size: parseFloat(own.fontSize), face: own.fontFamily.split(',')[0] },
      quotes: [...words.querySelectorAll('blockquote')].map((quote) => {
        const lines = [...quote.children].filter((one) => one.tagName === 'P')
        const first = lines[0]; const last = lines.at(-1)
        const said = first && getComputedStyle(first); const by = last && getComputedStyle(last)
        const mark = getComputedStyle(quote, '::after')
        return {
          said: first?.textContent.slice(0, 24) ?? '', face: said?.fontFamily.split(',')[0].replace(/["']/g, '') ?? '', slant: said?.fontStyle, size: said ? parseFloat(said.fontSize) : 0, ink: said?.color,
          mark: mark.content.replace(/["']/g, ''), markInk: mark.color, markSize: parseFloat(mark.fontSize), bar: getComputedStyle(quote, '::before').content,
          lines: lines.length, credit: lines.length > 1 && last.classList.contains('mf-quote-credit'), by: last?.textContent ?? '', bySlant: by?.fontStyle, bySize: by ? parseFloat(by.fontSize) : 0,
          byFace: by?.fontFamily.split(',')[0] ?? '', edge: first && last ? Math.round(last.getBoundingClientRect().left - first.getBoundingClientRect().left) : null
        }
      })
    }
  })
  const quoted = await readQuotes()
  const three = quoted?.quotes.slice(0, 3) ?? []
  check('a page of quotes: each quote is in the display italic, larger than the writing round it, its opening mark a letter of it, in its size and ink, and no bar (the owner, 16 Dec, of a big green one: "tacky")',
    three.length === 3 && three.every((one) => /Fraunces/.test(one.face) && one.slant === 'italic' && one.size > quoted.own.size + 1 && one.mark === '“' && one.markInk === one.ink && Math.abs(one.markSize - one.size) < 0.5 && one.bar === 'none'), JSON.stringify({ own: quoted?.own, three: three.map(({ said, face, slant, size, mark, markInk, markSize, bar, ink }) => ({ said, face, slant, size, mark, markInk, markSize, bar, ink })) }))
  check('a page of quotes: the line that says who said it is the credit: upright, smaller than the writing, in the note’s own face, on the quote’s left edge',
    three.length === 3 && three.every((one) => one.credit && one.bySlant === 'normal' && one.bySize < quoted.own.size && one.byFace === quoted.own.face && one.edge === 0) && /Marcus Aurelius/.test(three[0].by) && /Thoreau/.test(three[1].by) && /Ecclesiastes/.test(three[2].by),
    JSON.stringify(three.map(({ by, credit, bySlant, bySize, byFace, edge }) => ({ by, credit, bySlant, bySize, byFace, edge }))))
  // One left edge for every block's words (the owner, 18 Dec, of a quote set 62px in from the writing round it: "why the
  // misalignement?", "both"): each quote's first word and its credit's start where a paragraph's first word does; only
  // the opening mark hangs out before it. Read off the letters themselves, never the boxes.
  const edges = await h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('a-fishing'))
    const start = (el) => {
      const walk = el && document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.textContent.trim() && !t.parentElement.closest('[data-margin-note], .mf-margin-note') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) })
      const text = walk?.nextNode()
      if (!text) return null
      const range = document.createRange(); range.setStart(text, text.textContent.search(/\S/)); range.setEnd(text, text.textContent.search(/\S/) + 1)
      return Math.round(range.getBoundingClientRect().left * 10) / 10
    }
    const plain = start([...(words?.querySelectorAll(':scope > p:not([data-banner])') ?? [])].find((one) => one.textContent.trim().length > 20))
    return { plain, quotes: [...(words?.querySelectorAll(':scope > blockquote') ?? [])].map((quote) => ({ said: quote.textContent.slice(0, 20), words: start(quote.querySelector('p')), credit: ((by) => by && Math.round((by.getBoundingClientRect().left + parseFloat(getComputedStyle(by).paddingLeft)) * 10) / 10)(quote.querySelector('.mf-quote-credit')) })) }
  })
  check('a page of quotes: each quote’s words and its credit (its rule) start on the same left edge as a paragraph’s words, not set in',
    edges.plain != null && edges.quotes.length >= 3 && edges.quotes.every((one) => one.words != null && Math.abs(one.words - edges.plain) <= 1 && (one.credit == null || Math.abs(one.credit - edges.plain) <= 1)), JSON.stringify(edges))
  // Each margin number by its own line's first words: in this note, which opens on a banner, they all stood 12px low.
  const beside = await h.evaluate(() => {
    const words = [...document.querySelectorAll('[data-open] .tiptap.ProseMirror')].find((one) => one.querySelector('blockquote') && one.getBoundingClientRect().width)
    const middle = (r) => r.top + r.height / 2
    const marks = [...(words?.parentElement.querySelectorAll('.mf-lines .mf-line > span') ?? [])].map((one) => middle(one.getBoundingClientRect()))
    return [...(words?.querySelectorAll(':scope > p, :scope > blockquote > p') ?? [])].filter((one) => one.textContent.trim()).map((one) => {
      // Its own first words: never a sticker stuck on the line or a note in its margin.
      const texts = document.createTreeWalker(one, NodeFilter.SHOW_TEXT, (node) => (node.data.trim() && !node.parentElement.closest('[contenteditable="false"]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP))
      const range = document.createRange(); range.selectNodeContents(texts.nextNode() ?? one)
      const line = middle(range.getClientRects()[0])
      return { words: one.textContent.slice(0, 16), off: Math.round(Math.min(...marks.map((at) => Math.abs(at - line))) * 10) / 10 }
    })
  })
  check('a page of quotes under a banner: every line number stands by the first line of its own words', beside.length >= 7 && beside.every((one) => one.off <= 7), JSON.stringify(beside))
  if (shots) for (const name of ['light', 'dark']) { await look(name); await wait(300); await h.screenshot({ path: `${shots}/quote-look-${name}.png` }) }
  if (shots) await look('light')
  // A quote of their own, written under the third: out of that quote with two Returns, then "> ", the words, Return, who.
  if (three.length === 3) {
    // In the note's own words (the one readQuotes reads): the page's third quote anywhere was another editor's (one-note,
    // 18 Dec: three editors on the page, the caret left in an empty line of a quote that was not this note's).
    const third = h.locator('.tiptap.ProseMirror.haligtree-editor:visible', { hasText: 'a-fishing' }).first().locator('blockquote').nth(2).locator('p').last()
    // ⌘→ is a Mac's end of line: End only scrolls the page there, and leaves the caret where it was.
    await third.click(); await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter'); await wait(300)
    // Diagnostic, not a check (18 Dec): where the keys are, and any carry mark left up that would hold them (carry-cursor.ts).
    console.log('before "> ":', await h.evaluate(() => ({ focus: `${document.activeElement?.tagName}.${String(document.activeElement?.className).slice(0, 60)}`, inQuote: !!getSelection()?.anchorNode?.parentElement?.closest('blockquote'), at: (() => { const node = getSelection()?.anchorNode; const block = (node?.nodeType === 1 ? node : node?.parentElement)?.closest('p, li, h1, h2, h3, pre, blockquote'); return block ? `${block.parentElement?.tagName}>${block.tagName} "${block.textContent.slice(0, 40)}" next: ${block.nextElementSibling?.tagName ?? 'none'}` : String(node?.nodeName) })(), editors: document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor').length, marks: [...document.documentElement.attributes].map((one) => one.name).filter((one) => /drag|carry|stretch|scrub|resiz/.test(one)) })))
    // Diagnostic, not a check (one-note, 18 Dec): the note's saved words right after "> " and a second later, to tell a
    // quote never made from one written over.
    const savedWords = () => h.evaluate(async () => {
      const one = (await window.api.captures.list()).find((note) => /time given us/.test(note.label))
      const got = one && (await window.api.captures.get(one.id))
      return JSON.stringify((got?.body?.content ?? []).slice(-3))
    }).catch((error) => `unread: ${error.message}`)
    await h.keyboard.type('> ')
    console.log('after "> ", the caret in a quote:', await h.evaluate(() => !!getSelection()?.anchorNode?.parentElement?.closest('blockquote')))
    console.log('saved words just after "> ":', await savedWords())
    await wait(1000)
    console.log('saved words a second after "> ":', await savedWords())
    await h.keyboard.type('We suffer more often in imagination than in reality.'); await h.keyboard.press('Enter'); await h.keyboard.type('Seneca, Letters'); await wait(500)
    const writing = (await readQuotes())?.quotes ?? []
    await h.keyboard.press('ArrowUp'); await wait(700)
    const left = (await readQuotes())?.quotes ?? []
    check('a quote of their own: who said it is still in the quote’s voice while it is being written, and is set as the credit once the caret leaves the line, the quote above keeping its own',
      writing.length === 4 && writing[3].lines === 2 && !writing[3].credit && writing[3].bySlant === 'italic' && left.length === 4 && left[3].credit && left[3].bySlant === 'normal' && left[3].by === 'Seneca, Letters' && left[2].credit && writing[2].credit,
      JSON.stringify({ writing: writing.slice(2).map(({ by, credit, bySlant, lines }) => ({ by, credit, bySlant, lines })), left: left.slice(2).map(({ by, credit, bySlant }) => ({ by, credit, bySlant })) }))
    // A full stop makes it a sentence of the quote again: the way out when the app is wrong about a line.
    await h.keyboard.press('ArrowDown'); await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.type('.'); await wait(400)
    const stopped = (await readQuotes())?.quotes ?? []
    check('a quote of their own: a full stop at its end makes the last line a line of the quote again', stopped.length === 4 && !stopped[3].credit && stopped[3].bySlant === 'italic', JSON.stringify(stopped.slice(3).map(({ by, credit, bySlant }) => ({ by, credit, bySlant }))))
    if (shots) await h.screenshot({ path: `${shots}/quote-own.png` })
  }
  // A planner of pictures in two columns (the owner, 16 Dec: "i think their images now illsized"): each was set 190 wide
  // when the page was narrower, and floated in a column twice that. Each fills its column, on the edge its words keep.
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Sistine ceiling: a reading note'); await wait(900)
  const ceilingRow = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /Sistine ceiling/ }).first()
  if (await ceilingRow.count()) await ceilingRow.click()
  else await h.keyboard.press('Escape')
  await wait(2500)
  const inColumns = () => h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Libyan Sibyl'))
    return [...(words?.querySelectorAll('[data-columns] img') ?? [])].filter((one) => one.naturalWidth).map((one) => {
      const column = one.closest('[data-column]').getBoundingClientRect(), r = one.getBoundingClientRect()
      return { share: Math.round((r.width / column.width) * 100) / 100, shape: Math.round((r.width / r.height / (one.naturalWidth / one.naturalHeight)) * 100) / 100 }
    })
  })
  const fills = await inColumns()
  check('pictures in two columns each fill their column, whole and in their own shape', fills.length >= 2 && fills.every((one) => one.share >= 0.88 && one.share <= 1.01 && Math.abs(one.shape - 1) <= 0.03), JSON.stringify(fills))
  if (shots) for (const name of ['light', 'dark']) { await look(name); await wait(300); await h.screenshot({ path: `${shots}/columns-pictures-${name}.png` }) }
  // The same page's handwritten line under a bullet, with a note linked in it (the owner, 16 Dec: "ddnt i ask for more
  // breathing room when cursive"): the link made it a mixed line, which got no room of its own.
  const handLine = () => h.evaluate(() => {
    const line = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor p')].find((one) => one.checkVisibility() && one.textContent.startsWith('High praise from a friend'))
    if (!line) return null
    line.scrollIntoView({ block: 'center' })
    return Math.round(line.getBoundingClientRect().top - line.previousElementSibling.getBoundingClientRect().bottom)
  })
  const above = await handLine(); await wait(400)
  check('a handwritten line with a link in it stands a little apart from the bullet above it (10 to 18px)', above !== null && above >= 10 && above <= 18, String(above))
  if (shots) await h.screenshot({ path: `${shots}/hand-line.png` })
  if (shots) await look('light')
  // Someone who keeps a paper commonplace book looks up the sample page on memory from ⌘K, as the site shows it (15 Dec:
  // one huge marble head over plain paragraphs "falls short" for them): the lines copied out with where they are from
  // in the margin column beside them, cut-outs stuck on, a paragraph in the keeper's hand, and no picture wider than the
  // words' column.
  // First, a note just opened with a sticker low in the window: its first few px of scroll carry it from where it stands,
  // never to another place first (the owner, 16 Dec, of the watch on Gandalf's page: "seems to snap into a slightly
  // different position first and then start").
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('On Gandalf'); await wait(900)
  await h.locator('div[aria-label="Search"] button[data-row]', { hasText: /On Gandalf/ }).first().click()
  await h.waitForFunction(() => [...document.querySelectorAll('.hg-sticker img')].some((one) => one.checkVisibility() && one.naturalWidth > 0), null, { timeout: 12000 }).catch(() => {})
  await wait(1200)
  const firstStep = await h.evaluate(async () => {
    const one = [...document.querySelectorAll('.hg-sticker')].find((it) => it.checkVisibility()); const page = one?.closest('.tiptap')
    let box = page?.parentElement
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    if (!one || !box) return null
    const at = () => Math.round(one.getBoundingClientRect().top * 10) / 10
    const low = Math.round(((at() - box.getBoundingClientRect().top) / box.clientHeight) * 100) / 100
    // From where it opened: at its top, or where it was left earlier in this walk (the Seneca line typed under the
    // quotes), as a note reopened is (lib/note-place.ts), unless it was left read to its end.
    const start = box.scrollTop
    const seen = [at()]
    for (const y of [4, 8, 12]) { box.scrollTop = start + y; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); seen.push(at()) }
    return { start, low, seen, steps: seen.slice(1).map((y, i) => Math.round((seen[i] - y) * 10) / 10) }
  })
  check('a note just opened, scrolled for the first time: its sticker goes from where it stands, each 4px of scroll moving it 4 to 5px, the first as the rest', !!firstStep && firstStep.low > 0.5 && firstStep.steps.every((by) => by >= 4 && by <= 5.2), JSON.stringify(firstStep))
  // Then their reading board: a card carried to the next list rides as long as its words, and the room it would land in
  // is as wide as the cards beside it (the owner, 16 Dec, twice, of the long empty bar: "unnecessary widths").
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Reading this winter'); await wait(900)
  await h.locator('div[aria-label="Search"] button[data-row]', { hasText: /Reading this winter/ }).first().click()
  const lane = (name) => h.locator('section[data-lane]', { hasText: name }).first()
  await lane('Finished').waitFor({ timeout: 8000 }).catch(() => {}); await wait(700)
  const [card, to] = [await lane('To read').locator('[data-sortable-id]').nth(1).boundingBox().catch(() => null), await lane('Reading').locator('[data-sortable-id]').first().boundingBox().catch(() => null)]
  let board = null
  if (card && to) {
    await h.mouse.move(card.x + 40, card.y + card.height / 2); await h.mouse.down()
    await h.mouse.move(card.x + 60, card.y + card.height / 2 + 6, { steps: 5 }); await h.mouse.move(to.x + 60, to.y + to.height + 10, { steps: 14 }); await wait(600)
    board = await h.evaluate(() => {
      const one = [...document.querySelectorAll('[data-carried-card]')].find((it) => it.checkVisibility({ opacityProperty: true })), room = document.querySelector('[data-lane] [data-drop-room]')
      if (!one || !room) return { card: !!one, room: !!room }
      const range = document.createRange(); range.selectNodeContents(one.querySelector('.private-text'))
      const tag = [...one.querySelectorAll('[data-drag-label]')].at(-1)?.getBoundingClientRect(), box = one.getBoundingClientRect()
      const cards = [...room.closest('[data-lane]').querySelectorAll('[data-sortable-id]')].filter((it) => !it.contains(room)).map((it) => Math.round(it.offsetWidth))
      return { empty: Math.round(box.right - range.getBoundingClientRect().right), wide: Math.round(box.width), under: !!tag && tag.top >= box.bottom, says: one.textContent, room: Math.round(room.offsetWidth), cards: [...new Set(cards)] }
    })
    if (shots) await h.screenshot({ path: `${shots}/board-carried.png` })
    await h.keyboard.press('Escape'); await h.mouse.up(); await wait(500)
  }
  // What letting go does hangs under the card on a tag, never inside it: said inside, the card grew wider than the list it
  // was going into as it was carried (the owner, 17 Dec: "contents magically getting longer when being dragged").
  check('a card carried on a board rides no longer than its words and no wider than the card it was, what letting go does on a tag under it, and the room it would land in is as wide as the cards there', !!board && board.empty <= 16 && board.under && board.wide <= Math.round(card.width) && board.cards?.length === 1 && Math.abs(board.room - board.cards[0]) <= 2, JSON.stringify(board ?? { card, to }))
  // The same board, used as the owner uses their own (17 Dec, their Obsidian board sent as the model): an everyday reader
  // ticks a card from its circle, folds a list to a strip and back, ticks a line inside a card, and scrolls a long list.
  // The note's own words, as the board's edits leave them: a line's tick, by its words.
  const ticked = (words) => h.evaluate((words) => {
    const ed = [...document.querySelectorAll('.tiptap.ProseMirror')].map((el) => el.editor).find((one) => one && one.state.doc.textContent.includes('Dune, Book Three'))
    let found = null
    ed?.state.doc.descendants((node) => { if (found === null && node.type.name === 'taskItem' && node.firstChild?.textContent.startsWith(words)) found = !!node.attrs.checked })
    return found
  }, words)
  const dune = h.locator('[data-board-card]', { hasText: 'Dune, Book Three' }).first()
  await dune.locator('button[role="checkbox"]').click().catch(() => {}); await wait(400)
  const duneSeen = await dune.evaluate((card) => ({ tick: card.querySelector('button[role="checkbox"]')?.getAttribute('aria-checked'), strike: getComputedStyle(card.querySelector('[data-card-body] > p') ?? card).textDecorationLine })).catch((error) => String(error))
  if (shots) await h.screenshot({ path: `${shots}/board-ticked.png` })
  check('a card ticked from its circle ticks its line in the note, and the card shows a filled tick and stays readable, not struck through', (await ticked('Dune, Book Three')) === true && duneSeen?.tick === 'true' && duneSeen?.strike === 'none', JSON.stringify(duneSeen))
  await dune.locator('button[role="checkbox"]').click().catch(() => {}); await wait(300)
  // A card with lines of its own shows them inside it, whole, drawn as a small tree, and a tick on one ticks that line.
  const middle = h.locator('[data-board-card]', { hasText: 'Middlemarch' }).first()
  const nested = await middle.evaluate((card) => {
    const body = card.querySelector('[data-card-body]')
    const tree = body?.querySelector(':scope > ul, :scope > ol')
    return { ticks: body?.querySelectorAll('input[type="checkbox"]').length ?? 0, link: !!body?.querySelector('a[href*="gutenberg"]'), whole: !!body && body.scrollHeight <= body.clientHeight + 1 && card.scrollHeight <= card.clientHeight + 1 && getComputedStyle(body).maskImage === 'none', line: tree ? parseFloat(getComputedStyle(tree).borderLeftWidth) : 0 }
  }).catch((error) => String(error))
  await middle.locator('li', { hasText: 'Book Three' }).locator('label').first().click().catch(() => {}); await wait(400)
  check('a card with lines under it shows them inside it, whole, as a tree with a line, its link a link, and a tick on one of them ticks that line in the note', nested?.ticks >= 4 && nested.link && nested.whole && nested.line >= 1 && (await ticked('Book Three')) === true, JSON.stringify(nested))
  await middle.locator('li', { hasText: 'Book Three' }).locator('label').first().click().catch(() => {}); await wait(300)
  // Folded, a list is a narrow upright strip with its name running down it and its count; a click on it opens it again.
  await lane('Finished').locator('button[aria-label="Fold Finished"]').click().catch(() => {}); await wait(500)
  const strip = await h.locator('section[data-lane][data-folded]', { hasText: /finished/i }).first().evaluate((one) => ({ width: Math.round(one.getBoundingClientRect().width), upright: getComputedStyle(one.querySelector('[data-lane-name]')).writingMode, says: one.textContent })).catch((error) => String(error))
  if (shots) await h.screenshot({ path: `${shots}/board-folded.png` })
  await h.locator('section[data-lane][data-folded] button[aria-label="Unfold Finished"]').first().click().catch(() => {}); await wait(500)
  const opened = await h.evaluate(() => [...document.querySelectorAll('section[data-lane]')].map((one) => ({ folded: one.hasAttribute('data-folded'), width: Math.round(one.getBoundingClientRect().width) })))
  check('a list folded from its chevron becomes a narrow upright strip with its name and count, and a click on it opens it at every list\'s one width', strip?.width <= 44 && /vertical/.test(strip.upright ?? '') && /3/.test(strip.says ?? '') && opened.length >= 3 && opened.every((one) => !one.folded && Math.abs(one.width - opened[0].width) <= 1), JSON.stringify({ strip, opened }))
  // A long list scrolls inside itself, its heading and its "Add a card" in sight however far it is scrolled.
  const tall = await lane('To read').evaluate(async (one) => {
    const cards = one.querySelector('[data-lane-cards]')
    if (!cards) return 'no scrolling room for the cards'
    const over = cards.scrollHeight - cards.clientHeight
    cards.scrollTop = over / 2
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const lane = one.getBoundingClientRect(), head = one.querySelector('[data-lane-head]')?.getBoundingClientRect(), add = one.querySelector('[data-add-card]')?.getBoundingClientRect()
    const seen = (r) => !!r && r.top >= Math.max(0, lane.top) - 1 && r.bottom <= Math.min(innerHeight, lane.bottom) + 1
    const hit = add && document.elementFromPoint(add.left + add.width / 2, add.top + add.height / 2)?.closest('[data-add-card]')
    return { over: Math.round(over), scrolled: Math.round(cards.scrollTop), head: seen(head), add: seen(add) && !!hit }
  }).catch((error) => String(error))
  if (shots) await h.screenshot({ path: `${shots}/board-tall.png` })
  check('a list taller than the window scrolls inside itself, with its heading and its “Add a card” in sight while scrolled', tall?.over > 40 && tall.scrolled > 20 && tall.head && tall.add, JSON.stringify(tall))
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Mnemosyne'); await wait(900)
  const memoryRow = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /Mnemosyne.s problem/ }).first()
  const memoryRows = await memoryRow.count()
  const memorySearch = memoryRows ? '' : await h.evaluate(() => document.querySelector('div[aria-label="Search"]')?.innerText.slice(0, 300) ?? 'no search')
  if (memoryRows) await memoryRow.click()
  else await h.keyboard.press('Escape')
  // Its editor, once it has taken over from the page's first screen.
  await h.waitForFunction(() => [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].some((one) => one.checkVisibility() && one.textContent.includes('Pieria')), null, { timeout: 12000 }).catch(() => {})
  await h.locator('.hg-sticker').first().waitFor({ timeout: 8000 }).catch(() => {})
  await wait(1200)
  const memory = await h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Pieria'))
    if (!words) return { open: false, page: document.querySelector('[data-page]')?.getAttribute('data-page') ?? '', opened: [...document.querySelectorAll('[data-open]')].map((one) => one.textContent.slice(0, 40)), editors: [...document.querySelectorAll('.tiptap.ProseMirror')].map((one) => `${one.className.slice(0, 40)}:${one.checkVisibility()}:${one.textContent.slice(0, 30)}`) }
    const style = getComputedStyle(words)
    const column = words.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    // A copied line in quotation marks whose block carries a note in the margin, standing left of the words, naming a year.
    // On the line it is written beside: a list's item, never the list.
    // Tied to its words since 18 Dec: the block holding a note's words is the one it is beside.
    const sourced = [...words.querySelectorAll(':scope > [data-margin], :scope > :is(ul, ol) > li[data-margin], :scope > :not(ul, ol):has([data-margin-words]), :scope > :is(ul, ol) > li:has(> * [data-margin-words])')].filter((block) => /“/.test(block.textContent)).map((block) => {
      const note = block.querySelector('.mf-margin-text')
      const at = note?.getBoundingClientRect()
      return { said: note?.textContent ?? '', shown: !!note?.checkVisibility(), beside: !!at && at.right <= block.getBoundingClientRect().left + 1 && at.width > 0 }
    })
    const hand = [...words.querySelectorAll('p')].filter((line) => line.querySelector('.mf-hand') && line.textContent.trim().length > 40).length
    const pictures = [...words.querySelectorAll('img')].filter((one) => !one.closest('.hg-sticker')).map((one) => Math.round(one.getBoundingClientRect().width))
    return { open: true, column: Math.round(column), sourced, stickers: words.querySelectorAll('.hg-sticker').length, hand, pictures }
  })
  if (!memory.open) Object.assign(memory, { rows: memoryRows, memorySearch })
  check('“Mnemosyne’s problem”: copied lines with their source and year in the margin column beside them', memory.open && memory.sourced?.some((one) => one.shown && one.beside && /\b(1[0-9]{3}|[0-9]+ BC)\b/.test(one.said)), JSON.stringify(memory))
  check('“Mnemosyne’s problem”: at least two stickers stuck on, a paragraph in the keeper’s hand, and no picture wider than the words', memory.stickers >= 2 && memory.hand >= 1 && (memory.pictures ?? [1e9]).every((width) => width <= memory.column + 1), JSON.stringify(memory))
  // The owner, 16 Dec: "they kind of glide at a different pace as you scroll", and of a first try that trailed 7px and
  // caught up, "i barely see any glide". Scrolled through the view, a sticker goes by faster than the words, by 10% to 25% with its size,
  // and stays there when the scrolling stops; at the note's top it is where it was stuck; carried, it stays where it is let go.
  const pace = await h.evaluate(async () => {
    const one = document.querySelector('.hg-sticker'); const page = one?.closest('.tiptap')
    let box = page?.parentElement
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    if (!one || !box) return null
    const settle = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const off = () => Math.round((one.getBoundingClientRect().top - page.getBoundingClientRect().top) * 10) / 10
    box.scrollTop = 0; await settle()
    const top = off(), seen = []
    for (let y = 0; y <= 400; y += 100) { box.scrollTop = y; await settle(); seen.push([Math.round(box.scrollTop), off()]) }
    // Its weight (the owner, 16 Dec: "i want stickers to feel like they have momentum"): the scroll stopped, it is still
    // on its way and eases into its place by itself, never past it and never turning (17 Dec: "i dont like that the
    // stickers jiggle, i just asked for some scroll velocity").
    const turn = () => Math.abs(parseFloat(/rotate\((.+)deg/.exec(one.querySelector('.hg-sticker-body').style.transform)?.[1]) || 0)
    const after = []
    for (const began = performance.now(); performance.now() - began < 2600;) { await settle(); after.push([off(), turn()]) }
    const rest = after.at(-1)[0]
    const way = Math.sign(after[0][0] - rest), late = Math.round(Math.abs(after[0][0] - rest) * 10) / 10
    const past = Math.round(Math.max(0, ...after.map(([y]) => (rest - y) * way)) * 10) / 10, rocked = Math.max(...after.map(([, by]) => by))
    seen[seen.length - 1][1] = rest
    await new Promise((done) => setTimeout(done, 300))
    const stays = off() === rest && turn() === 0
    const from = seen.at(0), to = seen.at(-1)
    return { top, seen, stays, late, past, rocked, faster: Math.round(((from[1] - to[1]) / (to[0] - from[0])) * 100) / 100, box: one.getBoundingClientRect().toJSON() }
  })
  // Its own full pace begins once the scroll passes the point that puts it mid-view, so over these steps it is less than 40%.
  check('scrolled, a sticker goes by at its own pace, faster than the words, is still easing in when the scroll stops, and comes to rest with no jiggle: never past its place, never turning', !!pace && pace.late >= 1 && pace.past <= 0.3 && pace.rocked === 0 && pace.faster >= 0.07 && pace.faster <= 0.27 && pace.stays, JSON.stringify(pace))
  // Part way down, the sticker in view and off its place: picked up and put down there.
  await h.evaluate(() => { for (const one of document.querySelectorAll('*')) if (one.scrollTop > 120 && one.querySelector('.hg-sticker')) one.scrollTop = 120 }); await wait(400)
  const held = h.locator('.hg-sticker').first()
  const near = await held.boundingBox()
  if (near) {
    const at = { x: near.x + near.width / 2, y: near.y + near.height / 2 }
    // The pointer rests on the sticker first, as a hand does: the line's grip came up over it and took the press.
    await h.mouse.move(at.x, at.y); await wait(250)
    // Where it is as it is picked up: read before the rest, it was still gliding its last 3 points after the scroll.
    const heldAt = await held.boundingBox()
    await h.mouse.down(); await h.mouse.move(at.x + 20, at.y + 30, { steps: 6 }); await wait(80); await h.mouse.up(); await wait(900)
    const landed = await h.locator('.hg-sticker').evaluateAll((all, want) => Math.min(...all.map((one) => { const r = one.getBoundingClientRect(); return Math.hypot(r.x - want.x, r.y - want.y) })), { x: heldAt.x + 20, y: heldAt.y + 30 })
    check('carried part way down a note, a sticker stays where it is let go', heldAt.y > 100 && landed <= 3, `${landed.toFixed(1)}px off, lifted at ${Math.round(heldAt.y)}`)
    await h.keyboard.press('Meta+z'); await wait(500)
  } else check('carried part way down a note, a sticker stays where it is let go', false, 'no sticker in view')
  await h.evaluate(() => { for (const one of document.querySelectorAll('*')) if (one.scrollTop > 0 && one.querySelector('.tiptap')) one.scrollTop = 0 }); await wait(500)
  // Right-clicked, a sticker's own menu opens and no other: the text block's under it opened too, one over the other
  // (the owner, 16 Dec: "wat the heck? is it because its a gif").
  {
    const box = await h.locator('.hg-sticker').first().boundingBox()
    if (box) await h.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' })
    await wait(900)
    const menus = await h.evaluate(() => [...document.querySelectorAll('[role="menu"], .tiptap-slash-menu, [data-block-menu]')].filter((one) => one.getBoundingClientRect().height > 40 && !one.parentElement?.closest('[role="menu"], .tiptap-slash-menu, [data-block-menu]')).map((one) => one.textContent?.trim().slice(0, 300)))
    const blocks = await h.getByText('Out of this note; Undo puts it back').count()
    if (shots) await h.screenshot({ path: `${shots}/sticker-menu.png` })
    // On top of the rest or under them, in the Mac's words, and only where there are others (the owner, 17 Dec: "what
    // excatly does bring it forward and back do?": it went all the way, named as one step, and a lone sticker had it).
    const stickers = await h.evaluate(() => document.querySelector('.hg-sticker')?.closest('.tiptap')?.querySelectorAll('.hg-sticker').length ?? 0)
    const own = menus.find((one) => /Duplicate/.test(one)) ?? ''
    check('a right-click on a sticker opens its own menu alone, never the text block’s with it', !!own && blocks === 0, JSON.stringify({ menus, blocks }))
    check('a sticker among others offers “Bring to front” and “Send to back”, a lone one neither, and never “Bring forward”', /Bring to front/.test(own) === stickers > 1 && /Send to back/.test(own) === stickers > 1 && !/Bring forward|Send back/.test(own), JSON.stringify({ stickers, own }))
    await h.keyboard.press('Escape'); await wait(300); await h.keyboard.press('Escape'); await wait(300)
  }
  // The same note in a small window (22 Dec): a sticker stuck near the right edge of the wide page is held at the edge of
  // the narrow one, most of it on the page, never slid out of sight past it; the window wide again, it is back in its place.
  {
    const places = () => h.evaluate(() => [...document.querySelector('.hg-sticker').closest('.tiptap').querySelectorAll('.hg-sticker')].map((one) => {
      const page = one.closest('.tiptap').getBoundingClientRect(); const box = one.getBoundingClientRect(); const line = one.closest('.hg-has-stickers').getBoundingClientRect()
      return { on: Math.round(100 * (Math.min(box.right, page.right) - Math.max(box.left, page.left)) / box.width), x: Math.round(box.left - line.left) }
    }))
    const wide = await places()
    const was = await h.evaluate(() => [innerWidth, innerHeight])
    await c.size(620, 760); await wait(900)
    const narrow = await places()
    if (shots) await h.screenshot({ path: `${shots}/stickers-narrow.png` })
    await c.size(...was); await wait(900)
    check('in a narrow window each sticker stays on the page, at least half of it; wide again, each is where it was stuck', narrow.length > 0 && narrow.every((one) => one.on >= 50) && narrow.some((one, at) => one.x < wide[at].x) && JSON.stringify(await places()) === JSON.stringify(wide), JSON.stringify({ wide, narrow }))
  }
  // Someone who scrapbooks wants that painting among their stickers (the owner, 16 Dec: "maybe even add option to add
  // image to 'stickers'"): its own menu has “Add to sticker shelf”, a notice says where it went and how to use it, the
  // shelf opened by “/sticker” has it first, and asked again it says it is there already, never a second copy.
  if (memory.open) {
    const painting = h.locator('.tiptap.ProseMirror.haligtree-editor img[alt^="Mnemosyne"]').first()
    const said = async (want) => {
      for (let i = 0; i < 80; i++) {
        const text = await h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.innerText.replace(/\s+/g, ' ')).join(' | '))
        if (want.test(text)) return text
        await wait(250)
      }
      return h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.innerText.replace(/\s+/g, ' ')).join(' | '))
    }
    const shelve = async () => {
      await painting.scrollIntoViewIfNeeded(); await painting.click({ button: 'right' })
      const row = h.locator('[data-shelve-picture]').first()
      const there = await row.waitFor({ timeout: 4000 }).then(() => true, () => false)
      const icon = there ? await row.evaluate((one) => !!one.querySelector('svg')) : false
      if (there) await row.click(); else await h.keyboard.press('Escape')
      return { there, icon }
    }
    // A collector's shelf, seventy on it already: one more takes nobody's place (22 Dec: the sixty-first pushed the oldest out).
    const collected = Array.from({ length: 70 }, (_, n) => `haligtree://assets/collected-${n + 1}.png`)
    const had = (await v('settings')).stickerShelf ?? []
    await v('settings:set', { stickerShelf: [...had, ...collected] })
    const first = await shelve()
    const kept = await said(/sticker shelf/)
    const held = (await v('settings')).stickerShelf ?? []
    check('…the seventy already on the shelf all stay, the oldest too', held.length === had.length + 71 && held.at(-1) === collected.at(-1), JSON.stringify([held.length, held.at(-1)]))
    await v('settings:set', { stickerShelf: held.filter((one) => !collected.includes(one)) })
    check('a picture’s menu has “Add to sticker shelf”, with its own icon', first.there && first.icon, JSON.stringify(first))
    check('…chosen, a notice says it is kept on the sticker shelf, with Undo', /Kept on your sticker shelf/.test(kept) && /Undo/.test(kept), kept)
    // The shelf, as a person reaches it: “/sticker” on a line of the note.
    // On its first word: the line ends in two links, and a click on one would open it.
    await h.locator('.tiptap.ProseMirror.haligtree-editor p', { hasText: 'What I keep comes back' }).first().click({ position: { x: 6, y: 8 } }); await h.keyboard.press('End'); await h.keyboard.press('Enter')
    await h.keyboard.type('/sticker', { delay: 20 }); await wait(700); await h.keyboard.press('Enter')
    const shelfOpen = await h.locator('[data-sticker-shelf]').first().waitFor({ timeout: 4000 }).then(() => true, () => false)
    const onShelf = shelfOpen ? await h.evaluate(() => {
      const one = document.querySelector('[data-sticker-shelf] [data-shelf-sticker="0"] img')
      return { src: one?.getAttribute('src')?.slice(0, 24) ?? '', drawn: (one?.naturalWidth ?? 0) > 0, count: document.querySelectorAll('[data-sticker-shelf] [data-shelf-sticker]').length }
    }) : null
    check('…and “/sticker” opens the shelf with it there, drawn', !!onShelf && onShelf.count >= 1 && onShelf.drawn && onShelf.src.startsWith('haligtree://assets/'), JSON.stringify({ shelfOpen, onShelf }))
    if (shots) await h.screenshot({ path: `${shots}/sticker-shelf-picture.png` })
    await h.keyboard.press('Escape'); await wait(400)
    // Let the first notice go, so the next one read is the answer to asking again.
    for (let i = 0; i < 40 && (await h.locator('[data-toast]').count()); i++) await wait(250)
    await shelve()
    const again = await said(/sticker shelf/)
    check('…asked again, it says it is already there, never a second copy', /Already on your sticker shelf/.test(again), again)
    // “Caption as a label” from the picture's menu: the menu goes, and with no caption yet the caret waits where its words
    // go. The menu stayed up over the caption, shrunk to a “Picture” island and a row with no name (the owner, 17 Dec:
    // "why does this come up when i choose 'caption as lable' on the context menu?").
    await wait(1500)
    await painting.scrollIntoViewIfNeeded(); await painting.click({ button: 'right' })
    // Inside the one “Caption” row since 17 Dec, as “As a museum label” (“why is there 'caption as a lable' and 'caption'?").
    const captionSub = h.locator('[data-caption-sub]').first()
    if (await captionSub.waitFor({ timeout: 4000 }).then(() => true, () => false)) { await captionSub.hover(); await wait(350) }
    const labelRow = h.locator('[data-label-line]').first()
    if (await labelRow.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      await labelRow.click(); await wait(900)
      const after = await h.evaluate(() => {
        const at = document.activeElement
        const look = at ? getComputedStyle(at) : null
        return {
          menus: [...document.querySelectorAll('[role="menu"]')].filter((one) => one.getBoundingClientRect().height > 20).map((one) => one.innerText.replace(/\s+/g, ' ').slice(0, 80)),
          // The caption's own plain field holds the keys, with a caret that can be seen (not the page's, hidden while the
          // picture stands picked), typing at once.
          caret: at?.classList.contains('mf-caption-text') ? 'caption' : at?.className?.toString().slice(0, 40) ?? 'none',
          caretColor: look?.caretColor ?? null,
          caretShape: look?.caretShape ?? null,
        }
      })
      if (shots) await h.screenshot({ path: `${shots}/caption-as-label.png` })
      check('“Caption” › “As a museum label” chosen from a picture’s menu closes the menu, and with no caption yet the caret is in its caption', after.menus.length === 0 && after.caret === 'caption' && after.caretColor !== 'rgba(0, 0, 0, 0)' && after.caretColor !== 'transparent' && after.caretShape !== 'block', JSON.stringify(after))
      // Typed at once, the words land in the label, read from the left: the card starts at the picture's left edge and
      // its words start at the card's left, never centred (the owner, 17 Dec: "they were always justified left").
      await h.keyboard.type('a test', { delay: 30 }); await wait(300)
      const label = await h.evaluate(() => {
        const field = document.activeElement?.classList.contains('mf-caption-text') ? document.activeElement : null
        const img = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor img[alt^="Mnemosyne"]')][0]
        const words = field?.firstChild?.nodeType === 3 ? field.firstChild : null
        const range = words ? document.createRange() : null
        if (range) { range.setStart(words, 0); range.setEnd(words, 1) }
        const card = field
        const pad = card ? parseFloat(getComputedStyle(card).paddingLeft) + parseFloat(getComputedStyle(card).borderLeftWidth) : 0
        return {
          text: field?.textContent ?? null,
          align: field ? getComputedStyle(field).textAlign : null,
          letter: range ? Math.round(range.getBoundingClientRect().left) : null,
          cardLeft: card ? Math.round(card.getBoundingClientRect().left) : null,
          pad: Math.round(pad),
          picture: img ? Math.round(img.getBoundingClientRect().left) : null,
        }
      })
      if (shots) await h.screenshot({ path: `${shots}/caption-as-label-typed.png` })
      check('…“a test” typed goes in the label, its card at the picture’s left edge and its first letter at the card’s left',
        label.text === 'a test' && /^(left|start)$/.test(label.align ?? '') && label.cardLeft != null && label.picture != null && Math.abs(label.cardLeft - label.picture) <= 2 && label.letter != null && Math.abs(label.letter - (label.cardLeft + label.pad)) <= 2,
        JSON.stringify(label))
      // Left as it was found: the words taken out (an empty caption goes, back on the picture), then the label undone.
      await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Backspace'); await wait(300)
      await h.keyboard.press('Meta+z'); await wait(400)
    } else check('“Caption” › “As a museum label” chosen from a picture’s menu closes the menu, and with no caption yet the caret is in its caption', false, 'no “Caption” › “As a museum label” row')
  }
  // A keeper of quotes on the sample page of a commonplace book: each quote's credit is a note in the margin beside it
  // (the owner, 18 Dec, "what the fuck is happening here?"): pointing along the lines, the notes jumped up and down and
  // lay on each other; a quote moved by its grip left its credit behind, beside whichever line came up first; one stood
  // off the page, cut at the pane's edge. Each credit stays by its own quote, through hovering, moves and ⌘Z, and no
  // two credits touch, none cut.
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('What a commonplace book is'); await wait(900)
  const bookRow = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /What a commonplace book is/ }).first()
  if (await bookRow.count()) await bookRow.click()
  else await h.keyboard.press('Escape')
  await h.waitForFunction(() => [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].some((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees')), null, { timeout: 12000 }).catch(() => {})
  await wait(1200)
  // Each credit: its box, the quote it is drawn with, and that quote's own box; whether any two credits touch, and
  // whether any is cut by the box the page is cut to.
  const credits = () => h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    if (!words) return null
    let pane = words.parentElement
    while (pane && pane !== document.body && getComputedStyle(pane).overflowX === 'visible') pane = pane.parentElement
    const clip = pane && pane !== document.body ? pane.getBoundingClientRect() : { left: 0, right: innerWidth }
    // A block's own words, the notes drawn in it left out.
    const said = (el) => [...el.querySelectorAll('[data-margin-note]')].reduce((text, note) => text.replace(note.textContent, ''), el.textContent).trim()
    const notes = [...words.querySelectorAll('[data-margin-note]')].filter((one) => one.closest('.ProseMirror') === words).map((note) => {
      const r = note.querySelector('.mf-margin-text').getBoundingClientRect()
      // A note tied to words is drawn in its words' line: its quote is the item round that line.
      const block = note.closest('li') ?? note.closest('[data-margin-host]') ?? note.closest('[data-margin-line]')
      const own = block.getBoundingClientRect()
      return {
        who: /Seneca/.test(note.textContent) ? 'Seneca' : /Leonardo/.test(note.textContent) ? 'Leonardo' : note.textContent.slice(0, 20),
        quote: said(block).slice(0, 20),
        top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right),
        beside: r.top >= own.top - 2 && r.top < own.bottom - 4, cut: r.left < clip.left - 0.5 || r.right > clip.right + 0.5,
      }
    })
    const touch = notes.some((a, i) => notes.some((b, j) => j > i && a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right))
    const quotes = [...words.querySelectorAll(':scope > ul > li')].map((li) => { const r = li.getBoundingClientRect(); return { words: said(li).slice(0, 20), x: r.left + 40, y: r.top + 10, left: r.left } })
    return { notes, touch, quotes }
  })
  const creditOf = { Seneca: '“We should follow', Leonardo: '“And this is to be' }
  const tied = (seen) => !!seen && seen.notes.length === 2 && !seen.touch && seen.notes.every((one) => one.beside && !one.cut && one.quote.startsWith(creditOf[one.who] ?? '?'))
  const atRest = await credits()
  check('a commonplace page: each credit in the margin beside its own quote, none touching another, none cut at the page’s edge', tied(atRest), JSON.stringify(atRest))
  // Pointed along every quote, and along the margin beside it where “Add a note in the margin” offers itself: no credit moves.
  const moved = []
  for (const quote of atRest?.quotes ?? []) {
    for (const x of [quote.x, Math.max(4, Math.min(...atRest.notes.map((one) => one.left)) + 20)]) {
      await h.mouse.move(x, quote.y, { steps: 4 }); await wait(300)
      const now = await credits()
      moved.push(...(now?.notes ?? []).filter((one) => { const was = atRest.notes.find((w) => w.who === one.who); return !was || Math.abs(was.top - one.top) > 1 || Math.abs(was.left - one.left) > 1 }).map((one) => `${one.who} at ${one.top} by ${quote.words}`))
      if (now?.touch) moved.push(`touching by ${quote.words}`)
    }
  }
  check('…pointed along every quote and the margin beside it, no credit moves and none lies on another', !!atRest && moved.length === 0, JSON.stringify(moved.slice(0, 6)))
  // Moved by their grips: the second of Seneca's quotes up over the first, then Leonardo's to the top of the page.
  const carryTo = async (words, onto) => {
    const now = await credits()
    const from = now?.quotes.find((one) => one.words.startsWith(words)), to = now?.quotes.find((one) => one.words.startsWith(onto))
    if (!from || !to) return false
    await h.mouse.move(from.x, from.y, { steps: 3 })
    const g = await reachGrip(h, { top: from.y - 30, bottom: from.y + 30 }, { timeout: 5000 }).catch(() => null)
    if (!g) return false
    await wait(80); await h.mouse.down()
    for (let i = 1; i <= 12; i++) (await h.mouse.move(g.x + ((from.x - g.x) * i) / 12, g.y + ((to.y - 8 - g.y) * i) / 12, { steps: 2 }), await wait(30))
    await wait(450); await h.mouse.up(); await wait(1200)
    return true
  }
  const firstMove = await carryTo('“We must digest', '“We should follow')
  const afterFirst = await credits()
  check('…a quote carried up over the one with Seneca’s credit leaves the credit beside Seneca’s own quote', firstMove && afterFirst?.quotes[0]?.words.startsWith('“We must digest') && tied(afterFirst), JSON.stringify({ firstMove, afterFirst }))
  const secondMove = await carryTo('“And this is to be', '“We must digest')
  const afterSecond = await credits()
  check('…Leonardo’s quote carried to the top by its grip takes its credit with it, and Seneca’s stays by Seneca’s quote', secondMove && afterSecond?.quotes[0]?.words.startsWith('“And this is to be') && tied(afterSecond), JSON.stringify({ secondMove, afterSecond }))
  if (shots) await h.screenshot({ path: `${shots}/commonplace-moved.png` })
  await h.keyboard.press('Meta+z'); await wait(500); await h.keyboard.press('Meta+z'); await wait(1000)
  const undone = await credits()
  check('…⌘Z twice puts both quotes back, each credit still beside its own', undone?.quotes[0]?.words.startsWith('“We should follow') && tied(undone), JSON.stringify(undone))
  // Whose credit it is shows: the pointer on Seneca's credit lights the words it is tied to, Seneca's quote's first
  // word, and nothing else on the page, and sets the credit in full ink (the owner, 18 Dec: "can you tell which block
  // the margin note belongs to here?", then "go ahead, tie margin notes to words").
  const tints = () => h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    const said = (el) => [...el.querySelectorAll('[data-margin-note]')].reduce((text, note) => text.replace(note.textContent, ''), el.textContent).trim()
    const seneca = [...(words?.querySelectorAll('[data-margin-note]') ?? [])].find((one) => /Seneca/.test(one.textContent))?.querySelector('.mf-margin-text')
    if (seneca && (seneca.getBoundingClientRect().top < 80 || seneca.getBoundingClientRect().bottom > innerHeight - 80)) seneca.scrollIntoView({ block: 'center', behavior: 'instant' })
    const r = seneca?.getBoundingClientRect()
    return { at: r ? { x: r.right - 12, y: r.top + 8 } : null, ink: seneca ? getComputedStyle(seneca).color : '',
      lines: [...(words?.querySelectorAll('p, li, blockquote, h1, h2, h3, pre, [data-margin-words]') ?? [])].map((el) => ({ words: said(el).slice(0, 20), quote: el.closest('li') ? said(el.closest('li')).slice(0, 20) : '', bg: getComputedStyle(el).backgroundColor })) }
  })
  // Read at rest first: the pointer off the page and the caret in the page's last line, away from Seneca's quote. Left
  // where the ⌘Z put them, on Seneca's quote, they light the credit already (the pointer or the caret on its words),
  // and its ink read the same before and after.
  await h.mouse.move(4, 4)
  const lastLine = await h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    const line = [...(words?.querySelectorAll(':scope > p') ?? [])].filter((one) => one.textContent.trim()).at(-1)
    line?.scrollIntoView({ block: 'center' })
    const r = line?.getClientRects()[0]
    return r ? { x: r.right - 2, y: r.top + r.height / 2 } : null
  })
  if (lastLine) { await h.mouse.click(lastLine.x, lastLine.y); await h.mouse.move(4, 4); await wait(400) }
  const plain = await tints()
  // At rest too, nothing pointed at: whose the credit is still shows. Its words carry a fine dotted line in the note's ink,
  // and the credit, longer than the line it stands by, stands whole in its column, never cut at its edge (the owner,
  // 18 Dec: "still dont like the fact that i cant tell to whom a margin note belongs", a credit read "dbook" and ran on
  // beside the next paragraph).
  const owned = await h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    const note = [...(words?.querySelectorAll('[data-margin-note][data-id]') ?? [])].find((one) => /Seneca/.test(one.textContent))
    const text = note?.querySelector('.mf-margin-text')
    const tied = note ? words.querySelector(`[data-margin-words][data-margin-id="${CSS.escape(note.dataset.id)}"]`) : null
    if (!text || !tied) return { note: !!text, tied: !!tied }
    const look = getComputedStyle(tied)
    const box = note.getBoundingClientRect(), t = text.getBoundingClientRect()
    const line = parseFloat(getComputedStyle(tied.closest('p, li, h1, h2, h3') ?? tied).lineHeight)
    return { mark: `${look.textDecorationLine} ${look.textDecorationStyle}`, tall: Math.round(t.height), line: Math.round(line), inside: t.left >= box.left - 1 && t.right <= box.right + 1 && text.scrollWidth <= text.clientWidth + 1 }
  })
  check('…at rest, Seneca’s credit says whose it is: its words carry a dotted line, and the credit, longer than its line, stands whole in its column', /underline/.test(owned.mark ?? '') && /dotted/.test(owned.mark ?? '') && owned.tall > owned.line && owned.inside, JSON.stringify(owned))
  if (plain.at) { await h.mouse.move(plain.at.x, plain.at.y, { steps: 4 }); await wait(500) }
  const pointed = await tints()
  const tinted = pointed.lines.filter((one, at) => one.bg !== plain.lines[at]?.bg)
  check('…the pointer on Seneca’s credit lights its own words in Seneca’s quote and nothing else, and sets the credit in full ink', !!plain.at && tinted.length === 1 && tinted[0].quote.startsWith('“We should follow') && tinted[0].words.length < 20 && pointed.ink !== plain.ink, JSON.stringify({ tinted, ink: [plain.ink, pointed.ink] }))
  await h.mouse.move(4, 4); await wait(300)

  // An everyday writer notes the third row of a long paragraph: a click in the margin beside it ties the note to that
  // row's first word, and the note stands level with the row. The window narrowed, it follows its word to the row the
  // word wraps to; the line made a quote, then a heading, it stays on its word; the word deleted, it moves to the next
  // word; ⌘Z brings the word back with the note on it.
  const row3 = () => h.evaluate(() => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    const p = [...(words?.querySelectorAll(':scope > p') ?? [])].find((one) => one.getBoundingClientRect().height >= 3 * parseFloat(getComputedStyle(one).lineHeight) - 2)
    if (!p) return null
    const line = parseFloat(getComputedStyle(p).lineHeight), r = p.getBoundingClientRect()
    const notes = [...words.querySelectorAll('.mf-margin-note .mf-margin-text')].map((one) => one.getBoundingClientRect()).filter((one) => one.width)
    return { y: r.top + 2.5 * line, top: r.top, line, x: notes.length ? Math.min(...notes.map((one) => one.left)) + 20 : r.left - 160, start: p.textContent.slice(0, 24) }
  })
  const tiedNote = (text) => h.evaluate((text) => {
    const words = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Seneca\'s bees'))
    const note = [...(words?.querySelectorAll('[data-margin-note]') ?? [])].find((one) => one.textContent.includes(text))
    const word = note ? words.querySelector(`[data-margin-words][data-margin-id="${CSS.escape(note.dataset.id ?? '')}"]`) : null
    if (!note || !word) return { note: !!note, word: null }
    const n = note.querySelector('.mf-margin-text').getBoundingClientRect(), w = word.getClientRects()[0]
    const line = word.closest('p, h1, h2, h3, li, blockquote')
    return { word: word.textContent, off: Math.round(n.top - w.top), row: Math.round((w.top - line.getBoundingClientRect().top) / parseFloat(getComputedStyle(line).lineHeight)), kind: line.tagName.toLowerCase(), inQuote: !!word.closest('blockquote') }
  }, text)
  const level = (one) => !!one?.word && Math.abs(one.off) <= 8
  const third = await row3()
  if (third) {
    await h.mouse.click(third.x, third.y); await wait(500)
    await h.keyboard.type('row three'); await h.keyboard.press('Escape'); await wait(700)
  }
  const written = await tiedNote('row three')
  check('…a click in the margin beside a long line’s third row writes a note tied to that row’s first word, level with it', !!third && level(written) && written.row === 2, JSON.stringify({ third, written }))
  await size(1180, 900); await wait(900)
  const narrow = await tiedNote('row three')
  // The "+" and grip beside a line go with it as the page narrows: they stayed where the wide page had put them, over the words (22 Dec).
  const grip = await h.evaluate(() => {
    const one = [...document.querySelectorAll('[data-page] .tiptap-drag-handle')].find((each) => each.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
    const words = one?.closest('[data-page]').querySelector('.tiptap.ProseMirror > p, .tiptap.ProseMirror > ul')?.getBoundingClientRect()
    return one && words ? { right: Math.round(one.getBoundingClientRect().right), words: Math.round(words.left) } : null
  })
  await size(1440, 900); await wait(900)
  check('…the window narrowed, the note stays on its word and level with the row the word wraps to', level(narrow) && narrow.word === written.word, JSON.stringify(narrow))
  check('…and the “+” and grip beside a line stand left of the words, never on them', !!grip && grip.right <= grip.words, JSON.stringify(grip))
  // Into a quote, then a heading, as a person makes them, the caret in the line: "/" and Quote (the app has no quote key;
  // ⇧⌘B hides the sidebars), then ⌥⌘2. A heading's words stand a few pixels higher in their taller line than the note's
  // smaller words do, which `level` allows.
  const caretIn = async () => { const now = await row3() ?? third; await h.mouse.click(now.x + 400, now.top + now.line / 2); await wait(200) }
  await caretIn(); await h.keyboard.type(' /Quote', { delay: 30 }); await wait(400); await h.keyboard.press('Enter'); await wait(600)
  const asQuote = await tiedNote('row three')
  await h.keyboard.press('Meta+Alt+2'); await wait(600)
  const headed = await tiedNote('row three')
  const room = await h.evaluate(() => { const one = document.querySelector('[data-page] blockquote > h2'); return one ? Math.round(one.getBoundingClientRect().top - one.parentElement.getBoundingClientRect().top) : null })
  check('…and a quote that opens with a heading starts at its first words, so its “+” and grip stand beside them', room !== null && room <= 6, JSON.stringify({ room }))
  check('…the line made a quote, then a heading, the note stays on its word, level with it', asQuote.inQuote && level(asQuote) && headed.kind === 'h2' && level(headed) && headed.word === written.word, JSON.stringify({ asQuote, headed }))
  // Its word picked by a double click and deleted: on to the next word, never lost; ⌘Z puts word and note back.
  const wordBox = await h.evaluate(() => {
    const w = [...document.querySelectorAll('[data-margin-words="row three"]')].find((one) => one.closest('.tiptap')?.textContent.includes('Seneca\'s bees'))
    const r = w?.getClientRects()[0]
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
  })
  if (wordBox) { await h.mouse.dblclick(wordBox.x, wordBox.y); await wait(200); await h.keyboard.press('Backspace'); await wait(700) }
  const onNext = await tiedNote('row three')
  await h.keyboard.press('Meta+z'); await wait(800)
  const back = await tiedNote('row three')
  check('…its word deleted, the note moves to the next word; ⌘Z brings the word back with the note on it', !!wordBox && !!onNext.word && onNext.word !== written.word && back.word === written.word && level(back), JSON.stringify({ onNext, back }))
  // The Journal's empty page: one question a visit, held still once typed in (it typed a new one every few seconds);
  // a caption that says what the box is for; "Today" in the bar saying where they are, not a greyed button; and a box
  // sized to a few lines to write, not a third of the window.
  await c.send('view', 'day')
  await wait(1500)
  // The question shows only on an empty page, and the sandbox's day may already hold a line ("Morning: three coffees,
  // one idea."): cleared as a person would, all of it picked and deleted, then the page left alone.
  const today = h.locator('[data-day-write] .tiptap.ProseMirror').first()
  if (((await today.innerText().catch(() => '')) || '').trim()) {
    await today.click(); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await wait(600)
    await c.send('view', 'home'); await wait(800); await c.send('view', 'day')
  }
  // The question types in, so it is read once it has stopped growing: read at a fixed 3.5 s it was once caught a
  // letter short ("…feel good" then "…feel good?"), which is the same question, not a new one.
  const question = () => h.evaluate(() => document.querySelector('[data-day-write]')?.style.getPropertyValue('--mf-day-ph') ?? '')
  let asked = ''
  for (let tries = 0; tries < 24; tries++) { await wait(500); const now = await question(); if (now.length > 6 && now === asked) break; asked = now }
  await wait(9000)
  const day = await h.evaluate(() => {
    const words = document.querySelector('[data-day-write] .tiptap.ProseMirror')
    const style = words && getComputedStyle(words)
    return { asked: document.querySelector('[data-day-write]')?.style.getPropertyValue('--mf-day-ph') ?? '', caption: document.querySelector('[data-day-caption]')?.textContent ?? '',
      nowButton: !!document.querySelector('button[data-period-now]:disabled'), lines: style ? Math.round(parseFloat(style.minHeight) / parseFloat(style.lineHeight)) : null }
  })
  check('the Journal\'s empty page: the question typed in is still the one there 9 s later', asked.length > 6 && day.asked === asked, JSON.stringify({ asked, later: day.asked }))
  check('the Journal says plainly what its box is for and where you are: a caption that says to write, "Today" not a greyed button', /\bwrite\b/i.test(day.caption) && !day.nowButton, JSON.stringify(day))
  check('the Journal\'s box keeps a few lines of room to write, not a third of the window', day.lines !== null && day.lines <= 6, JSON.stringify(day))
  // Written in, line after line, with no ruled lines under the words, as every other Journal input (the owner, 19 Dec:
  // "remove the horizontal lines on the journal > day input. its inconsistent with the other inputs under journal").
  // The desktop's stickies and goal cards on the screen now, to see them step away while the words are written alone.
  const stickiesUp = () => c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /[?&]view=sticky/.test(w.webContents.getURL()) && w.isVisible()).length)
  const upBefore = await stickiesUp()
  // Written alone from the third word, the words grow a step over 0.9 s: read once they have settled.
  await today.click(); await h.keyboard.type('Morning: three coffees.'); await h.keyboard.press('Enter'); await h.keyboard.type('this is a test'); await h.keyboard.press('Enter'); await h.keyboard.type('and a third'); await wait(1300)
  const ruled = await h.evaluate(() => [...document.querySelectorAll('[data-day-write], [data-day-write] *')].filter((el) => /gradient/.test(getComputedStyle(el).backgroundImage) && el.closest('.haligtree-editor-wrapper')).map((el) => el.className.toString().slice(0, 60)))
  check('the Journal\'s box: three lines written, and no ruled lines drawn under them', ruled.length === 0, JSON.stringify(ruled))
  // Written alone, the words stand straight on the page with no sheet round them, as a typing test sets them (the owner,
  // 17 Dec: "should we remove the note look when in quiet pages, i.e blank monkeytype look"): no edge, no shade, no ruled
  // lines; the caption gone once typed under; "Quiet room" and "Speak" out of the way until the pointer moves; the
  // desktop's stickies away. Esc brings the sheet back as it was.
  const clear = (colour) => colour === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(colour) || /\/\s*0\)$/.test(colour)
  const alone = () => h.evaluate(() => {
    const box = document.querySelector('[data-day-write]'); const ways = document.querySelector('[data-ways-in]')
    const cs = box && getComputedStyle(box)
    return { writing: document.documentElement.hasAttribute('data-day-writing'), calm: matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'off', edge: cs?.borderTopColor, shade: cs?.backgroundColor,
      size: parseFloat(getComputedStyle(box.querySelector('.tiptap.ProseMirror')).fontSize),
      caption: Number(getComputedStyle(document.querySelector('[data-day-caption]')).opacity), ways: ways ? Number(getComputedStyle(ways).opacity) : null }
  })
  const typedAlone = await alone()
  const upAlone = await stickiesUp()
  const at = await today.boundingBox()
  await h.mouse.move(at.x + 40, at.y + 20); await h.mouse.move(at.x + 120, at.y + 30, { steps: 4 }); await wait(700)
  const wayBack = (await alone()).ways
  for (let i = 0; i < 6; i++) await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await wait(900)
  const emptied = (await alone()).caption
  // Writing in the Journal holds the page until Esc, as its foot says ("Esc to leave"): left as a person leaves it.
  await h.keyboard.press('Escape'); await wait(1300)
  const left = await alone()
  // The stickies come back one after another: up to 5 s for all of them.
  let upAfter = await stickiesUp()
  for (let tries = 0; tries < 10 && upAfter !== upBefore; tries++) { await wait(500); upAfter = await stickiesUp() }
  if (shots) await h.screenshot({ path: `${shots}/journal-left-alone.png` })
  check('written alone, the Journal\'s words stand on the page with no sheet: no edge, no shade, a step larger; the caption gone, "Quiet room" and "Speak" hidden until the pointer moves; the stickies away',
    typedAlone.writing && clear(typedAlone.edge) && clear(typedAlone.shade) && (typedAlone.calm ? typedAlone.size === left.size : typedAlone.size > left.size + 1) && typedAlone.caption < 0.05 && typedAlone.ways !== null && typedAlone.ways < 0.05 && wayBack > 0.95 && upAlone === 0,
    JSON.stringify({ typedAlone, upBefore, upAlone, wayBack }))
  check('…the page emptied brings the caption back, and Esc brings the sheet back as it was: its edge and the stickies',
    emptied > 0.5 && !left.writing && !clear(left.edge) && upAfter === upBefore, JSON.stringify({ emptied, left, upBefore, upAfter }))
  // A note archived from ⌘K in a narrow window: its notice keeps clear of the floating "New" over the thought bar, never
  // pressed against it ("The margin is put away · Undo" beside "New", 13 Dec frames). Then Undo, as they would.
  await h.locator('aside [data-side-row]', { hasText: 'Why the Pale Blue' }).first().click()
  await wait(1200)
  await size(620, 900)
  await wait(900)
  // "New" stands above the note's thought bar, never on its “Keep thought” (14 Dec, this walk's frames).
  const foot = await h.evaluate(() => {
    const keep = [...document.querySelectorAll('[aria-label="Keep thought"]')].find((one) => one.checkVisibility())
    const fresh = document.querySelector('[data-new]')
    if (!keep || !fresh) return { missing: !keep ? 'keep' : 'new' }
    const a = keep.getBoundingClientRect(); const b = fresh.getBoundingClientRect()
    const docked = [...document.querySelectorAll('[data-docked]')].map((room) => { const bar = room.lastElementChild?.getBoundingClientRect(); return { kids: room.children.length, h: room.style.getPropertyValue('--mf-dock-h'), right: bar && Math.round(bar.right), shown: room.checkVisibility() } })
    const float = fresh.closest('[data-new-float]:not(:root)')
    const docks = [...document.querySelectorAll('[data-thought-dock]')].map((one) => { const r = one.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), seen: one.checkVisibility({ visibilityProperty: true }) } })
    const floats = document.querySelectorAll('[data-new-float]:not(:root)').length
    return { over: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, keep: [Math.round(a.left), Math.round(a.top), Math.round(a.right)], fresh: [Math.round(b.left), Math.round(b.top)], width: innerWidth, lift: float?.style.getPropertyValue('--mf-new-lift') ?? 'no float', docked, docks, floats }
  })
  check('a narrow window: “New” stands above the note’s thought bar, never on its “Keep thought”', foot.over === false, JSON.stringify(foot))
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Archive'); await wait(800); await h.keyboard.press('Enter')
  await h.locator('[data-toast]').first().waitFor({ timeout: 4000 }).catch(() => {})
  await wait(900)
  const apart = await h.evaluate(() => {
    const toast = document.querySelector('[data-toast]')?.getBoundingClientRect()
    const fresh = document.querySelector('div[data-new-float]:not(:root) button')?.getBoundingClientRect()
    if (!toast || !fresh) return { toast: !!toast, fresh: !!fresh }
    const gap = Math.max(fresh.left - toast.right, toast.left - fresh.right, fresh.top - toast.bottom, toast.top - fresh.bottom)
    return { gap: Math.round(gap), said: document.querySelector('[data-toast]')?.textContent?.slice(0, 60) }
  })
  check('a notice in a narrow window stands at least 8px clear of the floating "New"', (apart.gap ?? -1) >= 8, JSON.stringify(apart))
  await h.locator('[data-toast]').getByText('Undo', { exact: true }).first().click().catch(() => {})
  await size(1440, 900)
  await wait(600)

  const list = await v('sources')
  const listed = list.filter((one) => one.field === 'medium').map((one) => one.name)
  const works = [...listed, ...(listed.includes(GANDALF_BOOK) ? [] : [GANDALF_BOOK])]
  console.log(`${listed.length} works on Sources (story ${story}), and ${GANDALF_BOOK} from Gandalf's page`)
  check(`the story's book (${STORY[story]}) is among them`, listed.includes(STORY[story]), listed.join(' | ').slice(0, 300))

  // What is kept for each: a kind, a line in your words, marked as looked up, with no address to credit.
  const kept = await v('works')
  const authorOf = (name) => kept.find((one) => one.title === name)?.authors ?? ''
  const bare = []
  for (const name of works) {
    const page = await v('source', 'medium', name)
    if (!page || !page.what || page.bio.trim().length < 20 || !page.bioAt || page.bioUrl) bare.push(`${name}: ${page ? `kind "${page.what}", line ${page.bio.length}, asked ${!!page.bioAt}, url "${page.bioUrl}"` : 'no page'}`)
  }
  check(`all ${works.length} works: a kind and a line, kept as looked up`, !bare.length, bare.join(' | ').slice(0, 600) || 'none bare')
  for (const [name, kind, year, by] of SURE) {
    const page = await v('source', 'medium', name)
    check(`${name}: ${kind}, ${year || 'no year (not one known)'}, ${by || 'nobody wrote it'}`, page?.what === kind && page.born === year && authorOf(name) === by, page ? `${page.what} | ${page.born} | ${authorOf(name)}` : 'no page')
  }

  // Under a quote on a person's page, a where that names its year is not given it again; one that does not, is.
  await c.send('view', 'sources')
  await wait(600)
  // Every face says its whole name: “Ralph Waldo Emers…” was cut to one line under room for two (22 Dec).
  const cutNames = await h.evaluate(() => [...document.querySelectorAll('[data-face]')].flatMap((one) => [...one.querySelectorAll(':scope > span')].filter((words) => words.textContent && (words.scrollWidth > words.clientWidth + 1 || words.scrollHeight > words.clientHeight + 2)).map((words) => words.textContent)))
  const faces = await h.locator('[data-face]').count()
  check('Sources: every face says its name and its work whole', faces > 5 && cutNames.length === 0, JSON.stringify({ faces, cutNames }))
  const fromLines = async (who) => {
    await h.evaluate((who) => window.dispatchEvent(new CustomEvent('haligtree:source', { detail: `attribution:${who}` })), who)
    await wait(900)
    return h.evaluate(() => [...document.querySelectorAll('[data-quote-from]')].map((one) => one.textContent.trim()))
  }
  const shelley = await fromLines('Mary Shelley')
  // Her page beside the works' own, light and dark: the sibling a work's page is read against.
  if (shots) { for (const name of ['light', 'dark']) { await look(name); await h.screenshot({ path: `${shots}/person-mary-shelley-${name}.png` }) } await look('light') }
  check('Mary Shelley’s quotes: “Frankenstein, chapter 4 (1831)”, never its year twice', shelley.includes('Frankenstein, chapter 4 (1831)') && !shelley.some((one) => /\((\d{4})\)\s*\(\1\)/.test(one)), shelley.join(' | '))
  const austen = await fromLines('Jane Austen')
  check('Jane Austen’s quotes: “Pride and Prejudice, chapter 1 (1813)”, its year given once', austen.includes('Pride and Prejudice, chapter 1 (1813)'), austen.join(' | '))

  // Each work's page, opened: its line, kind and author there in the first frame (never "Looking up"), and nothing asked.
  const before = asks.length
  const wrong = []
  let pages = 0
  for (const name of works) {
    const page = await firstFrame(name)
    pages++
    const by = authorOf(name)
    if (!(page?.line === 'words' && page.kind && page.steady && !page.cut && (!by || page.by.startsWith(by.split(';')[0].trim())))) wrong.push(`${name} ${JSON.stringify(page)}`)
    await wait(150)
  }
  check(`each of the ${pages} works' pages: its line, kind and author in the first frame, they stay, and its name is not cut while it fits`, !wrong.length, wrong.join(' | ').slice(0, 700) || 'all whole')

  // Three by a press on their row on Sources, as a person opens them; one by Gandalf's "in The Fellowship of the Ring".
  const pressed = []
  for (const name of [STORY[story], 'Hamlet, Act 1, Scene 3', 'Meditations, Book 2, tr. George Long (1862)']) {
    await c.send('view', 'sources')
    await wait(900)
    await reveal(name)
    const row = rowOf(name)
    const found = await row.count()
    if (!found) { pressed.push(`${name}: no row`); continue }
    await row.scrollIntoViewIfNeeded()
    const watching = firstFrame(name, 'press')
    await row.click()
    const page = await watching
    pressed.push(`${name}: ${page?.line} ${page?.kind} ${page?.steady ? 'steady' : 'moved'}`)
    if (!(page?.line === 'words' && page.kind && page.steady)) pressed.push('WRONG')
    if (shots) {
      await wait(400)
      const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
      for (const name of ['light', 'dark']) { await look(name); await h.screenshot({ path: `${shots}/work-${file}-${name}.png` }) }
      await look('light')
    }
  }
  check('three works opened by a press on their Sources row: whole in the first frame', !pressed.includes('WRONG') && !pressed.some((one) => one.includes('no row')), pressed.join(' | '))
  await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:source', { detail: 'attribution:Gandalf' })))
  await wait(900)
  const link = h.locator('[data-character-work-open]').first()
  const onLink = await link.count() ? (await link.textContent()).trim() : ''
  const watching = firstFrame(GANDALF_BOOK, 'press')
  if (onLink) await link.click()
  const gandalfBook = await watching
  check(`Gandalf's page: "in ${GANDALF_BOOK}" opens its page, whole in the first frame`, onLink === GANDALF_BOOK && gandalfBook?.line === 'words' && gandalfBook.by.startsWith('J. R. R. Tolkien') && gandalfBook.steady, `${onLink} ; ${JSON.stringify(gandalfBook)}`)
  // And from ⌘K: a work is found by who wrote it, and a click on it opens its page whole.
  await c.send('view', 'home')
  await wait(900)
  // Where the keys are before ⌘K: in an editor with words picked or on a link, ⌘K edits the link, never searches.
  console.log('before ⌘K, focus on:', await h.evaluate(() => { const one = document.activeElement; return one ? `${one.tagName.toLowerCase()}.${String(one.className).slice(0, 120)} in ProseMirror: ${!!one.closest('.ProseMirror')}` : 'none' }))
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type('Shakespeare')
  await wait(900)
  console.log('⌘K “Shakespeare” rows:', JSON.stringify(await h.locator('div[aria-label="Search"] [data-drag-open]').evaluateAll((rows) => rows.map((one) => one.getAttribute('data-drag-open')))))
  if (shots) await h.screenshot({ path: `${shots}/k-shakespeare.png` })
  const found = h.locator(`div[aria-label="Search"] button[data-drag-open=${JSON.stringify('work:Hamlet, Act 1, Scene 3')}]`)
  const listedThere = await found.count() > 0
  const fromSearch = listedThere ? firstFrame('Hamlet, Act 1, Scene 3', 'press') : null
  if (listedThere) await found.first().click()
  const searched = await fromSearch
  check('⌘K “Shakespeare” lists Hamlet, Act 1, Scene 3 as his work, and a click opens its page whole', listedThere && searched?.line === 'words' && searched.by.startsWith('William Shakespeare') && searched.steady, `${listedThere} ; ${JSON.stringify(searched)}`)
  if (!listedThere) await h.keyboard.press('Escape')
  await wait(1500)
  check(`opening all ${pages + 5} works' pages asked Wikipedia nothing`, asks.length === before && before === 0, `${asks.length} asks: ${asks.join(' | ').slice(0, 400)}`)

  // The Sources page's works, as a person sees them: the list of them, light and dark, at both sizes.
  if (shots) {
    await c.send('view', 'sources')
    await wait(900)
    for (const [w, hh] of [[1440, 900], [560, 400]]) {
      await size(w, hh)
      const first = listed.find((one) => one.startsWith('A podcast')) ?? listed[0]
      await reveal(first)
      const head = rowOf(first)
      if (await head.count()) await head.scrollIntoViewIfNeeded()
      for (const name of ['light', 'dark']) { await look(name); await wait(300); await h.screenshot({ path: `${shots}/sources-works-${w}x${hh}-${name}.png` }) }
      await look('light')
    }
    await size(1440, 900)
    // Frames every 50ms through one opening: the press, then the page coming in.
    await c.send('view', 'sources')
    await wait(900)
    // Wheeled to as a person scrolls, a moment after the page opened: the list keeps that place, never thrown back to its top.
    const wheeled = await reveal('Pride and Prejudice, chapter 34')
    await wait(1000)
    const stays = (await placeOf('medium:Pride and Prejudice, chapter 34'))?.shown
    check('Sources: the wheel brings “Pride and Prejudice, chapter 34” into view, and a second later it is still there', wheeled && stays, `wheeled ${wheeled}, after a second ${stays}`)
    const row = rowOf('Pride and Prejudice, chapter 34')
    if (await row.count()) {
      // A press, as a person makes it: the click finds the row again if the list draws it anew while it settles (a
      // scroll-into-view first gave up on the row it had in hand).
      await row.click()
      for (let n = 0; n < 12; n++) { await h.screenshot({ path: `${shots}/frames-open-${String(n).padStart(2, '0')}.png` }); await wait(50) }
    }
  }

  // At the window's smallest, 560 by 400: the longest work's name and a short one, light and dark.
  if (shots) {
    await size(560, 400)
    const longest = [...listed].sort((a, b) => b.length - a.length)[0]
    // Whole: neither it nor anything in it is cut short (a word cut with "…" is wider than the box that shows it).
    const whole = (selector) => h.evaluate((selector) => {
      const one = document.querySelector(selector)
      const cut = (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1
      return one ? { text: one.innerText.trim(), whole: one.getBoundingClientRect().width > 0 && !cut(one) && ![...one.querySelectorAll('*')].some(cut) } : null
    }, selector)
    let back = null
    for (const name of [longest, 'Hamlet, Act 1, Scene 3']) {
      await h.evaluate((name) => window.dispatchEvent(new CustomEvent('haligtree:source', { detail: `medium:${name}` })), name)
      await wait(900)
      // The way back over the page is never cut short ("So…") by a long name beside it.
      if (name === longest) back = await whole('[data-source-back]')
      const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '').slice(0, 40)
      for (const name of ['light', 'dark']) { await look(name); await wait(250); await h.screenshot({ path: `${shots}/small-${file}-${name}.png` }) }
      await look('light')
    }
    // Any box around the page that scrolls sideways, the window's own included.
    const sideways = await h.evaluate(() => {
      const wide = (one) => one.scrollWidth > one.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(one).overflowX)
      for (let box = document.querySelector('[data-source-page="medium"]'); box; box = box.parentElement) if (wide(box)) return `${box.className.slice(0, 40)}: ${box.scrollWidth} > ${box.clientWidth}`
      const root = document.scrollingElement
      return root && root.scrollWidth > root.clientWidth + 1 ? `the window: ${root.scrollWidth} > ${root.clientWidth}` : ''
    })
    check('at 560 by 400 a work\'s page has no sideways scroll', !sideways, sideways || 'none')
    check(`at 560 by 400 the path over the longest work's page (${longest.length} letters) still says “Sources” whole`, back?.text === 'Sources' && back.whole, JSON.stringify(back))
    // And in a folder's path (items-view.tsx, the same parts): "Writing" over a folder three deep.
    await size(1440, 900)
    await c.send('view', 'articles')
    await wait(900)
    // Leonardo sits three folders deep (Writing, History, Renaissance), folded away in a fresh book: opened down to it
    // as a person would, each fold's chevron in turn, never assumed open.
    for (const fold of ['aside [data-folders-fold="writing"]', 'History', 'Renaissance']) {
      const at = fold.startsWith('aside') ? fold : `aside [data-folder-fold="${await h.locator('aside [data-side-folder]', { hasText: fold }).first().getAttribute('data-side-folder')}"]`
      const one = h.locator(at).first()
      if ((await one.getAttribute('aria-expanded')) === 'true') continue
      await one.locator('xpath=..').hover().catch(() => {})
      await one.click({ force: true })
      await wait(500)
    }
    // The name's box runs the row's width, so its middle lies under the hover tools at the right: click at its left, where a person reads it. A plain press on a folder in the tree folds it; ⌘-click opens its page.
    await h.locator('aside').getByText('Leonardo', { exact: true }).first().click({ position: { x: 8, y: 6 }, modifiers: ['Meta'] })
    await wait(900)
    await size(560, 400)
    await h.locator('[data-folder-path] [data-path-top]').waitFor({ timeout: 8000 }).catch(() => {})
    await wait(500)
    const root = await whole('[data-folder-path] [data-path-top]')
    const path = await h.evaluate(() => document.querySelector('[data-folder-path]')?.innerText.replace(/\s+/g, ' ').trim() ?? '')
    for (const name of ['light', 'dark']) { await look(name); await wait(250); await h.screenshot({ path: `${shots}/small-folder-path-${name}.png` }) }
    await look('light')
    check('at 560 by 400 a deep folder\'s path still says “Writing” whole', root?.text === 'Writing' && root.whole, `${JSON.stringify(root)} ; ${path}`)
    await size(1440, 900)
  }

  // Your own source: nothing is asked when its note is made, and its page asks once when it is first opened.
  const ownBefore = asks.length
  await h.evaluate(() => window.api.captures.create({ kind: 'quote', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A line from a book of my own.' }] }] }, attribution: 'Ada Hartley', medium: 'A Book of My Own' }))
  await wait(1500)
  check('a source of your own: nothing asked before its page is opened', asks.length === ownBefore, asks.slice(ownBefore).join(' | '))
  const mine = await firstFrame('A Book of My Own')
  await wait(2500)
  const own = asks.slice(ownBefore)
  check('a source of your own: its page asks once, on its first opening', own.length === 1 && own[0].startsWith('/wiki/A_Book_of_My_Own') && mine?.line === 'looking up', `${own.join(' | ')} ; first frame ${JSON.stringify(mine)}`)
  // The Sandbox pill opens under the pointer and, left, waits before it folds: a pointer slipping off on its way to
  // "Back to my notes" finds it still open (the owner, 16 Dec: "add a grace period before just closing it").
  {
    const pill = h.locator('.group\\/sb').first()
    const width = () => pill.evaluate((one) => Math.round(one.getBoundingClientRect().width))
    const rest = await width()
    await pill.hover(); await wait(500)
    const opened = await width()
    await h.mouse.move(5, 600); await wait(350)
    const slipped = await width()
    await wait(1200)
    const folded = await width()
    check('the Sandbox pill opens under the pointer, stays open a moment after the pointer slips off, then folds', opened > rest + 40 && slipped >= opened - 2 && folded <= rest + 2, JSON.stringify({ rest, opened, slipped, folded }))
  }
  // Goals: a card says “Needs you now” only for the nearest day or a week without a log, and no line ends in a hanging dot
  // (the owner, 16 Dec, of one 215 days off and logged 6 days ago over ones 40 days off: "something is not making sense here").
  await h.keyboard.press('Escape'); await c.go('goals'); await wait(1200)
  // The cards are the Countdown view's, chosen under Display as a person does (24 Dec: the page opens on its Table).
  await h.locator('[data-page="goals"] [data-display]:visible').first().click(); await wait(400)
  await h.locator('[data-slot="popover-content"] button', { hasText: 'Countdown' }).first().click(); await wait(400)
  await h.keyboard.press('Escape'); await wait(700)
  const goals = await h.evaluate(() => ({
    cards: [...document.querySelectorAll('[data-need-card]')].map((one) => one.innerText.replace(/\s+/g, ' ')),
    rest: document.querySelector('[data-goals-rest]')?.textContent ?? null,
    dots: [...document.querySelectorAll('[data-need-logs]')].filter((one) => /·\s*(\n|$)/.test(one.innerText)).length
  }))
  await h.screenshot({ path: `${process.env.QA_SHOTS ?? '/tmp'}/goals-page.png` })
  check('Goals: only the nearest day, or a week or more without a log, needs you now; the rest are “Your other goals”', goals.cards.length > 0 && /Nearest day|Its day has passed/.test(goals.cards[0]) && goals.cards.slice(1).every((one) => Number(/No log for (\d+) day/.exec(one)?.[1] ?? 0) >= 7 || /Not logged yet/.test(one)) && goals.rest === 'Your other goals' && goals.dots === 0, JSON.stringify(goals))
  // Each other goal's days left are as small and quiet as “Nearest day”, under its name (the owner, 16 Dec: "demending too much visual attention").
  const days = await h.evaluate(() => [...document.querySelectorAll('[data-goals-rest] ~ * [data-goal-days], [data-goal-days]')].map((one) => { const inner = one.querySelector('input, button, [role]') ?? one; const at = getComputedStyle(inner); return { size: parseFloat(at.fontSize), weight: at.fontWeight } }))
  const base = await h.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
  check('Goals: the days left down the list are small and not bold', days.length > 0 && days.every((one) => one.size <= base * 0.8 && Number(one.weight) < 600), JSON.stringify({ base, days: days.slice(0, 3) }))
  // A person's kept line is there when their page opens (the owner, 16 Dec: "what happend to the wikipedia auto details
  // fetch on sources?": the words were kept, and the box that shows them was drawn empty).
  await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:source', { detail: 'attribution:Leonardo da Vinci' })))
  await wait(1800)
  const line = await h.evaluate(() => { const bio = document.querySelector('[data-source-page] [data-bio-text]'); return bio ? bio.textContent.trim() : null })
  await h.screenshot({ path: `${process.env.QA_SHOTS ?? '/tmp'}/person-line.png` })
  check('Sources: Leonardo\'s kept line is shown on their page', !!line && line.length > 10, JSON.stringify(line))
  // Everyday user: a note opened from far down the Inbox, the list wheeled back to its top while reading, then a click
  // into the note's words: the note's row glides back into view in the list beside it (the owner, 17 Dec: "every time i
  // focus on a note, it reveals itself on the list. so i alwas know where a note is when working on it").
  await h.locator('button[data-side-row][aria-label="Inbox"]').first().click(); await wait(1500)
  const listRow = '[data-row][data-id]'
  const far = h.locator(listRow).nth(14)
  await far.scrollIntoViewIfNeeded().catch(() => {}); await wait(400)
  const farId = await far.getAttribute('data-id').catch(() => null)
  await far.click().catch(() => {}); await wait(1500)
  const listAt = await h.evaluate((sel) => { const row = document.querySelector(sel); let box = row?.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement; const b = box?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + 80 } : null }, listRow)
  if (listAt) for (let i = 0; i < 8; i++) { await h.mouse.move(listAt.x, listAt.y); await h.mouse.wheel(0, -1500); await wait(250) }
  await wait(600)
  const inView = (id) => h.evaluate((id) => { const row = document.querySelector(`[data-row][data-id="${CSS.escape(id)}"]`); if (!row) return false; let box = row.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement; const r = row.getBoundingClientRect(), b = box?.getBoundingClientRect(); return !!b && r.top >= b.top && r.bottom <= b.bottom }, id)
  const awayFirst = farId ? await inView(farId) : null
  // The note's own words: the last editor on the page is “A thought for later…” under it (a plain one-line editor), and
  // the callout and drawing below went into that and never reached the note (round 13, on main and one-note alike).
  const words = h.locator('.tiptap.ProseMirror.haligtree-editor:not(.is-plain):not(.is-line):visible').last()
  const wordsBox = await words.boundingBox().catch(() => null)
  if (wordsBox) await h.mouse.click(wordsBox.x + 40, wordsBox.y + Math.min(60, wordsBox.height / 2))
  await wait(1200)
  const backInView = farId ? await inView(farId) : null
  check('Everyday user: wheeled away from the open note\'s row in the Inbox, a click into the note\'s words glides its row back into view', !!farId && awayFirst === false && backInView === true, JSON.stringify({ farId, list: !!listAt, editor: !!wordsBox, awayFirst, backInView }))
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300))
} finally {
  await c.close()
  server.close()
}
done()
