// The month's digest at rest (“Your month’s digest” in ⌘K), as an everyday reader leaves it open on a page and
// looks: the little gull on the foot's line keeps flying (its wings' turn changes over two seconds of rest), and a page's drawing goes on living once drawn (a layer of
// it moves). The same reader with the Mac's Reduce motion on opens it again: after the entrance nothing moves at all,
// the gull and every drawing hold, and no leaf drifts. Under test the music is never made: no audio context, no nodes
// (window.haligtreeWrapMusic), whatever the speaker in the foot says.
//   qa/run-one.sh out-x wrap-alive [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h } = c
const wait = (ms) => h.waitForTimeout(ms)
const open = async () => {
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type("Your month's digest", { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await pastArrival(h)
  // Looked at as a reader looks: the pointer over the window wakes it (lib/motion.ts watchAwake), never set by hand.
  await h.mouse.move(640, 760)
}
/** What moves at rest, read every 100 ms for two seconds: the gull's wings and body, and every living layer of the page showing. */
const watch = () => h.evaluate(async () => {
  const read = () => {
    const sheet = [...document.querySelectorAll('[data-wrap-sheet]')].at(-1)
    const gull = document.querySelector('[data-wrap-gull]')
    return {
      gull: gull ? [...gull.querySelectorAll('path')].map((one) => one.getAttribute('transform') ?? '').join('|') + gull.style.transform : null,
      drawing: sheet ? [...sheet.querySelectorAll('[data-wrap-live], [data-wrap-live-base], [data-wrap-leaf]')].map((one) => `${one.style.transform}/${one.style.opacity}`).join('|') : ''
    }
  }
  const seen = { gull: new Set(), drawing: new Set() }
  // The longest stretch the gull's wings and body stood exactly still, in readings 100 ms apart.
  let still = 0, run = 0, before = null
  for (let i = 0; i < 20; i++) {
    const now = read()
    run = now.gull === before ? run + 1 : 0
    still = Math.max(still, run)
    before = now.gull
    seen.gull.add(now.gull)
    seen.drawing.add(now.drawing)
    await new Promise((done) => setTimeout(done, 100))
  }
  const sheet = [...document.querySelectorAll('[data-wrap-sheet]')].at(-1)
  return { gull: seen.gull.size, still: still * 100, drawing: seen.drawing.size, living: sheet?.querySelector('[data-wrap-drawing]')?.getAttribute('data-wrap-drawing') ?? null, leaves: document.querySelectorAll('[data-wrap-leaf]').length }
})
/** Turned on with › until a page with a living drawing shows (lamp, sprig, horizon, hourglass); a click on the page turns nothing. */
const toLiving = async () => {
  for (let i = 0; i < 16; i++) {
    const kind = await h.evaluate(() => [...document.querySelectorAll('[data-wrap-sheet]')].at(-1)?.querySelector('[data-wrap-live-base]')?.closest('[data-wrap-drawing]')?.getAttribute('data-wrap-drawing') ?? null)
    if (kind) return kind
    await h.locator('button[aria-label="Next page"]').click({ force: true })
    await wait(1200)
  }
  return null
}

try {
  await open()
  const music = await h.evaluate(() => window.haligtreeWrapMusic?.())
  check('the music\'s speaker is in the foot', await h.locator('[data-wrap-music]').count() === 1)
  // Rest past the entrance and the gull's easing in.
  await wait(2500)
  const title = await watch()
  check('at rest on the title page, the gull keeps flying (its wings change over 2 s)', title.gull >= 5, JSON.stringify(title))
  // Turned on with ›: the gull flies on through the turn, never standing still while the page changes.
  await h.locator('button[aria-label="Next page"]').click({ force: true })
  const turning = await watch()
  check('through a page turn the gull never stops flying (still for no more than 0.4 s)', turning.still <= 400 && turning.gull >= 8, JSON.stringify(turning))
  const kind = await toLiving()
  check('a page with a living drawing is reached', !!kind, String(kind))
  if (kind) {
    await wait(3000)
    if (SHOTS) await h.screenshot({ path: join(SHOTS, `alive-${kind}.png`) })
    const page = await watch()
    check(`the ${kind} drawing goes on living at rest`, page.drawing >= 5, JSON.stringify(page))
  }
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 })

  // Reduce motion on: opened again, nothing moves once it has arrived.
  await h.emulateMedia({ reducedMotion: 'reduce' })
  await open()
  await wait(1500)
  const calmTitle = await watch()
  check('with Reduce motion, the gull holds still', calmTitle.gull === 1, JSON.stringify(calmTitle))
  const calmKind = await toLiving()
  if (calmKind) {
    await wait(1500)
    const calm = await watch()
    check(`with Reduce motion, the ${calmKind} drawing holds still and no leaf drifts`, calm.drawing === 1 && calm.leaves === 0, JSON.stringify(calm))
  }
  await h.keyboard.press('Escape')
  await h.emulateMedia({ reducedMotion: null })
  const after = await h.evaluate(() => window.haligtreeWrapMusic?.())
  check('under test the music is never made (no audio context, no nodes)', music?.made === false && after?.made === false, JSON.stringify({ music, after }))
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
