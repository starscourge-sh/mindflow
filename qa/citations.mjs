// Citations walked as a person writes them: "/" "Cite a source" with a DOI and
// a page (the chip goes in at once with the orb, typing goes on, it fills in),
// an ISBN, a DOI not found and one offline (plain words, filled in by hand), a
// DOI pasted alone on a line ("Make it a citation?"), "Works cited" at the foot
// and its "Copy", a chip opening its work's page with the notes citing it,
// "Add from DOI or ISBN" on the Sources page, ⌘K finding the work, "From Zotero" (a library file of the probe's own),
// Chicago with footnotes chosen in Settings, and "Export as Word" read back as Word's own footnotes.
// Crossref and Open Library are never called: a server here answers as they do
// (HALIGTREE_QA_CITE). Frames under QA_SHOTS.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/citations.mjs
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { unzipSync, strFromU8 } from 'fflate'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { copiedText } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const asked = []
let chipSeen = () => {}
const seen = new Promise((done) => { chipSeen = done })
const server = createServer((req, res) => {
  asked.push({ url: req.url, agent: req.headers['user-agent'] ?? '' })
  const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
  // The first is answered once the walk has read the chip that waits for it: after a set 4 s, a busy Mac read it too late.
  const json = (status, body) => (asked.length === 1 ? seen.then(() => send(status, body)) : setTimeout(() => send(status, body), 1200))
  if (req.url.startsWith('/crossref/works/10.1000%2Ffrankenstein')) return json(200, { message: { title: ['Frankenstein; or, The Modern Prometheus'], author: [{ given: 'Mary', family: 'Shelley' }], issued: { 'date-parts': [[1831]] }, publisher: 'Henry Colburn and Richard Bentley', type: 'book' } })
  if (req.url.startsWith('/crossref/works/10.1000%2Fpair')) return json(200, { message: { title: ['On Two Minds'], author: [{ given: 'Ann', family: 'Lee' }, { given: 'Bo', family: 'Park' }], issued: { 'date-parts': [[2021]] }, 'container-title': ['Journal of Small Things'], publisher: 'Elsevier', type: 'journal-article' } })
  if (req.url.startsWith('/crossref/works/10.1000%2Foffline')) return json(503, {})
  if (req.url.startsWith('/crossref/')) return json(404, {})
  if (req.url.startsWith('/openlibrary/api/books') && req.url.includes('9780141439518')) return json(200, { 'ISBN:9780141439518': { title: 'Pride and Prejudice', authors: [{ name: 'Jane Austen' }], publishers: [{ name: 'Penguin Classics' }], publish_date: '2003' } })
  return json(200, {})
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
process.env.HALIGTREE_QA_CITE = `http://127.0.0.1:${server.address().port}`

// A Zotero library of the probe's own, laid out as Zotero 7 keeps zotero.sqlite: two books, and one in Zotero's bin.
const zoteroDir = mkdtempSync(join(tmpdir(), 'haligtree-zotero-qa-'))
process.env.HALIGTREE_QA_ZOTERO = join(zoteroDir, 'zotero.sqlite')
{
  const z = new DatabaseSync(process.env.HALIGTREE_QA_ZOTERO)
  z.exec(`create table itemTypes (itemTypeID integer primary key, typeName text); create table items (itemID integer primary key, itemTypeID int);
    create table fields (fieldID integer primary key, fieldName text); create table itemDataValues (valueID integer primary key, value text);
    create table itemData (itemID int, fieldID int, valueID int); create table creators (creatorID integer primary key, firstName text, lastName text);
    create table itemCreators (itemID int, creatorID int, orderIndex int); create table deletedItems (itemID int);
    insert into itemTypes values (1, 'book'), (2, 'attachment'); insert into fields values (1, 'title'), (2, 'date'), (3, 'publisher');`)
  const books = [[1, 'Thinking, Fast and Slow', '2011-10-25', 'Farrar, Straus and Giroux', ['Daniel', 'Kahneman']], [2, 'The Name of the Rose', '1983', 'Harcourt', ['Umberto', 'Eco']], [3, 'A book thrown away', '1990', 'Nobody', ['No', 'One']]]
  let value = 0
  for (const [item, title, date, publisher, [first, last]] of books) {
    z.prepare('insert into items values (?, 1)').run(item)
    for (const [field, text] of [[1, title], [2, date], [3, publisher]]) { z.prepare('insert into itemDataValues values (?, ?)').run(++value, text); z.prepare('insert into itemData values (?, ?, ?)').run(item, field, value) }
    z.prepare('insert into creators values (?, ?, ?)').run(item, first, last); z.prepare('insert into itemCreators values (?, ?, 0)').run(item, item)
  }
  z.exec('insert into items values (9, 2); insert into deletedItems values (3)')
  z.close()
}

const { check, done } = checks()
// The Sources page keeps "Add a work" on its bar at 1320 and 1600 (its DOI or ISBN, Zotero and Better BibTeX ways are its menu).
const c = await sandbox({ width: 1320, height: 800 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
// The page's body: the page's one-line editors (is-line, is-plain) are drawn before it, and the first match was one.
const sel = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const shot = async (name) => shots && h.screenshot({ path: `${shots}/cite-${name}.png` })
const film = async (name, count = 8) => { for (let i = 0; i < count; i++) { await shot(`${name}-${String(i).padStart(2, '0')}`); await wait(50) } }
const ed = (fn, arg) => h.evaluate(([sel, fn, arg]) => new Function('editor', 'arg', `return (${fn})(editor, arg)`)(document.querySelector(sel).editor, arg), [sel, fn.toString(), arg])
const type = (text) => h.keyboard.type(text, { delay: 12 })
const chips = () => ed((editor) => { const out = []; editor.state.doc.descendants((node) => void (node.type.name === 'citation' && out.push({ ...node.attrs }))); return out })
const chipTexts = () => h.evaluate(() => [...document.querySelectorAll('.mf-citation')].map((one) => one.textContent))
const toastText = () => h.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live]')].map((one) => one.textContent).join(' | '))
const toastAction = (label) => h.evaluate((label) => { const button = [...document.querySelectorAll('[role="status"][aria-live] button')].find((one) => one.textContent.includes(label)); button?.click(); return !!button }, label)
// Where each question's sheet hung, newest last: the questions of one act stay where the first one opened.
const hung = []
// The names a field offers under itself, each whole and on top at its four corners, whatever card the field stands in.
const offered = () => h.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-source-offers] button')]
  const whole = (row) => { const at = row.getBoundingClientRect(); return [[at.left + 4, at.top + 3], [at.right - 4, at.top + 3], [at.left + 4, at.bottom - 3], [at.right - 4, at.bottom - 3]].every(([x, y]) => row.contains(document.elementFromPoint(x, y))) }
  return rows.map((row) => ({ said: row.textContent, whole: whole(row) }))
})
let offers = []
const answer = async (words) => {
  await h.waitForSelector('[data-ask] [data-ask-field] input, [data-ask] input', { timeout: 4000 })
  hung.push(await h.evaluate(() => { const at = document.querySelector('[data-ask]').getBoundingClientRect(); return [Math.round(at.left), Math.round(at.top)].join() }))
  await h.evaluate(() => { const input = document.querySelector('[data-ask] input'); input.select() })
  // Read once a few letters are in, as a person glances at it: the last question's that offered something is kept.
  if (words) { await type(words.slice(0, 5)); await wait(300); const seen = await offered(); if (seen.length) offers = seen; await type(words.slice(5)) }
  else await h.keyboard.press('Backspace')
  await h.keyboard.press('Enter'); await wait(350)
}
const skip = async () => { await h.waitForSelector('[data-ask-skip]', { timeout: 4000 }); await h.click('[data-ask-skip]'); await wait(350) }
let edge = Infinity
const cite = async (words, end = true) => {
  if (end) await ed((editor) => editor.commands.focus('end'))
  await type(' /'); await wait(300); await type('cite'); await wait(400)
  const picked = await h.evaluate(() => document.querySelector('.tiptap-slash-menu .is-selected')?.textContent ?? '')
  await h.keyboard.press('Enter'); await wait(400)
  // How far the sheet stands from the page's own right edge, at its nearest over the run (22 Dec: 4px, at the end of a line).
  edge = Math.min(edge, await h.evaluate(() => {
    const [sheet, page] = ['[data-ask]', '[data-pane]'].map((one) => document.querySelector(one)?.getBoundingClientRect())
    return sheet && page ? Math.round(page.right - sheet.right) : -1
  }))
  await answer(words)
  return picked
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const id = await v('article:new')
  await c.send('capture', id); await wait(1500)
  // Named and written as a person does: its first line is its name, the words go on the line under it.
  await h.click(`${sel} p`)
  await type('On monsters'); await h.keyboard.press('Enter')
  await type('The creature reads Milton')
  await wait(200)

  // 1. "/" "cite", a DOI with a page: the chip at once, the orb in it, typing goes on, then "(Shelley, 1831, p. 82)" (APA, the style a book starts with).
  const picked = await cite('10.1000/frankenstein p. 82', false)
  check('"/" "cite" picks "Cite a source"', /Cite a source/.test(picked), picked)
  await film('looking', 4)
  const orb = await h.evaluate(() => { const chip = document.querySelector('.mf-citation'); return chip ? `${chip.querySelector('.mf-orb-pill') ? 'mf-orb-pill ' : ''}${chip.textContent}` : 'none' })
  check('the chip shows the orb with "Looking up…" while Crossref is asked', /mf-orb-pill/.test(orb) && /Looking up/.test(orb), `${orb}; asked so far: ${asked.map((one) => one.url).join(', ')}`)
  await type(' and weeps.')
  chipSeen()
  const typed = await ed((editor) => editor.state.doc.textContent)
  check('typing goes on while it is looked up', typed.endsWith(' and weeps.'), typed)
  await h.waitForFunction(() => /Shelley/.test(document.querySelector('.mf-citation')?.textContent ?? ''), null, { timeout: 6000 })
  await film('filled', 4)
  check('the chip fills in as "(Shelley, 1831, p. 82)"', (await chipTexts())[0] === '(Shelley, 1831, p. 82)', JSON.stringify(await chipTexts()))
  check('Crossref was asked with the app named in User-Agent and no email', asked.some((one) => /frankenstein/.test(one.url) && /Haligtree/.test(one.agent) && !/@|mailto/.test(one.url + one.agent)), JSON.stringify(asked.at(-1)))
  const foot = await h.evaluate(() => ({ head: document.querySelector('[data-works-cited] h3')?.textContent, rows: [...document.querySelectorAll('[data-works-cited] [data-work-cited]')].map((one) => one.textContent), link: document.querySelector('[data-works-cited] a')?.getAttribute('href') }))
  check('"References" at the foot, in APA: author, year, title, publisher, DOI link', foot.head === 'References · APA, made from your citations' && foot.rows[0] === 'Shelley, M. (1831). Frankenstein; or, The Modern Prometheus. Henry Colburn and Richard Bentley. https://doi.org/10.1000/frankenstein' && foot.link === 'https://doi.org/10.1000/frankenstein', JSON.stringify(foot))
  // In the note's foot band, first part under the words, never inside the words themselves (WorksCitedFoot, 26 Nov).
  const placed = await h.evaluate((sel) => { const box = document.querySelector('[data-works-cited]'); const foot = box?.closest('[data-note-foot]'); return { inFoot: !!box?.closest('[data-works-cited-foot]') && !!foot, inWords: !!document.querySelector(sel)?.contains(box), first: foot?.firstElementChild?.matches('[data-works-cited-foot]') ?? false } }, sel)
  check('"References" stands first in the note’s foot, under the words, not in them', placed.inFoot && !placed.inWords && placed.first, JSON.stringify(placed))

  // 2. An ISBN, and a second DOI with two authors.
  await cite('9780141439518'); await h.waitForFunction(() => /Austen/.test(document.body.innerText), null, { timeout: 6000 }); await wait(200)
  await cite('https://doi.org/10.1000/pair, pp. 3-5'); await h.waitForFunction(() => /Lee & Park/.test(document.body.innerText), null, { timeout: 6000 }); await wait(200)
  check('“Cite a source” opened at the end of a line keeps 12px from the page\'s edge', edge >= 12, `${edge}px`)
  const texts = await chipTexts()
  check('an ISBN is looked up in Open Library: "(Austen, 2003)"', texts.includes('(Austen, 2003)'), JSON.stringify(texts))
  check('a doi.org link with pp.: "(Lee & Park, 2021, pp. 3-5)"', texts.includes('(Lee & Park, 2021, pp. 3-5)'), JSON.stringify(texts))
  const rows = await h.evaluate(() => [...document.querySelectorAll('[data-works-cited] [data-work-cited]')].map((one) => one.textContent.slice(0, 20)))
  check('three works cited, by surname', rows.length === 3 && rows[0].startsWith('Austen') && rows[1].startsWith('Lee') && rows[2].startsWith('Shelley'), JSON.stringify(rows))
  await shot('three')

  // 3. Copy: the lines as plain text, one each.
  await h.click('[data-works-cited-copy]'); await wait(300)
  const copied = await copiedText(c.electron)
  check('"Copy" puts the three lines on the clipboard', copied?.split('\n').length === 3 && copied.includes('Austen, J. (2003). Pride and Prejudice. Penguin Classics.'), JSON.stringify(copied))
  check('and says so', /Copied 3 works cited/.test(await toastText()), await toastText())

  // 4. Not found: plain words, and filled in by hand.
  await cite('10.1000/nothing'); await h.waitForSelector('.mf-citation[data-citation-missing]', { timeout: 6000 }); await wait(200)
  check('a DOI not found says so in plain words', /Nothing was found for 10\.1000\/nothing/.test(await toastText()), await toastText())
  await shot('missing')
  check('its chip shows it was not found', (await chipTexts()).includes('(10.1000/nothing)'))
  check('"Fill it in by hand" is offered', await toastAction('Fill it in by hand'))
  await answer('Notes on the Analytical Engine'); await answer('Ada Lovelace'); await answer('1843'); await skip()
  const hand = hung.slice(-3)
  check('its questions, one after another, all hang where the first one did', new Set(hand).size === 1, hand.join(' then '))
  await wait(300)
  check('filled by hand, the chip reads "(Lovelace, 1843)"', (await chipTexts()).includes('(Lovelace, 1843)'), JSON.stringify(await chipTexts()))

  // 5. The lookup did not answer (503) with the Mac online: said as that, never "offline" (the user's rule 1, 15 Nov 2026:
  // "dont have catchall errors when you can be more specific"); then the same with the Mac offline (main's net says so).
  await cite('10.1000/offline'); await h.waitForSelector('.mf-citation[data-citation-missing]', { timeout: 6000 }); await wait(200)
  check('a lookup that did not answer says so, not "offline"', /did not answer just now/.test(await toastText()) && !/is offline|seem to be offline/.test(await toastText()), await toastText())
  await c.electron.evaluate(({ net }) => { globalThis.__wasOnline = net.isOnline; net.isOnline = () => false })
  await cite('10.1000/offline')
  await h.waitForFunction(() => /this Mac is offline/.test([...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' ')), null, { timeout: 6000 }).catch(() => {})
  check('with the Mac offline, it says the Mac is offline', /this Mac is offline/.test(await toastText()), await toastText())
  // The same DOI cited a second time: its own chip says it was not found too, never "Looking up…" for good beside
  // "Could not look up" (13 Dec: only the first chip waiting for it was given the answer).
  const stuck = await h.evaluate(() => [...document.querySelectorAll('.mf-citation')].map((one) => one.textContent).filter((text) => /Looking up/.test(text)))
  check('both chips for the DOI cited twice say it was not found, neither still "Looking up…"', !stuck.length && (await chipTexts()).filter((one) => one === '(10.1000/offline)').length === 2, JSON.stringify({ stuck, chips: await chipTexts() }))
  await c.electron.evaluate(({ net }) => { net.isOnline = globalThis.__wasOnline })

  // 6. A DOI pasted alone on a line: "Make it a citation?".
  await h.evaluate(() => {
    window.__noticeAt = []
    const until = performance.now() + 6000
    const look = () => {
      const one = [...document.querySelectorAll('[data-toast]')].find((one) => /That is a DOI/.test(one.textContent))
      const top = one && getComputedStyle(one).visibility !== 'hidden' ? Math.round(one.getBoundingClientRect().top) : null
      if (top !== null && window.__noticeAt.at(-1)?.[0] !== top) {
        const under = [...document.querySelectorAll('[role="dialog"],[role="menu"],[data-slot="popover-content"],[data-hint-line],[data-composer],[data-float-switch],.tiptap-word-count[data-clear]')].map((el) => { const at = el.getBoundingClientRect(); return `${el.dataset.slot ?? el.getAttribute('role') ?? el.className.slice(0, 20)} ${el.dataset.state ?? ''} ${[at.left, at.top, at.width, at.height].map(Math.round)}` })
        window.__noticeAt.push([top, document.querySelector('[data-toast-lane]')?.getAttribute('style'), document.documentElement.hasAttribute('data-notice-on-bar'), under])
      }
      if (performance.now() < until) requestAnimationFrame(look)
    }
    look()
  })
  await ed((editor) => editor.chain().focus('end').run()); await h.keyboard.press('Enter'); await wait(150)
  await h.evaluate((sel) => { const data = new DataTransfer(); data.setData('text/plain', 'https://doi.org/10.1000/frankenstein'); document.querySelector(sel).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })) }, sel)
  await wait(300)
  const pasted = await ed((editor) => editor.state.doc.lastChild.textContent)
  check('the DOI goes in as pasted, and "Make it a citation?" is asked', pasted === 'https://doi.org/10.1000/frankenstein' && /Make it a citation\?/.test(await toastText()), JSON.stringify({ pasted, toast: await toastText() }))
  // At the foot, over the thought bar, never on the note's own words: it lay on the list of works for a moment (22 Dec).
  const seenAt = await h.evaluate(() => window.__noticeAt)
  check('the notice that asks stands at the foot of the page from its first moment, never on the works cited', seenAt.length > 0 && seenAt.every(([top]) => top > 800 - 90), JSON.stringify(seenAt))
  check('"Make it a citation" pressed', await toastAction('Make it a citation'))
  await h.waitForFunction(() => [...document.querySelectorAll('.mf-citation')].filter((one) => /Shelley, 1831\)/.test(one.textContent)).length === 1, null, { timeout: 6000 })
  const line = await ed((editor) => ({ text: editor.state.doc.lastChild.textContent, kinds: editor.state.doc.lastChild.content.content.map((one) => one.type.name) }))
  check('the pasted words become the chip', line.text === '' && line.kinds.join() === 'citation', JSON.stringify(line))
  const once = await h.evaluate(() => [...document.querySelectorAll('[data-works-cited] [data-work-cited]')].filter((one) => one.textContent.startsWith('Shelley')).length)
  check('Shelley is listed once though cited twice', once === 1, String(once))
  await wait(2500)

  // 6b. A citation's page changed after it went in: right-click, "Edit the page", a field in the chip itself where the
  // number stands; Enter keeps it, Esc leaves it, ⌘Z puts the old page back; one with no page offers "Add a page".
  const chipEl = (re) => h.evaluateHandle((src) => [...document.querySelectorAll('.mf-citation')].find((one) => new RegExp(src).test(one.textContent)), re)
  const pageOfChip = async (work) => (await chips()).find((one) => one.work.startsWith(work))?.page
  const editVia = async (re, name) => {
    const el = await chipEl(re)
    // On its words, as a person clicks: a chip that wraps has only space at the middle of its whole box.
    const box = await el.evaluate((one) => { const r = one.getClientRects()[0]; return { x: r.x, y: r.y, width: r.width, height: r.height } })
    await h.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' }); await wait(400)
    const menu = await h.evaluate(() => ({ group: document.querySelector('[data-clicked-group="citation"] [role="group"]')?.getAttribute('aria-label') ?? '', lines: [...document.querySelectorAll('[data-clicked]')].map((one) => one.textContent.trim()), line: document.querySelector('[data-block-sub] .tiptap-slash-menu-title')?.textContent?.trim() ?? '' }))
    // No line to press: say what the right-click opened and what is under the pointer, with a picture, not only a timeout.
    if (!(await h.locator('[data-clicked="edit-page"]').count())) {
      const under = await h.evaluate(([x, y]) => { const one = document.elementFromPoint(x, y); return `${one?.tagName.toLowerCase()}.${String(one?.className).split(' ')[0]} "${one?.textContent?.slice(0, 40)}"` }, [box.x + box.width / 2, box.y + box.height / 2])
      if (shots) await shot(`no-edit-page-${String(re).replace(/\W+/g, '-')}`)
      throw new Error(`right-click on "${re}" opened no "Edit the page": menu ${JSON.stringify(menu)}, under the pointer ${under}, chip at ${JSON.stringify(box)}`)
    }
    await h.click('[data-clicked="edit-page"]', { timeout: 4000 })
    if (shots && name) await film(name, 6)
    await h.waitForSelector('[data-cite-page]', { timeout: 3000 })
    return menu
  }
  const menu = await editVia('Shelley, 1831, p. 82', 'page-edit')
  check('right-click on a citation: its own lines, "Open the work" and "Edit the page"', menu.group === 'Citation, p. 82' && menu.lines.some((one) => /Open the work/.test(one)) && menu.lines.some((one) => /Edit the page/.test(one)), JSON.stringify(menu))
  // The line's own rows fold under the line's name, never "Citation ›" inside the "Citation" island (13 Dec frames).
  check('the folded row under the citation names the line it is in, not "Citation" again', !!menu.line && !/^Citation/.test(menu.line), JSON.stringify(menu.line))
  const field = await h.evaluate(() => { const input = document.querySelector('[data-cite-page]'); return { value: input?.value, focused: document.activeElement === input, picked: input && input.selectionStart === 0 && input.selectionEnd === input.value.length, chip: input?.closest('.mf-citation')?.textContent } })
  check('"Edit the page" puts a field in the chip where the page stands, focused, its number picked', field.value === '82' && field.focused && field.picked && field.chip.startsWith('(Shelley, 1831, p.'), JSON.stringify(field))
  await type('90'); if (shots) await film('page-typed', 3)
  await h.keyboard.press('Enter'); await wait(300); if (shots) await film('page-kept', 4)
  check('Enter keeps it: "(Shelley, 1831, p. 90)", the field gone', (await pageOfChip('Frankenstein')) === '90' && (await chipTexts()).includes('(Shelley, 1831, p. 90)') && !(await h.locator('[data-cite-page]').count()), JSON.stringify(await chipTexts()))
  const caret = await ed((editor) => editor.isFocused)
  check('the writing has the keys again', caret)
  await h.keyboard.press('Meta+z'); await wait(300)
  check('⌘Z puts the old page back', (await pageOfChip('Frankenstein')) === '82', String(await pageOfChip('Frankenstein')))
  await editVia('Shelley, 1831, p. 82')
  await type('100'); await h.keyboard.press('Escape'); await wait(300)
  check('Esc leaves the page as it was', (await pageOfChip('Frankenstein')) === '82' && !(await h.locator('[data-cite-page]').count()), String(await pageOfChip('Frankenstein')))
  const none = await editVia('Austen, 2003\\)')
  check('a citation with no page offers "Add a page"', none.lines.some((one) => /Add a page/.test(one)), JSON.stringify(none.lines))
  await type('p. 12'); await h.keyboard.press('Enter'); await wait(300)
  check('"p. 12" typed reads as page 12: "(Austen, 2003, p. 12)"', (await chipTexts()).includes('(Austen, 2003, p. 12)'), JSON.stringify(await chipTexts()))
  for (const name of ['light', 'dark']) { await c.look(name); await editVia('Austen, 2003, p. 12'); await shot(`page-field-${name}`); await h.keyboard.press('Escape'); await wait(200) }

  // 7. The chip opens its work's page: its details, and this note among those citing it.
  for (const name of ['light', 'dark']) { await c.look(name); await shot(`note-${name}`) }
  await c.look('light')
  await h.evaluate(() => [...document.querySelectorAll('.mf-citation')].find((one) => /Shelley/.test(one.textContent)).click())
  await h.waitForSelector('[data-source-page="medium"]', { timeout: 5000 }); await wait(900)
  const page = await h.evaluate(() => ({ name: document.querySelector('[data-source-name]')?.textContent, work: document.querySelector('[data-work-line]')?.textContent, cited: document.body.innerText.includes('Notes citing it') && document.body.innerText.includes('On monsters') }))
  check('a click on the chip opens "Frankenstein; or, The Modern Prometheus"', /Frankenstein/.test(page.name ?? ''), JSON.stringify(page))
  check('its page shows Mary Shelley, the publisher and the DOI', /Mary Shelley/.test(page.work ?? '') && /doi:10\.1000\/frankenstein/.test(page.work ?? ''), page.work)
  check('"Notes citing it" lists "On monsters"', page.cited)
  for (const name of ['light', 'dark']) { await c.look(name); await shot(`work-${name}`) }
  await c.look('light')
  const citers = await v('work:citers', 'Frankenstein; or, The Modern Prometheus')
  check('the store finds the note citing the work', citers.length === 1 && citers[0].id === id, JSON.stringify(citers))

  // 8. Sources page: "Add from DOI or ISBN".
  await c.go('sources')
  await h.click('[data-add-work]'); await wait(300); await h.click('[data-add-work-doi]'); await wait(300)
  await answer('10.1000/pair')
  await h.waitForFunction(() => /On Two Minds/.test(document.querySelector('[data-source-name]')?.textContent ?? ''), null, { timeout: 6000 })
  check('"Add from DOI or ISBN" opens the work\'s page', true)
  await c.go('sources'); await wait(300)
  await h.click('[data-add-work]'); await wait(300); await h.click('[data-add-work-doi]'); await wait(300)
  await answer('not a number')
  // Said in the sheet itself, asked again with the words in its field to mend: a notice saying it stayed on the next
  // page after the person had gone on (13 Dec sheets).
  const again = await h.waitForFunction(() => /not a DOI or an ISBN/.test(document.querySelector('[data-ask] [data-ask-title]')?.textContent ?? '') && document.querySelector('[data-ask] input')?.value === 'not a number', null, { timeout: 4000 }).then(() => true, () => false)
  check('words that are neither: the sheet asks again, saying what a DOI and an ISBN look like, the words kept to mend', again, await h.evaluate(() => document.querySelector('[data-ask]')?.textContent ?? 'no sheet'))
  for (const name of ['light', 'dark']) { await c.look(name); await shot(`sources-${name}`) }
  await c.look('light')
  // An everyday user looks for one person on Sources: the count at the top says how many the name found, as every list's
  // does, never the whole book's (19 Dec frames: “49 people and works” over the one row left).
  await h.keyboard.press('Escape'); await wait(300)
  await c.go('sources'); await wait(300)
  const before = await h.evaluate(() => Number(document.querySelector('[data-list-count]')?.getAttribute('data-list-count') ?? 0))
  await h.locator('header label[data-list-search]:visible').first().click(); await wait(300)
  await type('Shelley'); await wait(600)
  const narrowed = await h.evaluate(() => ({ count: Number(document.querySelector('[data-list-count]')?.getAttribute('data-list-count') ?? 0), said: document.querySelector('[data-list-count]')?.textContent?.trim() ?? '', rows: [...document.querySelectorAll('[data-page="sources"] [data-row][data-id]')].filter((one) => one.getBoundingClientRect().height > 0).length }))
  check('Sources, a name typed in its search: the count says how many it found, not the whole book', before > narrowed.count && narrowed.count >= 1, JSON.stringify({ before, ...narrowed }))
  await h.keyboard.press('Escape'); await wait(300)

  // 9. ⌘K finds the work by its title.
  await h.keyboard.press('Escape'); await wait(200)
  await h.keyboard.press('Meta+k'); await wait(500)
  await type('Shelley')
  const found = await h.waitForFunction(() => /Frankenstein; or, The Modern Prometheus/.test(document.querySelector('[role="dialog"][aria-label="Search"]')?.textContent ?? ''), null, { timeout: 6000 }).then(() => true, () => false)
  await shot('cmdk')
  check('⌘K finds the work by its author', found)
  const opened = found && await h.evaluate(() => { const row = [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-row-title]')].find((one) => /Modern Prometheus/.test(one.textContent)); row?.click(); return !!row })
  await wait(900)
  check('and opens its page, with the notes citing it', !!opened && /Frankenstein/.test(await h.evaluate(() => document.querySelector('[data-source-name]')?.textContent ?? '')) && await h.evaluate(() => document.body.innerText.includes('Notes citing it')))

  // 10. The same student, a week on: Zotero first. "From Zotero" on the Sources page brings the library in (its bin
  // and attachments left out), and a work is then cited by its title alone, with no questions asked.
  await h.keyboard.press('Escape'); await wait(200)
  await c.go('sources'); await wait(300)
  await h.click('[data-add-work]'); await wait(300); await h.click('[data-from-zotero]'); await wait(900)
  check('"From Zotero" says what came in and from where', /Brought in 2 works from your Zotero library/.test(await toastText()), await toastText())
  for (const name of ['light', 'dark']) { await c.look(name); await shot(`zotero-${name}`) }
  await c.look('light')
  await c.send('capture', id); await wait(1200)
  await cite('Thinking, Fast and Slow p. 20')
  check('the works it offers as you type stand whole under the field', offers.some((one) => /Thinking, Fast/.test(one.said)) && offers.every((one) => one.whole), JSON.stringify(offers))
  check('a Zotero work is cited by its title: "(Kahneman, 2011, p. 20)"', (await chipTexts()).includes('(Kahneman, 2011, p. 20)') && !(await h.locator('[data-ask]').count()), JSON.stringify(await chipTexts()))

  // 11. Her history teacher wants Chicago with footnotes: two tiles in Settings › Writing › Citations, and the note's
  // chips become numbers, its foot "Footnotes · Chicago" in Chicago's note form, then the Bibliography.
  await c.go('settings'); await wait(600)
  await h.click('[data-section="Writing"]'); await wait(600)
  const tile = (label, choice) => h.locator(`[data-choices="${label}"] [data-choice="${choice}"]`)
  await tile('Citation style', 'chicago').scrollIntoViewIfNeeded(); await wait(300)
  for (const name of ['light', 'dark']) { await c.look(name); await shot(`settings-citations-${name}`) }
  await c.look('light')
  await tile('Citation style', 'chicago').click(); await wait(200)
  await tile('Cite as', 'footnote').click(); await wait(400)
  check('Settings keeps Chicago and Footnotes', await tile('Citation style', 'chicago').getAttribute('aria-checked') === 'true' && await tile('Cite as', 'footnote').getAttribute('aria-checked') === 'true')
  await c.send('capture', id); await wait(1500)
  const numbered = await h.evaluate(() => [...document.querySelectorAll('.mf-citation')].filter((one) => one.hasAttribute('data-citation-note')).map((one) => one.textContent))
  check('every chip with a work is its footnote number, 1 on', numbered.length >= 5 && numbered.every((one, at) => one === String(at + 1)), JSON.stringify(numbered))
  const notes = await h.evaluate(() => ({ heads: [...document.querySelectorAll('[data-works-cited] h3')].map((one) => one.textContent), first: document.querySelector('[data-cite-notes] li')?.textContent }))
  check('the footnotes stand in the note’s foot with the Bibliography, in one box', await h.evaluate(() => { const box = document.querySelector('[data-note-foot] [data-works-cited-foot] [data-works-cited]'); return !!box?.querySelector('[data-cite-notes]') && !!box.querySelector('[data-work-cited]') }))
  check('the foot lists "Footnotes · Chicago", then the Bibliography', notes.heads[0] === 'Footnotes · Chicago' && /^Bibliography/.test(notes.heads[1] ?? ''), JSON.stringify(notes))
  check('a footnote in Chicago note form', notes.first === 'Mary Shelley, Frankenstein; or, The Modern Prometheus (Henry Colburn and Richard Bentley, 1831), 82.', notes.first)
  for (const name of ['light', 'dark']) { await c.look(name); await h.evaluate(() => document.querySelector('[data-works-cited]')?.scrollIntoView({ block: 'center' })); await wait(300); await shot(`footnotes-${name}`) }
  await c.look('light')

  // 12. "Save as Word…" from the note's ⋯ › Export: a .docx whose citations are Word's own footnotes, and the Bibliography at its end.
  const wordFile = join(zoteroDir, 'On monsters.docx')
  await c.electron.evaluate(({ dialog }, path) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }) }, wordFile)
  // From the note's ⋯ › Export, where saving as a file lives since 5 Dec (the "/" list holds blocks only).
  await h.locator('[data-open] [aria-label="More"]').last().click(); await wait(300)
  await h.locator('[data-menu-line="Export"]').last().hover(); await wait(400)
  const exportPicked = await h.locator('[role="menuitem"]', { hasText: 'Save as Word…' }).last().textContent().catch(() => '')
  await h.locator('[role="menuitem"]', { hasText: 'Save as Word…' }).last().click(); await wait(1500)
  const word = (() => { try { return unzipSync(readFileSync(wordFile)) } catch { return null } })()
  const xml = (name) => (word?.[name] ? strFromU8(word[name]) : '')
  const refs = (xml('word/document.xml').match(/<w:footnoteReference /g) ?? []).length
  check('⋯ › Export offers "Save as Word…"', /Save as Word/.test(exportPicked ?? ''), exportPicked)
  check('the .docx has a Word footnote for each citation in the words', refs === numbered.length, `${refs} of ${numbered.length}`)
  check('its footnotes are in Chicago note form', xml('word/footnotes.xml').includes('Mary Shelley, ') && xml('word/footnotes.xml').includes('Modern Prometheus'), xml('word/footnotes.xml').slice(0, 200))
  const entries = (xml('word/document.xml').match(/w:val="Bibliography"/g) ?? []).length
  check('and the Bibliography ends it, a hanging line for each work cited', xml('word/document.xml').includes('>Bibliography<') && entries >= 5, String(entries))

  check('no page errors', !errors.filter((one) => !/ResizeObserver/.test(one)).length, errors.join(' | '))
} finally {
  await c.close()
  server.close()
  rmSync(zoteroDir, { recursive: true, force: true })
}
done()
