// Properties on any note, end to end on sandbox data: the strip under a
// note's title, `Name:: value` on a line becoming a property (⌘Z brings the
// line back is the editor's own), "Add property" and ⌥⌘P, a value's type
// changed, a super tag (#book) bringing its fields, a property given to every
// note of a tag, `name:value` in ⌘K and the Inbox's search, and a card line
// (question :: answer) left a card, and a word with no meaning offered the dictionary's (or
// Wikipedia's, for a term of two words).
//
//   npx electron-vite build --outDir out-x
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 SHOTS=<dir> node qa/properties.mjs
import { pickKind, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

// The dictionary, as a small server here (honoured only in a probe, and then the Mac's own is not asked): the sandbox's
// two words still without a meaning, Sonder and Hiraeth, are looked up without the internet.
const { createServer } = await import('node:http')
const MEANINGS = { sonder: 'The realization that each passer-by has a life as vivid and complex as your own.', hiraeth: 'A homesickness for a home to which you cannot return.' }
// Wikipedia too, for a term the dictionary cannot have: two words.
const ARTICLES = {
  'ebbinghaus bug': { type: 'standard', title: 'Ebbinghaus bug', extract: 'The Ebbinghaus bug is a made-up fault in a study app that forgets on schedule. It exists only in this test.', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Ebbinghaus_bug' } } },
  'forgetting curve': { type: 'standard', title: 'Forgetting curve', extract: 'The forgetting curve shows how memory fades over time in this test. Reviewing slows it. A third sentence is left out.', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Forgetting_curve' } } }
}
const lookups = createServer((req, res) => {
  res.setHeader('content-type', 'application/json')
  // Wikipedia's title search, for words with no article of their own: "Spacing bug" finds the closest, Forgetting curve.
  if (req.url.startsWith('/wiki/search/title')) {
    const q = new URL(req.url, 'http://stub').searchParams.get('q')?.toLowerCase()
    return void res.end(JSON.stringify({ pages: q === 'spacing bug' ? [{ key: 'Forgetting_curve', title: 'Forgetting curve' }] : [] }))
  }
  if (req.url.startsWith('/wiki/')) {
    const article = ARTICLES[decodeURIComponent(req.url.slice(6).split('?')[0]).replace(/_/g, ' ').toLowerCase()]
    if (!article) return void ((res.statusCode = 404), res.end('{}'))
    return void setTimeout(() => res.end(JSON.stringify(article)), 150)
  }
  const word = decodeURIComponent(req.url.replace(/^\/dict\//, '')).toLowerCase()
  if (!MEANINGS[word]) return void ((res.statusCode = 404), res.end('{}'))
  setTimeout(() => res.end(JSON.stringify([{ word, meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: MEANINGS[word] }] }] }])), 150)
})
await new Promise((ready) => lookups.listen(0, '127.0.0.1', ready))
process.env.HALIGTREE_QA_DICT = `http://127.0.0.1:${lookups.address().port}/dict/`
process.env.HALIGTREE_QA_WIKI = `http://127.0.0.1:${lookups.address().port}/wiki/`

const { check, done } = checks()
const s = await sandbox({ width: 1200, height: 820 })
const { h, send, go, errors } = s
// Caught as a person catches a thought: quick capture, its lines typed, its kind picked by ⌃L and its number when asked
// (4 is Term), ⌘↵; then the new note's id read from the book to open it, as a click on its row would.
const BOX_ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const catchIt = async (lines, kind) => {
  await s.boxUp()
  await s.page.waitForSelector(BOX_ED, { state: 'visible', timeout: 8000 })
  await s.page.click(BOX_ED)
  for (const [at, line] of lines.entries()) {
    if (at) await s.page.keyboard.press('Enter')
    await s.page.keyboard.type(line, { delay: 20 })
  }
  await s.page.waitForTimeout(300)
  if (kind) {
    await s.page.keyboard.press('Control+l')
    await s.page.waitForTimeout(400)
    await s.page.keyboard.press(kind)
    await s.page.waitForTimeout(300)
  }
  await s.page.keyboard.press('Meta+Enter')
  await s.page.waitForTimeout(1200)
  await s.boxAway()
  await s.mainUp()
  return h.evaluate((first) => window.api.captures.list().then((all) => all.find((one) => (one.label ?? '').replace(/\s*#\S+/g, '').trim() === first)?.id ?? null), lines[0].replace(/\s*#\S+/g, '').trim())
}
const shot = (name) => process.env.SHOTS && h.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {})
const strip = '[data-property-strip]'
try {
  // The sandbox lays its examples down first: a list still filling remounts the open note.
  for (let i = 0; i < 60 && (await h.evaluate(() => document.body.innerText.includes('Setting out the examples'))); i++) await h.waitForTimeout(500)
  const made = await catchIt(['The Dispossessed', 'An ambiguous utopia #book'])
  check('0. a note caught in quick capture is in the book', !!made)
  await go('captures')
  await send('capture', made)
  await h.waitForTimeout(1500)

  // 1. The strip sits right under the title, inside the page.
  const placed = await h.evaluate((sel) => {
    const one = document.querySelector(sel)
    const page = one?.closest('.tiptap.ProseMirror')
    if (!one || !page) return null
    const [title, next] = [...page.children].filter((child) => !child.classList.contains('mf-property-strip') && !child.classList.contains('mf-property-holder'))
    const a = title.getBoundingClientRect(), b = one.getBoundingClientRect(), c = next.getBoundingClientRect()
    // Under the title's words, above the next line, never over either.
    const words = a.bottom - parseFloat(getComputedStyle(title).paddingBottom)
    return { afterTitle: b.top >= words - 1 && b.bottom <= c.top + 1 && Math.abs(b.left - a.left) < 12, text: one.textContent, gaps: [Math.round(b.top - words), Math.round(c.top - b.bottom)] }
  }, strip)
  check('1. a strip sits under the note\'s title, in the page', !!placed?.afterTitle, JSON.stringify(placed))
  // Its Status shows empty (the point of a book); Author, Rating and the rest wait under "Add property" (qa/props-empty.mjs).
  check('1. #book brings its Status, shown empty; the rest wait until filled', /Status\s*Empty/.test(placed?.text ?? '') && !/Rating|Author/.test(placed?.text ?? ''), placed?.text)
  // 1b. Its kind is the first of its properties, a chip in the kind's colour as the tags are, and the one place an open
  // note says it (the owner, 22 Dec: "since the kind is techincally a property in the note, why not show it as such?").
  const kindNow = () => h.evaluate(() => {
    const chips = [...document.querySelectorAll('[data-open] [data-kind-property]')].filter((one) => one.checkVisibility())
    const tag = [...document.querySelectorAll('[data-open] [data-tag-chip]')].find((one) => one.checkVisibility())
    const rows = [...(chips[0]?.closest('[data-property-strip]')?.querySelectorAll('[data-property-row], [data-property]') ?? [])]
    const look = (one) => one && getComputedStyle(one)
    return { n: chips.length, says: chips[0]?.textContent.trim(), first: rows[0]?.contains(chips[0]) ?? null, washed: !!tag && look(tag).backgroundColor !== 'rgba(0, 0, 0, 0)', own: look(chips[0])?.backgroundColor, tall: [chips[0], tag].map((one) => Math.round(one?.getBoundingClientRect().height ?? 0)) }
  })
  const saved = () => h.evaluate((id) => window.api.captures.get(id).then((one) => one?.kind), made)
  const asNote = await kindNow()
  check('1b. its Kind is shown once, first of its properties, as tall and as coloured a chip as its tags', asNote.n === 1 && asNote.says === 'Note' && asNote.first === true && asNote.washed && asNote.tall[0] === asNote.tall[1], JSON.stringify(asNote))
  // The six kinds are all there at once, none cut and nothing to scroll, each what it is under its name (the owner, 25 Dec:
  // the last was cut in half); the start of a name typed goes to it.
  let menu
  await pickKind(h, made, 'Quote', async () => {
    await shot('1b-kinds')
    await h.keyboard.type('que')
    menu = await h.evaluate(() => {
      const list = document.querySelector('[cmdk-list]'), box = list.getBoundingClientRect()
      const rows = [...list.querySelectorAll('[data-kind-row]')].map((row) => ({ at: row.getBoundingClientRect(), on: row.dataset.selected === 'true', kind: row.dataset.kindRow,
        name: row.children[1].firstChild, does: row.children[1].lastChild.getBoundingClientRect(), first: [row.children[0], row.children[3]].map((one) => one.getBoundingClientRect()) }))
      const line = (words) => { const range = document.createRange(); range.selectNode(words); return range.getBoundingClientRect() }
      return { whole: rows.length === 6 && rows.every((row) => row.at.top >= box.top && row.at.bottom <= box.bottom) && list.scrollHeight <= list.clientHeight,
        under: rows.every((row) => row.does.top >= line(row.name).bottom - 1 && Math.abs(row.does.left - line(row.name).left) < 1),
        level: rows.every((row) => row.first.every((one) => Math.abs((one.top + one.bottom) / 2 - (line(row.name).top + line(row.name).bottom) / 2) < 2)), typed: rows.find((row) => row.on)?.kind }
    })
  }); await h.waitForTimeout(900)
  check('1b. its six kinds show whole at once, each named with what it is under its name, its sign level with the name; “que” goes to Question', menu?.whole && menu.under && menu.level && menu.typed === 'question', JSON.stringify(menu))
  const asQuote = await kindNow()
  check('1b. pressed and “Quote” picked: the note is a Quote, its chip another colour', (await saved()) === 'quote' && asQuote.says === 'Quote' && asQuote.own !== asNote.own, JSON.stringify({ saved: await saved(), asQuote }))
  // A power user, in the middle of a line: ⌃L, 1, and on typing where they were.
  await h.locator('.tiptap.ProseMirror:has(.mf-property-strip) > p').filter({ visible: true }).last().click(); await h.keyboard.press('End')
  await h.keyboard.press('Control+l'); await h.waitForTimeout(400)
  const list = await h.locator('[cmdk-item]').filter({ visible: true }).count()
  await h.keyboard.press('1'); await h.waitForTimeout(600)
  const inLine = await h.evaluate(() => !!document.activeElement?.closest('.tiptap:has(.mf-property-strip)'))
  check('1b. ⌃L in the middle of a line opens the same list, 1 makes it a Note again, and the caret is back in the line', list === 6 && (await saved()) === 'note' && inLine, JSON.stringify({ list, saved: await saved(), inLine }))
  await h.locator('[data-note-head] [aria-label="Details"]').filter({ visible: true }).first().click(); await h.waitForTimeout(900)
  const beside = await kindNow()
  check('1b. with the details out it is in them, and still said once', beside.n === 1 && beside.says === 'Note', JSON.stringify(beside))
  await shot('1b-details')
  await h.locator('[data-note-head] [aria-label="Details"]').filter({ visible: true }).first().click(); await h.waitForTimeout(700)
  await shot('1-strip')

  // 2. Name:: value on a line of its own becomes a property, and the line goes.
  // The caret at the end of the last line, as a click there leaves it.
  await h.evaluate(() => {
    const page = document.querySelector('.mf-property-strip').closest('.tiptap.ProseMirror')
    const last = [...page.children].filter((one) => one.tagName === 'P').at(-1)
    page.focus()
    const range = document.createRange()
    range.selectNodeContents(last)
    range.collapse(false)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
  })
  await h.waitForTimeout(200)
  await h.keyboard.press('Enter')
  await h.keyboard.type('Author:: Ursula Le Guin', { delay: 12 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  const after = await h.evaluate((sel) => ({ strip: document.querySelector(sel)?.textContent ?? '', words: document.querySelector('.mf-property-strip').closest('.tiptap.ProseMirror')?.textContent ?? '' }), strip)
  check('2. Author:: Ursula Le Guin is kept as a property', /Author\s*Ursula Le Guin/.test(after.strip), after.strip)
  check('2. …as the book’s own author, the name the app reads, however it was typed', await h.evaluate(async () => (await window.api.haligtree('notes:fields', 'captures', (await window.api.captures.find('author:le guin'))[0]?.id))?.author === 'Ursula Le Guin'))
  check('2. and its line is gone from the words', !after.words.includes('Author::'), after.words.slice(0, 120))
  await h.keyboard.type('Pages:: 387', { delay: 12 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  await h.keyboard.type('Capital of Peru :: Lima', { delay: 12 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  const card = await h.evaluate(() => document.querySelector('.mf-property-strip').closest('.tiptap.ProseMirror')?.textContent ?? '')
  check('2. question :: answer, with its space, stays a review card line', card.includes('Capital of Peru :: Lima'), card.slice(0, 160))
  await shot('2-typed')

  // 3. Add property, by its button and by ⌥⌘P.
  await h.click(`${strip} [data-add-property]`)
  await h.waitForTimeout(400)
  // A name the book's own #book notes do not have: "Finished on" read as a second spelling of their "Finished".
  await h.fill('[aria-label="Property name"]', 'Lent to')
  await h.keyboard.press('Enter')
  await h.waitForTimeout(600)
  await h.keyboard.type('Sam, last summer')
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  const dated = await h.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', strip)
  check('3. "Add property" keeps a new name and its words', /Lent to\s*Sam, last summer/.test(dated), dated)
  await h.evaluate(() => document.querySelector('.mf-property-strip').closest('.tiptap.ProseMirror').focus())
  await h.keyboard.press('Meta+Alt+p')
  await h.waitForTimeout(500)
  const keyed = await h.$('[aria-label="Property name"]')
  check('3. ⌥⌘P opens "Add property" from the page', !!keyed)
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)

  // 4. A number reads as a number; its type changed to Text keeps it as words.
  await h.click(`${strip} [data-property="Pages"]`)
  await h.waitForTimeout(400)
  const kinds = await h.evaluate(() => [...document.querySelectorAll('[data-slot="popover-content"] button')].map((one) => one.getAttribute('aria-label') ?? one.textContent?.trim()))
  check('4. a property says what kind of value it holds', ['Text', 'Number', 'Date', 'Yes or no', 'Choice', 'Link'].every((one) => kinds.includes(one)), kinds.join(','))
  const on = await h.evaluate(() => [...document.querySelectorAll('[data-slot="popover-content"] [aria-pressed="true"], [data-slot="popover-content"] [data-state="on"], [data-slot="popover-content"] [aria-checked="true"]')].map((one) => one.getAttribute('aria-label') ?? one.textContent?.trim()))
  check('4. Pages:: 387 was read as a number', on.includes('Number'), on.join(','))
  await shot('4-editor')
  // Given to every note tagged #book.
  const offer = await h.$('[data-slot="popover-content"] button[aria-label="#book"]')
  check('4. a property can be given to every note of a tag', !!offer)
  if (offer) await offer.click()
  await h.waitForTimeout(700)
  const other = await catchIt(['Left Hand of Darkness #book'])
  await send('capture', other)
  await h.waitForTimeout(1500)
  const second = await h.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', strip)
  check('4. another #book note now has Pages too', /Pages/.test(second), second)
  check('4. …and only that: Author, Rating and the rest still wait until they are filled', !/Author|Rating|Takeaway/.test(second), second)
  await shot('4-super-tag')

  // 5. name:value in ⌘K and the Inbox's search.
  const found = await h.evaluate(() => window.api.captures.find('author:le guin'))
  check('5. ⌘K: author:le guin finds the note', found.some((one) => one.id) && found.every((one) => one.label !== 'Left Hand of Darkness #book'), found.map((one) => one.label).join(' | '))
  const none = await h.evaluate(() => window.api.captures.find('author:tolkien'))
  check('5. ⌘K: author:tolkien finds nothing', none.length === 0, none.map((one) => one.label).join(' | '))

  // 6. A question page has the strip too, and a Name:: value line there is a property.
  // Asked as a person asks one: Questions' “New question”, the question typed, ↵; its page opens.
  await go('questions')
  await h.locator('[data-new-writing="question"]:visible').first().click()
  await h.waitForTimeout(700)
  await h.keyboard.type('Why do tides lag behind the moon?', { delay: 12 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1800)
  const onQuestion = await h.$(strip)
  check('6. a question page has the strip under its title', !!onQuestion)
  await h.evaluate(() => {
    const page = document.querySelector('.mf-property-strip').closest('.tiptap.ProseMirror')
    const last = [...page.children].filter((one) => one.tagName === 'P').at(-1)
    page.focus()
    const range = document.createRange()
    range.selectNodeContents(last)
    range.collapse(false)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
  })
  await h.keyboard.press('Enter')
  await h.keyboard.type('Source:: Feynman lectures', { delay: 12 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  const kept = await h.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', strip)
  check('6. Source:: Feynman lectures is kept on the question page', /Source\s*Feynman lectures/.test(kept), kept)
  await shot('6-question')
  // Asked in error: its Kind is there as on any note, and makes it a note again, said, with the way to it (22 Dec: a
  // question's page had no Kind, so what the list made a question it could not make a note again).
  const asked = await h.evaluate(() => document.querySelector('[data-open]').dataset.open)
  const was = await pickKind(h, asked, 'Note'); await h.waitForTimeout(900)
  const notice = await h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' '))
  await shot('6-note-again')
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
  const askedAgain = await h.evaluate((id) => window.api.captures.get(id).then((one) => one?.kind), asked)
  check('6. its Kind says Question; “Note” picked makes it a note, said so, and ⌘Z asks it again', was === 'Question' && /Now a note/.test(notice) && askedAgain === 'question', JSON.stringify({ was, notice, askedAgain }))

  // 7. A word saved without its meaning (the owner, 19 Dec: "why is there no way to retroactively retrieve the
  // definition?"): its "Meaning or answer" offers the dictionary's, faint and labelled, written only by “Use it”; ⌘Z
  // takes it out again. Esc on another word's offer puts it away for good: gone after opening it again.
  const wordId = async (name) => (await h.evaluate((one) => window.api.captures.find(one), name)).find((one) => one.kind === 'word' && one.label.trim().toLowerCase() === name)?.id
  const [sonder, hiraeth] = [await wordId('sonder'), await wordId('hiraeth')]
  check('7. the sandbox has Sonder and Hiraeth, saved without a meaning', !!sonder && !!hiraeth, JSON.stringify({ sonder, hiraeth }))
  // The strip on show: the one under the title steps aside while the details beside the page hold it.
  const field = () => h.evaluate(() => {
    const one = [...document.querySelectorAll('[data-property-strip]')].find((strip) => strip.offsetParent !== null && strip.querySelector('[data-property="definition"]'))
    const cell = one?.querySelector('[data-property="definition"]')?.parentElement
    if (!cell) return null
    return { words: cell.textContent ?? '', empty: cell.querySelector('[data-property="definition"]').hasAttribute('data-empty'), offer: cell.querySelector('[data-meaning-offer]')?.textContent ?? null, from: cell.querySelector('[data-meaning-source]')?.textContent ?? null, faint: (() => { const at = cell.querySelector('[data-meaning-offer]'); return at ? getComputedStyle(at).color : null })(), ink: getComputedStyle(document.body).color }
  })
  const offerFor = async (id) => {
    await send('capture', id)
    for (let i = 0; i < 20; i++) {
      await h.waitForTimeout(250)
      const now = await field()
      if (now?.offer) return now
    }
    return field()
  }
  const offered = await offerFor(sonder)
  check('7. an empty meaning shows the dictionary\'s in its place, faint, saying where it came from', /passer-by/.test(offered?.offer ?? '') && offered?.from === 'Free Dictionary' && offered.faint !== offered.ink && offered.empty, JSON.stringify(offered))
  await shot('7-offer')
  await h.evaluate(() => [...document.querySelectorAll('[data-meaning-use]')].find((one) => one.offsetParent !== null)?.click())
  await h.waitForTimeout(900)
  const used = await field()
  check('7. “Use it” writes it as the meaning: no longer offered, no longer empty', /passer-by/.test(used?.words ?? '') && !used.offer && !used.empty, JSON.stringify(used))
  // Read whole where it stands: it wraps in its row, with “Show more” past three lines, never cut at the row's end.
  const read = await h.evaluate(() => {
    const row = [...document.querySelectorAll('[data-property="definition"]')].find((one) => one.offsetParent !== null)
    const words = row?.querySelector('.private-text'); const range = document.createRange(); if (!words) return null
    range.selectNodeContents(words)
    return { wide: Math.round(range.getBoundingClientRect().right - row.getBoundingClientRect().right), tall: Math.round(words.scrollHeight - words.clientHeight), more: !!row.querySelector('[data-show-more]') }
  })
  check('7. its meaning is read whole in its row, wrapped, or says “Show more”', !!read && read.wide <= 0 && (read.tall <= 1 || read.more), JSON.stringify(read))
  // Stored once, in its "Meaning or answer" (the owner, 19 Dec: "each type indicates all its info in the properties"; "the
  // body then becomes the place i choose to brain dump about the thing"): its words are still the term alone, and Words
  // reads it as answered from the property.
  const stored = await h.evaluate((id) => Promise.all([window.api.captures.get(id), window.api.captures.list()]).then(([one, all]) => ({ fields: typeof one?.fields === 'string' ? one.fields : JSON.stringify(one?.fields ?? {}), body: JSON.stringify(one?.body ?? null), lookup: all.find((row) => row.id === id)?.lookup ?? null })), sonder)
  check('7. the meaning is kept in its property only: its words are still the term alone, and it counts as answered', /passer-by/.test(JSON.parse(stored.fields ?? '{}').definition ?? '') && !/passer-by/.test(stored.body) && stored.lookup === 'answered', JSON.stringify(stored))
  await h.keyboard.press('Meta+z')
  await h.waitForTimeout(900)
  const undone = await field()
  check('7. ⌘Z empties the meaning again', !!undone?.empty, JSON.stringify(undone))
  const second7 = await offerFor(hiraeth)
  // A note that is only its title: the numbers of the empty lines under it begin under the strip, where the next line
  // would be, never beside the properties.
  const numbered = await h.evaluate(() => {
    const strip = document.querySelector('[data-open] .mf-property-holder')?.getBoundingClientRect()
    const tops = [...document.querySelectorAll('[data-open] .mf-lines > .mf-line')].map((one) => Math.round(one.getBoundingClientRect().top))
    return { strip: Math.round(strip?.bottom ?? 0), tops }
  })
  check('7. the empty lines under a lone title are numbered from under its properties', numbered.tops.length === 5 && numbered.tops[1] >= numbered.strip, JSON.stringify(numbered))
  check('7. another word shows its own offer', /homesickness/.test(second7?.offer ?? ''), JSON.stringify(second7))
  await h.evaluate(() => [...document.querySelectorAll('[data-property="definition"]')].find((one) => one.offsetParent !== null)?.focus())
  await h.keyboard.press('Escape')
  await h.waitForTimeout(500)
  const hidden = await field()
  check('7. Esc on the field puts the offer away, and the field says Empty', !hidden?.offer && /Empty/.test(hidden?.words ?? ''), JSON.stringify(hidden))
  await send('capture', sonder)
  await h.waitForTimeout(1200)
  const back = await offerFor(hiraeth)
  check('7. opened again, the word put away stays Empty, with nothing offered', !back?.offer && /Empty/.test(back?.words ?? ''), JSON.stringify(back))
  await shot('7-put-away')
  // A term of two words the dictionary cannot answer (the owner's own "Ebbinghaus bug"): its Wikipedia article's first
  // lines are offered instead, labelled Wikipedia, and “Use it” keeps them the same way.
  const bug = await catchIt(['Ebbinghaus bug'], '4')
  check('7. “Ebbinghaus bug” caught in quick capture as a Term', !!bug && (await h.evaluate((id) => window.api.captures.get(id), bug))?.kind === 'word', String(bug))
  const fromWiki = await offerFor(bug)
  check('7. a two-word term gets the first lines of its Wikipedia article, labelled Wikipedia', /forgets on schedule/.test(fromWiki?.offer ?? '') && fromWiki?.from === 'Wikipedia', JSON.stringify(fromWiki))
  await h.evaluate(() => [...document.querySelectorAll('[data-meaning-use]')].find((one) => one.offsetParent !== null)?.click())
  await h.waitForTimeout(900)
  const wikiUsed = await field()
  check('7. “Use it” keeps Wikipedia\'s lines as its meaning', /forgets on schedule/.test(wikiUsed?.words ?? '') && !wikiUsed?.offer && !wikiUsed?.empty, JSON.stringify(wikiUsed))
  await shot('7-wikipedia')
  // A term Wikipedia has no article for ("Spacing bug"): the closest its search finds is offered, labelled as the
  // closest by its title, never as the word's own; its first two sentences only, as Look Up writes them.
  const near = await h.evaluate(() => window.api.captures.create({ kind: 'word', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Spacing bug' }] }] } }))
  const closest = await offerFor(near)
  check('7. a term with no article of its own is offered the closest one, labelled “Wikipedia, closest: Forgetting curve”',
    /memory fades over time/.test(closest?.offer ?? '') && !/third sentence/.test(closest?.offer ?? '') && closest?.from === 'Wikipedia, closest: Forgetting curve', JSON.stringify(closest))
  check('no page errors', errors.length === 0, errors.join(' | '))
} finally {
  await s.close()
  lookups.close()
}
done()
