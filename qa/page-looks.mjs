// How a note's page can look (work list 248 to 258, the owner's commonplace-book pages, 29 Nov), walked as an everyday
// user on the sandbox, with frames light and dark for the lead to read by eye:
//  1. A quote's ⋯ › Look › “Source in the margin”, picked by pointer: its source sits in the margin column, left of the
//     words and level with its first lines; then “Subject and date” and a sepia palette on the same note.
//  2. A word with “Dictionary entry”: the word large, on its panel.
//  3. A long note with “Book furniture”: page numbers, and a tab per section that opens its section on a click.
//  4. Paper: Grid, a rule under the title, pictures on film.
//  5. ⌘K “Gallery wall”: frames hung on the wall; Esc closes it.
//  6. The week's page: “Give the week to one subject” lays seven columns.
//  7. A picture's right-click “Across the margin”.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_SHOTS=<dir> node qa/page-looks.mjs
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1400, height: 900 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && c.both(`${shots}/${name}`)
const field = (id, key, value) => c.v('notes:fields:set', 'captures', id, key, value)
const pane = () => h.locator('[data-open].note-pane').first()
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  const all = await h.evaluate(() => window.api.captures.list())
  const quote = all.find((one) => one.kind === 'quote' && one.attribution && one.medium) ?? all.find((one) => one.kind === 'quote' && one.attribution)
  const word = all.find((one) => one.kind === 'word')
  check('the sandbox has a quote with a source and a word', !!quote && !!word, JSON.stringify({ quote: quote?.id, word: word?.id }))

  // 1. By pointer: ⋯ › Look › “Source in the margin”.
  await c.send('capture', quote.id)
  await wait(1500)
  await pane().locator('button[aria-label="More"]').first().click()
  await h.locator('[data-menu-line="Look"]').first().hover()
  await wait(400)
  await h.locator('[data-menu-line="Source in the margin"]').first().click()
  await wait(1200)
  const margin = await h.evaluate(() => {
    const aside = document.querySelector('[data-open].note-pane [data-margin-source]')?.getBoundingClientRect()
    // The body's first line: past the title (which spans the page) and the Properties strip under it.
    const all = [...(document.querySelector('[data-open].note-pane .tiptap.ProseMirror')?.children ?? [])]
    const words = all.slice(1).find((one) => !one.matches('.ProseMirror-widget, [contenteditable="false"], .mf-property-holder'))?.getBoundingClientRect()
    // A quote that is only its words (the sandbox's Walden line since cb4fb2382) has no line under its title: its
    // source then starts under the title, never over the words, left of where the body would be.
    const title = all[0]?.getBoundingClientRect()
    const pm = document.querySelector('[data-open].note-pane .tiptap.ProseMirror')
    const bodyLeft = pm ? pm.getBoundingClientRect().left + parseFloat(getComputedStyle(pm).paddingLeft) : null
    const to = words ? { left: words.left, top: words.top } : title && bodyLeft != null ? { left: bodyLeft, top: title.bottom } : null
    return aside && to ? { asideRight: Math.round(aside.right), wordsLeft: Math.round(to.left), asideTop: Math.round(aside.top), wordsTop: Math.round(to.top), body: !!words, text: document.querySelector('[data-margin-source]').textContent } : null
  })
  check('its source sits in the margin, left of the body and level with its first line (under the title when the quote is only its words)', !!margin && margin.asideRight < margin.wordsLeft && Math.abs(margin.asideTop - margin.wordsTop) < 24, JSON.stringify(margin))
  await field(quote.id, '_form', true)
  await field(quote.id, '_palette', 'sepia')
  await wait(1200)
  const stamp = await h.evaluate(() => document.querySelector('[data-open].note-pane [data-stamp]')?.textContent ?? '')
  check('“Subject and date” stamps the day it was begun', /^[A-Z]{3} \d\d \d{4}$/.test(stamp), stamp)
  await shot('quote-margin-form-sepia')

  // 2. A word as a dictionary entry.
  await field(word.id, '_entry', true)
  await c.send('capture', word.id)
  await wait(1500)
  const entry = await h.evaluate(() => document.querySelector('[data-dictionary-entry] [data-entry-word]')?.textContent ?? '')
  check('the word is set as a dictionary entry', entry.length > 0, entry)
  await shot('word-entry')

  // 3. Book furniture on a long note made of sections.
  const id = await h.evaluate(() => window.api.captures.create({ kind: 'note', title: 'A long walk through Frankenstein', body: null }))
  console.log(`the long note: ${JSON.stringify(id)}`)
  const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
  const body = { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'A long walk through Frankenstein' }] }] }
  for (const part of ['Letters', 'The creature', 'The ice']) {
    body.content.push({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: part }] })
    for (let n = 0; n < 24; n++) body.content.push(para(`${part}, line ${n + 1}: Nothing is so painful to the human mind as a great and sudden change. Beware; for I am fearless, and therefore powerful.`))
  }
  await h.evaluate(([one, doc]) => window.api.captures.save(one, { body: doc }), [id, body])
  await field(id, '_furniture', true)
  // Opened as a person opens it, by ⌘K and its name, then by its row in the Inbox if ⌘K left it shut. The open note is
  // found as the quote's and the word's steps find theirs (`pane()`, `[data-open].note-pane`), with its words in it.
  const title = 'A long walk through Frankenstein'
  const where = () => h.evaluate(() => ({ url: location.search, panes: [...document.querySelectorAll('[data-open]')].map((one) => `${one.getAttribute('data-open')}${one.classList.contains('note-pane') ? ' (note-pane)' : ''}`), dialog: !!document.querySelector('[role="dialog"]') }))
  const shown = () => h.waitForFunction((one) => !!document.querySelector(`[data-open="${one}"].note-pane .tiptap.ProseMirror h2`), id, { timeout: 8000 }).then(() => true, () => false)
  await h.keyboard.press('Escape')
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type(title)
  await wait(1000)
  await shot('long-cmdk-typed')
  await h.keyboard.press('Enter')
  let opened = await shown()
  await shot('long-after-cmdk')
  console.log(`opened by ⌘K: ${opened}; ${JSON.stringify(await where())}`)
  if (!opened) {
    await h.keyboard.press('Escape')
    await c.go('inbox')
    const row = h.locator('button[data-row]', { hasText: title }).first()
    console.log(`its row in the Inbox: ${await row.count()}`)
    if (await row.count()) {
      await row.click()
      opened = await shown()
    }
    await shot('long-after-row')
    console.log(`opened by its row: ${opened}; ${JSON.stringify(await where())}`)
  }
  check('the long note opens in its pane, by ⌘K or its row', opened)
  await wait(600)
  // What the look saw, said before the check: its state on the pane, the words' height and page, and the sections.
  const seen = await h.evaluate(() => {
    const pane = document.querySelector('[data-open].note-pane')
    const words = pane?.querySelector('.haligtree-editor-content > .tiptap.ProseMirror:not([data-first-screen])')
    return { copies: pane?.querySelectorAll('[data-first-screen]').length ?? 0, measured: pane?.getAttribute('data-furniture-measure') ?? '(never)', state: pane?.dataset.furnitureState ?? '(none)', open: pane?.getAttribute('data-open') ?? '(no pane)', tall: Math.round(words?.getBoundingClientRect().height ?? 0), width: words?.clientWidth ?? 0, sections: words?.querySelectorAll(':scope > h2').length ?? 0, editors: pane?.querySelectorAll('.tiptap.ProseMirror').length ?? 0, heights: [...(pane?.querySelectorAll('.tiptap.ProseMirror') ?? [])].map((one) => `${Math.round(one.getBoundingClientRect().height)}${one.getClientRects().length ? '' : ' hidden'}${one.hasAttribute('data-first-screen') ? ' copy' : ''}`) }
  })
  console.log(`furniture on ${id}: ${JSON.stringify(seen)}`)
  const furniture = await h.evaluate(() => ({ pages: document.querySelectorAll('[data-open].note-pane [data-page-number]').length, tabs: [...document.querySelectorAll('[data-open].note-pane [data-fore-tab]')].map((tab) => tab.textContent) }))
  check('a long note numbers its pages and prints a tab per section', furniture.pages >= 1 && furniture.tabs.length === 3, JSON.stringify(furniture))
  await h.locator('[data-fore-tab]', { hasText: 'The ice' }).first().click()
  await wait(1200)
  const reached = await h.evaluate(() => {
    const head = [...document.querySelectorAll('[data-open].note-pane h2')].find((one) => one.textContent.trim().endsWith('The ice'))?.getBoundingClientRect()
    return head ? Math.round(head.top) : null
  })
  check('a tab opens its section', reached !== null && reached >= 0 && reached < 400, String(reached))
  await shot('long-furniture')

  // 4. Paper.
  await c.v('settings:set', { paper: 'grid', paperRule: true, filmPictures: true })
  await c.send('capture', quote.id)
  await wait(1500)
  const paper = await h.evaluate(() => ({ grid: document.documentElement.dataset.paper, rule: getComputedStyle(document.querySelector('[data-open].note-pane .tiptap.ProseMirror > :first-child') ?? document.body).borderBottomWidth }))
  check('Grid paper with a rule under the title', paper.grid === 'grid' && paper.rule === '1px', JSON.stringify(paper))
  await shot('paper-grid-rule')
  await c.v('settings:set', { paper: 'plain', paperRule: false, filmPictures: false })

  // 5. ⌘K's “Gallery wall”.
  await h.keyboard.press('Meta+k')
  await wait(400)
  await h.keyboard.type('Gallery wall')
  await wait(400)
  await h.keyboard.press('Enter')
  await wait(2500)
  const frames = await h.evaluate(() => document.querySelectorAll('[data-gallery-wall] [data-gallery-frame]').length)
  check('the gallery wall hangs the book\'s pictures in frames', frames > 0, String(frames))
  await shot('gallery-wall')
  await h.keyboard.press('Escape')
  await wait(500)
  check('Esc takes the wall down', (await h.locator('[data-gallery-wall]').count()) === 0)

  // 6. The week given to one subject.
  // Off until asked for (the owner, 6 Dec: "i dont want to keep the eye sore for people who did not want it at all"):
  // a book that never used it finds it in the Week page's ⋯, turns it on, and the board glides in.
  await c.go('weekpage')
  await wait(1200)
  check('a book that never used it shows no week\'s subject', (await h.locator('[data-week-atlas]').count()) === 0)
  await h.locator('[data-week-show]').first().click()
  await wait(400)
  await h.locator('[data-week-show-row="subject"] button[role=switch]').click()
  await wait(700)
  check('“In black and white” joins the menu once the board is on', (await h.locator('[data-week-show-row="mono"]').count()) === 1)
  await h.keyboard.press('Escape')
  await wait(400)
  check('the week lays seven columns', (await h.locator('[data-atlas-day]').count()) === 7)
  await h.locator('[data-week-atlas]').first().scrollIntoViewIfNeeded()
  await shot('week-atlas')

  // 7. A note's own picture (not a sticker) run across the margin by its right-click menu; the margin's words stay whole.
  // The list carries no words: each note is read until one holds a picture (at most the sandbox's 200).
  const pictured = await h.evaluate(async (skip) => {
    for (const one of (await window.api.captures.list()).slice(0, 200)) {
      if (one.id === skip) continue
      const full = await window.api.captures.get(one.id)
      if (JSON.stringify(full?.body ?? '').includes('"type":"image"')) return one
    }
    return null
  }, quote.id)
  if (pictured) {
    await field(pictured.id, '_margin', true)
    await c.send('capture', pictured.id)
    await wait(1500)
    const picture = pane().locator('.tiptap.ProseMirror img:not([data-sticker])').first()
    await picture.scrollIntoViewIfNeeded()
    await picture.click({ button: 'right' })
    await wait(500)
    await h.locator('[data-bleed-line]').first().click()
    await wait(800)
    check('“Across the margin” runs it across', (await pane().locator('img[data-bleed]').count()) === 1)
    const scrolled = await h.evaluate(() => document.querySelector('[data-open].note-pane .haligtree-editor-content')?.scrollLeft ?? -1)
    check('nothing is pushed out of sight sideways', scrolled === 0, String(scrolled))
    await shot('picture-across')
  } else check('the sandbox has a note with a picture in its words', false)
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the walk ran to its end', false, String(error).slice(0, 300))
} finally {
  await c.close()
  done()
}
