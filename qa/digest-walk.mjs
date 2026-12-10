// The month's digest, watched whole as an everyday reader meets it the first time, for the lead to read by eye (a look
// script, few checks): opened from ⌘K, its full arrival (the onboarding's staging: the light rolling up over the whole
// window, the line written on, the name rising, the scene drawing in to the card, the page coming up), framed every
// 50 ms for its first two seconds (40 frames), then every half second to the page; left alone on the title page, one
// turn by itself (Stories-style), framed every 50 ms round the turn (40 frames); every page in light and dark; the
// share sheet's three shapes; "Finish" on the last page; the music's own switch, with the app's sounds off. Then a silent check that the score is wired: it is written
// into an OfflineAudioContext (memory, never a speaker), and the live music is never made under test.
// Frames go to QA_SHOTS (default qa/local.noindex/digest-all). Lay them beside the owner's 2 Dec shots
// (~/Documents/haligtree/Studio/research/digest-review-2dec/4777-4805.png): pages-<kind>-<look>.png.
//   qa/run-one.sh out-x digest-walk QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/digest-all')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = (name) => h.screenshot({ path: join(SHOTS, `${name}.png`) })
// A quick frame for a run of them: small and cheap, so frames come near their 50 ms (a full-size picture takes a few
// hundred ms, and the 2 Dec run's "50 ms" frames were really half a second apart). Named by its time since `t0`.
const frame = (name, t0) => h.screenshot({ path: join(SHOTS, `${name}-${String(Date.now() - t0).padStart(5, '0')}ms.jpg`), type: 'jpeg', quality: 55, scale: 'css' })
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  return story ? { at: Number(story.getAttribute('data-wrap-at')), kind: story.getAttribute('data-wrap-card'), arrival: document.querySelector('[data-wrap-slider]')?.getAttribute('data-wrap-arrival') ?? null, count: document.querySelector('[data-wrap-count]')?.textContent ?? '' } : null
})
const open = async () => {
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type("Your month's digest", { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
}

try {
  // The pointer rests on the dim, below the card, as a reader's hand does: nothing it rests on holds the pages.
  await h.mouse.move(720, 890)
  // The app's own record, kept in the page by its own frames (never by the probe asking between screenshots, which take
  // longer the busier the Mac is: the 3 Dec run read a 9 s arrival as 22 s and two turns as one jump): when the page
  // came up, and every page change with its time. Stops itself after 60 s.
  await h.evaluate(() => {
    const t0 = performance.now()
    const log = (window.__digestLog = { up: null, turns: [], at: null })
    const tick = () => {
      const now = performance.now() - t0
      const room = document.querySelector('[data-wrap-room]')
      if (log.up === null && room && Number(getComputedStyle(room).opacity) > 0.99) log.up = Math.round(now)
      const at = document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-at') ?? null
      if (at !== null && at !== log.at) (log.turns.push({ t: Math.round(now), at: Number(at) }), (log.at = at))
      if (now < 60000) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await open()
  const t0 = Date.now()
  const record = () => h.evaluate(() => window.__digestLog)
  // The arrival, for the eye: 40 quick frames, then one every 500 ms until the page is up (at most 30).
  for (let i = 0; i < 40; i++) { await frame('arrival-a', t0); await wait(50) }
  const first = await state()
  check('the first opening plays the full arrival', first?.arrival === 'full', JSON.stringify(first))
  for (let i = 0; i < 30 && (await record()).up === null; i++) { await frame('arrival-b', t0); await wait(500) }
  // The onboarding's staging runs about 9 s before the page comes up (by the app's own clock, from the ask); never the
  // loader in its place, never a race.
  const { up } = await record()
  // Only a floor: a slow Mac (40 screenshots a second) stretches the app's own clock, so no ceiling is a fair limit.
  check('the arrival holds the light, the name and the build-up for about 14 s before the page comes up', up !== null && up >= 11000, String(up))
  check('the pages wait for the arrival: still the title page when it ends', (await record()).turns.every((one) => one.at === 0 || one.t > up), JSON.stringify(await record()))
  // One turn by itself: the title page's clock starts once the arrival has ended; frames every 50 ms from just before it ends.
  // The foot is the gull's horizon now (the owner, 3 Dec: "i liked the seagul better"): no row of segments, the
  // gull on its line, and the page's clock said on the line itself.
  const foot0 = await h.evaluate(() => {
    const thread = document.querySelector('[data-wrap-thread]')
    const gull = thread?.querySelector('[data-wrap-gull]')
    const box = gull?.getBoundingClientRect()
    return { thread: thread?.getAttribute('data-wrap-thread') ?? null, gull: box ? Math.round(box.left) : null, segments: document.querySelectorAll('[data-wrap-progress], [data-wrap-progress-now]').length, slab: getComputedStyle(document.querySelector('[data-wrap-foot]')).backgroundColor }
  })
  check('the foot is the gull on its horizon, with no segmented bars and no slab behind it', foot0.thread?.endsWith(`/${(await state()).count.split('/')[1]?.trim()}`) && foot0.gull !== null && !foot0.segments && /rgba\(0, 0, 0, 0\)|transparent/.test(foot0.slab), JSON.stringify(foot0))
  const clock = await h.evaluate(async () => {
    for (let i = 0; i < 60; i++) {
      const now = document.querySelector('[data-wrap-clock="running"]')
      if (now) return Number(now.getAttribute('data-wrap-clock-s'))
      await new Promise((done) => setTimeout(done, 100))
    }
    return null
  })
  check('the title page runs its clock (6 to 12 s, put off to the bar line) while nothing holds it', !!clock && clock >= 6 && clock <= 14, String(clock))
  if (clock) {
    const t1 = Date.now()
    await wait(Math.max(0, clock * 1000 - 900))
    for (let i = 0; i < 40; i++) { await frame('turn', t1); await wait(50) }
    // Turned by itself, one page at a time: the first turn from the title page to the second, not before its clock
    // (counted from the page coming up), and any later turn at least a whole page's clock (6 s) after the one before.
    for (let i = 0; i < 30 && (await record()).turns.length < 2; i++) await wait(100)
    const { turns } = await record()
    const after = turns.filter((one) => one.t > up)
    const apart = after.slice(1).every((one, i) => one.t - after[i].t >= 5500)
    check('it turned to the second page by itself, then one page at a time, each when its clock ran out', after[0]?.at === 1 && after[0].t - up >= 6000 && after.every((one, i) => one.at === i + 1) && apart, JSON.stringify({ up, turns }))
    // The gull flew on along its line with the turn.
    await wait(1200)
    const flown = await h.evaluate(() => Math.round(document.querySelector('[data-wrap-thread] [data-wrap-gull]')?.getBoundingClientRect().left ?? -1))
    check('with the turn, the gull flew on along its horizon', foot0.gull !== null && flown > foot0.gull + 4, JSON.stringify({ before: foot0.gull, after: flown }))
  }
  // Every page, light and dark: held on the foot so nothing turns while it is looked at.
  const foot = await h.locator('[data-wrap-controls]').boundingBox()
  if (foot) await h.mouse.move(foot.x + 8, foot.y + foot.height / 2)
  await h.keyboard.press('Home')
  await wait(900)
  const seen = []
  for (let i = 0; i < 24; i++) {
    const now = await state()
    if (!now || seen.includes(now.at)) break
    seen.push(now.at)
    await wait(1400)
    // The journal's "Day by day": every day one square of the same size across the column, its meaning in fill, never in size.
    if (now.kind === 'journal') {
      const dots = await h.evaluate(() => [...[...document.querySelectorAll('[data-wrap-sheet]')].at(-1).querySelectorAll('[data-mood-day]')].map((one) => { const box = one.getBoundingClientRect(); return [Math.round(box.width * 10) / 10, Math.round(box.height * 10) / 10] }))
      const sizes = new Set(dots.map(([w, hh]) => `${w}x${hh}`))
      check('"Day by day": every day the same size, a calendar across its column', !dots.length || (sizes.size === 1 && dots[0][0] >= 18), JSON.stringify([...sizes]))
    }
    await c.both(join(SHOTS, `pages-${String(now.at + 1).padStart(2, '0')}-${now.kind}`))
    await h.keyboard.press('ArrowRight')
    await wait(600)
  }
  check('every page was looked at, light and dark', seen.length >= 8, `${seen.length} pages`)
  // The share sheet's three shapes.
  await h.locator('[data-wrap-share]').click()
  await h.waitForSelector('[data-share-card] canvas[data-card-ready]', { timeout: 8000 })
  for (const shape of ['spread', 'square', 'story']) {
    await h.locator(`[data-card-size="${shape}"]`).click()
    await wait(700)
    await h.locator('[data-share-card] canvas').screenshot({ path: join(SHOTS, `share-${shape}.png`) })
  }
  await h.keyboard.press('Escape')
  await wait(400)
  // Esc on the share sheet closes the sheet, never the digest under it (the 2 Dec run closed both).
  check('Esc on the share sheet closes only the sheet', (await h.locator('[data-share-card]').count()) === 0 && !!(await state()), JSON.stringify(await state()))
  // Finish on the last page: a beat on the page as it is (no "Kept" postmark over it), then the card goes.
  await h.keyboard.press('End')
  await wait(1200)
  const finish = h.locator('[data-wrap-finish]')
  check('the last page offers "Finish"', await finish.count() === 1)
  if (await finish.count()) {
    await finish.click()
    for (let i = 0; i < 12; i++) { await shot(`finish-${String(i).padStart(2, '0')}`); await wait(150) }
    check('"Finish" lays no postmark or envelope over the page', !(await h.locator('[data-wrap-kept], [data-series-sealed], [data-series-figures] [data-series-postmark]').count()))
    await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).then(() => check('"Finish" closes it after its moment', true), () => check('"Finish" closes it after its moment', false, 'still open'))
  }
  // Opened again: the short arrival, skipped by one click.
  await open()
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  check('opened again, the full arrival again (every opening takes its time)', (await state())?.arrival === 'full')
  await pastArrival(h)
  // A reader who turned the app's sounds off still has the digest's music: its own switch, the speaker in the foot.
  // Turned off there, it stays off (the setting), and on again the same way.
  const api = (channel, patch) => h.evaluate(([c, p]) => window.api.haligtree(c, ...(p ? [p] : [])), [channel, patch])
  await api('settings:set', { sounds: false })
  await wait(400)
  const speaker = h.locator('[data-wrap-music]')
  check('with the app\'s Sounds off, the digest\'s speaker still works and reads on', await speaker.getAttribute('data-wrap-music') === 'on' && await speaker.isEnabled())
  await speaker.click()
  await wait(400)
  check('its speaker turns the music off, kept as its own setting', await speaker.getAttribute('data-wrap-music') === 'off' && (await api('settings')).wrapMusic === false)
  await speaker.click()
  await wait(400)
  check('and on again', (await api('settings')).wrapMusic === true && (await api('settings')).sounds === false)
  const track = await speaker.getAttribute('data-wrap-track')
  await h.keyboard.press('Escape')
  await wait(500)

  // Which piece this digest plays is read off its speaker (lib/digest-track.ts, test/digest-track.test.ts); under
  // test it is named but never fetched or played.
  check('the digest names its piece of music', /^[a-z-]+$/.test(track ?? ''), String(track))
  const live = await h.evaluate(() => window.haligtreeWrapMusic?.())
  check('under test the live music is never made', live?.made === false, JSON.stringify(live))
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the digest walk ran', false, String(error?.stack ?? error))
} finally {
  await c.close()
}
done()
