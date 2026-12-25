// batch: own launch, it lays the example book down afresh on its own Sunday (sandbox({ weekday }))
// The digest, one page every way to it opens (digest-page.tsx), on a Sunday evening, by three people:
// - QA_ONLY=page: an everyday reader. What they kept today is counted for what it is (a photo, not a screenshot; a line
//   out of a book, not a word of theirs); the stamp in the sidebar's corner says one of the page's own figures and rests
//   while they work; the page read, a gem looked at over it, one thing set for next week, the year from the same page.
// - QA_ONLY=page QA_FIRST=1: a first-timer who has put nothing in yet. It says so in words, with no row of noughts.
// - QA_ONLY=pieces: somebody who keeps the week's ticket and writes to next week, twice, with a change of mind between; and
//   the day such a note comes, on Home.
// (The digest was a slideshow until 24 Dec; its walk is in git with it, last whole at 24ce4b12f.)
//   qa/run-one.sh out-x digests QA_ONLY=page|pieces [QA_FIRST=1] [QA_LOOK=dark] [QA_WIDTH=620] [QA_SHOTS=/some/folder]
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { crc32 } from 'node:zlib'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const FIRST = !!process.env.QA_FIRST
if (FIRST) {
  process.env.QA_ARGS = ''
  process.env.QA_DATA = mkdtempSync(join(process.env.QA_DATA ? dirname(process.env.QA_DATA) : tmpdir(), 'digests-first-'))
}
const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const PIECES = process.env.QA_ONLY === 'pieces'
const LOOK = process.env.QA_LOOK ?? 'light'
const WIDTH = Number(process.env.QA_WIDTH) || 1300
const { check, done } = checks()
const s = await sandbox({ width: WIDTH, height: 860, at: '19:30', weekday: 0, seeded: !FIRST })
const { h, v } = s
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
// `of`: one part of the page alone (a locator), for a picture of that part; the whole window without it.
const shot = async (name, of = h) => {
  if (SHOTS) await of.screenshot({ path: join(SHOTS, `${name}-${LOOK}.png`), timeout: 10000 }).catch((error) => console.log(`shot ${name} not taken: ${error.message.split('\n')[0]}`))
}
/** The week's digest, from ⌘K. */
const openWeek = async () => {
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type('Your week’s digest'); await wait(900)
  await h.locator('div[aria-label="Search"] button', { hasText: 'Your week’s digest' }).first().click()
}

