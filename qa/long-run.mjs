// The long run: one book, one person's first weeks, every feature used together (the owner, 12 Dec: "why not have a run
// that runs all the tests consecutively on the same book ... tests dont artificially set their data up, if they need a
// specific setup up they kina set it up as a human user would"; "the fear is that your tests run well because you rig
// the game and data before they begin").
//
// It starts on an EMPTY data folder (never the sandbox) and walks as one person would. Each chapter inherits the book
// and the settings the chapter before left. Everything is done through the screen: clicks, menus, Settings, typing,
// "/" commands, a synthetic paste (qa/pasteboard.mjs) and keys. Nothing is set straight into the database: no
// settings:set, item:save, notes:fields:set, editor setContent or any other write. The app's own state is READ to check.
//
// Seams that cannot go through the screen, and what stands in for them:
//   - The Mac's file picker: the file input's click hands back a PDF made here (as qa/pdf-reader.mjs does).
//   - The clipboard: a paste is a synthetic paste event carrying its data (qa/pasteboard.mjs); the Mac's is never touched.
//   - Picking a view to go to while the welcome or a menu holds the keys: none; the sidebar and the G keys are used.
//   - The iPhone, the microphone, the network (web pages, Anki's shared decks): not walked; no stand-in without them.
//   - Quitting: the app's own quit (app.quit in main), as ⌘Q does; the window's menu bar is the Mac's, out of reach.
//
// After EVERY step one shared look checks the same basics (`basics` below): no page or console errors; nothing drawn
// over the note's words (line numbers, the grip, margin notes, the contents rail); the editor still types and ⌘Z takes
// it back; no menu left open; one scroll bar at the right. A failed step is recorded and the run carries on.
//
// At the end of each chapter a copy of the data folder is kept in qa/local.noindex/long-run/<chapter>, and a picture
// goes to QA_SHOTS. QA_FROM=<chapter> starts from the copy the chapter before it left. QA_UNTIL=<chapter> stops after
// that chapter; with neither, the run stops at the first chapter boundary past LONG_RUN_BUDGET seconds (240) and
// says which QA_FROM to give next, so each part stays inside solo's limit.
//   qa/run-one.sh out-x long-run+empty                          the first part, from an empty folder
//   qa/run-one.sh out-x long-run+empty QA_FROM=tasks            from the copy the chapter before tasks left (the NOTE
//                                                               line "next part: QA_FROM=..." says where to go on)
// The whole walk took 300 s in one part on 12 Dec (SOLO_MAX=600 LONG_RUN_BUDGET=500); at the default budget it is two parts.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { paste } from './pasteboard.mjs'

process.env.QA_ARGS = ''
const HERE = dirname(fileURLToPath(import.meta.url))
const KEPT = join(HERE, 'local.noindex', 'long-run')
const CHAPTERS = ['first', 'writing', 'customising', 'together-looks', 'together-actions', 'organising', 'bringing', 'tasks', 'remembering', 'off-again', 'restart']
const FROM = process.env.QA_FROM ?? CHAPTERS[0]
const UNTIL = process.env.QA_UNTIL ?? null
const BUDGET = Number(process.env.LONG_RUN_BUDGET ?? 240) * 1000
const SHOTS = process.env.QA_SHOTS ?? join(HERE, 'local.noindex', 'shots', 'long-run')
mkdirSync(SHOTS, { recursive: true })
if (!CHAPTERS.includes(FROM)) throw new Error(`QA_FROM must be one of ${CHAPTERS.join(', ')}`)
const DATA = process.env.QA_DATA
if (!DATA) throw new Error('QA_DATA: an empty folder of its own (qa/run-one.sh out-x long-run+empty makes one)')
// A part after the first starts from the copy the chapter before it left.
if (FROM !== CHAPTERS[0]) {
  const before = join(KEPT, CHAPTERS[CHAPTERS.indexOf(FROM) - 1])
  if (!existsSync(before)) throw new Error(`No copy at ${before}: run the chapters before ${FROM} first`)
  rmSync(DATA, { recursive: true, force: true })
  cpSync(before, DATA, { recursive: true })
}

const { check, done } = checks()
const started = Date.now()
let c = await sandbox({ width: 1280, height: 860, seeded: false })
let h = c.h
// Every wait on the screen is bounded: a missing control fails its step in seconds, never thirty.
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
const v = (...args) => c.v(...args)
let chapterName = FROM
const fails = []

// ---- the shared look after every step ---------------------------------------------------------------------------------

/** The open note's own editor (never the box's, a list row's preview or a one-line field). */
const NOTE = '[data-open] .tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
let errorsSeen = 0

/** Everything drawn beside the open note's words, measured against the words' own left edge. */
const overlaps = () => h.evaluate((NOTE) => {
  const page = [...document.querySelectorAll(NOTE)].find((one) => one.getBoundingClientRect().width > 0)
  if (!page) return null
  const blocks = [...page.children].filter((one) => !one.classList.contains('ProseMirror-widget') && one.getBoundingClientRect().height > 0)
  if (!blocks.length) return null
  // Where the words start: the leftmost block's text (a list's marker stands left of it, as it should).
  const range = document.createRange()
  let words = Infinity
  for (const block of blocks.slice(0, 60)) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(), n = 0; node && n < 3; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue
      if (node.parentElement?.closest('[contenteditable="false"], .mf-margin-note, [data-margin-note]')) continue
      range.selectNodeContents(node)
      const r = range.getClientRects()[0]
      if (r && r.width > 0) { words = Math.min(words, r.left); n++ }
    }
  }
  if (!Number.isFinite(words)) return null
  const top = page.getBoundingClientRect().top
  const shown = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && r.width > 0 && r.height > 0 }
  const over = []
  const pane = page.closest('[data-open]') ?? document
  for (const one of pane.querySelectorAll('.mf-lines > *')) if (shown(one) && one.textContent.trim() && one.getBoundingClientRect().right > words + 1) over.push(`line number ${one.textContent.trim()} right ${Math.round(one.getBoundingClientRect().right)} > words ${Math.round(words)}`)
  for (const one of pane.querySelectorAll('.mf-margin-text')) if (shown(one) && one.getBoundingClientRect().right > words + 1) over.push(`margin note right ${Math.round(one.getBoundingClientRect().right)} > words ${Math.round(words)}`)
  const grip = document.querySelector('.tiptap-drag-handle')
  if (grip && shown(grip) && grip.getBoundingClientRect().right > words + 1 && grip.getBoundingClientRect().top >= top) over.push(`grip right ${Math.round(grip.getBoundingClientRect().right)} > words ${Math.round(words)}`)
  // The contents rail stands beside the words, never on them.
  const right = Math.max(...blocks.map((one) => one.getBoundingClientRect().right))
  for (const rail of document.querySelectorAll('.tiptap-toc-item, .mf-rail-track')) {
    if (!shown(rail) || page.contains(rail)) continue
    const r = rail.getBoundingClientRect()
    if (r.left < right - 1 && r.right > words + 1 && r.bottom > top) over.push(`contents ${Math.round(r.left)}-${Math.round(r.right)} over the words ${Math.round(words)}-${Math.round(right)}`)
  }
  return over
}, NOTE)

