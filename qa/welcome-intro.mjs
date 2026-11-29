// The welcome's intro on a first run, played the plain way (a test run: no scene over the screen), in the welcome's
// own window in the middle of the screen; as Arc's, the gradient
// blooming from the page's colour first and then the title card's words, no
// mark, before the first words, and gone after; "Sound on" and "Skip intro" there
// from the first frame, Skip intro landing on the settled first screen; and
// "Open my book" turning the welcome over onto Home with no frame of neither,
// Home saying when the book was opened.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-a/main/index.js HALIGTREE_QA_AWAY=1 node qa/welcome-intro.mjs [shots folder] [light|dark]
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { checks, welcomeHasLeaves } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

delete process.env.QA_ARGS
const SHOTS = process.argv[2] ?? ''
const THEME = process.argv[3] ?? 'light'
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900, seeded: false })
const { h, errors, close, electron } = c
const shot = (name) => SHOTS && h.screenshot({ type: 'jpeg', quality: 82, scale: 'css', path: join(SHOTS, `intro-${THEME}-${name}.jpg`) })
const asked = () => electron.evaluate(({ BrowserWindow, screen }) => {
  const win = BrowserWindow.getAllWindows().find((w) => /view=home/.test(w.webContents.getURL()))
  return { bounds: win?.qaBounds ?? null, seen: win?.qaBoundsSeen ?? [], screen: screen.getPrimaryDisplay().bounds }
})
const seen = (selector) => h.evaluate((selector) => [...document.querySelectorAll(selector)].some((el) => Number(getComputedStyle(el).opacity) > 0.05), selector)
// The page notes when the arrival first comes (its controls), so the times below are from the arrival itself.
await c.electron.context().addInitScript(() => {
  new MutationObserver((_, watch) => {
    if (document.querySelector('[data-intro]')) (window.qaMistAt = performance.now()), watch.disconnect()
  }).observe(document, { childList: true, subtree: true })
})
const sinceMist = () => h.evaluate(() => Math.round(performance.now() - window.qaMistAt))
try {
  await c.theme(THEME)
  await h.waitForSelector('[data-intro]', { timeout: 8000 })
  const first = await asked()
  check('a first run\'s welcome plays in a window in the middle of the screen, never over all of it', !first.seen.some((one) => one.width === first.screen.width && one.height === first.screen.height), JSON.stringify(first.seen.slice(0, 4)))
  check('the sound button is there from the first frame', await h.locator('[data-intro-sound]').isVisible())
  check('Skip intro, with its key, is there from the first frame', /Skip intro/.test(await h.locator('[data-skip-intro]').innerText()) && (await h.locator('[data-skip-intro] kbd').count()) === 1)
  // The title card, before any of the first words: its words only once the gradient has bloomed.
  let card = 0
  let wordsWithCard = false
  let frame = 0
  let title = ''
  let looks = 0
  let mark = null
  let bloomAt = 0
  let earlyWords = false
  let nameAt = 0
  let lineAt = 0
  const opacity = (selector) => h.evaluate((selector) => { const el = document.querySelector(selector); return el ? Number(getComputedStyle(el).opacity) : 0 }, selector)
  for (let t = await sinceMist(); t < 12800; t = await sinceMist()) {
    looks++
    title ||= await h.evaluate(() => document.querySelector('[data-title-card]')?.innerText ?? '')
    if (await seen('[data-title-card]')) card++
    if ((await h.locator('[data-thesis="line"]').count()) && (await seen('[data-title-card]'))) wordsWithCard = true
    const ready = await h.evaluate(() => document.querySelector('[data-title-card]')?.hasAttribute('data-ready') ?? false)
    if (ready) bloomAt ||= t
    else if ((await opacity('[data-title-card] h1')) > 0.05) earlyWords = true
    if (!nameAt && (await opacity('[data-title-card] h1')) > 0.95) nameAt = t
    if (!lineAt && (await opacity('[data-title-card] p')) > 0.95) lineAt = t
    if (SHOTS && t > [1500, 3900, 5300, 5800, 6300, 6700, 7100, 12000][frame]) await shot(`0${frame++}-card-${(t / 1000).toFixed(1)}s`)
    // The logo over the words, and the wordmark's weight.
    if (t > 9000 && !mark) mark = await h.evaluate(() => ({ drawn: document.querySelectorAll('[data-title-card] img[data-title-mark]').length, weight: Number(getComputedStyle(document.querySelector('[data-title-card] h1')).fontWeight) }))
    await h.waitForTimeout(200)
  }
  check('the title card shows in the mist, all the way to its lift', card === looks && looks > 5, `${card} of ${looks} looks`)
  check('it reads as a title page: Haligtree, a commonplace book kept by its owner', /Haligtree/.test(title) && /A commonplace book( kept by \S+)?/.test(title), title.replace(/\s+/g, ' '))
  check('the logo over the wordmark', mark?.drawn === 1, String(mark?.drawn))
  check('the wordmark is bold', (mark?.weight ?? 0) >= 600, String(mark?.weight))
  check('dark, then a small spark that holds, then a burst, whole in about seven seconds', bloomAt > 6200 && bloomAt < 8500, `${bloomAt}ms`)
  check('no words while it blooms', !earlyWords)
  check('then Haligtree, then the line under it', nameAt > bloomAt && lineAt > nameAt, `bloom ${bloomAt}ms, name ${nameAt}ms, line ${lineAt}ms`)
  const middle = await asked()
  check('the welcome plays in a window of its own in the middle of the screen, not over all of it', !!middle.bounds && middle.bounds.width < middle.screen.width && Math.abs(middle.bounds.x + middle.bounds.width / 2 - (middle.screen.x + middle.screen.width / 2)) <= 2, JSON.stringify(middle.bounds))
  await h.waitForSelector('[data-thesis="line"]', { timeout: 6000 })
  const waited = Date.now()
  const wordsAt = (await sinceMist()) - (Date.now() - waited)
  check('the first words come at about fifteen seconds, after the title card has told its story', wordsAt > 13500 && wordsAt < 17500, `${wordsAt}ms after the mist`)
  await h.waitForTimeout(600)
  check('the title card is gone once the words come', (await h.locator('[data-title-card]').count()) === 0 && !wordsWithCard)
  await h.waitForTimeout(900)
  check('the intro\'s controls go as the footer comes', !(await seen('[data-intro]')) && (await seen('footer')))

  // Again, and Skip intro straight away: the settled first screen.
  await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:welcome')))
  await h.waitForSelector('[data-skip-intro]', { timeout: 4000 })
  await h.waitForTimeout(400)
  const footerAt = await h.evaluate(() => document.querySelector('footer')?.getBoundingClientRect().top)
  const introAt = await h.evaluate(() => document.querySelector('[data-intro]')?.getBoundingClientRect().top)
  check('the intro\'s controls stand where the footer will', Math.abs(footerAt - introAt) < 1, `${introAt} ${footerAt}`)
  await h.click('[data-skip-intro]')
  await h.waitForTimeout(200)
  check('Skip intro: the title card goes', (await h.locator('[data-title-card]').count()) === 0)
  check('and the first screen is there', (await h.locator('[data-thesis="line"]').count()) === 1)
  check('Skip intro: mist chrome is gone at once', (await h.locator('[data-intro]').count()) === 0)
  check('Skip intro: no spark left over Why', (await h.locator('[data-intro-spark]').count()) === 0)
  check('Skip intro: grainient stays under Why', (await h.locator('[data-welcome-bg="grainient"]').count()) === 1)
  await h.waitForTimeout(700)
  if (SHOTS) (await h.waitForTimeout(2500), await shot('06-first-screen'))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(500)
  check('and settles whole', await h.evaluate(() => [...document.querySelectorAll('[data-thesis]')].length >= 6))
  const last = await asked()
  check('the window keeps the welcome\'s size while it plays, not the screen\'s', !!last.bounds && last.bounds.width < last.screen.width && last.bounds.height < last.screen.height, JSON.stringify(last.bounds))

  // The sound button: the app's Sounds setting, off and on again.
  await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:welcome')))
  await h.waitForSelector('[data-intro-sound]', { timeout: 4000 })
  await h.waitForTimeout(300)
  await h.click('[data-intro-sound]')
  await h.waitForTimeout(300)
  const off = await h.evaluate(() => window.api.settings?.() ?? null).catch(() => null)
  check('the sound button turns sounds off', (await h.locator('[data-intro-sound]').getAttribute('aria-pressed')) === 'false', JSON.stringify(off?.sounds))
  await h.click('[data-intro-sound]')
  await h.waitForTimeout(200)
  check('and on again', (await h.locator('[data-intro-sound]').getAttribute('aria-pressed')) === 'true')
  await h.evaluate(() => document.activeElement?.blur())
  await h.keyboard.press('Enter')
  await h.waitForTimeout(800)
  check('↵ in the arrival skips the intro', (await h.locator('[data-title-card]').count()) === 0 && (await h.locator('[data-thesis="line"]').count()) === 1)

  // Open my book: the welcome turns over onto Home, never a frame of neither.
  await h.click('footer [data-skip]')
  await h.waitForTimeout(1600)
  // Wind on the leaf bunch: the pointer coming fast at "Open my book" blows on it; held still, it calms.
  await h.waitForTimeout(2600)
  const door = await h.locator('footer button:has-text("Open my book")').boundingBox()
  const windNow = () => h.evaluate(() => window.haligtreeLure?.wind ?? -1)
  await h.mouse.move(40, 60)
  await h.waitForTimeout(500)
  const calmBefore = await windNow()
  let gale = 0
  let galePng = ''
  for (let i = 1; i <= 12; i++) {
    await h.mouse.move(40 + (door.x + door.width / 2 - 40) * (i / 12), 60 + (door.y + door.height / 2 - 60) * (i / 12))
    await h.waitForTimeout(30)
    gale = Math.max(gale, await windNow())
  }
  await h.waitForTimeout(150)
  if (SHOTS) galePng = await h.evaluate(() => document.querySelector('[data-welcome-leaves]')?.toDataURL('image/png') ?? '')
  gale = Math.max(gale, await windNow())
  await h.waitForTimeout(3000)
  const calmAfter = await windNow()
  // Leaves only with the paper background: the gradient has none to blow on.
  if (welcomeHasLeaves()) {
    check('the leaves are calm with the pointer away', calmBefore >= 0 && calmBefore < 0.05, String(calmBefore))
    check('the pointer coming fast at Open my book blows on them', gale > 0.3, String(gale))
    check('held still there, the wind dies down', calmAfter < 0.05, String(calmAfter))
  }
  if (SHOTS && galePng) writeFileSync(join(SHOTS, `last-wind-${THEME}.png`), Buffer.from(galePng.split(',')[1], 'base64'))
  // Every frame for 2.8s from the press, in the page: the welcome, Home, and the sidebar with its Inbox row.
  await h.evaluate(() => {
    window.qaFrames = []
    const start = performance.now()
    const look = () => {
      const welcome = document.querySelector('.mf-welcome')
      // Home, by the line every new book's Home shows: its plan block is empty after a month's first week (no "your month" line).
      const home = document.querySelector('[data-book-opened]')
      const side = document.querySelector('aside[data-chrome]')
      const inbox = document.querySelector('[data-tour="inbox"]')?.getBoundingClientRect()
      window.qaFrames.push({
        t: Math.round(performance.now() - start),
        welcome: welcome ? Number(getComputedStyle(welcome).opacity) : 0,
        // Home drawn: there, and no longer held undrawn under the welcome (main.css, data-welcoming).
        home: !!home && home.getBoundingClientRect().height > 0 && !document.documentElement.hasAttribute('data-welcoming'),
        side: side ? Number(getComputedStyle(side).opacity) : 0,
        inbox: inbox ? Math.round(inbox.top * 10) / 10 : null
      })
      if (performance.now() - start < 2800) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await h.click('footer button:has-text("Open my book")')
  for (let i = 0; i < 4; i++) (SHOTS && (await shot(`1${i}-book`)), await h.waitForTimeout(360))
  await h.waitForTimeout(3000 - 4 * 360)
  const frames = await h.evaluate(() => window.qaFrames)
  check('every frame shows the welcome or Home', frames.length > 60 && frames.every((one) => one.welcome > 0.5 || one.home), `${frames.length} frames; ${JSON.stringify(frames.filter((one) => !(one.welcome > 0.5 || one.home)).slice(0, 3))}`)
  // The sidebar comes in after the welcome goes: faint as Home first shows, risen whole by the end.
  const firstHome = frames.find((one) => one.home && one.welcome <= 0.5)
  const settled = frames[frames.length - 1]
  check('the sidebar is still coming in as the welcome goes', !!firstHome && (firstHome.side < 0.95 || firstHome.inbox - frames[frames.length - 1].inbox > 1), JSON.stringify(firstHome))
  check('and fades up to whole', settled.side > 0.99 && frames.some((one) => one.home && one.side > 0.05 && one.side < 0.95), `last ${settled.side}`)
  const tops = frames.filter((one) => one.home && one.inbox !== null).map((one) => one.inbox)
  check('its rows rise into place', tops.length > 10 && Math.max(...tops) - settled.inbox > 2 && tops.slice(-5).every((top) => Math.abs(top - settled.inbox) < 0.5), `inbox from ${Math.max(...tops)} to ${settled.inbox}`)
  // The tour's first stop, about four seconds after the press: beside Inbox, and not over "Your book, opened".
  await h.waitForSelector('[role="dialog"][aria-label="Where things are"]', { timeout: 6000 })
  await h.waitForTimeout(700)
  const stop = await h.evaluate(() => {
    const box = (el) => { const r = el?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null }
    const dialog = document.querySelector('[role="dialog"][aria-label="Where things are"]')
    return { card: box([...dialog.children].find((el) => el.querySelector('.font-heading'))), line: box(document.querySelector('[data-book-opened]')), inbox: box(document.querySelector('[data-tour="inbox"]')), title: dialog.querySelector('.font-heading')?.textContent }
  })
  await shot('15-tour')
  const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  check('the tour\'s first stop is Inbox', stop.title === 'Your Inbox', stop.title)
  check('its card is clear of "Your book, opened"', !!stop.card && !!stop.line && !overlaps(stop.card, stop.line), JSON.stringify(stop))
  check('and the Inbox row it points at has not moved', !!stop.inbox && Math.abs(stop.inbox.top - settled.inbox) < 0.5, `${settled.inbox} -> ${stop.inbox?.top}`)
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  check('then Home, with the welcome gone', (await h.locator('.mf-welcome').count()) === 0 && (await h.locator('[data-home-plan]').count()) > 0)
  const line = await h.evaluate(() => document.querySelector('[data-book-opened]')?.textContent ?? '')
  check('Home says when the book was opened', /Your book, opened/.test(line), line)
  // A new book's week, month and year have nothing in them: no empty digest at the top of Home and no dot on Home in
  // the sidebar, whatever day it is (a Sunday or a month's first week included).
  check('no empty digest on a new book, and no dot on Home', (await h.locator('[data-wrap-ticket]').count()) === 0 && (await h.locator('[data-side-dot="wrap"]').count()) === 0)
  await shot('20-home')
  check('no page errors', errors.length === 0, errors.join(' | '))
} finally {
  await close()
}
done()
