// An everyday person with a few sticky notes folded at the screen's edge, as the reference's stickies are (work-waiting
// 81, the video in ~/Documents/haligtree): at rest each is a thin strip of its colour; the pointer near the stack
// slides them out into upright tabs with their names set sideways; a tab clicked slides its card out whole beside the
// stack, never growing (it took over qa/pill-grows.mjs's still-true checks); the
// "+" under the last tab makes a new note that comes out toward the middle; a note's foot changes its colour, marks
// it complete (into the Archive, with "Bring it back") and deletes it (into the Bin, with "Bring it back").
// The pointer near the stack is stood in by globalThis.haligtreeStackNear: every window is parked off screen.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/desk-tabs.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
// Each window keeps the place it was given as its own while it is really parked off screen, so where the card lands is
// read as the app placed it, never as the parked window's place past the screen's edge.
process.env.HALIGTREE_QA_VIRTUAL ??= '1'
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

  // A tab clicked: its card slides out whole from behind the stack's side, level with the tab, never growing (the
  // owner's 21 Nov rule, "don't like expansion includes width"), one surface (the tab hidden while its card is out),
  // and lands whole on the screen. Read every frame by the page's own clock. (These were qa/pill-grows.mjs's, for the
  // pill the tab replaced.)
  await near(true); await wait(400)
  const tabPage = byNote(office)
  const frames = tabPage.evaluate(() => new Promise((resolve) => {
    const seen = []
    const at = performance.now()
    const tick = () => {
      const root = document.getElementById('root')
      const tab = document.querySelector('[data-desk-pill]')
      const m = (root?.style.transform ?? '').match(/translateX\((-?[\d.]+)px\)/)
      const box = root?.getBoundingClientRect()
      seen.push({ open: document.documentElement.hasAttribute('data-pill-open'), x: m ? Math.abs(Number(m[1])) : 0, w: box ? Math.round(box.width) : 0, h: box ? Math.round(box.height) : 0, tab: tab ? getComputedStyle(tab).visibility : 'gone' })
      if (performance.now() - at < 700) requestAnimationFrame(tick)
      else resolve(seen)
    }
    requestAnimationFrame(tick)
  }))
  await tabPage.click('[data-desk-pill]')
  const out = (await frames).filter((one) => one.open)
  check('a tab clicked: its card slides out from behind the stack (more than 100 points to travel)', out.length > 3 && Math.max(...out.map((one) => one.x)) > 100, JSON.stringify(out.map((one) => Math.round(one.x))))
  check('it never grows: one width and height all the way out', new Set(out.map((one) => `${one.w}x${one.h}`)).size === 1, JSON.stringify([...new Set(out.map((one) => `${one.w}x${one.h}`))]))
  check('one surface: the tab is hidden while its card is out', out.every((one) => one.tab !== 'visible'), JSON.stringify([...new Set(out.map((one) => one.tab))]))
  await wait(900)
  check('out, it is pinned open (no tab left)', (await tabPage.evaluate(() => document.querySelector('[data-desk-pill]')?.getAttribute('data-desk-pill') ?? null)) === null)
  const whole = await electron.evaluate(({ BrowserWindow, screen }, id) => {
    const w = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes(`id=${id}`))
    if (!w) return null
    const b = w.getBounds()
    const area = screen.getDisplayMatching(b).workArea
    return { b, area, inside: b.x >= area.x && b.x + b.width <= area.x + area.width && b.y >= area.y }
  }, office)
  check('it stands whole on the screen, inside its work area', !!whole?.inside, JSON.stringify(whole))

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