/** Menus, popovers and the "/" menu still open. */
const openMenus = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], .tiptap-slash-menu, [data-radix-popper-content-wrapper]')].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('role') ?? one.className.toString().slice(0, 30)))

/** Scroll bars standing at the right of the open note: every box that scrolls and draws a bar, there. */
const scrollBars = () => h.evaluate((NOTE) => {
  const page = [...document.querySelectorAll(NOTE)].find((one) => one.getBoundingClientRect().width > 0)
  const pane = page?.closest('[data-open]')
  if (!pane) return null
  const bars = []
  for (const one of [pane, ...pane.querySelectorAll('*')]) {
    const s = getComputedStyle(one)
    if (!/(auto|scroll)/.test(s.overflowY) || one.scrollHeight <= one.clientHeight + 2) continue
    if (s.scrollbarWidth === 'none') continue
    const r = one.getBoundingClientRect()
    if (r.height < 120 || r.width < 200) continue
    // A block that scrolls inside the note (a PDF's pages, a wide table) keeps its own bar where it stands: only bars
    // at the pane's right edge are the page's.
    if (Math.abs(r.right - pane.getBoundingClientRect().right) > 40) continue
    bars.push(`${one.className.toString().split(' ')[0] || one.tagName} ${Math.round(r.right)}`)
  }
  return bars
}, NOTE)

/** The open note still takes words, and ⌘Z takes them back, the note as it was. */
const stillTypes = async () => {
  const page = h.locator(NOTE).first()
  if (!(await page.count()) || !(await page.isVisible().catch(() => false))) return null
  const before = await page.evaluate((one) => JSON.stringify(one.editor?.getJSON()))
  const mode = await page.getAttribute('data-vim-mode').catch(() => null)
  // Past the editor's moment for grouping keys into one undo (500 ms), so ⌘Z takes back these words alone, never the
  // step's own typing with them.
  await wait(700)
  // The caret put where a person puts it: a click at the end of a plain line in sight.
  const spot = await page.evaluate((one) => {
    const lines = [...one.querySelectorAll(':scope > p')].filter((p) => p.textContent.trim() && !p.querySelector('a, [data-type], img') && p.getBoundingClientRect().top > 80 && p.getBoundingClientRect().bottom < innerHeight - 140)
    const p = lines.at(-1)
    if (!p) return null
    const range = document.createRange(); range.selectNodeContents(p)
    const r = [...range.getClientRects()].at(-1)
    return r && { x: r.right - 2, y: r.top + r.height / 2 }
  })
  if (spot) await h.mouse.click(spot.x, spot.y)
  else await page.evaluate((one) => one.editor?.commands.focus('end'))
  await wait(150)
  const nowMode = await page.getAttribute('data-vim-mode').catch(() => null)
  if (nowMode === 'normal') { await h.keyboard.press('A'); await wait(80) } else await h.keyboard.press('End')
  await h.keyboard.type('zq', { delay: 30 })
  await wait(150)
  const typed = await page.evaluate((one) => one.textContent.includes('zq'))
  if (nowMode === 'normal') { await h.keyboard.press('Escape'); await wait(80) }
  for (let i = 0; i < 3; i++) {
    if (nowMode === 'normal') await h.keyboard.press('u')
    else await h.keyboard.press('Meta+z')
    await wait(150)
    if ((await page.evaluate((one) => JSON.stringify(one.editor?.getJSON()))) === before) return { typed, undone: true }
  }
  return { typed, undone: false, now: (await page.evaluate((one) => one.textContent)).slice(-80) }
}

/** The basics, after a step: said as one line each, only when one breaks. */
const basics = async (step, { types = true } = {}) => {
  const said = []
  const errors = c.errors.slice(errorsSeen)
  errorsSeen = c.errors.length
  if (errors.length) said.push(`errors: ${errors.slice(0, 3).join(' / ')}`)
  const menus = await openMenus().catch(() => [])
  if (menus.length) said.push(`menu left open: ${menus.join(', ')}`)
  const over = await overlaps().catch((e) => [`could not measure: ${e.message.split('\n')[0]}`])
  if (over?.length) said.push(`drawn over the words: ${over.join('; ')}`)
  const bars = await scrollBars().catch(() => null)
  if (bars && bars.length > 1) said.push(`${bars.length} scroll bars: ${bars.join(', ')}`)
  if (types) {
    const typing = await stillTypes().catch((e) => ({ typed: false, undone: false, now: e.message.split('\n')[0] }))
    if (typing && !typing.typed) said.push(`the note took no words (${typing.now ?? ''})`)
    else if (typing && !typing.undone) said.push(`⌘Z did not take the words back (${typing.now ?? ''})`)
  }
  check(`${chapterName} › ${step}: the basics hold`, !said.length, said.join(' | '))
  if (said.length) fails.push(`${chapterName} › ${step}`)
}

