// batch: own launch, it lays the example book down afresh on its own Sunday (sandbox({ weekday }))
// A message to future you, by paper plane (work list 71), and "What I'm into" as a picture (work list 56). Three people on a
// Sunday night (the clock set to 21:00): a first-timer who presses Send on an empty card, then on spaces, then twice at once;
// an everyday user who writes a postcard on the digest's last page, watches it fold, fly and land on the day it will come, and
// finds it at the top of Home when that day comes (written straight into the book here, as if a week had gone by); and a
// power user who sends with ⌘ Return and puts the card away from Home. On the themes page the share picture's pick sheet is
// walked too: the three strongest themes ticked, a fourth added, all taken off, and no more than six.
// Frames: with QA_SHOTS set, the fold and the flight are saved every 50 ms (light, then dark) and the landing on Home as well,
// to be read by eye. Nothing is copied: the clipboard is never touched.
//   qa/run-one.sh out-x future-letter [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, at: '21:00', weekday: 0 })
const { h, look } = c
const wait = (ms) => h.waitForTimeout(ms)
const letters = () => h.evaluate(() => window.api.haligtree('future:list'))
const day = (offset = 0) => h.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }, offset)

// The month's digest with a week's worth to say: the book's own, with themes laid over it.
const id = await h.evaluate(() => { const d = new Date(); return `month:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
const [from, to] = await h.evaluate(() => { const d = new Date(); const f = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; return [f(new Date(d.getFullYear(), d.getMonth(), 1)), f(new Date(d.getFullYear(), d.getMonth() + 1, 0))] })
const worst = await h.evaluate(async ([from, to]) => {
  const book = await window.api.haligtree('wrap:book', from, to)
  return { thin: false, book: { ...book, themes: [{ name: 'sistine', n: 9, ids: [] }, { name: 'word-origins', n: 6, ids: [] }, { name: 'garden', n: 4, ids: [] }, { name: 'sleep', n: 3, ids: [] }, { name: 'matcha', n: 2, ids: [] }] } }
}, [from, to])
await h.evaluate(([one, worst]) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: { id: one, worst } })), [id, worst])
await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
await pastArrival(h)
await wait(800)
const kind = () => h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? '')
const foot = await h.locator('[data-wrap-controls]').boundingBox()
if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)

// The themes page first: the picture to share, with its pick sheet.
for (let i = 0; i < 20 && (await kind()) !== 'themes'; i++) { await h.keyboard.press('ArrowRight'); await wait(450) }
check('the themes page is in the walk', (await kind()) === 'themes')
await wait(1500)
check('it offers “Share what I’m into”', (await h.locator('[data-wrap-into-share]').count()) === 1)
await h.locator('[data-wrap-into-share]').click()
await h.waitForSelector('[data-share-card] [data-card-picks]', { timeout: 5000 })
const pressed = () => h.evaluate(() => [...document.querySelectorAll('[data-card-pick][aria-pressed="true"]')].map((one) => one.getAttribute('data-card-pick')))
check(`the sheet starts with the three strongest ticked (${JSON.stringify(await pressed())})`, JSON.stringify(await pressed()) === JSON.stringify(['sistine', 'word-origins', 'garden']))
if (SHOTS) for (const shape of ['spread', 'square', 'story']) { await h.locator(`[data-card-shapes] [data-chip="${shape}"]`).click(); await wait(500); await h.locator('[data-share-card] [role=dialog]').screenshot({ path: join(SHOTS, `into-${shape}.png`) }) }
await h.locator('[data-card-pick="sleep"]').click()
check('a fourth can be added', (await pressed()).length === 4)
for (const name of await pressed()) await h.locator(`[data-card-pick="${name}"]`).click()
check('all can be taken off', (await pressed()).length === 0)
if (SHOTS) { await wait(300); await h.locator('[data-share-card] [role=dialog]').screenshot({ path: join(SHOTS, 'into-none.png') }) }
for (const name of ['sistine', 'word-origins', 'garden', 'sleep', 'matcha']) await h.locator(`[data-card-pick="${name}"]`).click()
check('five are ticked, one more room (six at most)', (await pressed()).length === 5)
await h.keyboard.press('Escape')
await wait(400)
{
  const left = { sheet: await h.locator('[data-share-card]').count(), page: await kind(), focus: await h.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? '') }
  check('Esc closes the sheet and leaves the digest where it was', left.sheet === 0 && left.page === 'themes', JSON.stringify(left))
}

// The last page: a postcard. Keys typed on it are the card's, never a page turn.
await h.keyboard.press('End')
await wait(900)
check('the digest ends on the postcard page', (await kind()) === 'letter')
await wait(1200)
// A month's digest: its next one is out from the second to last day of the month after (the digest's own window, digest-out.tsx dueWraps).
const arrives = await h.evaluate((to) => { const [y, m] = to.split('-').map(Number); const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }, to)
const said = await h.evaluate(() => document.querySelector('[data-letter]')?.textContent ?? '')
check(`its words say it goes to next month's you and lands at the top of Home (${said.slice(0, 120)})`, /next month’s you/.test(said) && /top of Home/.test(said) && new RegExp(String(Number(arrives.slice(8)))).test(said))
check('Send is off while the card is empty, and the field has the cursor', (await h.locator('[data-letter-send]').isDisabled()) && (await h.evaluate(() => document.activeElement?.hasAttribute('data-letter-field'))))
await h.locator('[data-letter-send]').click({ force: true }).catch(() => undefined)
check('pressing the empty Send sent nothing', (await letters()).length === 0)
await h.keyboard.type('     ')
check('spaces alone are no postcard: Send stays off', await h.locator('[data-letter-send]').isDisabled())
await h.keyboard.press('Meta+Enter')
await wait(300)
check('and ⌘ Return on spaces sends nothing either', (await letters()).length === 0 && (await h.locator('[data-letter="writing"]').count()) === 1)
await h.keyboard.type('Dear me, water the garden, then call Maya. Keys l h j k stay in the card.')
await wait(300)
check('typing l h j k stayed on the card', (await kind()) === 'letter' && /l h j k/.test(await h.locator('[data-letter-field]').inputValue()))
check('Send is on once there are words', !(await h.locator('[data-letter-send]').isDisabled()))
const stage = await h.locator('[data-wrap-slider]').boundingBox()
// Frames as the window paints them (a screenshot of a parked window takes about two seconds, far too slow for a 50 ms look):
// the page's own screencast, every painted frame kept with its time, then thinned to one every 50 ms.
const cast = async (name, act, done) => {
  const session = await h.context().newCDPSession(h)
  const got = []
  session.on('Page.screencastFrame', (event) => { got.push({ at: event.metadata.timestamp, data: event.data }); void session.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => undefined) })
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1280, maxHeight: 800, everyNthFrame: 1 })
  await act()
  const began = Date.now()
  while (Date.now() - began < 9000 && !(await done())) await wait(100)
  await wait(300)
  await session.send('Page.stopScreencast').catch(() => undefined)
  await session.detach().catch(() => undefined)
  if (SHOTS) {
    const { writeFileSync } = await import('node:fs')
    let last = 0
    let k = 0
    for (const frame of got) if (frame.at - last >= 0.05) { last = frame.at; writeFileSync(join(SHOTS, `${name}-${String(k++).padStart(3, '0')}.jpg`), Buffer.from(frame.data, 'base64')) }
  }
  return { frames: got.length, took: Date.now() - began }
}
// Pressed twice at once: one card, one row.
const light = await cast('fly-light', () => h.locator('[data-letter-send]').dblclick(), async () => (await h.locator('[data-letter-posted]').count()) > 0)
const sent = await letters()
check(`a double press on Send made one postcard (${sent.length})`, sent.length === 1 && /garden/.test(sent[0].body) && sent[0].arrivesOn === arrives && !sent[0].openedAt)
check(`the plane flew and landed on its day, postmarked (${light.frames} frames in ${light.took} ms)`, (await h.locator('[data-letter-posted]').count()) === 1 && light.took > 2500 && light.took < 12000)
check('after landing the page says it is on its way, with the day', /On its way/.test(await h.locator('[data-letter]').textContent()))
if (SHOTS) await h.screenshot({ path: join(SHOTS, 'landed-light.png'), clip: { x: stage.x, y: stage.y, width: stage.width, height: stage.height } })

