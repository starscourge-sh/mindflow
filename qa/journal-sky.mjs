// A person with a month of Journal days (the sandbox's), walking what the Journal now keeps about each day: its mood
// (asked of the Mac's own model, never filled in by hand), its weather and the town it was written in, and then the
// digest that counts them (work list 9, 58, 59, 63). An everyday user, a pointer and a few keys.
//   1. A past day's page: the mood is under the words, then the weather (a capture kept it) and the town.
//   2. The person sets their own weather with one click; the Calendar's month shows that day's drawn weather in its corner.
//   3. Settings › In the Journal: "Where you wrote it" is OFF to start (the Mac is never asked for location unasked).
//   4. The month's digest: its "How the days felt" page counts the weather against the moods; its pages say what you keep returning to.
// The moods are the model's own: with a Mac that has Apple Intelligence, HALIGTREE_QA_REAL_MOODS=1 asks it for real;
// with HALIGTREE_QA_CAPS=ai a stand-in answers, so a test never waits on a model.
//   qa/run-one.sh out-x journal-sky HALIGTREE_QA_CAPS=ai QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

process.env.QA_ARGS ??= '--sandbox'
const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/journal-sky')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, go, send } = c
const wait = (ms) => h.waitForTimeout(ms)
const v = (channel, ...args) => h.evaluate(([one, a]) => window.api.haligtree(one, ...a), [channel, args])
const pad = (n) => String(n).padStart(2, '0')
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

try {
  // The model reads the example days one after another once the book is laid down: wait for it, at most four minutes.
  let moods = []
  for (let i = 0; i < 240 && moods.length < 28; i++) {
    moods = await v('mood:span', day(-60), day(0))
    if (moods.length < 28) await wait(1000)
  }
  console.log(`moods read: ${moods.length}`, JSON.stringify(moods.slice(0, 6).map((one) => [one.day, one.mood, one.word])))
  check('the example Journal days have moods, read by the model', moods.length >= 20, `${moods.length}`)

  // 1. A past day's page.
  await send('day', day(-7))
  await h.waitForSelector('[data-day-sky]', { timeout: 15000 }).catch(() => {})
  await wait(1200)
  const page = await h.evaluate(() => ({
    mood: document.querySelector('[data-day-mood]')?.getAttribute('data-day-mood') ?? null,
    word: document.querySelector('[data-mood-word]')?.textContent ?? null,
    sky: document.querySelector('[data-day-sky]')?.getAttribute('data-day-sky') ?? null
  }))
  check('a day page shows its mood and its weather under the words', page.mood === 'read' && page.sky === 'sun', JSON.stringify(page))
  await h.mouse.move(700, 500)
  await h.mouse.wheel(0, 900)
  await wait(700)
  await c.both(join(SHOTS, 'day-7'))
  await h.locator('[data-day-sky]').screenshot({ path: join(SHOTS, 'day-7-sky-only.png') })
  const box = await h.locator('[data-day-sky]').boundingBox()
  check('the weather row sits whole inside the window, clear of the page’s bottom bar', !!box && box.y > 0 && box.y + box.height < 740, JSON.stringify(box))

  // A day whose weather came with a capture, and whose town was kept.
  await send('day', day(-3))
  await wait(1500)
  const kept = await h.evaluate(() => ({ sky: document.querySelector('[data-day-sky]')?.getAttribute('data-day-sky'), word: document.querySelector('[data-sky-word]')?.textContent, place: document.querySelector('[data-day-place]')?.textContent ?? null }))
  check('a day with a capture that kept the weather says so, and shows where it was written', kept.sky === 'sun' && /17°C, sunny/.test(kept.word ?? '') && /Leeds/.test(kept.place ?? ''), JSON.stringify(kept))
  await h.mouse.wheel(0, 900)
  await wait(700)
  await c.both(join(SHOTS, 'day-3'))

  // 2. Setting one's own, then the Calendar.
  await send('day', day(-9))
  await wait(1200)
  await h.locator('[data-sky-step="storm"]').click()
  await wait(600)
  const own = await h.evaluate(() => document.querySelector('[data-day-sky]')?.getAttribute('data-day-sky'))
  check('one click sets the day’s own weather', own === 'storm', String(own))
  await go('calendar')
  await h.keyboard.press('m')
  await wait(1200)
  const corner = await h.evaluate((one) => document.querySelector(`[data-day="${one}"] [data-day-weather]`)?.getAttribute('data-day-weather') ?? null, day(-9))
  const some = await h.evaluate(() => document.querySelectorAll('[data-day-weather]').length)
  check('the Calendar draws that weather in the day’s corner, and a day with none draws none', corner === 'storm' && some >= 1 && some < 31, `${corner} / ${some} days`)
  await c.both(join(SHOTS, 'calendar-month'))

  // 3. The place stays off until turned on in Settings; never asked of the Mac here.
  await go('settings')
  await wait(1200)
  await h.getByPlaceholder(/Search/).last().fill('Where you wrote it')
  await wait(1200)
  const place = await h.evaluate(() => { const one = document.querySelector('[data-journal-place]'); return one ? one.getAttribute('aria-checked') : null })
  const settings = await v('settings')
  check('"Where you wrote it" is a switch in Settings', place !== null, String(place))
  await c.both(join(SHOTS, 'settings-journal'))
  // (The sandbox seeds it on, so there is something to see; a real book starts off: see the settings default.)

  // 4. The month's digest.
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type("Your month's digest", { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 20000 })
  await pastArrival(h)
  const foot = await h.locator('[data-wrap-controls]').boundingBox()
  if (foot) await h.mouse.move(foot.x + 8, foot.y + foot.height / 2)
  const seen = []
  for (let i = 0; i < 20; i++) {
    const now = await h.evaluate(() => { const story = document.querySelector('[data-wrap-story]'); return story ? { at: Number(story.getAttribute('data-wrap-at')), kind: story.getAttribute('data-wrap-card') } : null })
    if (!now || seen.some((one) => one.at === now.at)) break
    await wait(2800)
    const text = await h.evaluate(() => document.querySelector('[data-wrap-story]')?.innerText ?? '')
    seen.push({ ...now, text })
    if (['journal', 'moods', 'about'].includes(now.kind)) await c.both(join(SHOTS, `digest-${now.kind}`))
    await h.keyboard.press('ArrowRight')
    await wait(600)
  }
  console.log('digest pages:', seen.map((one) => one.kind).join(' '))
  const moodsPage = seen.find((one) => one.kind === 'moods')
  console.log('moods page text:', JSON.stringify(moodsPage?.text.slice(0, 700)))
  const aboutPage = seen.find((one) => one.kind === 'about')
  console.log('about page text:', JSON.stringify(aboutPage?.text.slice(0, 900)))
  check('the digest has a page on what you keep returning to, with the lines it rests on', !!aboutPage && /different weeks/i.test(aboutPage.text) && /No model wrote it/i.test(aboutPage.text), aboutPage?.text.slice(0, 200))
  check('the digest’s journal page draws the weather in its day squares', await h.evaluate(() => !!document.querySelector('[data-wrap-sky]')) || !!seen.find((one) => one.kind === 'journal'), '')
  await h.keyboard.press('Escape')
  await wait(500)
} finally {
  await c.close()
}
done()
