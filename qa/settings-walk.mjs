// A power user on keys making the app theirs, through Settings, one section after another, each change seen where it
// shows and then put back (the owner, 13 Dec: "id hate to find out you are barely testing much of them"):
//   Search: "line num" finds the Line numbers row out of Writing; letters nothing has say so; Esc empties it.
//   Writing: Line numbers off from the search, and a note has none; on again from Writing, and it has them, with its
//   “Relative” hanging off it on a tree line.
//   Appearance: another theme tile, and the note wears it; the first tile again, and it is back, and the tile worn
//   says how long it was worn while one never put on says "never worn". The "Dino run" sample
//   sits by its flag only once it has arrived and landed. With “Preview on hover”, pointing at a tile wears it steadily
//   and leaving puts yours back. With Motion off a long tip wraps, whole. "Colours from a file": the starter file saved and loaded back, a CSS theme loaded,
//   each worn with its tile lit; a file with no accent refused, saying so. The quick capture pictures play each time the pointer comes onto their row.
//   What comes back to you: Goals on Home "Nearest", and Home shows the goals strip; "Off", and it goes.
//   Review: Grades "2", and a turned card offers two grades; "4" again.
//   Tasks: Focus timer on, and ⌘K offers "I have 15 minutes…", whose sheet (Fits) lists what fits; off, and it is gone.
//   Calendar: a second time zone, Tokyo, and the Calendar's week has its column; off, and it goes.
//   Sound: Sounds off, Volume says it needs Sounds and a click plays nothing; "Turn on" from that row, and a click plays.
//   Keys: Go to Inbox moved from G I to G X: G X goes there, the shortcut sheet (?) says G X, G I no longer does; Reset.
//   Unused files: "Find them" opens its sheet, Esc closes it.
//   Split: Home on the left, Settings › Writing on the right, wheeled to its end in small pushes: the last row whole,
//   above the pane's foot and clear of “Top” and “New”.
//   Sidebar look: Writing hidden from its row, then "Notes first" (Writing's tree is the sidebar) and "Haligtree" again
//   from Settings: Writing's row is back, and opens Writing.
// Everything is set up through the screen (tests-set-up-like-a-person); the one seam is named where it is used.
//   qa/run-one.sh out-x settings-walk
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, electron, close } = c
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
const until = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await test().catch(() => false)) return true; return false }
const pageId = () => h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page') ?? '')
const row = (title) => h.locator(`[data-setting-title="${title}"]`).first()
const switchOf = (title) => row(title).locator('[role="switch"]').first()
const on = (title) => switchOf(title).getAttribute('aria-checked').then((one) => one === 'true')
const shown = (selector) => h.evaluate((s) => [...document.querySelectorAll(s)].some((one) => one.getBoundingClientRect().height > 0), selector)
const said = (selector) => h.evaluate((s) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? '', selector)
const heard = () => h.evaluate(() => [...(window.haligtreeHeard ?? [])])

// ⌘, is the app menu's "Settings…": Playwright's key presses never reach the Mac's menu bar, so the menu's own line is
// clicked, as the key does (the one seam).
const openSettings = async () => {
  await h.keyboard.press('Escape')
  await electron.evaluate(({ Menu }) => {
    const find = (items) => { for (const item of items) { if (item.label === 'Settings…') return item; const deeper = item.submenu && find(item.submenu.items); if (deeper) return deeper } }
    const item = find(Menu.getApplicationMenu()?.items ?? [])
    item?.click()
  })
  await until(async () => (await pageId()) === 'settings')
  await wait(500)
}
const section = async (title) => { await h.locator(`[data-section="${title}"]`).first().click(); await wait(700) }
// ⌘K and an action by its words, picked with ↵.
const command = async (words) => {
  await h.keyboard.press('Escape')
  await h.keyboard.press('Meta+k')
  await h.waitForSelector('[role="dialog"] input', { timeout: 5000 })
  await h.keyboard.type(words, { delay: 25 })
  await wait(700)
}
const commandRows = () => h.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').split('\n').map((one) => one.trim()).filter(Boolean))
const goKeys = async (keys) => { await h.evaluate(() => document.activeElement?.blur?.()); for (const key of keys) (await h.keyboard.press(key), await wait(80)); await wait(900) }

