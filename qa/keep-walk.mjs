// Reading and keeping, walked by someone "interested in too many things" catching up on a pile, then the same pages
// again as a first-timer who clicks the wrong thing. One long run on the sandbox book, every step through the screen:
// the sidebar, G and a letter, ⌘K, a button, a right-click, a key. Nothing is set up behind the app's back; the app's
// own lists are only read to check what the screen says (how many, which kind).
//
// The pages and tabs it reaches, and what it does on each (the inventory's "Reading and keeping" share):
//   the Terms page (from "What Haligtree can do" › "Try it": the other four kind pages, Notes, Tasks,
//   Quotes and Links, have no way in at all, and the Inbox has no kind chips) · Inbox as tiles (Display › Small grid) · Tidy and Decide passes ·
//   Read through gone (Go through…, a list's ⋯, ⇧⌘R, a row's "Open in…") · a note over the page · the Queue and its reader · Feed › Reading, Liked ·
//   Questions › Answered, Words · Gems as a grid · Sources as a grid · Archive › People and works · Tags list · Map · What's new ·
//   Writing › a folder's Notes and Questions tabs · Files › Documents, Audio, Table · an EPUB in the reader ·
//   "Open anything here".
//   qa/run-one.sh out-x keep-walk
import { writeFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { contrast, luminance, readPng } from './pixels.mjs'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const reached = new Set()
const waitFor = async (test, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test().catch(() => false)) return true; await wait(150) } return false }
const page = () => h.evaluate(() => document.querySelector('[data-pane-front] [data-page], [data-page]')?.getAttribute('data-page') ?? '')
// What the window says, for a failed check: the page, its top line and the first words on it.
const said = () => h.evaluate(() => {
  const at = document.querySelector('[data-page]')
  const dialog = [...document.querySelectorAll('[role="dialog"]')].map((one) => one.getAttribute('aria-label')).join(',')
  return `page=${at?.getAttribute('data-page')} dialogs=[${dialog}] "${(at?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 220)}"`
})
const count = () => h.evaluate(() => {
  const one = [...document.querySelectorAll('[data-list-count]')].find((el) => el.getClientRects().length)
  return one ? Number(String(one.getAttribute('data-list-count')).replace(/[^0-9]/g, '')) : null
})
// Rows on the page in front (a list row, a tile), seen on screen.
const rows = (scope = '[data-page]') => h.evaluate((scope) => [...document.querySelectorAll(`${scope} [data-id]`)].filter((el) => el.getClientRects().length && !el.closest('aside, [data-side-tree]')).map((el) => el.getAttribute('data-id')), scope)
const side = async (label) => { await h.locator(`aside button[data-side-row][aria-label="${label}"]`).first().click(); await wait(1200) }
const keys = async (...list) => { for (const key of list) { await h.keyboard.press(key); await wait(120) } await wait(1100) }
const cmdk = async (words, pick) => {
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type(words, { delay: 20 }); await wait(900)
  if (pick) {
    const row = h.locator('[role=dialog][aria-label=Search] [data-action-label]', { hasText: pick }).first()
    if (await row.count()) { await row.click(); await wait(1200); return true }
    await h.keyboard.press('Escape'); await wait(300); return false
  }
  await h.keyboard.press('Enter'); await wait(1400)
  return true
}
const tab = async (chips, value) => { await h.locator(`[data-chips="${chips}"] [data-chip="${value}"]`).first().click(); await wait(1000) }
const chipOn = (chips, value) => h.locator(`[data-chips="${chips}"] [data-chip="${value}"]`).first().getAttribute('aria-selected').then((one) => one === 'true').catch(() => false)
const anyDialog = () => h.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((one) => one.getClientRects().length).map((one) => one.getAttribute('aria-label') ?? '?'))
// Letting go of a carry, its frames watched (Long Animation Frames, as Chromium takes a frame apart): every frame over
// 20 ms from the let-go until 800 ms after, each with the scripts that ran in it by function and file and the style and
// layout after them, so a slow drop names what held it (the owner, 19 Dec: "dropping is slow and drops frames"). A note
// opening in that time (the open one carried off, so the next comes in) is told apart: `own` are the frames before it,
// the drop's; `opening` the one it opens in and those after, which cost what a note's page costs however it is opened.
const letGoWatched = async (act = () => h.mouse.up()) => {
  // The run's own pictures wait: one taken in this second holds the window's thread, and was counted as the drop's (22 Dec).
  await c.holdFrames(true)
  await h.evaluate(() => { window.__drop = { from: performance.now(), frames: [], opened: null }; const openNow = () => document.querySelector('.note-pane[data-open]')?.dataset.open ?? null; const was = openNow(); window.__drop.turn = new MutationObserver(() => { const now = openNow(); if (window.__drop && window.__drop.opened === null && now && now !== was) window.__drop.opened = Math.round(performance.now() - window.__drop.from) }); window.__drop.turn.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-open'] }); try { const watch = new PerformanceObserver((list) => window.__drop?.frames.push(...list.getEntries().filter((one) => one.duration > 20 && one.startTime + one.duration >= window.__drop.from).map((one) => ({ ms: Math.round(one.duration), at: Math.round(one.startTime - window.__drop.from), style: Math.round(one.styleAndLayoutStart ? one.startTime + one.duration - one.styleAndLayoutStart : 0), work: Math.round((one.renderStart || one.startTime + one.duration) - one.startTime), render: Math.round(one.renderStart ? one.startTime + one.duration - one.renderStart : 0), inScripts: Math.round(one.scripts.reduce((sum, run) => sum + run.duration, 0)), scripts: one.scripts.map((run) => `${run.invoker} ${run.sourceFunctionName || '?'} ${(run.sourceURL || '').split('/').pop()}:${run.sourceCharPosition} ${Math.round(run.duration)}ms (layout forced ${Math.round(run.forcedStyleAndLayoutDuration)}ms)`) })))); watch.observe({ type: 'long-animation-frame' }); window.__drop.watch = watch } catch {} })
  await act()
  await wait(800)
  await c.holdFrames(false)
  // Each slow frame says where its time went: the task before drawing (`work`, of it `inScripts` in scripts the frame
  // names) and the drawing (`render`, of it `style` for style and layout); the drop's own handler is timed apart (`letGo`),
  // and with what React drew straight after it (`drawn`).
  return h.evaluate(() => {
    const drop = window.__drop; drop?.watch?.disconnect(); drop?.turn?.disconnect(); window.__drop = null
    const frames = drop?.frames ?? [], opened = drop?.opened ?? null
    const timed = (name) => performance.getEntriesByType('measure').filter((one) => one.name === name && one.startTime >= (drop?.from ?? 0)).map((one) => Math.round(one.duration))
    const all = frames.map((one, at) => (at ? one : { ...one, letGo: timed('carry: let go'), drawn: timed('carry: let go, drawn') }))
    return { opened, own: all.filter((one) => opened === null || one.at + one.ms < opened), opening: opened === null ? [] : all.filter((one) => one.at + one.ms >= opened) }
  })
}
const longest = (frames) => Math.max(0, ...frames.map((one) => one.ms))
// A chapter fails alone: what it did not reach is said, and the walk goes on to the next.
const chapter = async (name, run) => {
  try { await run() } catch (error) { check(`${name}: ran to the end`, false, `${error.message.split('\n')[0]} | ${await said().catch(() => '')}`) }
  for (let i = 0; i < 3 && (await anyDialog()).length; i++) { await h.keyboard.press('Escape'); await wait(300) }
}
const display = async (name) => {
  await h.keyboard.press('f'); await wait(700)
  const panel = h.locator('[data-slot="popover-content"], [data-slot="sheet-content"]').filter({ hasText: 'View as' }).last()
  const open = (await panel.count()) > 0
  const pick = panel.getByRole('button', { name, exact: true }).first()
  const there = open && (await pick.count()) > 0
  if (there) { await pick.click(); await wait(900) }
  await h.keyboard.press('Escape'); await wait(400)
  return there
}
// At a list's end, nothing on the page is under the floating "New": the list keeps room at its foot for it (main.css
// --mf-new-room). Scrolled there by the wheel, as a person does; a word is under New when its line box meets New's.
const footClear = async (name) => {
  const box = await h.locator('[data-pane-front] [data-page], [data-page]').first().boundingBox()
  if (!box) return check(`${name}: the page is there to scroll`, false, await said())
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  // One flick of the wheel to the end, as a person throws a long list to its foot.
  await h.mouse.wheel(0, 40000)
  await wait(2200)
  const under = await h.evaluate(() => {
    const fab = document.querySelector('div[data-new-float]:not(:root)')?.getBoundingClientRect()
    if (!fab || !fab.width) return null
    const hits = []
    const all = document.createTreeWalker(document.querySelector('[role="main"]') ?? document.body, NodeFilter.SHOW_TEXT)
    for (let node = all.nextNode(); node; node = all.nextNode()) {
      const el = node.parentElement
      if (!node.textContent.trim() || !el || el.closest('[data-new-float], [data-floating], [data-float-switch], [data-toast], [role="dialog"], [role="menu"]')) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const range = document.createRange(); range.selectNodeContents(node)
      if ([...range.getClientRects()].some((one) => one.width && one.right > fab.left + 2 && one.left < fab.right - 2 && one.bottom > fab.top + 2 && one.top < fab.bottom - 2)) hits.push(node.textContent.trim().slice(0, 40))
    }
    return hits
  })
  check(`${name}: at the list's end nothing is under "New"`, Array.isArray(under) && under.length === 0, JSON.stringify(under))
  for (let i = 0; i < 10; i++) { await h.mouse.wheel(0, -2500); await wait(60) }
  await wait(500)
}
// A floating switch pressed, read on every frame the page draws through its glide (measured in the page, so a busy Mac
// still gives a frame each step; pictures came 1 or 2 per glide under load, 13 Dec). Each tab's words are seen when the
// pill's light words stay held over their tabs (the light row stands where it stood at rest while the pill moves over
// it) and the pill is never wider than the widest tab (13 Dec: "Answered" and "Looked up" blank under a pill caught
// between them; then a pill ballooned over two tabs mid-glide). The pill is what is seen of its layer (its clip-path):
// the layer keeps its size and place in every frame, or the browser lays the page out for each (23 Dec, a glide by its
// left and width: every frame of every tab pressed).
const glideSeen = async (chips, value) => {
  const out = await h.evaluate(async ({ chips, value }) => {
    // The bar on show, looked for in every frame: a page whose tab is another page (the Feed's “Liked”) draws its own bar
    // anew, and the one pressed is gone.
    let bar, tabs, ink, row
    const look = () => {
      const all = [...document.querySelectorAll(`[data-chips="${chips}"]`)].filter((one) => one.checkVisibility())
      bar = all.find((one) => one.querySelector(`[data-chip="${value}"][aria-selected="true"]`)) ?? all[0]
      if (!bar) return false
      tabs = [...bar.querySelectorAll('[role="tab"]')]
      ink = bar.querySelector('[data-chip-ink]'); row = ink?.firstElementChild
      return !!row
    }
    if (!look()) return { frames: 0, slips: 0, widest: 0, most: 0, none: true }
    const most = Math.max(...tabs.map((one) => one.getBoundingClientRect().width))
    const seen = () => { const clip = getComputedStyle(ink).clipPath; return parseFloat(/100% - ([\d.]+)px/.exec(clip)?.[1] ?? '999') - parseFloat(/([\d.]+)px round/.exec(clip)?.[1] ?? '0') }
    const box = () => [ink.offsetLeft, ink.offsetWidth].join()
    const lies = box()
    const place = () => row.getBoundingClientRect().left - tabs[0].getBoundingClientRect().left
    const rest = place()
    bar.querySelector(`[data-chip="${value}"]`).click()
    let frames = 0, slips = 0, widest = 0, laid = 0
    const steps = new Set()
    const end = performance.now() + 700
    while (performance.now() < end) {
      await new Promise((go) => requestAnimationFrame(go))
      if (!look()) continue
      frames++
      if (Math.abs(place() - rest) > 1.5) slips++
      widest = Math.max(widest, seen())
      steps.add(getComputedStyle(ink).clipPath)
      if (box() !== lies) laid++
    }
    return { frames, slips, laid, steps: steps.size, widest: Math.round(widest), most: Math.round(most) }
  }, { chips, value })
  await wait(500)
  return out
}
const glideCheck = async (chips, value, label) => {
  const glide = await glideSeen(chips, value)
  check(`${label}: every tab's words stay seen through the glide, and the pill never grows past one tab`, glide.frames >= 10 && glide.slips === 0 && glide.widest <= glide.most + 6,
    glide.none ? 'no pill carrying light words: the lit tab draws its words only after the pill arrives' : `${glide.frames} frames; light words off their tabs in ${glide.slips}; pill at most ${glide.widest}px, widest tab ${glide.most}px`)
  check(`${label}: the pill glides there, and no frame of it lays the page out (its layer keeps its size and place)`, glide.steps >= 5 && glide.laid === 0, `${glide.steps} places seen; its layer moved or resized in ${glide.laid} of ${glide.frames} frames`)
}
// A row's right-click, then "Open in…" › the way asked for (row-menu.tsx folds every other way to open in there).
const openIn = async (row, label) => {
  await row.click({ button: 'right' }); await wait(500)
  const nest = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Open in/ }).first()
  if (!(await nest.count())) { await h.keyboard.press('Escape'); return false }
  await nest.hover(); await wait(600)
  const way = h.locator('[role="menu"] [role="menuitem"]').filter({ hasText: new RegExp(`^${label}`) }).last()
  if (!(await way.count())) { await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); return false }
  await way.click(); await wait(1300)
  return true
}

