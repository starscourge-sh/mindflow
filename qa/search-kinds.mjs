// ⌘K finds every kind of thing by a word in its name and by a word in its
// body, and a click on the result opens it: a task, a capture of each kind, a
// gem, a note in Writing, a question, a goal, an event and a journal day (its page and
// its two answers). Words highlighted in a PDF are found too, under Highlights, naming the book and page, and a click
// opens the PDF with the mark on its page (item 114, the Grok hunt: "xylophone harvest" was "Nothing called that yet").
//
//   npx electron-vite build --outDir out-x
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/search-kinds.mjs [shots]
import { mkdirSync } from 'node:fs'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { sandbox } from './sandbox-lib.mjs'
import { checks, until } from './harness.mjs'
import { topGap } from './top-gap.mjs'
process.env.QA_ARGS ??= '--sandbox'

// Its pictures go where the run says (qa/run-one.sh gives QA_SHOTS): read only from the command line, they were never
// taken in a run of the standing set.
const shots = process.env.QA_SHOTS ?? process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const { check, done } = checks()
// In the evening, when Home holds the most: “Close the day” stands over what comes back today, and each had a filled
// button. Run at the clock's own hour, the walk saw it only after 18:00 (22 Dec).
const c = await sandbox({ width: 1200, height: 800, at: '19:30' })
const { h, v, go } = c
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const doc = (...lines) => ({ type: 'doc', content: lines.map(para) })
try {
  // A copy of someone's own book is from before a page and a gem became notes: opened by the update, each is one now. A
  // step of the opening had taken the move's number, so 86 pages were in no list and 16 stood in the Bin as “article”
  // (24 Dec, read on this walk's own picture of the Bin).
  if (process.env.OWNER_SETUP) {
    const left = (await v('bin:list')).filter((one) => !['capture', 'task', 'goal', 'card', 'event', 'calendar', 'practice', 'media'].includes(one.type))
    check('an older book opens with every page and gem a note, none left behind', left.length === 0, `${left.length} left: ${[...new Set(left.map((one) => one.type))].join(', ')}`)
  }
  const made = []
  for (const kind of ['note', 'todo', 'quote', 'word', 'link']) {
    const id = await h.evaluate(([k, d]) => window.api.captures.create({ kind: k, body: d }), [kind, doc(`Zephyr${kind}name`, `Quillon${kind}body`)])
    made.push({ what: `capture (${kind})`, type: 'capture', id, name: `Zephyr${kind}name`, body: `Quillon${kind}body` })
  }
  const task = await v('task:add', 'Zephyrtaskname')
  await v('task:save', task.id, { notes: 'Quillontaskbody', notesBase: null })
  made.push({ what: 'task', type: 'task', id: task.id, name: 'Zephyrtaskname', body: 'Quillontaskbody' })
  const gem = await v('gem:from', 'Quillongembody', {})
  const gemId = typeof gem === 'string' ? gem : gem.id
  // A gem is named by its first line, as its page names it when the line is written (items-view.tsx): a title set apart
  // from its words made a tab saying "Zephyrgemname" over a page starting "Quillongembody", a gem no person can make.
  await v('item:save', gemId, { title: 'Zephyrgemname', body: doc('Zephyrgemname', 'Quillongembody') })
  // Words kept from reading are a passage: a note, found once as the note it is, under Passages.
  made.push({ what: 'passage', type: 'capture', id: gemId, name: 'Zephyrgemname', body: 'Quillongembody' })
  // A note in Writing (once a page, a kind of its own): one of the notes, opened as a note.
  const pageId = await v('article:new')
  await h.evaluate(([id, body]) => window.api.captures.save(id, { title: 'Zephyrpagename', body }), [pageId, doc('Zephyrpagename', 'Quillonpagebody')])
  made.push({ what: 'note in Writing', type: 'capture', id: pageId, name: 'Zephyrpagename', body: 'Quillonpagebody' })
  const question = await v('question:new', 'Zephyrquestionname')
  const questionId = typeof question === 'string' ? question : question.id
  // A question is named by its first line, as a note is: its words keep the question, with more under it.
  await v('item:save', questionId, { body: doc('Zephyrquestionname', 'Quillonquestionbody') })
  made.push({ what: 'question', type: 'capture', id: questionId, name: 'Zephyrquestionname', body: 'Quillonquestionbody' })
  const goal = await v('goal:new', 'Zephyrgoalname', null)
  const goalId = typeof goal === 'string' ? goal : goal.id
  // A goal's page shows "Why it matters" and, under it, words of its own (20 Dec): found by either.
  await v('item:save', goalId, { why: 'Quillongoalbody', body: doc('Quillongoalwords') })
  made.push({ what: 'goal', type: 'goal', id: goalId, name: 'Zephyrgoalname', body: 'Quillongoalbody' })
  const start = new Date(Date.now() + 86400000).toISOString()
  const event = await v('event:add', { title: 'Zephyreventname', start, end: new Date(Date.now() + 90000000).toISOString(), notes: 'Quilloneventbody' })
  const eventId = event.key
  made.push({ what: 'event', type: 'event', id: eventId, name: 'Zephyreventname', body: 'Quilloneventbody' })
  const day = '2026-10-20'
  // A save says what it last saw (src/main/saved-words.ts): an empty day, nothing yet.
  await v('notes:day:save', day, { body: doc('Quillondaybody'), base: null })
  await v('journal:save', day, 'well', 'Quillonjournalbody')

  for (const one of made) {
    const byName = await h.evaluate((w) => window.api.captures.find(w), one.name)
    const byBody = await h.evaluate((w) => window.api.captures.find(w), one.body)
    check(`${one.what}: found by a word in its name`, byName.some((r) => r.id === one.id), byName.map((r) => r.type).join(',') || 'nothing')
    check(`${one.what}: found by a word in its body`, byBody.some((r) => r.id === one.id), byBody.map((r) => r.type).join(',') || 'nothing')
  }
  const written = await h.evaluate((w) => window.api.captures.find(w), 'Quillongoalwords')
  check('goal: found by the words written on its page, not only why it matters', written.some((r) => r.id === goalId), JSON.stringify(written.map((r) => r.type)))
  // A slip of the keys forgiven for every kind, events too.
  for (const one of made) {
    const slip = one.body.slice(0, -2) + one.body.slice(-1) + one.body.slice(-2, -1)
    const found = await h.evaluate((w) => window.api.captures.find(w), slip)
    check(`${one.what}: found with a slip ("${slip}")`, found.some((r) => r.id === one.id), found.map((r) => r.type).join(',') || 'nothing')
  }
  for (const word of ['Quillondaybody', 'Quillonjournalbody']) {
    const found = await h.evaluate((w) => window.api.captures.find(w), word)
    check(`journal day: found by "${word}"`, found.some((r) => r.type === 'day' && r.id === day), JSON.stringify(found.map((r) => [r.type, r.id])))
  }

  // Through ⌘K itself: typed, the row is there, and a click opens it.
  // Home has no bar at its foot: the floating "New" stands in its own place there, never lifted for a page left behind
  // (13 Dec frames: about 100px up, over the feed card's last words).
  const lifted = []
  let lastOpened = 'nothing yet'
  const viaPalette = async (what, words, key, shown, preview) => {
    await go('home')
    await h.waitForTimeout(400)
    const lift = await h.evaluate(() => { const fab = document.querySelector('div[data-new-float]:not(:root)'); return fab ? fab.style.getPropertyValue('--mf-new-lift') : 'no New' })
    if (lift) lifted.push(`${lift} after ${lastOpened}`)
    lastOpened = what
    await h.keyboard.press('Meta+k')
    await h.waitForTimeout(500)
    await h.keyboard.type(words)
    await h.waitForTimeout(900)
    const row = h.locator(`div[aria-label="Search"] button[data-drag-open="${key}"]`)
    const there = await row.count() > 0
    check(`⌘K "${words}" lists the ${what}`, there)
    // Under a group named for what it is: a question and a goal were lumped under "Gems" with the gems. A note in
    // Writing is a note, among the notes (every note one kind, 18 Dec).
    const island = { 'note in Writing': 'Notes', question: 'Questions', passage: 'Passages', goal: 'Goals' }[what]
    if (there && island) {
      const under = await row.first().evaluate((one) => one.closest('[data-island]')?.getAttribute('data-island') ?? null)
      check(`⌘K lists the ${what} under "${island}"`, under === island, String(under))
    }
    if (!there) {
      await h.keyboard.press('Escape')
      await h.waitForTimeout(300)
      return
    }
    if (what === 'capture (word)') check('⌘K says why the term came up: the line of its meaning', (await row.first().innerText()).includes(words), await row.first().innerText())
    // The words typed with a small one among them, as a person types a title: the preview lights the ones that say something.
    if (what === 'note in Writing') {
      await h.keyboard.press('Meta+a'); await h.keyboard.type(`a ${words}`); await h.waitForTimeout(900)
      await row.first().hover(); await h.waitForTimeout(700)
      const lit = await h.evaluate(() => [...document.querySelectorAll('div[aria-label="Search"] [class*="find-and-replace-result"]')].map((one) => one.textContent))
      check('⌘K\'s preview lights the word looked for, never each small “a” beside it', lit.length > 0 && lit.every((one) => one.length > 2), JSON.stringify(lit))
      const marked = await row.first().evaluate((one) => [...one.querySelectorAll('mark')].map((mark) => mark.textContent))
      check('and so does its row, under its name', marked.length > 0 && marked.every((one) => one.length > 2), JSON.stringify(marked))
    }
    // The preview calls it what its group does: a passage stood under “Passages” and was “Note” beside it (22 Dec).
    if (what === 'passage') {
      await row.first().hover(); await h.waitForTimeout(700)
      const called = await h.evaluate(() => [...document.querySelectorAll('div[aria-label="Search"] p')].map((one) => one.textContent.trim()).find((one) => / · (now|\d+m)$/.test(one)) ?? '')
      check("⌘K's preview calls a passage a passage, as its group does", /^Passage\b/.test(called), called)
    }
    if (preview) {
      await row.first().hover()
      await h.waitForTimeout(700)
      const pane = await h.evaluate(() => document.querySelector('div[aria-label="Search"]')?.innerText ?? '')
      check(`⌘K's preview of the ${what} shows ${JSON.stringify(preview)}`, pane.includes(preview), pane.slice(-200).replace(/\s+/g, ' '))
    }
    if (shots) await h.screenshot({ path: `${shots}/search-${what.replace(/\W+/g, '-')}.png` })
    await row.first().click()
    await h.waitForTimeout(1500)
    const after = await h.evaluate((s) => ({ closed: !document.querySelector('div[aria-label="Search"]'), shows: document.body.innerText.includes(s) || [...document.querySelectorAll('input, textarea')].some((one) => one.offsetParent && one.value.includes(s)) }), shown)
    check(`clicking it opens the ${what}`, after.closed && after.shows, JSON.stringify(after))
    // Opened, nothing floats on its "Add a clue…" bar: the Questions list's Open / Answered switch stood on its words
    // (13 Dec gate, search-kinds f24).
    await h.waitForTimeout(400)
    const onBar = await h.evaluate(() => {
      const bars = [...document.querySelectorAll('[data-composer]')].map((one) => one.getBoundingClientRect()).filter((one) => one.height)
      return [...document.querySelectorAll('[data-float-switch]')].map((one) => one.getBoundingClientRect())
        .filter((one) => one.height && bars.some((bar) => one.left < bar.right && one.right > bar.left && one.top < bar.bottom && one.bottom > bar.top))
        .map((one) => `switch at ${Math.round(one.top)}`)
    })
    check(`the ${what} opened: no list switch on its bar`, !onBar.length, onBar.join(', '))
    // A task opened from ⌘K stands on its list's page: that list's tip is about the list, so it is not laid under the
    // task (13 Dec: Upcoming's "Every task after today…" under the task's page).
    if (what === 'task') {
      const tips = await h.evaluate(() => [...document.querySelectorAll('[data-hint-line]')].filter((one) => one.checkVisibility()).map((one) => one.getAttribute('data-hint-line')))
      check('the task opened: no list tip under its page', !tips.length, JSON.stringify(tips))
    }
    if (shots) await h.screenshot({ path: `${shots}/opened-${what.replace(/\W+/g, '-')}.png` })
    await h.keyboard.press('Escape')
    await h.waitForTimeout(300)
    // A goal put away shows the list it is in: one kept for someday stood on the Goals tab, and with no dated goal in
    // the book that is a first-timer's made-up example (24 Dec, the owner's copy).
    if (what === 'goal') {
      await h.waitForTimeout(700)
      const beside = await h.evaluate(() => [...document.querySelectorAll('[data-goals-part] > [aria-expanded="true"]')].filter((one) => one.checkVisibility()).map((one) => one.textContent).join(', '))
      check('the someday goal opened from ⌘K, put away with Esc: its own part of the list, Someday, stands open', /Someday/.test(beside), beside || 'no part open')
    }
  }
  // A passage's page shows its words, not a name.
  // A term's meaning is one of its Properties, not in its words: found by it, the row says so and the preview shows it.
  for (const one of made) await viaPalette(one.what, one.body, `${one.type}:${one.id}`, one.what === 'passage' ? one.body : one.name, one.what === 'capture (word)' ? one.body : undefined)
  // An event before the hours the Calendar opens on, in another week: opened from ⌘K, its own hour is on the screen, not
  // only its card beside a page scrolled to now (24 Dec). A person who keeps the Calendar on Month (as the owner does) has
  // no hours to look at: there it is on its own day, in its own month.
  {
    const dawn = new Date(); dawn.setDate(dawn.getDate() + 9); dawn.setHours(3, 20, 0, 0)
    const early = await v('event:add', { title: 'Zephyrdawnferry', start: dawn.toISOString(), end: new Date(+dawn + 2700000).toISOString(), notes: 'Quillondawnbody' })
    await viaPalette('event at dawn', 'Quillondawnbody', `event:${early.key}`, 'Zephyrdawnferry')
    const seen = () => h.evaluate((key) => {
      const mode = document.querySelector('[data-cal-mode]')?.getAttribute('data-cal-mode')
      const box = [...document.querySelectorAll('[data-cal-event], [data-cal-event-chip]')].find((one) => (one.getAttribute('data-cal-event') ?? one.getAttribute('data-cal-event-chip')) === key && one.checkVisibility())
      let over = box?.parentElement
      while (over && !(over.scrollHeight > over.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(over).overflowY))) over = over.parentElement
      // A month that fits its page does not scroll: the page is then its room.
      if (mode === 'month') over ??= box?.closest('[data-cal-mode]')
      if (!box || !over) return { mode, box: !!box, over: !!over }
      const at = box.getBoundingClientRect(), room = over.getBoundingClientRect()
      return { mode, inside: at.top >= room.top && at.bottom <= room.bottom, top: Math.round(at.top - room.top), room: Math.round(room.height) }
    }, early.key)
    let now = await seen()
    for (let i = 0; i < 12 && !now.inside; i++) { await h.waitForTimeout(250); now = await seen() }
    check('an event opened from ⌘K brings its own hour into sight on the Calendar (in Month, its own day)', !!now.inside, JSON.stringify(now))
    await v('event:drop', early.key).catch(() => {})
  }
  await viaPalette('journal day', 'Quillonjournalbody', `day:${day}`, 'Quillondaybody', 'What went well today?')
  // The writer who notes beside a line: what they wrote in the margin is found as their other words are. Written
  // through the screen (⌥⌘M beside the line), then looked for by a word only the margin holds (16 Dec: ⌘K read a
  // picture's caption and never the margin).
  const noted = made.find((one) => one.what === 'capture (note)')
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
  await h.keyboard.type(noted.name); await h.waitForTimeout(900)
  await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
  await h.locator('[data-open] .tiptap:not(.is-line):not(.is-plain)').getByText(noted.body).first().click(); await h.waitForTimeout(300)
  await h.keyboard.press('Meta+Alt+m'); await h.waitForTimeout(600)
  await h.keyboard.type('Quillonmarginside'); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
  await viaPalette('note, by a word written in its margin', 'Quillonmarginside', `${noted.type}:${noted.id}`, noted.name)
  check('on Home, the floating "New" stands in its own place, lifted by no page left behind', lifted.length === 0, lifted.join(' | '))
  // A person on a narrow window (820 wide), on every page "New" floats over. The page runs to the window's foot under
  // the foot's blur: nothing stops on a straight line over an empty band holding only "New" (the owner, 14 and 15 Dec:
  // "why the cutoff at the bottom", then 16 Dec: "the pages being abruply cut like this is getting annoying. couldnt
  // you have added more padding on the page itself so that we could have a blur. but the padding means if we scroll
  // far down enough the content at the bottom is not covered by the blur"). Scrolled to its end, the page's last line
  // stands above "New" and above the blur. From 13 to 16 Dec every page's scroller ended above New's room instead.
  // Not the Calendar or the PDF reader: "New" never floats there.
  // The words of the page under "New", or under the foot's blur (`foot`): only words that scroll with the page, never
  // what floats at its foot by design (a page's pill of tabs, "Top").
  const under = (foot = false) => h.evaluate((foot) => {
    const fab = document.querySelector('div[data-new-float]:not(:root)')
    const blur = [...document.querySelectorAll('[data-pane-card] > [data-pane-foot]')].find((one) => one.getBoundingClientRect().height > 0)
    const at = foot ? blur?.getBoundingClientRect() : fab?.firstElementChild?.getBoundingClientRect() ?? fab?.getBoundingClientRect()
    if (!at || !at.width) return foot ? [] : ['no New']
    const scrolls = (host) => { for (let box = host; box; box = box.parentElement) { if (box.matches('[data-float-switch], [data-floating]')) return false; if (box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)) return true } return false }
    const words = new Set()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const text = node.textContent.trim()
      const host = node.parentElement
      if (!text || !host || fab?.contains(host) || !host.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || (foot && !scrolls(host))) continue
      const range = document.createRange(); range.selectNodeContents(node)
      for (const box of range.getClientRects()) {
        if (box.right <= at.left + 1 || box.left >= at.right - 1 || box.bottom <= at.top + 1 || box.top >= at.bottom - 1) continue
        // Words a scroller has cut away are not seen.
        const seen = document.elementsFromPoint(Math.max(box.left, at.left) + 2, Math.max(box.top, at.top) + 2)
        if (seen.includes(host)) words.add(text.slice(0, 30))
      }
    }
    return [...words]
  }, foot)
  // A page cut short: a scroller with more below it that stops above the window's foot, with nothing of the page's own
  // (a bar) in the band under it. Its gap to the foot, in px; 0 when the page runs to the foot.
  const cutAbove = () => h.evaluate(() => {
    const card = [...document.querySelectorAll('[data-pane-card]')].at(-1)
    const place = [...(card?.querySelectorAll('[data-page-place]') ?? [])].find((one) => one.getBoundingClientRect().height > 0)
    if (!card || !place) return 0
    const foot = card.getBoundingClientRect().bottom
    const long = [...place.querySelectorAll('*')].filter((box) => box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY) && box.getBoundingClientRect().width > card.getBoundingClientRect().width / 2)
    if (!long.length) return 0
    const lowest = long.reduce((a, b) => (a.getBoundingClientRect().bottom >= b.getBoundingClientRect().bottom ? a : b))
    const gap = Math.round(foot - lowest.getBoundingClientRect().bottom)
    if (gap <= 1) return 0
    // A bar of the page's own in the band (Tasks' line for a new task): the page ends on it, not on nothing.
    const r = lowest.getBoundingClientRect()
    const inBand = document.elementsFromPoint(r.left + r.width / 2, foot - gap / 2).find((one) => place.contains(one) && one !== place)
    return inBand && !inBand.contains(lowest) ? 0 : gap
  })
  // A page as its list: where one of its notes was left open over it (the owner's window has no room for both), its ✕
  // first, as a person would.
  const toList = async (id) => {
    await go(id); await h.waitForTimeout(300)
    const shut = h.locator('[data-page] [data-close-beside]:visible').last()
    if (await shut.count()) { await shut.click(); await h.waitForTimeout(600) }
  }
  const NEW_PAGES = [['home', 'Home'], ['articles', 'Writing'], ['nuggets', 'Gems'], ['inbox', 'Inbox'], ['questions', 'Questions'],
    ['today', 'Tasks › Today'], ['upcoming', 'Tasks › Upcoming'], ['alltasks', 'Tasks › All'], ['projects', 'Projects'], ['sources', 'Sources'],
    ['day', 'Journal'], ['weekpage', 'Journal › Week'], ['monthpage', 'Journal › Month'], ['feed', 'Feed'], ['tags', 'Tags'],
    ['goals', 'Goals'], ['media', 'Media'], ['recent', 'Recent'], ['archived', 'Archived'], ['discarded', 'Bin'],
    ['powers', 'Powers'], ['settings', 'Settings'],
    // A goal open on Goals, its details (Goal, How it went, Surfacing) stacked under it in a narrow window: their last
    // row, "Make it private", ended at the window's foot under the blur and "New" (17 Dec, the owner's book at 820).
    ['goal-open', 'Goals, a goal open']]
  // The one foot (the owner, 18 Dec: "some page dont have it at all, some pags have a less thick blurred version s and
  // some have the thick thick version ... you can sometimes notice it appearting or disappearing"): on every page, the
  // foot in force at the pane's foot (the pane's own, or a bar's fade where the page has a bar) is one height with one
  // pair of blurs, and no scroller in the pane fades out at its own foot over it.
  const footNow = () => h.evaluate(() => {
    const card = [...document.querySelectorAll('[data-pane-card]')].at(-1)
    if (!card) return 'no pane'
    const own = card.hasAttribute('data-own-foot')
    const foot = own
      ? [...card.querySelectorAll('.mf-blur-bar, .mf-blur-own')].find((one) => one.getBoundingClientRect().height > 0 && one.checkVisibility() && !one.hasAttribute('data-hide'))
      : card.querySelector(':scope > [data-pane-foot]')
    if (!foot) return own ? 'its own foot is not on show' : 'no foot'
    const layers = [...foot.children].filter((one) => getComputedStyle(one).display !== 'none')
    const tall = Math.round(layers[0]?.getBoundingClientRect().height ?? 0)
    const blurs = layers.map((one) => getComputedStyle(one).backdropFilter).join(' ')
    // A scroller reaching the pane's foot whose mask ends see-through: a foot of its own, drawn over the pane's.
    const bottom = card.getBoundingClientRect().bottom
    const faded = [...card.querySelectorAll('*')].filter((one) => {
      const m = getComputedStyle(one).maskImage
      if (!m || m === 'none' || Math.abs(one.getBoundingClientRect().bottom - bottom) > 2 || one.scrollHeight <= one.clientHeight + 1) return false
      const colours = m.match(/rgba?\([^)]*\)/g) ?? []
      return /rgba\(0, 0, 0, 0\)/.test(colours.at(-1) ?? '')
    }).map((one) => one.className.toString().slice(0, 40) || one.tagName)
    return `${tall}px, ${blurs}${faded.length ? `, and its own fade on ${faded.join(' ')}` : ''}`
  })
  const feet = []
  // Where each page with a bar starts under it: one gap, from the shared page (the owner, 21 Dec: "make sure that pages are
  // consistent with where the content starts"). A box starts on it; a line of words stands in its own line box, a little lower.
  const tops = []
  // The page's filled buttons, by their words (the owner, 21 Dec: "what is the CTA on this page and have you stayed
  // consistent with other pages?"): one on every page where something is made or started, never two.
  const filledNow = () => h.evaluate(() => {
    const dye = document.body.appendChild(document.createElement('i'))
    dye.style.background = 'var(--primary)'
    const fill = getComputedStyle(dye).backgroundColor
    dye.remove()
    return [...document.querySelectorAll('[data-page] button')].filter((one) => one.checkVisibility() && getComputedStyle(one).backgroundColor === fill && one.getBoundingClientRect().width > 20).map((one) => one.textContent.trim())
  })
  // A part's own chip, whole: beside the digest's ticket Home's “Today” read “TO…” at this width (24 Dec).
  const chips = []
  const mains = {}
  for (const tall of [800, 600]) {
    await c.size(820, tall)
    const cut = []
    const endOn = []
    const endBlurred = []
    // At 800 tall Home alone, as before; at 600 every page.
    for (const [id, name] of tall === 600 ? NEW_PAGES : NEW_PAGES.slice(0, 1)) {
      if (id === 'goal-open') {
        await go('home'); await h.waitForTimeout(300)
        await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
        await h.keyboard.type('Zephyrgoalname'); await h.waitForTimeout(900)
        await h.locator(`div[aria-label="Search"] button[data-drag-open="goal:${goalId}"]`).first().click(); await h.waitForTimeout(1200)
      } else await toList(id)
      await h.waitForTimeout(300)
      const gap = await cutAbove()
      if (gap) cut.push(`${name}: ${gap}px`)
      if (tall === 600) feet.push(`${name}: ${await footNow()}`)
      const short = await h.evaluate(() => [...document.querySelectorAll('[data-section-chip] .truncate')].filter((one) => one.checkVisibility() && one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent))
      if (short.length) chips.push(`${name}: ${short.join(', ')}`)
      const top = tall === 600 && (await topGap(h))
      if (top) tops.push({ name, ...top })
      if (tall === 600) mains[name] = await filledNow()
      if (shots && tall === 600) await h.screenshot({ path: `${shots}/new-820-rest-${id}.png` })
      await h.evaluate(() => { for (const one of document.querySelectorAll('[data-page-scroll], [data-new-room=""], main *')) if (one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY)) one.scrollTop = one.scrollHeight })
      await h.mouse.move(400, tall - 120); await h.mouse.wheel(0, 2000); await h.waitForTimeout(500)
      await h.evaluate(() => { for (const one of document.querySelectorAll('main *')) if (one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY)) one.scrollTop = one.scrollHeight })
      await h.waitForTimeout(500)
      const atEnd = await under()
      // Goals has no floating “New note”: what is made there is a goal, by the page's own “New goal” (22 Dec).
      if (name.startsWith('Goals') ? atEnd[0] !== 'no New' : atEnd.length) endOn.push(`${name}: ${atEnd.join(', ')}`)
      const blurred = await under(true)
      if (blurred.length) endBlurred.push(`${name}: ${blurred.join(', ')}`)
      if (shots && tall === 600) await h.screenshot({ path: `${shots}/new-820-end-${id}.png` })
      await h.evaluate(() => { for (const one of document.querySelectorAll('main *')) if (one.scrollTop) one.scrollTop = 0 })
    }
    const which = tall === 600 ? `every page with "New" (${NEW_PAGES.length})` : 'Home'
    check(`at 820 by ${tall}, on ${which}, the page runs to the window's foot: none stops on a line above "New" with nothing under it`, cut.length === 0, cut.join(' | '))
    check(`at 820 by ${tall}, on ${which}, scrolled to the end, the last line ends above "New"`, endOn.length === 0, endOn.join(' | '))
    check(`at 820 by ${tall}, on ${which}, scrolled to the end, no line of the page is left under the foot's blur`, endBlurred.length === 0, endBlurred.join(' | '))
  }
  check('at 820, no part’s chip is cut short', !chips.length, chips.join(' | '))
  const lead = { Writing: 'New note', Gems: 'New gem', Questions: 'New question', Projects: 'New project', Sources: 'New', Goals: 'New goal', Media: 'Add' }
  const wrong = Object.entries(mains).filter(([name, acts]) => acts.length > 1 || (lead[name] && acts[0] !== lead[name]))
  check('on every page the main button is the one filled button, and Gems, Goals, Questions and the rest have it', !wrong.length, wrong.map(([name, acts]) => `${name}: ${acts.join(', ') || 'none'}`).join(' | '))
  const off = tops.filter((one) => one.gap < 16 || one.gap > 25)
  check(`on every page with a bar (${tops.length}), the page starts the same way down under it`, tops.length > 15 && !off.length, off.map((one) => `${one.name}: ${one.gap}px to ${one.what}`).join(' | '))
  const kinds = new Set(feet.map((one) => one.replace(/^[^:]*: /, '')))
  check(`on every page with "New" (${NEW_PAGES.length}), the foot is one thing: one height, one pair of blurs, no page fading out over it`, kinds.size === 1 && !/own fade|no foot|not on show|no pane|^0px/.test([...kinds][0] ?? ''), feet.join(' | '))
  // Standing still on a list (the Inbox) for 2 s, the foot never comes or goes: its layers' opacity, the pane's own-foot
  // mark and the list's mask read on every frame are one value throughout.
  await go('inbox'); await h.waitForTimeout(800)
  const still = await h.evaluate(() => new Promise((done) => {
    const card = [...document.querySelectorAll('[data-pane-card]')].at(-1)
    const foot = card?.querySelector(':scope > [data-pane-foot]')
    const seen = new Set()
    const start = performance.now()
    const look = () => {
      const list = [...(card?.querySelectorAll('[data-page-scroll]') ?? [])].find((one) => one.getBoundingClientRect().height > 0)
      seen.add([card?.hasAttribute('data-own-foot'), ...[...(foot?.children ?? [])].map((one) => getComputedStyle(one).opacity), foot && getComputedStyle(foot, '::before').opacity, list && getComputedStyle(list).maskImage].join(' / '))
      if (performance.now() - start < 2000) requestAnimationFrame(look)
      else done([...seen])
    }
    requestAnimationFrame(look)
  }))
  check('standing still on the Inbox for 2 s, its foot never changes: no fade or blur comes or goes', still.length === 1, still.join(' | '))
  await c.size(1200, 800)
  // One thing wears one sign: a passage with no source stood under “Passages” in Gems with the gem's sign, and with its
  // own in Recent (24 Dec, seen on a sheet).
  const signs = {}
  for (const id of ['nuggets', 'recent']) {
    await go(id)
    // In Gems by its chip, as a person looks for one: passages stand last, under every other gem.
    // The wheel first: gone back to, the page is held where it was left until a hand touches it (panes.tsx), so a chip out
    // of sight over it is never scrolled to by anything but the hand.
    if (id === 'nuggets') {
      const chip = h.locator('[data-pane]:visible [data-kind-chips] button', { hasText: /^Passage/ }).first()
      const list = await h.locator('[data-page="nuggets"]:visible').first().boundingBox()
      await h.mouse.move(list.x + list.width / 2, list.y + list.height / 2); await h.mouse.wheel(0, -20000); await h.waitForTimeout(700)
      await chip.click()
    }
    const row = h.locator('[data-pane]:visible button[data-row]', { hasText: 'Zephyrgemname' }).first()
    await row.waitFor({ timeout: 4000 }).catch(() => {})
    signs[id] = await row.locator('svg').first().getAttribute('class', { timeout: 2000 }).then((all) => all.match(/lucide-[\w-]+/)?.[0], () => 'no row')
  }
  check('a passage wears the same sign in Gems as in Recent', signs.nuggets === signs.recent && signs.recent !== 'no row', JSON.stringify(signs))
  // One of each opened beside its list ends its head in the same ✕, and the ✕ puts it away (the owner, 20 Dec, of a goal
  // beside Goals: "does not have an x for close like" a task).
  const unclosed = []
  for (const [name, id, row] of [['Writing', 'articles', 'button[data-row][data-type]'], ['Gems', 'nuggets', 'button[data-row][data-type]'], ['Questions', 'questions', 'button[data-row][data-type]'], ['Goals', 'goals', '[data-goals-table] [data-goal-row] [data-goal-name]'], ['Tasks', 'alltasks', '[data-task-row][data-id] [data-title]']]) {
    await toList(id); await h.waitForTimeout(600)
    // The owner's copy may have none of a kind: its page then shows the faded example, which nothing opens.
    if (await h.locator('[data-pane] [data-example]').count()) { console.log(`(none of their own on ${name}, skipped)`); continue }
    await h.locator(`[data-pane] ${row}`).first().click(); await h.waitForTimeout(1200)
    const head = h.locator('[data-pane] [data-note-head]:visible')
    const last = head.locator('button:visible').last()
    if ((await last.getAttribute('data-close-beside').catch(() => null)) === null) { unclosed.push(`${name}: no ✕ at the end of its head`); continue }
    await last.click(); await h.waitForTimeout(700)
    if (await head.count()) unclosed.push(`${name}: still open after its ✕`)
  }
  check('a note, a gem, a question, a goal and a task opened beside their lists each end their head in a ✕ that puts them away', !unclosed.length, unclosed.join(' | '))
  // An everyday user leaves a Wide note for a page of another kind. The sample book's commonplace pages keep Wide as
  // their own width (their margin on, they read cramped at the book's Narrow: the owner, 16 Dec, "only do wide on
  // those pages"); every other page keeps the book's. Goals, come to from such a note, is at its own width from its
  // first frame: before, a note's own width was said on the pane the next page shares, so Goals was made Wide and
  // glided narrow once the note was taken down (the owner, 16 Dec: "i can see the goals page contract back to a
  // narrow screen").
  // A window wide enough that the two widths differ: at 1200 the page's card is narrower than Narrow itself, and a
  // page made Wide would stand exactly where a Narrow one does.
  // The sample book's own pages: the owner's book (+owner) has none of them, and there ⌘K's Enter on the missing
  // title kept it as a new note in the Inbox and read that (17 Dec: {"page":"inbox","wide":null}).
  if (!process.env.OWNER_SETUP) {
    await c.size(1500, 800); await h.waitForTimeout(500)
    const columnNow = () => h.evaluate(() => { const place = [...document.querySelectorAll('[data-page-place]')].find((one) => !one.hasAttribute('data-page-held') && one.getBoundingClientRect().width > 0); const column = place?.querySelector('.page-column:not(header)'); return { page: place?.querySelector('[data-page]')?.getAttribute('data-page') ?? null, wide: place?.getAttribute('data-width') ?? null, column: column ? Math.round(column.getBoundingClientRect().width) : null, card: Math.round(place?.getBoundingClientRect().width ?? 0) } })
    await go('home'); await h.waitForTimeout(300)
    await go('goals'); await h.waitForTimeout(700)
    const goalsOwn = await columnNow()
    await go('home'); await h.waitForTimeout(300)
    await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
    await h.keyboard.type('Sistine ceiling: a reading note'); await h.waitForTimeout(900)
    await h.keyboard.press('Enter'); await h.waitForTimeout(1200)
    const onNote = await columnNow()
    check('a sample commonplace page (its margin on) keeps Wide as its own width, on its own place in the pane, while the book stays Narrow',
      onNote.wide === 'wide' && (await h.evaluate(() => document.documentElement.dataset.width)) === 'page' && (await h.evaluate(() => !document.querySelector('[data-pane][data-width]'))), JSON.stringify(onNote))
    // Every frame from the press until Goals has been on show for ten: the page on show and its column's width.
    await h.evaluate(() => {
      const seen = (window.__widths = [])
      const pressed = performance.now()
      let shown = 0
      const tick = () => {
        const place = [...document.querySelectorAll('[data-page-place]')].find((one) => !one.hasAttribute('data-page-held') && one.getBoundingClientRect().width > 0)
        const column = place?.querySelector('.page-column:not(header)')
        seen.push([place?.querySelector('[data-page]')?.getAttribute('data-page') ?? null, column ? Math.round(column.getBoundingClientRect().width) : null])
        if (seen.at(-1)[0] === 'goals' && ++shown === 1) window.__arrived = Math.round(performance.now() - pressed)
        if (shown < 10 && performance.now() < pressed + 5000) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await go('goals'); await until(() => h.evaluate(() => window.__widths.filter(([page]) => page === 'goals').length >= 10), 5500)
    const frames = (await h.evaluate(() => window.__widths)).filter(([page, wide]) => page === 'goals' && wide !== null).map(([, wide]) => wide)
    check('Goals, come to from a Wide note, is at its own width on every frame from its first: it never arrives Wide and glides narrow',
      goalsOwn.column !== null && goalsOwn.card - goalsOwn.column >= 8 && frames.length >= 5 && frames.every((wide) => Math.abs(wide - goalsOwn.column) <= 1),
      JSON.stringify({ own: goalsOwn, frames: [...new Set(frames)], count: frames.length, arrived: await h.evaluate(() => window.__arrived) }))
  } else console.log('(owner setup: the sample commonplace page and Goals after it are the sandbox\'s, not walked)')
  await c.size(1200, 800); await h.waitForTimeout(400)
  // An everyday reader: a PDF added, a sentence highlighted in it, then looked for by its words in ⌘K.
  const pdf = await PDFDocument.create()
  pdf.setTitle('Quiet Sentences')
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  pdf.addPage([420, 560]).drawText('The xylophone harvest is worth keeping.', { x: 40, y: 460, size: 14, font })
  const bytes = Array.from(await pdf.save())
  const added = await h.evaluate(async (b) => window.api.haligtree('media:add', [{ name: 'Quiet Sentences.pdf', bytes: Uint8Array.from(b) }]), bytes)
  const file = added.added[0]
  const mark = await v('pdf:highlight', file.src, { page: 1, quote: 'The xylophone harvest is worth keeping.', start: 0, end: 39, gemId: null, color: null })
  // Half a name and ↵ opens the note called that. “Mnemo” is one letter from “memo”, so “Record a voice note” stood
  // first and ↵ began a recording (23 Dec, seen on a sheet of windows-walk).
  // “Ze” stands in the middle of “Customize sidebar…”, which took ↵ from every note whose name begins with it.
  // The sandbox has its Mnemosyne; a copy of someone's own book is given one. With nothing called that, “Record a voice
  // note” is rightly first, and the recorder it opened then held every key of the steps after it.
  if (process.env.OWNER_SETUP) await h.evaluate(([id, body]) => window.api.captures.save(id, { title: 'Mnemosyne', body }), [await v('article:new'), doc('Mnemosyne', 'Mother of the Muses.')])
  for (const [half, name] of [['Mnemo', /Pieria|Mnemosyne/], ['Ze', /Zephyr/]]) {
    await go('home')
    await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
    await h.keyboard.type(half, { delay: 60 }); await h.waitForTimeout(900)
    await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
    const reached = await h.evaluate(() => [...document.querySelectorAll('[data-pane] .tiptap, [data-pane] h1, [data-pane] [data-title]')].filter((one) => one.getBoundingClientRect().width).map((one) => one.textContent.trim()).join(' ').slice(0, 160))
    check(`⌘K, “${half}” and ↵ opens the note whose name begins so, never an action that only comes near it`, name.test(reached), reached || 'nothing open')
  }
  // A first-timer types words nothing is called, a letter at a time: once "Keep … as a note" is offered it stays, each
  // letter only changing its words; it went at every letter and came back a moment later, and the pane beside it and
  // Enter's word under the list flickered with it (the owner, 16 Dec: "not a big fan of this").
  await go('home')
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
  await h.evaluate(() => {
    const seen = (window.__keepFrames = [])
    const look = () => { if (!document.querySelector('div[aria-label="Search"]')) return; seen.push(/Keep “/.test(document.querySelector('div[aria-label="Search"]').innerText)); requestAnimationFrame(look) }
    requestAnimationFrame(look)
  })
  await h.keyboard.type('qwzxvbnmkjqwzx', { delay: 70 }); await h.waitForTimeout(600)
  const keepFrames = await h.evaluate(() => window.__keepFrames)
  const first = keepFrames.indexOf(true)
  const gone = first < 0 ? -1 : keepFrames.slice(first).filter((on) => !on).length
  check('⌘K, typed a letter at a time with nothing called that: "Keep …" once offered stays in every frame', first >= 0 && gone === 0, JSON.stringify({ frames: keepFrames.length, first, gone }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  await go('home')
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
  await h.keyboard.type('xylophone harvest'); await h.waitForTimeout(900)
  const hit = h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'xylophone harvest' })
  const listed = await h.evaluate(() => ({ text: document.querySelector('div[aria-label="Search"]')?.innerText ?? '', nothing: /Nothing called that yet/.test(document.body.innerText) }))
  check('⌘K "xylophone harvest" lists the highlighted sentence, under Highlights, in its book', (await hit.count()) > 0 && !listed.nothing && /Highlights/.test(listed.text) && /Quiet Sentences/.test(listed.text), listed.text.slice(0, 300).replace(/\s+/g, ' '))
  if (await hit.count()) {
    await hit.first().hover(); await h.waitForTimeout(600)
    const pane = await h.evaluate(() => document.querySelector('div[aria-label="Search"]')?.innerText ?? '')
    check('its preview says where it is highlighted', pane.includes('Highlighted in Quiet Sentences, p. 1'), pane.slice(-200).replace(/\s+/g, ' '))
    if (shots) await h.screenshot({ path: `${shots}/search-highlight.png` })
    await hit.first().click()
    // The reader opens on the PDF and lays the mark on its page (at most 6 s).
    let opened = { closed: false, reader: false, mark: false }
    for (let i = 0; i < 30 && !(opened.reader && opened.mark); i++) {
      await h.waitForTimeout(200)
      opened = await h.evaluate((id) => ({ closed: !document.querySelector('div[aria-label="Search"]'), reader: !!document.querySelector('.pdf-reader'), mark: !!document.querySelector(`.pdf-mark[data-mark="${id}"]`) }), mark)
    }
    check('clicking it opens the PDF with the highlight on its page', opened.closed && opened.reader && opened.mark, JSON.stringify(opened))
    if (shots) await h.screenshot({ path: `${shots}/opened-highlight.png` })
  }
  // A note put away in Archive is found by its name, and opens there: ⌘K said “Nothing called that yet.” and offered to
  // make it again (24 Dec).
  {
    const id = await h.evaluate(async (body) => { const id = await window.api.captures.create({ kind: 'note', body }); await window.api.captures.save(id, { status: 'filed', title: 'Kaleidoscope ledger' }); return id }, doc('What the lamps cost each winter'))
    await v('notes:archive', 'captures', [id], true)
    await go('home')
    await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
    await h.keyboard.type('Kaleidoscope ledger'); await h.waitForTimeout(900)
    const row = h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Kaleidoscope ledger' }).first()
    const found = await h.evaluate(() => document.querySelector('div[aria-label="Search"]')?.innerText ?? '')
    const there = (await row.count()) > 0
    if (there) { await row.click(); await h.waitForTimeout(1500) }
    const at = await h.evaluate((id) => ({ page: [...document.querySelectorAll('[data-page]')].find((one) => one.checkVisibility())?.dataset.page, open: [...document.querySelectorAll(`[data-open="${id}"]`)].some((one) => one.checkVisibility()) }), id)
    check('⌘K finds a note in the Archive by its name, says it is there, and opens it there', there && /In the Archive/.test(found) && !/Nothing called that yet/.test(found) && at.open && at.page === 'archived', JSON.stringify({ found: found.slice(0, 200).replace(/\s+/g, ' '), at }))
  }
  check('no page errors', !c.errors.filter((e) => /PAGEERROR/.test(e)).length, c.errors.join(' | ').slice(0, 300))
} catch (error) {
  // A throw is said as a failure with its words, never a silent "0/0 passed".
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  await c.close()
  done()
}
