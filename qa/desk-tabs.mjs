// An everyday person with a few sticky notes folded at the screen's edge, as the reference's stickies are (work-waiting
// 81, the video in ~/Documents/haligtree): at rest each is a thin strip of its colour; the pointer near the stack
// slides them out into upright tabs with their names set sideways; a tab clicked opens its card beside the stack; the
// "+" under the last tab makes a new note that comes out toward the middle; a note's foot changes its colour, marks
// it complete (into the Archive, with "Bring it back") and deletes it (into the Bin, with "Bring it back").
// The pointer near the stack is stood in by globalThis.haligtreeStackNear: every window is parked off screen.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/desk-tabs.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const stickies = () => electron.windows().filter((w) => w.url().includes('view=sticky'))
const byNote = (id) => stickies().find((w) => w.url().includes(`id=${id}`))
const tabState = (w) => w.evaluate(() => document.querySelector('[data-desk-pill]:not([data-desk-pill="plus"])')?.getAttribute('data-stack-near') ?? null)
const near = (on) => electron.evaluate((_e, on) => globalThis.haligtreeStackNear(on), on)
const body = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const groceries = await h.evaluate((b) => window.api.captures.create({ title: 'Groceries', body: b }), body('apples, ginger'))
  const office = await h.evaluate((b) => window.api.captures.create({ title: 'Office', body: b }), body('tickets'))
  for (const id of [groceries, office]) await h.evaluate((id) => window.api.stick('capture', id, true), id)
  await wait(2500)

  // The foot, on a note open on the desk.
  const card = byNote(groceries)
  await card.hover('.mf-card'); await wait(300)
  await card.click('[data-sticky-swatch="sage"]'); await wait(500)
  check('a swatch on the foot colours the note at once', await card.evaluate(() => document.documentElement.hasAttribute('data-tint')))

  // Folded: strips at rest.
  for (const id of [groceries, office]) await h.evaluate((id) => window.api.deskPill(`capture:${id}`, true), id)
  await wait(1500)
  await near(false); await wait(600)
  check('folded, each note is a strip at the edge', (await tabState(byNote(groceries))) === 'strip' && (await tabState(byNote(office))) === 'strip')
  await near(true); await wait(600)
  check('the pointer near the stack brings every tab out', (await tabState(byNote(groceries))) === 'out' && (await tabState(byNote(office))) === 'out')
  const sideways = await byNote(office).evaluate(() => getComputedStyle(document.querySelector('[data-pill-words]')).writingMode)
  check('a tab names its note sideways', sideways === 'vertical-rl', sideways)
  const tab = await byNote(office).evaluate(() => { const r = document.querySelector('[data-desk-pill]').getBoundingClientRect(); return { w: r.width, h: r.height } })
  check('a tab stands upright', tab.h > tab.w * 2, JSON.stringify(tab))

  // The "+" under the last tab: a new note on the desktop.
  const before = stickies().length
  let pressed = false
  for (const w of stickies()) if (await w.evaluate(() => !!document.querySelector('[data-stack-plus]'))) { await w.click('[data-stack-plus]'); pressed = true; break }
  await wait(2000)
  check('the "+" under the stack makes a new note on the desktop', pressed && stickies().length === before + 1)

  // A tab clicked opens its card beside the stack.
  await near(true); await wait(400)
  await byNote(office).click('[data-desk-pill]'); await wait(1200)
  check('a tab clicked opens its card', (await byNote(office).evaluate(() => document.querySelector('[data-desk-pill]')?.getAttribute('data-desk-pill'))) !== 'folded')

  // Mark complete and Delete, from the foot.
  const open = byNote(office)
  await open.hover('.mf-card'); await wait(300)
  await open.click('[data-sticky-complete]'); await wait(800)
  check('“Mark complete” says it is kept in the Archive, with “Bring it back”', /Marked complete/.test(await open.innerText('[data-peel]')))
  await open.getByRole('button', { name: 'Bring it back' }).click(); await wait(800)
  check('“Bring it back” takes it out of the Archive', !/Marked complete/.test(await open.innerText('[data-peel]').catch(() => '')))
  await open.hover('.mf-card'); await wait(300)
  await open.click('[data-sticky-bin]'); await wait(800)
  check('“Delete” sends it to the Bin, with “Bring it back”', /went to the Bin/.test(await open.innerText('[data-peel]')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close()
}
done()
