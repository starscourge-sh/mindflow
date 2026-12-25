// A first-timer's first Sunday: a brand-new book with one page in Writing ("Untitled") and nothing else (the user, 22 Nov).
// Home has no week's digest at its top and no dot on Home in the sidebar (a week of one page has nothing to tell);
// opening the week's digest anyway from ⌘K ("Your week’s digest") says it is their first week, in words and with no row of
// noughts; Writing shows the page loose at its top level with "New folder" in its head, never "nothing".
// Frames of each, light and dark, go to QA_SHOTS.
// It always runs on a brand-new book of its own: a folder it makes beside QA_DATA (inside the same .noindex folder),
// never the book QA_DATA holds, and without --sandbox, then deletes it. Given a seeded copy, the first run read two
// weeks of the sandbox's captures and told the full story.
//   QA_DATA=<any folder in your .noindex> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_SHOTS=/tmp/x node qa/first-week.mjs
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { checks, leaveWelcome } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS = ''
const fresh = mkdtempSync(join(process.env.QA_DATA ? dirname(process.env.QA_DATA) : tmpdir(), 'first-week-'))
process.env.QA_DATA = fresh
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const { check, done } = checks()
// A Sunday afternoon, the day a week's digest would arrive on Home, whatever day the probe runs.
const c = await sandbox({ width: 1180, height: 800, seeded: false, at: CALM_HOUR, weekday: 0 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
// Every step bounded: a missing element fails its check in seconds, never a 30 s wait each.
h.setDefaultTimeout(8000)
// Light and dark of the window as it is, each picture given 10 s; one that cannot be taken is said, not waited on.
const shot = async (name) => {
  if (!shots) return
  for (const look of ['light', 'dark']) {
    await c.look(look)
    await h.screenshot({ path: `${shots}/${name}-${look}.png`, timeout: 10000 }).then(() => console.log(`shot ${shots}/${name}-${look}.png`), (error) => console.log(`shot ${name}-${look} not taken: ${error.message.split('\n')[0]}`))
  }
  await c.look('light')
}
try {
  await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
  await v('settings:set', { sounds: false, hintRate: 0, comeBack: { captures: { on: false } }, quietStart: '00:00', quietEnd: '00:00', wrapOffer: true, wrapsSeen: [] })
  // One page made in Writing, as "New note" makes it, left untitled.
  await v('article:new')
  // What the book holds now, said in every check below: a new book is one note, kept in Writing, and nothing else.
  // Written down this week and kept this week are two questions, never added up: the one note is both.
  const week = await v('digest:week')
  const notes = await h.evaluate(() => window.api.captures.list())
  const captures = notes.length
  const inInbox = notes.filter((one) => one.status === 'open').length
  const counts = `book: ${captures} notes, ${inInbox} in the Inbox; this week: ${week.captures} added (${week.pages} in Writing), ${week.gems} gems, ${week.reviews} answered, ${week.tasksDone} finished`
  console.log(counts)
  check('the book is new: one note, kept in Writing, nothing in the Inbox, and the week says one note was added there', captures === 1 && inInbox === 0 && week.captures === 1 && week.pages === 1 && week.gems === 0 && week.reviews === 0 && week.tasksDone === 0, counts)
  // Review before a first card: the three ways in sit whole in their cards at a narrow and a wide window, and no year
  // of empty squares ("0 days, 0 cards, 0%") sits under them (the user, 22 Nov).
  // A brand-new book plays its intro and welcome over everything: skipped, as a person in a hurry would.
  await leaveWelcome(h)
  // One guide, in one place: Getting started is Home's, not the Journal's day too ("Getting started 0 of 6" on both, 13 Dec).
  await c.go('day'); await wait(1200)
  const onDay = await h.locator('[aria-label="Getting started"]:visible').count()
  await c.go('home'); await wait(1200)
  const onHome = await h.locator('[aria-label="Getting started"]:visible').count()
  check('Getting started is on Home and not again on the Journal\'s day', onHome >= 1 && onDay === 0, `Home ${onHome}, day ${onDay}`)
  // One page edge: its card stands on the same two edges as the day's card over it (8px in on each side until 22 Dec), and
  // the two links at its foot on one line.
  const stands = await h.evaluate(() => {
    const at = (one) => { const r = one?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.right)] : null }
    const card = [...document.querySelectorAll('[aria-label="Getting started"]')].find((one) => one.getBoundingClientRect().width)
    const words = (one) => { const range = document.createRange(); range.selectNodeContents(one); return Math.round(range.getBoundingClientRect().bottom * 10) / 10 }
    const links = [...(card?.lastElementChild?.querySelectorAll('button') ?? [])].map(words)
    return { today: at(document.querySelector('[data-brief-call]')), started: at(card), links }
  })
  check('…on the same left and right edge as the Today card, its two links on one line', !!stands.today && !!stands.started && stands.today.every((x, i) => Math.abs(x - stands.started[i]) <= 1) && new Set(stands.links).size === 1, JSON.stringify(stands))
  // The sticker hangs over its card's foot, its shadow with it: cut off flat 12px under the card (22 Dec).
  const seal = await h.evaluate(() => {
    const art = document.querySelector('[data-brief-go] svg')
    if (!art) return null
    let box = art.parentElement
    while (box && getComputedStyle(box).overflowY !== 'clip') box = box.parentElement
    if (!box) return { room: 999, needs: 0 }
    const [, down, soft] = getComputedStyle(art).filter.match(/(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/)?.slice(1).map(Number) ?? []
    return { room: Math.round(box.getBoundingClientRect().bottom + parseFloat(getComputedStyle(box).overflowClipMargin) - art.getBoundingClientRect().bottom), needs: down + soft * 2 }
  })
  check('the “Let’s go” sticker’s shadow is whole, not cut off under its card', !!seal && seal.needs > 0 && seal.room >= seal.needs, JSON.stringify(seal))
  // Nothing was updated on a first day: Home says nothing about "What's new" (13 Dec, shown to a first-timer).
  check('a first-timer\'s Home shows no "What\'s new"', (await h.locator('[data-whats-new-card]').count()) === 0)
  for (const width of [900, 1500]) {
    await c.size(width, 900); await c.go('review'); await wait(1200)
    const r = await h.evaluate(() => ({
      first: !!document.querySelector('[data-deck-first]'),
      out: [...document.querySelectorAll('[data-first-way]')].map((way) => [...way.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > way.getBoundingClientRect().right + 0.5).length),
      year: /reviews this year|of days studied/.test(document.querySelector('[data-deck-first]')?.textContent ?? ''),
      // With no card to study, no "Study now" leading nowhere (13 Dec frames).
      study: !!document.querySelector('[data-study-now]')
    }))
    await shot(`review-first-${width}`)
    check(`Review before a first card, ${width} wide: each way's example sits inside its card, no empty year and no "Study now"`, r.first && r.out.length === 3 && r.out.every((n) => n === 0) && !r.year && !r.study, JSON.stringify(r))
  }
  await c.go('home')
  // 1. Home on that Sunday: no digest at its top and no dot on Home, waited for as long as one takes to come (10 s).
  await h.locator('[data-wrap-ticket]').waitFor({ timeout: 10000 }).catch(() => {})
  const cover = (await h.locator('[data-wrap-ticket]').count()) ? (await h.locator('[data-wrap-ticket]').innerText()).replace(/\s+/g, ' ') : ''
  check('Home shows no digest for a week of one page, and no dot on Home', !cover && (await h.locator('[data-side-dot="wrap"]').count()) === 0, cover ? `cover: "${cover}" (${counts})` : counts)
  await shot('home-week')

  // 2. Opened anyway, from ⌘K: the page says what there is, as their first week, and nothing beside a week before it.
  // As a person does: ⌘K, the words, and ↵ once the row is the first one shown (waited for, at most 10 s).
  const openWeek = async () => {
    await h.keyboard.press('Meta+k')
    await h.locator('[cmdk-input], [role="dialog"] input').first().waitFor({ timeout: 10000 }).catch(() => {})
    await h.keyboard.type("Your week's digest", { delay: 15 })
    let first = ''
    for (let i = 0; i < 50 && !/Your week’s digest/.test(first); i++) { await wait(200); first = (await h.locator('[data-search-at]').first().innerText().catch(() => '')).trim() }
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-digest-page][data-whole]', { timeout: 12000 }).catch(() => { throw new Error(`the week's digest did not open from ⌘K, first row "${first.replace(/\s+/g, ' ')}"`) })
    await wait(1500)
    return h.evaluate(() => {
      const page = document.querySelector('[data-digest-page]')
      return { text: page.innerText, figures: Object.fromEntries([...page.querySelectorAll('[data-count]')].map((one) => [one.dataset.count, one.querySelector('[data-figure]')?.dataset.figure ?? ''])) }
    })
  }
  const begun = await openWeek()
  check('↵ opens the week’s digest, told as your first week', /Your first week/.test(begun.text), begun.text.slice(0, 300))
  check('…with the one note it holds, never called their own words while it is empty, no nought for the rest, and nothing beside a week before it', /You didn’t write on any day\. You added 1 note\./.test(begun.text) && !/your own words\./.test(begun.text) && !Object.values(begun.figures).includes('0') && !/the week before/.test(begun.text), `${JSON.stringify(begun.figures)} ${begun.text.slice(0, 420)}`)
  await shot('digest-first')
  await h.keyboard.press('Escape'); await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
  // The page named, as they come back to it, and the digest opened again: the words just written are in it.
  await c.go('articles'); await wait(1200)
  await h.locator('[data-page="articles"] button[data-row][data-type="capture"]').first().click(); await wait(1200)
  // Its first line is its name, as a person begins one: a note with no title of its own shows no title field.
  await h.locator('[data-open] .tiptap.ProseMirror').first().click(); await h.keyboard.type('What the sea took', { delay: 15 }); await h.keyboard.press('Enter'); await wait(1200)
  const written = await openWeek()
  check('the page named, the digest opened again counts the four words just written', written.figures['Words you wrote'] === '4', JSON.stringify(written.figures))
  await h.keyboard.press('Escape'); await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })

  // 3. Writing, with a page and no folder made: the page loose at its top level, never "nothing", never a
  // "Not in a folder" row; "New folder" in its head (one place, Writing, since 22 Nov).
  await c.go('articles')
  await wait(1200)
  const page = () => h.evaluate(() => document.querySelector('.\\@container\\/page')?.textContent ?? '')
  check('Writing shows the page at its top level', /Untitled|New note|New note/.test(await page()), (await page()).slice(0, 200))
  check('…no "Not in a folder" anywhere', !/Not in a folder/.test(await h.evaluate(() => document.body.textContent ?? '')))
  check('…"New folder" in its head, not the big empty page', (await h.locator('[data-folder-head] [data-folders-new-page]').count()) === 1 && (await h.locator('[data-empty]').count()) === 0)
  await shot('writing-top')
  // Home's guide says how a note comes back, and the key it names works where it takes you: its second step sent a
  // first-timer to the Inbox to press P, which the Inbox refuses ("Move it to Writing first", 22 Dec).
  await c.go('home'); await wait(1200)
  const step = h.locator('[aria-label="Getting started"] button', { hasText: 'Mark a note to remember' })
  await step.click(); await wait(1200)
  const told = await h.evaluate(() => ({ writing: !!document.querySelector('[data-page="articles"]'), said: [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' | ') }))
  await h.keyboard.press('j'); await wait(300); await h.keyboard.press('p'); await wait(1200)
  const kept = (await h.evaluate(() => window.api.captures.list())).filter((one) => one.rememberedAt).length
  await c.go('home'); await wait(1200)
  check('Getting started\'s “Mark a note to remember” opens Writing, says to press P, and P there ticks the step', told.writing && /press P/.test(told.said) && kept === 1 && await step.isDisabled(), JSON.stringify({ ...told, kept }))
  await shot('guide-remember')
  await c.go('articles'); await wait(1200)
  // Their first folder, and the one page moved into it: Writing holds a folder, so it is not empty (the owner's
  // screenshot, 20 Dec: under Writing's own folders, "Nothing here yet. Press ⌘. in any app to catch a thought").
  await h.locator('[data-folder-head] [data-folders-new-page]').click(); await wait(500)
  await h.keyboard.type('Ideas', { delay: 20 }); await h.keyboard.press('Enter'); await wait(700)
  await h.locator('[data-page="articles"] button[data-row][data-type="capture"]').first().click({ button: 'right' }); await wait(300)
  await h.locator('[role="menuitem"]', { hasText: /^Move to…/ }).last().click(); await wait(500)
  await h.locator('[data-folder-picker] [data-folder-pick]').first().click(); await wait(1200)
  const left = await h.evaluate(() => ({ folders: document.querySelectorAll('[data-page="articles"] [data-folder-name="Ideas"]').length, rows: document.querySelectorAll('[data-page="articles"] button[data-row][data-type="capture"]').length, cards: document.querySelectorAll('[data-page="articles"] [data-empty], [data-page="articles"] [data-example-line]').length }))
  check('its only page moved into a folder: Writing shows the folder, with no "Nothing here yet" or example under it', left.folders >= 1 && left.rows === 0 && left.cards === 0, JSON.stringify(left))
  const counted = await h.evaluate(() => document.querySelector('[data-page="articles"] [data-list-count]')?.textContent.trim())
  check('and the line over it still says what is there', counted === '1 folder', String(counted))
  await shot('writing-folder-only')
  // Home's “Pick your first #tag”: a #tag typed in a note is the step, however it got there. It only ticked for a tag
  // picked in the welcome, so a person with ten tags was still asked for their first (24 Dec).
  await h.locator('[data-page="articles"] [data-folder-name="Ideas"]').first().click(); await wait(900)
  await h.locator('button[data-row][data-type="capture"]:visible').first().click(); await wait(1200)
  await h.locator('[data-pane]:visible .ProseMirror').first().click()
  await h.keyboard.press('Meta+ArrowDown'); await h.keyboard.press('Enter'); await h.keyboard.type('For #allotment, in spring', { delay: 20 }); await wait(1500)
  await c.go('home'); await wait(1200)
  const tagStep = h.locator('[aria-label="Getting started"] button', { hasText: /first (#tag|tag)/ })
  check('Getting started\'s first #tag is ticked by a #tag typed in a note', (await tagStep.count()) === 0 || await tagStep.isDisabled(), (await h.evaluate(() => document.querySelector('[aria-label="Getting started"]')?.innerText ?? 'the guide is done')).slice(0, 300))
  // The note's words on its card, the tag still a word of its sentence: it read "For , in spring" (25 Dec).
  const said = await h.locator('[data-page="home"]').innerText()
  check('Home says the sentence with its tagged word in it', said.includes('For allotment, in spring') && !said.includes('For ,'), said.slice(0, 600))
  await shot('guide-tag')
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
  rmSync(fresh, { recursive: true, force: true })
}
done()
