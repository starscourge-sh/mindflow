// Studying, end to end, in a fresh install and then the sandbox: cards
// written in a note (question :: answer), the card that keeps slipping
// (rewrite, split, set aside, the Struggling shelf), practice rounds that
// move nothing you do not grade, the review reminder, blurting a tag, and the
// Learn Haligtree deck. Screenshots in Paper, GitHub Dark and Brutal.
//
//   npx electron-vite build --outDir out-study
//   QA_ENTRY=out-study/main/index.js SHOTS=<dir> [SANDBOX=<a copy of the seeded sandbox>] node qa/study.mjs
//
// CARDS=1 runs only the lines about cards written in a note, on the data folder given (a copy of the seeded
// sandbox: QA_ARGS=--sandbox QA_DATA=<the copy>), with no fresh install and no seeding of its own.
import { mkdirSync, mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const dir = process.env.QA_SHOTS
mkdirSync(dir, { recursive: true })
const CARDS = !!process.env.CARDS
if (!CARDS) {
  process.env.QA_DATA = mkdtempSync(join(tmpdir(), 'haligtree-study-'))
  process.env.QA_ARGS = ''
}
const { sandbox } = await import('./sandbox-lib.mjs')

let failed = 0
const check = (what, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`); if (!ok) failed++ }

const doc = (...lines) => ({ type: 'doc', content: lines.map((text) => (text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' })) })

let c = await sandbox({ width: 1280, height: 860, seeded: false })
let { h, v, go, send } = c
const wait = (ms = 700) => h.waitForTimeout(ms)
const text = (selector) => h.evaluate((s) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? '', selector)
const has = (selector) => h.evaluate((s) => !!document.querySelector(s), selector)
/** True once `ok` says so, asked every 150 ms for at most 4 seconds. */
const waitFor = async (ok) => { for (let i = 0; i < 27; i++) { if (await ok()) return true; await wait(150) } return false }
const blur = () => h.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
const shot = (name) => h.screenshot({ path: join(dir, `${name}.png`) })
/** A look: Paper (light), GitHub Dark, or Paper in Brutal. */
const look = async (theme, brutal = false) => {
  await h.evaluate((on) => (on ? localStorage.setItem('style', 'brutal') : localStorage.removeItem('style')), brutal)
  await c.theme(theme)
  // Each look on a fresh page, nothing left open from the last one: away to Home, as a person goes, before the next
  // place is opened (the look used to come with a reload, which no person does).
  await go("home")
  await c.size(1280, 860)
}
/** A gem with a question, graded as given, made due now. */
// A gem asked by a card: the words kept as a gem, and the card made from it (gem:from gives back the card), which is
// what Review grades, stars, pauses and opens. A gem is a note since kept things (19 Dec); only its card is graded.
const gem = async (words, prompt, grades = []) => {
  const id = await v('gem:from', words, { card: { gem: true } })
  await v('item:save', id, { title: prompt, prompt })
  for (const grade of grades) await v('review:grade', id, grade, 8000)
  if (grades.length) await v('blurt:sooner', [id])
  return id
}
/**
 * Review open on its first card, the answer shown; `prompt` may be a list when any of them may come first (the new
 * cards you wrote are shuffled by the day and each card's own id, src/main/study.ts `shuffleNew`, so their order
 * changes from run to run, and one note's cards never come back to back), and the one found is returned.
 */
const reviewTo = async (prompt) => {
  await go('home')
  await go('review', ':today')
  const prompts = [prompt].flat()
  const shown = await h.waitForFunction((list) => list.find((p) => [...document.querySelectorAll('h2[contenteditable]')].some((one) => one.textContent?.includes(p))), prompts, { timeout: 8000 }).then((found) => found.jsonValue(), async (error) => {
    // Said with what Review shows instead (its page, its card's words), and a picture of it.
    await shot('review-not-found').catch(() => {})
    const seen = await h.evaluate(() => ({ page: document.querySelector('[data-page]')?.getAttribute('data-page'), h2: [...document.querySelectorAll('h2')].map((one) => `${one.isContentEditable ? 'editable ' : ''}${one.textContent?.slice(0, 50)}`).slice(0, 4), words: document.querySelector('main, [data-page]')?.textContent?.replace(/\s+/g, ' ').slice(0, 200) }))
    throw new Error(`Review never showed "${prompts.join('" or "')}": ${error.message.split('\n')[0]}; it showed ${JSON.stringify(seen)}`)
  })
  await blur()
  return shown
}

try {
  // Never a notification on the tester's screen: shown is stubbed, what it says is returned.
  await c.electron.evaluate(({ Notification }) => { Notification.prototype.show = function () { globalThis.__notified = (globalThis.__notified ?? 0) + 1; globalThis.__said = this.body } })
  await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
  await h.reload()
  await wait(2000)

  // --- the review reminder, with nothing due: silent ------------------------------------
  const minuteAgo = new Date(Date.now() - 60000).toTimeString().slice(0, 5)
  if (!CARDS) await v('settings:set', { reviewReminder: minuteAgo, quietStart: '03:00', quietEnd: '03:01' })
  if (!CARDS) check('reminder: silent when nothing is due', (await v('review:reminder:now')) === null)
  // Off again until its own test, so the half-minute check cannot send it first.
  await v('settings:set', { reviewReminder: null })

  // --- cards written in a note ----------------------------------------------------------
  const note = await h.evaluate((body) => window.api.captures.create({ body }), doc('Trip to Peru', 'Capital of Peru :: Lima', 'std::vector is not a card'))
  // This note's cards: in a fresh book they are the only ones.
  const ofNote = (list) => list.filter((one) => !one.archivedAt && one.lineOf === `capture:${note}`)
  let cards = ofNote(await v('items', 'card'))
  check('a :: line becomes a card', cards.length === 1 && cards[0].prompt === 'Capital of Peru' && cards[0].lineOf === `capture:${note}`, JSON.stringify(cards.map((one) => [one.prompt, one.lineOf])))
  const cardId = cards[0]?.id
  await h.evaluate(([id, body]) => window.api.captures.save(id, { body }), [note, doc('Trip to Peru', 'Capital city of Peru :: Lima', 'Highest lake :: Titicaca')])
  cards = ofNote(await v('items', 'card'))
  check('an edited line keeps its card, a new line adds one', cards.length === 2 && cards.some((one) => one.id === cardId && one.prompt === 'Capital city of Peru'), cards.map((one) => one.prompt).join(' | '))
  const full = await v('item', cardId)
  check('the card answers with the words after ::', full?.body === 'Lima', JSON.stringify(full?.body))
  const found = await h.evaluate(() => window.api.captures.search('Titicaca'))
  check('cards stay out of Gems and search', !(await v('gems')).some((one) => one.id === cardId) && !found.some((one) => one.type === 'card'), found.map((one) => one.type).join(','))
  // The note open: a small card at the end of each card line, none on the code.
  await send('capture', note)
  await wait(1500)
  const marks = await h.evaluate(() => [...document.querySelectorAll('.mf-line-card')].map((one) => one.parentElement?.textContent ?? ''))
  check('a card mark at the end of each card line', marks.length === 2 && marks.every((one) => one.includes('::')), JSON.stringify(marks))
  for (const [theme, brutal, name] of CARDS ? [] : [['paper', false, 'line-cards-paper'], ['github', false, 'line-cards-dark']]) {
    await look(theme, brutal)
    await send('capture', note)
    await wait(1500)
    await shot(name)
  }
  if (!CARDS) await look('paper')
  // In Review: where it is from, and R opens the note at that line.
  // In a book with other cards due (CARDS on the seeded sandbox) another card may come first: said, not failed.
  // Either of the note's two cards may be the day's first: the other waits for tomorrow (one card of a note a day).
  const first = await reviewTo(['Capital city of Peru', 'Highest lake']).then((shown) => shown, (error) => (CARDS ? null : Promise.reject(error)))
  if (!first) console.log('SKIP  Review’s two lines (which note a card is from, R opens it at the line): another card is first in this book')
  else {
    check('Review says which note a card is from', (await text('[data-line-from]')).includes('Trip to Peru'), await text('[data-line-from]'))
    await shot('line-card-review')
    await h.keyboard.press('r')
    await wait(1800)
    const landed = await h.evaluate(() => {
      const node = getSelection()?.anchorNode
      const block = node?.nodeType === 3 ? node.parentElement : node
      return (block?.closest?.('p, li') ?? block)?.textContent ?? ''
    })
    check('R opens the note at the card’s line', landed.includes(first), `${first}: ${landed}`)
  }
  // A line taken out takes its card with it.
  await h.evaluate(([id, body]) => window.api.captures.save(id, { body }), [note, doc('Trip to Peru', 'Highest lake :: Titicaca')])
  cards = ofNote(await v('items', 'card'))
  check('a line taken out takes its card out of Review', cards.length === 1 && cards[0].prompt === 'Highest lake', cards.map((one) => one.prompt).join(' | '))
  // Its last card line out too, so the gems below meet Review on their own: a card written today leads the day's cards.
  await h.evaluate(([id, body]) => window.api.captures.save(id, { body }), [note, doc('Trip to Peru')])
  // A day's page works the same.
  const today = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  // Every save says what it last saw (src/main/saved-words.ts): nothing yet, then the words it wrote.
  await v('notes:day:save', today, { body: doc('Longest river :: The Nile'), base: null })
  check('a day’s page makes cards too', (await v('items', 'card')).some((one) => one.lineOf === `day:${today}` && one.prompt === 'Longest river'))
  await v('notes:day:save', today, { body: doc(''), base: doc('Longest river :: The Nile') })
  // Only the cards written in a note were asked for.
  if (CARDS) {
    check('no page errors', !c.errors.some((one) => one.includes('PAGEERROR')), c.errors.filter((one) => one.includes('PAGEERROR')).join(' | '))
    await c.close()
    console.log(failed ? `${failed} failed` : 'all passed')
    process.exit(failed ? 1 : 0)
  }

  // --- the card that keeps slipping ------------------------------------------------------
  const lagrange = await gem('Five points where a small body sits still between two large ones. Webb is at L2. #astro', 'What are the Lagrange points?', [3, 1, 1, 1])
  check('three misses is not slipping yet', (await v('item', lagrange)).lapses === 3)
  await reviewTo('What are the Lagrange points?')
  await h.keyboard.press(' ')
  await wait(500)
  // Missed three times, it is being learnt again: each of its four buttons says a later day than the one before,
  // never Good and Easy both "in 24 hours" (gate 13 Dec, study sheet 02).
  const gradeDays = await h.$$eval('[data-grades] button', (all) => all.map((one) => (one.textContent ?? '').replace(/Again|Hard|Good|Easy|\d(?=in)/g, '').trim()))
  check('a card being learnt again offers four different days, Easy after Good', gradeDays.length === 4 && new Set(gradeDays).size === 4, gradeDays.join(' | '))
  await h.keyboard.press('1')
  await wait(900)
  check('the fourth miss says This one keeps slipping', (await text('[data-slipping]')).includes('This one keeps slipping'), await text('[data-slipping] h2'))
  const ways = await text('[data-slipping]')
  check('it offers rewrite, split and pause', ['Rewrite it', 'Split it', 'Pause it'].every((one) => ways.includes(one)))
  for (const [theme, brutal, name] of [['paper', false, 'slipping-paper'], ['github', false, 'slipping-dark'], ['paper', true, 'slipping-brutal']]) {
    await look(theme, brutal)
    // A reload starts Review again: due now, and missed once more, the panel is back.
    await v('blurt:sooner', [lagrange])
    await reviewTo('What are the Lagrange points?')
    await h.keyboard.press(' ')
    await wait(400)
    await h.keyboard.press('1')
    await wait(1100)
    await shot(name)
  }
  await look('paper')
  await v('blurt:sooner', [lagrange])
  await reviewTo('What are the Lagrange points?')
  await h.keyboard.press(' ')
  await wait(400)
  await h.keyboard.press('1')
  await wait(900)
  // 3: set aside. The notice of the miss is still up: the new one takes its place, never drawn over it, words on words.
  await h.evaluate(() => {
    window.__notices = 0
    const until = performance.now() + 1500
    const look = () => {
      window.__notices = Math.max(window.__notices, [...document.querySelectorAll('[data-toast]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.02).length)
      if (performance.now() < until) requestAnimationFrame(look)
    }
    look()
  })
  await h.keyboard.press('3')
  for (let i = 0; i < 20 && (await v('item', lagrange)).suspended !== 1; i++) await wait(150)
  check('3 sets it aside', (await v('item', lagrange)).suspended === 1)
  await h.waitForFunction(() => [...document.querySelectorAll('[data-toast]')].some((one) => /Paused/.test(one.textContent ?? '')), null, { timeout: 4000 }).catch(() => {})
  check('and its notice takes the last one\'s place, the two never drawn over each other', (await h.evaluate(() => window.__notices)) === 1, String(await h.evaluate(() => window.__notices)))
  // Its notice stands clear of the Decks / All cards / Stats switch under it, with air between, never pressed onto it.
  // Read once it has glided to its place (up to 2 s): it steps round the switch with a glide, never a jump.
  const gapNow = () => h.evaluate(() => {
    const note = [...document.querySelectorAll('[data-toast]')].find((one) => /Paused/.test(one.textContent ?? ''))?.getBoundingClientRect()
    const under = document.querySelector('[data-float-switch]')?.getBoundingClientRect()
    // Or standing over it whole, the switch faded away under it, where the page above has its own controls (the Done
    // page's 1 to 5 score sits just over the switch): never the switch half showing over the notice's top.
    const gone = !!document.querySelector('[data-float-switch]') && getComputedStyle(document.querySelector('[data-float-switch]')).opacity === '0'
    return note && under ? (gone ? 99 : Math.round(under.top - note.bottom)) : `notice ${!!note}, switch ${!!under}: ${[...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' / ')}`
  })
  let gap = await gapNow()
  for (let i = 0; i < 10 && !(typeof gap === 'number' && gap >= 12); i++) { await wait(200); gap = await gapNow() }
  if (typeof gap === 'number' && gap < 12) gap = `${gap}: ${await h.evaluate(() => JSON.stringify({ toast: [...document.querySelectorAll('[data-toast]')].map((one) => { const r = one.getBoundingClientRect(); return [one.textContent?.slice(0, 30), Math.round(r.top), Math.round(r.bottom), getComputedStyle(one).opacity] }), switches: [...document.querySelectorAll('[data-float-switch]')].map((one) => { const r = one.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), one.className.includes('invisible')] }),
    // What stands just over the switch, where the notice would step to: the thing on top there, with words of its own or not.
    above: (() => { const r = document.querySelector('[data-float-switch]')?.getBoundingClientRect(); if (!r) return null; const one = document.elementsFromPoint(innerWidth / 2, r.top - 30).find((el) => !el.closest('[data-toast]')); return one ? `${one.tagName}.${String(one.className).slice(0, 60)} [${[...one.attributes].map((at) => at.name).filter((n) => n.startsWith('data-')).join(' ')}] text:${[...one.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())}` : null })() }))}`
  await shot('paused-notice')
  check('the "Paused" notice keeps 12px or more above the switch under it, or stands over it with the switch faded away', typeof gap === 'number' && gap >= 12, String(gap))
  await go('home')
  await go('review', ':today')
  await wait(1200)
  // Under a card being studied it is not there (a second thing to do while one is in hand); it waits under the decks.
  check('no Struggling shelf under the card in hand', !(await has('[data-review-top]')) || !(await has('[data-struggling]')), await text('[data-struggling]'))
  await h.evaluate(() => document.querySelector('[data-review-tab="decks"]')?.click())
  for (let i = 0; i < 20 && !(await has('[data-struggling]')); i++) await wait(150)
  check('the Struggling shelf keeps it, paused', (await text('[data-struggling]')).includes('What are the Lagrange points?') && (await text('[data-struggling]')).includes('Paused'), await text('[data-struggling]'))
  await shot('struggling-shelf')
  // Brought back from the shelf.
  await h.evaluate(() => [...document.querySelectorAll('[data-struggling] button')].find((one) => one.textContent?.includes('Back in Review'))?.click())
  await wait(800)
  check('“Back in Review” puts it in Review again', (await v('item', lagrange)).suspended === 0)
  await v('item:save', lagrange, { suspended: true })

  // Review's ending, and a card comes due while it shows (a missed card back after its minutes, brought sooner here):
  // the page takes it up, as the sidebar and Home count it, never "Done for today" over a card that is due.
  await go('home')
  await go('review', ':today')
  const ending = await waitFor(() => has('[data-review-finished]'))
  if (ending) check('a day finished is a stamp that says how many cards were done', await waitFor(() => h.evaluate(() => /\d/.test(document.querySelector('[data-review-finished] [data-day-done]')?.textContent ?? ''))), await text('[data-review-finished]'))
  // 2: split it.
  const tides = await gem('The Moon pulls the near side of the sea, and the far side is left behind, so two bulges. #astro', 'Why are there two tides a day, and which body causes them?', [3, 1, 1, 1])
  if (ending) check('a card come due takes the place of Review\'s ending', await waitFor(() => h.evaluate(() => [...document.querySelectorAll('h2[contenteditable]')].some((one) => one.textContent?.includes('Why are there two tides a day')))), await text('[data-review-finished]'))
  else check('Review ends when nothing is left', false, await text('main'))
  await reviewTo('Why are there two tides a day')
  await h.keyboard.press(' ')
  await wait(400)
  await h.keyboard.press('1')
  await wait(900)
  await h.keyboard.press('2')
  await wait(600)
  check('2 opens the split', await has('[data-split]'))
  await h.evaluate(() => {
    const [narrower, question] = document.querySelectorAll('[data-split] input')
    const answer = document.querySelector('[data-split] textarea')
    const set = (el, value) => { const proto = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value); el.dispatchEvent(new Event('input', { bubbles: true })) }
    set(narrower, 'Why are there two tides a day?')
    set(question, 'Which body mostly causes the tides?')
    set(answer, 'The Moon, about twice as strongly as the Sun.')
  })
  await shot('split')
  await h.focus('[data-split] textarea')
  await h.keyboard.press('Meta+Enter')
  await wait(900)
  const split = (await v('items', 'card')).find((one) => one.prompt === 'Which body mostly causes the tides?')
  check('the split makes a new card', !!split)
  check('and narrows this one', (await v('item', tides)).prompt === 'Why are there two tides a day?')
  check('the new card carries the tags', String((await v('item', split?.id))?.body ?? '').includes('#astro'))
  await v('item:save', tides, { suspended: true })

  // 1: rewrite it.
  const comet = await gem('Ice and dust, warmed by the Sun into a tail that points away from it. #astro', 'Comet tails?', [3, 1, 1, 1])
  await reviewTo('Comet tails?')
  await h.keyboard.press(' ')
  await wait(400)
  await h.keyboard.press('1')
  await wait(900)
  await h.keyboard.press('1')
  await wait(600)
  const editing = await h.evaluate(() => document.activeElement?.getAttribute('contenteditable') === 'true' && document.activeElement.textContent)
  check('1 puts the card back with its question ready to rewrite', editing === 'Comet tails?', String(editing))
  await h.keyboard.type('Which way does a comet’s tail point?')
  await h.keyboard.press('Enter')
  await wait(800)
  check('the rewritten question is kept', (await v('item', comet)).prompt === 'Which way does a comet’s tail point?')
  await v('item:save', comet, { suspended: true })

  // --- practice by focus ---------------------------------------------------------------
  for (const [words, prompt] of [['Mercury, the smallest planet #astro', 'Smallest planet?'], ['Olympus Mons, on Mars #astro', 'Tallest volcano?'], ['Ganymede, a moon of Jupiter #astro', 'Largest moon?']]) await gem(words, prompt)
  const known = await gem('Venus, its thick air traps heat #astro', 'Hottest planet?', [4])
  const buckets = await v('review:buckets')
  check('the rounds count their cards', buckets.new >= 3, JSON.stringify(buckets))
  const before = Object.fromEntries((await v('items', 'card')).map((one) => [one.id, one.dueAt]))
  await go('home')
  await go('review', ':today')
  await wait(1200)
  // The rounds sit folded under “Extra rounds”, at the top of Review.
  await h.evaluate(() => document.querySelector('[data-practise]')?.click())
  await wait(600)
  // Only the rounds with cards in them are offered; their labels roll in, each letter drawn twice.
  const roundNames = await h.evaluate(() => [...document.querySelectorAll('[data-focus-chips] button')].filter((one) => !one.hasAttribute('data-learn-new')).map((one) => one.textContent.replace(/\s/g, '').replace(/(.)\1/g, '$1')))
  check('the rounds under Extra rounds, none empty', roundNames.length > 0 && roundNames.every((one) => !/\D0$/.test(one)), roundNames.join(', '))
  await h.evaluate(() => [...document.querySelectorAll('[data-focus-chips] button')].find((one) => /^New\d/.test(one.textContent.replace(/\s/g, '').replace(/(.)\1/g, '$1')))?.click())
  await wait(1200)
  check('a round says it is extra', (await h.evaluate(() => document.body.textContent?.includes('An extra round. Nothing moves unless you grade it.'))))
  // Its count and bar stand on the card's own edges, as today's cards have them (they hung 20px out to the left, 22 Dec).
  const roundEdges = await h.evaluate(() => {
    const [bar, face] = ['[data-through]', '[data-review-sheet] [data-card-face]'].map((one) => document.querySelector(one)?.getBoundingClientRect())
    return bar && face ? [Math.round(bar.left - face.left), Math.round(bar.right - face.right)] : `count ${!!bar}, card ${!!face}`
  })
  check('and its count stands on the card\'s edges', Array.isArray(roundEdges) && roundEdges.every((one) => Math.abs(one) <= 1), JSON.stringify(roundEdges))
  await shot('practice-round')
  await blur()
  // Skip one: nothing moves.
  await h.keyboard.press('b')
  await wait(600)
  const afterSkip = Object.fromEntries((await v('items', 'card')).map((one) => [one.id, one.dueAt]))
  check('skipping in a round moves no due date', Object.keys(before).every((id) => before[id] === afterSkip[id]))
  // Grade one: only that one moves.
  await h.keyboard.press(' ')
  await wait(400)
  await h.keyboard.press('3')
  await wait(700)
  const afterGrade = Object.fromEntries((await v('items', 'card')).map((one) => [one.id, one.dueAt]))
  const moved = Object.keys(before).filter((id) => before[id] !== afterGrade[id])
  check('grading in a round moves only that card', moved.length === 1, `${moved.length} moved`)
  check('a known card is not in the New round', !moved.includes(known))
  await h.evaluate(() => [...document.querySelectorAll('button')].find((one) => one.textContent?.includes('Back to today’s cards'))?.click())
  await wait(900)
  check('Back to today’s cards leaves the round', !(await h.evaluate(() => document.body.textContent?.includes('An extra round.'))))

  // --- the reminder, now that cards are due ------------------------------------------------
  const now = new Date()
  const quietFrom = new Date(now.getTime() - 3600000).toTimeString().slice(0, 5)
  const quietTo = new Date(now.getTime() + 3600000).toTimeString().slice(0, 5)
  await v('settings:set', { quietStart: quietFrom, quietEnd: quietTo, reviewReminder: new Date(Date.now() - 60000).toTimeString().slice(0, 5) })
  check('reminder: silent in quiet hours', (await v('review:reminder:now')) === null)
  await v('settings:set', { quietStart: '03:00', quietEnd: '03:01' })
  // The half-minute check may say it first: either way, what was said.
  const said = (await v('review:reminder:now')) ?? (await c.electron.evaluate(() => globalThis.__said ?? null))
  check('reminder: says how many and how long', /^\d+ cards?, about \d+ minutes?$/.test(said ?? ''), String(said))
  // One reminder, not two: Haligtree's own card when it can be seen, the Mac's notification only when it cannot (the screen locked).
  // The card's window may still be loading its page: give it a moment to say where it is.
  const cardsUp = () => c.electron.evaluate(({ BrowserWindow }) => (globalThis.__notified ?? 0) + BrowserWindow.getAllWindows().filter((one) => one.webContents.getURL().includes('view=nudge')).length)
  await waitFor(async () => (await cardsUp()) > 0)
  await wait(1000)
  const told = await cardsUp()
  check('reminder: it went out once, as a card or a notification', told === 1, `${told}`)
  check('reminder: once a day', (await v('review:reminder:now')) === null)
  await v('settings:set', { reviewReminder: null })
  check('reminder: off says nothing', (await v('review:reminder:now')) === null)
  await v('settings:set', { reviewReminder: '09:00' })
  await go('settings')
  await h.click('[data-section="Review"]')
  await wait(800)
  await h.evaluate(() => [...document.querySelectorAll('[data-setting]')].find((one) => one.textContent?.includes('Review reminder'))?.scrollIntoView({ block: 'center' }))
  await wait(500)
  check('Settings has Review reminder', await h.evaluate(() => [...document.querySelectorAll('[data-setting]')].some((one) => one.textContent?.includes('Review reminder') && one.querySelector('[data-time-field]'))))
  await shot('reminder-setting')
  await v('settings:set', { reviewReminder: null })

  // --- blurting ------------------------------------------------------------------------
  const horizon = await gem('Event horizon: the boundary past which light cannot escape a black hole. #space', 'What is an event horizon?', [3])
  const radius = await gem('Schwarzschild radius: how small a mass must be squeezed to become a black hole. #space', 'What is a Schwarzschild radius?', [3])
  await gem('Hawking radiation: black holes slowly leak energy and evaporate. #space', 'What is Hawking radiation?', [3])
  // Due later, so coming up sooner shows.
  for (const id of [horizon, radius]) await v('review:bury', id)
  const radiusDue = (await v('item', radius)).dueAt
  await send('tag', 'space')
  await wait(1500)
  await h.locator('[data-study-menu]').click(); await h.waitForTimeout(250); await h.locator('[data-blurt-open]').click()
  await wait(800)
  check('a tag page opens a blurt', (await text('[data-blurt="writing"]')).includes('Write everything you remember about #space'))
  await h.focus('[data-blurt="writing"] textarea')
  await h.keyboard.type('The event horizon is where light cannot escape. Hawking radiation lets black holes leak and evaporate.', { delay: 4 })
  await shot('blurt-writing')
  await h.keyboard.press('Meta+Enter')
  await wait(1500)
  const lit = await h.evaluate(() => [...document.querySelectorAll('[data-missed]')].map((one) => one.textContent?.trim()))
  check('the gems left out are lit', lit.length === 1 && lit[0].includes('Schwarzschild'), JSON.stringify(lit))
  check('what was left out comes up sooner', (await v('item', radius)).dueAt < radiusDue, `${radiusDue} → ${(await v('item', radius)).dueAt}`)
  const page = await v('notes:day', today)
  check('the blurt is kept on today’s page', JSON.stringify(page.body).includes('Blurt on #space') && JSON.stringify(page.body).includes('Hawking radiation lets'))
  for (const [theme, brutal, name] of [['paper', false, 'blurt-paper'], ['github', false, 'blurt-dark'], ['paper', true, 'blurt-brutal']]) {
    await look(theme, brutal)
    await send('tag', 'space')
    await wait(1500)
    await h.locator('[data-study-menu]').click(); await h.waitForTimeout(250); await h.locator('[data-blurt-open]').click()
    await wait(600)
    await h.focus('[data-blurt="writing"] textarea')
    await h.keyboard.type('Event horizon, light cannot escape.', { delay: 2 })
    await h.keyboard.press('Meta+Enter')
    await wait(1500)
    await shot(name)
  }
  await look('paper')

  // --- star a card, type the answer, how it decides ---------------------------------------------
  const peru = await gem('Lima, on the Pacific coast', 'Capital of Peru?', [3])
  await v('blurt:sooner', [peru])
  // Only this one due: the rest of the morning's cards out of the way.
  for (const one of await v('review:queue')) if (one.id !== peru) await v('review:bury', one.id)
  await reviewTo('Capital of Peru?')
  await h.keyboard.press('s')
  await wait(600)
  check('S stars the card', !!(await v('item', peru)).starredAt)
  check('the Starred round counts it', (await v('review:buckets')).starred === 1)
  await h.focus('textarea')
  await h.keyboard.type('Lima on the coast')
  await h.keyboard.press('Meta+Enter')
  await wait(900)
  for (let end = Date.now() + 20000; Date.now() < end && /Checking what it means/.test(await text('[data-typed]'));) await wait(250)
  check('a typed answer says how close it was and suggests a grade', /suggests (Good|Easy|Hard)/.test(await text('[data-typed]')), await text('[data-typed]'))
  check('the suggested grade is marked', await has('[data-suggested]'))
  await h.evaluate(() => document.querySelector('[data-how] summary')?.click())
  await wait(900)
  check('How it decides says the method’s name, the target and this card’s days', (await text('[data-how]')).includes('FSRS') && (await text('[data-how]')).includes('Haligtree aims for you to still know 90%') && (await text('[data-how]')).includes('Good brings it back'), (await text('[data-how]')).slice(0, 160))
  for (const [theme, brutal, name] of [['paper', false, 'typed-how-paper'], ['github', false, 'typed-how-dark'], ['paper', true, 'typed-how-brutal']]) {
    if (theme !== 'paper' || brutal) {
      await look(theme, brutal)
      await v('blurt:sooner', [peru])
      await reviewTo('Capital of Peru?')
      // Left and come back to: the words typed before are still in the box, so a person types over them, not after.
      check(`back on the card (${name}): what was typed is still in its box, once`, (await h.inputValue('textarea')) === 'Lima on the coast', await h.inputValue('textarea'))
      await h.focus('textarea')
      await h.keyboard.press('Meta+a')
      await h.keyboard.type('Lima on the coast')
      await h.keyboard.press('Meta+Enter')
      await wait(700)
      // Its picture once this Mac has judged it, as a person reads it, not mid-check with the orb still turning.
      for (let end = Date.now() + 20000; Date.now() < end && /Checking what it means/.test(await text('[data-typed]'));) await wait(250)
      await h.evaluate(() => document.querySelector('[data-how] summary')?.click())
      await wait(900)
    }
    await shot(name)
  }
  await look('paper')
  await v('blurt:sooner', [peru])
  await reviewTo('Capital of Peru?')
  await h.focus('textarea')
  await h.keyboard.press('Meta+a')
  await h.keyboard.type('Lima')
  await h.keyboard.press('Meta+Enter')
  await wait(500)
  const glossesBefore = (await v('glosses', peru)).length
  await blur()
  await h.keyboard.press('3')
  await wait(900)
  const thoughts = await v('glosses', peru)
  check('what you typed is kept as a thought on the card, as typed', thoughts.length === glossesBefore + 1 && thoughts.some((one) => one.body.trim() === 'Lima'), JSON.stringify(thoughts.map((one) => one.body)).slice(0, 200))

  // --- learn mode ----------------------------------------------------------------------------
  const newOnes = await v('review:round', 'new')
  const answers = Object.fromEntries(newOnes.map((one) => [one.prompt, String(typeof one.body === 'string' ? one.body : '').replace(/#[\w-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 140)]))
  const everyCard = await v('cards:all')
  const newBefore = (await v('review:buckets')).new
  await go('home')
  await go('review', ':today')
  await wait(1200)
  await h.evaluate(() => document.querySelector('[data-learn-new]')?.click())
  await wait(1000)
  check('Learn the new opens learn mode', await has('[data-learn-mode]'))
  let shotLearn = false
  const learnt = { card: false, answer: false }
  for (let i = 0; i < 60 && !(await has('[data-learn-done]')); i++) {
    const asked = (await text('[data-learn-mode] h2')).trim()
    learnt.card ||= await has('[data-learn-mode] [data-card-face="front"] h2')
    if (await has('[data-choices]')) {
      if (!shotLearn) {
        await shot('learn-mode')
        shotLearn = true
        // All four in sight at once, clear of the switch at the foot, the card lying on its side as it does in Review; and
        // in a narrow window too, where the card stands up (24 Dec: drawn in for a low window, it stood up there as well).
        const under = () => h.evaluate(() => {
          const last = [...document.querySelectorAll('[data-choices] button')].at(-1)?.getBoundingClientRect()
          const foot = document.querySelector('[data-chips="review"]')?.getBoundingClientRect()
          const card = document.querySelector('[data-learn-mode] [data-card-face="front"]')?.getBoundingClientRect()
          return { under: last && foot ? Math.round(last.bottom - foot.top) : null, card: card ? [Math.round(card.width), Math.round(card.height)] : null }
        })
        learnt.wide = await under()
        await c.size(760, 860)
        await wait(700)
        learnt.narrow = await under()
        await shot('learn-mode-narrow')
        await c.size(1280, 860)
        await wait(700)
      }
      // The wrong answers are of the same subject: other cards of its deck, where it has any (a Matrix question was offered Leonardo's words).
      const decks = everyCard.find((one) => one.prompt === asked)?.tags ?? []
      const others = everyCard.filter((one) => one.prompt !== asked && one.answer && one.tags.some((tag) => decks.includes(tag)))
      if (others.length >= 3) {
        const offered = (await h.evaluate(() => [...document.querySelectorAll('[data-choices] button')].map((one) => one.textContent?.replace(/^\d/, '').trim()))).filter((one) => one !== answers[asked])
        // The list keeps a card's tag after its answer; a choice has the answer alone.
        const bare = (words) => words.replace(/\W+/g, '').slice(0, 24)
        const same = (whole, said) => !!bare(said) && bare(whole).startsWith(bare(said))
        learnt.beside = (learnt.beside ?? []).concat(offered.filter((one) => !others.some((card) => same(card.answer, one))))
      }
      // One miss on purpose, to see it come round again.
      const choices = await h.evaluate(() => [...document.querySelectorAll('[data-choices] button')].map((one) => one.textContent?.replace(/^\d/, '').trim()))
      const pick = i === 0 ? choices.findIndex((one) => one !== answers[asked]) : choices.findIndex((one) => one === answers[asked])
      await h.keyboard.press(String(pick + 1))
    } else {
      await h.focus('[data-learn-mode] input')
      await h.keyboard.type(answers[asked] ?? '')
      await h.keyboard.press('Enter')
      if (await waitFor(() => has('[data-learn-answer] [data-answer-side]'))) { if (!learnt.answer) (await wait(500), await shot('learn-answer')); learnt.answer = true }
    }
    await wait(250)
    await h.keyboard.press('Enter')
    await wait(250)
  }
  const clear = (one) => !!one?.card && one.under !== null && one.under <= 0
  check('learn mode shows every answer to pick from, clear of the switch at the foot, its card on its side', clear(learnt.wide) && learnt.wide.card[0] > learnt.wide.card[1] * 1.5, JSON.stringify(learnt.wide))
  check('and in a narrow window', clear(learnt.narrow), JSON.stringify(learnt.narrow))
  check('learn mode draws its wrong answers from the card\'s own deck', !!learnt.beside && !learnt.beside.length, JSON.stringify(learnt.beside ?? 'no deck with four cards came up'))
  check('learn mode shows the card itself, and turns it to its answer once yours is written', learnt.card && learnt.answer, JSON.stringify(learnt))
  check('learn mode ends with each new card learnt', await has('[data-learn-done]'), await text('[data-learn-mode]'))
  check('the learnt cards join the schedule', (await v('review:buckets')).new === Math.max(0, newBefore - Math.min(8, newBefore)), `${newBefore} → ${(await v('review:buckets')).new}`)
  // Today's card waits behind Learn mode: its keys once turned that one over and graded it “Again”, over and over (24 Dec).
  const graded = await Promise.all(newOnes.map(async (one) => (await v('review:history', one.id)).reviews.length))
  check('learn mode grades each new card once, and the card waiting behind it never', graded.every((n) => n === 1), graded.join(', '))
  await h.keyboard.press('Escape')
  await wait(600)

  // --- practise a tag without counting -------------------------------------------------------
  const spaceDue = Object.fromEntries((await v('tag:cards', 'astro')).map((one) => [one.id, one.dueAt]))
  await send('tag', 'astro')
  await wait(1500)
  await h.locator('[data-study-menu]').click(); await h.waitForTimeout(250); await h.locator('[data-practise-open]').click()
  await wait(900)
  check('Practise opens on the tag’s cards', (await text('[data-practise]')).includes('Nothing here is counted or scheduled'))
  await blur()
  await h.keyboard.press(' ')
  await wait(500)
  check('Space turns the card to its answer', await has('[data-practise-answer] [data-answer-side]'))
  await shot('practise-tag')
  await h.keyboard.press('j')
  await wait(500)
  check('J goes to the next card', (await text('[data-practise]')).includes('2 of'))
  const spaceAfter = Object.fromEntries((await v('tag:cards', 'astro')).map((one) => [one.id, one.dueAt]))
  check('practising moves no due date', Object.keys(spaceDue).every((id) => spaceDue[id] === spaceAfter[id]))
  await h.keyboard.press('Escape')
  await wait(500)

  // --- tag priority ---------------------------------------------------------------------------
  const planet = await gem('Mercury is closest to the Sun #moons', 'Closest planet?', [3])
  await gem('Io has volcanoes #moons', 'Moon with volcanoes?')
  await v('blurt:sooner', [planet])
  const inQueue = async () => (await v('review:queue')).map((one) => one.prompt)
  await send('tag', 'moons')
  await wait(1500)
  await h.locator('[data-list-tabs] button[aria-label="Manage"]').click()
  await wait(800)
  // The chips' words roll in, so they are found by place: Learning, Maintaining, Paused.
  await h.evaluate(() => document.querySelectorAll('[data-tag-priority] button')[2]?.click())
  await wait(800)
  await shot('tag-priority')
  let q = await inQueue()
  check('a paused tag’s cards stay out of Review', !q.includes('Closest planet?') && !q.includes('Moon with volcanoes?'), q.join(' | '))
  check('the tag says it is paused', (await v('tags')).find((one) => one.tag === 'moons')?.priority === 'paused')
  await h.evaluate(() => document.querySelectorAll('[data-tag-priority] button')[1]?.click())
  await wait(800)
  q = await inQueue()
  check('a maintained tag keeps its reviews and starts no new cards', q.includes('Closest planet?') && !q.includes('Moon with volcanoes?'), q.join(' | '))
  await v('tag:set', 'moons', { priority: null })
  q = await inQueue()
  check('Learning brings new cards again', q.includes('Moon with volcanoes?') || (await v('review:buckets')).new > 0)

  // --- paste a list, get cards ----------------------------------------------------------------
  const listNote = await h.evaluate((body) => window.api.captures.create({ body }), doc('Words'))
  await send('capture', listNote)
  await wait(1500)
  await h.evaluate(() => {
    const target = [...document.querySelectorAll('.tiptap.ProseMirror')].find((one) => one.textContent?.includes('Words'))
    target?.focus()
    const editor = target?.editor
    editor?.chain().focus('end').splitBlock().run()
    const data = new DataTransfer()
    data.setData('text/plain', 'Ephemeral - lasting a very short time\nLaconic - using few words\nSanguine - hopeful in a bad time')
    target?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await wait(1200)
  await shot('paste-list')
  const offered = await h.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((one) => one.textContent?.includes('Make 3 cards'))
    button?.click()
    return !!button
  })
  check('a pasted list offers Make 3 cards', offered)
  await wait(900)
  const made = (await v('items', 'card')).filter((one) => ['Ephemeral', 'Laconic', 'Sanguine'].includes(one.prompt))
  check('Make 3 cards makes three cards', made.length === 3, made.map((one) => one.prompt).join(' | '))

  // --- a card's own history -------------------------------------------------------------------
  const strength = await v('review:strength', peru)
  check('a card’s history replays how long it holds', strength.length >= 2 && strength.every((one) => one.days > 0), JSON.stringify(strength))
  await h.evaluate(() => (localStorage.setItem('noteDetails', 'open'), window.dispatchEvent(new Event('mf:details'))))
  await send('card', peru)
  await wait(1500)
  // Folded, "Comes back" is opened as a person opens it; its line is a path since the charts' one ink (11-05).
  const comes = h.locator('[data-details-group="Comes back"]:visible > div > button').first()
  if ((await comes.getAttribute('aria-expanded').catch(() => null)) === 'false') await comes.click({ timeout: 5000 }).catch((error) => console.log('  "Comes back" not opened:', error.message.split('\n')[0]))
  await wait(400)
  await h.evaluate(() => document.querySelector('[data-strength]')?.scrollIntoView({ block: 'center' }))
  await wait(400)
  // The svg in sight with its line drawn (a line as flat as two equal grades has no height, so the path itself never reads as visible).
  check('the gem shows its strength line', await h.locator('[data-strength]:visible svg').first().isVisible().catch(() => false) && await h.evaluate(() => [...document.querySelectorAll('[data-strength] svg path')].some((one) => one.getAttribute('d')?.length > 1)))
  await shot('strength-line')
  // It holds the words of the note it was made from, so it is never offered a link to that note ("Mentions “Lima, on the
  // Pacific coast”, a note of yours", 22 Dec). Offers come once the words have rested, about a second.
  await wait(1500)
  const itsOwn = await h.evaluate(() => [...document.querySelectorAll('[data-note-offer="link"], [data-note-offer="same"]')].filter((one) => /Lima, on the/.test(one.textContent ?? '')).map((one) => one.textContent.trim()))
  check('a card is not told that the note it was made from is mentioned in it', itsOwn.length === 0, JSON.stringify(itsOwn))

  // --- days in a row ----------------------------------------------------------------------------
  check('days in a row counts today', (await v('review:days')).run === 1, JSON.stringify(await v('review:days')))

  // --- fit the scheduler to you -----------------------------------------------------------------
  check('fitting waits for a thousand reviews', (await v('review:fit')) === null)
  for (let i = 0; i < 1000; i += 50) await h.evaluate(async ([id, n]) => { for (let k = 0; k < n; k++) await window.api.haligtree('review:grade', id, 3, 4000) }, [peru, 50])
  const fit = await v('review:fit')
  check('Fit now fits and keeps it', !!fit && (await v('settings')).fsrsFirst?.length === 4, JSON.stringify(fit))
  await go('settings')
  await h.click('[data-section="Review"]')
  await wait(800)
  await h.evaluate(() => document.querySelector('[data-fit]')?.scrollIntoView({ block: 'center' }))
  await wait(500)
  check('Settings says it is fitted', (await text('[data-fit]')).includes('Fitted'), await text('[data-fit]'))
  await shot('fit-setting')
  await v('settings:set', { fsrsFirst: null })

  // --- Learn Haligtree: offered, never forced ----------------------------------------------------
  check('no Learn Haligtree cards until asked', (await v('learn:count')) === 0)
  await go('powers')
  await h.click('[data-section="Every page"]')
  await wait(800)
  await shot('powers-every-page')
  check('What Haligtree can do offers it', await has('[data-learn="offer"]'))
  await go('home')
  await wait(1200)
  check('Getting started offers it', await h.evaluate(() => !!document.querySelector('[aria-label="Getting started"] [data-learn="offer"]')))
  await shot('learn-offer')
  await h.evaluate(() => document.querySelector('[aria-label="Getting started"] [data-learn="offer"]')?.click())
  await wait(1200)
  const added = await v('learn:count')
  check('one click adds the deck', added >= 18 && added <= 30, `${added} cards`)
  // The deck's cards are cards (kept things, 19 Dec), not notes, so the Tags page (notes) does not list them: each card
  // carries the tag in its words.
  const learnCards = []
  for (const one of await v('items', 'card')) if (JSON.stringify((await v('item', one.id))?.body ?? '').includes('#learn-haligtree')) learnCards.push(one.id)
  check('tagged #learn-haligtree', learnCards.length === added, `${learnCards.length} of ${added}`)
  check('a second click adds nothing', (await v('learn:add')) === 0 && (await v('learn:count')) === added)
  check('Getting started then says where they are', await has('[data-learn="have"]'))
  const fresh = await v('review:buckets')
  check('the deck waits as new cards, a few a day', fresh.new >= added, JSON.stringify(fresh))

  // --- What Haligtree can do lists each of these ---------------------------------------------------
  await go('powers')
  await wait(1500)
  const powers = []
  for (const tab of await h.$$eval('[data-section]', (all) => all.map((one) => one.getAttribute('data-section')))) {
    await h.click(`[data-section="${tab}"]`)
    await wait(300)
    powers.push(...await h.evaluate(() => [...document.querySelectorAll('[data-power]')].map((one) => one.getAttribute('data-power'))))
  }
  const wanted = ['linecards', 'slipping', 'practice', 'blurt', 'reviewreminder', 'learnhaligtree', 'learnmode', 'typed', 'practisetag', 'star', 'howitdecides', 'tagpriority', 'listcards', 'strength', 'fit', 'daysinarow']
  check('each feature is on What Haligtree can do', wanted.every((id) => powers.includes(id)), wanted.filter((id) => !powers.includes(id)).join(', '))
  check('no page errors', !c.errors.some((one) => one.includes('PAGEERROR')), c.errors.filter((one) => one.includes('PAGEERROR')).join(' | '))
} finally {
  await c.close()
}

// --- the sandbox: the examples are there ------------------------------------------------------
// SANDBOX=<a copy of the seeded sandbox> starts from it: seeding one afresh is the heaviest thing a probe does.
process.env.QA_DATA = process.env.SANDBOX ?? mkdtempSync(join(tmpdir(), 'haligtree-study-sb-'))
process.env.QA_ARGS = '--sandbox'
c = await sandbox({ width: 1280, height: 860 })
;({ h, v, go, send } = c)
try {
  await c.electron.evaluate(({ Notification }) => { Notification.prototype.show = function () {} })
  // The example person's Gems are their own reading: the app's deck waits to be asked for, as in a new book.
  check('sandbox: the Learn Haligtree deck is left to be asked for', (await v('learn:count')) === 0)
  const kepler = (await v('items', 'card')).filter((one) => !one.archivedAt && /law$/.test(one.prompt))
  check('sandbox: Kepler’s laws are three cards', kepler.length === 3, kepler.map((one) => one.prompt).join(' | '))
  check('sandbox: a card on the Struggling shelf', (await v('review:slipping')).some((one) => one.title === 'Lagrange points'))
  await go('review', ':today')
  await h.waitForTimeout(1500)
  await h.screenshot({ path: join(dir, 'sandbox-review.png') })
  check('sandbox: Review offers the practice rounds', await h.evaluate(() => !!document.querySelector('[data-practise]')))
  check('sandbox: no page errors', !c.errors.some((one) => one.includes('PAGEERROR')), c.errors.filter((one) => one.includes('PAGEERROR')).join(' | '))
} finally {
  await c.close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