/** One step a person takes: run, then the basics. A step that throws is a red line, and the run goes on. */
const step = async (name, run, opts = {}) => {
  try {
    await run()
  } catch (error) {
    check(`${chapterName} › ${name}: ran`, false, String(error?.message ?? error).split('\n').slice(0, 2).join(' / '))
    fails.push(`${chapterName} › ${name}`)
    await h.screenshot({ path: join(SHOTS, `err-${chapterName}-${name.replace(/\W+/g, '-').slice(0, 40)}.png`) }).catch(() => {})
    await h.keyboard.press('Escape').catch(() => {})
  }
  if (!opts.skip) await basics(name, opts)
}

/** A thing to check inside a step: a red line names the chapter. */
const see = (name, ok, detail = '') => check(`${chapterName} › ${name}`, ok, detail)

// ---- the person's verbs --------------------------------------------------------------------------------------------

const settle = (ms = 400) => wait(ms)
/** Keys pressed one after another, each let to settle, as a person presses them. */
const keys = async (...all) => { for (const one of all) { await h.keyboard.press(one); await wait(120) } }
/** Words typed at a person's pace, slow enough for the input rules. */
const write = async (text) => { await h.keyboard.type(text, { delay: 25 }); await wait(120) }
/** A G key pair ("G A" goes to Writing), from a page with nothing in focus. */
const goKeys = async (letter) => {
  await h.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
  await h.keyboard.press('Escape')
  await h.keyboard.press('g'); await h.keyboard.press(letter); await settle(900)
}
/** The open note's words, as text. */
const noteText = () => h.locator(NOTE).first().evaluate((one) => one.textContent).catch(() => '')
/** The open note's blocks, by type, read from its editor. */
const noteJSON = () => h.locator(NOTE).first().evaluate((one) => one.editor.getJSON()).catch(() => null)
/** The caret at the end of the open note, on a new line. */
const toEnd = async () => {
  const page = h.locator(NOTE).first()
  await page.click({ position: { x: 30, y: 10 } }).catch(() => {})
  if ((await page.getAttribute('data-vim-mode').catch(() => null)) === 'normal') await keys('i')
  await keys('Meta+ArrowDown')
}
/** A "/" command typed on an empty line: its name, ↵. */
const slash = async (name) => {
  await write('/' + name)
  await settle(350)
  await keys('Enter')
  await settle(350)
}
/** A row of the note's "…" menu, through its nests ("Look", "Margin"). */
const noteMenu = async (...path) => {
  await h.locator('[data-note-head] button[aria-label="More"]').first().click()
  await settle(400)
  for (const [i, label] of path.entries()) {
    const row = h.locator(`[data-menu-line="${label}"]`).last()
    if (i < path.length - 1) { await row.hover(); await settle(400) } else await row.click()
  }
  await settle(600)
  // Rows that keep the menu open (radio, checkbox): put away as a person does.
  if ((await openMenus()).length) { await keys('Escape'); await settle(200) }
  if ((await openMenus()).length) { await keys('Escape'); await settle(200) }
}

/** The end of a chapter: a picture, and a copy of the book to start a later part from. */
const endChapter = async () => {
  await h.screenshot({ path: join(SHOTS, `${String(CHAPTERS.indexOf(chapterName) + 1).padStart(2, '0')}-${chapterName}.png`) }).catch(() => {})
  await settle(1200)
  const to = join(KEPT, chapterName)
  rmSync(to, { recursive: true, force: true })
  mkdirSync(KEPT, { recursive: true })
  cpSync(DATA, to, { recursive: true, filter: (from) => !/Singleton|\.lock$|LOCK$/.test(from) })
  console.log(`NOTE  ${chapterName}: kept in ${to}, ${Math.round((Date.now() - started) / 1000)}s in`)
}

// ---- the chapters ----------------------------------------------------------------------------------------------------

const chapters = {}

/** What is on the screen, in a line, for a red step's detail and for reading a run's log. */
const onScreen = () => h.evaluate(() => {
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight }
  const buttons = [...document.querySelectorAll('button, [role="menuitem"], [role="tab"], a')].filter(seen).map((one) => (one.getAttribute('aria-label') || one.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28)).filter(Boolean)
  return { url: location.search, open: [...document.querySelectorAll('[data-open]')].map((one) => one.getAttribute('data-open')), editors: document.querySelectorAll('.tiptap').length, buttons: [...new Set(buttons)].slice(0, 70).join(' | ') }
})

// 1. A first-timer: the welcome, a wrong click or two, their first note.
// Features: the welcome (Why, You, Ready, “Skip the welcome”, “Open my book”), Writing's “New page”, typing a title.
chapters.first = async () => {
  const welcome = () => h.evaluate(() => (document.querySelector('[role="dialog"][aria-modal]')?.innerText ?? '').replace(/\s+/g, ' '))
  const chapter = () => h.evaluate(() => (document.querySelector('.mf-welcome footer .sr-only')?.textContent ?? '').replace(/^Chapter \d+ of \d+: /, ''))
  await step('the welcome opens on a new book', async () => {
    await h.waitForSelector('[data-intro], .mf-welcome', { timeout: 30000 })
    // A click on the open page while the intro plays: nothing breaks, nothing is skipped.
    await h.mouse.click(640, 300); await settle(600)
    see('a stray click keeps the welcome up', await h.locator('.mf-welcome').count() === 1)
    await keys('Enter')
    await h.waitForSelector('[data-thesis="line"]', { timeout: 10000 })
    await keys('x'); await settle(600)
    see('a stray letter keeps the welcome up', await h.locator('.mf-welcome').count() === 1, await chapter())
  }, { types: false })
  await step('Esc, then staying', async () => {
    await keys('Escape'); await settle(500)
    if (await h.locator('[data-leave-ask]').isVisible().catch(() => false)) { await keys('Escape'); await settle(500) }
    see('Esc twice keeps the welcome up', await h.locator('.mf-welcome').count() === 1)
  }, { types: false })
  await step('a first thought on You', async () => {
    for (let i = 0; i < 6 && (await chapter()) !== 'You'; i++) { await h.locator('[role="dialog"]').first().focus().catch(() => {}); await keys('ArrowRight'); await settle(900) }
    const mind = h.locator('[role="dialog"] input[placeholder^="A thought"]')
    await mind.click()
    await write('Ask Mum about the garden')
    await keys('Enter'); await settle(900)
    see('Enter keeps the first thought and goes on', /About you · 2 of 5/.test(await welcome()), (await welcome()).slice(0, 160))
  }, { types: false })
  await step('“Skip the welcome”, then “Open my book”', async () => {
    await h.locator('[data-skip]').first().click(); await settle(1200)
    see('“Skip the welcome” goes to Ready', (await chapter()) === 'Ready', await chapter())
    await h.getByRole('button', { name: 'Open my book' }).click()
    await h.waitForSelector('.mf-welcome', { state: 'detached', timeout: 15000 })
    await settle(2500)
    console.log('  after the welcome:', JSON.stringify(await onScreen()))
    // A first card offers a tour (“Skip”, “Next”): the first-timer has had enough of tours.
    const skip = h.getByRole('button', { name: /^Skip/ }).first()
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await settle(800) }
  }, { types: false })
  await step('the first note, from Writing', async () => {
    await goKeys('a')
    console.log('  Writing:', JSON.stringify(await onScreen()))
    await h.getByRole('button', { name: 'New page' }).first().click(); await settle(1500)
    console.log('  new page:', JSON.stringify(await onScreen()))
    await h.locator(NOTE).first().waitFor({ timeout: 8000 })
    await write('My first week')
    await keys('Enter')
    await write('Everything I mean to remember starts here.')
    await settle(800)
    see('the first note holds its title and line', /My first week/.test(await noteText()) && /starts here/.test(await noteText()), await noteText())
  })
}

