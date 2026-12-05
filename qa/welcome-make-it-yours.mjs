// Make it yours, the welcome's setup run after the book is named (welcome.tsx YoursChapter, welcome-yours.tsx).
// Two first-timers on fresh books:
//   1. picks Dark on the dial, a green accent, no grain, the sidebar on the right; on Covers clicks “Lightsaber” by
//      mistake, then “Skip this step”, which puts the usual back; sees the book set that way on “Your book is ready”,
//      opens the book, and the book is set that way: the dark theme, a green book, no grain, bars a plain line.
//   2. skips every step and gets the usual: Paper, the theme's own accent, grain on, Painted covers, torn edges,
//      a plain line, the sidebar on the left, inset, every place in it (“Haligtree”).
// The sidebar's three choices are Settings' own tiles (settings-show.tsx): sidebarLook, sidebarSide, sidebarOnWindow.
//   qa/run-one.sh out-gate welcome-make-it-yours [QA_SHOTS=/some/folder]
import { cpSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

delete process.env.QA_ARGS
process.env.HALIGTREE_QA_CALENDAR = '[]'
const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
// The second person's book: a copy of the same untouched folder, taken before the first run changes it.
const second = `${process.env.QA_DATA}.second`
if (process.env.QA_DATA) cpSync(process.env.QA_DATA, second, { recursive: true })

const MAKE_IT_YOURS = '8'
const tag = (h) => h.evaluate(() => document.querySelector('.mf-welcome [data-step-tag]')?.textContent ?? '')
const settings = (h) => h.evaluate(() => window.api.haligtree('settings'))
const shelf = (h) => h.evaluate(() => window.api.haligtree('books:list'))
const shot = (h, name) => SHOTS && h.screenshot({ type: 'jpeg', quality: 82, scale: 'css', path: join(SHOTS, `yours-${name}.jpg`) })

/** Past the intro, to Make it yours by its mark; the dial's own demo settled, or (`playing`) left playing. */
async function toYours(h, playing = false) {
  await h.waitForSelector('[data-intro]', { timeout: 10000 })
  await h.keyboard.press('Enter')
  await h.waitForSelector(`[data-mark-to="${MAKE_IT_YOURS}"]`, { timeout: 8000 })
  await h.waitForTimeout(900)
  await h.click(`[data-mark-to="${MAKE_IT_YOURS}"]`)
  await h.waitForSelector('[role="slider"][aria-label="Theme"]', { timeout: 6000 })
  if (playing) return
  await h.waitForTimeout(900)
  await h.keyboard.press('x')
  await h.waitForSelector('.mf-welcome [data-reel="done"]', { timeout: 8000 })
  await h.waitForTimeout(300)
}

/** Out of the welcome into the book: “Skip the welcome” goes to its last page, Return opens the book. */
async function openBook(h) {
  await h.click('footer [data-skip]')
  await h.waitForTimeout(900)
  await h.keyboard.press('Enter')
  await h.waitForFunction(() => !document.querySelector('.mf-welcome'), null, { timeout: 15000 }).catch(() => null)
}

// --- 1. picks a few, skips the rest -------------------------------------------------
{
  const c = await sandbox({ width: 1280, height: 800, seeded: false })
  const { h, close } = c
  try {
    // On keys, straight away: the dial's demo is still turning, and the first ↓ both stops it and turns the dial.
    await toYours(h, true)
    check('Make it yours opens on its first of five pages, the dial', /1 of 5/.test(await tag(h)), await tag(h))
    await h.keyboard.press('ArrowDown')
    await h.waitForTimeout(300)
    // Settled, and the call to turn it already gone: the ↓ counted as your turn, not as a key that only stopped the demo.
    const after = await h.evaluate(() => [document.querySelector('.mf-welcome [data-reel]')?.getAttribute('data-reel'), document.querySelector('[data-dial-ask]')?.getAttribute('data-dial-ask')].join(' '))
    check('the first ↓, mid-demo, stops the demo and turns the dial at once', after === 'done off', after)
    for (let i = 0; i < 16 && (await h.getAttribute('[role="slider"][aria-label="Theme"]', 'aria-valuetext')) !== 'Dark'; i++) {
      await h.keyboard.press('ArrowDown')
      await h.waitForTimeout(250)
    }
    // The dial keeps the one at its top once it rests.
    await h.waitForTimeout(900)
    check('↓ turns the dial to Dark', (await h.getAttribute('[role="slider"][aria-label="Theme"]', 'aria-valuetext')) === 'Dark')
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-yours-step="1"]', { timeout: 4000 }).catch(() => null)
    check('Return goes on to Your colour, and the dial\'s Dark is kept', /2 of 5/.test(await tag(h)) && (await h.evaluate(() => localStorage.getItem('theme'))) === 'dark', `${await tag(h)}, theme ${await h.evaluate(() => localStorage.getItem('theme'))}`)
    check('the usual is already picked: the theme\'s own accent, grain on', (await h.getAttribute('[data-accent="own"]', 'aria-checked')) === 'true' && (await h.getAttribute('[data-choice="grain"]', 'aria-checked')) === 'true')
    await h.click('[data-accent="green"]')
    await h.click('[data-choice="clean"]')
    await h.waitForTimeout(600)
    check('green and Clean change the book beside it at once: no grain on its frame', (await h.getAttribute('[data-book-mini]', 'data-mini-grain')) === 'off')
    check('the book is green, as Settings\' own Accent would leave it', (await shelf(h)).books.find((one) => one.current)?.color === 'green')
    await shot(h, '1-colour')
    await h.keyboard.press('ArrowRight')
    await h.waitForSelector('[data-yours-step="2"]', { timeout: 4000 }).catch(() => null)
    check('→ goes on to Your sidebar', /3 of 5/.test(await tag(h)), await tag(h))
    await h.click('[data-choice="right"]')
    await h.waitForTimeout(600)
    check('Right moves the little book\'s sidebar to the right', (await h.getAttribute('[data-book-mini]', 'data-mini-side')) === 'right')
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-yours-step="3"]', { timeout: 4000 }).catch(() => null)
    check('Return goes on to Your covers', /4 of 5/.test(await tag(h)), await tag(h))
    // The wrong one, by mistake: then the way past the step puts the usual back.
    await h.click('[data-choice="saber"]')
    await h.waitForTimeout(400)
    check('a click on Lightsaber is kept at once', (await settings(h)).progressBars === 'saber')
    const skipAt = await h.locator('[data-skip-step]').boundingBox()
    await h.click('[data-skip-step]')
    await h.waitForSelector('[data-yours-step="ready"]', { timeout: 4000 }).catch(() => null)
    check('“Skip this step” goes on to Your book is ready, and the bars are a plain line again', /5 of 5/.test(await tag(h)) && (await settings(h)).progressBars === 'line', `${await tag(h)}, ${(await settings(h)).progressBars}`)
    check('“Skip this step” stood where “Skip the welcome” stands: beside Back and the marks', !!skipAt && skipAt.x < 640)
    check('the last page shows the book whole, as chosen: right side, no grain', (await h.getAttribute('[data-book-mini]', 'data-mini-side')) === 'right' && (await h.getAttribute('[data-book-mini]', 'data-mini-grain')) === 'off')
    await shot(h, '1-ready')
    await h.keyboard.press('ArrowLeft')
    await h.waitForTimeout(700)
    check('← comes back a page within Make it yours', /4 of 5/.test(await tag(h)), await tag(h))
    await h.keyboard.press('Enter')
    await h.waitForTimeout(700)
    await openBook(h)
    check('the welcome is over', !(await h.evaluate(() => !!document.querySelector('.mf-welcome'))))
    const now = await settings(h)
    check('the book opens dark', (await h.evaluate(() => localStorage.getItem('theme'))) === 'dark')
    check('in green', (await shelf(h)).books.find((one) => one.current)?.color === 'green')
    check('with no grain on its frame', now.frameGrain === false && !(await h.evaluate(() => document.querySelector('[data-frame-grain]'))))
    check('and the rest as usual: Painted covers, torn, a plain line', now.coverStyle === 'painted' && now.coverTorn !== false && now.progressBars === 'line')
    check('the sidebar on the right, as Settings\' “Sidebar side” would leave it; still inset, every place in it', now.sidebarSide === 'right' && now.sidebarOnWindow !== false && (now.sidebarLook ?? 'haligtree') === 'haligtree')
  } finally {
    await close()
  }
}