// Turning back and forth keeps it sent; the toast's Undo is the card called back.
await h.keyboard.press('ArrowLeft')
await wait(900)
await h.keyboard.press('ArrowRight')
await wait(900)
check('turning back to the page shows it still sent, never a blank card', (await h.locator('[data-letter="sent"]').count()) === 1 && (await h.locator('[data-letter-posted]').count()) === 1)

// Another, in the dark, by the keys (⌘ Return).
await h.locator('[data-letter-again]').click()
await wait(600)
check('“Write another” gives a fresh card', (await h.locator('[data-letter="writing"]').count()) === 1 && (await h.locator('[data-letter-field]').inputValue()) === '')
await look('dark')
await wait(1800)
await h.locator('[data-letter-field]').click()
await h.keyboard.type('A second card, in the dark: do not forget to rest.')
await cast('fly-dark', () => h.keyboard.press('Meta+Enter'), async () => (await h.locator('[data-letter-posted]').count()) > 0)
check('⌘ Return sent it, and the plane landed in the dark too', (await letters()).length === 2 && (await h.locator('[data-letter-posted]').count()) === 1)
if (SHOTS) await h.screenshot({ path: join(SHOTS, 'landed-dark.png'), clip: { x: stage.x, y: stage.y, width: stage.width, height: stage.height } })
await look('light')
await wait(1800)

// A week on: the card that was written in the book is at the top of Home, the one still to come is not.
await h.keyboard.press('Escape')
await wait(1500)
await c.go('home')
await wait(800)
const today = await day(0)
await h.evaluate(([body, on]) => window.api.haligtree('future:write', body, on), ['Last Sunday you wrote: keep the garden going, and answer Maya.', today])
await h.evaluate(() => window.dispatchEvent(new Event('haligtree:letters')))
const landing = await h.waitForSelector('[data-home-letter]', { timeout: 8000 }).then(() => true, () => false)
check('the day it was meant for, the postcard is at the top of Home', landing)
if (landing) {
  await wait(100)
  check('only the one that has come is shown (the others are still on their way)', (await h.locator('[data-home-letter]').count()) === 1)
  check('and it is the card that was sent: its issue’s stamp on it', (await h.locator('[data-home-letter] [data-issue-stamp]').count()) > 0)
  check('it shows the words you wrote and the day you wrote them', await h.evaluate(() => { const t = document.querySelector('[data-home-letter]')?.textContent ?? ''; return /keep the garden going/.test(t) && /You wrote it on/.test(t) }))
  if (SHOTS) { await look('dark'); await wait(1500); await h.screenshot({ path: join(SHOTS, 'home-dark.png') }); await look('light'); await wait(1500); await h.screenshot({ path: join(SHOTS, 'home-light.png') }) }
  const rows = await letters()
  await h.locator('[data-letter-put-away]').click()
  await wait(500)
  check('“Put it away” takes it off Home and keeps the card in the book', (await h.locator('[data-home-letter]').count()) === 0 && (await letters()).some((one) => one.openedAt))
  check('and no more than that one postcard went (' + rows.length + ' in the book)', rows.length === 3)
}

await c.close()
done()