try {
  // ---------- 1. A first-timer's stray ⌘Z, before anything is done ----------
  // ⌘Z takes back the last thing done in the window, a notice's Undo or one of the steps held after it went (ui.tsx,
  // `expire` and `held`), on any page. With nothing done yet it has nothing to take back. Pressed late in this walk, as
  // this step once was, it rightly took back the split the chapter before had ended ("Ended the split", Undo ⌘Z, still
  // on screen), and Gems read no count in its narrow pane (18 Dec: null vs 43). The window opens on the Journal with the
  // caret in the day's box, where G N is two letters written, not a way to Gems ("Morning: three coffees, one idea.g",
  // 19 Dec): a first-timer who knows no keys finds Gems through Search, which ⌘K opens from inside the box too.
  await chapter('A stray ⌘Z', async () => {
    await cmdk('Go to Gems', 'Go to Gems'); await wait(600)
    // Its rows, as a person sees them: on first opening Gems shows no count to read (round 10, 18 Dec: null vs null).
    const before = (await rows()).join()
    await h.keyboard.press('Meta+z'); await wait(900)
    const after = (await rows()).join()
    check('⌘Z with nothing to undo leaves Gems as it was', before.length > 0 && after === before && (await page()) === 'nuggets', `${after.split(',').length} rows vs ${before.split(',').length}, on ${await page()}`)
  })

  // ---------- 2. Terms: "What Haligtree can do" › Show me lands on the Inbox, whose folds part them by kind (cut list #66; Check backs are reminders now, #6) ----------
  await chapter('Terms in the Inbox', async () => {
    for (const [power, view, label, group] of [['glossary', 'inbox', 'Terms', 'Remembering']]) {
      await cmdk('What Haligtree can do')
      await wait(600)
      check(`⌘K opens "What Haligtree can do"`, (await page()) === 'powers', await said())
      await h.locator(`[data-page="powers"] [data-sections] button[data-section="${group}"]`).first().click(); await wait(900)
      // Left to sit, the page's moving pictures play once and rest: nothing on it still types or moves 12 seconds on
      // (they typed and moved for as long as the page lay open, 13 Dec).
      if (power === 'glossary') {
        await wait(12000)
        // Read as a person sees it: two pictures of the page two seconds apart show the same. A pixel counts as changed
        // when one of its colours moved more than a person can see (over 24 of 255). Byte for byte, the tilted sheets'
        // soft shadows drawn again a shade apart (at most 9 of 765, on 1.3% of the page, 19 Dec gate) read as movement,
        // where a letter typed changes a hundred pixels or more and a demo's step thousands.
        const look = async () => await h.locator('[data-page="powers"]').first().screenshot().catch(() => Buffer.alloc(0))
        const first = await look()
        await wait(2000)
        const second = await look()
        let moved = -1
        if (first.length && second.length) {
          const [a, b] = [readPng(first), readPng(second)]
          if (a.width === b.width && a.height === b.height) {
            moved = 0
            for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
              const [p, q] = [a.at(x, y), b.at(x, y)]
              if (Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > 24) moved++
            }
          }
        }
        // Changed: both pictures kept, so the eye can see what still moves.
        if (moved !== 0 && process.env.QA_SHOTS) for (const [n, one] of [['a', first], ['b', second]]) writeFileSync(`${process.env.QA_SHOTS}/powers-rest-${n}.png`, one)
        check('"What Haligtree can do", left to sit, rests: nothing types or moves 12 seconds on', moved >= 0 && moved <= 40, `${moved} pixels changed as a person would see`)
      }
      // Under the cards, the small tricks nobody would guess (the owner, 22 Dec: "i just dont want functionality and tricks
      // undocumented"): a few, then all of them for a press; and the page's search finds one by the move it takes.
      {
        // On the part with the most of them, as some hold no more than the first few.
        await h.locator('[data-page="powers"] [data-sections] button[data-section="Writing"]').first().click(); await wait(900)
        const small = h.locator('[data-page="powers"] [data-tricks]')
        await h.locator('[data-page="powers"] [data-tricks-all]').scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {}); await wait(400)
        const few = await h.locator('[data-page="powers"] [data-trick]').count(), of = Number(await small.getAttribute('data-tricks').catch(() => 0))
        await h.locator('[data-page="powers"] [data-tricks-all]').click({ timeout: 4000 }).catch(() => {}); await wait(700)
        const whole = await h.locator('[data-page="powers"] [data-trick]').count()
        const find = h.locator('[data-page="powers"] input').first()
        await find.fill('middle-click'); await wait(600)
        const found = await h.locator('[data-page="powers"] [data-trick]').allInnerTexts()
        await find.fill(''); await wait(600)
        check('under each part of "What Haligtree can do" its small tricks: a few, all of them on “Show all”, and the search finds one by its move',
          few === 8 && of > 8 && whole === of && found.length > 0 && found.every((one) => /middle-click/i.test(one)), JSON.stringify({ few, of, whole, found }))
        await h.locator(`[data-page="powers"] [data-sections] button[data-section="${group}"]`).first().click(); await wait(600)
      }
      const card = h.locator(`[data-power="${power}"]`).first()
      await card.scrollIntoViewIfNeeded().catch(() => {})
      await card.locator('button[aria-label="Try it"]').first().click()
      await wait(1600)
      check(`"Try it" on ${label} opens the Inbox`, (await page()) === view, await said())
      await h.keyboard.press('Escape'); await wait(500)
      reached.add(`${view}:${power}`)
    }
  })

  // ---------- 2a. Two rows carried into a sidebar folder, one after the other ----------
  // The owner, 19 Dec: "dragging and dropping breaks after the first drag and drop, the next one still drags, but you no
  // longer get a floating version of the item". An everyday user files one Inbox row into a folder, then carries the
  // next one out to the sidebar and back over the list (its own drag has it again there) and on into the same folder:
  // the row is in the hand, whole and under the pointer, the whole way. The third carry, into the Bin, is the next chapter.
  await chapter('Two rows into a folder', async () => {
    await keys('g', 'i')
    const folder = await h.evaluate(() => {
      const one = [...document.querySelectorAll('aside [data-keep-drop]:not([data-keep-drop="none"])')].find((el) => { const at = el.getBoundingClientRect(); return at.height > 12 && at.height < 44 && at.top > 60 && at.bottom < innerHeight - 280 })
      const at = one?.getBoundingClientRect()
      return at ? { id: one.dataset.keepDrop, x: at.left + at.width / 2, y: at.top + at.height / 2, w: Math.round(at.width), l: Math.round(at.left), r: Math.round(at.right) } : null
    })
    if (!folder) return check('the sidebar shows a folder to file a row into', false, await said())
    const inHand = (px, py) => h.evaluate(({ px, py }) => {
      const shown = (el) => { let o = 1; for (let at = el; at && at !== document.documentElement; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return getComputedStyle(el).visibility === 'visible' ? o : 0 }
      // Whichever draws it: the split's row in the hand, or the list's own row carried as itself.
      const card = [...document.querySelectorAll('[data-split-card] [data-card-face]'), ...document.querySelectorAll('[data-carried-self]')].find((el) => el.getClientRects().length && shown(el) > 0.05)
      const at = card?.getBoundingClientRect()
      // Every place lit in the sidebar drawn as a block of colour, a row as much as a wide place: none (a line alone).
      const filled = [...document.querySelectorAll('aside :is([data-queue-hot], [data-drop-hot], [data-nest-hot])')].filter((el) => !/rgba\(.*,\s*0\)|transparent/.test(getComputedStyle(el).backgroundColor)).length
      return { l: at ? Math.round(at.left) : 0, r: at ? Math.round(at.right) : 0, filled, w: at ? Math.round(at.width) : 0, seen: card ? Math.round(shown(card) * 100) / 100 : 0, under: !!at && py >= at.top - 6 && py <= at.bottom + 6 && px >= at.left - 30 && px <= at.right + 30, words: card ? card.textContent.trim().length : 0, empty: !!card?.querySelector('[data-carried-from]') || !!card?.closest('[data-carried-from]') }
    }, { px, py })
    const fileOne = async (round) => {
      // Carry 1 takes the first row (opened by a click first); the next take a row that is not the note open beside it.
      const rowNow = (id) => h.evaluate(({ id, round }) => { const one = [...document.querySelectorAll('[data-page] [data-row][data-id]')].find((el) => { const at = el.getBoundingClientRect(); return (id ? el.dataset.id === id : el.dataset.open === undefined || round === 1) && at.height > 20 && at.top > 80 && at.bottom < innerHeight - 200 }); const at = one?.getBoundingClientRect(); return at ? { id: one.dataset.id, x: at.left + 40, y: at.top + at.height / 2 } : null }, { id, round })
      let row = await rowNow(null)
      if (!row) return check(`carry ${round}: the Inbox has a row to carry`, false, await said())
      const go = async (x, y, steps, [x0, y0]) => { for (let i = 1; i <= steps; i++) { await h.mouse.move(x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps); await wait(40) } }
      // The first is the note open in front, picked by a click first: filed away, its folder still stays as it was.
      // Opened, the list narrows to a column beside the note: the row is found again where it now stands (pressed where it
      // stood before, the press fell in the note's words and carried nothing).
      let pressed = null
      if (round === 1) { pressed = await letGoWatched(() => h.mouse.click(row.x, row.y)); row = (await rowNow(row.id)) ?? row }
      // Every frame of the carry in which the list's own row in the hand is an emptied slot, a blank card (22 Dec: the row's
      // picture landing late emptied it after the hand was back over the list), or it has left the list and its card is not
      // drawn yet: the hand empty for a frame at each hand-over.
      await h.evaluate(() => { const out = window.__blankHand = { on: true, blank: 0 }; const look = () => { if ('splitDrag' in document.documentElement.dataset ? !document.querySelector('[data-split-card]') : document.querySelector('[data-carried-self] [data-carried-from]')) out.blank++; if (out.on) requestAnimationFrame(look) }; look(); setTimeout(() => { out.on = false }, 15000) })
      await h.mouse.move(row.x, row.y); await h.mouse.down()
      await go(row.x, row.y + 30, 4, [row.x, row.y]); await wait(150)
      const lifted = await inHand(row.x, row.y + 30)
      let from = [row.x, row.y + 30]
      if (round > 1) {
        // Out over the sidebar and back over the list: the list's own drag has it again.
        await go(folder.x, row.y + 30, 12, from); await wait(150)
        await go(row.x + 20, row.y + 60, 12, [folder.x, row.y + 30]); await wait(250)
        from = [row.x + 20, row.y + 60]
      }
      const back = await inHand(...from)
      await go(folder.x, folder.y, 14, from); await wait(250)
      const over = await inHand(folder.x, folder.y)
      const blank = await h.evaluate(() => { window.__blankHand.on = false; return window.__blankHand.blank })
      check(`carry ${round}: in no frame is the row in the hand a blank card, or missing`, blank === 0, `${blank} frames`)
      check(`carry ${round}: the row is in the hand the whole way, whole and under the pointer (lifted, ${round > 1 ? 'back over its list, ' : ''}over the folder)`, [lifted, back, over].every((one) => one.seen >= 0.95 && one.under && one.words > 0 && !one.empty), JSON.stringify({ lifted, back, over }))
      // Over the folder it is as wide as the folder's row, within 8px (the owner, 19 Dec: "the width of the item needs to
      // correspond to where its about to be dropped").
      check(`carry ${round}: over the folder the row in the hand is as wide as the folder's row`, Math.abs(over.w - folder.w) <= 8, JSON.stringify({ hand: over.w, folder: folder.w }))
      // And lies on it: its left and right edges on the folder's own, within 2px, lying flat (lifted and turned it stood
      // 7px left of the folder's line and past it on the right, the lead's frames, 19 Dec); and the folder lights by a
      // line alone, never a filled block.
      check(`carry ${round}: over the folder the row in the hand lies exactly on the folder's row, its edges on the folder's within 2px, and nothing in the sidebar lights as a filled block`, Math.abs(over.l - folder.l) <= 2 && Math.abs(over.r - folder.r) <= 2 && over.filled === 0, JSON.stringify({ hand: [over.l, over.r], folder: [folder.l, folder.r], filled: over.filled }))
      const slow = await letGoWatched()
      // The drop's own frames are held to 20 ms. The first carries the note open beside the list, so the Inbox opens the
      // next one as it leaves: that opening may hold a frame no longer than pressing a row to open it did.
      check(`carry ${round}: let go on the folder, no frame of the drop runs over 20 ms`, slow.own.length === 0, JSON.stringify(slow))
      if (round === 1) check('carry 1: the next note opens in its place, no frame longer than a note pressed open takes', slow.opened !== null && pressed.opened !== null && longest(slow.opening) <= Math.max(50, longest(pressed.opening) + 20), JSON.stringify({ next: slow.opening.map((one) => one.ms), pressed: pressed.opening.map((one) => one.ms) }))
      const filed = await waitFor(() => h.evaluate((id) => !document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`) && [...document.querySelectorAll('[data-toast]')].some((one) => /Moved/.test(one.textContent)), row.id), 4000)
      check(`carry ${round}: let go on the folder, the row leaves the Inbox and the notice says where it went`, filed, await said())
      // Settled into the folder, it is gone within half a second: no copy of it left lying over the folder's name, and none
      // running past the sidebar over the list (the lead's frames, 19 Dec: a faded copy on the folder, its title over the Inbox).
      await wait(500)
      const left = await h.evaluate(() => [...document.querySelectorAll('[data-landing]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05).map((one) => { const b = one.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)] }))
      check(`carry ${round}: half a second after the drop no copy of the row is left on the folder`, left.length === 0, JSON.stringify(left))
      await wait(400)
    }
    // What hangs open under the folder, counted before and after: a drop leaves it as it was (the owner, 19 Dec: "dont
    // expand the folder just because i dropped an item in it").
    const hanging = () => h.evaluate((id) => { const group = document.querySelector(`aside [data-keep-drop="${CSS.escape(id)}"]`)?.closest('[data-folder-group]') ?? document.querySelector(`aside [data-folder-group="${CSS.escape(id)}"]`); return group ? [...group.querySelectorAll('[data-folder-thing], [data-side-thing], [data-drag-open]')].filter((el) => el.getClientRects().length).length : -1 }, folder.id)
    const before = await hanging()
    await fileOne(1)
    const after = await hanging()
    check('a drop leaves the folder as it was: nothing more hangs open under it after (the note filed was the one open in front)', before === -1 || (before === 0 ? after === 0 : after <= before + 1), JSON.stringify({ before, after }))
    await fileOne(2)
    // Over a note hanging open under a folder, the drop is into that folder (the owner, 19 Dec: "why cant i drop in
    // here"): the folder and its rows light as one, the tag names it, and letting go files the row there.
    const kidAt = () => h.evaluate(() => {
      const groups = [...document.querySelectorAll('aside [data-folder-group]')].filter((el) => el.getClientRects().length)
      for (const group of groups) {
        const kid = [...group.querySelectorAll('[data-folder-thing], [data-side-thing], [data-drag-open]')].find((el) => { const at = el.getBoundingClientRect(); return at.height > 12 && at.top > 60 && at.bottom < innerHeight - 280 && el.closest('[data-folder-group]') === group })
        if (kid) { const at = kid.getBoundingClientRect(); return { id: group.dataset.folderGroup, name: group.dataset.folderName, x: at.left + at.width / 2, y: at.top + at.height / 2 } }
      }
      return null
    })
    let kid = await kidAt()
    if (!kid) {
      // None open: open one by its own fold, as a person would.
      await h.locator('aside [data-folder-group] button[aria-label^="Show what"], aside [data-folder-group] button[aria-expanded="false"]').first().click({ timeout: 3000 }).catch(() => {})
      await wait(600)
      kid = await kidAt()
    }
    if (!kid) return check('the sidebar has a folder open with a note under it', false, await said())
    const row = await h.evaluate(() => { const one = [...document.querySelectorAll('[data-page] [data-row][data-id]')].find((el) => { const at = el.getBoundingClientRect(); return at.height > 20 && at.top > 80 && at.bottom < innerHeight - 200 }); const at = one?.getBoundingClientRect(); return at ? { id: one.dataset.id, x: at.left + 40, y: at.top + at.height / 2 } : null })
    if (!row) return check('the Inbox has a third row to carry', false, await said())
    await h.mouse.move(row.x, row.y); await h.mouse.down()
    for (let i = 1; i <= 16; i++) { await h.mouse.move(row.x + ((kid.x - row.x) * i) / 16, row.y + ((kid.y - row.y) * i) / 16); await wait(40) }
    await wait(300)
    const lit = await h.evaluate((id) => {
      const group = document.querySelector(`aside [data-folder-group="${CSS.escape(id)}"][data-queue-hot]`)
      const tags = [...document.querySelectorAll('[data-split-card] [data-drag-label]')]
      const tag = tags.at(-1), face = document.querySelector('[data-split-card] [data-card-face]')
      const ink = document.createElement('span'); ink.className = 'text-foreground'; document.body.append(ink); const full = getComputedStyle(ink).color; ink.remove()
      const t = tag?.getBoundingClientRect(), f = face?.getBoundingClientRect()
      // The line goes round the folder's own row, never round the folder and all it holds (the owner, 20 Dec: a tall box).
      const own = group && [...group.querySelectorAll('.mf-drop-place[data-keep-drop]')].find((one) => one.closest('[data-folder-group]') === group && one !== group)
      const css = own ? getComputedStyle(own) : null
      return { hot: !!group, tag: tags.map((one) => one.textContent).join(' '),
        // Lit by a line round it, never a fill (the owner, 19 Dec: "rather just represent it using a border").
        fill: css?.backgroundColor ?? null, line: css?.boxShadow ?? null, whole: group ? getComputedStyle(group).boxShadow : null, tall: own?.getBoundingClientRect().height ?? 0,
        // What letting go does: over the sidebar, inside it right under the row (its left edge on the row's, its box within
        // the sidebar's edges), in the sidebar's full ink at the controls' size, solid on the sidebar's ground. Beside the
        // row it stood on the page next to the sidebar, over the Inbox's heading (the owner, 19 Dec: "finish").
        size: tag ? parseFloat(getComputedStyle(tag).fontSize) : 0,
        ink: tag ? (() => { const want = document.createElement('span'); want.className = 'text-foreground'; document.querySelector('aside').append(want); const c = getComputedStyle(want).color; want.remove(); return getComputedStyle(tag).color === c })() : false,
        solid: tag ? !/rgba\(.*,\s*0(\.\d+)?\)|transparent/.test(getComputedStyle(tag).backgroundColor) : false,
        under: !!t && !!f && t.top >= f.bottom - 2 && Math.abs(t.left - f.left) <= 2,
        words: t ? [Math.round(t.left), Math.round(t.right)] : null, side: (() => { const b = document.querySelector('aside').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)] })() }
    }, kid.id)
    check('over a note under an open folder, the folder lights with its rows and the tag says “Move into” it', lit.hot && lit.tag.includes('Move into') && lit.tag.includes(kid.name ?? ''), JSON.stringify({ ...lit, folder: kid.name }))
    check('the lit folder is drawn with a line round its own row and no fill: nothing turns into a block', /rgba\(.*,\s*0\)|transparent/.test(lit.fill ?? '') && /inset/.test(lit.line ?? '') && lit.whole === 'none' && lit.tall > 20 && lit.tall < 40, JSON.stringify({ fill: lit.fill, line: lit.line, whole: lit.whole, tall: lit.tall }))
    check('over the sidebar, what letting go does is said inside the sidebar right under the row, within its edges, solid, in its full ink at the controls\' size', lit.size >= 13 && lit.ink && lit.solid && lit.under && !!lit.words && lit.words[0] >= lit.side[0] - 1 && lit.words[1] <= lit.side[1] + 1, JSON.stringify({ size: lit.size, ink: lit.ink, solid: lit.solid, under: lit.under, words: lit.words, side: lit.side }))
    await h.mouse.up()
    const filed = await waitFor(() => h.evaluate((id) => !document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`) && [...document.querySelectorAll('[data-toast]')].some((one) => /Moved/.test(one.textContent)), row.id), 4000)
    check('let go there, the row is filed into that folder with a notice', filed, await said())
    await wait(900)
    // It was the note open in front, so the next one came on by itself, and the G I below typed “gi” into its name (24 Dec).
    check('the next note came on without taking the keys: no caret in its words', await h.evaluate(() => !!document.querySelector('.note-pane[data-open]') && !document.activeElement?.closest('[contenteditable="true"]')), await said())
  })

  // ---------- 2b. A row carried to the Bin by hand, balled up in its orbit ----------
  // The owner, 19 Dec, on a recording of this very carry ("i hate: that the item loses opacity, crumbles slowly instead of
  // instantly once its within distance, its pulled to the bottom left ... no haptics when you get close enough, the region
  // around the pill has no ring or reddish atmosphere indicating that is the orbit"), then the design they approved
  // ("great, this is it, implement"). An everyday user, by real pointer moves: picks a row up, crosses the sidebar, nears
  // the Bin, crosses its ring, moves about inside it, backs out, comes back and lets go, then takes it back with “Undo”.
  await chapter('A row carried to the Bin', async () => {
    await keys('g', 'i')
    const pick = await h.evaluate(() => {
      const row = [...document.querySelectorAll('[data-page] [data-row][data-id]')].find((one) => { const at = one.getBoundingClientRect(); return at.height > 20 && at.top > 80 && at.bottom < innerHeight - 320 })
      const bin = document.querySelector('aside [data-bin-drop]')?.getBoundingClientRect()
      const side = document.querySelector('aside')?.getBoundingClientRect()
      if (!row || !bin || !side) return null
      const at = row.getBoundingClientRect()
      const pins = [...document.querySelectorAll('aside [data-side-drop="pinned"], aside .mf-pin-head')].filter((one) => one.getClientRects().length).length
      return { id: row.dataset.id, x: at.left + 40, y: at.top + at.height / 2, text: row.textContent.replace(/\s+/g, ' ').trim(), sideX: side.left + side.width / 2, sideW: side.width, pins }
    })
    if (!pick) return check('the Inbox has a row and the sidebar a Bin to carry it to', false, await said())
    // Long tasks over 50 ms, counted from here (the paper is laid once, then only folded and drawn).
    // Each with when it began, against the steps of the walk (`window.__at`), and the paper's own timings: a long one says
    // where it fell, not only that it did.
    await h.evaluate(() => { window.__long = []; window.__at = { from: performance.now() }; try { new PerformanceObserver((list) => window.__long.push(...list.getEntries().map((one) => ({ ms: Math.round(one.duration), at: Math.round(one.startTime - window.__at.from) })))).observe({ type: 'longtask' }) } catch {}
      // The frames that ran long, as Chromium takes them apart (Long Animation Frames): the scripts in each, by function and
      // file, how long each ran, and the style and layout after them, so a slow pick-up names what held it.
      window.__frames = []
      try { new PerformanceObserver((list) => window.__frames.push(...list.getEntries().filter((one) => one.duration > 50).map((one) => ({ ms: Math.round(one.duration), at: Math.round(one.startTime - window.__at.from), render: Math.round(one.renderStart ? one.startTime + one.duration - one.renderStart : 0), style: Math.round(one.styleAndLayoutStart ? one.startTime + one.duration - one.styleAndLayoutStart : 0), work: Math.round((one.renderStart || one.startTime + one.duration) - one.startTime), render: Math.round(one.renderStart ? one.startTime + one.duration - one.renderStart : 0), inScripts: Math.round(one.scripts.reduce((sum, run) => sum + run.duration, 0)), scripts: one.scripts.map((run) => `${run.invoker} ${run.sourceFunctionName || '?'} ${(run.sourceURL || '').split('/').pop()}:${run.sourceCharPosition} ${Math.round(run.duration)}ms (layout forced ${Math.round(run.forcedStyleAndLayoutDuration)}ms)`) })))).observe({ type: 'long-animation-frame' }) } catch {} })
    const mark = (name) => h.evaluate((name) => (window.__at[name] = Math.round(performance.now() - window.__at.from)), name)
    // What a person sees: the row in the hand and how solid it is drawn, its slot in the list, the ball (the row's own
    // paper, or the drawn one with no paper), the orbit's haze and the Bin's icon as drawn.
    const seen = () => h.evaluate(({ id }) => {
      const shown = (el) => { let o = 1; for (let at = el; at && at !== document.documentElement; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return o }
      const card = document.querySelectorAll('[data-split-card]')
      const one = card[0]
      const face = one?.querySelector('[data-card-face]')
      const tags = [...document.querySelectorAll('[data-split-card] [data-drag-label]')].filter((tag) => tag.getClientRects().length).map((tag) => tag.textContent)
      const stage = document.querySelector('[data-paper-stage]')
      const sheet = stage?.style.visibility === 'visible' ? Number(stage.dataset.fold ?? 0) : 0
      const box = sheet >= 0.99 && stage.dataset.box ? stage.dataset.box.split(',').map(Number) : null
      const drawn = document.querySelector('[data-paper-ball]')
      const dot = drawn && shown(drawn) >= 0.95 ? drawn.getBoundingClientRect() : null
      const orbit = document.querySelector('[data-bin-orbit]')
      // The circle as drawn, and the layer it is cut by.
      const o = orbit?.querySelector('[data-orbit-circle]')?.getBoundingClientRect()
      const layer = orbit?.getBoundingClientRect()
      const aside = document.querySelector('aside')
      const side = aside?.getBoundingClientRect()
      const mark = document.querySelector('[data-bin-mark]')
      const foot = document.querySelector('aside [data-foot]')
      const more = document.querySelector('aside [data-more-below]')
      const icon = mark?.querySelector('svg')
      const row = document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`)
      return {
        cards: card.length,
        text: face?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        tags,
        // How solid the row in hand is drawn, every layer over it counted.
        inHand: face ? Math.round(shown(face) * 100) / 100 : 0,
        slot: !!row?.hasAttribute('data-carried-from'),
        fold: sheet,
        ball: box ? { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, kind: 'paper' } : dot ? { x: dot.left + dot.width / 2, y: dot.top + dot.height / 2, kind: 'drawn' } : null,
        haze: orbit ? Math.round(shown(orbit.querySelector('[data-orbit-haze]')) * 100) / 100 : 0,
        orbit: o && o.width ? { x: o.left + o.width / 2, y: o.top + o.height / 2, r: o.width / 2, left: o.left, right: o.right } : null,
        // Where the Bin stands in it (its icon's middle), and the sidebar's bottom edge, where the circle is cut.
        markAt: mark ? (({ left, top, width, height }) => ({ x: left + width / 2, y: top + height / 2 }))(mark.getBoundingClientRect()) : null,
        sideBottom: side ? side.bottom : 0,
        // Nothing of it outside the sidebar: its layer is the sidebar's own box, inside its border, cutting the circle.
        inside: !!layer && !!side && layer.left >= side.left - 0.5 && layer.right <= side.right + 0.5 && layer.top >= side.top - 0.5 && layer.bottom <= side.bottom + 0.5 && getComputedStyle(orbit).overflow === 'hidden' && orbit.parentElement === aside,
        // Behind the sidebar's rows: below them in the sidebar's own layer, so no word or icon is drawn under the glow.
        behind: !!orbit && Number(getComputedStyle(orbit).zIndex) < 0,
        markSeen: mark ? Math.round(shown(mark) * 100) / 100 : 0,
        // The Bin drawn over the ball (its paper's stage, the drawn ball's layer): under them a ball held over it hid it whole.
        markOver: !!mark && [stage, document.querySelector('[data-split-drop]')].every((one) => !one || Number(getComputedStyle(mark.parentElement).zIndex) > Number(getComputedStyle(one).zIndex)),
        // Whatever is docked in the sidebar's corner over the foot (the sandbox's welcome) is put away under the orbit.
        dock: (() => { const one = document.querySelector('[data-corner-dock]'); return one && one.children.length ? Math.round(shown(one) * 100) / 100 : 0 })(),
        footLine: foot ? getComputedStyle(foot).borderTopColor : null,
        more: more ? Math.round(shown(more) * 100) / 100 : 0,
        faceW: face ? Math.round(face.getBoundingClientRect().width) : 0,
        faceL: face ? Math.round(face.getBoundingClientRect().left) : 0,
        faceR: face ? Math.round(face.getBoundingClientRect().right) : 0,
        sideL: side ? Math.round(side.left) : 0,
        sideR: side ? Math.round(side.right) : 0,
        // A wide place lit as a block of colour (Writing's open space, a folder with its rows, Favorites): none.
        filled: [...document.querySelectorAll('aside :is([data-side-tab-tree], [data-folder-group], [data-side-drop])[data-queue-hot]')].filter((el) => !/rgba\(.*,\s*0\)|transparent/.test(getComputedStyle(el).backgroundColor)).length,
        ballW: box ? Math.round(box[2] - box[0]) : dot ? Math.round(dot.width) : 0,
        sideW: side ? Math.round(side.width) : 0,
        // The Bin as drawn: its ink, its turn, anything behind it, its size. Never changed by the hand.
        bin: icon ? [getComputedStyle(icon).color, getComputedStyle(icon.parentElement).transform, getComputedStyle(mark).backgroundColor, getComputedStyle(mark).boxShadow, Math.round(mark.getBoundingClientRect().width), Math.round(shown(mark) * 100) / 100].join(' | ') : null,
        pins: [...document.querySelectorAll('aside [data-side-drop="pinned"], aside .mf-pin-head')].filter((el) => el.getClientRects().length && Number(getComputedStyle(el).opacity) > 0.5).length,
        // Drawn with a dashed edge anywhere in the sidebar: none, carrying or not (the owner, 19 Dec: a dashed box round Favorites).
        dashed: [...document.querySelectorAll('aside *')].filter((el) => { const css = getComputedStyle(el); return css.outlineStyle === 'dashed' || css.borderTopStyle === 'dashed' }).filter((el) => !el.closest('[data-folder-empty]')).length,
        // Favorites under the hand: its place lit as it always was (data-queue-hot on it, its panel or heading filled), never a dashed box.
        favHot: !!document.querySelector('aside [data-side-drop="pinned"][data-queue-hot]'),
        hot: document.querySelectorAll('aside [data-queue-hot]').length,
        // The lit place's own row (a folder's row, not all it holds open under it): the row in the hand is as wide as it.
        hotW: (() => { const lit = document.querySelector('aside [data-queue-hot]'); const row = lit?.querySelector('[data-side-folder]') ?? lit; return row ? Math.round(row.getBoundingClientRect().width) : 0 })(),
        slab: [...document.querySelectorAll('aside [data-side-tab-tree][data-queue-hot]')].length,
        // A line drawn round a tall part of the sidebar (a border, an outline or a ring of shadow on anything over a third of
        // its height): none. Writing lit as a whole was boxed from under Favorites to the foot (the owner, 20 Dec).
        boxed: (() => { const tall = (side?.height ?? innerHeight) / 3; return [...document.querySelectorAll('aside *')].filter((el) => { const at = el.getBoundingClientRect(); if (at.height < tall || !el.checkVisibility()) return false; const css = getComputedStyle(el); return (css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) > 0) || ['Top', 'Left', 'Right', 'Bottom'].some((one) => css[`border${one}Style`] !== 'none' && parseFloat(css[`border${one}Width`]) > 0 && !/rgba\(.*,\s*0\)|transparent/.test(css[`border${one}Color`])) || /inset/.test(css.boxShadow) }).map((el) => `${el.tagName.toLowerCase()}${el.dataset.sideTabTree !== undefined ? '[data-side-tab-tree]' : ''} ${Math.round(el.getBoundingClientRect().height)}px`) })(),
        // Writing lit as a whole says where the row lands by the one drop line inside it.
        landLine: !!document.querySelector('aside [data-side-tab-tree][data-queue-hot] [data-drop-line]'),
        w: innerWidth, h: innerHeight
      }
    }, { id: pick.id })
    const go = async (x, y, steps = 10, from = null) => {
      const [x0, y0] = from ?? [x, y]
      for (let i = 1; i <= steps; i++) { await h.mouse.move(x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps); await wait(40) }
    }
    // The orbit's layer from the frame it is put in at pickup until it is fully there (the owner, 20 Dec: "i dont like
    // how slow it is"): one short fade, 100 ms or less. Capped at 3 s of frames.
    await h.evaluate(() => { const rec = (window.__orbitIn = { first: null, whole: null }); const from = performance.now(); const look = () => { const el = document.querySelector('[data-bin-orbit]'); const t = performance.now(); if (el && rec.first === null) rec.first = t; if (el && rec.whole === null && Number(getComputedStyle(el).opacity) >= 0.99) rec.whole = t; if (rec.whole === null && t - from < 3000) requestAnimationFrame(look) }; requestAnimationFrame(look) })
    await h.mouse.move(pick.x, pick.y); await mark('down'); await h.mouse.down()
    await go(pick.sideX, pick.y, 14, [pick.x, pick.y])
    await wait(250)
    await mark('sidebar')
    const over = await seen()
    const orbitIn = await h.evaluate(() => window.__orbitIn)
    check('picked up, the Bin\'s orbit is there within 100 ms (one short fade)', orbitIn?.first != null && orbitIn.whole != null && orbitIn.whole - orbitIn.first <= 117, JSON.stringify(orbitIn && { fadeMs: orbitIn.whole == null || orbitIn.first == null ? null : Math.round(orbitIn.whole - orbitIn.first) }))
    check('over the sidebar, what is in the hand is the row itself, once: its own words, and no chip under it unless over a place that takes it', over.cards === 1 && over.text === pick.text && (over.tags.length === 0 || over.hot > 0), JSON.stringify({ cards: over.cards, text: over.text, row: pick.text, tags: over.tags, hot: over.hot }))
    check('the row in the hand is whole, never see-through, and its place in the list is a quiet empty slot', over.inHand >= 0.98 && over.slot, JSON.stringify({ inHand: over.inHand, slot: over.slot }))
    // Far from the Bin nothing of it shows: the foot is as it always is (the owner, 19 Dec: "bin should only appear when i
    // am about this close").
    check('far from the Bin, no Bin and no haze show yet', over.haze <= 0.02 && over.markSeen <= 0.02, JSON.stringify({ haze: over.haze, mark: over.markSeen }))
    // Half a circle standing on the sidebar's bottom edge, a cut circle, never a dome (the owner, 20 Dec: "it should look
    // like a cut off circle not a cut off dome"): its middle on that edge, its arc meeting it inside the sidebar with the
    // same room each side, clear of the side edges and the rounded corners.
    // Its middle below the edge, so the arc meets the edge at a slant: a circle rising from below it, never an arch standing
    // straight up at its ends (the owner, 20 Dec: "still waiting for this arc to look like it belongs to a circle"). The
    // room each side is read where the arc meets the edge.
    const below = over.orbit ? over.orbit.y - over.sideBottom : 0
    const chord = over.orbit ? Math.sqrt(Math.max(0, over.orbit.r ** 2 - below ** 2)) : 0
    const room = over.orbit ? [over.orbit.x - chord - over.sideL, over.sideR - (over.orbit.x + chord)] : []
    check('the orbit is a circle rising from below the sidebar\'s bottom edge, its middle under that edge, its arc meeting it inside the sidebar with the same room each side, drawn behind its rows', !!over.orbit && below >= 0.3 * over.orbit.r && below <= 0.7 * over.orbit.r && Math.abs(over.orbit.x - pick.sideX) <= 2 && room.every((one) => one >= 6) && Math.abs(room[0] - room[1]) <= 2 && over.inside && over.behind, JSON.stringify({ orbit: over.orbit, below, side: { x: pick.sideX, l: over.sideL, r: over.sideR, bottom: over.sideBottom }, room, inside: over.inside, behind: over.behind }))
    // Over the sidebar the row is as wide as the sidebar's rows (the owner, 19 Dec: "the width of the item needs to
    // correspond to where its about to be dropped"), within 8px.
    // Over a place that takes it, as wide as that place's row (a folder's row is narrower than the sidebar, by its depth).
    const wantW = over.hot && over.hotW ? Math.min(over.hotW, over.sideW - 16) : over.sideW - 16
    check('over the sidebar the row in the hand is as wide as a sidebar row (the lit place\'s, when one is lit), within 8px', over.faceW > 0 && Math.abs(over.faceW - wantW) <= 8, JSON.stringify({ face: over.faceW, want: wantW, side: over.sideW, hot: over.hot, hotW: over.hotW }))
    // And it stands where those rows stand, the hand in the sidebar's middle: never hanging over the list beside it.
    check('over the sidebar the row in the hand stands within the sidebar, on its rows, never over the list', over.faceL >= over.sideL - 2 && over.faceR <= over.sideR + 2, JSON.stringify({ face: [over.faceL, over.faceR], side: [over.sideL, over.sideR] }))
    // Writing's panel lit under the hand says what letting go there does; no part lights as one slab with nothing said.
    check('over the sidebar nothing is boxed: no line round a tall part of it, and Writing lit as a whole shows where the row lands by the drop line', !over.boxed.length && (over.slab === 0 || over.landLine), JSON.stringify({ boxed: over.boxed, slab: over.slab, landLine: over.landLine }))
    check('the sidebar stays itself while carrying: Favorites still shows, no panel lit without saying what it does, no dashed edges', (pick.pins === 0 || over.pins > 0) && (over.slab === 0 || over.tags.length > 0) && over.dashed === 0, JSON.stringify({ before: pick.pins, during: over.pins, slab: over.slab, tags: over.tags, dashed: over.dashed }))
    // Over Favorites, it lights as it did before the Bin's paper came in: its own fill, no dashed box round it or round anything else.
    const fav = await h.evaluate(() => { const el = [...document.querySelectorAll('aside [data-side-drop="pinned"]')].find((one) => one.getClientRects().length); const box = el?.getBoundingClientRect(); return box && box.height > 8 ? { x: box.left + box.width / 2, y: box.top + Math.min(18, box.height / 2) } : null })
    if (fav) {
      await go(fav.x, fav.y, 6, [pick.sideX, pick.y])
      await wait(200)
      const onFav = await seen()
      // An Inbox note never goes in Favorites (the owner, 19 Dec: "cannot be an inbox and a favourite"): it stays unlit.
      check('carried over Favorites, an Inbox note leaves Favorites unlit, and nothing in the sidebar has a dashed edge', !onFav.favHot && onFav.dashed === 0, JSON.stringify({ hot: onFav.favHot, dashed: onFav.dashed }))
      await go(pick.sideX, pick.y, 6, [fav.x, fav.y])
    }
    const o = over.orbit ?? { x: pick.sideX, y: pick.y + 300, r: pick.sideW / 2 }
    // Toward the Bin from above, stopping just short of its ring: still the row itself, whole, and the haze redder.
    const short = [o.x, o.y - o.r - 24]
    await go(...short, 10, [pick.sideX, pick.y])
    await mark('toward')
    await wait(250)
    const near = await seen()
    check('just short of the ring the row is still itself and whole (no ball yet), and the Bin and its haze are coming in', near.inHand >= 0.98 && !near.ball && near.fold === 0 && near.haze > 0.05 && near.markSeen > 0.05, JSON.stringify({ inHand: near.inHand, ball: near.ball, fold: near.fold, haze: near.haze, mark: near.markSeen }))
    check('the Bin coming in, the foot\'s line under it is gone and the sidebar\'s “More below” arrow is put away', /rgba\(.*,\s*0\)|transparent/.test(near.footLine ?? 'transparent') && near.more <= 0.02, JSON.stringify({ line: near.footLine, more: near.more }))
    // A place a little above the ring that takes the row (Writing, a folder): it has the hand, lit by its line alone, and
    // the Bin's haze is only a shadow round the Bin, not red across the sidebar (the owner, 19 Dec, "critique": Writing lit
    // as a slab while the haze glowed at the foot 140px below the card).
    const above = await h.evaluate((o) => {
      for (let y = o.y - o.r - 10; y > o.y - o.r * 1.35; y -= 6) for (const x of [o.x, o.x - o.r * 0.4, o.x + o.r * 0.4]) {
        if (Math.hypot(x - o.x, y - o.y) <= o.r + 6) continue
        const place = document.elementsFromPoint(x, y).map((el) => el.closest('aside [data-keep-drop], aside [data-writing-drop], aside [data-folder-drop]')).find(Boolean)
        if (place) return { x, y }
      }
      return null
    }, o)
    if (above) {
      await go(above.x, above.y, 6, short)
      await wait(400)
      const lit = await seen()
      if (lit.hot > 0) check('short of the ring over a place that takes the row, the place lights by a line alone and the Bin\'s haze quiets at its one size', lit.filled === 0 && !!lit.orbit && Math.abs(lit.orbit.r - (over.orbit?.r ?? 0)) <= 1 && lit.haze <= 0.2 && lit.markSeen > 0.05, JSON.stringify({ hot: lit.hot, filled: lit.filled, orbit: lit.orbit, mark: lit.markSeen, at: above }))
      else console.log(`note  nothing lit just above the ring at ${JSON.stringify(above)}`)
      await go(...short, 6, [above.x, above.y])
      await wait(250)
    }
    else console.log('note  no place lies just above the Bin\'s ring in this window')
    await h.evaluate(() => void (window.haligtreeHeard && (window.haligtreeHeard.length = 0)))
    // Across the ring in one move: the row is seen crumpling into the ball over several frames from the moment the pointer
    // crosses (the owner, 19 Dec: "its now transforming too abruptly"), and the crumple is heard as it starts.
    await h.evaluate((o) => { window.__cross = null; const on = (event) => { if (window.__cross === null && Math.hypot(event.clientX - o.x, event.clientY - o.y) <= o.r) (window.__cross = performance.now()), removeEventListener('pointermove', on, true) }; addEventListener('pointermove', on, true) }, o)
    await mark('cross')
    await h.mouse.move(o.x, o.y - o.r + 30)
    const balled = await h.evaluate(() => new Promise((done) => {
      const look = () => {
        const crossed = window.__cross
        const stage = document.querySelector('[data-paper-stage]')
        const fold = stage?.style.visibility === 'visible' ? Number(stage.dataset.fold ?? 0) : 0
        const drawn = document.querySelector('[data-paper-ball]')
        let o = drawn ? 1 : 0
        for (let at = drawn; at && at !== document.documentElement; at = at.parentElement) o *= Number(getComputedStyle(at).opacity)
        // How far balled up, whichever draws it: the row's own paper, or the drawn ball.
        const now = fold > 0 ? fold : o
        if (crossed !== null) (window.__steps ??= []).push(Math.round(now * 100) / 100)
        if (crossed !== null && now >= 0.99) { const steps = window.__steps; window.__steps = null; return done({ ms: Math.round(performance.now() - crossed), kind: fold > 0 ? 'paper' : 'drawn', between: steps.filter((one) => one > 0.05 && one < 0.95).length, steps }) }
        if (crossed !== null && performance.now() - crossed > 800) return done({ ms: null, steps: window.__steps })
        if (crossed === null && performance.now() - window.__at.from > window.__at.cross + 2000) return done({ ms: null, why: 'never crossed' })
        requestAnimationFrame(look)
      }
      look()
    }))
    check('across the ring the row is seen crumpling into the ball: begun at once, over at least three frames, whole within 450 ms', balled.ms !== null && balled.ms <= 450 && balled.between >= 3 && (balled.steps?.[1] ?? 0) > 0, JSON.stringify(balled))
    // Asked for as it crosses; logged once the recording is loaded and playing (lib/sound.ts `recording`).
    const heard = await waitFor(() => h.evaluate(() => (window.haligtreeHeard ?? []).includes('crumple')), 1500)
    check('the crumple is heard as the row crosses the ring', heard, JSON.stringify(await h.evaluate(() => [...(window.haligtreeHeard ?? [])])))
    // Anywhere in the ring the ball stays under the hand, within 2px: once far out from the Bin, once right over it.
    let bin0 = null
    // Far out in the ring, and right over the Bin (it stands inside the half circle, just over its middle).
    const binAt = over.markAt ?? { x: o.x, y: o.y - 30 }
    const spots = [[o.x + o.r * 0.55, o.y - o.r * 0.55], [binAt.x + 6, binAt.y - 8]]
    let from = [o.x, o.y - o.r + 30]
    for (const [at, [px, py]] of spots.entries()) {
      await go(px, py, 8, from)
      from = [px, py]
      await wait(250)
      const inRing = await seen()
      const off = inRing.ball ? Math.round(Math.hypot(inRing.ball.x - px, inRing.ball.y - py) * 10) / 10 : null
      check(`in the ring the ball stays under the pointer, within 2px (${at ? 'right over the Bin' : 'far out from the Bin'}), and the haze is whole`, off !== null && off <= 2 && inRing.haze >= 0.9, JSON.stringify({ ball: inRing.ball, pointer: { x: Math.round(px), y: Math.round(py) }, off, haze: inRing.haze }))
      if (at) check('the Bin\'s icon never answers the hand: drawn the same right over it as far out in its ring', inRing.bin === bin0, JSON.stringify({ before: bin0, now: inRing.bin }))
      // The Bin itself is seen with the ball right over it, the ball going in behind it, and nothing docked over the foot
      // shows under the orbit (the lead's frames, 19 Dec: only the ball and the glow, the ball on the sandbox's welcome).
      if (at) check('with the ball right over the Bin, the Bin is seen, drawn over the ball, and nothing docked at the foot shows', inRing.markSeen >= 0.9 && inRing.markOver && inRing.dock <= 0.02, JSON.stringify({ mark: inRing.markSeen, over: inRing.markOver, dock: inRing.dock }))
      else check('balled up, the row is a ball a hand closes round (48 to 90px across), never a smudge', inRing.ballW >= 48 && inRing.ballW <= 90, JSON.stringify({ ball: inRing.ballW }))
      bin0 = inRing.bin
    }
    // A place in the sidebar under the hand wins over the ring, and the orbit quiets at its one size
    // (the owner, 19 Dec: "a folder should win, and if a folder looks like its about to accept it ... the bin atmosphere
    // lessens dramatically"): a folder low in the sidebar inside the ring, outside the Bin's own ground.
    const low = await h.evaluate((o) => {
      // A folder's own row or Writing's row: an Inbox note goes in no Favorites, and a folder's open rows are not its place in the ring.
      const places = [...document.querySelectorAll('aside [data-keep-drop]:not([data-keep-drop="none"]):not([data-folder-group]), aside button[data-writing-drop]')]
      for (const one of places) { const at = one.getBoundingClientRect(); if (!at.height || at.height > 44) continue; const [x, y] = [at.left + at.width / 2, at.top + at.height / 2]; if (Math.hypot(x - o.x, y - o.y) <= o.r - 10 && Math.hypot(x - o.x, y - o.y) > 48) return { x, y, low: true } }
      return null
    }, o)
    if (low) {
      // The circle's size on every frame from here, over the folder and back into the ring (the owner, 20 Dec: "i dont
      // like how slow it is and expanding and contracting to fit the writing sidebar"). Capped at 5 s of frames.
      await h.evaluate(() => { const rec = (window.__orbitSizes = []); const from = performance.now(); const look = () => { const el = document.querySelector('[data-orbit-circle]'); if (el) rec.push(Math.round(el.getBoundingClientRect().width * 10) / 10); if (!window.__orbitSizesDone && performance.now() - from < 5000) requestAnimationFrame(look) }; window.__orbitSizesDone = false; requestAnimationFrame(look) })
      await go(low.x, low.y, 8, from)
      await wait(400)
      const shadow = await seen()
      check(`a folder's row low in the sidebar, inside the ring, takes it over the Bin: lit, the row whole in the hand, and the orbit quiets at its one size`, shadow.hot > 0 && !shadow.ball && shadow.fold === 0 && !!shadow.orbit && shadow.haze <= 0.2, JSON.stringify({ hot: shadow.hot, ball: shadow.ball, fold: shadow.fold, orbit: shadow.orbit, low: low.low }))
      await go(...spots[0], 8, [low.x, low.y])
      await wait(400)
      const grown = await seen()
      const sizes = await h.evaluate(() => ((window.__orbitSizesDone = true), window.__orbitSizes))
      check('the orbit never changes size while carrying: over a folder and back into the ring, every frame the same, and whole again on leaving the place', sizes.length > 10 && Math.max(...sizes) - Math.min(...sizes) <= 1 && grown.haze >= 0.9, JSON.stringify({ frames: sizes.length, least: Math.min(...sizes), most: Math.max(...sizes), haze: grown.haze }))
      from = spots[0]
    }
    else console.log('note  no folder row lies inside the Bin\'s ring in this window: the folder-over-Bin step is gestures\' (a smaller window)')
    if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/bin-orbit-ball.png` })
    // A mind changed: out of the ring, upward. The row is itself again, whole, on the hand.
    await mark('away')
    // Every frame while it opens out: the paper's last flat frame is the row in the hand, to the pixel (the owner, 19 Dec:
    // "going from cumbled back to item is glitchy"), and nothing jumps at the swap.
    await h.evaluate(() => { window.__open = []; const t0 = performance.now(); const look = () => {
      const stage = document.querySelector('[data-paper-stage]')
      const fold = stage?.style.visibility === 'visible' ? Number(stage.dataset.fold ?? 0) : 0
      const face = document.querySelector('[data-split-card] [data-card-face]')
      let o = face ? 1 : 0
      for (let at = face; at && at !== document.documentElement; at = at.parentElement) o *= Number(getComputedStyle(at).opacity)
      const f = face && o > 0.5 ? face.getBoundingClientRect() : null
      window.__open.push({ fold, box: fold > 0 && stage.dataset.box ? stage.dataset.box.split(',').map(Number) : null, face: f ? [f.left, f.top, f.right, f.bottom].map(Math.round) : null })
      if (performance.now() - t0 < 1200) requestAnimationFrame(look)
    }; requestAnimationFrame(look) })
    // Out over the ring's edge in one move, then held still while it opens: moved on through the opening, the paper's last
    // frame and the row's first stood a step of the hand apart, and the walk judged the hand (22 Dec, 7 px).
    await go(o.x, o.y - o.r + 12, 9, from)
    await h.mouse.move(o.x, o.y - o.r - 60)
    await wait(600)
    const opened = await h.evaluate(() => {
      const frames = window.__open ?? []
      const last = frames.findLastIndex((one) => one.box)
      const next = last < 0 ? null : frames.slice(last + 1).find((one) => one.face)
      const box = last < 0 ? null : frames[last].box
      return { paper: last >= 0, between: frames.filter((one) => one.fold > 0.05 && one.fold < 0.95).length, falls: frames.every((one, i) => !i || one.fold <= frames[i - 1].fold + 0.001), box, face: next?.face ?? null }
    })
    if (opened.paper) check('leaving the ring the paper opens out over several frames into exactly the row in the hand: as tall and in the same place at the swap', opened.between >= 3 && opened.falls && !!opened.face && (opened.box[3] - opened.box[1]) >= 0.75 * (opened.face[3] - opened.face[1]) && Math.abs(opened.box[0] - opened.face[0]) <= 6 && Math.abs((opened.box[1] + opened.box[3]) / 2 - (opened.face[1] + opened.face[3]) / 2) <= 6, JSON.stringify(opened))
    else console.log('note  the row had no paper of its own this run (stage busy): the drawn ball stood in')
    const out = await seen()
    check('backing out of the ring the row opens out again, whole on the hand, and no ball is left', !out.ball && out.fold === 0 && out.inHand >= 0.98 && out.cards === 1, JSON.stringify({ ball: out.ball, fold: out.fold, inHand: out.inHand }))
    const long = await h.evaluate(() => ({ tasks: window.__long ?? [], frames: window.__frames ?? [], steps: window.__at, paper: performance.getEntriesByType('measure').filter((one) => /^(paper|carry):/.test(one.name) && one.startTime >= window.__at.from).map((one) => `${one.name.trim()} ${Math.round(one.duration)}ms at ${Math.round(one.startTime - window.__at.from)}`) }))
    check('no long task over 50 ms while carrying toward the Bin and back', long.tasks.every((one) => one.ms <= 50), JSON.stringify(long))
    // Back in, far from the Bin itself, and let go there: anywhere in the ring is the Bin.
    await go(spots[0][0], spots[0][1], 10, [o.x, o.y - o.r - 60])
    await wait(250)
    // The Bin and its haze a third of a second after letting go, as the ball lands in it.
    await h.evaluate(() => { window.__settle = null; addEventListener('pointerup', () => { setTimeout(() => { const shown = (el) => { let o = el ? 1 : 0; for (let at = el; at && at !== document.documentElement; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return Math.round(o * 100) / 100 }; window.__settle = { haze: shown(document.querySelector('[data-orbit-haze]')), mark: shown(document.querySelector('[data-bin-mark]')) } }, 350); const from = performance.now(), own = (sel) => { const el = document.querySelector(sel); return el ? Math.round(Number(getComputedStyle(el).opacity) * 100) / 100 : null }; const trace = (window.__settleTrace = []); const look = () => { const t = Math.round(performance.now() - from), now = `mark ${own('[data-bin-mark]')} in ${own('[data-bin-mark]') === null ? '-' : Math.round(Number(getComputedStyle(document.querySelector('[data-bin-mark]').parentElement).opacity) * 100) / 100} haze ${own('[data-orbit-haze]')} orbit ${own('[data-bin-orbit]')}`; if (trace.at(-1)?.slice(trace.at(-1).indexOf(' ') + 1) !== now) trace.push(`${t} ${now}`); if (t < 900) requestAnimationFrame(look) }; look() }, { once: true, capture: true }) })
    const slow = await letGoWatched()
    check('let go in the ring, no frame of the drop runs over 20 ms', slow.own.length === 0, JSON.stringify(slow))
    // Frame by frame from the let-go: the Bin's own opacity (the hand's nearness), its layer's, the haze's and its layer's,
    // so a Bin gone early says which of them went (the main line's run, 19 Dec: haze 0.72, Bin 0 a third of a second on).
    // Judged on the frame drawn a third of a second after the let-go, read from that trace: a timer set for 350 ms fires
    // late on a busy Mac, and fired at about 715 ms it read the Bin already settled out (Bin 0, haze still 0.67 as its
    // own fade trails), which is what the main line's run took for a Bin gone at the drop (19 Dec: haze 0.72, Bin 0);
    // the next run's trace drew the Bin whole to 260 ms, 0.94 at 352 ms and out only at 715 ms.
    const settle = await h.evaluate(() => window.__settle && { ...window.__settle, frames: window.__settleTrace })
    const at350 = (settle?.frames ?? []).map((one) => one.split(' ')).filter((one) => Number(one[0]) <= 350).at(-1)
    const drawn = at350 && { mark: Number(at350[2]) * Number(at350[4]), haze: Number(at350[6]) * Number(at350[8]) }
    check('the Bin stays as the ball lands in it, its haze still there, and only then settles out (never gone at the drop)', !!drawn && drawn.haze >= 0.3 && drawn.mark >= 0.5, JSON.stringify({ at350: drawn, ...settle }))
    await wait(1200)
    const after = await h.evaluate((id) => {
      const toast = [...document.querySelectorAll('[data-toast]')].pop()
      const at = toast?.getBoundingClientRect()
      return { gone: !document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`), toast: toast?.textContent ?? '', inside: !!at && at.left >= 0 && at.right <= innerWidth && at.top >= 0 && at.bottom <= innerHeight, cards: document.querySelectorAll('[data-split-card]').length, haze: !!document.querySelector('[data-bin-orbit]'), bin: !!document.querySelector('[data-bin-mark]'), slots: document.querySelectorAll('[data-carried-from]').length }
    }, pick.id)
    check('let go in the ring, the row leaves its list and the notice says so with “Undo”, whole inside the window', after.gone && /Bin/.test(after.toast) && /Undo/.test(after.toast) && after.inside && after.cards === 0, JSON.stringify(after))
    check('at rest again the haze and the centred Bin are gone, and no slot is left in the list', !after.haze && !after.bin && after.slots === 0, JSON.stringify(after))
    await h.locator('[data-toast] button', { hasText: /^Undo/ }).first().click({ timeout: 3000 }).catch(() => {})
    check('“Undo” brings the row back to its list', await waitFor(() => h.evaluate((id) => !!document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`), pick.id), 4000))
    // A mind changed: the same row carried out over the sidebar and back into its own list, and let go there. Only the list's
    // own drag had it at the end, and the row stayed faded in its list, read as greyed out with its menu open on it, and
    // Favorites kept its drop mark at rest (the owner, 19 Dec, 12:51).
    const again = await h.evaluate((id) => { const row = document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`); const at = row?.getBoundingClientRect(); return at && { x: at.left + 40, y: at.top + at.height / 2 } }, pick.id)
    if (again) {
      await h.mouse.move(again.x, again.y); await h.mouse.down()
      await go(pick.sideX, again.y, 12, [again.x, again.y]); await wait(200)
      await go(again.x + 30, again.y, 12, [pick.sideX, again.y]); await wait(200)
      await h.mouse.up(); await wait(500)
      const rested = async () => h.evaluate((id) => {
        const row = document.querySelector(`[data-page] [data-row][data-id="${CSS.escape(id)}"]`)
        return { row: row ? Number(getComputedStyle(row).opacity) : null, faded: document.querySelectorAll('[data-carried-from]').length,
          dashed: [...document.querySelectorAll('aside *')].filter((el) => { const css = getComputedStyle(el); return css.outlineStyle === 'dashed' || css.borderTopStyle === 'dashed' }).filter((el) => !el.closest('[data-folder-empty]')).length }
      }, pick.id)
      const put = await rested()
      check('carried out and let go back in its list, the row is in full ink and nothing in the sidebar is left marked', put.row === 1 && put.faded === 0 && put.dashed === 0, JSON.stringify(put))
      await h.mouse.click(again.x, again.y, { button: 'right' }); await wait(400)
      const menuOpen = await rested()
      check('its menu open on it, the row keeps its full ink', menuOpen.row === 1 && menuOpen.faded === 0, JSON.stringify(menuOpen))
      await h.keyboard.press('Escape'); await wait(300)
    }
  })

  // ---------- 3. The Inbox as tiles (Display, by key) ----------
  await chapter('Inbox as tiles', async () => {
    await keys('g', 'i')
    check('G I opens the Inbox', (await page()) === 'inbox', await said())
    const listed = await count()
    check('Display offers "Small grid" for the Inbox', await display('Small grid'))
    const across = await h.evaluate(() => {
      const tops = [...document.querySelectorAll('[data-page="inbox"] [data-id]')].filter((el) => el.getClientRects().length).slice(0, 8).map((el) => Math.round(el.getBoundingClientRect().top))
      return tops.length > 1 && new Set(tops).size < tops.length
    })
    check('Small grid lays the Inbox out as tiles, several to a row', across, await said())
    check('as tiles the count is the same', (await count()) === listed, `${await count()} vs ${listed}`)
    // The line's ⋯ has one way to the look of the list, “Display…”, which opens the panel F opens (never a side sheet or a
    // submenu of its own), and there the view in use stands on a raised pill whose colour is not the island's: with the
    // pill gone, or the same grey, nobody could tell which was on (the owner, 21 Dec, on Goals' “View as”).
    await h.locator('[data-page="inbox"] [data-list-toolbar] [data-fit-more]').first().click(); await wait(500)
    const lookRows = (await h.getByRole('menuitem').allInnerTexts()).map((one) => one.split('\n')[0]).filter((one) => /^(Display|Sort|View as)/.test(one))
    await h.getByRole('menuitem', { name: /^Display…/ }).first().click(); await wait(700)
    const marked = await h.evaluate(() => {
      const panel = [...document.querySelectorAll('[data-slot="popover-content"], [data-slot="sheet-content"]')].at(-1)
      const on = panel?.querySelector('[data-tile][aria-pressed="true"]')
      const pill = on?.parentElement.querySelector('[data-glide]')
      if (!pill) return { shape: panel?.dataset.slot, on: on?.textContent, pill: false }
      const a = on.getBoundingClientRect(), b = pill.getBoundingClientRect()
      return { shape: panel.dataset.slot, on: on.getAttribute('aria-label'), pill: Math.abs(a.left - b.left) < 2 && Math.abs(a.width - b.width) < 2,
        apart: getComputedStyle(pill).backgroundColor !== getComputedStyle(on.closest('.mf-island')).backgroundColor }
    })
    await h.keyboard.press('Escape'); await wait(400)
    check('the ⋯ has one line for the list\'s look, and in its panel “Small grid” stands on a raised pill', lookRows.length === 1 && marked.shape === 'popover-content' && marked.on === 'Small grid' && marked.pill && marked.apart, JSON.stringify({ lookRows, marked }))
    await display('List')
    const back = await h.evaluate(() => {
      const tops = [...document.querySelectorAll('[data-page="inbox"] [data-id]')].filter((el) => el.getClientRects().length).slice(0, 6).map((el) => Math.round(el.getBoundingClientRect().top))
      return tops.length > 1 && new Set(tops).size === tops.length
    })
    check('List puts it back to one row each', back)
    await footClear('Inbox')
    reached.add('inbox:tiles')
  })

  // ---------- 4. Tidy and Decide ----------
  await chapter('Tidy and Decide', async () => {
    // The Inbox's "Today's tidy" line and ⌘K's tidy walk different sets: each says what it counts, and the pass agrees.
    // ("Today's tidy: 2 captures" sat over a ⌘K "Tidy captures" that opened 20, with nothing to say why, 13 Dec.)
    await side('Inbox')
    const line = h.locator('[data-inbox-line="old"]').first()
    if (await line.count()) {
      const n = Number(((await line.innerText()).match(/(\d+)\s+capture/) ?? [])[1] ?? NaN)
      await line.locator('button', { hasText: /^Tidy them/ }).first().click()
      await waitFor(async () => (await anyDialog()).includes('Tidy'), 4000)
      const progress = await h.locator('[data-pass-progress]').innerText().catch(() => '')
      check('"Today\'s tidy" opens as many as its line says, and the pass says they were picked for today', Number((progress.match(/of\s*(\d+)/) ?? [])[1]) === n && /picked for today/.test(progress), `line ${n}, pass "${progress}"`)
      await h.keyboard.press('Escape'); await wait(700)
    }
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Tidy', { delay: 20 }); await wait(900)
    const tidyRow = (await h.locator('[role=dialog][aria-label=Search] [data-action-label]').allInnerTexts().catch(() => [])).find((one) => /^\s*Tidy\b.*captures/.test(one)) ?? ''
    await h.keyboard.press('Escape'); await wait(400)
    check('⌘K\'s tidy says which captures it walks (this week\'s), not one more "Tidy captures"', /week/i.test(tidyRow), tidyRow.replace(/\s+/g, ' '))
    // "Decide what to keep" left ⌘K (the owner, 18 Dec: "yes cut", a second weekly pass beside Tidy): it is reached from the
    // Inbox's “Go through…”, and ⌘K no longer offers it.
    {
      await h.keyboard.press('Meta+k'); await wait(600)
      await h.keyboard.type('Decide what to keep', { delay: 20 }); await wait(900)
      const offered = (await h.locator('[role=dialog][aria-label=Search] [data-action-label]').allInnerTexts().catch(() => [])).filter((one) => /Decide what to keep/.test(one))
      await h.keyboard.press('Escape'); await wait(400)
      check('⌘K no longer offers "Decide what to keep": it lives in the Inbox\'s “Go through…”', offered.length === 0, offered.join(' | '))
    }
    // A place's name typed in ⌘K, with an Inbox note open, is that place first: never one of the note's own lines whose
    // hint names it (19 Dec: the clue line, “A clue to a question…” then, its hint ending “out of the Inbox”, took Enter here).
    {
      const open = await h.locator('[data-open]:not([data-open=""])').count()
      await h.keyboard.press('Meta+k'); await wait(600)
      await h.keyboard.type('Inbox', { delay: 20 }); await wait(1200)
      const top = (await h.locator('[role=dialog][aria-label=Search] [data-action-label]').allInnerTexts().catch(() => [])).map((one) => one.trim())
      await h.keyboard.press('Escape'); await wait(400)
      check('⌘K: “Inbox” typed with a note open puts “Go to Inbox” first', top[0] === 'Go to Inbox', `${open} open; ${top.join(' | ')}`)
    }
    // In the Inbox, Tidy and Decide are rows behind its line's one ⋯ (Display's `middle`, not the panel "f" opens), folded under
    // “Go through” only when both have something; the “Go through…” button is quick capture's (App.tsx).
    let goSaid = 'no "Decide what to keep" behind the Inbox\'s ⋯'
    const goThrough = async () => {
      await cmdk('Inbox'); await h.locator('[data-page="inbox"] [data-list-toolbar] [data-fit-more]').first().click().catch(() => {}); await wait(700)
      let row = h.getByRole('menuitem', { name: /^Decide what to keep/ }).first()
      if (!(await row.count())) {
        const sub = h.getByRole('menuitem', { name: /^Go through/ }).first()
        if (await sub.count()) { await sub.hover(); await wait(500); row = h.getByRole('menuitem', { name: /^Decide what to keep/ }).first() }
      }
      if (!(await row.count())) { goSaid = (await h.getByRole('menuitem').allInnerTexts().catch(() => [])).join(' | '); await h.keyboard.press('Escape'); return false }
      await row.click(); await wait(1200); return true
    }
    for (const [words, label, aria] of [['Tidy', /^Tidy\b.*captures/, 'Tidy'], ['Decide what to keep', 'Decide what to keep', 'Deciding']]) {
      const found = aria === 'Tidy' ? await cmdk(words, label) : await goThrough()
      check(aria === 'Tidy' ? `⌘K has "${label}"` : 'The Inbox\'s ⋯ has "Decide what to keep"', found, aria === 'Tidy' ? '' : `its rows: ${goSaid}`)
      if (!found) continue
      const up = await waitFor(async () => (await anyDialog()).includes(aria), 4000)
      if (!up) { check(`"${label}" opens its pass or says why not`, (await h.locator('[data-toast]').count()) > 0, await said()); continue }
      const progress = await h.locator('[data-pass-progress]').innerText().catch(() => '')
      const m = progress.match(/^(\d+)\s*of\s*(\d+)/)
      if (aria === 'Tidy') check('⌘K\'s tidy pass says its captures are from this week', /from this week/.test(progress), progress)
      check(`${aria}: it says where you are, "1 of N"`, !!m && m[1] === '1' && Number(m[2]) >= 1, progress)
      if (m && Number(m[2]) > 1) {
        await h.keyboard.press(aria === 'Tidy' ? 'Enter' : 'ArrowRight'); await wait(700)
        const next = await h.locator('[data-pass-progress]').innerText().catch(() => '')
        check(`${aria}: the next key moves to 2 of N`, /^2\s*of/.test(next), next)
      }
      await h.keyboard.press('Escape'); await wait(700)
      check(`${aria}: Esc puts the pass away`, !(await anyDialog()).includes(aria))
      reached.add(aria)
    }
  })

  // ---------- 6. Read through is gone, every way in ----------
  // The owner, 18 Dec, after "Read through" from the sidebar stopped the window: "get rid of the readthrough feature".
  // A power user tries the old ways: the Inbox's “Go through…”, a list's ⋯, ⇧⌘R, a row's "Open in…". None reads.
  // (The sidebar List's own right-click is walked in folders.)
  await chapter('Read through is gone', async () => {
    await side('Inbox')
    // Its line's ⋯ holds the Inbox's passes: Tidy and Decide, and no longer "Read through".
    await h.locator('[data-page="inbox"] [data-list-toolbar] [data-fit-more]').first().click().catch(() => {}); await wait(700)
    const sub = h.getByRole('menuitem', { name: /^Go through/ }).first()
    if (await sub.count()) { await sub.hover(); await wait(500) }
    const goRows = (await h.getByRole('menuitem').allInnerTexts().catch(() => [])).join(' | ')
    for (let i = 0; i < 3 && (await h.locator('[role="menu"]').count()); i++) { await h.keyboard.press('Escape'); await wait(200) }
    check('the Inbox\'s ⋯ offers its passes and no "Read through"', goRows.length > 0 && !/Read through/.test(goRows), goRows.slice(0, 300))
    const note = h.locator('[data-page="inbox"] [data-id]').first()
    check('a row\'s "Open in…" has no "Read" (it read the note full screen)', !(await openIn(note, 'Read(?!ing| it to me| next)')))
    for (let i = 0; i < 3 && (await h.locator('[role="menu"]').count()); i++) { await h.keyboard.press('Escape'); await wait(200) }
    await keys('g', 'n')
    const more = h.locator('[data-page="nuggets"] [data-list-toolbar] [data-fit-more]').first()
    let moreRows = 'no ⋯ on the Gems line'
    if (await more.isVisible().catch(() => false)) {
      await more.click(); await wait(500)
      moreRows = (await h.getByRole('menuitem').allInnerTexts().catch(() => [])).join(' | ')
      await h.keyboard.press('Escape'); await wait(400)
    }
    check('the Gems list\'s ⋯ has no "Read through"', !/Read through/.test(moreRows), moreRows)
    await h.locator('[data-page="nuggets"] [data-id]').first().hover().catch(() => {})
    await h.keyboard.press('Meta+Shift+r'); await wait(1200)
    check('⇧⌘R on a list opens no reader, and the page stays', !(await anyDialog()).includes('Reading') && (await page()) === 'nuggets', `${await anyDialog()} | ${await said()}`)
    reached.add('read-through-gone')
  })

  // ---------- 7. A note over the page ----------
  await chapter('A note over the page', async () => {
    await keys('g', 'n')
    check('G N opens Gems', (await page()) === 'nuggets', await said())
    const gem = h.locator('[data-page="nuggets"] [data-id]').first()
    const id = await gem.getAttribute('data-id')
    check('a gem\'s right-click has "Open in…" › "Open over the page"', await openIn(gem, 'Open over the page'))
    check('the gem opens over the page, Gems still under it', (await h.locator('[data-over-page]').isVisible().catch(() => false)) && (await page()) === 'nuggets', await said())
    check('over the page it shows that gem', (await h.locator('[data-over-page]').innerText().catch(() => '')).length > 0, id)
    await h.keyboard.press('Escape'); await wait(400)
    await h.keyboard.press('Escape'); await wait(700)
    check('Esc puts it away', !(await h.locator('[data-over-page]').isVisible().catch(() => false)))
    // Its × asks once first, as Arc's does (the owner, 6 Dec: "i want to be able to confirm, dont just close it"): a red
    // "Confirm", and the second press closes. Waited on as each happens, never on a clock: peek-panel read the panel a
    // fixed 300 and 500 ms after each press, and twice on a loaded Mac it had not yet redrawn or finished going.
    // The ask lets go after 3 s, so it is waited on for at most 2.
    if (await openIn(gem, 'Open over the page')) {
      const close = h.locator('[data-over-page] [data-over-close]')
      await close.click()
      const asked = await h.locator('[data-over-page] [data-over-close][data-asking]').waitFor({ timeout: 2000 }).then(() => true, () => false)
      const stays = (await h.locator('[data-over-page]').count()) === 1
      await close.click()
      const gone = await h.locator('[data-over-page]').waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false)
      check('its × turns into a red "Confirm" first, and the second press closes it', asked && stays && gone, JSON.stringify({ asked, stays, gone }))
    } else check('opened over the page again for its ×', false, await said())
    reached.add('over-page')
  })

  // ---------- 8. The Queue and its reader ----------
  await chapter('Queue reader', async () => {
    await keys('g', 'b')
    check('G B opens the Queue', (await page()) === 'queue', await said())
    const queued = await h.locator('[data-queue-row]').count()
    // Up next's "N of M read" line is the Goals page's line, as every bar in the book is (the owner, 6 Nov): its read
    // part in the Goals ink, the page's ink at 35%, never a darker one of its own (it was drawn at 80% till 14 Dec).
    const line = await h.evaluate(() => {
      const bar = document.querySelector('[data-queue-progress] [role=progressbar]')
      const fill = bar?.querySelector('[data-bar-fill]')
      if (!bar || !fill) return null
      const ink = document.createElement('span')
      bar.append(ink)
      ink.style.background = 'color-mix(in oklab, var(--foreground) 35%, transparent)'
      const want = getComputedStyle(ink).backgroundColor
      ink.remove()
      return { style: bar.getAttribute('data-style'), fill: getComputedStyle(fill).backgroundColor, want }
    })
    if (queued && line?.style !== 'line') check('Up next shows its "read" line', line !== null, JSON.stringify(line))
    else if (queued) check('the Queue\'s "read" line is in the Goals ink', line.fill === line.want, JSON.stringify(line))
    const start = h.locator('[data-page="queue"] button', { hasText: 'Start reading' }).first()
    if (!queued) {
      check('an empty Queue says how to fill it', (await h.locator('[data-page="queue"] [data-empty]').count()) === 1, await said())
    } else {
      await start.click(); await wait(1400)
      check('"Start reading" opens the reader over the Queue', (await anyDialog()).includes('Reading'), await anyDialog())
      await h.keyboard.press('j'); await wait(600)
      await h.keyboard.press('Escape'); await wait(700)
      check('Esc leaves it, on the Queue', !(await anyDialog()).includes('Reading') && (await page()) === 'queue')
    }
    reached.add('queue-reader')
  })

  // ---------- 9. Feed › Reading and Liked ----------
  await chapter('Feed Reading and Liked', async () => {
    await keys('g', 'w')
    check('G W opens the Feed', (await page()) === 'feed', await said())
    await tab('feed', 'notes')
    // The day's count holds still while nothing changes: the cards the Feed makes from your notes while open come in one
    // at a time, and the line climbed "26 posts", 27, 28 as they landed (13 Dec).
    const posts1 = await h.locator('[data-feed-holds]').first().innerText().catch(() => '')
    await wait(10000)
    const posts2 = await h.locator('[data-feed-holds]').first().innerText().catch(() => '')
    check('the Feed\'s "N posts" stays the same while you only look', !!posts1 && posts1 === posts2, `"${posts1}" then "${posts2}"`)
    await footClear('Feed')
    // Like one post in Notes, so Liked has it.
    const like = h.locator('[data-feed-post] [data-feed-reaction="like"]').first()
    await like.scrollIntoViewIfNeeded().catch(() => {})
    await like.click(); await wait(800)
    check('the heart on a post fills in', (await like.getAttribute('aria-pressed')) === 'true')
    await glideCheck('feed', 'liked', 'Feed › Liked')
    check('Feed › Liked is on', await chipOn('feed', 'liked'))
    const liked = await h.locator('[data-liked-row]').count()
    const holds = await h.locator('[data-liked-holds]').innerText().catch(() => '')
    check('the post just liked is in Liked', liked >= 1, `${liked} rows, "${holds}"`)
    // The likes line over it says a week once: all in one week, “the most in the week of 21 Dec (1)” said it twice.
    const point = await h.locator('[data-liked-point]').innerText().catch(() => '')
    check('…and its line says the likes once', /in the last year/.test(point) && !(/^1 like/.test(point) && /the most/.test(point)), point)
    const n = Number((holds.match(/on (\d+)/) ?? [])[1] ?? NaN)
    check('Liked\'s line counts the posts it lists', !liked || n === liked || (await h.locator('[data-liked-foot="more"]').count()) > 0, `"${holds}" vs ${liked} rows`)
    // Notes and Liked are pages of their own with one switch each: the one left stays until the next is read, so neither
    // the page nor the switch is ever gone between them (22 Dec: both were, for a frame or more, each way).
    const gone = []
    for (const to of ['notes', 'liked']) {
      await h.evaluate(() => { const out = window.__feedGone = { frames: 0, page: 0, bar: 0 }, from = performance.now(); const on = (sel) => [...document.querySelectorAll(sel)].some((one) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true })); const look = () => { out.frames++; if (!on('[data-feed], [data-feed-liked]')) out.page++; if (!on('[data-chips="feed"]')) out.bar++; if (performance.now() - from < 900 || (out.frames < 10 && performance.now() - from < 5000)) requestAnimationFrame(look); else out.read = true }; look() })
      await tab('feed', to)
      // Until ten frames at least were read: a busy Mac drew 8 in a set wait, and that said nothing about the page (22 Dec).
      await h.waitForFunction(() => window.__feedGone.read, null, { timeout: 8000 }).catch(() => {})
      gone.push(await h.evaluate(() => window.__feedGone))
    }
    check('Feed: Notes to Liked and back, the page and its switch are there in every frame', gone.every((one) => one.frames >= 10 && !one.page && !one.bar), JSON.stringify(gone))
    reached.add('feed:liked')
  })

  // ---------- 10. Questions: one list, grouped open then answered ----------
  // Questions is a view of every note of the kind Question (kept things, 19 Dec: "i want uniformity"), grouped as Gems
  // is, by Display's Grouping: open ones first, then answered ones, under their own heads. No tabs.
  await chapter('Questions grouped', async () => {
    await keys('g', 'h')
    check('G H opens Questions', (await page()) === 'questions', await said())
    await footClear('Questions')
    const ids = await rows()
    const heads = await h.evaluate(() => [...document.querySelectorAll('[data-page="questions"] [data-group-head]')].map((one) => one.getAttribute('data-group-head')))
    const asked = await h.evaluate(() => window.api.haligtree('questions'))
    const want = [...(asked.some((one) => !one.closedAt && !one.archivedAt) ? ['Open'] : []), ...(asked.some((one) => one.closedAt && !one.archivedAt) ? ['Answered'] : [])]
    check('Questions lists open ones, then answered ones, each under its head', ids.length > 0 && (want.length < 2 ? heads.length <= 1 : JSON.stringify(heads) === JSON.stringify(want)), JSON.stringify({ heads, want, rows: ids.length }))
    // Each row says the question itself. Four of the example book's said their last words instead ("It began with The wall
    // appears…"): the book wrote over the question and its clues (22 Dec). Only the note asked as a question is a statement.
    const lost = asked.map((one) => String(one.title ?? '')).filter((one) => !/\?$/.test(one.trim()) && one !== 'Frankenstein book club: my three questions')
    check('Questions names each by what it asks', asked.length > 5 && !lost.length, JSON.stringify(lost))
    check('Questions has no Open and Answered tabs any more', (await h.locator('[data-chips="questions"]').count()) === 0, await said())
    reached.add('questions:grouped')
    // Esc leaves you on the page.
    await h.keyboard.press('Escape'); await wait(400)
    check('Esc on a list stays on Questions', (await page()) === 'questions')
  })

  // ---------- 10a. An Inbox note made a question, answered as a note ----------
  // Questions are their own section, as Tasks are (the owner, 20 Dec: "treat questions like tasks in that they are not
  // notes"). An everyday user right-clicks an Inbox note, “Kind” › “Question”: it goes to Questions, out of the Inbox,
  // and never shows in Writing. Answered there with “Keep the answer as a note”, the answer is a note in Writing that
  // the question lists with its clues; the notice's Undo takes the note and the answer back.
  await chapter('An Inbox note made a question', async () => {
    await side('Inbox')
    const id = await h.evaluate(() => window.api.captures.list().then((all) => {
      const notes = new Set(all.filter((one) => one.status === 'open' && !one.archivedAt && one.kind === 'note').map((one) => one.id))
      return [...document.querySelectorAll('[data-page="inbox"] [data-row][data-id]')].filter((one) => one.getClientRects().length).map((one) => one.getAttribute('data-id')).find((one) => notes.has(one)) ?? null
    }))
    check('the Inbox shows a note to make a question of', !!id, await said())
    if (!id) return
    await h.locator(`[data-page="inbox"] [data-row][data-id="${id}"]`).first().click({ button: 'right' }); await wait(500)
    await h.locator('[role="menu"] [data-menu-line="Kind"]').first().hover({ timeout: 4000 }).catch(() => {}); await wait(500)
    // A row's right-click names its submenus (`data-menu-line`), not their items: the kind is picked by its words.
    await h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Question$/ }).last().click({ timeout: 4000 }).catch(() => {}); await wait(1500)
    const made = await h.evaluate((one) => window.api.captures.get(one), id)
    check('“Kind” › “Question” takes it to Questions, out of the Inbox', made?.kind === 'question' && made?.status === 'asked' && !(await rows('[data-page="inbox"]')).includes(id), JSON.stringify({ kind: made?.kind, status: made?.status }))
    check('…said as a task made is: “Now a question”', /Now a question/.test(await h.locator('[role="status"]').first().innerText().catch(() => '')), await said())
    await side('Writing')
    check('the question is not in Writing', !(await c.writing()).some((one) => one.id === id) && !(await rows('[data-page="articles"]')).includes(id), await said())
    await keys('g', 'h')
    const on = `[data-page="questions"] [data-open="${id}"]`
    await h.locator(`[data-page="questions"] [data-id="${id}"]`).first().click({ timeout: 5000 }).catch(() => {}); await wait(1200)
    check('Questions lists it, and it opens there', (await page()) === 'questions' && await h.locator(`${on} [data-question-head]`).first().isVisible().catch(() => false), await said())
    // “Answered”, the line typed, then “Keep the answer as a note” in place of Enter.
    await h.locator(`${on} [data-question-answered]`).first().click(); await wait(600)
    await h.locator('[data-ask] [data-ask-field]').first().waitFor({ timeout: 3000 }).catch(() => {})
    await h.keyboard.type('Gravity is a game to them.', { delay: 15 })
    await h.locator('[data-ask] [data-ask-also]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1500)
    const kept = (await c.writing()).find((one) => /Gravity is a game to them/.test(String(one.title ?? '')))
    const asked = await v('item', id)
    check('“Keep the answer as a note”: the question is answered, and the answer is a note in Writing', !!kept && !!asked?.closedAt && /Gravity is a game/.test(asked?.answer ?? ''), JSON.stringify({ kept: kept?.id, closedAt: asked?.closedAt, answer: asked?.answer }))
    const clues = (await h.locator(`${on} [data-question-clues]`).first().innerText().catch(() => '')).replace(/\s+/g, ' ')
    check('…and the question\'s page lists the note with its clues', /Gravity is a game to them/.test(clues), clues.slice(0, 300) || await said())
    // A first-timer who meant only “Answered”: the notice's Undo takes the note and the answer back.
    await h.locator('[role="status"]').getByRole('button', { name: /^Undo/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(1500)
    const after = await v('item', id)
    check('Undo: the note is gone from Writing and the question is open again', !(await c.writing()).some((one) => one.id === kept?.id) && !after?.closedAt, JSON.stringify({ closedAt: after?.closedAt }))
    // Held open again, it stands on Home, the last written to first (22 Dec: with a status of their own, 'asked', since
    // 20 Dec, Home took every question for settled and lost the whole part).
    await side('Home')
    const held = await h.evaluate(() => {
      const part = [...document.querySelectorAll('section')].find((one) => /^Questions you/.test(one.querySelector('h2')?.textContent.trim() ?? ''))
      return [...(part?.querySelectorAll('[data-drag-open]') ?? [])].map((one) => one.getAttribute('data-drag-open').split(':').pop())
    })
    check('Home shows it under “Questions you\'re holding”', held.includes(id), JSON.stringify({ held, id }))
    reached.add('question:answer-note')
  })

  // ---------- 10b. A question held, a clue, then “Answered” ----------
  // The owner, 17 Dec: "since when are answers notes and since when do we store answers in general?" “Answered” asks
  // for one line, what you concluded, and keeps it on the question's own page above its clues; no page is made in
  // Writing. Esc first, as a first-timer who changes their mind: the question stays open.
  await chapter('A question answered', async () => {
    // A question is a note of its own now (kept things, 19 Dec): pages other than questions are counted.
    const pagesBefore = (await c.writing()).filter((one) => one.kind !== 'question').length
    await cmdk('New question', 'New question')
    const asked = h.locator('[data-ask] [data-ask-field]').first()
    check('⌘K “New question” asks for the question', await asked.waitFor({ timeout: 4000 }).then(() => true, () => false), await said())
    await h.keyboard.type('Why do cats push cups off tables?', { delay: 15 })
    await h.keyboard.press('Enter'); await wait(1500)
    // Known by its words, never by the first open page in the window: Writing's page, put away behind Questions, keeps
    // its note open too, and the walk read the question opened there before (Did Frodo fail…) as the new one.
    const id = (await v('questions')).find((one) => String(one.title ?? '').trim() === 'Why do cats push cups off tables?')?.id ?? null
    const on = `[data-page="questions"] [data-open="${id}"]`
    const head = h.locator(`${on} [data-question-head]`).first()
    check('the new question opens on its own page', !!id && await head.waitFor({ timeout: 6000 }).then(() => true, () => false), await said())
    // What the page says under the question starts on the question's own edge, its last line clear of the buttons. It all
    // began 6px left of the words, and the help stood against the buttons, in a paragraph's size (22 Dec).
    const edges = await h.evaluate((on) => {
      const pane = document.querySelector(on)
      const at = (el) => { const range = document.createRange(); if (!el) return null; range.selectNodeContents(el); return range.getBoundingClientRect().left }
      const box = (sel) => pane?.querySelector(sel)?.getBoundingClientRect()
      return {
        asked: at([...(pane?.querySelector('.tiptap.ProseMirror')?.children ?? [])].find((one) => !one.matches('.ProseMirror-widget') && one.textContent.trim())),
        line: at(pane?.querySelector('[data-question-meta]')), buttons: box('[data-question-actions]')?.left ?? null, help: at(pane?.querySelector('[data-question-how]')),
        gap: (box('[data-question-how]')?.top ?? 0) - (box('[data-question-actions]')?.bottom ?? 0),
        how: pane?.querySelector('[data-question-how]')?.innerText.trim() ?? '',
      }
    }, on)
    check('under a question, its line, buttons and help start on its own edge, the help clear of the buttons', edges.asked !== null && [edges.line, edges.buttons, edges.help].every((one) => one !== null && Math.abs(one - edges.asked) <= 1.5) && edges.gap >= 10, JSON.stringify(edges))
    // Its help is a line, not a paragraph (13 Dec, search-kinds f24: 52 words under its name).
    const many = edges.how.split(/\s+/).filter(Boolean).length
    check('a new question says what to do with it in a line: at most 25 words', many > 0 && many <= 25, `${many} words: ${edges.how}`)
    // A clue, as a person adds one: the page's “Add a clue”, then the words and Enter in the field at its foot.
    await h.locator(`${on} [data-question-add]`).first().click(); await wait(600)
    await h.keyboard.type('Only ever when someone is watching.', { delay: 15 })
    await h.keyboard.press('Enter'); await wait(1000)
    // Kept as a line of the question's own words, under the question (kept things, 19 Dec), and on its page.
    const words = id ? JSON.stringify((await h.evaluate((one) => window.api.captures.get(one), id))?.body ?? null) : ''
    const onPage = await h.locator(`[data-open="${id}"] .ProseMirror`).first().innerText().catch(() => '')
    check('the clue is kept on the question, a line of its words', /someone is watching/.test(words) && /someone is watching/.test(onPage), words.slice(0, 300))
    // Counted at once, on its page and in the list beside it: a clue just written stood under "no clues yet" (22 Dec).
    const counts = await h.evaluate((one) => ({ page: document.querySelector(`[data-page="questions"] [data-open="${one}"] [data-question-meta]`)?.textContent ?? '', row: document.querySelector(`[data-page="questions"] [data-id="${one}"]`)?.innerText.replace(/\s+/g, ' ') ?? '' }), id)
    check('the clue is counted, on the question and in the list', /\b1 clue\b/.test(counts.page) && /\b1 clue\b/.test(counts.row), JSON.stringify(counts))
    // “Answered”, then Esc: asked, and left open.
    await h.locator(`${on} [data-question-answered]`).first().click(); await wait(600)
    const line = h.locator('[data-ask] [data-ask-field]').first()
    const askedLine = await line.waitFor({ timeout: 3000 }).then(() => true, () => false)
    const askedWords = askedLine ? (await h.locator('[data-ask]').first().innerText().catch(() => '')).replace(/\s+/g, ' ') : ''
    check('“Answered” asks what you concluded, in a line', askedLine && /conclude/i.test(askedWords), askedWords || await said())
    await h.keyboard.press('Escape'); await wait(600)
    const still = id ? await v('item', id) : null
    check('Esc leaves the question open', !!still && !still.closedAt && (await h.locator(`${on} [data-question-answered]`).count()) > 0, JSON.stringify({ closedAt: still?.closedAt }))
    // Answered for real: the line typed, Enter.
    await h.locator(`${on} [data-question-answered]`).first().click(); await wait(600)
    await line.waitFor({ timeout: 3000 }).catch(() => {})
    await h.keyboard.type('They like to watch things fall, and us come running.', { delay: 15 })
    await h.keyboard.press('Enter'); await wait(1500)
    const answer = h.locator('[data-question-answer-box]').first()
    const shown = (await answer.innerText().catch(() => '')).replace(/\s+/g, ' ')
    check('the question\'s page shows the answer, named “Answer”', /^Answer\b/.test(shown) && /things fall, and us come running/.test(shown), shown || await said())
    const order = await h.evaluate(() => {
      const top = (sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? null
      return { answer: top('[data-question-answer-box]'), clues: top('[data-question-clues]') }
    })
    check('the answer stands above its clues', order.answer !== null && (order.clues === null || order.answer < order.clues), JSON.stringify(order))
    check('the page stays on the question', (await page()) === 'questions' && await head.isVisible().catch(() => false), await said())
    const pagesAfter = (await c.writing()).filter((one) => one.kind !== 'question').length
    check('no new page appears in Writing', pagesAfter === pagesBefore, `${pagesBefore} pages before, ${pagesAfter} after`)
    // On Questions, under “Answered”, its row says the answer.
    await keys('g', 'h'); await wait(800)
    const placed = id ? await h.evaluate((one) => {
      const row = document.querySelector(`[data-page="questions"] [data-id="${one}"]`)
      const heads = [...document.querySelectorAll('[data-page="questions"] [data-group-head]')]
      const under = heads.filter((head) => row && head.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.getAttribute('data-group-head') ?? ''
      return { row: (row?.textContent ?? '').replace(/\s+/g, ' '), under }
    }, id) : { row: '', under: '' }
    check('Questions: under “Answered”, its row says the answer', /things fall/.test(placed.row) && placed.under === 'Answered', JSON.stringify(placed))
    reached.add('question:answered')
  })

  // ---------- 10c. Notes made clues afterwards ----------
  // The owner, 19 Dec: "some people might still save something that should have been a clue as a note, then want to
  // connect retroactively in inbox ...? or maybe even in writing?". An everyday user holds a question, then finds an
  // Inbox note and a Writing page that belong to it, and makes each a clue from its right-click. The Inbox note leaves
  // the Inbox for the question; the Writing page stays in Writing; both show under the question, each clue pointing at it.
  await chapter('Notes made clues afterwards', async () => {
    await cmdk('New question', 'New question')
    await h.locator('[data-ask] [data-ask-field]').first().waitFor({ timeout: 4000 }).catch(() => {})
    await h.keyboard.type('Why does rain smell so good?', { delay: 15 })
    await h.keyboard.press('Enter'); await wait(1500)
    const question = await h.locator('[data-open]:not([data-open=""])').first().getAttribute('data-open').catch(() => null)
    check('clue walk: a question is held to add clues to', !!question, await said())
    if (!question) return
    // Picked from the menu, then the question by its words in the picker, Enter. A kept note's clue line is on its page's
    // “…” (`kept`: its id), opened from its row (the owner, 20 Dec: the rare lines "only on note page").
    const clueFrom = async (row, kept) => {
      if (kept) {
        await row.click(); await wait(1000)
        await h.locator(`[data-open="${kept}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await wait(500)
      } else { await row.click({ button: 'right' }); await wait(500) }
      const line = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Add to a question as a clue/ }).first()
      if (!(await line.count())) { const menu = await h.locator('[role="menu"]').last().innerText().catch(() => ''); await h.keyboard.press('Escape'); return menu.replace(/\s+/g, ' ').slice(0, 200) }
      await line.click(); await wait(600)
      const picker = h.locator('[role="dialog"][aria-label="Add to a question"]').first()
      if (!(await picker.waitFor({ timeout: 3000 }).then(() => true, () => false))) return 'no question picker'
      await h.keyboard.type('rain smell', { delay: 15 }); await wait(400)
      await h.keyboard.press('Enter'); await wait(1500)
      return ''
    }
    // A clue is a link in the question's own words now (kept things, 19 Dec): the notes its words link to.
    const sources = async () => [...JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), question))?.body ?? null).matchAll(/"type":"noteLink","attrs":\{"id":"([^"]+)"/g)].map((one) => one[1])
    const status = (id) => h.evaluate((id) => window.api.captures.list().then((all) => all.find((one) => one.id === id)?.status ?? null), id)
    // An Inbox note.
    await side('Inbox')
    // The first note row on show (the Inbox may list tasks among its notes).
    const note = await h.evaluate(() => window.api.captures.list().then((all) => {
      const open = new Set(all.filter((one) => one.status === 'open' && !one.archivedAt && one.kind !== 'word').map((one) => one.id))
      return [...document.querySelectorAll('[data-page="inbox"] [data-row][data-id]')].map((one) => one.getAttribute('data-id')).find((id) => open.has(id)) ?? null
    }))
    const inboxRow = h.locator(`[data-page="inbox"] [data-row][data-id="${note}"]`).first()
    const inboxSaid = note ? await clueFrom(inboxRow) : 'no Inbox note on show'
    check('clue walk: an Inbox note\'s right-click makes it a clue to the question', !inboxSaid && (await sources()).includes(note), inboxSaid || JSON.stringify(await sources()))
    check('clue walk: the Inbox note has left the Inbox, kept in Writing and linked from the question', (await status(note)) === 'filed' && !(await rows('[data-page="inbox"]')).includes(note), `${await status(note)}: ${await said()}`)
    // A page kept at Writing's top, in no folder, found by its words in Writing's own search.
    const folderOf = await v('folders:of', 'captures')
    const page = (await c.writing()).find((one) => !folderOf[one.id] && String(one.title ?? '').trim().split(/\s+/).length >= 2) ?? null
    check('clue walk: the book has a page at Writing\'s top', !!page)
    if (!page) return
    await side('Writing')
    const find = h.locator('[data-page="articles"] label[data-list-search]').first()
    const searched = (await find.count()) > 0
    if (searched) { await find.click(); await wait(300); await h.keyboard.type(String(page.title).replace(/#\S+/g, '').trim().split(/\s+/).slice(0, 3).join(' '), { delay: 15 }); await wait(1000) }
    const pageRow = h.locator(`[data-page="articles"] [data-row][data-id="${page.id}"]`).first()
    const pageSaid = (await pageRow.count()) ? await clueFrom(pageRow, page.id) : 'its row is not on Writing'
    check('clue walk: a Writing page\'s “…” makes it a clue to the question', !pageSaid && (await sources()).includes(page.id), pageSaid || JSON.stringify(await sources()))
    check('clue walk: the Writing page stays in Writing', (await status(page.id)) === 'filed', String(await status(page.id)))
    // The page was opened for its “…”, over Writing's list: back to Writing, then its search field emptied.
    if (searched) {
      await side('Writing')
      if (await find.click({ timeout: 4000 }).then(() => true, () => false)) { await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Escape'); await wait(400) }
    }
    reached.add('question:clues-afterwards')
    // Then written up (the owner, 19 Dec: "you can make a note in writing against a specific clue or against all
    // clues"): from the question's “⋯”, a new note in Writing with both clues beside it, one put in with “Insert”; then
    // from one clue's right-click, a note with that clue alone.
    const written = async (before) => (await c.writing()).find((one) => !before.has(one.id) && /^On “Why does rain smell so good\?”$/.test(String(one.title ?? ''))) ?? null
    const beside = async (id) => {
      const margin = h.locator(`[data-open="${id}"] [data-folder-margin="${question}"]:visible, [data-folder-margin="${question}"]:visible`).first()
      await margin.waitFor({ timeout: 6000 }).catch(() => {})
      return { margin, of: await margin.locator('[data-folder-quote]').evaluateAll((all) => all.map((one) => one.dataset.folderQuote)).catch(() => []), words: (await margin.innerText().catch(() => '')).replace(/\s+/g, ' ') }
    }
    const openQuestion = async () => { await side('Questions'); await h.locator(`[data-page="questions"] [data-id="${question}"]`).first().click({ timeout: 5000 }).catch(() => {}); await wait(1200) }
    const had = new Set((await c.writing()).map((one) => one.id))
    await openQuestion()
    await h.locator(`[data-page="questions"] [data-open="${question}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await wait(500)
    await h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Write from this question/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(1800)
    const all = await written(had)
    check('“Write from this question” makes a note in Writing, named after the question', !!all, await said())
    const both = await beside(all?.id)
    check('…with both its clues beside it, under “Clues”', both.of.length === 2 && [note, page.id].every((id) => both.of.includes(id)) && /Clues · 2/.test(both.words), JSON.stringify(both.of) + both.words.slice(0, 300))
    await both.margin.locator('[data-folder-quote]').first().hover().catch(() => {})
    await both.margin.locator('[data-folder-quote-insert]').first().click({ timeout: 4000 }).catch(() => {})
    // Read once the note has saved it, not 900 ms on: on a busy Mac the quote stood in the note and was not kept yet (23 Dec).
    let quotedIn = 'null'
    for (let i = 0; i < 40 && !quotedIn.includes('"blockquote"'); i++) { await wait(100); quotedIn = JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), all?.id ?? ''))?.body ?? null) }
    check('“Insert” puts a clue in the note as a quote that links back to it', /"type":"blockquote"/.test(quotedIn) && quotedIn.includes(both.of[0]), quotedIn.slice(0, 300))
    had.add(all?.id)
    await openQuestion()
    // “From your notes” under it: never one it holds already or one written from it, and “Keep as a clue” keeps the note itself.
    await h.locator('[data-offer-clue]').first().waitFor({ timeout: 8000 }).catch(() => {})
    const offered = await h.locator('[data-offer-clue]').evaluateAll((all) => all.map((one) => one.dataset.offerClue))
    check('under a question, notes offered as clues are never its own: not its clues, not the note written from it', offered.length > 0 && ![note, page.id, all?.id].some((id) => offered.includes(id)), JSON.stringify({ offered, own: [note, page.id, all?.id] }))
    // The clues already there stay as they are while one more is read: every card emptied to a bare box at once (22 Dec).
    await h.evaluate(() => {
      const cards = () => [...document.querySelectorAll('[data-question-linked]')].find((one) => one.checkVisibility())?.querySelectorAll('[data-clue-link]') ?? []
      window.__clues = { had: cards().length, bare: 0 }
      window.__clueWatch = new MutationObserver(() => { window.__clues.bare = Math.max(window.__clues.bare, [...cards()].filter((one) => !one.querySelector('[data-clue-note]')).length, window.__clues.had - cards().length) })
      window.__clueWatch.observe(document.body, { childList: true, subtree: true })
    })
    await h.locator(`[data-offer-clue="${offered[0]}"] [data-offer-keep]`).click({ timeout: 4000 }).catch(() => {}); await wait(900)
    const clues = await h.evaluate(() => (window.__clueWatch.disconnect(), window.__clues))
    check('…and “Keep as a clue” keeps the note itself, a link to it in the question', (await sources()).includes(offered[0]), JSON.stringify(await sources()))
    check('one more clue empties none of the clues already on the page', clues.had >= 2 && clues.bare === 0, JSON.stringify(clues))
    await h.locator(`[data-page="questions"] [data-open="${question}"] [data-clue-link="${note}"]`).first().click({ button: 'right', timeout: 4000 }).catch(() => {}); await wait(500)
    await h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Write from this clue/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(1800)
    const single = await written(had)
    const alone = await beside(single?.id)
    check('a clue\'s right-click, “Write from this clue”, makes a note with that clue alone beside it', !!single && JSON.stringify(alone.of) === JSON.stringify([note]) && /The clue · 1/.test(alone.words), JSON.stringify(alone.of) + alone.words.slice(0, 300) + await said())
    reached.add('question:write-from')
  })

  // ---------- 11. Gems as a grid, Sources as a grid ----------
  await chapter('Gems and Sources as grids', async () => {
    await side('Gems')
    const listed = await count()
    await footClear('Gems')
    check('Display offers "Grid" for Gems', await display('Grid'))
    const grid = await h.evaluate(() => {
      const tops = [...document.querySelectorAll('[data-page="nuggets"] [data-id]')].filter((el) => el.getClientRects().length).slice(0, 8).map((el) => Math.round(el.getBoundingClientRect().top))
      return tops.length > 1 && new Set(tops).size < tops.length
    })
    check('Gems › Grid lays gems out as cards, several to a row', grid, await said())
    check('the grid\'s count is the list\'s', (await count()) === listed, `${await count()} vs ${listed}`)
    // A card's own words in white on its painting read at the app's bar for small words, 4.5 to 1, in both looks:
    // measured from the paint itself, behind the words (hidden for the picture), against its lightest tenth, on every
    // card in sight clear of the floating New (13 Dec: weight and shadow alone left the lightest at 4.0 to 1).
    const cardWords = '[data-page="nuggets"] span.text-white.whitespace-pre-line'
    // Down to the first card that says more than its name: the newest gems say no more, and fill the first screen.
    for (let i = 0; i < 20; i++) {
      const there = await h.evaluate((sel) => { const one = [...document.querySelectorAll(sel)].find((it) => it.textContent.trim()); one?.scrollIntoView({ block: 'center' }); return !!one }, cardWords)
      if (there) break
      await h.mouse.move(800, 500); await h.mouse.wheel(0, 500); await wait(250)
    }
    const reads = {}
    for (const look of ['light', 'dark']) {
      await c.look(look); await wait(700)
      const boxes = await h.evaluate((sel) => [...document.querySelectorAll(sel)].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 10 && r.height > 4 && r.top > 0 && r.bottom < innerHeight - 120).map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height })), cardWords)
      await h.evaluate((sel) => document.querySelectorAll(sel).forEach((one) => (one.style.visibility = 'hidden')), cardWords); await wait(150)
      reads[look] = []
      for (const clip of boxes) {
        const png = readPng(await h.screenshot({ clip, scale: 'css' }))
        const lums = []
        for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) lums.push(luminance(png.at(x, y)))
        lums.sort((a, b) => a - b)
        reads[look].push(Math.round(contrast(1, lums[Math.floor(lums.length * 0.9)]) * 100) / 100)
      }
      await h.evaluate((sel) => document.querySelectorAll(sel).forEach((one) => (one.style.visibility = '')), cardWords)
    }
    await c.look('light'); await wait(500)
    const lowest = Math.min(...reads.light, ...reads.dark)
    check('a painted card\'s white words read at 4.5 to 1 or more on their painting, in the light and the dark look', reads.light.length > 0 && reads.dark.length > 0 && lowest >= 4.5, JSON.stringify(reads))
    await display('List')
    reached.add('gems:grid')
    await keys('g', 'j')
    check('G J opens Sources', (await page()) === 'sources', await said())
    const sourceCount = await count()
    check('Display offers "Grid" for Sources', await display('Grid'))
    const sgrid = await h.evaluate(() => {
      const faces = [...document.querySelectorAll('[data-page="sources"] [data-people-grid] [data-face]')].filter((el) => el.getClientRects().length).slice(0, 8)
      const tops = faces.map((el) => Math.round(el.getBoundingClientRect().top))
      return { n: faces.length, across: tops.length > 1 && new Set(tops).size < tops.length }
    })
    check('Sources › Grid shows each person as a face, several to a row', sgrid.across, JSON.stringify(sgrid))
    // The page's parts are headed alike, whichever way it shows them (“People 12” stood in bigger type than “Sources 9” under it, 22 Dec).
    const heads = await h.evaluate(() => [...document.querySelectorAll('[data-page="sources"] [data-group-head]')].filter((el) => el.getClientRects().length)
      .map((el) => `${el.dataset.groupHead}: ${getComputedStyle(el).fontSize}, ${Math.round(el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft))}`))
    check('Sources › Grid heads every part in one size, on one left edge', heads.length > 1 && new Set(heads.map((one) => one.split(': ')[1])).size === 1, heads.join(' | '))
    check('Sources\' count is the same as a grid', (await count()) === sourceCount, `${await count()} vs ${sourceCount}`)
    await display('List')
    await footClear('Sources › Grid')
    reached.add('sources:grid')
  })

  // ---------- 11b. A person whose notes are all archived, in the Archive and back on Sources ----------
  // The owner, 6 Dec ("i want to know why i see these sources?") and 13 Dec ("yes show them in the archive"): an everyday
  // user archives the one quote they kept from someone, from Gems' own right-click. The person leaves Sources and is
  // found in the Archive, in its "People and works" group, saying how many notes; their “Bring back” brings every note
  // back at once, with Undo, and them onto Sources again. The book's own lists are only read to choose who.
  await chapter('A person archived with their notes', async () => {
    let person = null
    for (const one of (await v('sources')).filter((s) => s.field === 'attribution' && s.count === 1 && !s.work && s.name !== 'Unattributed').slice(0, 12)) {
      const item = (await v('source', 'attribution', one.name))?.items?.[0]
      if (item?.gem) { person = { name: one.name, id: item.id, words: String(item.label ?? '').replace(/#\S+/g, '').trim().split(/\s+/).slice(0, 3).join(' ') }; break }
    }
    check('the sandbox has a person with one gem', !!person)
    if (!person) return
    const findIn = async (where, words) => {
      await h.locator(`[data-page="${where}"] label[data-list-search]`).first().click(); await wait(300)
      await h.keyboard.press('Meta+a'); await h.keyboard.type(words, { delay: 20 }); await wait(900)
    }
    const onSources = async () => {
      await keys('g', 'j')
      await findIn('sources', person.name)
      const there = await h.evaluate((name) => [...document.querySelectorAll('[data-page="sources"] [data-id], [data-page="sources"] [data-face]')]
        .some((el) => el.getClientRects().length && (el.getAttribute('data-id') === `attribution:${name}` || el.getAttribute('data-face') === name)), person.name)
      await h.keyboard.press('Escape'); await wait(300)
      return there
    }
    // Archived from Gems: found by its words, opened, its page's “…” › “Archive” (a kept note's Archive is on its page,
    // the owner, 20 Dec: the rare lines "only on note page").
    await side('Gems')
    await findIn('nuggets', person.words)
    const row = h.locator(`[data-page="nuggets"] [data-id="${person.id}"]`).first()
    check('Gems finds the gem by its words', (await row.count()) === 1, `${person.words}: ${await said()}`)
    if (!(await row.count())) return
    await row.click({ button: 'right' }); await wait(500)
    // A gem still in the Inbox (the example book marks some there) is moved to Writing first: an Inbox item is not
    // archived (the owner's menus, 19 Dec). Then “Archive”, as on any kept note.
    const moveFirst = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Move to Writing/ }).first()
    if (await moveFirst.count()) { await moveFirst.click(); await wait(1200) } else { await h.keyboard.press('Escape'); await wait(300) }
    await row.click(); await wait(1000)
    await h.locator(`[data-open="${person.id}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await wait(400)
    await h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Archive/ }).first().click({ timeout: 6000 }); await wait(1200)
    await h.keyboard.press('Escape'); await wait(300)
    check(`${person.name}, their one gem archived, is off Sources`, !(await onSources()), person.name)
    // Found in the Archive: the "People and works" group, shut as every group starts, pressed open.
    await keys('g', 'v')
    check('G V opens the Archive', (await page()) === 'archived', await said())
    const group = h.locator('[data-page="archived"] [data-archive-group="people"]').first()
    check('the Archive has a "People and works" group', (await group.count()) === 1, await said())
    if (!(await group.count())) return
    await group.click(); await wait(700)
    const them = h.locator(`[data-page="archived"] [data-archive-person="${person.name.replace(/"/g, '\\"')}"]`).first()
    const words = (await them.innerText().catch(() => '')).replace(/\s+/g, ' ')
    check(`the Archive lists ${person.name}, saying how many notes`, (await them.count()) === 1 && /1 note archived/.test(words), words || await said())
    if (!(await them.count())) return
    // Right-click offers the same “Bring back”, as every list does; then the row's own button, pointed at.
    await them.click({ button: 'right' }); await wait(500)
    const menu = (await h.locator('[role="menu"]').last().innerText().catch(() => '')).split('\n').map((one) => one.trim())
    await h.keyboard.press('Escape'); await wait(300)
    check('their right-click offers “Bring back”', menu.includes('Bring back'), menu.slice(0, 10).join(' | '))
    await them.hover(); await wait(300)
    await them.locator('[data-archive-back]').first().click(); await wait(1200)
    const toastWords = await h.locator('[data-toast]').last().innerText().catch(() => '')
    check('“Bring back” says so, with Undo', /Brought back/.test(toastWords) && /Undo/.test(toastWords), toastWords)
    check('they have left the Archive', (await them.count()) === 0)
    check(`${person.name} is on Sources again`, await onSources(), person.name)
    reached.add('archive:people')
  })

  // ---------- 11c. Every archived thing leaves every list (work list "Hardening 3") ----------
  // The owner, 11 Dec: "i have deleted and put on ice the 'learn spanish' multiple times, am i crazy?" An everyday user
  // archives a note (caught with quick capture, tagged), a gem, and a page in a folder, each from its own list's
  // right-click, and a task if its menu offers it. Then they look everywhere: the Inbox, Writing, the folder and its fold
  // in the sidebar, Gems, Tasks, Home, ⌘K and the tag's page. Each archived thing is in none of them, and is in the
  // Archive (src/main/archive.ts: "out of sight everywhere but the Archive page"). Each list is first seen holding it,
  // so "not there" afterwards means it left. The book's own lists are only read to choose what and to name the notes.
  await chapter('Every archived thing leaves every list', async () => {
    const stamp = `arc${Date.now().toString(36)}`
    const TAG = `lanternprobe${stamp}`
    const noteWords = `Lantern probe note ${stamp}`
    const siblingWords = `Lantern probe sibling ${stamp}`
    const BOX_ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
    // Caught as a person catches a thought: quick capture, typed, ⌘↵.
    for (const words of [noteWords, siblingWords]) {
      await c.boxUp()
      await c.page.waitForSelector(BOX_ED, { state: 'visible', timeout: 8000 })
      await c.page.click(BOX_ED)
      await c.page.keyboard.type(`${words} #${TAG}`, { delay: 20 })
      await c.page.waitForTimeout(300)
      await c.page.keyboard.press('Meta+Enter')
      await wait(1200)
    }
    await c.boxAway()
    await c.mainUp()
    const idOf = (words) => h.evaluate((w) => window.api.captures.list().then((all) => all.find((one) => (one.label ?? '').includes(w))?.id ?? null), words)
    const note = await idOf(noteWords)
    const sibling = await idOf(siblingWords)
    check('archive walk: the two notes caught with quick capture are in the book', !!note && !!sibling, JSON.stringify({ note, sibling }))
    if (!note || !sibling) return
    // The oldest gem with a name of three words or more: never "A foolish consistency…", which the first-timer's slips
    // below type into. A kept one: a gem still in the Inbox (the example book marks some there) is archived only once
    // it is moved to Writing (the owner's menus, 19 Dec).
    const gem = (await v('gems')).filter((one) => !one.archivedAt && one.status !== 'open' && !/foolish consistency/i.test(one.title ?? '') && String(one.title ?? '').trim().split(/\s+/).length >= 3).at(-1) ?? null
    // Writing's pages are notes since 18 Dec: their folders are the notes' own, never the gems' (which found none).
    const filed = await v('folders:of', 'captures')
    const folders = await v('folders')
    const top = new Set(folders.filter((one) => !one.parent && !one.archived).map((one) => one.id))
    const filedPage = (await c.writing()).find((one) => !one.archivedAt && top.has(filed[one.id])) ?? null
    const folder = filedPage ? folders.find((one) => one.id === filed[filedPage.id]) : null
    check('archive walk: the book has a gem and a page in a folder to archive', !!gem && !!filedPage, JSON.stringify({ gem: gem?.id ?? null, page: filedPage?.id ?? null }))
    if (!gem || !filedPage) return
    const wordsOf = (title) => String(title).replace(/#\S+/g, '').replace(/[^\p{L}\p{N}\s']/gu, ' ').trim().split(/\s+/).slice(0, 3).join(' ')
    const things = [
      { name: 'the note', id: note, words: noteWords, type: 'capture' },
      { name: 'the gem', id: gem.id, words: wordsOf(gem.title), type: 'capture', kind: gem.kind },
      { name: 'the page in a folder', id: filedPage.id, words: wordsOf(filedPage.title), type: 'capture' }
    ]
    // A list's own search: words typed, then whether the row is on show; the search emptied again after.
    const search = async (where) => {
      const label = h.locator(`[data-page="${where}"] label[data-list-search]`).first()
      if (!(await label.count())) return false
      await label.click(); await wait(300)
      return true
    }
    const inList = async (where, thing) => {
      const searched = await search(where)
      if (searched) { await h.keyboard.press('Meta+a'); await h.keyboard.type(thing.words, { delay: 15 }); await wait(1000) }
      const there = (await rows(`[data-page="${where}"]`)).includes(thing.id)
      if (searched) { await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Escape'); await wait(400) }
      return there
    }
    const archiveFrom = async (where, thing) => {
      const searched = await search(where)
      if (searched) { await h.keyboard.press('Meta+a'); await h.keyboard.type(thing.words, { delay: 15 }); await wait(1000) }
      const row = h.locator(`[data-page="${where}"] [data-id="${thing.id}"]`).first()
      const there = (await row.count()) === 1
      check(`archive walk: ${thing.name} is listed in ${where} before it is archived`, there, `${thing.words}: ${await said()}`)
      if (!there) return false
      // Opened, its page's “…” offers “Archive” (the owner, 20 Dec: a kept note's rare lines "only on note page").
      await row.click(); await wait(1000)
      // Its Kind is the one its list has it under: a passage's said “Note” in Gems' own Passages (22 Dec).
      if (thing.kind) {
        const says = (await h.locator(`[data-open="${thing.id}"] [data-kind-property]`).filter({ visible: true }).first().textContent().catch(() => ''))?.trim()
        check(`archive walk: ${thing.name}'s page says the kind Gems lists it under`, says === { note: 'Note', quote: 'Quote', word: 'Term', link: 'Link', passage: 'Passage' }[thing.kind], JSON.stringify({ kind: thing.kind, says }))
      }
      await h.locator(`[data-open="${thing.id}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await wait(400)
      const line = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Archive/ }).first()
      const offered = (await line.count()) === 1
      check(`archive walk: ${thing.name}'s page “…” offers “Archive”`, offered, (await h.locator('[role="menu"]').last().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200))
      if (offered) await line.click()
      else await h.keyboard.press('Escape')
      await wait(1200)
      // The note was opened, so the search field is clicked again before its words are taken out, never the note's.
      if (searched && await search(where)) { await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Escape'); await wait(400) }
      return offered
    }
    const tagPage = async () => {
      await keys('g', '#')
      if ((await page()) !== 'tags') await cmdk('Go to Tags', 'Go to Tags')
      const row = h.locator(`[data-tag-row="${TAG}"]`).first()
      if (!(await row.count())) return null
      await row.scrollIntoViewIfNeeded().catch(() => {})
      await row.click(); await wait(1500)
      const found = await rows()
      await h.keyboard.press('Meta+['); await wait(700)
      return found
    }
    const viaSearch = async (thing) => {
      await h.keyboard.press('Meta+k'); await wait(600)
      await h.keyboard.type(thing.words, { delay: 20 }); await wait(1200)
      const hits = await h.locator(`div[aria-label="Search"] [data-drag-open$=":${thing.id}"]`).allInnerTexts()
      await h.keyboard.press('Escape'); await wait(400)
      return hits
    }
    const sideFold = async () => {
      const fold = h.locator(`aside [data-side-folder="${folder.id}"]`).first()
      if ((await fold.getAttribute('aria-expanded').catch(() => null)) === 'false') { await fold.click(); await wait(800) }
      return (await h.locator(`aside [data-side-thing="${filedPage.id}"]`).count()) > 0
    }
    const openFolder = async () => {
      await h.locator(`aside [data-side-folder="${folder.id}"]`).first().click({ modifiers: ['Meta'] }); await wait(1500)
      // On whichever of its tabs holds the page (at most four tried).
      const chips = h.locator('[data-chips="folder-kinds"] [data-chip]')
      for (let i = 0; i < Math.min(4, await chips.count()) && !(await rows('[data-page="folders"]')).includes(filedPage.id); i++) { await chips.nth(i).click(); await wait(800) }
    }

    // Before: the tag's page holds both notes, ⌘K finds the note, the sidebar's fold holds the page.
    const tagBefore = await tagPage()
    check('archive walk: before, the tag\'s page lists both notes', !!tagBefore && tagBefore.includes(note) && tagBefore.includes(sibling), JSON.stringify(tagBefore))
    check('archive walk: before, ⌘K finds the note by its words', (await viaSearch(things[0])).length > 0)
    check(`archive walk: before, the sidebar's fold of “${folder.name}” holds the page`, await sideFold())

    // Archived, each from its own list. The note first leaves the Inbox, moved to Writing: an Inbox note is kept or
    // goes to the Bin, never archived unread (the owner, 19 Dec: "do i want to be archiving from the inbox. isnt that for
    // items that have lived their purpose under writing"), so its menu there offers no “Archive”.
    await keys('g', 'i')
    {
      const row = h.locator(`[data-page="inbox"] [data-id="${things[0].id}"]`).first()
      await row.click({ button: 'right' }); await wait(500)
      const lines = (await h.locator('[role="menu"]').last().innerText().catch(() => '')).split('\n').map((one) => one.trim())
      check('archive walk: the note\'s right-click in the Inbox offers “Move to Writing” and no “Archive”', lines.some((one) => /^Move to Writing$/.test(one)) && !lines.some((one) => /^Archive/.test(one)), lines.join(' / ').slice(0, 240))
      const keep = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Move to Writing/ }).first()
      if (await keep.count()) await keep.click(); else await h.keyboard.press('Escape')
      await wait(1200)
    }
    await keys('g', 'a')
    await archiveFrom('articles', things[0])
    await keys('g', 'n')
    await archiveFrom('nuggets', things[1])
    await openFolder()
    check('archive walk: ⌘-click on the folder in the sidebar opens its page', (await page()) === 'folders', await said())
    await archiveFrom('folders', things[2])
    // A task: archived if its own right-click offers it; Tasks leave by Done or the Bin otherwise, and the run says so.
    await keys('g', 't')
    const taskRow = h.locator('[data-page="today"] [data-id]').first()
    let task = null
    if (await taskRow.count()) {
      const id = await taskRow.getAttribute('data-id')
      await taskRow.click({ button: 'right' }); await wait(500)
      const line = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Archive/ }).first()
      if (await line.count()) { await line.click(); await wait(1200); task = { name: 'the task', id, type: 'task', words: await h.evaluate((one) => window.api.haligtree('tasks').then((all) => all.find((t) => t.id === one)?.title ?? ''), id) } }
      else { await h.keyboard.press('Escape'); await wait(300); console.log('NOTE  a task\'s right-click offers no “Archive”: a task leaves by Done or the Bin, so no task is archived here') }
    } else console.log('NOTE  Tasks had no row to right-click')
    const archived = task ? [...things, task] : things

    // After: in none of the lists.
    await keys('g', 'a')
    check('archive walk: the note has left Writing', !(await inList('articles', things[0])), await said())
    await keys('g', 'n')
    check('archive walk: the gem has left Gems', !(await inList('nuggets', things[1])), await said())
    await keys('g', 'a')
    check('archive walk: the page is in none of Writing\'s rows', !(await inList('articles', things[2])), await said())
    check(`archive walk: the page has left the sidebar's fold of “${folder.name}”`, !(await sideFold()))
    await openFolder()
    check(`archive walk: the page has left “${folder.name}”'s own page`, (await page()) === 'folders' && !(await rows('[data-page="folders"]')).includes(filedPage.id), await said())
    if (task) {
      await keys('g', 't')
      check('archive walk: the task has left Tasks', !(await rows('[data-page="today"]')).includes(task.id), await said())
    }
    await keys('g', 'y')
    const onHome = (await rows('[data-page="home"]')).filter((id) => archived.some((one) => one.id === id))
    check('archive walk: Home shows none of them', (await page()) === 'home' && !onHome.length, `${await page()}: ${onHome.join(', ')}`)
    // By its name a note put away is still found, and its row says where it lies: ⌘K said “Nothing called that yet.” of it
    // and offered to make it again (24 Dec). Never as one of the kept ones.
    for (const thing of archived) {
      const hits = await viaSearch(thing)
      check(`archive walk: ⌘K has ${thing.name} (“${thing.words}”) only as one in the Archive`, hits.every((said) => /In the Archive/.test(said)) && (thing.type === 'task' || thing === things[2] || hits.length > 0), JSON.stringify(hits))
    }
    const tagAfter = await tagPage()
    check('archive walk: the tag\'s page lists the note kept and not the one archived', !!tagAfter && tagAfter.includes(sibling) && !tagAfter.includes(note), JSON.stringify(tagAfter))

    // And each is in the Archive, found by its own words in the Archive's search.
    await keys('g', 'v')
    check('archive walk: G V opens the Archive', (await page()) === 'archived', await said())
    for (const thing of archived) {
      const searched = await search('archived')
      if (searched) { await h.keyboard.press('Meta+a'); await h.keyboard.type(thing.words, { delay: 15 }); await wait(1000) }
      const there = (await h.locator(`[data-page="archived"] [data-archive-row][data-id="${thing.id}"]`).count()) === 1
      // Its line counts what is found, as every list's does: “3 things” stood over the one it had found (22 Dec).
      const line = await h.evaluate(() => ({ said: Number(document.querySelector('[data-page="archived"] [data-list-count]')?.dataset.listCount), shown: document.querySelectorAll('[data-page="archived"] [data-archive-row][data-id]').length }))
      if (searched) check(`archive walk: searched for ${thing.name}, the Archive counts what it found`, line.said === line.shown, JSON.stringify(line))
      if (searched) { await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Escape'); await wait(400) }
      check(`archive walk: ${thing.name} is in the Archive`, there, `“${thing.words}”, searched: ${searched}`)
    }
    // An archived note is put away (the owner, 19 Dec: "why am i getting such options on an archived item?", "align the
    // 'bring backs'"). Found by its words, the page hangs under its folder, and the folder's “Bring back” and the page's
    // end at one right edge, whatever the tree indents. Opened beside the list, its “…” offers its way back and the Bin,
    // never what is made of or done to a kept note; its place chip offers those two alone.
    const kept = things[2]
    const found = await search('archived')
    if (found) { await h.keyboard.press('Meta+a'); await h.keyboard.type(kept.words, { delay: 15 }); await wait(1000) }
    const edges = await h.evaluate((id) => {
      const row = document.querySelector(`[data-page="archived"] [data-archive-row][data-id="${id}"]`)
      const right = (el) => el?.getBoundingClientRect().right ?? null
      return { folder: right(row?.closest('[data-archive-section]')?.querySelector(':scope > div [data-archive-back]')), page: right(row?.querySelector('[data-archive-back]')) }
    }, kept.id)
    check('archive walk: the folder\'s “Bring back” and the page\'s under it end at one right edge', edges.folder !== null && edges.page !== null && Math.abs(edges.folder - edges.page) <= 1, JSON.stringify(edges))
    await h.locator(`[data-page="archived"] [data-archive-row][data-id="${kept.id}"]`).first().click(); await wait(1200)
    const lines = async () => (await h.locator('[role="menu"] [role="menuitem"]').allInnerTexts()).map((one) => one.split('\n')[0].trim())
    const opened = h.locator(`[data-open="${kept.id}"]`).first()
    // Its row of controls has the room over it that a note has on any page: its “Bring back” touched the page's top edge (22 Dec).
    const room = await opened.evaluate((pane) => Math.round(pane.querySelector('[data-note-head]').getBoundingClientRect().top - pane.getBoundingClientRect().top))
    check('archive walk: the note opened from the Archive has room over its head, as on every page', room >= 10 && room <= 16, `${room}px`)
    // The button rested on until its tip shows, then pressed: the tip is gone before its menu is there, never fading out
    // over the menu's first line (22 Dec). Each frame of the half second after is looked at.
    await opened.locator('button[aria-label="More"]').first().hover(); await wait(900)
    const tipped = await h.evaluate(() => {
      window.__tipOver = 0
      const until = performance.now() + 600
      const look = () => {
        if (document.querySelector('[role="menu"][data-state="open"]') && document.querySelector('[data-slot="tooltip-content"]')) window.__tipOver++
        if (performance.now() < until) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
      return document.querySelector('[data-slot="tooltip-content"]')?.textContent ?? null
    })
    await opened.locator('button[aria-label="More"]').first().click(); await wait(500)
    const over = await h.evaluate(() => window.__tipOver)
    check('a button\'s tip is gone before the menu it opens is there', !!tipped && over === 0, `tip “${tipped}”, over the menu for ${over} frames`)
    const dots = await lines()
    // “Bring back” and the Bin together under their heading, shown, never a nameless line of one.
    const went = await h.evaluate(() => {
      const group = [...document.querySelectorAll('[role="menu"] [data-menu-group="Where it went"]')].at(-1)
      const label = group?.querySelector('[data-menu-island-label]')
      return { said: !!label && !!label.getClientRects().length, lines: [...(group?.querySelectorAll('[role="menuitem"]') ?? [])].map((one) => one.textContent.trim()) }
    })
    await h.keyboard.press('Escape'); await wait(300)
    check('archive walk: the archived page\'s “…” offers “Bring back” and the Bin, and nothing meant for a kept note',
      went.said && went.lines.some((one) => one.startsWith('Bring back')) && went.lines.some((one) => one.startsWith('Move to the Bin')) && !dots.some((one) => ['A gem', 'A task', 'Add to Favorites', 'Lock this note', 'Duplicate', 'Version history', 'Date it…', 'Hide until…'].includes(one)), `${dots.join(' | ')}; Where it went: ${JSON.stringify(went)}`)
    await opened.locator('[data-place-chip]').first().click(); await wait(500)
    const chip = await lines()
    await h.keyboard.press('Escape'); await wait(300)
    check('archive walk: its place chip offers “Bring back” and the Bin alone', chip.length === 2 && chip.includes('Bring back') && chip.includes('Move to the Bin'), chip.join(' | '))
    if (found) { await search('archived'); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Escape'); await wait(400) }
    reached.add('archive:every-list')
  })

  // ---------- 12. Tags, the Map, What's new ----------
  await chapter('Tags list', async () => {
    await keys('g', '#')
    if ((await page()) !== 'tags') await cmdk('Go to Tags', 'Go to Tags')
    check('G # (or ⌘K) opens Tags', (await page()) === 'tags', await said())
    const tags = await h.locator('[data-tag-row]').count()
    check('Tags lists the book\'s tags', tags > 3, tags)
    const first = h.locator('[data-tag-row]').first()
    const name = await first.getAttribute('data-tag-row')
    const n = Number(await first.locator('[data-tag-count]').innerText().catch(() => 'NaN'))
    await first.click(); await wait(1500)
    const opened = await h.evaluate(() => document.querySelector('[data-page]')?.textContent ?? '')
    check('a tag opens its page, named', opened.includes(`#${name}`) || opened.includes(name), `${name}: ${await said()}`)
    check('the tag\'s count is a number', Number.isFinite(n) && n > 0, n)
    await h.keyboard.press('Meta+['); await wait(1000)
    check('⌘[ goes back to the list of tags', (await h.locator('[data-tag-row]').count()) === tags, await said())
    // A question among what a tag holds is said to be one by its kind, never by the book's own word for where it is.
    const asking = (await v('questions')).find((one) => /linear perspective/.test(String(one.title ?? '')))
    await h.locator('[data-tag-row="renaissance"]').first().click({ timeout: 4000 }).catch(() => {}); await wait(1500)
    // Found as a person finds one row among many, by typing in the tag's own field (the list draws only what is in view).
    // Its runs are headed as every page heads them (“Notes 9”, it said “Note 9”), and a line quoted from a note is whole:
    // the notes it links to and its formulas said too, never “eighty years after , the whole ceiling” (22 Dec).
    const tagRows = await h.evaluate(() => {
      const page = [...document.querySelectorAll('[data-page="tags"]')].find((one) => one.getClientRects().length)
      return { heads: [...page.querySelectorAll('[data-island-head], [data-group-head], h3')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).filter((one) => /\d$/.test(one)), quotes: [...page.querySelectorAll('[data-id]')].map((one) => one.innerText.match(/“[^”]*”/)?.[0]).filter(Boolean) }
    })
    check('a tag\'s page heads its notes “Notes”, and quotes their lines whole', tagRows.heads.some((one) => /^Notes ?\d/.test(one)) && !tagRows.heads.some((one) => /^Note ?\d/.test(one)) && tagRows.quotes.length > 0 && !tagRows.quotes.some((one) => /\s[,.;:]|:\s*[,.]/.test(one)), JSON.stringify(tagRows))
    await h.locator('[data-tag-toolbar] input').first().click(); await h.keyboard.type('linear perspective', { delay: 15 }); await wait(700)
    const told = await h.evaluate((id) => [...document.querySelectorAll('[data-tag-list] [data-id], [data-tag-stream] [data-id]')].filter((one) => one.getClientRects().length && one.dataset.id === id).map((one) => one.innerText.replace(/\s+/g, ' ')), String(asking?.id))
    // Its row of pictures is of what is found too: the whole tag's eight stood over the one question found (22 Dec).
    const tiles = await h.evaluate(() => {
      const page = [...document.querySelectorAll('[data-page="tags"]')].find((one) => one.getClientRects().length)
      const listed = new Set([...page.querySelectorAll('[data-tag-list] [data-id], [data-tag-stream] [data-id]')].map((one) => one.dataset.id))
      return [...page.querySelectorAll('[data-picture-tile]')].map((one) => one.dataset.pictureTile).filter((id) => !listed.has(id))
    })
    check('…and shows only the pictures of what it found', tiles.length === 0, `${tiles.length} pictures of notes not found`)
    check('a tag\'s page lists a question without the word “asked”', told.length > 0 && !told.some((words) => /\basked\b/i.test(words)), JSON.stringify(told).slice(0, 300) || await said())
    await h.keyboard.press('Meta+['); await wait(1000)
    reached.add('tags')
  })

  await chapter('Map', async () => {
    await keys('g', 'x')
    check('G X opens the Map', (await page()) === 'map', await said())
    const drawn = await waitFor(() => h.evaluate(() => !!document.querySelector('[data-page="map"] canvas, [data-page="map"] svg circle')), 8000)
    check('the Map draws your notes', drawn, await said())
    // A note with no tag wears its folder's colour, and the key names the folder (the owner, 16 Dec, a book kept in
    // folders and never tagged: "why is there no color here?").
    await h.locator('[data-map-key-button]').first().click(); await wait(500)
    const key = await h.evaluate(() => [...document.querySelectorAll('[data-map-key-group^="Colour"] .grid > span')].map((one) => ({ name: one.textContent.trim(), dot: getComputedStyle(one.querySelector('span')).backgroundColor })))
    console.log('map key:', JSON.stringify(key))
    // The key names the six fullest colours: a folder is among them only when it holds more untagged notes than the
    // sixth tag has notes. The dots themselves say it: a note with no tag in a folder wears that folder's colour.
    const foldered = (await v('notes:graph:all')).nodes.filter((one) => one.type !== 'source' && !one.tag && one.folder)
    const keyFolder = key.some((one) => !one.name.startsWith('#') && one.name !== 'No tag or folder')
    check('the Map colours a note with no tag by its folder, and the key names the folder when it is among the fullest', foldered.length > 0 && foldered.every((one) => !!one.tint)
      && (keyFolder || key.filter((one) => one.name.startsWith('#')).length === 6), JSON.stringify({ key: key.map((one) => one.name), foldered: foldered.length }))
    await h.keyboard.press('Escape'); await wait(300)
    // Its settings list those colours as groups, and a new one is picked from the map's own folders, tags and kinds,
    // never typed in a made-up syntax into an empty field (the owner, 16 Dec: "this is not intuitive or user friendly").
    await h.locator('[data-map-settings]').first().click(); await wait(600)
    const listed = await h.evaluate(() => [...document.querySelectorAll('[data-map-group]')].map((one) => one.textContent.trim()))
    // A folder's group taken off, “New group” offers it again, and nothing that is listed already: the same one twice
    // colours nothing (22 Dec, “Films and books” stood in the list twice).
    const gone = h.locator('[data-map-group^="folder:"]').last()
    const goneName = await gone.getAttribute('data-map-group')
    await gone.locator('[data-map-group-remove]').click(); await wait(400)
    const left = await h.evaluate(() => [...document.querySelectorAll('[data-map-group]')].map((one) => one.dataset.mapGroup))
    await h.locator('[data-map-group-new]').first().click(); await wait(500)
    const offered = await h.evaluate(() => [...document.querySelectorAll('[data-map-group-choice]')].map((one) => one.dataset.mapGroupChoice))
    const folder = offered.find((one) => one.startsWith('folder:'))
    if (folder) await h.locator(`[data-map-group-choice="${folder}"]`).first().click()
    await wait(500)
    const after = await h.evaluate(() => [...document.querySelectorAll('[data-map-group]')].map((one) => one.dataset.mapGroup))
    const typedField = await h.evaluate(() => !!document.querySelector('[data-map-groups] input'))
    check('the Map\'s colour groups list its folder colours, and "New group" offers its folders, tags and kinds to pick, but none listed already', listed.some((one) => !one.startsWith('#')) && !!folder && offered.some((one) => one.startsWith('kind:')) && folder === goneName && !offered.some((one) => left.includes(one)) && after.at(-1) === folder && !typedField, JSON.stringify({ goneName, twice: offered.filter((one) => left.includes(one)), listed: listed.slice(0, 4), offered: offered.slice(0, 6), after: after.slice(-2) }))
    await h.locator('[data-map-panel-close]').first().click(); await wait(400)
    const find = h.locator('input[data-map-find]').first()
    check('the Map has "Find a note"', (await find.count()) === 1, await said())
    await find.click(); await wait(300)
    await h.keyboard.type('the', { delay: 30 }); await wait(900)
    const found = await h.locator('[data-page="map"] ul li button').count()
    check('typing in "Find a note" lists notes', found > 0, found)
    await h.keyboard.press('Enter'); await wait(1200)
    check('↵ picks the note found: the list closes, the Map stays', (await h.locator('[data-page="map"] ul li button').count()) === 0 && (await page()) === 'map', await said())
    await h.keyboard.press('Escape'); await wait(600)
    reached.add('map')
  })

  await chapter("What's new", async () => {
    const found = await cmdk("What's new")
    // A tab of What Haligtree can do now (cut list #122), not a page of its own.
    check("⌘K \"What's new\" opens What Haligtree can do on its \"What's new\" tab", found && (await page()) === 'powers' && (await h.locator('[data-powers-tab="What\'s new"]').count()) === 1, await said())
    const releases = await h.locator('[data-release-page]').count()
    check("What's new lists the releases, each dated", releases > 0 && (await h.locator('[data-release-page][data-day]').count()) === releases, releases)
    // No line under a release's title that only says its first headings again, joined (with their capitals mid-line).
    const echo = await h.evaluate(() => {
      const page = document.querySelector('[data-release-page]')
      if (!page) return null
      const heads = [...page.querySelectorAll('[data-news] > p:first-child')].map((one) => one.textContent.trim())
      return [...page.querySelectorAll('p')].filter((one) => !one.closest('[data-news]')).map((one) => one.textContent.trim()).find((text) => heads.filter((head) => head && text.includes(head)).length >= 2) ?? ''
    })
    check("What's new: no line under the title repeats the headings below it", echo === '', echo)
    reached.add('whatsnew')
  })

  // ---------- 13. Writing: a folder's Notes and Questions ----------
  await chapter('Writing folder Notes and Questions', async () => {
    // A note from the Inbox and a question moved into a folder, through their own menus.
    const folder = await h.evaluate(() => window.api.haligtree('folders').then((all) => all.find((one) => !one.parent && !one.archived) ?? null)).catch(() => null)
    check('the book has a folder to move into', !!folder)
    if (!folder) return
    const move = async (where, chips, value) => {
      if (chips) await tab(chips, value)
      const row = h.locator(`[data-page="${where}"] [data-id]`).first()
      const id = await row.getAttribute('data-id')
      await row.click({ button: 'right' }); await wait(500)
      // An Inbox note's “Move to folder in Writing…”, a kept one's “Move to…”: the one picker either way.
      const to = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^(Move to folder in Writing…|Move to…)/ }).first()
      if (!(await to.count())) { const menu = await h.locator('[role="menu"]').last().innerText().catch(() => ''); await h.keyboard.press('Escape'); return { id, moved: false, menu } }
      await to.click(); await wait(700)
      const target = h.locator(`[data-folder-picker] [data-folder-pick="${folder.id}"]`).first()
      if (!(await target.count())) { await h.keyboard.press('Escape'); return { id, moved: false, menu: 'no folder in the picker' } }
      await target.click(); await wait(1200)
      return { id, moved: true }
    }
    await side('Inbox')
    const note = await move('inbox')
    check('an Inbox note\'s right-click moves it into a folder', note.moved, note.menu)
    // A private note kept in a folder keeps its name blurred in the sidebar's fold, as in the Inbox it came from (its name
    // was plain there, and in the row's hover title, 13 Dec).
    const secret = await h.evaluate((id) => window.api.captures.list().then((all) => !!all.find((one) => one.id === id)?.private), note.id)
    if (secret) {
      // Its folder unfolded in the sidebar first, by a plain click on its row, as a person opens it to look.
      const fold = h.locator(`aside [data-side-folder="${folder.id}"]`).first()
      if ((await fold.getAttribute('aria-expanded').catch(() => null)) === 'false') { await fold.click(); await wait(800) }
      const row = h.locator(`aside [data-side-thing="${note.id}"]`).first()
      await row.waitFor({ timeout: 4000 }).catch(() => {})
      check('a private note in a folder is blurred in the sidebar, its name not in a hover title', (await row.count()) === 1 && (await row.getAttribute('data-private')) !== null && !(await row.getAttribute('title')), `${await row.count()} rows, private=${await row.getAttribute('data-private').catch(() => 'none')}`)
    }
    await keys('g', 'h')
    // A question is filed in no folder (80c5947ff, the owner, 20 Dec: "treat questions like tasks in that they are not
    // notes"): its right-click offers no folder to move into.
    const question = await move('questions')
    check('a question\'s right-click offers no folder to move it into', !question.moved, question.menu)
    // A click on a folder's row in the sidebar folds it; ⌘-click opens its page (side-folder-section.tsx).
    await h.locator(`aside [data-side-folder="${folder.id}"]`).first().click({ modifiers: ['Meta'], timeout: 8000 }).catch(() => {}); await wait(1500)
    check('⌘-click on the folder in the sidebar opens its page', (await page()) === 'folders', await said())
    // The note moved in is listed on the folder's page.
    const inFolder = await rows()
    check('Writing › the folder: the note moved in is listed', inFolder.includes(note.id), note.id)
    reached.add('writing:folder')
    // Carried from under its folder in the sidebar onto Writing's top, the note does what the card says, "Move to
    // Writing": a page there. It only left the folder, back to the Inbox and out of the sidebar (the owner, 14 Dec:
    // "moving pages out of a folder and onto the top level is buggy"). Since every page became a note (4435e4ca3, 18 Dec), a
    // page in Writing is a note kept there ('filed') in no folder; 'promoted' is a gem.
    const fold = h.locator(`aside [data-side-folder="${folder.id}"]`).first()
    if ((await fold.getAttribute('aria-expanded').catch(() => null)) === 'false') { await fold.click(); await wait(800) }
    const held = await h.locator(`aside [data-side-thing="${note.id}"]`).first().boundingBox().catch(() => null)
    const top = await h.evaluate(() => {
      const one = [...document.querySelectorAll('aside [data-writing-drop][data-keep-drop="none"]')].find((el) => el.getClientRects().length)
      if (!one) return null
      // Writing's row, or the tree's empty space under its last row.
      const box = one.getBoundingClientRect()
      return one.matches('button') ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: box.left + 60, y: box.bottom - 12 }
    })
    if (!held || !top) check('a note carried from its folder in the sidebar onto Writing\'s top becomes a page there, as its card says', false, JSON.stringify({ held, top }))
    else {
      await h.mouse.move(held.x + 40, held.y + held.height / 2); await h.mouse.down()
      for (let i = 1; i <= 12; i++) { await h.mouse.move(held.x + 40 + ((top.x - held.x - 40) * i) / 12, held.y + held.height / 2 + ((top.y - held.y - held.height / 2) * i) / 12); await wait(40) }
      await wait(300)
      const { card, whole } = await h.evaluate(() => { const one = document.querySelector('[data-split-card] [data-drag-label]'); const said = one?.lastElementChild; return { card: one?.textContent ?? '', whole: !!said && said.scrollHeight <= said.clientHeight + 1 && said.scrollWidth <= said.clientWidth + 1 } })
      check('…and the card says all of it, however narrow the sidebar', whole, card)
      await h.mouse.up(); await wait(900)
      const notice = await h.locator('[data-toast]').last().innerText().catch(() => '')
      const after = await h.evaluate((id) => Promise.all([window.api.captures.list(), window.api.haligtree('folders:of', 'captures')]).then(([all, of]) => ({ status: all.find((one) => one.id === id)?.status ?? 'gone', folder: of[id] ?? null })), note.id)
      check('a note carried from its folder in the sidebar onto Writing\'s top becomes a page there, as its card says', card === 'Move to the top of Writing' && after.status === 'filed' && !after.folder && /Moved to Writing/.test(notice), JSON.stringify({ card, ...after, notice }))
    }
  })

  // ---------- 14. Files: Documents, Audio, Table ----------
  await chapter('Files tabs', async () => {
    await keys('g', ',')
    if ((await page()) !== 'media') await side('Files')
    check('G , opens Files', (await page()) === 'media', await said())
    // The top page is its folders: a kind is opened by its folder, and inside one, by its chip.
    for (const [label, kind] of [['Documents', 'document'], ['Audio', 'audio'], ['Pictures', 'picture']]) {
      const inside = h.locator('[data-media-kinds] button', { hasText: /^All/ }).first()
      if (await inside.count()) { await inside.click(); await wait(700) }
      const folder = h.locator(`[data-pile="${kind}"]`).first()
      if (!(await folder.count())) { check(`Files › ${label}: offered when the book has some`, true, 'not held'); continue }
      const n = Number(await folder.getAttribute('data-count'))
      await folder.click(); await wait(900)
      const shown = await h.$$eval('[data-media-grid] [data-media]', (all) => all.filter((el) => el.getClientRects().length).map((one) => one.getAttribute('data-media')))
      check(`Files › ${label} shows only ${label.toLowerCase()}`, shown.length >= 1 && (label !== 'Audio' || shown.every((one) => one === 'audio')), [...new Set(shown)].join(','))
      if (label !== 'Pictures') check(`Files › ${label}: its folder's number is what is shown`, n === shown.length, `${n} vs ${shown.length}`)
      reached.add(`files:${label}`)
    }
    const pictures = Number((await h.locator('[data-media-kinds] button', { hasText: /^Pictures/ }).first().innerText()).replace(/[^0-9]/g, '')) || null
    check('Display offers "Table" for Files', await display('Table'))
    const tableRows = await h.locator('[data-page="media"] [data-table-row]').count()
    // Sort by: two orders named so a person can tell them apart ("Newest" beside a bare "Recent" did not say how, 13 Dec).
    await h.keyboard.press('f'); await wait(700)
    const sortWords = (await h.locator('[data-slot="popover-content"], [data-slot="sheet-content"]').filter({ hasText: 'Sort' }).last().innerText().catch(() => '')).split('\n').map((one) => one.trim())
    await h.keyboard.press('Escape'); await wait(400)
    check('Files\' Sort by never offers "Newest" beside a bare "Recent"', sortWords.includes('Newest') && !sortWords.includes('Recent'), sortWords.slice(0, 12).join(' | '))
    await footClear('Files › Table')
    check('Files › Table lists the files as rows', tableRows > 0, await said())
    check('the Table holds as many as the tab says', pictures === null || tableRows === pictures || (await count()) === pictures, `${tableRows} rows, ${await count()} counted, chip ${pictures}`)
    await h.keyboard.press('Escape'); await wait(300)
    await display('Grid').then((ok) => ok || display('Pictures'))
    reached.add('files:table')
  })

  // ---------- 15. An EPUB in the reader ----------
  await chapter('EPUB', async () => {
    const books = await h.evaluate(() => window.api.haligtree('media:list').then((all) => all.filter((one) => /\.epub$/i.test(one.src ?? '')).map((one) => (one.title || one.name || one.uses?.[0]?.title || '').replace(/\.epub$/i, '')))).catch(() => [])
    const title = books.find(Boolean)
    check('the sandbox holds an EPUB', !!title, JSON.stringify(books).slice(0, 200))
    if (!title) return
    // The book's own row, under its kind, as a person picks it: a note of the same name (the example book's
    // "Pride and Prejudice, chapter 34") comes first, notes before files.
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type(String(title).split(/[:(]/)[0].trim().slice(0, 30), { delay: 20 }); await wait(900)
    const bookRow = h.locator('[role=dialog][aria-label=Search] button[data-row]:has([data-pdf-peek])').first()
    if (await bookRow.count()) await bookRow.click()
    else await h.keyboard.press('Enter')
    await wait(1200)
    const up = await waitFor(async () => (await page()) === 'pdf', 6000)
    check('⌘K and the book\'s name opens it in the reader', up, await said())
    // The book's words are drawn inside the reader's own closed frame (foliate-view), out of a probe's reach: what shows
    // they are there is the reader ready, its page counted from the words, and the time left in the chapter said.
    const words = await waitFor(() => h.evaluate(() => !!document.querySelector('[data-epub-reader][data-ready] [data-epub-page]') && /min left/.test(document.querySelector('[data-epub-reader]')?.textContent ?? '')), 10000)
    check('the EPUB shows its words', words, await said())
    reached.add('epub')
  })

  // ---------- 16. "Open anything here" ----------
  await chapter('Open anything here', async () => {
    await side('Inbox')
    // ⌘K's "Open something here" is gone (the owner, 18 Dec: it opened a search for what to open, which is ⌘K itself);
    // the page that asks what to open comes with a new pane, ⌥⌘\\ (⌘\\ shows the page in front again).
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Open something here', { delay: 20 }); await wait(900)
    const offered = (await h.locator('[role=dialog][aria-label=Search] [data-action-label]').allInnerTexts().catch(() => [])).filter((one) => /^\s*Open something here\b/.test(one))
    await h.keyboard.press('Escape'); await wait(400)
    check('⌘K no longer offers "Open something here"', offered.length === 0, offered.join(' | '))
    await h.keyboard.press('Alt+Meta+Backslash'); await wait(900)
    const up = await waitFor(async () => !!(await h.locator('[data-pane-picker]').count()), 4000)
    check('⌥⌘\\ opens a pane that asks what to open', up, await said())
    await h.keyboard.type('Gems', { delay: 30 }); await wait(900)
    await h.keyboard.press('Enter'); await wait(1400)
    // In the new pane, right of the Inbox, which keeps its own (page() reads the first pane).
    check('typing a place and ↵ opens it in the pane', await waitFor(async () => (await h.locator('[data-page="nuggets"]').count()) > 0, 3000), await said())
    reached.add('pick')
    // Back to one pane, as the walk found it: the split was this chapter's own.
    await cmdk('End the split', 'End the split')
  })

  // ---------- 17. A first-timer who clicks the wrong thing ----------
  await chapter('First-timer slips', async () => {
    // Opens Tidy and presses Esc at once; opens Display and clicks outside; double-clicks a chip. (Its stray ⌘Z is the
    // walk's first step: here the last thing done was the split just ended, and ⌘Z rightly took that back.)
    await side('Gems')
    const before = await count()
    const chip = h.locator('[data-page="nuggets"] [data-filter-chips] button[aria-pressed]', { hasText: /^Quote/ }).first()
    await chip.dblclick(); await wait(900)
    check('Gems\' "Quote" chip double-clicked is back off, every gem listed', (await count()) === before && (await chip.getAttribute('aria-pressed')) !== 'true', `${await count()} vs ${before}`)
    await h.keyboard.press('f'); await wait(500)
    // Outside it, on the empty left of the page's top line, not on a row (a row clicked opens its gem beside the list).
    const top = await h.locator('[data-page="nuggets"]').first().boundingBox()
    await h.mouse.click((top?.x ?? 300) + 40, (top?.y ?? 40) + 14); await wait(600)
    check('a click outside Display closes it', !(await h.locator('[data-slot="popover-content"]').isVisible().catch(() => false)))
    // A first-timer clicks a gem open and types at the start of its long name: the spelling offer that comes on a pause
    // sits where it covers no words (it lay on the name's next line, "GAW ⇥" over "hobgoblin", 13 Dec). Spellcheck is
    // off in every book since 17 Dec (the owner); this person has turned it on in Settings, and off again after.
    await c.v('settings:set', { spellcheck: true }); await wait(400)
    await side('Gems')
    const gem = h.locator('[data-page="nuggets"] [data-id]', { hasText: /A foolish consistency/ }).first()
    if (await gem.count()) {
      await gem.click(); await wait(1500)
      const title = h.locator('[data-pane-front] .ProseMirror > :first-child, .ProseMirror > :first-child').filter({ hasText: /A foolish consistency/ }).first()
      const box = await title.boundingBox()
      if (box) {
        await h.mouse.click(box.x + 2, box.y + box.height / 4); await wait(300)
        await h.keyboard.press('Meta+ArrowLeft'); await wait(150)
        // A slip of its own ("teh", then a space, the caret back at its end): typed against the name's first letter it
        // ran into it ("gwA"), a word the spellchecker need not flag; and "gw" is flagged with no fix to offer.
        await h.keyboard.type('teh ', { delay: 60 }); await h.keyboard.press('ArrowLeft'); await wait(2600)
        const over = await h.evaluate(() => {
          const pill = document.querySelector('[data-spell-hint]')?.getBoundingClientRect()
          if (!pill) return null
          const hits = []
          for (const page of document.querySelectorAll('.ProseMirror')) {
            const all = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
            for (let node = all.nextNode(); node; node = all.nextNode()) {
              const range = document.createRange(); range.selectNodeContents(node)
              if ([...range.getClientRects()].some((r) => r.width && r.right > pill.left + 1 && r.left < pill.right - 1 && r.bottom > pill.top + 1 && r.top < pill.bottom - 1)) hits.push(node.textContent.trim().slice(0, 30))
            }
          }
          return hits
        })
        check('the spelling offer on a gem\'s name covers none of its words', Array.isArray(over) && over.length === 0, over === null ? 'no offer came' : JSON.stringify(over))
        await h.keyboard.press('Delete'); for (let i = 0; i < 3; i++) await h.keyboard.press('Backspace'); await wait(600)
      }
      await h.keyboard.press('Escape'); await wait(600)
    }
    await c.v('settings:set', { spellcheck: false }); await wait(300)
    await keys('g', 'w')
    // Come from an open gem, whose thought bar is still drawn while the page changes: the Feed's switch stands at its own
    // page's foot, never over the bar that has gone (60px up with nothing under it, 22 Dec).
    const lift = await h.evaluate(() => {
      const pill = [...document.querySelectorAll('[data-float-switch]')].find((one) => one.checkVisibility() && one.querySelector('[data-chips="feed"], [data-tab-chips="feed"], [role="tablist"]'))
      const pane = [...document.querySelectorAll('[data-pane]')].find((one) => one.getClientRects().length)
      return pill && pane ? Math.round(pane.getBoundingClientRect().bottom - pill.getBoundingClientRect().bottom) : null
    })
    check('the Feed opened from a gem has its switch at the foot of its page', lift !== null && Math.abs(lift - 20) <= 2, `${lift}px over the foot`)
    await tab('feed', 'liked')
    const liked = await h.locator('[data-liked-row]').count()
    if (liked) {
      await h.locator('[data-liked-row] [data-feed-reaction="like"]').first().click(); await wait(900)
      check('unliking takes it out of Liked', (await h.locator('[data-liked-row]').count()) === liked - 1)
      const undo = h.locator('[data-toast] button', { hasText: /^Undo/ }).first()
      if (await undo.count()) { await undo.click(); await wait(900) }
      check('Undo puts it back', (await h.locator('[data-liked-row]').count()) === liked)
    }
  })

  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
  console.log(`NOTE  reached ${reached.size}: ${[...reached].join(', ')}`)
} catch (error) {
  check('ran to the end', false, error.message)
} finally {
  await c.close()
  done()
}