/** A small orange picture, as a PNG's bytes: what a person copies from another app and pastes. */
const orangePng = () => {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(64, 0); head.writeUInt32BE(48, 4); head[8] = 8; head[9] = 2
  const rows = Buffer.concat(Array.from({ length: 48 }, (_, y) => Buffer.from([0, ...Array.from({ length: 64 }, (_, x) => [240 - x, 120 + y, 20]).flat()])))
  return [...Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])]
}
/** The open note's top-level blocks, by type, for the log and the checks. */
const blockTypes = async () => ((await noteJSON())?.content ?? []).map((one) => one.type)
/** Every block in the open note, however deep, by type. */
const allTypes = async () => { const out = []; const walk = (one) => { out.push(one.type); (one.content ?? []).forEach(walk) }; walk((await noteJSON()) ?? {}); return out }

// 2. Writing: a note with every kind of block, made by typing and "/", and a long one that scrolls.
// Features: "/" (Heading, Table, Callout), Markdown shortcuts as you type (# , - , [] , ```, > ), nesting with ⇥,
// pictures by paste, a long note's own scrolling and its contents rail (Contents style: Rail).
chapters.writing = async () => {
  await step('a second page, from the sidebar’s “Add a page to Writing”', async () => {
    await h.getByRole('button', { name: 'Add a page to Writing' }).first().click(); await settle(1500)
    await h.locator(NOTE).first().waitFor({ timeout: 8000 })
    await write('Field notes')
    await keys('Enter')
    see('a fresh page takes a title', /Field notes/.test(await noteText()), await noteText())
  })
  await step('headings, by “#” and by “/”', async () => {
    await toEnd()
    await write('## Birds')
    await keys('Enter')
    await write('Seen at the pond this morning.')
    await keys('Enter')
    await slash('Heading 3')
    await write('Herons')
    await keys('Enter')
    const types = await allTypes()
    see('“## ” and “/Heading 3” make headings', types.filter((one) => one === 'heading').length >= 2, JSON.stringify(await blockTypes()))
  })
  await step('nested bullets with ⇥', async () => {
    await toEnd()
    await write('- Grey heron')
    await keys('Enter', 'Tab')
    await write('stood still for ten minutes')
    await keys('Enter', 'Shift+Tab')
    await write('Little egret')
    await keys('Enter', 'Enter')
    const json = JSON.stringify(await noteJSON())
    see('a bullet under a bullet', /"bulletList".*"bulletList"/.test(json) && /ten minutes/.test(json), JSON.stringify(await blockTypes()))
  })
  await step('tasks with subtasks', async () => {
    await toEnd()
    await write('[] Buy a field guide')
    await keys('Enter', 'Tab')
    await write('check the library first')
    await keys('Enter', 'Shift+Tab')
    await write('Clean the binoculars')
    await keys('Enter', 'Enter')
    const json = JSON.stringify(await noteJSON())
    see('a checklist with a step under its task', /"taskList".*"taskList"/.test(json) && /library first/.test(json), JSON.stringify(await blockTypes()))
  })
  await step('code, by three backticks', async () => {
    await toEnd()
    await write('```')
    await keys('Enter')
    await write('count = len(birds)')
    await keys('Enter')
    await write('print(count)')
    await keys('Enter', 'Enter', 'Enter')
    console.log('  after code:', JSON.stringify(await blockTypes()))
    see('a code block holds the two lines', JSON.stringify(await noteJSON()).includes('print(count)') && (await blockTypes()).includes('codeBlock'), JSON.stringify(await blockTypes()))
  })
  await step('a quote', async () => {
    await toEnd()
    await write('> The heron is patience made visible.')
    await keys('Enter', 'Enter')
    see('“> ” makes a quote', (await blockTypes()).includes('blockquote'), JSON.stringify(await blockTypes()))
  })
  await step('a callout, by “/”', async () => {
    await toEnd()
    await slash('Callout')
    await write('Bring a flask next time.')
    console.log('  after callout:', JSON.stringify(await blockTypes()))
    see('“/Callout” makes a callout with the words in it', (await blockTypes()).includes('callout') && /flask/.test(await noteText()), JSON.stringify(await blockTypes()))
    await keys('Enter', 'Enter')
  })
  await step('a table, by “/”', async () => {
    await toEnd()
    await slash('Table')
    await write('Bird')
    await keys('Tab')
    await write('Count')
    await keys('Tab')
    await write('Heron')
    await keys('Tab')
    await write('2')
    console.log('  after table:', JSON.stringify(await blockTypes()))
    see('“/Table” makes a table the words go into', (await blockTypes()).includes('table') && /Heron/.test(await noteText()), JSON.stringify(await blockTypes()))
    await keys('Meta+ArrowDown')
  })
  await step('a picture, pasted', async () => {
    await toEnd()
    await paste(h, { files: [{ name: 'pond.png', type: 'image/png', bytes: orangePng() }] })
    await settle(1500)
    console.log('  after picture:', JSON.stringify(await blockTypes()))
    see('a pasted picture lands in the note', (await allTypes()).some((one) => /image/i.test(one)), JSON.stringify(await blockTypes()))
  })
  await step('a long note that scrolls: pasted, then the end reached', async () => {
    await toEnd()
    const lines = Array.from({ length: 70 }, (_, n) => (n % 10 === 0 ? `## Day ${n / 10 + 1}` : `Walked the long path past the reeds, line ${n}, counting what flew over and what stayed.`))
    await paste(h, lines.join('\n\n'))
    await settle(1500)
    const scroller = await h.locator(NOTE).first().evaluate((one) => { const box = one.closest('.haligtree-editor-content') ?? one.parentElement; return { top: box.scrollTop, height: box.scrollHeight, shown: box.clientHeight } })
    see('the long note runs past the window', scroller.height > scroller.shown * 2, JSON.stringify(scroller))
    console.log('  long:', JSON.stringify(await blockTypes()).slice(0, 300))
  })
}

