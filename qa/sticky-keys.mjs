// The stickies' keys from anywhere land at once, while the menu bar's items still glide:
// ⌃⌥⌘N brings them out with no fade or drop, ⌃⌥⌘T tidies them with no glide, ⌃⌥⌘H
// folds every open card into its tab (and opens them again) with no motion. Clicked, a tab's card slides out whole
// from behind the stack's side: sampled each frame, it starts behind the stack, only comes in, and never grows.
//
//   npx electron-vite build --outDir out-h
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=$PWD/out-h/main/index.js HALIGTREE_QA_AWAY=1 node qa/sticky-keys.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL = '1'

const { check, done } = checks()
const s = await sandbox({ width: 1200, height: 820 })
const { h, v, electron, errors, close } = s
const stickies = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /[?&]view=sticky/.test(w.webContents.getURL()) && !w.isDestroyed())
  .map((w) => ({ id: w.id, url: w.webContents.getURL(), shown: w.isVisible(), ...w.getBounds() })))
const press = (chord) => electron.evaluate((_, chord) => globalThis.haligtreeChords.get(chord)(), chord)
const choose = (label) => electron.evaluate((_, label) => globalThis.trayBuilt.items.flatMap((one) => [one, ...(one.submenu?.items ?? [])]).find((one) => one.label === label)?.click(), label)
// Every setPosition and setOpacity a sticky's window is given, with its time.
await electron.evaluate(({ BrowserWindow }) => {
  globalThis.qaTrace = []
  const proto = BrowserWindow.prototype
  for (const name of ['setPosition', 'setOpacity']) {
    const was = proto[name]
    proto[name] = function (...args) { if (/view=sticky/.test(this.webContents.getURL())) globalThis.qaTrace.push({ id: this.id, name, args, t: performance.now() }); return was.apply(this, args) }
  }
})
const since = () => electron.evaluate(() => performance.now())
const trace = (name, from) => electron.evaluate((_, [name, from]) => globalThis.qaTrace.filter((one) => one.name === name && one.t >= from), [name, from])
const between = (list) => list.filter((one) => one.args[0] > 0.01 && one.args[0] < 0.99).length
try {
  const captures = await h.evaluate(() => window.api.captures.list?.() ?? [])
  for (const one of captures.filter((one) => one?.id).slice(0, 3)) await h.evaluate((id) => window.api.stick('capture', id, true), one.id)
  await h.waitForTimeout(2500)
  check('three stickies out', (await stickies()).filter((one) => one.shown).length >= 3)

  // ⌃⌥⌘N away and back: out at once, no fade between.
  await press('⌃⌥⌘N')
  await h.waitForTimeout(400)
  check('⌃⌥⌘N puts them away', (await stickies()).every((one) => !one.shown))
  let t = await since()
  await press('⌃⌥⌘N')
  await h.waitForTimeout(600)
  check('⌃⌥⌘N brings them out at once: no fade', (await stickies()).every((one) => one.shown) && between(await trace('setOpacity', t)) === 0, between(await trace('setOpacity', t)))
  // The menu bar's tick still fades them in, as a pointer's choice may.
  await choose('Show sticky notes')
  await h.waitForTimeout(400)
  t = await since()
  await choose('Show sticky notes')
  await h.waitForTimeout(600)
  check('the menu bar brings them out with a fade', between(await trace('setOpacity', t)) > 2, between(await trace('setOpacity', t)))

  // ⌃⌥⌘T: each lands in one step.
  t = await since()
  await press('⌃⌥⌘T')
  await h.waitForTimeout(600)
  const steps = await trace('setPosition', t)
  const per = Object.values(Object.groupBy(steps, (one) => one.id)).map((list) => list.length)
  check('⌃⌥⌘T tidies at once: each sticky moved in one step', per.length >= 3 && per.every((n) => n === 1), JSON.stringify(per))

  // ⌃⌥⌘H: pills at once, sampled each frame in a pill's page.
  const sample = (page, pick) => page.evaluate((pick) => new Promise((resolve) => {
    const seen = []
    const at = performance.now()
    const tick = () => {
      const one = document.querySelector(pick)
      seen.push(one ? getComputedStyle(one).transform : 'gone')
      if (performance.now() - at < 400) requestAnimationFrame(tick)
      else resolve(seen)
    }
    tick()
  }), pick)
  const pages = (await stickies()).map((one) => electron.windows().find((w) => w.url() === one.url))
  const watch = sample(pages[0], 'body')
  const watchTab = pages[0].evaluate(() => new Promise((resolve) => {
    const seen = []
    const at = performance.now()
    const tick = () => {
      const one = document.querySelector('[data-desk-pill]')
      if (one) seen.push(getComputedStyle(one).transform)
      if (performance.now() - at < 600) requestAnimationFrame(tick)
      else resolve(seen)
    }
    tick()
  }))
  // The first card is clicked open below and pinned beside the stack, where it opened: its place is kept from then on.
  const firstUrl = pages[0].url()
  const placesBefore = (await stickies()).filter((one) => one.url !== firstUrl).map((one) => `${one.id}:${one.x},${one.y},${one.width},${one.height}`).sort().join(' ')
  await press('⌃⌥⌘H')
  const tabFrames = await watchTab
  await watch
  const folded = async () => Promise.all(pages.map((page) => page.evaluate(() => document.querySelector('[data-desk-pill]')?.getAttribute('data-desk-pill') ?? null)))
  check('⌃⌥⌘H folds every card into its tab', (await folded()).every((one) => one === 'folded' || one === 'more'), JSON.stringify(await folded()))
  // Its tab stands as a strip at once (or out, the pointer near): one place through every frame, no slide.
  check('⌃⌥⌘H: each tab is there at once, no slide', tabFrames.length > 3 && new Set(tabFrames).size === 1, JSON.stringify([...new Set(tabFrames)].slice(0, 4)))

  // Clicked (its tab's own call), the card slides out whole from behind the stack's side, never growing (desk-pill.tsx):
  // its root's sideways shift read each frame, from the card's width or so down to where it lands.
  await h.waitForTimeout(500)
  const body = pages[0].evaluate(() => new Promise((resolve) => {
    const seen = []
    const at = performance.now()
    const tick = () => {
      const root = document.getElementById('root')
      const m = (root?.style.transform ?? '').match(/translateX\((-?[\d.]+)px\)/)
      seen.push({ x: m ? Math.abs(Number(m[1])) : 0, w: root ? root.getBoundingClientRect().width : 0 })
      if (performance.now() - at < 600) requestAnimationFrame(tick)
      else resolve(seen)
    }
    tick()
  }))
  await pages[0].evaluate(() => window.api.pinSticky(true))
  const frames = await body
  const shifts = frames.map((one) => one.x)
  const far = Math.max(...shifts)
  const fromPeak = shifts.slice(shifts.indexOf(far))
  const landAt = fromPeak.findIndex((x) => x < 2)
  const descent = landAt < 0 ? fromPeak : fromPeak.slice(0, landAt + 1)
  check('clicked, the card starts behind the stack: more than 100 points from where it lands', far > 100, `${far} ${JSON.stringify(shifts.slice(0, 12).map(Math.round))}`)
  check('the slide only comes in (a spring’s small give aside), and lands at 0', descent.length > 1 && descent.every((x, i, all) => i === 0 || x <= all[i - 1] + 12) && descent.at(-1) < 2, JSON.stringify(shifts.map(Math.round)))
  const widths = new Set(frames.filter((one) => one.x > 0).map((one) => Math.round(one.w)))
  check('the card never grows: one width all the way out', widths.size <= 1, JSON.stringify([...widths]))
  // Grown, it stays open however long the pointer is away (25 Nov: it used to fold back, or open on its own).
  await h.waitForTimeout(1500)
  const stays = await pages[0].evaluate(() => document.querySelector('[data-desk-pill]')?.getAttribute('data-desk-pill') ?? null)
  check('clicked open, it is still open 1.5 seconds on, pinned (no pill left)', stays === null, String(stays))
  // Folded again by its page's own call, so ⌃⌥⌘H below opens every card it folded.
  await pages[0].evaluate(() => window.api.pinSticky(false))
  await h.waitForTimeout(900)

  // ⌃⌥⌘H again: back out at once. A stack pill that was already pill-sized may stay folded; every open card is open.
  const back = sample(pages[0], '#root')
  await press('⌃⌥⌘H')
  const backFrames = await back
  const placesAfter = (await stickies()).filter((one) => one.url !== firstUrl).map((one) => `${one.id}:${one.x},${one.y},${one.width},${one.height}`).sort().join(' ')
  check('⌃⌥⌘H again: each card not clicked open is back exactly where it was', placesAfter === placesBefore, `${placesBefore} | ${placesAfter}`)
  const opened = await Promise.all((await stickies()).filter((one) => one.shown).map(async (one) => {
    const page = electron.windows().find((w) => w.url() === one.url)
    const attr = page ? await page.evaluate(() => document.querySelector('[data-desk-pill]')?.getAttribute('data-desk-pill') ?? null) : 'gone'
    return { w: one.width, attr }
  }))
  check('⌃⌥⌘H opens the cards it folded, no slide', opened.every((one) => one.w <= 40 || one.attr === null || one.attr === 'open') && backFrames.every((one) => one === 'none' || one === 'matrix(1, 0, 0, 1, 0, 0)'), JSON.stringify({ opened, frames: [...new Set(backFrames)].slice(0, 4) }))

  // Motion off: the card's growth out of its pill is gone too.
  await press('⌃⌥⌘H')
  await h.waitForTimeout(1200)
  await v('settings:set', { motion: false })
  await h.waitForTimeout(300)
  const still = sample(pages[0], '#root')
  await pages[0].evaluate(() => window.api.pinSticky(true))
  const stillFrames = await still
  check('Motion off: out of its pill with no motion', stillFrames.every((one) => one === 'none' || one === 'matrix(1, 0, 0, 1, 0, 0)'), JSON.stringify([...new Set(stillFrames)].slice(0, 4)))
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (e) {
  check('ran to the end', false, e.message)
} finally {
  await close()
  done()
}
