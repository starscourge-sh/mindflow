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
import { sandbox } from './sandbox-lib.mjs'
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

  // 7. A word saved without its meaning (the owner, 19 Dec: "why is there no way to retroactively retrieve the
  // definition?"; and later "a 'term' is a note where the header/first line is the term and the content is the
  // meaning"): under the term, where its meaning will go, the dictionary's is offered, faint and labelled, and “Use it”
  // writes it there as the note's own words; ⌘Z takes it out again. Its × puts another word's offer away for good:
  // gone after opening it again. There is no "Meaning or answer" property any more.
  const wordId = async (name) => (await h.evaluate((one) => window.api.captures.find(one), name)).find((one) => one.kind === 'word' && one.label.trim().toLowerCase() === name)?.id
  const [sonder, hiraeth] = [await wordId('sonder'), await wordId('hiraeth')]
  check('7. the sandbox has Sonder and Hiraeth, saved without a meaning', !!sonder && !!hiraeth, JSON.stringify({ sonder, hiraeth }))
  // The open term: its words under its first line, and the offer in their place.
  const field = () => h.evaluate(() => {
    const pm = [...document.querySelectorAll('[data-open] .ProseMirror')].find((one) => one.offsetParent !== null)
    const doc = pm?.editor?.state.doc
    if (!doc) return null
    const under = []
    for (let at = 1; at < doc.childCount; at++) under.push(doc.child(at).textContent)
    const offer = [...document.querySelectorAll('[data-meaning-offer]')].find((one) => one.offsetParent !== null)
    const from = [...document.querySelectorAll('[data-meaning-source]')].find((one) => one.offsetParent !== null)
    return { words: under.join('\n').trim(), empty: !under.join('').trim(), offer: offer?.textContent ?? null, from: from?.textContent ?? null, faint: offer ? getComputedStyle(offer).color : null, ink: getComputedStyle(document.body).color,
      property: !!document.querySelector('[data-open] [data-property="definition"]') }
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
  check('7. a term with nothing under it is offered the dictionary\'s meaning there, faint, saying where it came from, and no meaning property', /passer-by/.test(offered?.offer ?? '') && offered?.from === 'Free Dictionary' && offered.faint !== offered.ink && offered.empty && !offered.property, JSON.stringify(offered))
  await shot('7-offer')
  await h.evaluate(() => [...document.querySelectorAll('[data-meaning-use]')].find((one) => one.offsetParent !== null)?.click())
  await h.waitForTimeout(900)
  const used = await field()
  check('7. “Use it” writes it under the term, in its words: no longer offered', /passer-by/.test(used?.words ?? '') && !used.offer && !used.empty, JSON.stringify(used))
  await h.keyboard.press('Meta+z')
  await h.waitForTimeout(900)
  const undone = await field()
  check('7. ⌘Z takes the meaning out of its words again', !!undone?.empty, JSON.stringify(undone))
  // Kept: the Words list reads it as answered, from its words.
  await h.evaluate(() => [...document.querySelectorAll('[data-meaning-use]')].find((one) => one.offsetParent !== null)?.click())
  await h.waitForTimeout(900)
  const lookup = await h.evaluate((id) => window.api.captures.list().then((all) => all.find((one) => one.id === id)?.lookup), sonder)
  check('7. used again, the term counts as answered, read from its words', lookup === 'answered', String(lookup))
  const second7 = await offerFor(hiraeth)
  check('7. another word shows its own offer', /homesickness/.test(second7?.offer ?? ''), JSON.stringify(second7))
  await h.evaluate(() => [...document.querySelectorAll('[data-meaning-hide]')].find((one) => one.offsetParent !== null)?.click())
  await h.waitForTimeout(500)
  const hidden = await field()
  check('7. its × puts the offer away, and nothing is written', !hidden?.offer && !!hidden?.empty, JSON.stringify(hidden))
  await send('capture', sonder)
  await h.waitForTimeout(1200)
  const back = await offerFor(hiraeth)
  check('7. opened again, the word put away has nothing offered and nothing under it', !back?.offer && !!back?.empty, JSON.stringify(back))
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
  check('7. “Use it” keeps Wikipedia\'s lines under the term, with Wikipedia named under them', /forgets on schedule/.test(wikiUsed?.words ?? '') && /Wikipedia, CC BY-SA/.test(wikiUsed?.words ?? '') && !wikiUsed?.offer, JSON.stringify(wikiUsed))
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
