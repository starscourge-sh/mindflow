// Reading and keeping, walked by someone "interested in too many things" catching up on a pile, then the same pages
// again as a first-timer who clicks the wrong thing. One long run on the sandbox book, every step through the screen:
// the sidebar, G and a letter, ⌘K, a button, a right-click, a key. Nothing is set up behind the app's back; the app's
// own lists are only read to check what the screen says (how many, which kind).
//
// The pages and tabs it reaches, and what it does on each (the inventory's "Reading and keeping" share):
//   the Terms and Check backs pages (from "What Haligtree can do" › "Try it": the other four kind pages, Notes, Tasks,
//   Quotes and Links, have no way in at all, and the Inbox has no kind chips) · Inbox as tiles (Display › Small grid) · Tidy and Decide passes · Sort out the Inbox ·
//   Read through (a row's "Read") · a note over the page · the Queue and its reader · Feed › Reading, Liked ·
//   Questions › Answered, Looked up, Words · Gems as a grid · Sources as a grid · Tags list · Map · What's new ·
//   Writing › a folder's Notes and Questions tabs · Files › Documents, Audio, Table · an EPUB in the reader ·
//   "Open anything here".
//   qa/run-one.sh out-x keep-walk
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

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
// A chapter fails alone: what it did not reach is said, and the walk goes on to the next.
const chapter = async (name, run) => {
  try { await run() } catch (error) { check(`${name}: ran to the end`, false, `${error.message.split('\n')[0]} | ${await said().catch(() => '')}`) }
  for (let i = 0; i < 3 && (await anyDialog()).length; i++) { await h.keyboard.press('Escape'); await wait(300) }
}
const display = async (name) => {
  await h.keyboard.press('f'); await wait(700)
  const panel = h.locator('[data-slot="popover-content"], [data-slot="sheet-content"]').filter({ hasText: 'View as' }).last()
  const open = (await panel.count()) > 0
  const pick = panel.locator('button, [role="radio"], [role="menuitemradio"]').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first()
  const there = open && (await pick.count()) > 0
  if (there) { await pick.click(); await wait(900) }
  await h.keyboard.press('Escape'); await wait(400)
  return there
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
  // ---------- 2. The kind pages that still have a way in: "What Haligtree can do" › Show me ----------
  await chapter('Terms and Check backs pages', async () => {
    for (const [power, view, label, group] of [['glossary', 'kind:word', 'Terms', 'Remembering'], ['checkback', 'kind:checkback', 'Check backs', 'Tasks and time']]) {
      await cmdk('What Haligtree can do')
      await wait(600)
      check(`⌘K opens "What Haligtree can do"`, (await page()) === 'powers', await said())
      await h.locator(`[data-page="powers"] [data-sections] button[data-section="${group}"]`).first().click(); await wait(900)
      const card = h.locator(`[data-power="${power}"]`).first()
      await card.scrollIntoViewIfNeeded().catch(() => {})
      await card.locator('button[aria-label="Try it"]').first().click()
      await wait(1600)
      check(`"Try it" on ${label} opens its page`, (await page()) === view, await said())
      const ids = await rows()
      const kinds = await h.evaluate((ids) => window.api.captures.list().then((list) => ids.map((id) => list.find((one) => one.id === id)?.kind)), ids)
      check(`the ${label} page lists only ${label.toLowerCase()}`, ids.length > 0 && kinds.every((one) => one === view.slice(5)), `${ids.length}: ${[...new Set(kinds)].join(',')}`)
      await h.keyboard.press('Escape'); await wait(500)
      reached.add(view)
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
    await display('List')
    const back = await h.evaluate(() => {
      const tops = [...document.querySelectorAll('[data-page="inbox"] [data-id]')].filter((el) => el.getClientRects().length).slice(0, 6).map((el) => Math.round(el.getBoundingClientRect().top))
      return tops.length > 1 && new Set(tops).size === tops.length
    })
    check('List puts it back to one row each', back)
    reached.add('inbox:tiles')
  })

  // ---------- 4. Tidy and Decide ----------
  await chapter('Tidy and Decide', async () => {
    for (const [words, label, aria] of [['Tidy captures', 'Tidy captures', 'Tidy'], ['Decide what to keep', 'Decide what to keep', 'Deciding']]) {
      const found = await cmdk(words, label)
      check(`⌘K has "${label}"`, found)
      if (!found) continue
      const up = await waitFor(async () => (await anyDialog()).includes(aria), 4000)
      if (!up) { check(`"${label}" opens its pass or says why not`, (await h.locator('[data-sonner-toast]').count()) > 0, await said()); continue }
      const progress = await h.locator('[data-pass-progress]').innerText().catch(() => '')
      const m = progress.match(/^(\d+)\s*of\s*(\d+)/)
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

  // ---------- 5. Sort out the Inbox ----------
  await chapter('Sort out the Inbox', async () => {
    const found = await cmdk('Sort out the Inbox', 'Sort out the Inbox')
    check('⌘K has "Sort out the Inbox"', found)
    const up = await waitFor(() => h.locator('[data-sort-out="inbox"]').isVisible(), 4000)
    check('it opens "Sort this out: your Inbox"', up, await said())
    if (up) {
      const lines = await h.locator('[data-sort-out="inbox"] [data-sort-row]').count()
      check('it lists the Inbox, a line a capture', lines > 0, lines)
      check('it has its gentle timer', (await h.locator('[data-sort-out="inbox"] [data-sort-timer]').count()) === 1)
      await h.keyboard.press('Escape'); await wait(600)
      check('Esc closes it, nothing moved', !(await h.locator('[data-sort-out="inbox"]').isVisible().catch(() => false)))
    }
    reached.add('sort-out')
  })

  // ---------- 6. Read through: a row's "Read" ----------
  await chapter('Read through', async () => {
    await side('Inbox')
    const note = h.locator('[data-page="inbox"] [data-id]').first()
    check('a row\'s right-click has "Open in…" › "Read"', await openIn(note, 'Read'))
    check('"Read" opens the reader over the window', (await anyDialog()).includes('Reading'), await anyDialog())
    await h.keyboard.press('Escape'); await wait(700)
    check('Esc leaves the reader, the Inbox where it was', !(await anyDialog()).includes('Reading') && (await page()) === 'inbox')
    reached.add('read-through')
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
    reached.add('over-page')
  })

  // ---------- 8. The Queue and its reader ----------
  await chapter('Queue reader', async () => {
    await keys('g', 'b')
    check('G B opens the Queue', (await page()) === 'queue', await said())
    const queued = await h.locator('[data-queue-row]').count()
    const start = h.locator('[data-page="queue"] button', { hasText: 'Start reading' }).first()
    if (!queued) {
      check('an empty Queue says how to fill it', (await h.locator('[data-queue-empty]').count()) === 1, await said())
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
    // Like one post in Notes, so Liked has it.
    const like = h.locator('[data-feed-post] [data-feed-reaction="like"]').first()
    await like.scrollIntoViewIfNeeded().catch(() => {})
    await like.click(); await wait(800)
    check('the heart on a post fills in', (await like.getAttribute('aria-pressed')) === 'true')
    await tab('feed', 'reading')
    check('Feed › Reading is on', await chipOn('feed', 'reading'))
    const pages = await h.locator('[data-reading-row]').count()
    const said1 = await h.locator('[data-reading-count]').innerText().catch(() => '')
    check('Reading lists pages to read, or says how to get one', pages > 0 || (await h.locator('[data-reading-empty], [data-reading-none]').count()) > 0, said1)
    if (pages) {
      await h.locator('[data-reading-row]').first().click(); await wait(1200)
      check('a page in Reading opens to read', (await h.locator('[data-reading-actions]').count()) > 0 || (await anyDialog()).length > 0, await said())
      await h.keyboard.press('Escape'); await wait(700)
    }
    reached.add('feed:reading')
    await tab('feed', 'liked')
    check('Feed › Liked is on', await chipOn('feed', 'liked'))
    const liked = await h.locator('[data-liked-row]').count()
    const holds = await h.locator('[data-liked-holds]').innerText().catch(() => '')
    check('the post just liked is in Liked', liked >= 1, `${liked} rows, "${holds}"`)
    const n = Number((holds.match(/on (\d+)/) ?? [])[1] ?? NaN)
    check('Liked\'s line counts the posts it lists', !liked || n === liked || (await h.locator('[data-liked-foot="more"]').count()) > 0, `"${holds}" vs ${liked} rows`)
    reached.add('feed:liked')
  })

  // ---------- 10. Questions › Answered, Looked up, Words ----------
  await chapter('Questions tabs', async () => {
    await keys('g', 'h')
    check('G H opens Questions', (await page()) === 'questions', await said())
    for (const [value, label] of [['answered', 'Answered'], ['looked', 'Looked up'], ['words', 'Words']]) {
      await tab('questions', value)
      check(`Questions › ${label} is on`, await chipOn('questions', value), await said())
      const ids = await rows()
      const empty = await h.evaluate(() => (document.querySelector('[data-page]')?.textContent ?? '').match(/Nothing|No [a-z]+ yet|none yet/i)?.[0] ?? '')
      check(`Questions › ${label} lists rows or says what to do`, ids.length > 0 || !!empty, await said())
      const n = await count()
      check(`Questions › ${label}: the count matches the rows`, n === null || ids.length === 0 || n >= ids.length, `${n} vs ${ids.length}`)
      reached.add(`questions:${value}`)
    }
    // ⌘Z after nothing changes nothing, and Esc leaves you on the page.
    await h.keyboard.press('Escape'); await wait(400)
    check('Esc on a list stays on Questions', (await page()) === 'questions' || (await page()) === 'lookups')
  })

  // ---------- 11. Gems as a grid, Sources as a grid ----------
  await chapter('Gems and Sources as grids', async () => {
    await side('Gems')
    const listed = await count()
    check('Display offers "Grid" for Gems', await display('Grid'))
    const grid = await h.evaluate(() => {
      const tops = [...document.querySelectorAll('[data-page="nuggets"] [data-id]')].filter((el) => el.getClientRects().length).slice(0, 8).map((el) => Math.round(el.getBoundingClientRect().top))
      return tops.length > 1 && new Set(tops).size < tops.length
    })
    check('Gems › Grid lays gems out as cards, several to a row', grid, await said())
    check('the grid\'s count is the list\'s', (await count()) === listed, `${await count()} vs ${listed}`)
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
    check('Sources\' count is the same as a grid', (await count()) === sourceCount, `${await count()} vs ${sourceCount}`)
    await display('List')
    reached.add('sources:grid')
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
    reached.add('tags')
  })

  await chapter('Map', async () => {
    await keys('g', 'x')
    check('G X opens the Map', (await page()) === 'map', await said())
    const drawn = await waitFor(() => h.evaluate(() => !!document.querySelector('[data-page="map"] canvas, [data-page="map"] svg circle')), 8000)
    check('the Map draws your notes', drawn, await said())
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
    check("⌘K \"What's new\" opens it", found && (await page()) === 'whatsnew', await said())
    const releases = await h.locator('[data-release-page]').count()
    check("What's new lists the releases, each dated", releases > 0 && (await h.locator('[data-release-page][data-day]').count()) === releases, releases)
    const months = h.locator('[data-month]:not([disabled])')
    if ((await months.count()) > 1) {
      await months.nth(1).click(); await wait(900)
      check('a month on the side scrolls to it', (await months.nth(1).getAttribute('aria-current')) === 'true')
    }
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
      const to = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Keep in folder/ }).first()
      if (!(await to.count())) { const menu = await h.locator('[role="menu"]').last().innerText().catch(() => ''); await h.keyboard.press('Escape'); return { id, moved: false, menu } }
      await to.click(); await wait(700)
      const target = h.locator(`[data-folder-picker] [data-folder-pick="${folder.id}"]`).first()
      if (!(await target.count())) { await h.keyboard.press('Escape'); return { id, moved: false, menu: 'no folder in the picker' } }
      await target.click(); await wait(1200)
      return { id, moved: true }
    }
    await side('Inbox')
    await h.locator('[data-page="inbox"] [data-filter-chips] button[aria-pressed]', { hasText: /^Note/ }).first().click().catch(() => {}); await wait(800)
    const note = await move('inbox')
    check('an Inbox note\'s right-click moves it into a folder', note.moved, note.menu)
    // A private note kept in a folder keeps its name blurred in the sidebar's fold, as in the Inbox it came from (its name
    // was plain there, and in the row's hover title, 13 Dec).
    const secret = await h.evaluate((id) => window.api.captures.list().then((all) => !!all.find((one) => one.id === id)?.private), note.id)
    if (secret) {
      const row = h.locator(`aside [data-side-thing="${note.id}"]`).first()
      await row.waitFor({ timeout: 4000 }).catch(() => {})
      check('a private note in a folder is blurred in the sidebar, its name not in a hover title', (await row.count()) === 1 && (await row.getAttribute('data-private')) !== null && !(await row.getAttribute('title')), `${await row.count()} rows, private=${await row.getAttribute('data-private').catch(() => 'none')}`)
    }
    await h.locator('[data-page="inbox"] [data-filter-chips] button[aria-pressed]', { hasText: /^Note/ }).first().click().catch(() => {}); await wait(500)
    await keys('g', 'h')
    const question = await move('questions', 'questions', 'open')
    check('a question\'s right-click moves it into a folder', question.moved, question.menu)
    // A click on a folder's row in the sidebar folds it; ⌘-click opens its page (side-folder-section.tsx).
    await h.locator(`aside [data-side-folder="${folder.id}"]`).first().click({ modifiers: ['Meta'] }); await wait(1500)
    check('⌘-click on the folder in the sidebar opens its page', (await page()) === 'folders', await said())
    for (const [value, id] of [['notes', note.id], ['questions', question.id]]) {
      const there = await h.locator(`[data-chips="folder-kinds"] [data-chip="${value}"]`).count()
      check(`the folder shows a ${value === 'notes' ? 'Notes' : 'Questions'} tab once it holds one`, there === 1, await h.$$eval('[data-chips="folder-kinds"] [data-chip]', (all) => all.map((one) => one.textContent).join(', ')).catch(() => 'no tabs'))
      if (!there) continue
      await tab('folder-kinds', value)
      check(`Writing › ${value}: the one moved in is listed`, (await rows()).includes(id), id)
      const chipCount = await h.locator(`[data-chips="folder-kinds"] [data-chip="${value}"] [data-chip-count]`).innerText().catch(() => '')
      check(`Writing › ${value}: the tab's count matches its rows`, !chipCount || Number(chipCount) === (await rows()).length, `${chipCount} vs ${(await rows()).length}`)
      reached.add(`writing:${value}`)
    }
    // ⌘Z puts the question back where it was.
    await h.keyboard.press('Meta+z'); await wait(1200)
  })

  // ---------- 14. Files: Documents, Audio, Table ----------
  await chapter('Files tabs', async () => {
    await keys('g', ',')
    if ((await page()) !== 'media') await side('Files')
    check('G , opens Files', (await page()) === 'media', await said())
    const chips = await h.$$eval('[data-media-kinds] button', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
    for (const label of ['Documents', 'Audio']) {
      const chip = h.locator('[data-media-kinds] button', { hasText: new RegExp(`^${label}`) }).first()
      if (!(await chip.count())) { check(`Files › ${label}: offered when the book has some`, true, `not held: ${chips.join(', ')}`); continue }
      await chip.click(); await wait(900)
      const shown = await h.$$eval('[data-media-grid] [data-media]', (all) => all.filter((el) => el.getClientRects().length).map((one) => one.getAttribute('data-media')))
      const want = label === 'Audio' ? ['audio'] : ['pdf', 'document', 'doc', 'file']
      check(`Files › ${label} shows only ${label.toLowerCase()}`, shown.length >= 1 && (label !== 'Audio' || shown.every((one) => one === 'audio')), [...new Set(shown)].join(','))
      const n = Number((await chip.innerText()).replace(/[^0-9]/g, '')) || null
      check(`Files › ${label}: its chip's number is what is shown`, n === null || n === shown.length, `${n} vs ${shown.length}`)
      reached.add(`files:${label}`)
    }
    await h.locator('[data-media-kinds] button', { hasText: /^Pictures/ }).first().click(); await wait(900)
    const pictures = Number((await h.locator('[data-media-kinds] button', { hasText: /^Pictures/ }).first().innerText()).replace(/[^0-9]/g, '')) || null
    check('Display offers "Table" for Files', await display('Table'))
    const tableRows = await h.locator('[data-page="media"] [data-table-row]').count()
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
    await cmdk(String(title).split(/[:(]/)[0].trim().slice(0, 30))
    const up = await waitFor(async () => (await page()) === 'pdf', 6000)
    check('⌘K and the book\'s name opens it in the reader', up, await said())
    const words = await waitFor(() => h.evaluate(() => {
      const frames = [...document.querySelectorAll('[data-page="pdf"] iframe')]
      const inFrame = frames.some((one) => { try { return (one.contentDocument?.body?.innerText ?? '').trim().length > 100 } catch { return false } })
      return inFrame || (document.querySelector('[data-page="pdf"]')?.textContent ?? '').length > 400
    }), 10000)
    check('the EPUB shows its words', words, await said())
    reached.add('epub')
  })

  // ---------- 16. "Open anything here" ----------
  await chapter('Open anything here', async () => {
    await side('Inbox')
    const found = await cmdk('Open something here', 'Open something here')
    check('⌘K has "Open something here"', found)
    const up = await waitFor(async () => (await page()) === 'pick', 4000)
    check('it opens "Open anything here" in the pane', up, await said())
    // Asked for over a page, Esc goes back to it: the foot says so too, never "close the tab" under a lead saying "goes back".
    const words = await h.locator('[data-pane-picker]').innerText().catch(() => '')
    check('over a page, the lead and the foot both say Esc goes back', /esc\s+goes back/i.test(words) && /go back/i.test(words) && !/close the tab/i.test(words), words.replace(/\s+/g, ' ').slice(-160))
    await h.keyboard.type('Gems', { delay: 30 }); await wait(900)
    await h.keyboard.press('Enter'); await wait(1400)
    check('typing a place and ↵ opens it in the pane', (await page()) === 'nuggets', await said())
    reached.add('pick')
  })

  // ---------- 17. A first-timer who clicks the wrong thing ----------
  await chapter('First-timer slips', async () => {
    // Opens Tidy and presses Esc at once; opens Display and clicks outside; double-clicks a chip; ⌘Z with nothing done.
    await side('Gems')
    const before = await count()
    const chip = h.locator('[data-page="nuggets"] [data-filter-chips] button[aria-pressed]', { hasText: /^Quote/ }).first()
    await chip.dblclick(); await wait(900)
    check('Gems\' "Quote" chip double-clicked is back off, every gem listed', (await count()) === before && (await chip.getAttribute('aria-pressed')) !== 'true', `${await count()} vs ${before}`)
    await h.keyboard.press('f'); await wait(500)
    await h.mouse.click(700, 500); await wait(600)
    check('a click outside Display closes it', !(await h.locator('[data-slot="popover-content"]').isVisible().catch(() => false)))
    await h.keyboard.press('Meta+z'); await wait(900)
    check('⌘Z with nothing to undo leaves Gems as it was', (await count()) === before && (await page()) === 'nuggets', `${await count()} vs ${before}`)
    await keys('g', 'w'); await tab('feed', 'liked')
    const liked = await h.locator('[data-liked-row]').count()
    if (liked) {
      await h.locator('[data-liked-row] [data-feed-reaction="like"]').first().click(); await wait(900)
      check('unliking takes it out of Liked', (await h.locator('[data-liked-row]').count()) === liked - 1)
      const undo = h.locator('[data-sonner-toast] button', { hasText: 'Undo' }).first()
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
