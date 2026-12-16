// An everyday person with goals on the desktop, walked from the screen's edge inward: the discs at rest, the pills
// the pointer brings out, the card a click grows, logging from it, and every way of folding it back.
//
// Every way in (each way a goal gets on screen), and where this walk covers it:
//   1. its page's “Goal on screen” (Always)          : set here for every goal the walk makes (the same call the switch makes)
//   2. ⌘K “Goal on screen…”                           : the same setting by another door; walked by cmdk-every-hint
//   3. the welcome's goal question                     : welcome-steps (its card is this card: GoalCardPreview)
//   4. a card stuck by hand (the goal's menu)          : sandbox-works
//   5. the desk's “+” (a note, not a goal)             : step 9 here
// Each way it leaves: its card's − (back into its disc), Esc, a click away (steps 6), its right-click “Take it down”
// and its goal ending (sandbox-works), its page's “Keep this goal on screen: Off”.
// Every look it is drawn in: light and dark (QA_LOOK=dark), the stack on the right edge (the left by a carry: not walked).
//
// NOT YET AS A PERSON: the extra goals are made with the calls the Goals page itself makes (goal:new, goal:beacon:set),
// not through its “New goal” asker; and the pointer's nearness for the frame steps is stood in by
// globalThis.haligtreeStackNear, since every test window is parked off screen (the slow and the flung pointer are
// real pointer moves in the disc's own window, steps 3). A click away is heard by the app as the card's own window
// losing the keys (main's openCard). No test window ever holds the Mac's keys, so the walk says “you lost the keys” to
// that one window, found by its goal's id, as box-parity does for the capture box. What that cannot show: that the
// Mac really takes the keys from the card on a click elsewhere.
//   qa/run-one.sh out-gate desk-pills            (QA_SHOTS=<folder> keeps the pictures; default qa/local.noindex/shots/desk-pills)
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'
const { check, done } = checks()
const shots = process.env.QA_SHOTS ?? join(import.meta.dirname, 'local.noindex', 'shots', 'desk-pills')
mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1200, height: 860 })
const { h, v, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const stickies = () => electron.windows().filter((w) => w.url().includes('view=sticky'))
const goalWin = (id) => stickies().find((w) => w.url().includes('type=goal&') && w.url().includes(`id=${id}`))
// The pointer on one pill's disc (its window), or off them all: one pill is out at a time.
const keyOf = (w) => { const q = new URL(w.url()).searchParams; return `${q.get('type')}:${q.get('id')}` }
const near = (on, w) => electron.evaluate((_e, [on, key]) => globalThis.haligtreeStackNear(on, key), [on, w ? keyOf(w) : undefined])
const shot = (w, name) => w.screenshot({ path: join(shots, `${name}.png`), omitBackground: true }).catch(() => undefined)
const day = (n) => { const d = new Date(Date.now() + Number(process.env.HALIGTREE_QA_SHIFT ?? 0)); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// What a disc's window shows: its surface's box, its number, its words, whether any line is cut.
const read = (w) => w.evaluate(() => {
  const one = document.querySelector('[data-desk-pill]:not([data-desk-pill="plus"])')
  if (!one) return null
  const r = one.getBoundingClientRect()
  const lines = [...one.querySelectorAll('[data-pill-line]')].map((line) => line.textContent ?? '')
  const name = one.querySelector('[data-pill-name]')
  const numbers = [...document.querySelectorAll('[data-pill-number], [data-need-days]')].filter((el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && s.visibility !== 'hidden' && el.closest('[style*="visibility: hidden"]') === null })
  return { state: one.getAttribute('data-stack-near'), kind: one.getAttribute('data-desk-pill'), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, right: Math.round(innerWidth - r.right), number: (() => { const n = one.querySelector('[data-pill-number]'); const roll = n?.querySelector('[data-roll]'); return roll ? `${roll.getAttribute('aria-label') ?? ''}${n.querySelector('[data-pill-unit]')?.textContent ?? ''}` : n?.textContent?.trim() ?? '' })(), said: one.querySelector('[data-pill-said]')?.textContent ?? '', lines, cut: !!name && name.scrollWidth > name.clientWidth + 1, drawn: numbers.length, win: { w: innerWidth, h: innerHeight } }
})
// Frames every 50 ms from now until `ms` have passed: the surface's size in each, and a picture of each.
const frames = async (w, name, ms, pick = '[data-desk-pill]:not([data-desk-pill="plus"])') => {
  const out = []
  for (let n = 0; n * 50 <= ms && n < 40; n++) {
    out.push(await w.evaluate((sel) => {
      const el = [...document.querySelectorAll(sel)].find((one) => getComputedStyle(one).visibility !== 'hidden' && one.getBoundingClientRect().width > 0)
      if (!el) return null
      const r = el.getBoundingClientRect()
      const clip = getComputedStyle(el).clipPath
      const cut = /inset\(([\d.]+)px ([\d.]+)px ([\d.]+)px ([\d.]+)px/.exec(clip)
      const w = cut ? r.width - Number(cut[2]) - Number(cut[4]) : r.width
      const h = cut ? r.height - Number(cut[1]) - Number(cut[3]) : r.height
      const days = [...document.querySelectorAll('[data-pill-number], [data-need-days]')].filter((one) => { const b = one.getBoundingClientRect(); let at = one; while (at) { if (getComputedStyle(at).visibility === 'hidden') return false; at = at.parentElement } return b.width > 0 })
      return { w: Math.round(w), h: Math.round(h), numbers: days.length }
    }, pick))
    await shot(w, `${name}-${String(n * 50).padStart(4, '0')}ms`)
    await wait(50)
  }
  return out.filter(Boolean)
}
const onlyGrows = (list) => list.every((one, at) => at === 0 || (one.w >= list[at - 1].w - 1 && one.h >= list[at - 1].h - 1))
const onlyShrinks = (list) => list.every((one, at) => at === 0 || (one.w <= list[at - 1].w + 1 && one.h <= list[at - 1].h + 1))

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // The goals of the walk: the book's own Dune goal, a three-digit one, one due today, one past its day, and long names.
  const make = async (title, target) => { const id = await v('goal:new', title, target, day(-20)); await v('goal:beacon:set', id, 'always'); return id }
  const odyssey = await make('Read the whole Odyssey: 24 books', day(215))
  const long = await make('Write the first full draft of the long essay on memory and attention before the spring term', day(40))
  await wait(3500)
  const all = await v('items', 'goal')
  const dune = all.find((one) => /Dune/.test(one.title))
  check('the book has its Dune goal to walk with', !!dune, all.map((one) => one.title).join(' | '))

  // 1. At rest: each goal's disc is 40 by 40, inside the screen, and reads the days its Goals page says.
  await near(false); await wait(700)
  for (const [name, id, want] of [['dune', dune?.id, null], ['odyssey-215', odyssey, '215'], ['long-name', long, '40']]) {
    const w = goalWin(id)
    const at = w && await read(w)
    await (w && shot(w, `1-rest-${name}`))
    check(`at rest, “${name}” is a disc 40 by 40, 8 in from the edge`, !!at && at.state === 'disc' && Math.abs(at.w - 40) <= 0.5 && Math.abs(at.h - 40) <= 0.5 && at.right === 8, JSON.stringify(at))
    if (want) check(`“${name}” reads ${want}, the days its page says`, at?.number === want, at?.number)
  }
  // Inside the screen: each row's window ends at the screen's right edge (so its disc is 8 points inside it), and
  // its disc is between the menu bar and the Dock. Read as the app placed them (HALIGTREE_QA_VIRTUAL).
  const places = await electron.evaluate(({ BrowserWindow, screen }) => ({ area: screen.getPrimaryDisplay().workArea, rows: BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes('type=goal&')).map((w) => w.getBounds()) }))
  check('every disc stands inside the screen', places.rows.length === 3 && places.rows.every((b) => b.x + b.width === places.area.x + places.area.width && b.y + 8 >= places.area.y && b.y + 48 <= places.area.y + places.area.height), JSON.stringify(places))
  await c.go('goals'); await wait(600)
  const page = dune && await h.evaluate((id) => document.querySelector(`[data-need-card="${id}"] [data-need-days]`)?.textContent?.trim() ?? null, dune.id)
  const duneWin = dune && goalWin(dune.id)
  check('the Dune disc and its card on the Goals page say one number', !!page && (await read(duneWin))?.number === page, `page ${page}`)
  await h.screenshot({ path: join(shots, '1-goals-page.png') })
  // The disc is a true circle and its ring whole inside it, at a larger interface size too (the owner, 16 Dec: "does this
  // look right and even to you": a rounded square, its ring 44 across in a disc of 40 and cut at the top and outer side).
  if (duneWin) {
    const ring = await duneWin.evaluate(async () => {
      const root = document.documentElement, was = root.style.fontSize
      root.style.fontSize = '110%'
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const disc = document.querySelector('[data-desk-pill]'), ring = disc?.querySelector('[data-pill-ring]')
      const d = disc?.getBoundingClientRect(), r = ring?.getBoundingClientRect()
      const out = { corner: disc ? getComputedStyle(disc).cornerShape ?? 'not read' : null, disc: d && [d.left, d.top, d.right, d.bottom].map(Math.round), ring: r && [r.left, r.top, r.right, r.bottom].map(Math.round) }
      root.style.fontSize = was
      return out
    })
    check('the disc is a true circle, its ring whole inside it at a larger interface size', ['round', 'superellipse(1)'].includes(ring.corner) && !!ring.disc && !!ring.ring && ring.ring[0] >= ring.disc[0] && ring.ring[1] >= ring.disc[1] && ring.ring[2] <= ring.disc[2] && ring.ring[3] <= ring.disc[3], JSON.stringify(ring))
  }

  // 2. Three goals of their own; with five, the rest fold into one disc that says how many.
  const more = [await make('Run ten kilometres', day(60)), await make('Finish the pottery course', day(90))]
  await wait(3500)
  const goalsWin = stickies().find((w) => w.url().includes('type=goals'))
  const discs = stickies().filter((w) => w.url().includes('type=goal&'))
  check('five goals: three discs of their own', discs.length === 3, `${discs.length} goal windows`)
  const plusN = goalsWin && await read(goalsWin)
  await (goalsWin && shot(goalsWin, '2-plus-two'))
  check('and one disc that says “+2”', plusN?.number === '+2', JSON.stringify(plusN))
  for (const id of more) await v('goal:drop', id)
  await wait(2500)

  // 3. The pointer. Flung to the edge (one move, fast): nothing comes out. Coming slowly onto the disc: the pills do.
  if (duneWin) {
    const size = await duneWin.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    await duneWin.mouse.move(size.w - 200, 28); await duneWin.mouse.move(size.w - 1, 28); await wait(500)
    check('a pointer flung to the edge brings no pill out', (await read(duneWin))?.state === 'disc', JSON.stringify(await read(duneWin)))
    await duneWin.mouse.move(size.w - 300, 300); await wait(400)
    for (let x = size.w - 110; x <= size.w - 28; x += 5) { await duneWin.mouse.move(x, 28); await wait(25) }
    await wait(700)
    check('a pointer that slows onto the disc brings the pills out', (await read(duneWin))?.state === 'out', JSON.stringify(await read(duneWin)))
    await duneWin.mouse.move(size.w - 300, 300); await wait(900)
    check('and they go when it leaves', (await read(duneWin))?.state === 'disc')
  }

  // 4. The approach, frame by frame: each pill only grows; then no word cut, one right edge, the disc's number kept.
  await near(false); await wait(600)
  const before = duneWin && await read(duneWin)
  await near(true, duneWin)
  const coming = duneWin ? await frames(duneWin, '4-approach', 600) : []
  check('from the approach until it rests, the pill only grows', coming.length > 6 && onlyGrows(coming) && coming.at(-1).w > 100, JSON.stringify(coming.map((one) => one.w)))
  // A real pointer, as a hand brings it: from the clear room of the row's window slowly onto the disc. The window takes
  // the pointer back from the clear room and is given the hand its page asks for (the owner, 16 Dec: "why is it not
  // cursor pointer?"; a test run only counts it), and the disc it came to grows into its pill.
  {
    await near(false); await wait(500)
    const disc = await duneWin.evaluate(() => { const r = document.querySelector('[data-desk-pill]')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
    const before = await electron.evaluate(() => globalThis.haligtreeCursorGiven?.pointer ?? 0)
    await duneWin.mouse.move(5, 5); await wait(300)
    if (disc) for (let x = disc.x - 60; x <= disc.x; x += 5) { await duneWin.mouse.move(x, disc.y); await wait(30) }
    await wait(700)
    const after = await electron.evaluate(() => globalThis.haligtreeCursorGiven?.pointer ?? 0)
    const grown = (await read(duneWin))?.state
    check('a pointer brought slowly onto a disc: its window is given the hand as it takes the pointer back, and that disc grows', !!disc && after > before && grown === 'out', JSON.stringify({ disc, before, after, grown }))
    await duneWin.mouse.move(5, 5); await wait(500)
    await near(true, duneWin); await wait(700)
  }
  check('the number is drawn once in every frame of the approach', coming.every((one) => one.numbers === 1), JSON.stringify(coming.map((one) => one.numbers)))
  const outs = []
  for (const [name, id] of [['dune', dune?.id], ['odyssey', odyssey], ['long', long]]) {
    const w = goalWin(id)
    // Each in its turn: the pointer on this one's disc brings this one out, and the one before it folds.
    await near(true, w); await wait(700)
    const at = w && await read(w)
    outs.push(at)
    await (w && shot(w, `4-pill-${name}`))
    check(`“${name}”: its pill cuts no word`, !!at && !at.cut && at.lines.every((line) => !/\S…\S/.test(line)) && at.lines.length <= 2, JSON.stringify(at?.lines))
  }
  // Only the disc the pointer came to grows (the owner, 16 Dec: "why do they all open"): with the last one out, the
  // other two are discs again.
  const others = await Promise.all([dune?.id, odyssey].map(async (id) => { const w = goalWin(id); return w ? (await read(w))?.state : null }))
  check('one pill is out at a time: with the last one out, the others are discs', outs.at(-1)?.state === 'out' && others.every((one) => one === 'disc'), JSON.stringify({ last: outs.at(-1)?.state, others }))
  // Frosted glass (the owner, 16 Dec): the Mac's blur lies exactly under the disc, follows it out to its pill, and goes
  // from under a card, which is paper. Its tint keeps every word readable over a black and over a white desktop.
  // (Behind the window, so no picture here shows it: what is told to the Mac is read instead.)
  if (duneWin) {
    const glass = () => electron.evaluate(({ BrowserWindow }, id) => {
      const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(`id=${id}`))
      return globalThis.haligtreeGlass().find(([one]) => one === win?.id)?.[1].shapes.map((one) => one.map(Math.round)) ?? null
    }, dune.id)
    const look = () => duneWin.evaluate(() => {
      const pill = document.querySelector('[data-desk-pill]')
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const over = (ground, ...colours) => { pen.fillStyle = ground; pen.fillRect(0, 0, 1, 1); for (const one of colours) { pen.fillStyle = one; pen.fillRect(0, 0, 1, 1) } return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const lum = (rgb) => rgb.map((n) => n / 255).map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((sum, n, k) => sum + n * [0.2126, 0.7152, 0.0722][k], 0)
      const fill = getComputedStyle(pill).backgroundColor
      const words = [...pill.querySelectorAll('[data-pill-number], [data-pill-name], [data-pill-said]')].map((one) => getComputedStyle(one).color)
      const least = Math.min(...['#000', '#fff'].flatMap((ground) => words.map((ink) => { const [a, b] = [lum(over(ground, fill)), lum(over(ground, fill, ink))].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) })))
      const r = pill.getBoundingClientRect()
      return { box: [r.left, r.top, r.width, r.height].map(Math.round), fill, through: over('#000', fill).join() !== over('#fff', fill).join(), least: Math.round(least * 10) / 10, words }
    })
    const same = (shapes, at) => shapes?.length >= 1 && shapes[0].slice(0, 4).every((n, k) => Math.abs(n - at.box[k]) <= 1)
    await near(false); await wait(700)
    const disc = { glass: await glass(), ...(await look()) }
    await near(true, duneWin); await wait(800)
    const pill = { glass: await glass(), ...(await look()) }
    check('a disc is frosted glass, the blur exactly under it, and under the whole pill it grows into', disc.through && same(disc.glass, disc) && same(pill.glass, pill) && pill.box[2] > 100, JSON.stringify({ disc, pill }))
    check('every word on the glass keeps 4.5:1 over a black and a white desktop', disc.least >= 4.5 && pill.least >= 4.5, JSON.stringify([disc.least, pill.least, pill.fill, pill.words]))
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])', { timeout: 5000 }); await wait(1000)
    const card = { glass: await glass(), fill: await duneWin.evaluate(() => getComputedStyle(document.querySelector('[data-goal-card]')).backgroundColor) }
    check('its card is whole paper, with no blur left under it', card.glass?.length === 0 && !/\/\s*0?\.\d|rgba/.test(card.fill), JSON.stringify(card))
    await duneWin.keyboard.press('Escape'); await wait(1200)
    await near(true, duneWin); await wait(700)
  }
  await near(true, duneWin); await wait(700)
  check('“Finish Dune before film night” is whole on one line', outs[0]?.lines.length === 1 && /film night$/.test(outs[0].lines[0]), JSON.stringify(outs[0]?.lines))
  check('“Read the whole Odyssey: 24 books” is whole', outs[1]?.lines.join(' ') === 'Read the whole Odyssey: 24 books', JSON.stringify(outs[1]?.lines))
  check('a 91-letter name is two lines, ending after a whole word with an ellipsis', outs[2]?.lines.length === 2 && /\w…$/.test(outs[2].lines[1]) && 'Write the first full draft of the long essay on memory and attention before the spring term'.startsWith(`${outs[2].lines[0]} ${outs[2].lines[1].slice(0, -1)} `), JSON.stringify(outs[2]?.lines))
  check('the pills share one right edge, 8 in', outs.every((one) => one?.right === 8), JSON.stringify(outs.map((one) => one?.right)))
  check('one-line pills are one height (40); the two-line one 44', outs[0]?.h === 40 && outs[1]?.h === 40 && outs[2]?.h === 44, JSON.stringify(outs.map((one) => one?.h)))
  check('no window changed size as the pills came out', !!before && before.win.w === outs[0]?.win.w && before.win.h === outs[0]?.win.h, JSON.stringify([before?.win, outs[0]?.win]))
  // Never narrower than its card (300): a short name's pill rests at the card's width, so a click never widens it.
  check('every goal’s pill is as wide as its card at least (300)', outs.every((one) => one && one.w >= 299.5), JSON.stringify(outs.map((one) => one?.w)))
  check('the pill says the disc’s number in words', !!outs[0] && outs[0].said.startsWith(`${outs[0].number} day`), `${outs[0]?.number} / ${outs[0]?.said}`)

  // 5. A click: the pill grows into its card, frames every 50 ms; only ever larger; the number drawn once throughout.
  let opened = []
  if (duneWin) {
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])')
    opened = await frames(duneWin, '5-open', 600, '[data-goal-card]')
  }
  check('clicked, the surface only ever grows until it rests', opened.length > 6 && onlyGrows(opened) && opened.at(-1).w >= 298, JSON.stringify(opened.map((one) => `${one.w}x${one.h}`)))
  // "don't like expansion includes width" (the owner, 21 Nov): from the pill, the card opens downward only.
  check('clicked, the pill opens straight down: its width is the pill’s own in every frame', opened.length > 6 && opened.every((one) => Math.abs(one.w - outs[0].w) <= 1) && opened.at(-1).h > 200, `pill ${outs[0]?.w}; frames ${JSON.stringify(opened.map((one) => one.w))}`)
  check('the number is drawn once in every frame of the opening', opened.every((one) => one.numbers === 1), JSON.stringify(opened.map((one) => one.numbers)))
  const cardSays = duneWin && await duneWin.evaluate(() => ({ days: document.querySelector('[data-need-days]')?.textContent?.trim(), gone: document.querySelector('[data-need-logs]')?.textContent ?? '', next: document.querySelector('[data-goal-next]')?.textContent ?? '', grid: !!document.querySelector('[data-goal-grid] *'), tape: !!document.querySelector('[data-tape], .mf-tape'), log: !!document.querySelector('[data-need-log]') }))
  check('disc, pill and card say one number', !!cardSays && cardSays.days === outs[0]?.number, JSON.stringify(cardSays))
  check('the card keeps every fact: the share of time gone, the linked day, the grid of days, “Log progress”; and no tape', !!cardSays && /of the time gone/.test(cardSays.gone) && /Dune film night/.test(cardSays.next) && cardSays.grid && cardSays.log && !cardSays.tape, JSON.stringify(cardSays))
  await (duneWin && shot(duneWin, '5-card'))
  // The card's foot: the share of time gone and the logs on a line of their own, on the card's left edge, in the
  // size of the day's line, above “Log progress”, clear of the card's right edge, and no “·” ending or starting a line.
  const foot = duneWin && await duneWin.evaluate(() => {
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

  // 5b. Pointed at, nothing in the card moves: every part's box and the window, before, on it, and after.
  if (duneWin) {
    const boxes = () => duneWin.evaluate(() => [...document.querySelectorAll('[data-goal-card], [data-goal-card] [data-card-title], [data-goal-card] [data-need-days], [data-goal-card] [data-card-controls], [data-goal-card] [data-goal-next], [data-goal-card] [data-goal-grid], [data-goal-card] [data-need-log]')].map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10) }).concat([[innerWidth, innerHeight, 0, 0]]))
    const place = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes('type=goal&')).map((w) => w.getBounds()))
    const a = [await boxes(), await place()]
    await duneWin.hover('[data-goal-card] [data-card-title]'); await wait(600)
    const b = [await boxes(), await place()]
    await shot(duneWin, '5b-card-pointed-at')
    await duneWin.mouse.move(2, 2); await wait(600)
    const d = [await boxes(), await place()]
    const moved = (one, two) => JSON.stringify(one) !== JSON.stringify(two) && one[0].some((box, at) => box.some((n, i) => Math.abs(n - (two[0][at]?.[i] ?? 1e9)) > 1))
    check('pointed at, no part of the card and no window moves by more than 1px', !moved(a, b) && !moved(b, d) && JSON.stringify(a[1]) === JSON.stringify(b[1]) && JSON.stringify(b[1]) === JSON.stringify(d[1]), JSON.stringify({ a: a[0], b: b[0] }).slice(0, 380))
  }

  // 6. Each way back folds it, only ever smaller; a click on the disc right after opens it again, and never by itself.
  const isOpen = () => duneWin.evaluate(() => document.documentElement.hasAttribute('data-pill-open'))
  if (duneWin) {
    await duneWin.keyboard.press('Escape')
    const closing = await frames(duneWin, '6-fold-esc', 450, '[data-goal-card]')
    // Two pictures are enough to see it shrink: with the Mac busy the fold (about a third of a second) ends before a third is taken.
    check('Esc folds it, only ever smaller', closing.length >= 2 && onlyShrinks(closing), JSON.stringify(closing.map((one) => `${one.w}x${one.h}`)))
    await wait(900)
    check('folded, it is its disc again and stays one with the pointer where it lay', !(await isOpen()) && (await read(duneWin))?.state === 'disc', JSON.stringify(await read(duneWin)))
    await wait(1500)
    check('and it does not open by itself', !(await isOpen()))
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])'); await wait(900)
    check('a click on the disc right after opens it again', await isOpen())
    await duneWin.click('[data-sticky-close]'); await wait(1200)
    check('its − folds it', !(await isOpen()))
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])', { timeout: 5000 }); await wait(900)
    check('open again, for the click away', await isOpen())
    // The Dune card's own window, by its goal's id. (Every goal's row is one width, so the old pick, "the goal window
    // wider than 280", took whichever goal came first and told that one instead: 16 Dec, the card stayed open.)
    const told = await electron.evaluate(({ BrowserWindow }, id) => { const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('type=goal&') && w.webContents.getURL().includes(`id=${id}`)); win?.emit('blur'); return !!win }, dune.id)
    await wait(1200)
    check('a click away folds it', told && !(await isOpen()), `its window was told: ${told}`)
    // Opened three times and folded three ways: the app listens for a click away once, not once per opening.
    const heard = await electron.evaluate(({ BrowserWindow }, id) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(`id=${id}`))?.listenerCount('blur') ?? -1, dune.id)
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])', { timeout: 5000 }); await wait(900)
    const heardOpen = await electron.evaluate(({ BrowserWindow }, id) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(`id=${id}`))?.listenerCount('blur') ?? -1, dune.id)
    check('open, its window listens for a click away once; folded, not at all', heardOpen === heard + 1, `folded ${heard}, open ${heardOpen}`)
    await duneWin.keyboard.press('Escape'); await wait(1200)
  }

  // Step 7 starts from the disc, whatever happened above: a card still out is folded as a person would (Esc), and
  // waited for (capped), so a fault in one way of folding is one red line and never a timeout on the next click.
  if (duneWin) {
    for (let n = 0; n < 2 && (await isOpen()); n++) { await duneWin.keyboard.press('Escape'); await wait(1200) }
    const at = await read(duneWin)
    check('before logging, the goal is its disc or pill again, its card away', !(await isOpen()) && !!at && at.kind === 'folded', JSON.stringify(at))
  }

  // 7. “Log progress” from the card does what the Goals page's does: the goal's page, its log field taking the keys.
  if (duneWin) {
    await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])', { timeout: 5000 }); await wait(900)
    await duneWin.click('[data-need-log]', { timeout: 5000 }); await wait(1800)
    const field = await h.evaluate(() => ({ box: !!document.querySelector('[data-log-box]'), typing: !!document.activeElement?.closest('[data-log-box]') }))
    await h.keyboard.type('Read to chapter nine'); await h.keyboard.press('Enter'); await wait(1200)
    const logged = await h.evaluate(() => document.body.textContent?.includes('Read to chapter nine'))
    check('“Log progress” on the card opens the goal with its log field taking the keys, and the log is kept', field.typing && logged, JSON.stringify(field))
    await h.screenshot({ path: join(shots, '7-logged.png') })
  }

  // 8. Due today and past its day: the disc's own words for each, warm, and nothing blinking.
  const due = await make('Hand in the essay', day(0))
  const late = await make('Renew the passport', day(-3))
  await wait(3500); await near(false); await wait(600)
  for (const [name, id, want] of [['due-today', due, 'Today'], ['past', late, '3past']]) {
    const w = goalWin(id) ?? stickies().find((one) => one.url().includes(id))
    const at = w && await read(w)
    await (w && shot(w, `8-${name}`))
    check(`“${name}” reads ${want}`, at?.number.replace(/\s/g, '') === want, JSON.stringify(at))
    const still = w && await w.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && (one.effect?.getTiming().iterations ?? 1) === Infinity && one.effect?.target?.closest?.('[data-desk-pill]')).length)
    check(`“${name}” has nothing that loops`, still === 0, String(still))
  }

  // A goal with no day has no countdown to keep in sight (its page offers no “On screen”): no disc is made for it.
  const someday = await v('goal:new', 'Learn to sail one day', null)
  await v('goal:beacon:set', someday, 'always'); await wait(2500)
  check('a goal with no day has no disc', !goalWin(someday))

  // 9. The “+”: a disc of the same size with no number; with the pills out it says “New note”; pressed, a note to type in.
  const last = (await Promise.all(stickies().map(async (w) => ((await w.evaluate(() => !!document.querySelector('[data-desk-pill="plus"]'))) ? w : null)))).find(Boolean)
  const count = stickies().length
  if (last) {
    const plus = await last.evaluate(() => { const one = document.querySelector('[data-desk-pill="plus"]'); const r = one.getBoundingClientRect(); return { w: r.width, h: r.height, number: one.querySelector('[data-pill-number]')?.textContent ?? '' } })
    check('the “+” is a disc of the same size, with no number', Math.abs(plus.w - 40) <= 0.5 && Math.abs(plus.h - 40) <= 0.5 && plus.number === '', JSON.stringify(plus))
    // The pointer by the “+” itself brings the “+” out, and not the pill above it in the same window.
    await near(true, last)
    const plusAt = await last.evaluate(() => { const r = document.querySelector('[data-desk-pill="plus"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    await last.mouse.move(plusAt.x - 4, plusAt.y); await last.mouse.move(plusAt.x, plusAt.y); await wait(700)
    const pair = await last.evaluate(() => [...document.querySelectorAll('[data-desk-pill]')].map((one) => `${one.getAttribute('data-desk-pill')}:${one.getAttribute('data-stack-near')}`))
    check('the pointer by the “+”: the “+” is out and the pill above it is a disc', pair.includes('plus:out') && pair.filter((one) => one.endsWith(':out')).length === 1, pair.join(' '))
    check('with the pills out it says “New note”', (await last.evaluate(() => document.querySelector('[data-desk-pill="plus"] [data-pill-line]')?.textContent)) === 'New note')
    await shot(last, '9-plus-pill')
    // The hand over every part of a pill and of the “+” (the owner, 16 Dec: "why is it not cursor pointer?"): read at the
    // point itself, so anything laid over the pill that brings the arrow back is caught.
    const hands = await last.evaluate(() => [...document.querySelectorAll('[data-desk-pill]')].flatMap((pill) => {
      const r = pill.getBoundingClientRect()
      return [0.1, 0.5, 0.9].map((share) => {
        const x = r.left + r.width * share, y = r.top + r.height / 2
        const under = document.elementFromPoint(x, y)
        return { pill: pill.getAttribute('data-desk-pill'), share, cursor: under ? getComputedStyle(under).cursor : 'nothing there', under: under ? `${under.tagName.toLowerCase()}${[...under.attributes].filter((one) => one.name.startsWith('data-')).map((one) => `[${one.name}]`).join('')}` : null, inPill: !!under && pill.contains(under) }
      })
    }))
    check('the hand shows over every part of each pill and of the “+”', hands.length >= 6 && hands.every((one) => one.cursor === 'pointer' && one.inPill), JSON.stringify(hands.filter((one) => one.cursor !== 'pointer' || !one.inPill).slice(0, 3)))
    await last.click('[data-desk-pill="plus"]'); await wait(2500)
    const note = stickies().find((w) => w.url().includes('type=capture') && !w.url().includes('pill'))
    check('the “+” makes a new note on the desktop', stickies().length === count + 1)
    const fresh = stickies().at(-1)
    await fresh.keyboard.type('milk'); await wait(500)
    check('that can be typed in at once', await fresh.evaluate(() => document.body.textContent?.includes('milk')),
      JSON.stringify(await fresh.evaluate(() => ({ url: location.search.slice(0, 70), focus: document.hasFocus(), on: document.activeElement ? `${document.activeElement.tagName}.${String(document.activeElement.className).slice(0, 40)}` : null, editors: document.querySelectorAll('.tiptap').length, editable: document.querySelector('.tiptap')?.getAttribute('contenteditable') ?? null, words: document.body.innerText.slice(0, 60) }))))
    // The new note open, a goal grown out of its disc, and “Fold every card into its pill” from the goal's own menu (the
    // owner, 16 Dec: "clicking the fold option of the sticky is moving things to different locations or glitching the
    // goal open and shut"): both are discs, the goal's card never moves while it is out, and neither opens again.
    if (duneWin) {
      // Its card may still be out from “Log progress”.
      for (let n = 0; n < 2 && (await isOpen()); n++) { await duneWin.keyboard.press('Escape'); await wait(1200) }
      await duneWin.click('[data-desk-pill]:not([data-desk-pill="plus"])', { timeout: 5000 }); await wait(1200)
      const out = await isOpen()
      await duneWin.evaluate(() => {
        const seen = (window.__foldSeen = [])
        const end = performance.now() + 5000
        const look = () => {
          const card = document.querySelector('[data-goal-card]')?.getBoundingClientRect()
          seen.push({ open: document.documentElement.hasAttribute('data-pill-open'), x: Math.round(screenX + (card?.right ?? 0)), y: Math.round(screenY + (card?.top ?? 0)) })
          if (performance.now() < end) setTimeout(look, 30)
        }
        look()
      })
      await duneWin.locator('[data-goal-card]').click({ button: 'right', position: { x: 60, y: 120 } }); await wait(1000)
      const menu = electron.windows().find((w) => w.url().includes('view=menu'))
      await menu?.getByRole('menuitem', { name: /Fold every card/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(4500)
      const seen = await duneWin.evaluate(() => window.__foldSeen)
      const turns = seen.filter((one, at) => at && one.open !== seen[at - 1].open).length
      const places = [...new Set(seen.filter((one) => one.open).map((one) => `${one.x},${one.y}`))]
      const noteIs = await read(fresh)
      check('“Fold every card” with a goal out of its disc and a note open: both fold, the goal never moving while it is out, and nothing opens again',
        out && !(await isOpen()) && turns === 1 && places.length === 1 && noteIs?.kind === 'folded', JSON.stringify({ out, turns, places, note: noteIs }))
    } else check('a goal to fold with the note', false)
    if ((await read(fresh))?.kind !== 'folded') await fresh.evaluate(() => window.api.pinSticky(false)); await wait(1500)
    check('folded, the new note is a disc in the column', (await read(fresh))?.state !== undefined && Math.abs(((await read(fresh))?.w ?? 0) - 40) <= 0.5 || (await read(fresh))?.state === 'out', JSON.stringify(await read(fresh)))
  } else check('the stack has its “+”', false, JSON.stringify(await Promise.all(stickies().map(async (w) => ({ w: (/type=(\w+)/.exec(w.url())?.[1] ?? '?') + ':' + (/id=([\w]{4})/.exec(w.url())?.[1] ?? '') + ':' + (/nth=(\d+)/.exec(w.url())?.[1] ?? ''), ...(await w.evaluate(() => ({ p: [...document.querySelectorAll('[data-desk-pill]')].map((one) => one.getAttribute('data-desk-pill')).join('+'), v: document.visibilityState[0] })).catch((e) => ({ err: String(e).slice(0, 60) }))) })))))
} catch (error) {
  check(`the walk ran to its end (${String(error?.message ?? error).slice(0, 300)})`, false)
} finally {
  // Nothing this run started outlives it: the app it opened is closed here, and the harness kills it outright besides.
  await electron.close().catch(() => undefined)
}
done()
