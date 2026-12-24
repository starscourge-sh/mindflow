// An everyday person with goals on the desktop, walked from the screen's edge inward: the notch at rest, the name a
// pointed-at ring says, the card a pressed goal swells the notch into, switching between goals in it, logging from it,
// every way of folding it, carrying it along the edge, and an app filling the screen beside it.
//
// Every way in (each way a goal gets on screen), and where this walk covers it:
//   1. its page's “Goal on screen” (Always)          : set here for every goal the walk makes (the same call the switch makes)
//   2. ⌘K “Goal on screen…”                           : the same setting by another door; walked by cmdk-every-hint
//   3. the welcome's goal question                     : welcome-steps (its card is this card: GoalCardPreview)
//   4. a card stuck by hand (the goal's menu)          : sandbox-works
//   5. the notch's “+” (a note, not a goal)            : step 9 here
// The daily gem, which waits on the same strip: step 10.
// Today's ring, the strip's other card: opened, ticked in and kept on screen in step 5b; as a yellow note, windows-walk.
// Each way it leaves: its card's − , Esc, a click away (step 6), its right-click “Take it down” and its goal ending
// (sandbox-works), its page's “Keep this goal on screen: Off”.
// Every look it is drawn in: light and dark (QA_LOOK=dark), the right edge and, carried, the left (step 7b).
//
// NOT YET AS A PERSON: the extra goals are made with the calls the Goals page itself makes (goal:new, goal:beacon:set).
// Every test window is parked off screen, so a carry is told to main in the screen's own points, with the calls the
// hand's own code makes (window.api.grab, carry, letGo); an app filling the screen is said by globalThis.haligtreeFills,
// since a test never reads the owner's windows; and a click away is the notch's window told it lost the keys. What that
// cannot show: the Mac's blur under the glass (what is told to the Mac is read instead), and how a carry feels.
//   qa/run-one.sh out-gate desk-pills            (QA_SHOTS=<folder> keeps the pictures; default qa/local.noindex/shots/desk-pills)
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'
// AeroSpace stood in for (its calls written down, never run), so a workspace switch can be walked (step at the end).
process.env.HALIGTREE_QA_FOLLOW ??= '1'
process.env.HALIGTREE_AEROSPACE ??= '/qa/stand-in/aerospace'
const { check, done } = checks()
const shots = process.env.QA_SHOTS ?? join(import.meta.dirname, 'local.noindex', 'shots', 'desk-pills')
mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1200, height: 860 })
const { h, v, electron, send } = c
const wait = (ms) => h.waitForTimeout(ms)
/** The cards out on the desk now, whole (the note kept ready behind the “+” is on it only once that is pressed), each with its place. */
const cards = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()
  .filter((win) => win.webContents.getURL().includes('view=sticky') && win.isVisible())
  .map((win) => ({ id: new URL(win.webContents.getURL()).searchParams.get('id'), box: { ...win.getBounds(), ...win.qaBounds }, clear: win.qaOpacity ?? win.getOpacity() })))