/** Settings (⌘,), a row found by its words in “Search…”, its switch turned to `on`. */
const openSettings = async (search) => {
  await keys('Escape')
  // ⌘, is the Mac's own menu's key, out of a synthetic key's reach: ⌘K and “Settings”, as a person also does.
  await keys('Meta+k'); await settle(600)
  await write('Settings'); await settle(900)
  await keys('Enter'); await settle(1200)
  const field = h.getByPlaceholder('Search…').first()
  await field.click()
  await keys('Meta+a')
  await write(search)
  await settle(600)
}
const settingSwitch = async (search, title, on, label = null) => {
  await openSettings(search)
  const row = h.locator(`[data-setting-title="${title}"]`).first()
  const toggle = label ? row.getByRole('switch', { name: label }) : row.getByRole('switch').first()
  const was = (await toggle.getAttribute('aria-checked')) === 'true'
  if (was !== on) await toggle.click()
  await settle(500)
  return (await toggle.getAttribute('aria-checked')) === 'true'
}
/** A row of the sidebar, by its words, clicked. */
const sideRow = (name) => h.getByRole('button', { name, exact: true }).or(h.getByRole('link', { name, exact: true })).or(h.locator('button:visible, a:visible, [role="treeitem"]:visible, [role="link"]:visible').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) })).locator('visible=true').first()
/** A note opened by its name from the sidebar's Writing, as a person with the mouse does. */
const openNote = async (name) => {
  await keys('Escape')
  await sideRow(name).click(); await settle(1500)
  await h.locator(NOTE).first().waitFor({ timeout: 8000 })
  return (await noteText()).includes(name)
}
/** What the note's pane wears now, from its own marks. */
const looks = () => h.evaluate(() => {
  const pane = document.querySelector('[data-open]:has(.tiptap)')
  return { margin: !!pane?.hasAttribute('data-look-margin'), furniture: !!pane?.hasAttribute('data-look-furniture'), theme: localStorage.getItem('theme'), numbers: [...document.querySelectorAll('[data-open] .mf-lines > *')].filter((one) => one.getBoundingClientRect().width > 0 && getComputedStyle(one).visibility !== 'hidden' && one.textContent.trim()).length, vim: document.querySelector('[data-open] .tiptap[data-vim-mode]')?.getAttribute('data-vim-mode') ?? null }
})
/** A few lines written at the end of the open note, Vim or not, and seen there. */
const writeMore = async (lines) => {
  await toEnd()
  await keys('Enter')
  for (const [i, line] of lines.entries()) { if (i) await keys('Enter'); await write(line) }
  if ((await h.locator(NOTE).first().getAttribute('data-vim-mode').catch(() => null)) === 'insert') await keys('Escape')
  await settle(500)
  const text = await noteText()
  return lines.every((line) => text.includes(line))
}

// 3. Customising: Settings, then the note's own Look, then writing with all of it on.
// Features: Settings › Line numbers and “Relative”, “Vim keys”, Theme (Dark); a note's "…" › Look › Margin, Book
// furniture and “Contents always open”; Vim's insert and normal modes while writing.
chapters.customising = async () => {
  await step('Settings › Line numbers on, Relative', async () => {
    see('“Line numbers” turns on', await settingSwitch('line numbers', 'Line numbers', true))
    see('“Relative” turns on', await settingSwitch('line numbers', 'Relative', true, 'Relative'))
  }, { types: false })
  await step('Settings › Vim keys on', async () => {
    see('“Vim keys” turns on', await settingSwitch('vim', 'Vim keys', true))
  }, { types: false })
  await step('Settings › Theme: Dark', async () => {
    await openSettings('theme')
    await h.locator('[data-theme-tile="dark"]').first().click(); await settle(1200)
    see('the book wears Dark', (await looks()).theme === 'dark', JSON.stringify(await looks()))
  }, { types: false })
  await step('back to the long note, numbers and Vim on', async () => {
    see('⌘P finds “Field notes”, the long one', (await openNote('Field notes')) && (await blockTypes()).length > 30, JSON.stringify(await blockTypes()).slice(0, 120))
    const now = await looks()
    see('its lines are numbered', now.numbers > 3, JSON.stringify(now))
    see('Vim is on in it', !!now.vim, JSON.stringify(now))
  })
  await step('Look › Margin', async () => {
    await noteMenu('Look', 'Margin')
    see('the margin is drawn', (await looks()).margin, JSON.stringify(await looks()))
  })
  await step('Look › Book furniture', async () => {
    await noteMenu('Look', 'Book furniture')
    see('the book furniture is on', (await looks()).furniture, JSON.stringify(await looks()))
  })
  await step('Look › Contents always open', async () => {
    await noteMenu('Look', 'Contents always open')
    const rail = await h.evaluate(() => ({ rows: [...document.querySelectorAll('.tiptap-toc-item')].filter((one) => one.getBoundingClientRect().width > 0).length, rail: [...document.querySelectorAll('[data-toc], .mf-rail-track')].filter((one) => one.getBoundingClientRect().height > 0).length }))
    see('the contents rail stands beside the long note', rail.rows > 3 || rail.rail > 0, JSON.stringify(rail))
  })
  await step('writing with all of it on', async () => {
    see('three more lines go in, Vim and all', await writeMore(['A kingfisher at noon.', 'It took a fish on the second dive.', 'Then gone, a blue line over the water.']), (await noteText()).slice(-160))
  })
}