/** What is kept today, counted for what it is: a photo and a screenshot, then a line lifted out of a book. */
const keptToday = async () => {
  const week = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `week:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  // The Mac looks at a new picture in its own time, a quiet minute: asked for now, and again until it has seen them all,
  // the example book's too (counted with some unseen, two pictures became nine). A Mac that has to make its reader ready
  // first took 40 s over one picture (24 Dec, 11:42): waited out, at most four minutes, so none is still unread as it is
  // counted, and no reading runs on under the frames timed after it.
  const seen = async () => {
    await v('pictures:sight-now')
    const from = Date.now()
    let r = await v('report', week)
    while (r.pictures.left && Date.now() - from < 240000) (await wait(1000), r = await v('report', week))
    if (Date.now() - from > 30000) console.log(`(the Mac took ${Math.round((Date.now() - from) / 1000)} s to read the pictures, ${r.pictures.left} left)`)
    return r
  }
  const before = await seen()
  // macOS writes “Screenshot” inside each one it takes, and by that mark it is no picture of yours, however few words are
  // in it (the owner, 22 Dec: "how do you decide that its a screenshot").
  const plain = async (hue) => Buffer.from(await h.evaluate(async (hue) => {
    const canvas = new OffscreenCanvas(480, 320)
    const g = canvas.getContext('2d')
    const sky = g.createLinearGradient(0, 0, 480, 320)
    ;[0, 0.5, 1].forEach((at) => sky.addColorStop(at, `hsl(${hue + at * 40} 55% ${30 + at * 40}%)`))
    g.fillStyle = sky; g.fillRect(0, 0, 480, 320)
    return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()).toBase64()
  }, hue), 'base64')
  const chunk = Buffer.concat([Buffer.from('tEXt'), Buffer.from('Comment\0Screenshot', 'latin1')])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(chunk)); const size = Buffer.alloc(4); size.writeUInt32BE(chunk.length - 4)
  const taken = await plain(20)
  const [photo, screenshot] = [await plain(200), Buffer.concat([taken.subarray(0, 33), size, chunk, crc, taken.subarray(33)])]
  const kept = await Promise.all([photo, screenshot].map((bytes) => h.evaluate(async (data) => {
    const src = await window.api.saveImage('image/png', Uint8Array.fromBase64(data))
    await window.api.captures.create({ body: { type: 'doc', content: [{ type: 'image', attrs: { src } }] } })
    return src
  }, bytes.toString('base64'))))
  const line = 'The sea is everything, and it covers seven tenths of the globe, and its breath is pure and healthy, an immense desert where a man is never lonely at all.'
  await v('gem:from', line, { medium: 'Twenty Thousand Leagues Under the Seas', passage: 'p. 65' })
  const after = await seen()
  const newest = after.pictures.newest.map((one) => one.src)
  check('a photo kept today is one of your pictures, and a screenshot is not, told by the mark macOS puts in it', after.pictures.n === before.pictures.n + 1 && newest.includes(kept[0]) && !newest.includes(kept[1]), JSON.stringify({ before: before.pictures.n, after: after.pictures.n, left: after.pictures.left }))
  check('a line kept out of a book is a gem you made, and not a word you wrote', after.gems.made.n === before.gems.made.n + 1 && after.words.n === before.words.n, JSON.stringify({ gems: [before.gems.made.n, after.gems.made.n], words: [before.words.n, after.words.n] }))
}
/** The stamp in the sidebar's corner, while they write: what it says, that it rests, and its “Not now”. */
const cornerStamp = async () => {
  await s.go('articles')
  const corner = h.locator('[data-wrap-corner]').first()
  // A narrow window folds the sidebar to its icons, which carry no corner card.
  const wide = ((await h.locator('aside').first().boundingBox())?.width ?? 0) > 160
  const came = await corner.waitFor({ timeout: 10000 }).then(() => true, () => false)
  if (!wide) return check('a narrow window’s sidebar is its icons, with no stamp among them', !came)
  if (!came) return check('away from Home, the stamp that says a digest is out is in the sidebar’s corner', false, await h.locator('aside').first().innerText())
  // Its big figure is one the page has, in the page's own count (24 Dec: it said “CAUGHT” of a number nothing else had),
  // and with what was kept since it came out: pointed at, as a hand on its way to press it does.
  await corner.hover(); await wait(2500)
  const [id, said] = [await corner.getAttribute('data-wrap-corner'), (await corner.locator('[data-wrap-ticket] [aria-label]').getAttribute('aria-label')).split(': ').at(-1)]
  const r = await v('report', id)
  const own = [r.words.n, r.added.n, r.gems.made.n, r.pages.n, r.tasks.n, r.cards.n].filter(Boolean)
  check('the stamp’s big figure is one of its page’s own', own.includes(Number(/\d[\d,]*/.exec(said)?.[0].replaceAll(',', ''))), JSON.stringify({ id, said, own }))
  // At rest while they work: its foil woke at every change in the book, all through a study session (row 710).
  await h.mouse.move(WIDTH - 200, 400); await wait(2500)
  await h.evaluate(() => {
    window.__drawn = 0
    for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ['drawArrays', 'drawElements']) {
      const draw = kind.prototype[name]
      kind.prototype[name] = function (...how) { if (this.canvas.closest?.('[data-wrap-corner]')) window.__drawn++; return draw.apply(this, how) }
    }
  })
  for (const words of ['Oil the bicycle chain', 'Buy lamp oil', 'Post the letter']) (await v('task:add', words), await wait(500))
  const drawn = await h.evaluate(() => window.__drawn)
  check('three tasks written, the stamp’s foil draws nothing', drawn === 0, `${drawn} drawings`)
  // “Not now”, shown on hover: its disc and its ✕ apart in lightness (the owner, 20 Dec, "look at the x": a blank pale disc).
  await corner.hover(); await wait(400)
  const away = await h.evaluate(() => {
    const button = document.querySelector('[data-wrap-away]'), mark = button?.querySelector('svg')
    if (!mark) return null
    const paint = (color) => {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      c.fillStyle = '#808080'; c.fillRect(0, 0, 1, 1); c.fillStyle = color; c.fillRect(0, 0, 1, 1)
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data
      return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
    }
    return { disc: paint(getComputedStyle(button).backgroundColor), ink: paint(getComputedStyle(mark).color) }
  })
  check(`${LOOK}: the corner’s “Not now” ✕ stands out from its disc`, !!away && Math.abs(away.disc - away.ink) >= 70, JSON.stringify(away))
  await shot('corner')
}

/** The plain page, once every part of it is drawn: its report's id. */
const pageUp = async () => {
  await h.waitForSelector('[data-digest-page][data-whole]', { timeout: 15000 })
  return h.locator('[data-digest-page]').getAttribute('data-wrap-story')
}
const partsNow = () => h.evaluate(() => [...document.querySelectorAll('[data-digest-page] [data-part]')].map((one) => one.dataset.part))
const spills = () => h.evaluate(() => { const box = document.querySelector('[data-digest-page] [data-page-scroll]'); return box.scrollWidth - box.clientWidth })
const scrolled = () => h.evaluate(() => Math.round(document.querySelector('[data-digest-page] [data-page-scroll]').scrollTop))
/** Sunday evening, writing: the stamp in the sidebar pressed, the page read, a gem looked at, and next week given one thing. */
const everydayWeek = async () => {
  await keptToday()
  await cornerStamp()
  // Late in December the year's is out beside it, and has the corner first: the week is opened from ⌘K then.
  const stamp = h.locator('[data-wrap-corner^="week:"] button').first()
  await ((await stamp.count()) ? stamp.click() : openWeek())
  const id = await pageUp()
  const report = await v('report', id)
  // Read by the keys, as any page of the app: j down, k up.
  await h.keyboard.press('j'); await wait(700)
  const down = await scrolled()
  await h.keyboard.press('k'); await wait(700)
  check('j goes down the page and k back up', down > 60 && (await scrolled()) < 2, String(down))
  const said = async (name) => { const one = h.locator(`[data-digest-page] [data-count="${name}"] [data-figure]`).first(); await one.scrollIntoViewIfNeeded(); await wait(1200); return (await one.innerText()).replace(/\s+/g, '') }
  const counts = [['Words you wrote', report.words.n], ['Gems you made', report.gems.made.n], ['Pages you read', report.pages.n], ['Cards you answered', report.cards.n], ['Tasks you finished', report.tasks.n]].filter(([, n]) => n).slice(0, 3)
  const read = []
  for (const [name, n] of counts) read.push([name, await said(name), n.toLocaleString('en')])
  check('three figures on the page are the report’s own', read.length === 3 && read.every(([, seen, is]) => seen === is), JSON.stringify(read))
  // A deck's name was cut short beside a chart with room for all of it (24 Dec).
  const cut = await h.evaluate(() => [...document.querySelectorAll('[data-digest-page] [data-chart="slope"] i')].filter((one) => one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent))
  check('every deck’s name in “How many you got right, deck by deck” is whole', !cut.length, cut.join(', '))
  check('the page never scrolls sideways', (await spills()) <= 1, String(await spills()))
  await shot('page-week')
  const gem = h.locator('[data-digest-page] [data-part="Your gems"] button[data-digest-opens^="capture:"]').first()
  await gem.scrollIntoViewIfNeeded(); await wait(500)
  const [name, place] = [await gem.locator('[data-whole]').getAttribute('data-whole').catch(() => null), await scrolled()]
  await gem.click()
  await h.waitForSelector('[data-over-page]', { timeout: 8000 }); await wait(1200)
  const over = await h.evaluate(() => { const r = document.querySelector('[data-over-page]').getBoundingClientRect(); return { onTop: !!document.elementFromPoint(r.x + r.width / 2, r.y + 20)?.closest('[data-over-page]'), text: document.querySelector('[data-over-page]').innerText.slice(0, 300) } })
  check('a gem pressed opens over the page', over.onTop, JSON.stringify({ name, ...over }))
  await shot('page-gem')
  // Written in there, its own menus stand in front of both pages: the list a “/” opens and the right-click menu. Each goes with one Esc, the note staying.
  await h.locator('[data-over-page] .ProseMirror:not([data-thought-dock] *) p').last().click(); await h.keyboard.press('Meta+ArrowDown'); await h.keyboard.press('Enter'); await h.keyboard.type('/', { delay: 30 }); await wait(700)
  const front = (sel) => h.evaluate((sel) => {
    const at = [...document.querySelectorAll(sel)].find((one) => one.checkVisibility() && one.getBoundingClientRect().height > 40)?.getBoundingClientRect()
    return !!at && !!document.elementFromPoint(at.x + at.width / 2, at.y + Math.min(at.height / 2, 60))?.closest(sel)
  }, sel)
  const slash = await front('.tiptap-slash-menu, [data-selector="tiptap-slash-dropdown-menu"]')
  await shot('page-gem-slash')
  await h.keyboard.press('Escape'); await h.keyboard.press('Backspace'); await h.keyboard.press('Backspace'); await wait(300)
  await h.locator('[data-over-page] .ProseMirror:not([data-thought-dock] *) p').last().click({ button: 'right' }); await wait(500)
  const right = await front('[role="menu"][data-state="open"]')
  await shot('page-gem-menu')
  await h.keyboard.press('Escape'); await wait(400)
  check('in a note open over the digest, the “/” list and the right-click menu stand in front, and Esc closes the menu, not the note', slash && right && (await h.locator('[data-over-page]').count()) === 1, JSON.stringify({ slash, right }))
  await h.keyboard.press('Escape'); await wait(300)
  if (await h.locator('[data-over-page]').count()) await h.keyboard.press('Escape')
  await h.waitForSelector('[data-over-page]', { state: 'detached', timeout: 5000 })
  check('Esc puts the gem away and the page is where it was', (await h.locator('[data-digest-page]').count()) === 1 && Math.abs((await scrolled()) - place) <= 1, JSON.stringify({ place, now: await scrolled() }))
  // The one thing for next week, on its line, kept with Return.
  const thing = 'Finish the chapter on tides'
  const line = h.locator('#mf-dg-target')
  await line.scrollIntoViewIfNeeded()
  await line.fill(thing); await line.press('Enter')
  await h.waitForSelector('[data-digest-target="set"]', { timeout: 5000 })
  await shot('page-target')
  // A year of a full book, from the same page: no frame of it is held up (nor by the walk's own camera).
  await s.holdFrames(true); await wait(600)
  await h.evaluate(() => {
    const seen = (window.__gaps = { most: 0, on: true, again: [] })
    // Two things that held it up: the whole look put on again, and the light on its ticket given a canvas of another size.
    new MutationObserver((all) => { for (const m of all) if (m.target === document.documentElement ? m.attributeName === 'data-paper' : m.target.closest('[data-film]')) seen.again.push(m.attributeName) })
      .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-paper', 'width', 'height'] })
    let last = performance.now()
    const tick = (now) => { seen.most = Math.max(seen.most, now - last); last = now; if (seen.on) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  await h.locator('[data-digest-span="year"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="year:"][data-whole]', { timeout: 20000 })
  const most = await h.evaluate(() => ((window.__gaps.on = false), Math.round(window.__gaps.most)))
  check('the year opens with no frame over 34 ms', most <= 34, `${most} ms`)
  const again = await h.waitForFunction(() => document.querySelector('[data-film]'), null, { timeout: 5000 }).then(() => wait(300)).then(() => h.evaluate(() => window.__gaps.again), () => ['no light came'])
  check('nothing of the year is drawn twice: the look is not put on again, nor the light’s canvas made again', !again.length, again.join(', '))
  await s.holdFrames(false)
  await shot('page-year')
  await h.locator('[data-digest-page] [data-page-scroll]').focus()
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
  await s.go('alltasks')
  check('what was written for next week is in Tasks', (await h.getByText(thing).count()) > 0)
}
/** A first-timer opens the week's digest before there is anything in it: it says so in words, and has no row of noughts. */
const emptyWeek = async () => {
  await openWeek()
  const report = await v('report', await pageUp())
  const parts = await partsNow()
  const text = await h.locator('[data-digest-page]').innerText()
  check('an empty week says it in words, as your first', /Your first week/.test(text) && /You didn’t write on any day/.test(text), text.slice(0, 200))
  check('only what there is something in has a part, and the last is for next week', !parts.includes('What you wrote') && parts.includes('Your gems') === !report.gems.ever && parts.at(-1) === 'For next week', JSON.stringify(parts))
  check('nothing on it is counted as none the week before', !/None the week before|\b0 the week before/.test(text))
  await shot('page-first')
  // The wrong thing pressed: “Set it” with nothing written does nothing, and the year is one press away and back.
  check('there is nothing to set until something is written', await h.locator('[data-digest-target] button').isDisabled())
  await h.locator('[data-digest-span="year"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="year:"][data-whole]', { timeout: 15000 })
  await h.locator('[data-digest-span="week"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="week:"][data-whole]', { timeout: 15000 })
  await h.locator('[data-digest-close]').click()
  await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
}

// The page's two printed pieces: the ticket saved, the calendar turned, a note written, taken off, put back, changed, and a
// second one written.
const printedPieces = async () => {
  const folder = mkdtempSync(join(tmpdir(), 'ticket-'))
  await s.electron.evaluate((_, folder) => { globalThis.nativeDialog.showSaveDialog = async (_owner, options) => { const asked = options ?? _owner; globalThis.qaSaved = asked.defaultPath; return { canceled: false, filePath: `${folder}/ticket.png` } } }, folder)
  await openWeek()
  const ticket = h.locator('[data-digest-ticket="week"]')
  await ticket.waitFor({ timeout: 15000 })
  await ticket.scrollIntoViewIfNeeded(); await wait(2600)
  // Its numbers have rolled in and are whole: what it says to a screen reader is what stands on it.
  const read = await ticket.evaluate((one) => ({ said: one.getAttribute('aria-label'), rolled: [...one.querySelectorAll('.dt-held .mf-roll')].map((n) => n.textContent), held: Number(one.dataset.held) }))
  check('the week’s ticket carries each count once, rolled in and whole', read.rolled.length === read.held && read.held > 0 && read.rolled.every((n) => read.said.includes(`: ${n}`)), JSON.stringify(read))
  await shot('pieces-ticket', ticket)
  check('the digest has no choice of colours: its charts are in the theme’s own', !/Graph colours/.test(await h.locator('[data-digest-page]').innerText()))
  // Printed to keep: it comes out of its machine a pull at a time, and only then are there keys to press.
  await h.locator('[data-ticket-get]').click()
  const room = h.locator('[data-ticket-out]')
  const outAt = () => h.evaluate(() => { const mouth = document.querySelector('.mf-tout-mouth')?.getBoundingClientRect(); const stock = document.querySelector('.mf-tout .dt-stock')?.getBoundingClientRect(); return mouth && stock ? Math.round((100 * (stock.bottom - mouth.top)) / stock.height) : null })
  await wait(900); const part = await outAt(); await shot('pieces-printing')
  check('“Get your ticket” prints it: part of the way out, its keys not there yet', part > 5 && part < 95 && await h.locator('.mf-tout-keys').evaluate((one) => one.inert), `${part}% out`)
  await h.waitForSelector('[data-ticket-out="out"]', { timeout: 8000 }); await wait(1700)
  await shot('pieces-out')
  check('out, the whole of it is in sight and “Save picture” has the keys', (await outAt()) === 100 && await h.evaluate(() => document.activeElement?.hasAttribute('data-ticket-save')), `${await outAt()}% out`)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-ticket-save="saved"]', { timeout: 15000 }); await wait(400)
  await shot('pieces-kept')
  const png = readFileSync(join(folder, 'ticket.png'))
  if (SHOTS) writeFileSync(join(SHOTS, 'pieces-ticket-saved.png'), png)
  const named = await s.electron.evaluate(() => globalThis.qaSaved)
  check('“Save picture” keeps the whole ticket, 2,160 across, its file named for the app and the week', png.readUInt32BE(16) === 2160 && png.readUInt32BE(20) === 820 && png.length > 200_000 && /^Haligtree digest · Week \d+, \d{4}\.png$/.test(named), `${named}, ${png.readUInt32BE(16)} by ${png.readUInt32BE(20)}, ${png.length} bytes`)
  check('whose ticket it is stands on it', (await room.locator('.dt-maker').innerText()).trim() === 'Haligtree')
  await h.locator('[data-ticket-show]').click(); await wait(200)
  check('“Show in Finder” points at the file just saved', (await s.electron.evaluate(() => globalThis.opened.at(-1))) === join(folder, 'ticket.png'))
  // Esc leaves the ticket and not the digest under it, and the key that opened it has the focus again.
  await h.keyboard.press('Escape'); await room.waitFor({ state: 'detached', timeout: 5000 }); await wait(200)
  check('Esc puts the ticket away and leaves you on the digest', await h.locator('[data-digest-page]').isVisible() && await h.evaluate(() => document.activeElement?.hasAttribute('data-ticket-get')))
  // Pressed itself, and pressed again before it is out: it is there at once.
  await ticket.click(); await room.waitFor({ timeout: 3000 }); await wait(500); await h.mouse.click(20, 400)
  await h.waitForSelector('[data-ticket-out="out"]', { timeout: 700 }).then(() => check('a press while it prints has it out at once', true), () => check('a press while it prints has it out at once', false))
  await h.locator('[data-ticket-close]').click(); await room.waitFor({ state: 'detached', timeout: 5000 })

  const post = h.locator('[data-note-to-next]')
  const line = () => h.locator('[data-letter-line]')
  const pins = () => h.locator('[data-note-to-next] [data-wrap-letter-pin]')
  const landed = () => h.waitForSelector('[data-note-to-next="sent"]', { timeout: 15000 })
  await post.scrollIntoViewIfNeeded(); await wait(600)
  // The wrong thing first: sent with nothing on it, the caret goes to the card and nothing is sent.
  await h.locator('[data-letter-send]').click(); await wait(300)
  const nothing = await h.evaluate(() => ({ at: document.activeElement?.hasAttribute('data-letter-field'), sent: document.querySelectorAll('[data-letter-line]').length }))
  check('“Send it” with nothing written puts the caret on the card and sends nothing', nothing.at && nothing.sent === 0, JSON.stringify(nothing))
  await h.keyboard.type('See you on Sunday.')
  // The longest a frame was held while it folded, flew and the calendar turned.
  const held = h.evaluate(() => new Promise((done) => { let last = performance.now(), worst = 0; const end = last + 6000; const each = (now) => { worst = Math.max(worst, now - last); last = now; now < end ? requestAnimationFrame(each) : done(Math.round(worst)) }; requestAnimationFrame(each) }))
  await h.keyboard.press('Meta+Enter')
  await wait(2600); await shot('pieces-flying', post)
  await landed(); await wait(1600)
  await shot('pieces-sent', post)
  const day = await post.locator('[data-ring-calendar]').evaluate((one) => ({ stands: one.dataset.calendar, lands: one.dataset.ringCalendar }))
  check('sent, the plane is gone into one pin, the calendar stands at the day it lands, and the note is listed', (await pins().count()) === 1 && (await line().count()) === 1 && day.stands === day.lands && !(await h.locator('[data-plane-flying]').count()), JSON.stringify(day))
  console.log(`the longest frame of the flight: ${await held} ms`)
  await post.locator('[data-calendar-turn]').click(); await wait(500)
  const turning = await post.locator('[data-ring-calendar]').getAttribute('data-calendar')
  await wait(2800)
  const again = await post.locator('[data-ring-calendar]').getAttribute('data-calendar')
  check('pressed, the calendar’s pages go over from today to that day again', turning !== day.lands && again === day.lands, `${turning}, then ${again}`)

  await line().getByRole('button', { name: 'Remove' }).click(); await wait(900)
  const off = { pins: await pins().count(), said: await line().innerText(), card: await h.locator('[data-letter-field]').count() }
  check('“Remove” takes its pin out, says so in its place, and lays a blank card down', off.pins === 0 && /won’t arrive/.test(off.said) && off.card === 1, JSON.stringify(off))
  await line().getByRole('button', { name: 'Undo' }).click(); await wait(1200)
  const kept = async () => (await v('future:list')).filter((one) => !one.openedAt).map((one) => one.body)
  check('“Undo” puts it back, its pin and its words', (await pins().count()) === 1 && (await kept()).join() === 'See you on Sunday.', JSON.stringify(await kept()))
  await line().getByRole('button', { name: 'Edit' }).click(); await wait(900)
  await h.keyboard.press('Meta+a'); await h.keyboard.type('See you on Sunday, with cake.'); await h.keyboard.press('Meta+Enter')
  await landed(); await wait(1600)
  await h.locator('[data-letter-again]').click(); await wait(200)
  await h.keyboard.type('And one more thing.'); await h.keyboard.press('Meta+Enter')
  await landed(); await wait(1600)
  await shot('pieces-two', post)
  check('changed, it is one note with its new words; “Write another” takes the caret at once and adds a second pin', (await pins().count()) === 2 && (await kept()).sort().join('|') === 'And one more thing.|See you on Sunday, with cake.', JSON.stringify(await kept()))
  // Taken off and left there: once “Undo” has gone it is out of the book for good.
  await line().filter({ hasText: 'one more' }).getByRole('button', { name: 'Remove' }).click(); await wait(7000)
  check('a note taken off is out of the book once its “Undo” has gone', (await v('future:list')).length === 1 && (await line().count()) === 1, JSON.stringify(await v('future:list')))
  // The day it comes: at the top of Home as the card that was sent, and put away it leaves Home but not the book. (One whose
  // day is today, as if a week had gone by.)
  await h.keyboard.press('Escape'); await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
  await v('future:write', 'Last Sunday you wrote: keep the garden going.', await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }))
  await h.reload(); await wait(3000)
  await s.go('home')
  const come = h.locator('[data-home-letter]')
  await come.waitFor({ timeout: 8000 }).catch(() => {}); await wait(800)
  await shot('pieces-home')
  const words = await come.first().innerText().catch(() => '')
  check('the day it comes, the note is at the top of Home as the card that was sent, and only that one', (await come.count()) === 1 && /keep the garden going/.test(words) && (await come.locator('[data-issue-stamp]').count()) > 0, words.slice(0, 200))
  await come.locator('[data-letter-put-away]').click(); await wait(1800)
  check('put away, it leaves Home and stays in the book', !(await come.count()) && (await v('future:list')).some((one) => one.openedAt && /garden/.test(one.body)), JSON.stringify(await v('future:list')))
  rmSync(folder, { recursive: true, force: true })
}

try {
  if (FIRST) {
    await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
    await v('settings:set', { sounds: false, hintRate: 0, wrapOffer: true, wrapsSeen: [] })
    await h.reload(); await wait(3000)
    // A new book's window opens at the size it last had: set to the size asked for.
    await s.size(WIDTH, 860)
  }
  if (LOOK !== 'light') (await s.look(LOOK), await wait(1200))
  await (PIECES ? printedPieces() : FIRST ? emptyWeek() : everydayWeek())
} catch (error) {
  check('ran', false, error.stack?.split('\n').slice(0, 3).join(' < '))
} finally {
  await s.close()
  if (FIRST) rmSync(process.env.QA_DATA, { recursive: true, force: true })
}
done()