/** A card's page, by its note. */
const pageOf = (id) => electron.windows().find((w) => w.url().includes('view=sticky') && w.url().includes(`id=${id}`))
const shot = (w, name) => w.screenshot({ path: join(shots, `${name}.png`), omitBackground: true }).catch(() => undefined)
const day = (n) => { const d = new Date(Date.now() + Number(process.env.HALIGTREE_QA_SHIFT ?? 0)); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

try {
  // The old one-setting-for-every-goal left on in a book from before (the owner's said "always"): it puts nothing up now.
  await v('settings:set', { sounds: false, hintRate: 0, goalBeacon: 'always' })
  // The goals of the walk: the book's own Dune goal, a three-digit one, and a long name.
  const make = async (title, target) => { const id = await v('goal:new', title, target, day(-20)); await v('goal:beacon:set', id, 'always'); return id }
  const odyssey = await make('Read the whole Odyssey: 24 books', day(215))
  // An everyday user makes a goal and asks nothing of the desktop: it never goes on screen, long after it was made (the owner, 20 Dec: "i dont
  // remember asking for this goal to be on desktop"; 22 Dec: "why do goals just appear here if i did not explicitly put them
  // on desk top?"). Only a goal's own choice puts it there, and the example book sets it for Dune alone.
  const quiet = await v('goal:new', 'Learn a trade', day(365), day(0))
  const long = await make('Write the first full draft of the long essay on memory and attention before the spring term', day(40))
  await wait(3500)
  const dune = (await v('items', 'goal')).find((one) => /Dune/.test(one.title))
  check('the book has its Dune goal to walk with', !!dune)
  const notch = electron.windows().find((w) => w.url().includes('view=notch'))
  check('the notch has its one window', !!notch && electron.windows().filter((w) => w.url().includes('view=notch')).length === 1)
  // On screen are only the goals set to it (Dune, the Odyssey, the long essay): the book's other goals and the one just
  // made wait nowhere, not even folded into a shared "+N" ring. Under the old default every goal was "Now and then".
  const gathered = await notch.evaluate(() => window.api.goalsPast())
  const quietRing = await notch.evaluate((id) => !!document.querySelector(`[data-notch-ring="goal:${id}"]`), quiet)
  check('goals with nothing asked of the desktop are not on it, nor counted into a shared ring', gathered === 0 && !quietRing, JSON.stringify({ gathered, quietRing }))
  // A year-long goal's page: its days are one strip across the whole card, never wrapped into two half-years with room
  // left on the right; wider than the card, it scrolls sideways and opens on today (the owner, 20 Dec: "dont like the
  // waisted space on the right. im even fine with allowing it to elgantly overflow", "and all similar instances").
  await send('goal', quiet)
  await wait(1500)
  const strip = await h.evaluate(() => {
    const card = document.querySelector('[data-road-card]'); const scroll = card?.querySelector('[data-heat-scroll]')
    const now = scroll?.querySelector('[data-today]')?.getBoundingClientRect(); const box = scroll?.getBoundingClientRect()
    return {
      bands: card?.querySelectorAll('[data-heat-band]').length ?? 0,
      spans: card ? Math.abs(card.getBoundingClientRect().width - card.parentElement.getBoundingClientRect().width) < 2 : false,
      todayShown: !!now && !!box && now.left >= box.left && now.right <= box.right,
      scrolls: scroll ? scroll.scrollWidth > scroll.clientWidth : null,
      rings: card?.querySelectorAll('[data-ring]').length ?? 0,
      names: [...(card?.querySelectorAll('[data-heat-name]') ?? [])].map((one) => one.textContent)
    }
  })
  await h.screenshot({ path: join(shots, 'goal-year-strip.png') }).catch(() => undefined)
  check('a year-long goal’s days are one strip across the whole card, opening on today', strip.bands === 1 && strip.spans && strip.todayShown, JSON.stringify(strip))
  // “this page is not clear” (the owner, 20 Dec): rings stood on the road with nothing under it to say what they were.
  check('every ringed day on the road is named under it', strip.names.length > 1 && strip.rings === strip.names.length, JSON.stringify(strip))
  // And on a short one set today, where “Today” and “The day” stand too close for one line.
  await send('goal', await v('goal:new', 'Walk to the lighthouse', day(31), day(0)))
  await h.locator('[data-road-card]').first().waitFor(); await wait(1500)
  const near = await h.evaluate(() => ['[data-ring]', '[data-heat-name]'].map((sel) => [...document.querySelector('[data-road-card]').querySelectorAll(sel)].map((one) => one.textContent)))
  check('on a goal set today for a month away, “Today” and “The day” are both named under their rings', near[0].length === near[1].length && near[1].includes('Today') && near[1].includes('The day'), JSON.stringify(near))
  // A goal whose day has passed asks how it went. Giving it up is held, never pressed (the owner, 23 Dec: "should trigger the
  // hold to confirm interface"): a first-timer's click leaves the goal as it was.
  const proust = await v('goal:new', 'Read all of Proust', day(-1), day(-40))
  await send('goal', proust)
  const giveUp = h.locator('[data-hold]:visible', { hasText: 'Hold to give it up' }).first()
  await giveUp.waitFor(); await wait(400)
  const how = async () => (await v('items', 'goal')).find((one) => one.id === proust)?.closedHow ?? null
  await giveUp.click(); await wait(500)
  const pressed = await how()
  await giveUp.hover(); await h.mouse.down(); await wait(1500); await h.mouse.up(); await wait(400)
  const heldTo = await how()
  check('“Hold to give it up”: a click leaves the goal open, a hold ends it', pressed === null && heldTo === 'let go', JSON.stringify({ pressed, heldTo }))
  // Its road then says how it stood, in words that go together (it read “1 day past left when it ended”).
  const stood = await h.locator('[data-road-card] [data-goal-left]:visible').first().evaluate((one) => `${one.textContent} ${one.nextElementSibling.textContent}`)
  check('an ended goal says how late it ended', stood === '1 day past the day when it ended', stood)
  // Nothing is still to come on a road that is over (23 Dec frames: “the hollow ones still to come” over a road with none).
  const rule = await h.locator('[data-road-rule]:visible').first().textContent()
  check('…and promises no days still to come', rule === 'Each square is a day', rule)
  const ringOf = (id) => `[data-notch-ring="goal:${id}"]`
  // What the notch draws now: its shape (from the glass it asks for), its rings, the name out, the card open.
  const read = () => notch.evaluate(() => {
    const host = document.querySelector('[data-notch]')
    const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10) }
    const [x, y, w, h, round, flare] = host.dataset.glassShape.split(' ').map(Number)
    return {
      side: host.dataset.notch, open: host.dataset.open ?? null, tucked: 'tucked' in host.dataset, shift: new DOMMatrix(getComputedStyle(host).transform).m41,
      shape: { x, y, w, h, round, flare }, win: [innerWidth, innerHeight],
      rings: [...host.querySelectorAll('[data-notch-ring]')].map((el) => ({ key: el.dataset.notchRing, box: box(el), number: el.querySelector('[data-ring-number] [data-roll]')?.getAttribute('aria-label') ?? el.querySelector('[data-ring-number]')?.textContent ?? '', fill: getComputedStyle(el).backgroundColor })),
      names: [...host.querySelectorAll('[data-notch-pill]')].filter((el) => Number(getComputedStyle(el).opacity) > 0.02).map((el) => ({ key: el.parentElement.dataset.notchRing, box: box(el), lines: [...el.querySelectorAll('[data-notch-name] > span')].map((one) => one.textContent), said: el.querySelector('[data-notch-said]')?.textContent ?? '' })),
      cards: [...host.querySelectorAll('[data-notch-card]')].map((el) => ({ key: el.dataset.notchCard, box: box(el), shown: Number(getComputedStyle(el).opacity) }))
    }
  })
  // Frames every 40 ms or so from now: what it draws in each, and a picture of every third.
  const frames = async (name, ms) => {
    const out = []
    for (const end = Date.now() + ms; Date.now() < end && out.length < 40; await wait(40)) { out.push(await read()); if (out.length % 3 === 1) await shot(notch, `${name}-${String(out.length).padStart(2, '0')}`) }
    return out
  }
  const places = () => electron.evaluate(({ BrowserWindow, screen }) => { const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('view=notch')); return { area: screen.getPrimaryDisplay().workArea, box: win.getBounds(), up: win.isVisible(), id: win.id } })
  const away = () => notch.mouse.move(20, 20)
  const ringsStay = (list) => list.every((one) => JSON.stringify(one.rings.map((ring) => ring.box)) === JSON.stringify(list[0].rings.map((ring) => ring.box)))

  // 1. At rest: one strip 54 wide against the screen's edge, its flares where it meets it, rings straight on the glass.
  await away(); await wait(700)
  const rest = await read()
  const at = await places()
  await shot(notch, '1-rest')
  check('at rest: 54 wide, flush with the window’s edge, 8 past its rings at each end, corners 20, flares 14',
    rest.shape.w === 54 && rest.shape.x + 54 === rest.win[0] && rest.shape.h === rest.rings.length * 48 + 8 && rest.shape.round === 20 && rest.shape.flare === 14, JSON.stringify(rest.shape))
  check('its window ends at the screen’s edge, and the whole notch is on the screen', at.up && at.box.x + at.box.width === at.area.x + at.area.width && at.box.y + rest.shape.y - 14 >= at.area.y && at.box.y + rest.shape.y + rest.shape.h + 14 <= at.area.y + at.area.height, JSON.stringify(at))
  check('every ring is 40 across, 7 from the edge and 8 from the next, with no disc under it', rest.rings.length >= 4 && rest.rings.every((one, n) => one.box[2] === 40 && one.box[3] === 40 && rest.win[0] - one.box[0] - 40 === 7 && (!n || one.box[1] - rest.rings[n - 1].box[1] === 48) && one.fill === 'rgba(0, 0, 0, 0)'), JSON.stringify(rest.rings))
  check('no folded card has a window of its own on the screen', await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes('type=goal') && w.isVisible()).length) === 0)
  const numberOf = (id) => rest.rings.find((one) => one.key === `goal:${id}`)?.number
  check('the rings read the days their pages say: 215 and 40', numberOf(odyssey) === '215' && numberOf(long) === '40', JSON.stringify(rest.rings.map((one) => one.number)))
  await c.go('goals'); await wait(600)
  const page = await h.evaluate((id) => document.querySelector(`[data-goal-row="${id}"] [data-goal-left]`)?.getAttribute('data-goal-left') ?? null, dune.id)
  check('the Dune ring and its row on the Goals page say one number', !!page && numberOf(dune.id) === page, `page ${page}`)

  // 2. Five goals: three rings of their own and one that says “+2”; the notch stretches for it in one glide and shrinks back.
  // Whatever notice the main window puts up while they gather, however briefly (the owner, 21 Dec: "what is this toast that
  // appears very breifly right after creating a new goal").
  await h.evaluate(() => {
    window.qaTold = []
    new MutationObserver(() => { for (const one of document.querySelectorAll('[data-toast]')) if (!window.qaTold.includes(one.innerText)) window.qaTold.push(one.innerText) }).observe(document.body, { childList: true, subtree: true })
  })
  const more = [await make('Run ten kilometres', day(60)), await make('Finish the pottery course', day(90))]
  // Read once the last ring is in and the glass has stopped: a fixed wait read it mid-glide from a slower dev server.
  let five = await read()
  for (const end = Date.now() + 12000; Date.now() < end; await wait(200)) {
    const next = await read()
    const still = JSON.stringify(next.shape) === JSON.stringify(five.shape)
    five = next
    if (still && five.rings.some((one) => one.key.startsWith('goals:'))) break
  }
  check('five goals: three rings of their own, and one that says “+2”', five.rings.filter((one) => one.key.startsWith('goal:')).length === 3 && five.rings.find((one) => one.key.startsWith('goals:'))?.number === '+2', JSON.stringify(five.rings))
  check('the notch is a ring taller for it, about the same middle', five.shape.h === rest.shape.h + 48 && five.shape.y === rest.shape.y - 24, JSON.stringify([rest.shape, five.shape]))
  await shot(notch, '2-plus-two')
  await wait(2600) // past main's breath for a goal just made (FRESH_MS), when they gather
  const told = (await h.evaluate(() => window.qaTold)).filter((one) => !/^Gave it up/.test(one)) // the walk's own goal, given up on its page above
  check('a new goal that makes them share a ring says nothing over the page', told.length === 0, JSON.stringify(told))
  for (const id of more) await v('goal:drop', id)
  await wait(2500)
  check('and shrinks back when they end', (await read()).shape.h === rest.shape.h)

  // 3. Pointed at, a ring says its name beside it; nothing in the notch moves; going down the rings two names never show.
  const centre = async (id) => { const b = (await read()).rings.find((one) => one.key === (id === 'plus' ? 'plus' : `goal:${id}`)).box; return [b[0] + 20, b[1] + 20] }
  await notch.mouse.move(...await centre(dune.id))
  const coming = await frames('3-name', 500)
  const named = coming.at(-1)
  check('its name comes out beside the ring, 8 clear of the glass, 40 tall, fading in as it rises', named.names.length === 1 && named.names[0].key === `goal:${dune.id}` && named.names[0].box[3] === 40 && Math.abs(rest.shape.x - 8 - named.names[0].box[0] - named.names[0].box[2]) <= 1 && coming.every((one, n) => !n || !one.names[0] || !coming[n - 1].names[0] || one.names[0].box[1] <= coming[n - 1].names[0].box[1] + 0.1), JSON.stringify(named.names))
  check('the glass and the rings never move for it', ringsStay(coming) && coming.every((one) => one.shape.w === 54 && one.shape.h === rest.shape.h))
  check('it says the ring’s number in words', named.names[0]?.said.startsWith(`${numberOf(dune.id)} day`), named.names[0]?.said)
  check('“Finish Dune before film night” is whole', named.names[0]?.lines.join(' ') === dune.title, JSON.stringify(named.names[0]?.lines))
  await notch.mouse.move(...await centre(long))
  const switching = await frames('3-next', 450)
  check('onto the next ring: never two names at once once the first has gone', switching.slice(4).every((one) => one.names.length <= 1) && switching.at(-1).names[0]?.key === `goal:${long}`, JSON.stringify(switching.map((one) => one.names.length)))
  const longName = switching.at(-1).names[0]
  check('a 91-letter name is two lines, ending after a whole word, and whole inside the window', longName?.lines.length === 2 && /\w…$/.test(longName.lines[1]) && longName.box[0] >= 0, JSON.stringify(longName))
  // The glass told to the Mac is the glass drawn, the name's with it; every word keeps 4.5:1 over a black and a white desktop.
  const glass = await electron.evaluate((_e, id) => globalThis.haligtreeGlass().find(([one]) => one === id)?.[1].shapes ?? null, at.id)
  const want = switching.at(-1)
  check('the Mac’s blur lies under the notch’s very shape, flares and all, and under the name', glass?.length === 2 && JSON.stringify(glass[0]) === JSON.stringify([want.shape.x, want.shape.y, want.shape.w, want.shape.h, want.shape.round, want.shape.flare]) && glass[1].slice(0, 4).every((n, k) => Math.abs(n - longName.box[k]) <= 1), JSON.stringify(glass))
  const least = await notch.evaluate(() => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const over = (...colours) => { for (const one of colours) { pen.fillStyle = one; pen.fillRect(0, 0, 1, 1) } return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3) }
    const lum = (rgb) => rgb.map((n) => n / 255).map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((sum, n, k) => sum + n * [0.2126, 0.7152, 0.0722][k], 0)
    const fill = getComputedStyle(document.querySelector('[data-notch-glass]')).fill
    return Math.min(...['#000', '#fff'].flatMap((ground) => [...document.querySelectorAll('[data-ring-number], [data-notch-name], [data-notch-said]')].map((el) => { const [a, b] = [lum(over(ground, fill)), lum(over(ground, fill, getComputedStyle(el).color))].sort((m, n) => n - m); return (a + 0.05) / (b + 0.05) })))
  })
  check('every word on the glass keeps 4.5:1 over a black and a white desktop', least >= 4.5, String(least))
  // Frosted glass, not a wall: over a third of the desktop comes through while no card is open (the owner, 22 Dec: "is frosted glass possble there?").
  const thick = await notch.evaluate(() => Number(getComputedStyle(document.querySelector('[data-notch-glass]')).fill.match(/[\d.]+(?=\)$)/)[0]))
  check('the notch at rest is glass: over a third of the desktop shows through', thick <= 0.65, String(thick))
  const hands = await notch.evaluate(() => [...document.querySelectorAll('[data-notch-ring]')].flatMap((ring) => { const r = ring.getBoundingClientRect(); return [0.2, 0.5, 0.8].map((share) => getComputedStyle(document.elementFromPoint(r.left + r.width * share, r.top + 20)).cursor) }))
  check('the hand shows over every ring and the “+”', hands.every((one) => one === 'pointer'), hands.join(' '))
  // Beside the notch clicks go to the app behind.
  await away(); await wait(400)
  check('its clear room lets clicks through', await electron.evaluate((_e, id) => globalThis.haligtreeThrough(id), at.id) === true)

  // A picture carried over the notch from another app and on to a terminal beside it: the page is sent no moves, and
  // the notch's whole window, far wider than what is drawn, stayed a wall until the drop (the owner, 24 Dec).
  const ringAt = await notch.evaluate(() => { const r = document.querySelector('[data-notch-ring]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  const carried = await electron.evaluate(async ({ BrowserWindow, screen }, { id, ringAt }) => {
    const box = BrowserWindow.fromId(id).getContentBounds(), own = screen.getCursorScreenPoint, rest = () => new Promise((done) => setTimeout(done, 450)), left = box.x + box.width / 2 > screen.getPrimaryDisplay().bounds.width / 2 ? box.x + 30 : box.x + box.width - 30
    const said = []
    globalThis.qaButton = true
    try {
      for (const [x, y] of [[box.x + ringAt.x, box.y + ringAt.y], [left, box.y + ringAt.y], [left, box.y + 40], [box.x + ringAt.x, box.y + ringAt.y], [box.x - 200, box.y - 200]]) {
        screen.getCursorScreenPoint = () => ({ x: Math.round(x), y: Math.round(y) })
        await rest(); said.push(globalThis.haligtreeThrough(id) ? 'through' : 'held')
      }
    } finally { screen.getCursorScreenPoint = own; delete globalThis.qaButton }
    return said.join(' ')
  }, { id: at.id, ringAt })
  check('something carried across the notch can be dropped on the app beside it', carried === 'held through through held through', carried)
  await away(); await wait(400)

  // 4. A goal pressed: the notch itself swells into the card, one shape, only ever larger, no ring moving.
  await notch.click(ringOf(dune.id))
  const opened = await frames('4-open', 700)
  const out = opened.at(-1)
  check('pressed, the one shape swells to 390 wide and only ever grows', out.shape.w === 390 && out.shape.round === 26 && opened.length > 6 && opened.every((one, n) => !n || (one.shape.w >= opened[n - 1].shape.w - 0.1 && one.shape.h >= opened[n - 1].shape.h - 0.1)), JSON.stringify(opened.map((one) => `${Math.round(one.shape.w)}x${Math.round(one.shape.h)}`)))
  check('no ring moves as it swells, and its window never does', ringsStay(opened) && JSON.stringify((await places()).box) === JSON.stringify(at.box))
  check('the card lies inside the glass, with no paper or shadow of its own', out.cards.length === 1 && out.cards[0].box[2] === 336 && out.cards[0].box[1] >= out.shape.y - 0.5 && out.cards[0].box[1] + out.cards[0].box[3] <= out.shape.y + out.shape.h + 0.5 && await notch.evaluate(() => { const look = getComputedStyle(document.querySelector('[data-notch-card] > *')); return look.backgroundColor === 'rgba(0, 0, 0, 0)' && look.boxShadow === 'none' }), JSON.stringify(out.cards))
  const says = await notch.evaluate(() => { const card = document.querySelector('[data-goal-card]'); return { days: card.querySelector('[data-need-days]')?.textContent?.trim(), gone: card.querySelector('[data-need-logs]')?.textContent ?? '', next: card.querySelector('[data-goal-next]')?.textContent ?? '', grid: !!card.querySelector('[data-goal-grid] *'), log: !!card.querySelector('[data-need-log]'), over: card.scrollHeight - card.clientHeight } })
  check('ring and card say one number, and the card keeps every fact, none cut', says.days === numberOf(dune.id) && /of the time gone/.test(says.gone) && /Dune film night/.test(says.next) && says.grid && says.log && says.over <= 1, JSON.stringify(says))
  // Every square in its grid is one of the goal's own days: the days before it was set were drawn ahead of them as faint
  // squares with nothing to say, up to a year of blank squares on the card (the lead, 17 Dec).
  // The grid is the app's one heatmap (activity-heatmap.tsx), as on the goal's page and in Stats (the owner, 20 Dec).
  const blank = await notch.evaluate((from) => { const grid = document.querySelector('[data-goal-card] [data-goal-grid] [data-heat-grid]'); const days = [...(grid?.querySelectorAll('[data-day]') ?? [])].map((one) => one.dataset.day); return { heat: !!grid, days: days.length, before: days.filter((day) => day < from).length } }, dune.goalFrom ?? '')
  check('the card’s grid is the shared heatmap and holds only the goal’s own days, no blank squares before them', blank.heat && blank.before === 0 && blank.days > 0, JSON.stringify(blank))
  await shot(notch, '4-card')
  // The card's foot: the share of time gone and the logs on a line of their own, above “Log progress”, no “·” left hanging.
  const foot = await notch.evaluate(() => {
    const box = (sel) => document.querySelector(`[data-goal-card] ${sel}`)?.getBoundingClientRect()
    const card = document.querySelector('[data-goal-card]').getBoundingClientRect()
    const logs = document.querySelector('[data-goal-card] [data-need-logs]')
    const [words, day, log] = [box('[data-need-logs]'), box('[data-goal-day]'), box('[data-need-log]')]
    // Each phrase's dot, where it is drawn inside the line's own box (one cut away at a line's start is not drawn).
    const phrases = [...logs.querySelectorAll(':scope > span > span')].map((one) => one.getBoundingClientRect())
    const hung = phrases.filter((one, at) => (at === 0 || one.top > phrases[at - 1].top + 2) && one.left >= words.left - 1).length
    return { left: Math.round(words.left - day.left), aboveButton: words.bottom <= log.top + 0.5, buttonLeft: Math.round(log.left - day.left), fromRight: Math.round(card.right - Math.max(...phrases.map((one) => one.right))), size: [getComputedStyle(logs).fontSize, getComputedStyle(document.querySelector('[data-goal-card] [data-goal-day]')).fontSize], hung, text: logs.textContent }
  })
  check('the card’s foot: “… of the time gone · … logs” has a line of its own on the card’s left edge, sized as the day’s line, above “Log progress”, 16 or more from the right edge, no dot hanging',
    !!foot && foot.left === 0 && foot.buttonLeft === 0 && foot.aboveButton && foot.fromRight >= 16 && foot.size[0] === foot.size[1] && foot.hung === 0, JSON.stringify(foot))

  // 4b. Its days pointed at, the first, the last logged and the last: the tip stands inside the card, over none of that
  // month's days (the owner, 23 Dec: a log's tip cut off at the window's edge; 20 Dec: "that way the other blocks of
  // current month arent covered").
  const tipDays = await notch.evaluate(() => { const all = [...document.querySelectorAll('[data-goal-card] [data-day]')].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left); const logged = all.filter((one) => Number(one.dataset.n) > 0); return [all[0], logged.at(-1), all.at(-1)].filter(Boolean).map((one) => one.dataset.day) })
  for (const one of tipDays) {
    await notch.hover(`[data-goal-card] [data-day="${one}"]`); await wait(700)
    const tip = await notch.evaluate((day) => {
      const [face, line] = [document.querySelector('[data-heat-tip]'), document.querySelector('[data-goal-grid]')].map((el) => el.getBoundingClientRect())
      const month = [...document.querySelectorAll(`[data-goal-card] [data-day^="${day.slice(0, 7)}"]`)].map((el) => el.getBoundingClientRect())
      return { inside: face.left >= line.left - 0.5 && face.right <= line.right + 0.5, over: month.filter((m) => m.left < face.right - 0.5 && m.right > face.left + 0.5 && m.top < face.bottom - 0.5 && m.bottom > face.top + 0.5).length, shown: Number(getComputedStyle(document.querySelector('[data-heat-tip]')).opacity), words: document.querySelector('[data-heat-tip]').innerText }
    }, one)
    check(`the tip on ${one} is whole inside the card and covers no day of its month`, tip.shown > 0.9 && tip.inside && tip.over === 0, JSON.stringify(tip))
  }
  await shot(notch, '4b-tip')
  await away(); await wait(300)

  // 5. Another ring pressed with a card open: that goal's card in the same glass, the pressed ring gold and no other.
  await notch.click(ringOf(odyssey))
  const turned = await frames('5-switch', 600)
  const gold = await notch.evaluate(() => { const ink = (el) => getComputedStyle(el.querySelector('[data-ring] circle:last-child')).stroke; const rings = [...document.querySelectorAll('[data-notch-ring]')].filter((el) => el.querySelector('[data-ring]')); const open = rings.find((el) => el.getAttribute('aria-expanded') === 'true'); return { open: open?.dataset.notchRing, alone: rings.filter((el) => ink(el) === ink(open)).length } })
  // The gold is the glass's own, whatever the app's look: a dark app over a light notch drew the pale one, unread on it.
  const golden = await notch.evaluate(() => { const glass = document.documentElement.dataset.glass; return { glass, ink: getComputedStyle(document.querySelector('[data-notch-ring][aria-expanded="true"] [data-ring] circle:last-child')).stroke } })
  check('the open ring is the gold that reads on its glass', !golden.glass || golden.ink === (golden.glass === 'light' ? 'rgb(134, 89, 29)' : 'rgb(226, 179, 108)'), JSON.stringify(golden))
  check('another ring: its card, in glass that never narrows, only its ring gold', turned.at(-1).cards.length === 1 && turned.at(-1).open === `goal:${odyssey}` && turned.every((one) => one.shape.w === 390) && ringsStay(turned) && gold.open === `goal:${odyssey}` && gold.alone === 1, JSON.stringify(gold))

  // 5b. Today, its yellow note put into its ring by its −, and the ring pressed: its tasks open out of the strip as a goal
  // does, in the same glass, never as the note (the owner, 23 Dec: "shoulldnt the tasks be made to be more native like the
  // way you did goals here. we can still have stickies for when i want to keep them on screen").
  const todayRing = '[data-notch-ring="today:today"]'
  const yellow = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes('type=today') && w.isVisible()))
  const paper = () => electron.windows().find((w) => w.url().includes('type=today'))
  if (!(await yellow())) { await h.evaluate(() => window.api.stick('today', 'today', true)); await wait(2500) }
  await paper().locator('[data-sticky-close]').click({ force: true }); await wait(1500)
  check('Today’s − puts it into its ring, the first of them', !(await yellow()) && (await read()).rings[0].key === 'today:today')
  // The card's large number and its ring's, which must never disagree.
  const counts = () => notch.evaluate(() => { const read = (el) => el?.querySelector('[data-roll]')?.getAttribute('aria-label') ?? el?.textContent ?? ''; return [read(document.querySelector('[data-today-left]')), read(document.querySelector('[data-notch-ring="today:today"] [data-ring-number]'))] })
  await notch.click(todayRing)
  const day1 = await frames('5b-today', 700)
  await notch.waitForFunction(() => document.querySelector('[data-notch-card="today:today"]') && !document.querySelector('[data-notch-card^="goal"]'), null, { timeout: 8000 }); await wait(500)
  const todayIn = await read()
  check('Today pressed: its card in the same glass, no ring moved, no yellow note', todayIn.open === 'today:today' && todayIn.shape.w === 390 && ringsStay(day1) && todayIn.cards.length === 1 && todayIn.cards[0].box[3] <= todayIn.shape.h + 0.5 && !(await yellow()), JSON.stringify({ shape: todayIn.shape, cards: todayIn.cards }))
  // Used where it is: a tick is kept in the book, and the card and its ring count one less, together (the ring once kept
  // the count its note was folded with).
  const [had] = await counts()
  const undone = () => notch.evaluate(() => [...document.querySelectorAll('[data-today-card] [data-sticky-row]')].filter((row) => row.querySelector('[data-task-tick]').getAttribute('aria-checked') === 'false').map((row) => row.dataset.stickyRow))
  const tickOf = (id) => notch.locator(`[data-today-card] [data-sticky-row="${id}"] [data-task-tick]`).first()
  const [chore] = await undone()
  await tickOf(chore).click(); await wait(1500)
  const now = await counts()
  check('a task ticked on it is done in the book, and the card and its ring say one fewer', !(await v('tasks')).some((one) => one.id === chore && one.status === 'open' && one.dueAt?.slice(0, 10) <= day(0)) && Number(now[0]) === Number(had) - 1 && now[1] === now[0], JSON.stringify({ had, now }))
  await shot(notch, '5b-today')
  // The rest ticked too, a task over days (a press on it only says it was touched today) from its own menu: celebrated on
  // the card they were ticked on.
  for (const id of await undone()) {
    await tickOf(id).click({ timeout: 3000 }).catch(() => {}); await wait(300)
    if (!(await undone()).includes(id)) continue
    await notch.locator(`[data-today-card] [data-sticky-task="${id}"]`).click({ button: 'right' }); await wait(1000)
    await electron.windows().find((w) => w.url().includes('view=menu'))?.getByRole('menuitem', { name: /^Mark it done/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(600)
  }
  const cheered = await notch.locator('[data-today-card] [data-sticky-cheer] > *').first().waitFor({ state: 'attached', timeout: 10000 }).then(() => true, () => false)
  const over1 = await counts()
  check('every task ticked in the strip: “All done”, celebrated there, and its ring at 0', cheered && over1[0] === 'All done' && over1[1] === '0', JSON.stringify({ cheered, over1 }))
  await wait(400); await shot(notch, '5b-all-done')
  // Esc puts the celebration away and leaves the list open under it.
  await notch.keyboard.press('Escape'); await wait(700)
  check('Esc puts the celebration away, not the list', !(await notch.locator('[data-sticky-cheer] > *').count()) && (await read()).open === 'today:today')
  // “Keep on screen”: that is the yellow note, and the strip lets go of the keys with the card it held.
  await notch.click('[data-today-keep]'); await wait(1800)
  const kept = { out: await yellow(), rings: (await read()).rings.map((one) => one.key), open: (await read()).open, keys: await electron.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id).isFocusable(), at.id) }
  check('“Keep on screen” brings the yellow note out and folds the strip, which takes no keys', kept.out && !kept.rings.includes('today:today') && kept.open === null && kept.keys === false, JSON.stringify(kept))
  await notch.click(ringOf(odyssey)); await wait(900)

  // 6. Each way it folds, only ever smaller, and never open again by itself.
  await notch.keyboard.press('Escape')
  const closing = await frames('6-fold', 600)
  check('Esc folds it, only ever smaller, back to the strip it was', closing.length >= 2 && closing.every((one, n) => !n || (one.shape.w <= closing[n - 1].shape.w + 0.1 && one.shape.h <= closing[n - 1].shape.h + 0.1)) && JSON.stringify(closing.at(-1).shape) === JSON.stringify(rest.shape), JSON.stringify(closing.at(-1).shape))
  const isOpen = async () => (await read()).open !== null
  await wait(1500)
  check('and it does not open by itself', !(await isOpen()))
  await notch.click(ringOf(dune.id)); await wait(700)
  await notch.click('[data-sticky-close]'); await wait(700)
  check('its − folds it', !(await isOpen()))
  await notch.click(ringOf(dune.id)); await wait(700)
  await notch.click(ringOf(dune.id)); await wait(700)
  check('its own ring pressed again folds it', !(await isOpen()))
  await notch.click(ringOf(dune.id)); await wait(700)
  const wasOut = await isOpen()
  await electron.evaluate(({ BrowserWindow }, id) => void BrowserWindow.fromId(id).emit('blur'), at.id); await wait(700)
  check('a click away folds it', wasOut && !(await isOpen()))

  // 7. “Log progress” on the card does what the Goals page's does: the goal's page, its log field taking the keys.
  await notch.click(ringOf(dune.id)); await wait(700)
  await notch.click('[data-need-log]', { timeout: 5000 }); await wait(1800)
  const typing = await h.evaluate(() => !!document.activeElement?.closest('[data-log-box]'))
  await h.keyboard.type('Read to chapter nine'); await h.keyboard.press('Enter'); await wait(1200)
  check('“Log progress” on the card opens the goal with its log field taking the keys, and the log is kept', typing && await h.evaluate(() => document.body.textContent?.includes('Read to chapter nine')))
  if (await isOpen()) await notch.keyboard.press('Escape')
  await wait(600)

  // 7b. Carried: the window alone moves, so nothing in it can trail; held whole on the screen at its end; then the other edge, mirrored.
  const grip = { x: at.area.x + at.area.width - 27, y: at.box.y + 400 }
  const carry = (x, y) => notch.evaluate(([x, y]) => window.api.carry(x, y), [x, y])
  await notch.evaluate(([x, y]) => window.api.grab(x, y), [grip.x, grip.y])
  const steps = []
  for (let n = 1; n <= 10; n++) { await carry(grip.x, grip.y - n * 12); await wait(30); steps.push({ y: (await places()).box.y, inside: JSON.stringify((({ shape, rings }) => ({ shape, rings }))(await read())) }) }
  check('carried, the whole notch goes with the hand as one, and nothing inside it moves', steps.every((one, n) => one.y === at.box.y - (n + 1) * 12 && one.inside === steps[0].inside), JSON.stringify(steps.map((one) => one.y)))
  await carry(grip.x, -2000); await wait(200)
  const top = await places()
  check('carried past the screen’s end it stops whole on the screen', top.box.y + rest.shape.y - 14 === top.area.y, JSON.stringify(top))
  await notch.evaluate(() => window.api.letGo()); await notch.click(ringOf(dune.id)); await wait(800)
  const high = await read()
  check('a goal opened there grows down, all of it on the screen, its rings where they were', top.box.y + high.shape.y - 14 >= top.area.y && high.shape.h >= 390 && JSON.stringify(high.rings.map((one) => one.box)) === JSON.stringify(rest.rings.map((one) => one.box)), JSON.stringify(high.shape))
  await shot(notch, '7-top')
  await notch.keyboard.press('Escape'); await wait(600)
  await notch.evaluate(([x, y]) => window.api.grab(x, y), [grip.x, top.box.y + 400])
  await carry(at.area.x + 27, grip.y); await wait(600)
  const left = await read()
  await shot(notch, '7-left')
  check('carried to the other edge it is its own mirror there', left.side === 'left' && left.shape.x === 0 && left.shape.flare === -14 && left.rings.every((one) => one.box[0] === 7) && (await places()).box.x === at.area.x, JSON.stringify(left.shape))
  await carry(grip.x, grip.y); await notch.evaluate(() => window.api.letGo()); await wait(600)

  // 7c. An app fills the screen: the notch slips into the edge, 9 points left; the pointer near, it is back; gone, it slips in again.
  const fill = (on) => electron.evaluate((_e, on) => globalThis.haligtreeFills(on), on)
  await away(); await fill(true); await wait(1400)
  const tucked = await read()
  await shot(notch, '7-tucked')
  check('with an app filling the screen, all but 9 points of it slip into the edge', tucked.tucked && Math.abs(tucked.shift - 45) <= 0.5, String(tucked.shift))
  // On its way to a button of the app beside it, 20 points from the edge, it stays in (the owner, 22 Dec: "opens too early").
  for (const inward of [60, 20]) { await notch.mouse.move(rest.win[0] - inward, 400); await wait(600); check(`the pointer ${inward} points from the edge leaves it in`, Math.abs((await read()).shift - 45) <= 0.5) }
  await notch.mouse.move(rest.win[0] - 5, 400); await wait(700)
  check('the pointer on what shows of it brings it out', (await read()).shift === 0)
  await notch.mouse.move(rest.win[0] - 100, 400); await wait(600)
  check('off it again, it goes back in', Math.abs((await read()).shift - 45) <= 0.5)
  await notch.mouse.move(rest.win[0] - 5, 400); await wait(700)
  await notch.click(ringOf(dune.id)); await away(); await wait(800)
  check('open, it stays out', (await read()).shift === 0 && await isOpen())
  await notch.keyboard.press('Escape'); await wait(800)
  check('folded with the pointer away, it slips in again', Math.abs((await read()).shift - 45) <= 0.5)
  await fill(false); await wait(1400)
  check('the app gone, it stands out again', (await read()).shift === 0)

  // 8. Due today and past its day: the ring's own words for each, and nothing that loops.
  const due = await make('Hand in the essay', day(0))
  const late = await make('Renew the passport', day(-3))
  const someday = await v('goal:new', 'Learn to sail one day', null)
  await v('goal:beacon:set', someday, 'always')
  await wait(3500)
  const pressing = await read()
  await shot(notch, '8-pressing')
  for (const [id, want] of [[due, 'Today'], [late, '3past']]) check(`a ring reads ${want}`, pressing.rings.find((one) => one.key === `goal:${id}`) ? (await notch.evaluate((sel) => { const n = document.querySelector(`${sel} [data-ring-number]`); return `${n.querySelector('[data-roll]')?.getAttribute('aria-label') ?? n.firstChild.textContent}${n.querySelector('[data-ring-unit]')?.textContent ?? ''}` }, ringOf(id))) === want : false, JSON.stringify(pressing.rings))
  check('nothing in the notch loops', await notch.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && one.effect?.getTiming().iterations === Infinity).length) === 0)
  check('a goal with no day has no ring', !pressing.rings.some((one) => one.key === `goal:${someday}`))
  // Past its day, answered on its own card, and a click elsewhere at once: the card folded inside the six seconds it says
  // “Made it.” with its Undo, and the goal was left open, to ask again (22 Dec).
  await electron.evaluate(({ app }) => { globalThis.__made = []; app.on('haligtree:goal-made', () => globalThis.__made.push(Date.now())) })
  await notch.click(ringOf(late)); await wait(800)
  await notch.locator('[data-goal-card] button', { hasText: /^\s*Made it\s*$/ }).click(); await wait(300)
  const answered = await notch.evaluate(() => document.querySelector('[data-beacon-said]')?.innerText ?? '')
  await electron.evaluate(({ BrowserWindow }, id) => void BrowserWindow.fromId(id).emit('blur'), at.id); await wait(1200)
  const over = (await v('items', 'goal')).find((one) => one.id === late)
  check('a late goal answered “Made it” on its card, the card folded at once: the goal is ended', /Made it/.test(answered) && !(await isOpen()) && over?.closedHow === 'made it', JSON.stringify({ answered, how: over?.closedHow ?? 'still open' }))
  // The confetti waits until “Undo” has gone; one ticked by a slip and taken back in time plays nothing (the owner, 24 Dec).
  const early = await electron.evaluate(() => globalThis.__made.length)
  await wait(6200)
  const once = await electron.evaluate(() => globalThis.__made.length)
  await v('goal:close', someday, 'made it'); await wait(1500); await v('goal:reopen', someday); await wait(5600)
  const slip = await electron.evaluate(() => globalThis.__made.length)
  check('a goal reached plays its confetti once “Undo” has gone, and one taken back in time plays none', early === 0 && once === 1 && slip === 1, JSON.stringify({ early, once, slip }))

  // 9. The “+”: it says “New note”; pressed, a note out on the desktop to type in. Folded with a goal open, both fold at once.
  // The goal just ended takes its ring with it and the “+” moves up a place: pointed at once it stands still.
  await notch.waitForFunction((sel) => !document.querySelector(sel), ringOf(late), { timeout: 8000 }); await wait(700)
  // Today's yellow list, kept on screen since step 5, goes back into its ring: a new note stands clear of a card already
  // beside the strip, so it would stand under that one instead of level with the “+”.
  await electron.windows().find((w) => w.url().includes('type=today')).click('[data-sticky-close]'); await wait(1500)
  await notch.mouse.move(...await centre('plus')); await wait(500)
  const plusSays = (await read()).names
  check('the “+” says “New note”, and no other name is out', plusSays.length === 1 && plusSays[0].lines.join() === 'New note', JSON.stringify(plusSays))
  const before = (await cards()).map((one) => one.id)
  // Timed in main, from the press it hears to the card on the screen: the pointer has been on the “+” half a second and
  // more, as a hand's has, so its card is ready behind it (the owner, 23 Dec: "why is there such a delay in opening").
  // The main window is closed, as it is for whoever writes from the desk: a new card once waited 5 seconds for it.
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('view=home')).close())
  await electron.evaluate(({ ipcMain, BrowserWindow }) => {
    const out = () => BrowserWindow.getAllWindows().filter((win) => win.webContents.getURL().includes('view=sticky') && win.isVisible()).length
    ipcMain.prependOnceListener('notch:new-note', () => {
      const [from, was] = [performance.now(), out()]
      const look = setInterval(() => { if (out() > was || performance.now() - from > 9000) (clearInterval(look), (globalThis.qaNoteTook = Math.round(performance.now() - from))) }, 2)
    })
  })
  await wait(1500)
  await notch.click('[data-notch-ring="plus"]')
  // Typed in the moment the card is out, as a person does: nothing waited for but the card itself.
  for (let n = 0; n < 400 && (await electron.evaluate(() => globalThis.qaNoteTook ?? null)) === null; n++) await wait(10)
  const born = (await cards()).filter((one) => !before.includes(one.id))
  check('the “+” makes a new note on the desktop', born.length === 1, JSON.stringify(born))
  const fresh = pageOf(born[0]?.id)
  await fresh.keyboard.type('milk'); await wait(700)
  const took = await electron.evaluate(() => globalThis.qaNoteTook)
  check('it is there as the “+” is pressed (within 250 ms)', took <= 250, `${took} ms`)
  // Beside the strip and level with the “+”, not halfway across the screen (the owner, 23 Dec: "why does it open so far from the notch").
  const lies = (await cards()).find((one) => one.id === born[0].id).box
  const plusAt = await notch.evaluate(() => document.querySelector('[data-notch-ring="plus"]').getBoundingClientRect().top)
  const stands = (await places()).box
  const off = { fromStrip: at.area.x + at.area.width - 54 - (lies.x + lies.width - 20), fromPlus: Math.round(lies.y + 20 - stands.y - plusAt) }
  check('it stands beside the strip, 16 clear of it, level with the “+”', off.fromStrip === 16 && Math.abs(off.fromPlus) <= 2, JSON.stringify(off))
  check('the “+” no longer says its name over it', (await read()).names.length === 0)
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('view=home')).showInactive())
  check('that can be typed in at once', await fresh.evaluate(() => document.body.textContent?.includes('milk')))
  const first = (await read()).rings.find((one) => one.key.startsWith('goal:')).key
  await notch.click(`[data-notch-ring="${first}"]`); await wait(800)
  await notch.click(`[data-notch-ring="${first}"]`, { button: 'right' }); await wait(1000)
  const menu = electron.windows().find((w) => w.url().includes('view=menu'))
  await menu?.getByRole('menuitem', { name: /Fold every card/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(2000)
  const noteKey = `capture:${new URL(fresh.url()).searchParams.get('id')}`
  const all = await read()
  check('“Fold every card” with a goal open and a note out: the goal folds and the note is a ring', all.open === null && all.rings.some((one) => one.key === noteKey) && all.shape.w === 54, JSON.stringify(all.rings.map((one) => one.key)))
  // A note's ring: pressed, its card is out beside the notch, clear of it, and its ring gone.
  await notch.click(`[data-notch-ring="${noteKey}"]`); await wait(1500)
  const card = await electron.evaluate(({ BrowserWindow }, id) => { const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(`id=${id}`)); return { up: win.isVisible(), box: win.getBounds(), clear: win.qaOpacity ?? win.getOpacity() } }, noteKey.slice(8))
  check('its ring pressed, the note’s card is out beside the notch and clear of it, whole', card.up && card.clear === 1 && card.box.x + card.box.width - 20 <= at.area.x + at.area.width - 54 && !(await read()).rings.some((one) => one.key === noteKey), JSON.stringify(card))
  // A workspace switched with AeroSpace, every goal folded into a ring: AeroSpace parks the notch in the screen's corner,
  // and it is sent to the workspace in view, as an open card is (the owner, 17 Dec: "tends to disappear as i switch workspaces").
  const moved = await electron.evaluate(({ BrowserWindow, screen }) => {
    const cp = process.getBuiltinModule('child_process')
    const calls = (globalThis.qaAero = [])
    const pid = process.pid
    const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('view=notch'))
    const media = win.getMediaSourceId().split(':')[1]
    const exec = cp.execFile
    cp.execFile = function (file, args, ...rest) {
      if (!String(file).endsWith('/aerospace')) return exec.call(this, file, args, ...rest)
      calls.push(args.join(' '))
      const out = args[0] === 'list-workspaces' ? '2\n' : args[0] === 'list-windows' ? `${media}|${pid}|1\n` : ''
      setTimeout(() => rest.find((one) => typeof one === 'function')?.(null, out, ''), 5)
      return { kill() {} }
    }
    const { bounds } = screen.getPrimaryDisplay()
    win.setPosition(bounds.x + bounds.width - 1, bounds.y + bounds.height - 1)
    win.emit('moved')
    return media
  })
  await wait(1500)
  const sent = await electron.evaluate(() => globalThis.qaAero)
  check('every goal a ring and the workspace switched, the notch AeroSpace parked in the corner is sent to the workspace in view', sent.includes(`move-node-to-workspace --window-id ${moved} 2`), sent.join(' | '))

  // 10. The daily gem, on an ordinary morning (24 Dec). A test run never brings it by itself: haligtreeGem says the Mac was opened.
  // An app has the screen to itself first: it waits, and nothing of it is drawn.
  {
  const gemDay = (yes = true) => electron.evaluate((_all, now) => globalThis.haligtreeGem(now), yes)
  await electron.evaluate(() => { globalThis.haligtreeGemFull = true })
  const covered = await gemDay()
  check('the gem waits while an app is full screen', covered.due && !covered.shown, JSON.stringify(covered))
  await electron.evaluate(() => { globalThis.haligtreeGemFull = false })
  await gemDay(); await wait(3500)
  const gem = electron.windows().find((w) => w.url().includes('view=gem'))
  /** Where it is, whether its line is up, and the strip's keys in order. */
  const gemNow = async () => ({
    ...(await gemDay(false)),
    said: await gem.evaluate(() => document.querySelector('[data-gem-notice].on')?.textContent ?? null),
    drawn: await gem.evaluate(() => Number(getComputedStyle(document.querySelector('[data-gem-stamp]')).opacity) > 0.9),
    strip: (await read()).rings.map((one) => one.key)
  })
  const came = await gemNow()
  await shot(gem, '10-gem-corner')
  check('the first time the Mac is opened that day it comes up in the corner, not in the strip', came.place === 'corner' && came.drawn && !came.strip.includes('gem:today'), JSON.stringify(came))
  const corner = await gem.locator('[data-gem-corner]').boundingBox()
  const room = await gem.evaluate(() => [innerWidth, innerHeight])
  check('small, 24 from the screen’s right and foot', Math.round(corner.width) === 172 && Math.round(room[0] - corner.x - corner.width) === 24 && Math.round(room[1] - corner.y - corner.height) === 24, JSON.stringify({ corner, room }))
  // Closed by a slip of the hand, and brought back by the line it leaves.
  await gem.locator('[data-gem-press]').hover()
  await gem.getByRole('button', { name: 'Close it for today' }).click(); await wait(1000)
  const slip = await gemNow()
  await gem.getByRole('button', { name: 'Undo' }).click(); await wait(1300)
  const again = await gemNow()
  check('× closes it for the day with nothing in the strip, and “Undo” puts it back in the corner', slip.place === 'none' && !slip.drawn && /Closed for today/.test(slip.said) && !slip.strip.includes('gem:today') && again.place === 'corner' && again.drawn, JSON.stringify({ slip, again }))
  // Not now: into the strip after the first ring, the strip's other rings still as far apart.
  await gem.locator('[data-gem-press]').hover()
  await gem.getByRole('button', { name: /^Later today/ }).click(); await wait(1600)
  const kept = await gemNow()
  await notch.hover('[data-notch-ring="gem:today"]'); await wait(500)
  const keptNamed = (await read()).names.map((one) => one.lines.join(' '))
  await shot(notch, '10-gem-strip')
  check('“−” sends it to the strip, second there, named as it is pointed at', kept.place === 'kept' && !kept.shown && kept.strip[1] === 'gem:today' && keptNamed.includes('Today’s gem'), JSON.stringify({ kept, keptNamed }))
  // Pressed there it opens; Esc closes it, and opened and closed it is gone from the strip; ⌘Z brings it back.
  await notch.click('[data-notch-ring="gem:today"]'); await wait(1200)
  const read1 = await gemNow()
  await shot(gem, '10-gem-open')
  await gem.keyboard.press('Escape'); await wait(1000)
  const shut = await gemNow()
  await gem.keyboard.press('Meta+z'); await wait(1300)
  const redone = await gemNow()
  check('pressed there it opens, its place in the strip gone', read1.place === 'open' && read1.drawn && !read1.strip.includes('gem:today'), JSON.stringify(read1))
  check('opened and closed with Esc it leaves nothing in the strip, and ⌘Z brings it back open', shut.place === 'none' && !shut.strip.includes('gem:today') && redone.place === 'open' && redone.drawn, JSON.stringify({ shut, redone }))
  await gem.keyboard.press('Escape'); await wait(1000)
  // Wanted again in the afternoon: the first line of the menu bar's menu. Pressed until it has nothing more to show, it opens its note.
  const line = await electron.evaluate(() => { const one = globalThis.trayBuilt?.items[0]; one?.click(); return one?.label })
  await wait(1500)
  const fetched = await gemNow()
  for (let i = 0; i < 3 && (await gemDay(false)).place === 'open'; i++) { await gem.locator('[data-gem-face]').click(); await wait(1100) }
  const its = await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('view=home')).isVisible())
  const note = await h.evaluate(() => !!document.querySelector('[data-open]'))
  check('the menu bar’s first line brings it back until midnight, and pressed through it opens its note', line === 'Today’s gem' && fetched.place === 'open' && fetched.drawn && (await gemDay(false)).place === 'none' && its && note, JSON.stringify({ line, fetched, its, note }))
  // Its right-click menu: a thought about it, typed where the caret has landed; then its mark taken off, and put back.
  const fetch = () => electron.evaluate(() => { const one = globalThis.trayBuilt?.items[0]; if (one?.label === 'Today’s gem') one.click(); return one?.label })
  const choose = async (name) => {
    await gem.locator('[data-gem-face]').click({ button: 'right' }); await wait(700)
    await electron.windows().find((w) => w.url().includes('view=menu')).getByRole('menuitem', { name }).first().click({ timeout: 4000 }); await wait(1300)
  }
  await fetch(); await wait(1500)
  await choose('Add a thought')
  await h.keyboard.type('Gypsy kings said it better')
  const typed = await h.evaluate(() => document.activeElement?.closest('[data-plain-field]')?.textContent ?? null)
  check('“Add a thought” opens its note with the caret in the field for one', typed?.includes('Gypsy kings said it better'), String(typed))
  await fetch(); await wait(1500)
  await choose('Stop remembering')
  const off = { ...(await gemNow()), line: await fetch() }
  await gem.keyboard.press('Meta+z'); await wait(1500)
  const on = { ...(await gemNow()), line: await electron.evaluate(() => globalThis.trayBuilt?.items[0].label) }
  check('“Stop remembering” says so and takes it out of the menu bar, and ⌘Z makes it a gem again', /no longer a gem/.test(off.said) && off.place === 'none' && off.line !== 'Today’s gem' && on.place === 'open' && on.line === 'Today’s gem', JSON.stringify({ off, on }))
  await gem.keyboard.press('Escape'); await wait(1000)
  // Safe mode: nothing of it, in the menu bar either.
  await v('settings:set', { safeMode: true }); await wait(600)
  const safe = await electron.evaluate(() => globalThis.trayBuilt?.items.map((one) => one.label))
  await v('settings:set', { safeMode: false })
  check('safe mode keeps it out of the menu bar', !safe.includes('Today’s gem'), safe.slice(0, 4).join(' | '))
  }
} catch (error) {
  check(`the walk ran to its end (${String(error?.message ?? error).slice(0, 300)})`, false)
} finally {
  // Nothing this run started outlives it: the app it opened is closed here, and the harness kills it outright besides.
  await electron.close().catch(() => undefined)
}
done()