// CHAPTER: looks together (from qa/together-looks.mjs)
chapters['together-looks'] = null

// CHAPTER: every action (from qa/together-actions.mjs)
chapters['together-actions'] = null

// 4. Organising: a folder, a tag, a move, a link and an embedded note.
// Features: Writing's “New folder”, “Keep in folder…” from the note's head, #tags as you type, [[ links, "/Embed a note".
chapters.organising = async () => {
  await step('a folder in Writing', async () => {
    await sideRow('Writing').click(); await settle(1200)
    await h.locator('[data-folder-head] [data-folders-new-page], [data-folders-new-page]').first().click(); await settle(900)
    await keys('Meta+a'); await write('Birding'); await keys('Enter'); await settle(900)
    const folders = await v('folders')
    see('“New folder”, named, is a folder', folders.some((one) => one.name === 'Birding'), JSON.stringify(folders.map((one) => one.name)))
  }, { types: false })
  await step('the long note kept in the folder', async () => {
    await openNote('Field notes')
    await h.locator('[data-note-head] button', { hasText: /^Writing/ }).first().click(); await settle(700)
    console.log('  its place menu:', JSON.stringify(await h.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [cmdk-input], input')].map((one) => one.textContent.trim() || one.getAttribute('placeholder')).filter(Boolean))))
    const keep = h.getByRole('menuitem', { name: /Keep in folder/ }).first()
    if (await keep.isVisible().catch(() => false)) { await keep.click(); await settle(700) }
    await write('Birding'); await settle(600)
    await keys('Enter'); await settle(1200)
    const kept = await v('folders:items', (await v('folders')).find((one) => one.name === 'Birding')?.id).catch(() => [])
    see('“Field notes” is in Birding', JSON.stringify(kept).includes('Field notes'), JSON.stringify(kept).slice(0, 200))
  })
  await step('a tag typed in the note', async () => {
    see('a line with a #tag goes in', await writeMore(['Seen again on Sunday #birds ']))
    await settle(800)
    const tags = await v('tags').catch(() => [])
    see('#birds is a tag of the book', JSON.stringify(tags).includes('birds'), JSON.stringify(tags).slice(0, 200))
  })
  await step('a link to the first note, by [[', async () => {
    await toEnd(); await keys('Enter')
    await write('See [[My first'); await settle(900)
    await keys('Enter'); await settle(600)
    if ((await h.locator(NOTE).first().getAttribute('data-vim-mode').catch(() => null)) === 'insert') await keys('Escape')
    const json = JSON.stringify(await noteJSON())
    see('“[[My first” and ↵ make a link to “My first week”', /My first week/.test(json) && !/\[\[My first/.test(json), json.slice(-300))
  })
  await step('“/Embed a note” by its name', async () => {
    await toEnd(); await keys('Enter')
    await slash('Embed a note')
    await write('My first week'); await settle(900)
    await keys('Enter'); await settle(1200)
    if ((await h.locator(NOTE).first().getAttribute('data-vim-mode').catch(() => null)) === 'insert') await keys('Escape')
    const types = await allTypes()
    see('the first note is embedded, its words shown', types.includes('noteEmbed') && /starts here/.test(await noteText()), JSON.stringify(types.slice(-6)))
  })
}

/** A short PDF of three pages, each saying which page it is: a book the person has on their Mac. */
const makePdf = async () => {
  const pdf = await PDFDocument.create()
  pdf.setTitle('A Year of Herons')
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  for (let n = 1; n <= 3; n++) {
    const page = pdf.addPage([400, 560])
    page.drawText(`Page ${n} of a year of herons`, { x: 40, y: 500, size: 18, font })
    page.drawText(`In month ${n} the heron keeps to the reeds.`, { x: 40, y: 460, size: 12, font })
  }
  return Buffer.from(await pdf.save())
}

// 5. Bringing things in: a PDF from the Mac, by "/PDF".
// Features: "/PDF" in a note, the PDF's pages in the note, search finding it by its title.
// Not walked: a web page and Anki's shared decks (they need the network; no stand-in here).
chapters.bringing = async () => {
  await step('a PDF from the Mac, by “/PDF”', async () => {
    const bytes = await makePdf()
    const file = join(dirname(DATA), `herons-${process.pid}.pdf`)
    writeFileSync(file, bytes)
    // The Mac's file picker, stood in for in both places it can be asked: the page's file input, and main's dialog.
    await h.evaluate(([bytes]) => {
      const file = new File([new Uint8Array(bytes)], 'herons.pdf', { type: 'application/pdf' })
      HTMLInputElement.prototype.click = function () {
        if (this.type !== 'file') return
        const data = new DataTransfer(); data.items.add(file)
        this.files = data.files
        this.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }, [[...bytes]])
    await c.electron.evaluate(({ dialog }, path) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] }) }, file)
    await openNote('My first week')
    await toEnd(); await keys('Enter')
    await slash('PDF')
    const shown = await h.locator(`${NOTE} .tiptap-attachment.is-pdf .pdf-page[data-page="1"] .textLayer span`).first().waitFor({ timeout: 15000 }).then(() => true, () => false)
    if ((await h.locator(NOTE).first().getAttribute('data-vim-mode').catch(() => null)) === 'insert') await keys('Escape')
    see('the PDF’s first page shows in the note, its words readable', shown, JSON.stringify(await blockTypes()))
    rmSync(file, { force: true })
  })
  await step('⌘K finds the PDF by its title', async () => {
    await keys('Escape')
    await keys('Meta+k'); await settle(600)
    await write('A Year of Herons'); await settle(1500)
    const rows = await h.evaluate(() => [...document.querySelectorAll('[data-drag-open^="pdf:"]')].map((one) => one.textContent.trim()))
    see('⌘K lists the PDF by its title', rows.some((one) => /Year of Herons/.test(one)), JSON.stringify(rows))
    await keys('Escape'); await settle(400)
  }, { types: false })
}

/** Every task of the book, read back to check (never to set). */
const tasks = () => v('tasks')
const taskBy = async (title) => (await tasks()).find((one) => one.title === title)
/** “Undo” on the notice the last action put up. */
const undoNotice = async () => { await h.getByRole('button', { name: 'Undo' }).first().click(); await settle(1200) }

// 6. Tasks: a task with subtasks, each subtask binned a different way and brought back, under its own task again.
// Features: Today's writing line (↵ the next, ⇥ a subtask), an open task's “Subtasks” (⌫ on an emptied line, its menu's
// “Delete”, its “Remove”), the Tasks list's right-click “Move to the Bin”, the notice's “Undo”, the Bin's “Restore”.
chapters.tasks = async () => {
  const kids = ['Pack the map', 'Charge the camera', 'Book the bus', 'Ask Sam to come']
  await step('a task and its subtasks, written out on Today', async () => {
    await sideRow('Tasks').click(); await settle(1200)
    // A new Today has no list yet, only “Add a task”: the plan is pasted in from a list kept elsewhere, as a list.
    await h.locator('form input[data-task-input]').first().click(); await settle(300)
    await paste(h, ['- Plan the spring walk', ...kids.map((kid) => `  - ${kid}`)].join('\n'))
    await settle(1800)
    await keys('Escape'); await settle(400)
    const parent = await taskBy('Plan the spring walk')
    const all = await tasks()
    const under = kids.map((kid) => all.find((one) => one.title === kid)?.stepOf === parent?.id)
    see('the task has its four subtasks under it', !!parent && under.every(Boolean), JSON.stringify({ parent: parent?.id, under, titles: all.map((one) => `${one.title}<${one.stepOf ?? ''}`) }))
  }, { types: false })
  const parentId = async () => (await taskBy('Plan the spring walk'))?.id
  const backUnder = async (kid, how) => {
    const one = await taskBy(kid)
    see(`${how}: “${kid}” is back, open, under its own task`, one?.status === 'open' && one?.stepOf === (await parentId()), JSON.stringify({ status: one?.status, stepOf: one?.stepOf, parent: await parentId() }))
  }
  await step('open the task', async () => {
    await h.locator('[data-task-row]', { hasText: 'Plan the spring walk' }).locator('[data-title]').first().click(); await settle(1200)
    see('its subtasks are listed in it', await h.locator('[data-subtasks] [data-subtask-row]').count() === 4, String(await h.locator('[data-subtasks] [data-subtask-row]').count()))
  }, { types: false })
  await step('⌫ on an emptied subtask, then Undo', async () => {
    const field = h.locator('[data-subtasks] [data-subtask-row]', { has: h.locator(`input[value="${kids[0]}"], textarea`) }).first().locator('input, textarea').first()
    await field.click(); await keys('Meta+a', 'Backspace', 'Backspace'); await settle(900)
    see('⌫ on the emptied line closes it', (await taskBy(kids[0]))?.status === 'dropped', JSON.stringify(await taskBy(kids[0])))
    await undoNotice()
    await backUnder(kids[0], '⌫ then Undo')
  }, { types: false })
  await step('the subtask’s menu, “Delete”, then Undo', async () => {
    await h.locator('[data-subtasks] [data-subtask-row]').nth(1).click({ button: 'right' }); await settle(500)
    await h.getByRole('menuitem', { name: /^Delete/ }).first().click(); await settle(900)
    see('“Delete” closes it', (await taskBy(kids[1]))?.status === 'dropped', JSON.stringify(await taskBy(kids[1])))
    await undoNotice()
    await backUnder(kids[1], '“Delete” then Undo')
  }, { types: false })
  await step('the subtask’s “Remove”, then Undo', async () => {
    const row = h.locator('[data-subtasks] [data-subtask-row]').nth(2)
    await row.hover(); await settle(300)
    await row.locator('button[aria-label^="Remove"]').first().click(); await settle(900)
    see('“Remove” closes it', (await taskBy(kids[2]))?.status === 'dropped', JSON.stringify(await taskBy(kids[2])))
    await undoNotice()
    await backUnder(kids[2], '“Remove” then Undo')
  }, { types: false })
  await step('in the Tasks list: right-click, “Move to the Bin”, then the Bin’s “Restore”', async () => {
    await sideRow('Tasks').click(); await settle(1200)
    const fold = h.locator(`[data-kids-fold="${await parentId()}"]`).first()
    if ((await fold.getAttribute('aria-expanded').catch(() => null)) !== 'true') { await fold.click(); await settle(700) }
    await h.locator('[data-task-row]', { hasText: kids[3] }).locator('[data-title]').first().click({ button: 'right' }); await settle(500)
    await h.getByRole('menuitem', { name: /Move to the Bin/ }).first().click(); await settle(1200)
    see('“Move to the Bin” closes it', (await taskBy(kids[3]))?.status === 'dropped', JSON.stringify(await taskBy(kids[3])))
    await h.getByRole('button', { name: 'Bin', exact: true }).first().click(); await settle(1200)
    await h.getByText(kids[3]).first().click({ button: 'right' }); await settle(500)
    await h.getByRole('menuitem', { name: /^Restore/ }).first().click(); await settle(1200)
    await backUnder(kids[3], 'Bin then “Restore”')
    await sideRow('Tasks').click(); await settle(1200)
    if ((await fold.getAttribute('aria-expanded').catch(() => null)) !== 'true') { await fold.click(); await settle(700) }
    const drawn = await h.locator(`[data-task-row][data-subtask-of="${await parentId()}"]`).count()
    see('Today draws all four under their task again', drawn === 4, String(drawn))
  }, { types: false })
}

// 7. Remembering: cards written as lines in a note, studied in Review.
// Features: “question :: answer” lines become cards, Review's “Study now”, Space to turn, a grade by key, ⌘Z.
chapters.remembering = async () => {
  await step('cards written in a note', async () => {
    await openNote('My first week')
    see('two card lines go in', await writeMore(['Which bird stands still for minutes? :: The grey heron', 'Which bird is a blue line over water? :: The kingfisher']))
    let cards = []
    for (let i = 0; i < 20 && cards.length < 2; i++) { await settle(500); cards = (await v('items', 'card')).filter((one) => /heron|kingfisher/i.test(JSON.stringify(one))) }
    see('each line is a card', cards.length === 2, String(cards.length))
  })
  await step('studied in Review', async () => {
    await sideRow('Review').click(); await settle(1200)
    await h.locator('[data-study-now]').first().click(); await settle(1200)
    const asked = () => h.locator('[data-review-sheet] h2').first().textContent().catch(() => '')
    see('Review asks one of the cards', /Which bird/.test(await asked()), await asked())
    const first = await asked()
    await keys('Space'); await settle(500)
    await keys('3'); await settle(1200)
    see('turned and graded, the next card comes', (await asked()) !== first, `${first} | ${await asked()}`)
    await keys('Meta+z'); await settle(1200)
    see('⌘Z brings the graded card back', (await asked()) === first, await asked())
    await keys('Space'); await settle(400); await keys('3'); await settle(1000)
    await keys('Space'); await settle(400); await keys('4'); await settle(1000)
    const log = await v('review:queue').catch(() => null)
    console.log('  queue after study:', JSON.stringify(log)?.slice(0, 200))
  }, { types: false })
}

// 8. Turning things off again, in another order than they went on, writing between each.
// Features: Look › Margin, Settings › Vim keys, Line numbers, Look › “Contents when pointed at”, Theme (Paper).
chapters['off-again'] = async () => {
  const between = async (words) => { await openNote('Field notes'); see(`“${words}” goes in`, await writeMore([words]), (await noteText()).slice(-120)) }
  await step('Look › Margin off', async () => {
    await openNote('Field notes')
    await noteMenu('Look', 'Margin')
    see('the margin is put away', !(await looks()).margin, JSON.stringify(await looks()))
    await between('Margin put away, still writing.')
  })
  await step('Vim keys off', async () => {
    see('“Vim keys” turns off', !(await settingSwitch('vim', 'Vim keys', false)))
    await between('Vim off now.')
    see('no Vim in the note', !(await looks()).vim, JSON.stringify(await looks()))
  })
  await step('Line numbers off', async () => {
    see('“Line numbers” turns off', !(await settingSwitch('line numbers', 'Line numbers', false)))
    await between('No numbers beside me.')
    see('no numbers beside the lines', (await looks()).numbers === 0, JSON.stringify(await looks()))
  })
  await step('Look › Contents when pointed at', async () => {
    await openNote('Field notes')
    await noteMenu('Look', 'Contents when pointed at')
    await between('The contents wait to be pointed at.')
  })
  await step('Theme back to Paper', async () => {
    await openSettings('theme')
    await h.locator('[data-theme-tile="paper"]').first().click(); await settle(1200)
    see('the book wears Paper', (await looks()).theme === 'paper', JSON.stringify(await looks()))
    await between('Back on paper.')
  })
}

// 9. Quit and start again on the same folder: everything written, every setting, every task's parent still there.
// Features: quitting (the app's own quit, as ⌘Q), starting again, the book as it was left.
chapters.restart = async () => {
  let before = null
  await step('quit', async () => {
    before = { tasks: (await tasks()).map((one) => [one.title, one.stepOf ?? null, one.status]) }
    const gone = new Promise((done) => c.electron.process().once('exit', done))
    await c.electron.evaluate(({ app }) => setTimeout(() => app.quit(), 100))
    const how = await Promise.race([gone.then(() => 'quit'), new Promise((done) => setTimeout(() => done('still running'), 15000))])
    see('the app quits', how === 'quit', how)
  }, { skip: true })
  c = await sandbox({ width: 1280, height: 860, seeded: false })
  h = c.h
  h.setDefaultTimeout(8000)
  errorsSeen = 0
  await settle(2500)
  await step('started again: the notes', async () => {
    see('“Field notes” is there with every line written', (await openNote('Field notes')) && /kingfisher at noon/.test(await noteText()) && /Back on paper/.test(await noteText()), (await noteText()).slice(-160))
    const types = await allTypes()
    see('its blocks are all there', ['heading', 'bulletList', 'taskList', 'codeBlock', 'blockquote', 'callout', 'table', 'image'].every((one) => types.includes(one)), JSON.stringify(await blockTypes()).slice(0, 300))
  })
  await step('started again: the settings', async () => {
    const now = await looks()
    see('Paper, no Vim, no numbers, no margin', now.theme === 'paper' && !now.vim && now.numbers === 0 && !now.margin, JSON.stringify(now))
  })
  await step('started again: every task where it was', async () => {
    const after = (await tasks()).map((one) => [one.title, one.stepOf ?? null, one.status])
    see('every task, its parent and its state as before quitting', JSON.stringify(after.sort()) === JSON.stringify(before?.tasks.sort()), JSON.stringify(after))
  }, { types: false })
}

// CHAPTERS_HERE

// ---- the run ---------------------------------------------------------------------------------------------------------

try {
  for (const name of CHAPTERS.slice(CHAPTERS.indexOf(FROM))) {
    if (!UNTIL && name !== FROM && Date.now() - started > BUDGET) {
      console.log(`NOTE  next part: QA_FROM=${name}`)
      break
    }
    chapterName = name
    const at = Date.now()
    console.log(`\n== ${name}`)
    if (chapters[name]) await chapters[name]()
    else console.log(`NOTE  ${name}: not written yet`)
    await endChapter()
    console.log(`NOTE  time: ${name} took ${Math.round((Date.now() - at) / 1000)}s`)
    if (name === UNTIL) break
  }
} catch (error) {
  check(`${chapterName}: the run went on`, false, String(error?.stack ?? error).split('\n').slice(0, 3).join(' / '))
} finally {
  if (fails.length) console.log(`NOTE  red steps: ${fails.join('; ')}`)
  await c.close()
}
done()