// --- 2. skips every step ------------------------------------------------------------
{
  process.env.QA_DATA = second
  const c = await sandbox({ width: 1280, height: 800, seeded: false })
  const { h, close } = c
  try {
    await toYours(h)
    for (let i = 0; i < 4; i++) {
      await h.click('[data-skip-step]')
      await h.waitForTimeout(700)
    }
    check('four skips reach Your book is ready', /5 of 5/.test(await tag(h)), await tag(h))
    check('no “Skip this step” on the last page, only the way out of the welcome', (await h.locator('[data-skip-step]').count()) === 0 && (await h.locator('footer [data-skip]').count()) === 1)
    await openBook(h)
    const now = await settings(h)
    check('Paper, as usual', (await h.evaluate(() => localStorage.getItem('theme') ?? 'paper')) === 'paper')
    check('the theme\'s own accent', ((await shelf(h)).books.find((one) => one.current)?.color ?? null) === null)
    check('grain on, Painted covers, torn edges, a plain line', now.frameGrain !== false && now.coverStyle === 'painted' && now.coverTorn !== false && now.progressBars === 'line')
    check('the sidebar left and inset, every place in it', (now.sidebarSide ?? 'left') === 'left' && now.sidebarOnWindow !== false && (now.sidebarLook ?? 'haligtree') === 'haligtree')
  } finally {
    await close()
    rmSync(second, { recursive: true, force: true })
  }
}
done()