// A note to look at, opened by name with ⌘P, as a power user does. Which one is read from the book (reading is fine).
const note = (await h.evaluate(() => window.api.captures.list()))
  .filter((one) => one.kind === 'note' && !one.private && (one.label ?? '').trim().length > 14 && (one.label ?? '').trim().length < 50 && !/[#@[]/.test(one.label))
  .map((one) => one.label.trim())
  .find((label, _, all) => all.filter((other) => other === label).length === 1)
const openNote = async () => {
  await h.keyboard.press('Escape')
  await h.keyboard.press('Meta+p')
  await h.waitForSelector('[role="dialog"] input', { timeout: 5000 })
  await h.keyboard.type(note, { delay: 15 })
  await wait(700)
  await h.keyboard.press('Enter')
  await until(() => shown('.note-pane .tiptap.ProseMirror'))
  await wait(900)
}
const noteLines = () => h.evaluate(() => document.querySelectorAll('.note-pane .mf-lines .mf-line').length)

try {
  check('a note to look at, found by name', !!note, String(note))

  // ── Settings search, then Writing's Line numbers from it ──
  await openSettings()
  check('⌘, (the menu\'s "Settings…") opens Settings on "Your book"', (await pageId()) === 'settings' && (await h.locator('[data-section][aria-current="page"]').first().getAttribute('data-section')) === 'Your book')
  // The reader card's ledger counts the days written in the Journal's day pages too: it said "0 of 30" while the Journal
  // showed pages a week, a month and a year back (13 Dec, read in a test's frames).
  const journalStamp = ((await h.locator('[data-stamp="Thirty days of Journal"]').first().textContent({ timeout: 3000 }).catch(() => '')) ?? '').replace(/\s+/g, ' ')
  check('"Thirty days of Journal" counts the example book\'s written days, not "0 of 30"', !!journalStamp && !/(^|\D)0 of 30/.test(journalStamp), journalStamp)

  // ── Your book: the 3D book under the pointer. It went flat to face you the moment the pointer came onto it, and after
  // a spin it landed flat if the pointer stayed on it (the owner, 16 Dec: "why is the book stiff. when i hover it just
  // snaps straight?"). Pointed at, it now eases over several frames into a pose that keeps its depth and leans after
  // the pointer; spun and let go over it, it settles into that same pose with no step between frames. ──
  const hold = h.locator('[data-reader-hold]').first()
  await hold.scrollIntoViewIfNeeded().catch(() => {})
  await wait(400)
  // Every frame's turn and tilt of the book's case, as motion writes them, for `frames` frames (capped), the turn kept
  // between -180 and 180 so a whole turn spun round reads as the same book.
  const bookFrames = (frames) => h.evaluate((most) => new Promise((done) => {
    const book = document.querySelector('[data-reader-hold] .mf-book-case')
    const seen = []
    const read = () => {
      const said = book?.style.transform ?? ''
      const deg = (name) => { const one = new RegExp(`${name}\\((-?[\\d.]+)deg\\)`).exec(said); return one ? Number(one[1]) : 0 }
      const turn = ((deg('rotateY') % 360) + 540) % 360 - 180
      seen.push({ at: performance.now(), turn: Math.round(turn * 10) / 10, tip: Math.round(deg('rotateX') * 10) / 10 })
      if (seen.length >= most) return done(seen)
      requestAnimationFrame(read)
    }
    requestAnimationFrame(read)
  }), frames)
  // A turn is read in -180..180, so one crossing the back of the book is a small step, not a whole way round.
  const moves = (seen) => seen.slice(1).map((one, i) => Math.hypot(((one.turn - seen[i].turn + 540) % 360) - 180, one.tip - seen[i].tip))
  const bookBox = await hold.boundingBox()
  if (bookBox) {
    await h.mouse.move(bookBox.x - 200, bookBox.y + bookBox.height / 2); await wait(900)
    const resting = (await bookFrames(2))[1]
    const onto = bookFrames(70)
    await h.mouse.move(bookBox.x + bookBox.width * 0.7, bookBox.y + bookBox.height * 0.45)
    const hovered = await onto
    const moved = moves(hovered)
    const whole = Math.hypot(hovered.at(-1).turn - resting.turn, hovered.at(-1).tip - resting.tip)
    const settledOn = hovered.at(-1)
    check('Your book: pointed at, the book eases over several frames into a pose that keeps its depth, never a jump flat to face you',
      whole > 3 && moved.filter((one) => one > 0.05).length >= 6 && Math.max(...moved) <= whole * 0.35 && Math.abs(settledOn.turn) >= 8,
      JSON.stringify({ resting, settledOn, whole: Math.round(whole * 10) / 10, biggest: Math.round(Math.max(...moved) * 10) / 10, frames: moved.filter((one) => one > 0.05).length }))
    // Grabbed, spun a good way round and let go with the pointer still on it.
    const from = { x: bookBox.x + bookBox.width * 0.25, y: bookBox.y + bookBox.height * 0.45 }
    await h.mouse.move(from.x, from.y); await wait(500)
    await h.evaluate(() => { const hand = (window.__hand = {}); for (const kind of ['pointermove', 'pointerup']) addEventListener(kind, () => void (hand.up || (hand[kind === 'pointerup' ? 'up' : 'moved'] = performance.now())), true) })
    await h.mouse.down()
    const after = bookFrames(130)
    await h.mouse.move(from.x + bookBox.width * 0.5, from.y, { steps: 8 })
    await h.mouse.up()
    const all = await after
    const hand = await h.evaluate(() => window.__hand)
    // Let go, it goes on at the speed the hand gave it: it all but stood still for a frame and set off again from a stop
    // (25 Dec, 9.5 degrees a frame in the hand, then half a degree). In degrees a millisecond, over the last of the hand
    // and the first of the throw; a hand that rested before it let go gives no speed, and is no throw.
    const speed = (from, to) => { const part = all.filter((one) => one.at >= from && one.at <= to); return part.length < 2 ? 0 : moves(part).reduce((sum, one) => sum + one, 0) / (part.at(-1).at - part[0].at) }
    const [inHand, thrown] = [speed(hand.up - 45, hand.up), speed(hand.up, hand.up + 45)]
    check('…spun and let go, it goes on at the hand\'s own speed, never from a stop', hand.up - hand.moved > 25 || thrown > inHand * 0.6, JSON.stringify({ inHand: Math.round(inHand * 100) / 100, thrown: Math.round(thrown * 100) / 100, rested: Math.round(hand.up - hand.moved) }))
    const spun = all.filter((one) => one.at >= hand.up)
    const spinSteps = moves(spun)
    const landed = spun.at(-1)
    // Smooth: no frame's step stands out from those beside it (a jump is one step many times its neighbours), and the
    // last frames are still; landed in the pointer's pose, its depth kept, not flat.
    const jumps = spinSteps.filter((one, i) => i > 0 && i < spinSteps.length - 1 && one > 4 && one > 3 * Math.max(spinSteps[i - 1], spinSteps[i + 1]))
    check('…spun and let go with the pointer kept on it, it settles smoothly into the pointer\'s pose, never snapping flat when done',
      jumps.length === 0 && Math.max(...spinSteps.slice(-10)) < 0.5 && Math.abs(landed.turn) >= 8,
      JSON.stringify({ landed, jumps: jumps.map((one) => Math.round(one * 10) / 10), biggest: Math.round(Math.max(...spinSteps) * 10) / 10, last: spinSteps.slice(-10).map((one) => Math.round(one * 100) / 100) }))
    await h.mouse.move(bookBox.x - 200, bookBox.y + bookBox.height / 2); await wait(600)
  } else check('Your book: the 3D book is on the page to point at', false, 'no [data-reader-hold]')
  const search = h.locator('[data-sections] ~ * input[placeholder="Search…"], input[placeholder="Search…"]').first()
  await search.click()
  await h.keyboard.type('line num', { delay: 40 }); await wait(900)
  // In the order they stand on the page, top first: the one named by the words comes first ("Handwriting", found by
  // "lines" in its words, stood above it, 13 Dec).
  const found = await h.evaluate(() => [...document.querySelectorAll('[data-setting-title]')].filter((one) => one.getBoundingClientRect().height > 0).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => one.getAttribute('data-setting-title')))
  check('Settings search "line num": Line numbers first, out of Writing, and not Appearance\'s Theme', found[0] === 'Line numbers' && !found.includes('Theme'), found.join(', '))
  await h.keyboard.type('zzq', { delay: 40 }); await wait(700)
  const none = await h.evaluate(() => { const one = document.querySelector('[data-none]'); return one && one.getBoundingClientRect().height > 0 ? one.textContent.trim() : '' })
  check('…letters nothing has: "Nothing here matches", saying what to try', /Nothing here matches/.test(none) && /Try/.test(none), none)
  for (let i = 0; i < 3; i++) await h.keyboard.press('Backspace')
  await wait(700)
  const wasLines = await on('Line numbers')
  await switchOf('Line numbers').click(); await wait(600)
  const turnedOff = !(await on('Line numbers'))
  await search.click()
  await h.keyboard.press('Escape'); await wait(500)
  const emptied = await search.inputValue()
  check('Line numbers turned off from the search; Esc empties the search', wasLines && turnedOff && emptied === '', JSON.stringify({ wasLines, turnedOff, emptied }))
  // With the whole page back, its contents list stands beside it from the top, in the rail style (the default) as in Lines (the owner, 15 Dec: "is there a reason the TOC is burried? at the bottom?").
  // In a window as wide as the owner's, where the list stands open; at 1300 it is folded to the note's rail of marks.
  await c.size(1830, 1000); await wait(900)
  const toc = await h.evaluate(() => { const nav = document.querySelector('nav[aria-label="Settings on this page"]'); const at = nav?.getBoundingClientRect(); return nav ? { wide: nav.hasAttribute('data-wide'), rail: nav.classList.contains('mf-rail'), top: Math.round(at.top), window: innerHeight } : null })
  check('“Settings on this page”, open beside the page in the rail style, starts near the top of the window, not halfway down', !!toc && toc.wide && toc.rail && toc.top < toc.window * 0.2, JSON.stringify(toc))
  await c.size(1300, 860); await wait(600)
  // A search that finds one setting has no contents beside it: "Settings on this page" stood alone mid-page beside
  // the one row (13 Dec long run).
  // A choice found without the row it belongs to stands by itself; found with it, it hangs from it on the tree (24 Dec:
  // the ticking's volume hung off whatever row came before it).
  const hung = async (words) => {
    await search.click(); await h.keyboard.type(words, { delay: 40 }); await wait(900)
    const rows = await h.evaluate(() => [...document.querySelectorAll('[data-setting]')].filter((row) => row.getBoundingClientRect().height > 0).map((row) => ({ title: row.dataset.settingTitle, under: row.hasAttribute('data-setting-under'), first: !row.previousElementSibling?.matches('[data-setting]') })))
    await h.keyboard.press('Escape'); await wait(500)
    return rows
  }
  // “Relative” is there only while its row is on: numbers on for these two, then off again as the person left them.
  const flip = async () => { await search.click(); await h.keyboard.type('line num', { delay: 40 }); await wait(700); await switchOf('Line numbers').click(); await wait(500); await search.click(); await h.keyboard.press('Escape'); await wait(500) }
  await flip()
  const [alone, together] = [await hung('count away'), await hung('line num')]
  await flip()
  check('Settings search: a choice hangs from its own row, and from no other', alone.some((row) => /relative/i.test(row.title)) && !alone.some((row) => row.under && row.first) && !alone.some((row) => /relative/i.test(row.title) && row.under && !alone.some((one) => one.title === 'Line numbers')) && together.some((row) => /relative/i.test(row.title) && row.under), JSON.stringify({ alone, together }).slice(0, 600))
  await search.click()
  await h.keyboard.type('Dim all but', { delay: 40 }); await wait(900)
  const one = await h.evaluate(() => ({
    found: [...document.querySelectorAll('[data-setting-title]')].filter((row) => row.getBoundingClientRect().height > 0).map((row) => row.getAttribute('data-setting-title')),
    contents: [...document.querySelectorAll('[aria-label="Settings on this page"]')].some((nav) => nav.getBoundingClientRect().height > 0),
  }))
  check('Settings search with one setting found: no “Settings on this page” beside it', one.found.length === 1 && !one.contents, JSON.stringify(one))
  await h.keyboard.press('Escape'); await wait(500)
  await openNote()
  const offLines = await noteLines()
  check('…and the note has no line numbers', offLines === 0, `${offLines} numbers`)
  await openSettings()
  await section('Writing')
  await switchOf('Line numbers').click(); await wait(600)
  check('Writing: Line numbers on again', await on('Line numbers'))
  // A choice set in under another hangs off it on a tree line, with no divider between them (the owner, 15 Dec: "is this
  // a tree not following our tree standard").
  const tree = await h.evaluate(() => {
    const kid = document.querySelector('[data-setting-title="Relative"]')
    const line = kid?.querySelector('[data-tree-line]')?.getBoundingClientRect()
    const parent = kid?.previousElementSibling
    return { line: line ? Math.round(line.height) : 0, divider: parent ? getComputedStyle(parent).borderBottomWidth : 'none' }
  })
  check('…its “Relative”, set in under it, hangs off it on a tree line with no divider between them', tree.line > 8 && tree.divider === '0px', JSON.stringify(tree))
  await openNote()
  const onLines = await noteLines()
  check('…and the note numbers its lines', onLines > 0, `${onLines} numbers`)

  // ── Appearance: a theme, seen on the note ──
  const ink = () => h.evaluate(() => { const pane = document.querySelector('.note-pane'); let el = pane; while (el && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)') el = el.parentElement; return { bg: el ? getComputedStyle(el).backgroundColor : '', text: getComputedStyle(document.querySelector('.note-pane .tiptap.ProseMirror')).color } })
  const before = await ink()
  await openSettings()
  await section('Appearance')
  // What hangs under a setting stands right under that one: “Smooth scrolling” stood between “Dark frame” and its two,
  // so “How dark” hung off the scrolling (22 Dec).
  const hangs = await h.evaluate(() => Object.fromEntries(['How dark', 'Leather'].map((title) => {
    let above = document.querySelector(`[data-setting-title="${title}"]`)?.previousElementSibling
    while (above?.hasAttribute('data-setting-under')) above = above.previousElementSibling
    return [title, above?.getAttribute('data-setting-title') ?? null]
  })))
  check('Appearance: “How dark” and “Leather” hang off “Dark frame”', hangs['How dark'] === 'Dark frame' && hangs.Leather === 'Dark frame', JSON.stringify(hangs))
  const first = await h.locator('[data-theme-tile][aria-pressed="true"]').first().getAttribute('data-theme-tile')
  const other = await h.evaluate((was) => [...document.querySelectorAll('[data-theme-tile]')].map((one) => one.getAttribute('data-theme-tile')).find((one) => one !== was && /night|dark|forest|ink|midnight/i.test(one)) ?? [...document.querySelectorAll('[data-theme-tile]')].map((one) => one.getAttribute('data-theme-tile')).find((one) => one !== was), first)
  await h.locator(`[data-theme-tile="${other}"]`).first().click(); await wait(900)
  check(`Appearance: the "${other}" tile is the chosen one`, (await h.locator(`[data-theme-tile="${other}"]`).first().getAttribute('aria-pressed')) === 'true')
  await openNote()
  const after = await ink()
  check('…and the note wears it: its page or its ink changed', after.bg !== before.bg || after.text !== before.text, JSON.stringify({ before, after }))
  await openSettings()
  await section('Appearance')
  await h.locator(`[data-theme-tile="${first}"]`).first().click(); await wait(900)
  // Each tile says how long it has been worn in this book (the owner, 16 Dec: "im curious to see what themes i rarely
  // use"): the one just worn now reads a time, and one never put on reads "never worn".
  const wornLines = await h.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-theme-tile]')].map((one) => [one.getAttribute('data-theme-tile'), one.querySelector('[data-theme-worn]')?.textContent ?? ''])))
  const unworn = Object.keys(wornLines).find((one) => one !== first && one !== other)
  check(`…the "${other}" tile now says how long it was worn, and "${unworn}", never put on, says "never worn"`, /^worn (a moment|\d+ (min|h|d))$/.test(wornLines[other]) && wornLines[unworn] === 'never worn', JSON.stringify({ [other]: wornLines[other], [unworn]: wornLines[unworn] }))
  await openNote()
  const back = await ink()
  check(`…the "${first}" tile again, and the note is as it was`, back.bg === before.bg && back.text === before.text, JSON.stringify({ before, back }))

  // ── Appearance: pointing at theme tiles with "Preview on hover" on. The pointer goes on moving over one tile while the
  // window turns over to it; the window keeps wearing that one (it flickered back to yours each time the pointer moved
  // during the turn-over), and leaving the tiles puts yours back (the owner, 15 Dec: "the theme hover to preview is very
  // buggy"). Then the preview is turned off again. ──
  await openSettings()
  await section('Appearance')
  const previewWas = await on('Theme')
  if (!previewWas) (await switchOf('Theme').click(), await wait(500))
  const kept = await h.locator('[data-theme-tile][aria-pressed="true"]').first().getAttribute('data-theme-tile')
  const tried = await h.evaluate((was) => [...document.querySelectorAll('[data-theme-tile]')].map((one) => one.getAttribute('data-theme-tile')).find((one) => one !== was && one !== 'dark'), kept)
  // Every theme carries the class "dark", so the tried one is read by its own class, and yours is whatever is not it.
  const wearing = () => h.evaluate(([mine, other]) => [document.documentElement.classList.contains(other) ? other : mine], [kept, tried])
  const box = await h.locator(`[data-theme-tile="${tried}"]`).first().boundingBox()
  const worn = []
  if (box) {
    await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    // Small moves inside the tile, each 30 ms apart, through the turn-over and after it.
    for (let i = 0; i < 20; i++) { await h.mouse.move(box.x + box.width / 2 + (i % 2 ? 3 : -3), box.y + box.height / 2 + (i % 3)); await wait(30); worn.push((await wearing()).join(',')) }
  }
  // The tile is tried on once the pointer has rested on it a moment (220 ms), so the first reads may still be yours.
  const settled = worn.slice(12)
  check(`…pointing at the "${tried}" tile wears it and keeps wearing it while the pointer moves on it`, !!box && settled.length > 0 && settled.every((one) => one === tried), JSON.stringify({ kept, tried, worn }))
  // Swept across the row on the way somewhere else, 60 ms a tile, no tile is tried on: the window keeps what it wore
  // (the owner, 16 Dec: "have a short grace period before switching on hover").
  await h.locator('[data-section="Appearance"]').first().hover(); await wait(500)
  const sweep = await h.evaluate(() => [...document.querySelectorAll('[data-theme-tile]')].slice(0, 4).map((one) => { const r = one.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }))
  const passed = []
  for (const at of sweep) { await h.mouse.move(at.x, at.y, { steps: 3 }); await wait(60); passed.push(await h.evaluate(() => document.documentElement.className)) }
  check('…swept across the tiles on the way elsewhere, the window tries none of them on', passed.every((one) => one === passed[0]), JSON.stringify({ classes: [...new Set(passed)].length }))
  await h.locator('[data-section="Appearance"]').first().hover(); await wait(500)
  const left = (await wearing()).join(',')
  check(`…leaving the tiles puts "${kept}" back`, left === kept, JSON.stringify({ kept, left }))
  if (!previewWas) (await switchOf('Theme').click(), await wait(400))
  // The tabs' shape is set with the tabs, under “Sidebar and tabs”, never among the colours (the owner, 16 Dec: “where is
  // the option to change the shape of the tabs?”, looking under Sidebar and tabs).
  const tabsHome = await h.evaluate(() => document.querySelector('[data-setting-title="Tabs fade into the bar"]')?.closest('[data-group]')?.getAttribute('data-group') ?? null)
  check('“Tabs fade into the bar” sits under Appearance › Sidebar and tabs', tabsHome === 'Sidebar and tabs', JSON.stringify({ tabsHome }))

  // ── Appearance: "Colours from a file" (the owner, 16 Dec: "has this ever been tested"). The starter file is saved,
  // read as JSON with bg, ink and accent, and loaded back; a CSS theme is loaded; a file with no accent is refused,
  // saying so, and nothing changes. Each loaded theme is the window's: its page, its words, its accent, and its tile
  // lit. The Mac's Save and Open sheets are the one seam: main's own dialogs are stood in for, answering with files
  // in a folder of this run's own. ──
  const themeDir = mkdtempSync(join(tmpdir(), 'haligtree-themes-'))
  // Read as the pixel it paints: a mix (the words are ink mixed with the page) is said as color(srgb …), not rgb().
  const colourOf = (value) => h.evaluate((value) => {
    const probe = document.createElement('i'); probe.style.color = value; document.body.append(probe)
    const pen = document.createElement('canvas').getContext('2d'); pen.fillStyle = getComputedStyle(probe).color; probe.remove()
    pen.fillRect(0, 0, 1, 1); const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; return `rgb(${r}, ${g}, ${b})`
  }, value)
  const wornColours = async () => ({ bg: await colourOf('var(--background)'), ink: await colourOf('var(--foreground)'), accent: await colourOf('var(--tt-brand-color-400)') })
  const lit = () => h.evaluate(() => document.querySelector('[data-theme-tile][aria-pressed="true"]')?.getAttribute('data-theme-tile') ?? '')
  const toasts = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
  const loadTheme = async (path) => {
    await electron.evaluate((_electron, path) => { globalThis.qaPick = path }, path)
    await row('Colours from a file').getByRole('button', { name: 'Load a theme file…' }).click()
    await wait(1200)
  }
  try {
    await electron.evaluate((_electron, dir) => {
      const g = globalThis
      g.qaRealDialogs = { open: g.nativeDialog.showOpenDialog, save: g.nativeDialog.showSaveDialog }
      g.nativeDialog.showSaveDialog = async (...args) => ({ canceled: false, filePath: `${dir}/${args.find((one) => one && typeof one === 'object' && 'defaultPath' in one)?.defaultPath ?? 'saved'}` })
      g.nativeDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [g.qaPick] })
    }, themeDir)
    await row('Colours from a file').scrollIntoViewIfNeeded()
    await row('Colours from a file').getByRole('button', { name: 'Get a starter file…' }).click()
    const starter = join(themeDir, 'my-theme.json')
    await until(async () => existsSync(starter))
    let parsed = null
    try { parsed = JSON.parse(readFileSync(starter, 'utf8')) } catch {}
    check('Colours from a file: "Get a starter file…" saves a JSON theme with bg, ink and accent', !!parsed && ['bg', 'ink', 'accent'].every((key) => /^#[0-9a-f]{6}$/i.test(parsed[key] ?? '')), JSON.stringify(parsed))
    await loadTheme(starter)
    const harbour = await wornColours()
    check('…loaded back, the starter is the window\'s theme: its page, words and accent, and its tile lit', harbour.bg === 'rgb(16, 32, 43)' && harbour.ink === 'rgb(227, 235, 240)' && harbour.accent === 'rgb(79, 179, 191)' && (await lit()) === 'custom-harbour', JSON.stringify({ ...harbour, lit: await lit() }))
    const css = join(themeDir, 'ember.css')
    writeFileSync(css, ':root {\n  --bg: #2a1712;\n  --ink: #f4e6dc;\n  --accent: #e0703c;\n}\n')
    await loadTheme(css)
    const ember = await wornColours()
    check('…a CSS theme file, loaded, is the window\'s theme, named after its file', ember.bg === 'rgb(42, 23, 18)' && ember.ink === 'rgb(244, 230, 220)' && ember.accent === 'rgb(224, 112, 60)' && (await lit()) === 'custom-ember', JSON.stringify({ ...ember, lit: await lit() }))
    const noAccent = join(themeDir, 'no-accent.json')
    writeFileSync(noAccent, JSON.stringify({ name: 'No accent', bg: '#ffffff', ink: '#111111' }))
    await loadTheme(noAccent)
    const refused = await toasts()
    const still = await wornColours()
    check('…a file with no accent is refused, saying accent is missing, and the theme worn stays', /missing accent/.test(refused) && still.bg === ember.bg && (await lit()) === 'custom-ember' && !(await h.locator('[data-theme-tile="custom-no-accent"]').count()), JSON.stringify({ refused, still }))
    // Put back: both taken out, the first tile worn again.
    for (const name of ['Harbour', 'ember']) { await row('Colours from a file').getByRole('button', { name: `Remove ${name}` }).click().catch(() => {}); await wait(400) }
    await h.locator(`[data-theme-tile="${first}"]`).first().click(); await wait(900)
  } finally {
    await electron.evaluate(() => { const g = globalThis; if (g.qaRealDialogs) Object.assign(g.nativeDialog, { showOpenDialog: g.qaRealDialogs.open, showSaveDialog: g.qaRealDialogs.save }) }).catch(() => {})
    rmSync(themeDir, { recursive: true, force: true })
  }

  // ── Appearance: the little pictures of quick capture play every time the pointer comes onto their row, its words
  // included, not only onto the picture (the owner, 15 Dec: "neither works every time just sometimes"). ──
  const panelWidths = () => h.evaluate(async () => {
    const part = document.querySelector('[data-capture-preview="side-panel"] > span')
    const seen = []
    // The whole play, 2.6 s: the panel opens only from 0.8 s in, so a second's reading saw part of the way (27 and 20 px).
    for (let i = 0; i < 48; i++) { seen.push(Math.round(part?.getBoundingClientRect().width ?? 0)); await new Promise((done) => setTimeout(done, 60)) }
    return seen
  })
  const playsOnRow = async () => {
    await row('Side panel in quick capture').locator('.text-body').first().hover()
    const seen = await panelWidths()
    await h.locator('[data-section="Appearance"]').first().hover(); await wait(400)
    return Math.max(...seen) - Math.min(...seen)
  }
  await row('Side panel in quick capture').scrollIntoViewIfNeeded()
  const plays = [await playsOnRow(), await playsOnRow()]
  check('…the “Side panel in quick capture” picture plays each time the pointer comes onto its row\'s words', plays.every((one) => one > 40), JSON.stringify(plays))

  // ── Appearance: a long tip with Motion off. Its words cannot glide, so they wrap inside the tip, every one of them
  // shown; they stopped at "…" (16 Dec frames: "Off to start: quick capture is the box alone. ⌘\ in quic…"). ──
  const motionWas = await on('Motion')
  if (motionWas) (await switchOf('Motion').click(), await wait(500))
  await row('Side panel in quick capture').scrollIntoViewIfNeeded()
  await row('Side panel in quick capture').locator('[data-setting-more]').hover()
  await until(() => shown('[data-slot="tooltip-content"]'), 3000)
  await wait(300)
  const stillTip = await h.evaluate(() => {
    const tip = [...document.querySelectorAll('[data-slot="tooltip-content"]')].find((one) => one.getBoundingClientRect().height > 0)
    if (!tip) return null
    const box = tip.getBoundingClientRect()
    const cut = [tip, ...tip.querySelectorAll('*')].filter((one) => one.scrollWidth > one.clientWidth + 1).length
    return { text: tip.textContent.replace(/\s+/g, ' ').trim(), cut, inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight }
  })
  check('…with Motion off, the “Side panel in quick capture” row\'s “?” tip shows its whole sentence, wrapped, inside the window', !!stillTip && stillTip.cut === 0 && stillTip.inside && /hides it too\.$/.test(stillTip.text), JSON.stringify(stillTip))
  await h.locator('[data-section="Appearance"]').first().hover(); await wait(400)
  if (motionWas) (await switchOf('Motion').click(), await wait(500))

  // ── Appearance: the "Dino run" sample reaching its flag (item 10): it arrives, lands, and only then sits by the flag;
  // it never sits in the air, never steps back. Read every 50 ms as its loop fills, the pointer resting on it (awake).
  await openSettings()
  await section('Appearance')
  const dino = h.locator('[data-loop-bar="dino"]').first()
  await dino.hover()
  const frame = () => dino.evaluate((el) => {
    const runner = el.querySelector('.pb-runner')?.getBoundingClientRect()
    const hop = el.querySelector('.pb-hop')
    const lift = hop ? getComputedStyle(hop).transform : 'none'
    // Read from the bar's own left edge, so the page laid out afresh around it (a scroll bar or the contents rail coming
    // or going) is not taken for the dinosaur stepping back; the bar's own place and width are kept to say if it moved.
    const bar = el.querySelector('.pb-dino')?.getBoundingClientRect()
    return { x: runner && bar ? Math.round((runner.left - bar.left) * 10) / 10 : null, flag: !!el.querySelector('.pb-dino > svg'), up: lift === 'none' ? 0 : new DOMMatrix(lift).m42, bar: bar ? `${Math.round(bar.left)}+${Math.round(bar.width)}` : '' }
  })
  // From a lap that has not reached its flag yet (the sample fills, rests by the flag, and starts again).
  await until(async () => !(await frame()).flag, 7000)
  const frames = []
  for (let at = 0; at < 160 && !frames.some((one) => one.flag); at++) (frames.push(await frame()), await wait(50))
  const sat = frames.findIndex((one) => one.flag)
  const last = frames[sat]
  // Where it rests, read a few frames on: seated, it is already there (the slide's last fraction of a pixel aside).
  const later = []
  for (let at = 0; at < 4; at++) (later.push(await frame()), await wait(50))
  const rest = later[later.length - 1]?.x ?? null
  const stepped = frames.slice(1, sat + 1).some((one, i) => one.x !== null && frames[i].x !== null && one.x < frames[i].x - 2)
  check('Appearance: the "Dino run" sample sits by its flag only once it has arrived and landed, never stepping back',
    sat > 2 && Math.abs(last.up) < 0.5 && rest !== null && Math.abs(last.x - rest) <= 0.5 && !stepped, JSON.stringify({ sat, last, rest, before: frames.slice(Math.max(0, sat - 4), sat), stepped, back: frames.findIndex((one, i) => i > 0 && one.x !== null && frames[i - 1].x !== null && one.x < frames[i - 1].x - 2), bars: [...new Set(frames.map((one) => one.bar))] }))

  const bars = [...new Set(frames.map((one) => one.bar))]
  check('…and the page around it holds still while it runs: the bar keeps its place and width', bars.length === 1, JSON.stringify(bars))

  // ── The "Dino run" and "Lightsaber" samples, drawn with care (the owner, 16 Dec: "increase the fidelity and premium
  // feeling of the dino and lightsaber animations. make them feel less cheap"). Read every frame the window draws,
  // capped in time. The dinosaur runs a real cycle (four poses on the ground and the tucked one in the air: five places
  // on its strip), kicks up dust, and its ground's uneven scatter slides by; every step of the run is by whole grid
  // pixels. The blade, at each step of the sample, eases out of the hilt over three frames or more, fast then slow,
  // its bloom flickering and its light on the hilt.
  await until(async () => !(await frame()).flag, 7000)
  const run = await dino.evaluate((el) => new Promise((done) => {
    const at = (sel, prop) => { const one = el.querySelector(sel); return one ? getComputedStyle(one)[prop] : null }
    const pu = parseFloat(getComputedStyle(el).getPropertyValue('--pu'))
    const out = []
    const ends = performance.now() + 1800
    const stop = setTimeout(() => done(out), 2800)
    const tick = () => {
      out.push({ strip: at('.pb-run', 'transform'), dust: at('.pb-dust', 'opacity'), ground: at('.pb-ground', 'transform'), pu })
      if (performance.now() < ends) requestAnimationFrame(tick)
      else (clearTimeout(stop), done(out))
    }
    requestAnimationFrame(tick)
  }))
  const strips = [...new Set(run.map((one) => one.strip).filter(Boolean))]
  const whole = strips.every((one) => { const x = one === 'none' ? 0 : Number(/matrix(?:3d)?\(([^)]*)\)/.exec(one)?.[1].split(',').at(one.startsWith('matrix3d') ? 12 : 4) ?? 0); return Math.abs(x / run[0].pu - Math.round(x / run[0].pu)) < 0.01 })
  const dusts = new Set(run.map((one) => one.dust).filter((one) => one !== null))
  const grounds = new Set(run.map((one) => one.ground).filter(Boolean))
  check('Appearance: the "Dino run" sample runs a real cycle by whole pixels, kicks up dust, and its ground slides by',
    run.length > 20 && strips.length >= 5 && whole && dusts.size >= 3 && grounds.size >= 10, JSON.stringify({ frames: run.length, strips, whole, dust: [...dusts], ground: grounds.size }))

  const saber = h.locator('[data-loop-bar="saber"]').first()
  await saber.hover()
  const blade = await saber.evaluate((el) => new Promise((done) => {
    const out = []
    const ends = performance.now() + 1600
    const stop = setTimeout(() => done(out), 2600)
    const tick = () => {
      const fill = el.querySelector('[data-bar-fill]')
      const bloom = el.querySelector('.pb-bloom')
      out.push({ x: fill ? new DOMMatrix(getComputedStyle(fill).transform).m41 : null, bloom: !!bloom && bloom.getAnimations().some((one) => one.playState === 'running'), spill: Number(el.querySelector('.pb-spill')?.style.opacity ?? 0) })
      if (performance.now() < ends) requestAnimationFrame(tick)
      else (clearTimeout(stop), done(out))
    }
    requestAnimationFrame(tick)
  }))
  // Each step out of the hilt: a run of frames that each moved the blade on, read from its first move to its last.
  const steps = []
  let now = []
  for (let i = 1; i < blade.length; i++) {
    const moved = blade[i].x !== null && blade[i - 1].x !== null ? blade[i].x - blade[i - 1].x : 0
    if (moved > 0.01) now.push(moved)
    else if (now.length) (steps.push(now), (now = []))
  }
  if (now.length) steps.push(now)
  const eased = steps.filter((one) => one.length >= 3 && one[0] > one[one.length - 1] * 2)
  check('Appearance: the "Lightsaber" sample\'s blade eases out of the hilt over three frames or more, fast then slow, flickering and lighting its hilt',
    eased.length > 0 && blade.some((one) => one.bloom) && blade.some((one) => one.spill === 1), JSON.stringify({ frames: blade.length, steps: steps.map((one) => one.map((d) => Math.round(d * 100) / 100)), bloom: blade.some((one) => one.bloom), spill: blade.some((one) => one.spill === 1) }))

  // Its blade is lit in the theme's own accent, not a blue of its own (the owner, 23 Dec: “i remember asking if
  // lightsabers abide by the theme?”).
  const saberInk = await saber.evaluate((el) => {
    const read = (name, from) => { const probe = document.body.appendChild(document.createElement('i')); probe.style.color = getComputedStyle(from).getPropertyValue(name); const said = getComputedStyle(probe).color; probe.remove(); return said }
    return { blade: read('--blade', el.closest('.pb-saber') ?? el.querySelector('.pb-saber')), accent: read('--mf-theme-accent', document.documentElement), blue: read('--tt-color-text-blue', document.documentElement) }
  })
  check('Appearance: the "Lightsaber" sample is lit in the theme\'s accent', saberInk.blade === saberInk.accent && saberInk.accent !== saberInk.blue, JSON.stringify(saberInk))

  // ── What comes back to you: goals on Home ──
  await openSettings()
  await section('What comes back to you')
  await row('Goals on Home').locator('button[aria-label="Nearest"]').first().click(); await wait(700)
  await goKeys(['g', 'y'])
  const strip = await h.evaluate(() => ({ page: document.querySelector('[data-page]')?.getAttribute('data-page'), mode: document.querySelector('[data-goals-home]')?.getAttribute('data-goals-home'), goals: document.querySelectorAll('[data-strip-goal]').length }))
  check('What comes back: Goals on Home "Nearest", and G Y\'s Home shows the goals strip', strip.page === 'home' && strip.mode === 'nearest' && strip.goals > 0, JSON.stringify(strip))
  // …and its day is changed there, from the same menu it has in Goals, with Home's own lines after (the queue, 20 Dec).
  await h.locator('[data-strip-goal]').first().click({ button: 'right' }); await wait(500)
  const lines = await h.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.innerText.split('\n')[0]))
  check('…a goal there has its own menu, its day in it, then what Home shows', ['Rename', 'Change its day…', 'Hide goals here'].every((one, at, all) => lines.indexOf(one) > (at ? lines.indexOf(all[at - 1]) : -1)), JSON.stringify(lines))
  await h.keyboard.press('Escape'); await wait(300)
  await openSettings()
  await section('What comes back to you')
  await row('Goals on Home').locator('button[aria-label="Off"]').first().click(); await wait(700)
  await goKeys(['g', 'y'])
  check('…"Off", and Home has no goals strip', !(await shown('[data-goals-home]')))

  // ── Review: two grades ──
  await openSettings()
  await section('Review')
  await h.locator('[data-choices="Grades"] [data-choice="2"]').first().click(); await wait(600)
  await goKeys(['g', 'r'])
  await h.locator('[data-study-now]').first().click(); await wait(1500)
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Space'); await wait(900)
  const grades = await h.evaluate(() => document.querySelector('[data-grades]')?.getAttribute('data-grades') ?? '')
  check('Review: Grades "2", and a turned card offers two grades', grades === '2', grades || 'no grades shown')
  await openSettings()
  await section('Review')
  await h.locator('[data-choices="Grades"] [data-choice="4"]').first().click(); await wait(600)
  check('…put back to four', (await h.locator('[data-choices="Grades"] [data-choice="4"]').first().getAttribute('aria-checked')) === 'true')

  // ── Tasks: the focus tools, and Fits from ⌘K ──
  await section('Tasks')
  const hadFocus = await on('Focus timer and site blocking')
  if (!hadFocus) await switchOf('Focus timer and site blocking').click()
  await wait(700)
  await command('I have 15')
  const offered = await commandRows()
  check('Tasks: Focus timer on, and ⌘K offers "I have 15 minutes"', offered.some((one) => /I have 15 minutes/.test(one)), offered.slice(0, 4).join(' | '))
  await h.keyboard.press('Enter'); await wait(1200)
  const fits = await h.evaluate(() => {
    const sheet = document.querySelector('[data-fits]')
    if (!sheet) return null
    return { minutes: sheet.querySelector('[data-fits-minutes]')?.textContent?.trim() ?? '', rows: sheet.querySelectorAll('[data-fit-row]').length, empty: sheet.querySelector('[data-fits-empty]')?.textContent?.trim() ?? '' }
  })
  check('…the sheet of what fits in 15 minutes: rows, or words saying what to do', !!fits && (fits.rows > 0 || fits.empty.length > 10), JSON.stringify(fits))
  // Nothing fits yet, only tasks with no length: the words say the way on where the person is stuck, and taking it on
  // keys works. 1 gives the lit task 5 minutes, and it moves up as fitting ("34 tasks have no length yet" was all it
  // said, 13 Dec).
  if (fits && /Nothing fits/.test(fits.empty)) {
    const said = fits.empty
    await h.keyboard.press('1'); await wait(1200)
    const fitting = await h.evaluate(() => document.querySelectorAll('[data-fits] [data-fits-list] [data-fit-row]').length)
    check('…nothing fits yet: it says to press 1 to 5 on the lit task, and 1 moves that task up as fitting', /1 to 5/.test(said) && fitting === 1, JSON.stringify({ said: said.slice(0, 160), fitting }))
    await h.keyboard.press('Meta+z'); await wait(800)
  }
  // Pointed at, a length stays the one under the pointer: the row's keys, coming as it lit, slid “10” away and a press gave 15.
  const ten = await h.evaluate(() => { const rows = [...document.querySelectorAll('[data-fits] [data-fit-row]:not([data-fit-at]) [data-give-length]')]; const r = rows[1]?.querySelectorAll('button')[1]?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null })
  if (ten) {
    await h.mouse.move(ten.x - 3, ten.y); await h.mouse.move(ten.x, ten.y); await wait(400)
    const under = await h.evaluate(({ x, y }) => { const one = document.elementFromPoint(x, y); return { length: one?.closest('button')?.getAttribute('aria-label') ?? '', lit: !!one?.closest('[data-fit-at]') } }, ten)
    check('…a length pointed at on another row stays under the pointer as that row lights', under.lit && /~10 min/.test(under.length), JSON.stringify(under))
  }
  await h.keyboard.press('Escape'); await wait(700)
  check('…Esc puts the sheet away', !(await shown('[data-fits]')))
  await openSettings()
  await section('Tasks')
  await switchOf('Focus timer and site blocking').click(); await wait(700)
  await command('I have 15')
  const gone = await commandRows()
  check('…Focus timer off, and ⌘K no longer offers it', !gone.some((one) => /I have 15 minutes/.test(one)), gone.slice(0, 4).join(' | '))
  await h.keyboard.press('Escape'); await wait(400)
  if (hadFocus) (await openSettings(), await section('Tasks'), await switchOf('Focus timer and site blocking').click(), await wait(500))

  // ── Calendar: a second time zone ──
  await openSettings()
  await section('Calendar')
  await h.locator('[data-zone-switch]').first().click(); await wait(700)
  await h.locator('[data-zone-pick]').first().click(); await wait(800)
  // The list of zones over the rows under it, settled: solid, never the rows' words showing through its own.
  const solid = await h.evaluate(() => {
    const list = document.querySelector('[data-zone-list]')
    if (!list) return null
    let alpha = 1
    for (let el = list; el && el !== document.body; el = el.parentElement) alpha *= Number(getComputedStyle(el).opacity)
    const bg = getComputedStyle(list).backgroundColor
    const a = /rgba?\(([^)]+)\)/.exec(bg)?.[1].split(',').map(Number)[3]
    return { alpha: Math.round(alpha * 100) / 100, bg, filter: getComputedStyle(list).backdropFilter }
  })
  check('Calendar: the zone list stands solid over the rows under it', !!solid && solid.alpha > 0.98 && !/rgba\(.*, 0(\.\d+)?\)$/.test(solid.bg), JSON.stringify(solid))
  await h.keyboard.type('Tokyo', { delay: 30 }); await wait(400)
  await h.keyboard.press('Enter'); await wait(700)
  const preview = await said('[data-zone-preview]')
  check('Calendar: a second time zone picked by city, Tokyo, said in the setting', /Tokyo/.test(preview), preview)
  await goKeys(['g', 'c'])
  await h.keyboard.press('w'); await wait(1000)
  const zone = await said('[data-cal-zone-name]')
  check('…and the Calendar\'s week has Tokyo\'s column of hours', !!zone && (await pageId()) === 'calendar', zone || 'no second zone')
  await openSettings()
  await section('Calendar')
  await h.locator('[data-zone-switch]').first().click(); await wait(600)
  await goKeys(['g', 'c'])
  check('…off, and the week has one column of hours', !(await shown('[data-cal-zone-name]')))

  // ── Sound ──
  // Back to Settings first: the Focus steps that came between ended there, and went with Focus mode's cut.
  await openSettings()
  await section('Sound')
  await switchOf('Sounds').click(); await wait(600)
  const needs = await row('Volume').textContent()
  // A search started plays its ping, and Esc its fold (a section's own note is a scale, not a named cue).
  const searchSound = async () => {
    await h.evaluate(() => (window.haligtreeHeard.length = 0))
    await h.locator('input[placeholder="Search…"]').first().click()
    await h.keyboard.type('vol', { delay: 40 }); await wait(300)
    await h.keyboard.press('Escape'); await wait(500)
    return heard()
  }
  const quiet = await searchSound()
  check('Sound: Sounds off, Volume says it works with Sounds, now off, and a search plays nothing', /Works with .Sounds., now off/.test(needs ?? '') && quiet.length === 0, JSON.stringify({ needs: needs?.slice(0, 120), quiet }))
  await row('Volume').locator('[data-needs-on]').first().click(); await wait(600)
  const loud = await searchSound()
  check('…"Turn on Sounds" from the Volume row: Sounds on, and a search plays its sounds again', (await on('Sounds')) && loud.length > 0, JSON.stringify(loud))

  // ── Keys: Go to Inbox on G X ──
  await section('Keys')
  const change = h.locator('[aria-label="Change the keys for Go to Inbox"]').first()
  await change.scrollIntoViewIfNeeded(); await change.click(); await wait(400)
  await h.keyboard.press('g'); await wait(150); await h.keyboard.press('x'); await wait(900)
  const keysRow = await change.textContent()
  check('Keys: Go to Inbox recorded as G X', /G\s*X/.test(keysRow ?? ''), keysRow)
  await goKeys(['g', 'x'])
  check('…G X goes to the Inbox', (await pageId()) === 'inbox', await pageId())
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Shift+Slash'); await wait(900)
  const sheet = await h.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"][aria-label="Keyboard shortcuts"]')
    const line = dialog && [...dialog.querySelectorAll('[data-setting]')].find((one) => /Go to Inbox/.test(one.textContent))
    return dialog ? { line: line?.textContent?.replace(/\s+/g, ' ').trim() ?? '' } : null
  })
  check('…the shortcut sheet (?) lists Go to Inbox as G X', !!sheet && /G\s*X/.test(sheet.line) && !/G\s*I\b/.test(sheet.line), JSON.stringify(sheet))
  await h.keyboard.press('Escape'); await wait(600)
  check('…Esc puts the sheet away', !(await shown('[role="dialog"][aria-label="Keyboard shortcuts"]')))
  await goKeys(['g', 'y'])
  await goKeys(['g', 'i'])
  check('…and G I no longer does', (await pageId()) !== 'inbox', await pageId())
  await openSettings()
  await section('Keys')
  await h.locator('[data-setting]', { hasText: 'Go to Inbox' }).locator('button', { hasText: /^Reset$/ }).first().click(); await wait(600)
  await goKeys(['g', 'i'])
  check('…Reset, and G I goes to the Inbox again', (await pageId()) === 'inbox', await pageId())
  // Keys already taken (the owner, 19 Dec: a page "where users have customize this"): a power user finds the page from
  // the “?” list, puts Go to Inbox on Tasks' own G T, is told whose keys they are, and swaps the two.
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Shift+Slash'); await wait(900)
  await h.locator('[data-change-keys]').first().click({ timeout: 4000 }).catch(() => {}); await wait(1200)
  const inboxKeys = h.locator('[data-setting]', { hasText: 'Go to Inbox' }).filter({ has: h.locator('[aria-label="Change the keys for Go to Inbox"]') }).first()
  check('the “?” list\'s “Change keys…” opens Settings on Keys', (await pageId()) === 'settings' && await inboxKeys.isVisible().catch(() => false), await pageId())
  await inboxKeys.scrollIntoViewIfNeeded(); await inboxKeys.locator('[aria-label="Change the keys for Go to Inbox"]').click(); await wait(400)
  await h.keyboard.press('g'); await wait(150); await h.keyboard.press('t'); await wait(900)
  const told = (await inboxKeys.innerText().catch(() => '')).replace(/\s+/g, ' ')
  check('keys already taken: the row names what has them and offers to swap', /Same keys as Go to Tasks/.test(told) && /Swap their keys/.test(told), told)
  await inboxKeys.locator('[data-key-swap]').click({ timeout: 4000 }).catch(() => {}); await wait(700)
  check('…swapped, neither says it clashes', !/Same keys as/.test(await inboxKeys.innerText().catch(() => 'Same keys as')), await inboxKeys.innerText().catch(() => ''))
  await goKeys(['g', 't'])
  const onT = await pageId()
  await goKeys(['g', 'i'])
  const onI = await pageId()
  check('…G T goes to the Inbox and G I to Tasks', onT === 'inbox' && /^(today|tasks)$/.test(onI ?? ''), JSON.stringify({ onT, onI }))
  await openSettings(); await section('Keys')
  await h.getByRole('button', { name: 'Reset all' }).first().click({ timeout: 4000 }).catch(() => {}); await wait(700)
  await goKeys(['g', 'i'])
  check('“Reset all” puts every key back', (await pageId()) === 'inbox', await pageId())

  // ── Appearance: the sidebar's look, both ways, with Writing hidden first (the owner, 16 Dec: "ive switched to the
  // haligtree sidebar. where did my notes and writing go?"). Writing hidden from its row's right-click in the Haligtree
  // look; "Notes first" draws Writing's tree as the sidebar all the same; "Haligtree" again must bring Writing's row back
  // (picking a look switches Writing on), and its row opens Writing. Notes first drew it whatever its switch said, so the
  // switch stayed off unseen and Haligtree took Writing away.
  const writingRow = () => h.locator('aside nav button[data-side-row][aria-label="Writing"]').first()
  const lookNow = async () => (await h.evaluate(() => window.api.haligtree('settings'))).sidebarLook ?? 'haligtree'
  const pickSidebarLook = async (look) => {
    await openSettings()
    await section('Appearance')
    const choice = h.locator(`[data-choices="Sidebar look"] [data-choice="${look}"]`).first()
    await choice.scrollIntoViewIfNeeded()
    await choice.click()
    await until(async () => (await lookNow()) === look)
    await wait(1200)
  }
  if ((await lookNow()) !== 'haligtree') await pickSidebarLook('haligtree')
  await h.keyboard.press('Escape')
  await writingRow().click({ button: 'right' })
  await h.getByRole('menuitem', { name: 'Hide from the sidebar' }).first().click()
  await until(async () => !(await writingRow().isVisible().catch(() => false)))
  check('Sidebar look: Writing hidden from its row\'s right-click is gone from the Haligtree sidebar', !(await writingRow().isVisible().catch(() => false)))
  await pickSidebarLook('notes')
  await h.keyboard.press('Escape'); await wait(600)
  const notesTree = await h.evaluate(() => [...document.querySelectorAll('[data-side-tab-tree="articles"] button')].filter((one) => one.getBoundingClientRect().height > 0).length)
  check('…"Notes first" picked in Settings: Writing\'s folders and pages, as its tree, are the sidebar', notesTree > 0 && (await h.locator('[data-side-tab-tree="articles"][data-side-view="tree"]').count()) === 1, `${notesTree} rows in Writing's tree`)
  await pickSidebarLook('haligtree')
  await h.keyboard.press('Escape')
  const writingBack = await until(() => writingRow().isVisible(), 4000)
  check('…"Haligtree" picked again: Writing\'s row is back in the sidebar', writingBack, JSON.stringify(await h.evaluate(() => [...document.querySelectorAll('aside nav button[data-side-row]')].map((one) => one.getAttribute('aria-label')).filter(Boolean).slice(0, 12))))
  if (writingBack) {
    await writingRow().click()
    await until(async () => (await pageId()) === 'articles')
    check('…and pressing it opens Writing, its pages listed', (await pageId()) === 'articles' && (await h.locator('[data-page] [data-row]').count()) > 0, await pageId())
  }

  // ── A milestone's card, at the foot of the dark sidebar ──
  // “Try a celebration”: its name reads on its card. It was the page's dark ink on the frame's dark, "100 captures kept"
  // hard to make out (22 Dec), and once before the frame's light ink on paper (2 Dec).
  await openSettings()
  await section('Scenery')
  const tryOne = h.getByRole('button', { name: 'Try a celebration', exact: true }).first()
  await tryOne.scrollIntoViewIfNeeded(); await tryOne.click()
  await until(() => shown('[data-celebration] [role="status"]'))
  await wait(400)
  const cardInk = await h.evaluate(() => {
    const card = document.querySelector('[data-celebration] [role="status"]')
    const head = card?.querySelector('[data-celebration-headline]')
    if (!card || !head) return null
    const dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const light = (color, under) => { dot.fillStyle = under ?? '#fff'; dot.fillRect(0, 0, 1, 1); dot.fillStyle = color; dot.fillRect(0, 0, 1, 1); return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255).map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0) }
    const paper = getComputedStyle(card).backgroundColor
    const [a, b] = [light(getComputedStyle(head).color, paper), light(paper)].sort((x, y) => y - x)
    return { said: head.textContent.trim(), ratio: Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10 }
  })
  check('a milestone tried: its name reads on its card, 4.5 to 1 or better', !!cardInk && cardInk.ratio >= 4.5, JSON.stringify(cardInk))
  await h.keyboard.press('Escape')

  // ── A film picked for a moment ──
  // Over what a card plays, it is refused as it is picked, with its size and the limit: it was taken, and then never
  // played, without a word (22 Dec).
  {
    const dir = mkdtempSync(join(tmpdir(), 'haligtree-film-'))
    writeFileSync(join(dir, 'party.gif'), Buffer.alloc(30 * 1048576))
    await electron.evaluate((_electron, path) => {
      const g = globalThis
      g.qaRealOpen = g.nativeDialog.showOpenDialog
      g.nativeDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, join(dir, 'party.gif'))
    try {
      const moment = h.locator('[data-moment="tasks"]').first()
      await moment.scrollIntoViewIfNeeded()
      await moment.getByRole('button', { name: 'Your file', exact: true }).click()
      const said = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
      await until(async () => /party\.gif/.test(await said()))
      const picks = (await h.evaluate(() => window.api.haligtree('settings'))).celebrationPicks ?? {}
      check('a 30 MB file for a moment is refused as it is picked, its size and the 25 MB limit said, and not kept', /“party\.gif” is 30 MB.*25 MB/.test(await said()) && !(picks.tasks ?? []).length, JSON.stringify({ said: await said(), picks }))
    } finally {
      await electron.evaluate(() => { globalThis.nativeDialog.showOpenDialog = globalThis.qaRealOpen })
      rmSync(dir, { recursive: true, force: true })
    }
  }

  // ── Import and backups: unused files ──
  await openSettings()
  await h.locator('[data-section="Import and backups"]').first().click(); await wait(80)
  // Its figures read in late move nothing: “Measuring…” widened into “saves about 252 MB” and put the next button on a
  // new line, the rows under it jumping down (the owner, 16 Dec).
  const freeAt = async () => h.evaluate(() => document.querySelector('[data-free-space]')?.getBoundingClientRect().height ?? -1)
  const freeFirst = await freeAt(); await wait(2500); const freeLater = await freeAt()
  check('Import and backups: the Free up space buttons keep their height as their figures come in', freeFirst > 0 && Math.abs(freeFirst - freeLater) < 1, `${freeFirst} → ${freeLater}`)
  // The ↓ stands under the settings' column, not the column and the list of sections beside it (the owner, 16 Dec).
  const downAt = await h.evaluate(() => { const col = document.querySelector('[data-settings-column]'); const down = col?.closest('section')?.querySelector('[data-more-below] > *'); if (!down || !col) return null; const d = down.getBoundingClientRect(); const c = col.getBoundingClientRect(); return Math.round((d.left + d.width / 2) - (c.left + c.width / 2)) })
  check('…its ↓ is centred on the settings, not on the page beside them', downAt === null || Math.abs(downAt) <= 2, String(downAt))
  // A picture kept two days ago whose note has gone for good since: the Mac has read it by now, and what it wrote down of it is no use of it.
  const loose = await h.evaluate(async () => {
    const canvas = new OffscreenCanvas(320, 200)
    const g = canvas.getContext('2d')
    for (let n = 0; n < 60; n++) (g.fillStyle = `hsl(${n * 37} 60% 50%)`, g.fillRect((n * 53) % 320, (n * 29) % 200, 40, 24))
    return window.api.saveImage('image/png', new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()))
  })
  const looseFile = join(process.env.QA_DATA, 'sandbox', 'assets', loose.split('/').pop())
  await h.evaluate((src) => window.api.imageText(src), loose)
  utimesSync(looseFile, new Date(Date.now() - 2 * 86_400_000), new Date(Date.now() - 2 * 86_400_000))
  await row('Free up space').locator('button', { hasText: 'Find unused files' }).first().click()
  const unused = await until(() => shown('[role="dialog"][aria-label="Unused pictures and files"]'))
  await wait(1500)
  const unusedSaid = await said('[role="dialog"][aria-label="Unused pictures and files"]')
  check('Free up space: "Find unused files…" opens its sheet, which says what it found', unused && unusedSaid.length > 10, unusedSaid.slice(0, 160))
  check('…a picture no note holds is among them, though the Mac has read it', await until(() => h.evaluate(() => !!document.querySelector('[data-unused-grid] [role="checkbox"][aria-label^="Picture"]'))), unusedSaid.slice(0, 300))
  await h.keyboard.press('Escape'); await wait(700)
  check('…Esc puts it away', !(await shown('[role="dialog"][aria-label="Unused pictures and files"]')))

  // ── Settings in the right half of a split, Home on the left, scrolled to its end with the wheel as a trackpad does
  // (small pushes): the last row of Writing stands whole above the pane's foot and clear of “Top” and “New” (the owner,
  // 16 Dec, Settings › Writing in a split: "why does this bug keep happening? its refusing to let me scroll to the
  // bottom"; first 7 Dec at the same rows). ──
  await goKeys(['g', 'y'])
  await h.evaluate(() => {
    document.activeElement?.blur?.()
    // Every frame while the window splits: how far the Today card's words run past the box that holds them.
    window.__past = { most: 0, frames: 0, wide: new Set() }
    const look = () => {
      const card = [...document.querySelectorAll('[data-brief-call]')].find((one) => one.offsetWidth)
      const box = card?.closest('.overflow-clip')
      if (box) {
        const past = Math.round(card.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom)
        window.__past.most = Math.max(window.__past.most, past)
        window.__past.wide.add(card.offsetWidth)
      }
    }
    // Read once the frame is painted, as an eye sees it: in the frame's own callback the box has not yet been told the
    // size of what it holds, and a card right on the page read as 234px too tall for it (24 Dec).
    const painted = new MessageChannel()
    painted.port1.onmessage = look
    const each = () => { painted.port2.postMessage(0); if (window.__past.frames++ < 600) requestAnimationFrame(each) }
    requestAnimationFrame(each)
  })
  // One reading at the whole width first.
  await wait(300)
  await h.keyboard.press('Alt+Meta+Backslash')
  await until(() => h.evaluate(() => document.querySelectorAll('[data-split-area] [data-pane]').length === 2), 5000)
  await wait(600)
  const past = await h.evaluate(() => { const { most, frames, wide } = window.__past; window.__past.frames = 600; return { most, frames, widths: wide.size } })
  check('As the window splits, Home’s Today card is as tall as its words in every frame, so none lie over the line under it', past.widths > 1 && past.most <= 1, JSON.stringify(past))
  // ⌘K from the new half's own search (an Esc there would close the half): Settings opens in it.
  await h.keyboard.press('Meta+k'); await h.waitForSelector('[role="dialog"] input', { timeout: 5000 })
  await h.keyboard.type('Settings', { delay: 25 }); await wait(700); await h.keyboard.press('Enter')
  const rightSettings = () => h.evaluate(() => { const all = document.querySelectorAll('[data-split-area] [data-pane]'); return all.length === 2 && !!all[1].querySelector('[data-settings-column]') && !all[0].querySelector('[data-settings-column]') })
  const splitSettings = await until(rightSettings, 6000)
  await h.locator('[data-split-area] [data-pane]:last-of-type [data-section="Writing"]').first().click(); await wait(800)
  const rightScroller = '[data-split-area] [data-pane]:last-of-type [data-page-scroll]:has([data-settings-column])'
  const sbox = await h.locator(rightScroller).first().boundingBox()
  await h.mouse.move(sbox.x + sbox.width / 2, sbox.y + sbox.height / 2)
  // Pushes of 8px, as a trackpad sends them (a wheel's steps of 100 never showed it), until the page stops moving,
  // at most 900.
  let resting = 0
  for (let pushes = 0, last = -1; pushes < 900 && resting < 24; pushes++) {
    await h.mouse.wheel(0, 8); await wait(12)
    const now = await h.evaluate((s) => document.querySelector(s)?.scrollTop ?? 0, rightScroller)
    resting = now === last ? resting + 1 : 0
    last = now
  }
  await wait(900)
  const foot = await h.evaluate((s) => {
    const box = document.querySelector(s)
    const pane = box?.closest('[data-pane]')
    const rows = [...(box?.querySelectorAll('[data-setting]') ?? [])].filter((one) => one.getBoundingClientRect().height > 0)
    const last = rows.at(-1)?.getBoundingClientRect()
    const fab = document.querySelector('div[data-new-float]')?.getBoundingClientRect()
    const top = pane?.querySelector('[data-back-to-top] button')?.getBoundingClientRect()
    const hits = (a, b) => !!a && !!b && b.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    return {
      row: rows.at(-1)?.getAttribute('data-setting-title'), rowBottom: Math.round(last?.bottom ?? 0), paneBottom: Math.round(pane?.getBoundingClientRect().bottom ?? 0),
      atEnd: !!box && box.scrollHeight - box.clientHeight - box.scrollTop <= 2, left: box ? Math.round(box.scrollHeight - box.clientHeight - box.scrollTop) : null,
      underNew: hits(last, fab), underTop: hits(last, top)
    }
  }, rightScroller)
  check('Settings › Writing in the right half of a split, wheeled to its end: its last row stands whole above the pane\'s foot, clear of “Top” and “New”',
    splitSettings && foot.atEnd && !!foot.row && foot.rowBottom > 0 && foot.rowBottom <= foot.paneBottom - 8 && !foot.underNew && !foot.underTop, JSON.stringify({ splitSettings, ...foot }))

  // ── Every picker of picture tiles in Settings (themes, looks, cards, the sidebar, quick capture, Review…), in every
  // section: each picture stands in the middle of its tile (what it draws, measured by what paints, within 2 px), and
  // no row of tiles ends with one alone at any width from narrow to wide (the owner, 16 Dec, of “Dim all but…”: “its
  // not weird to you that this is not centered etc?”, its sample pinned top left and “Paragraph” alone on a second
  // row). ──
  // Read at rest, as a person sees a picture once it holds still: with the Mac's Reduce motion on, every sample that
  // plays on a loop (Progress bars' Dino run runs, hops and sits by its flag) shows its still frame (lib/use-alive.ts).
  // Read while playing, the Dino's drawing moved under the measure: 0,2.5 in one gate, centred when run alone (19 Dec).
  await h.emulateMedia({ reducedMotion: 'reduce' }); await wait(400)
  await openSettings()
  const sectionNames = await h.evaluate(() => [...new Set([...document.querySelectorAll('[data-section]')].map((one) => one.getAttribute('data-section')))])
  const offCentre = []
  const lone = []
  const cutWords = []
  let pickers = 0
  const pageWidths = []
  for (const name of sectionNames) {
    await section(name)
    const found = await h.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 40))))
      const grids = [...document.querySelectorAll('[data-choices], [data-theme-tiles]')].filter((one) => one.getBoundingClientRect().height > 0)
      // Held still: a sample stopped mid-way still slides to its end (the Dino to its flag, 0.7 s), then draws its last part.
      const moving = () => grids.some((grid) => !!grid.querySelector('.pb-dino:not([data-seated])') || grid.getAnimations({ subtree: true }).some((one) => one.playState === 'running' && one.effect?.getComputedTiming().endTime !== Infinity))
      for (let quiet = 0, tries = 0; quiet < 3 && tries < 40; tries++) { quiet = moving() ? 0 : quiet + 1; await frame() }
      const off = []
      const alone = []
      const cut = []
      // What a picture draws: its painted boxes, pictures and words, inside the tile.
      const ink = (tile) => {
        const box = tile.getBoundingClientRect()
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity
        const add = (one) => {
          const L = Math.max(one.left, box.left + 1), T = Math.max(one.top, box.top + 1), R = Math.min(one.right, box.right - 1), B = Math.min(one.bottom, box.bottom - 1)
          if (R - L < 0.5 || B - T < 0.5) return
          l = Math.min(l, L); t = Math.min(t, T); r = Math.max(r, R); b = Math.max(b, B)
        }
        // What a box clipping its overflow cuts off is not drawn: a bar's fill slid off its left end, a blurred picture
        // scaled past its frame. Read inside every such box between it and the tile, and nothing under one that is clear.
        const seen = (el) => {
          let shown = el.getBoundingClientRect()
          for (let up = el; up && up !== tile; up = up.parentElement) {
            const look = getComputedStyle(up)
            if (Number(look.opacity) === 0) return null
            if (up !== el && look.overflow !== 'visible') {
              const clip = up.getBoundingClientRect()
              shown = { left: Math.max(shown.left, clip.left), top: Math.max(shown.top, clip.top), right: Math.min(shown.right, clip.right), bottom: Math.min(shown.bottom, clip.bottom) }
            }
          }
          return shown
        }
        const within = (el, one) => { const clip = seen(el); return clip && add({ left: Math.max(one.left, clip.left), top: Math.max(one.top, clip.top), right: Math.min(one.right, clip.right), bottom: Math.min(one.bottom, clip.bottom) }) }
        for (const el of tile.querySelectorAll('*')) {
          const look = getComputedStyle(el)
          if (look.display === 'none' || look.visibility === 'hidden') continue
          const inSvg = el.closest('svg') && el.tagName.toLowerCase() !== 'svg'
          const paints = /^(svg|img|canvas|video)$/i.test(el.tagName) || look.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(look.backgroundColor) || parseFloat(look.borderTopWidth) > 0 || parseFloat(look.borderLeftWidth) > 0
          if (paints && !inSvg) within(el, el.getBoundingClientRect())
          for (const node of el.childNodes) if (node.nodeType === 3 && node.textContent.trim()) { const range = document.createRange(); range.selectNodeContents(node); for (const one of range.getClientRects()) within(el, one) }
        }
        return l === Infinity ? null : { dx: Math.round(((l + r) / 2 - (box.left + box.right) / 2) * 10) / 10, dy: Math.round(((t + b) / 2 - (box.top + box.bottom) / 2) * 10) / 10 }
      }
      for (const grid of grids) {
        const label = grid.getAttribute('data-choices') ?? 'Theme'
        for (const tile of grid.querySelectorAll(':scope > * [data-preview]')) {
          const at = ink(tile)
          if (at && (Math.abs(at.dx) > 2 || Math.abs(at.dy) > 2)) off.push(`${label} › ${tile.parentElement?.textContent?.trim().slice(0, 30)}: ${at.dx},${at.dy}`)
        }
        // From narrow to wide: the tiles in a row, read once the grid has been laid out at that width.
        const count = grid.children.length
        const was = grid.style.width
        for (const width of [220, 260, 300, 340, 380, 420, 480, 540, 600, 680]) {
          grid.style.width = `${width}px`
          await frame()
          const across = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
          if (across > 1 && count > across && count % across === 1) alone.push(`${label} at ${width}px: ${count} in rows of ${across}`)
          for (const words of grid.querySelectorAll('[data-cite-sample], [data-cite-mode-sample]')) if (words.scrollHeight > words.clientHeight + 1) cut.push(`${label} at ${width}px: ${words.scrollHeight - words.clientHeight}px`)
        }
        grid.style.width = was
        await frame()
      }
      // Page width: each picture's words as wide as that width really is in the owner's window, so each is clearly
      // wider than the one before (the owner, 16 Dec: "look very similar, maybe make narrow narrower").
      const widths = [...document.querySelectorAll('[data-choices="Page width"] [data-preview]')].map((tile) => {
        const words = tile.querySelector('[data-words-column]')
        return words ? Math.round((words.getBoundingClientRect().width / words.parentElement.getBoundingClientRect().width) * 1000) / 10 : null
      })
      return { pickers: grids.length, off, alone, cut, widths }
    })
    pickers += found.pickers
    offCentre.push(...found.off.map((one) => `${name}: ${one}`))
    lone.push(...found.alone.map((one) => `${name}: ${one}`))
    cutWords.push(...found.cut)
    if (found.widths.length) pageWidths.push(...found.widths)
  }
  check('…Page width\'s pictures: Narrow, Wide and Full each clearly wider than the one before (by 18% of the little page or more; by eye they were 56, 78, 94)',
    pageWidths.length === 3 && pageWidths.every((one) => one !== null) && pageWidths[1] - pageWidths[0] >= 18 && pageWidths[2] - pageWidths[1] >= 18, JSON.stringify(pageWidths))
  await h.emulateMedia({ reducedMotion: null })
  check('Settings: every tile picker\'s picture stands in the middle of its tile, within 2 px', pickers > 10 && offCentre.length === 0, `${pickers} pickers; ${offCentre.length} off: ${offCentre.join(' | ')}`)
  // The switch for looking through a book by pointing at its cover is in Settings, and turns that off (the owner, 16 Dec:
  // it "was for seeking through the thumbnails themselves", not the strip in a book's panel).
  await section('Appearance')
  const coverSwitch = h.locator('[data-cover-pages-switch]').first()
  await coverSwitch.scrollIntoViewIfNeeded(); await coverSwitch.click(); await wait(300)
  const coverOff = await h.evaluate(() => localStorage.getItem('pdf-strip-seeks'))
  await coverSwitch.click(); await wait(300)
  check('Appearance: “Pages under a book\'s cover” turns looking through a cover off and on', coverOff === '0' && (await h.evaluate(() => localStorage.getItem('pdf-strip-seeks'))) === '1', String(coverOff))
  check('…and a citation\'s example is never cut through its last line, at any width', cutWords.length === 0, cutWords.join(' | '))
  check('…and no row of tiles ends with one alone, at any width', pickers > 10 && lone.length === 0, `${lone.length}: ${lone.join(' | ')}`)

  check('no page errors along the way', c.errors.filter((one) => one.includes('PAGEERROR')).length === 0, c.errors.join(' | ').slice(0, 300))
} catch (error) {
  check('the walk ran to the end', false, String(error?.stack ?? error).slice(0, 500))
} finally {
  await close()
}
done()
