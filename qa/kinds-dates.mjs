// Kinds and dates, walked by a power user who reads history: a tag given a property is a kind of their own (#book
// with an Author); typing "@Middlemarch" in a note offers to make a page of any kind, and "New #book “Middlemarch”"
// makes it at once, linked; "Date it…" in a note's "More" menu takes "27 November 1871", and that day's page, in any
// year, lists it under "On this day", with the Journal's own words from a week and a year before; words that are no date are refused in plain words; "Scrapbook look" in the
// same menu tilts and tapes that one note's pictures, and "Plain look" puts them back. Frames under QA_SHOTS.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/kinds-dates.mjs
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1320, height: 820 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && h.screenshot({ path: `${shots}/kinds-${name}.png` })
const sel = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const toastText = () => h.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live]')].map((one) => one.textContent).join(' | '))
const answer = async (words) => {
  await h.waitForSelector('[data-ask] input', { timeout: 4000 })
  await h.evaluate(() => document.querySelector('[data-ask] input').select())
  await h.keyboard.type(words, { delay: 8 }); await h.keyboard.press('Enter'); await wait(500)
}
const more = async (line) => {
  await h.click('[data-open] [data-note-head] button[aria-label="More"]'); await wait(400)
  // "Scrapbook look" sits one step in, under "Look" (the menu's islands, 27 Nov).
  if (/look$/i.test(line)) { await h.getByRole('menuitem', { name: /^Look/ }).first().hover(); await wait(450) }
  await h.getByRole('menuitem', { name: new RegExp(`^${line}`) }).first().click(); await wait(400)
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await v('tags:fields:set', 'book', [{ key: 'author', label: 'Author', type: 'text' }])
  const id = await v('article:new')
  await v('item:save', id, { title: 'Reading list, Victorian', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Next up: ' }] }] } })
  await c.send('article', id); await wait(1400)

  // 1. "@" and a name no page has: a page of a kind, made now.
  await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
  await h.keyboard.type('@Middlemarch', { delay: 20 }); await wait(900)
  const rows = await h.evaluate(() => [...document.querySelectorAll('[data-note-side] button')].map((one) => one.textContent.trim()))
  check('"@Middlemarch" offers a page of each kind, your #book among them', rows.some((one) => /New note “Middlemarch”/.test(one)) && rows.some((one) => /New quote “Middlemarch”/.test(one)) && rows.some((one) => /New #book “Middlemarch”/.test(one)), JSON.stringify(rows))
  for (const name of ['light', 'dark']) { await c.look(name); await wait(200); await shot(`at-menu-${name}`) }
  await c.look('light')
  const picked = await h.evaluate(() => { const row = [...document.querySelectorAll('[data-note-side] button')].find((one) => /New #book “Middlemarch”/.test(one.textContent)); row?.click(); return !!row })
  await wait(1200)
  const link = await h.evaluate((sel) => { let found = null; document.querySelector(sel).editor.state.doc.descendants((node) => void (node.type.name === 'noteLink' && node.attrs.label === 'Middlemarch' && (found = { ...node.attrs }))); return found }, sel)
  check('"New #book “Middlemarch”" puts the link in and makes the page at once', picked && !!link?.id && /Made a #book page “Middlemarch”/.test(await toastText()), JSON.stringify({ link, toast: await toastText() }))
  const made = link?.id ? await h.evaluate((id) => window.api.captures.get(id), link.id) : null
  check('the page is tagged #book, so it carries the book’s Author', JSON.stringify(made?.body ?? '').includes('#book'), JSON.stringify(made?.body ?? null).slice(0, 200))

  // 2. "Date it…": words that are no date are refused; a day is kept, and shows on that day's page in any year.
  await more('Date it'); await answer('next spring-ish')
  check('words that are no date are refused, saying what can be read', /is not a date this can read/.test(await toastText()), await toastText())
  await more('Date it'); await answer('27 November 1871')
  check('"27 November 1871" is kept, and the notice says it shows on that day every year', /Dated 27 November 1871: it shows on that day's page every year/.test(await toastText()), await toastText())
  const year = new Date().getFullYear()
  await c.send('day', `${year}-11-27`); await wait(1500)
  const dated = await h.evaluate(() => [...document.querySelectorAll('[data-dated-this-day] [data-row]')].map((one) => one.textContent))
  check('the Day page for 27 November lists it under "On this day", with its year', dated.some((one) => /Reading list, Victorian/.test(one) && /27 November 1871/.test(one) && /years ago/.test(one)), JSON.stringify(dated))
  // A few words on last year's page for the same date come back beside this year's (the five-year journal).
  await c.send('day', `${year - 1}-11-27`); await wait(1500)
  await h.locator('.ProseMirror').first().click(); await h.keyboard.type('Snow on the canal, first of the year.'); await wait(2500)
  // And a week before, two lines (the owner, 5 Dec: "see previous journal day logs"): "On this day" shows its first two.
  await c.send('day', `${year}-11-20`); await wait(1500)
  await h.locator('.ProseMirror').first().click(); await h.keyboard.type('Finished Middlemarch at last.'); await h.keyboard.press('Enter'); await h.keyboard.type('Dorothea deserved better.'); await h.keyboard.press('Enter'); await h.keyboard.type('A third line, never shown.'); await wait(2500)
  await c.send('day', `${year}-11-27`); await wait(1500)
  const pages = await h.evaluate(() => [...document.querySelectorAll('[data-dated-this-day] [data-on-this-day]')].map((one) => ({ id: one.getAttribute('data-on-this-day'), words: one.textContent })))
  const lastYear = pages.find((one) => one.id === `${year - 1}-11-27`)
  const lastWeek = pages.find((one) => one.id === `${year}-11-20`)
  check('"On this day": last year\'s page in its own words, under "A year ago · 27 Nov"', !!lastYear && /^A year ago · 27 Nov \d{4}/.test(lastYear.words) && /Snow on the canal/.test(lastYear.words), JSON.stringify(pages))
  check('…and a week ago, its first two lines only, the newest first', !!lastWeek && /^A week ago/.test(lastWeek.words) && /Middlemarch at last/.test(lastWeek.words) && /Dorothea/.test(lastWeek.words) && !/third line/.test(lastWeek.words) && pages[0]?.id === lastWeek.id, JSON.stringify(pages))
  for (const name of ['light', 'dark']) { await c.look(name); await h.evaluate(() => document.querySelector('[data-dated-this-day]')?.scrollIntoView({ block: 'center' })); await wait(300); await shot(`dated-${name}`) }
  await c.look('light')
  // A click opens that day's page, its words there to go on with.
  await h.locator(`[data-on-this-day="${year - 1}-11-27"]`).click(); await wait(1500)
  check('a click on last year\'s words opens that day\'s page', /Snow on the canal/.test(await h.locator('.ProseMirror').first().textContent().catch(() => '')))
  await c.send('day', `${year}-11-28`); await wait(1200)
  const after = await h.evaluate(() => document.querySelector('[data-dated-this-day]')?.textContent ?? '')
  check('the day after lists neither the dated note nor last year\'s page', !/Reading list, Victorian|Snow on the canal/.test(after), after.slice(0, 200))

  // 3. Scrapbook look, on one note only, and back.
  const gem = await h.evaluate(() => window.api.haligtree('items', 'nugget').then((all) => all.find((one) => one.thumb || one.picture)?.id ?? all[0]?.id))
  await c.send('nugget', gem); await wait(1500)
  await more('Scrapbook look'); await wait(500)
  check('"Scrapbook look" marks this note’s page', await h.locator('[data-open][data-scrapbook]').count() === 1, await toastText())
  for (const name of ['light', 'dark']) { await c.look(name); await wait(300); await shot(`scrapbook-${name}`) }
  await c.look('light')
  await c.send('article', id); await wait(1300)
  check('another note keeps the plain look', !(await h.locator('[data-open][data-scrapbook]').count()))
  await c.send('nugget', gem); await wait(1300)
  await more('Plain look'); await wait(500)
  check('"Plain look" puts it back', !(await h.locator('[data-open][data-scrapbook]').count()))

  check('no page errors', !errors.filter((one) => !/ResizeObserver/.test(one)).length, errors.join(' | '))
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
