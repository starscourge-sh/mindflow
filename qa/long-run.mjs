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
// After EVERY step the one look every long walk shares (qa/basics.mjs): no page or console errors; nothing drawn over the
// note's words; the floating controls (Vim's chip, the count, “Top”, “New”) never over the line being written on or the
// word just typed; the form's head over its title; Vim saying Insert while typing; one sign of where you are at the
// right; no menu left open; the editor still types and ⌘Z takes it back. A failed step is recorded and the run goes on.
// The two walks of qa/together-looks.mjs and qa/together-actions.mjs are chapters here, on this same book.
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
import { basics } from './basics.mjs'
import { togetherLooks } from './together-looks.mjs'
import { togetherActions } from './together-actions.mjs'

process.env.QA_ARGS = ''
const HERE = dirname(fileURLToPath(import.meta.url))
const KEPT = join(HERE, 'local.noindex', 'long-run')
const CHAPTERS = ['first', 'writing', 'customising', 'together-looks', 'together-actions', 'every-grip', 'every-slash', 'organising', 'bringing', 'tasks', 'remembering', 'off-again', 'restart']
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
/** Menus and slash lists still up (noteMenu puts them away). */
const openMenus = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], .tiptap-slash-menu, [data-radix-popper-content-wrapper]')].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('role') ?? one.className.toString().slice(0, 30)))
/** The one look after every step, shared with together-looks and together-actions (qa/basics.mjs). A red line names
 * the chapter; a step with no note open checks only its menus and errors. */
const chapterCheck = (name, ok, detail = '') => { check(`${chapterName} › ${name}`, ok, detail); if (!ok) fails.push(`${chapterName} › ${name}`) }
let look = basics(c, { check: chapterCheck, shots: SHOTS, prefix: 'long', optional: true })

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
  if (!opts.skip) await look.look(name, opts)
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
    // Home's Getting started says one count, its own “1 of 6”: a row naming a number of its own (“Take the five-stop
    // tour”) read against it and the tour card's “1 of 5” (13 Dec long run).
    const shelf = (await h.locator('section[data-tour="started"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ')
    see('Getting started names no number but its own count', !!shelf && !/\b(two|three|four|five|six|seven|eight|nine|ten)\b/i.test(shelf), shelf.slice(0, 200))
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
  await step('Settings › Reader card counts both notes', async () => {
    // A thought caught in the welcome and a page in Writing: the card's “A hundred notes” says 2 of 100, never only
    // the Inbox's 1 (13 Dec long run: “1 of 100” in a book of four notes).
    await openSettings('Reader card')
    const far = await h.locator('[data-stamp="A hundred notes"]').first().innerText().catch(() => '')
    const n = Number((/([\d,]+) of 100/.exec(far)?.[1] ?? '0').replace(/,/g, ''))
    see('“A hundred notes” counts the welcome’s thought and the Writing page', n >= 2, far.replace(/\s+/g, ' '))
    await keys('Escape')
  }, { skip: true })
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
  // The note on the screen: other notes stay laid out, out of sight, in the tabs behind it.
  const pane = [...document.querySelectorAll('[data-open]:has(.tiptap)')].find((one) => one.checkVisibility() && one.querySelector('.tiptap')?.checkVisibility())
  return { margin: !!pane?.hasAttribute('data-look-margin'), theme: localStorage.getItem('theme'), numbers: [...document.querySelectorAll('[data-open] .mf-lines > *')].filter((one) => one.getBoundingClientRect().width > 0 && getComputedStyle(one).visibility !== 'hidden' && one.textContent.trim()).length, vim: document.querySelector('[data-open] .tiptap[data-vim-mode]')?.getAttribute('data-vim-mode') ?? null }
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
// Features: Settings › Line numbers and “Relative”, “Vim keys”, Theme (Dark); a note's "…" › Look › Margin and
// “Contents always open”; Vim's insert and normal modes while writing.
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
  // The owner, 13 Dec: "it says the 'margin' is for my own notes but ive never been able to type in it". A click in the
  // empty margin beside a line writes a note there.
  await step('a click in the margin beside a line, and a note typed there', async () => {
    const at = await h.evaluate(() => {
      const ed = document.querySelector('.note-pane [data-look-margin] .tiptap.ProseMirror.haligtree-editor:not(.is-line, .is-plain)') ?? document.querySelector('[data-look-margin] .tiptap.ProseMirror.haligtree-editor:not(.is-line, .is-plain)')
      const line = [...(ed?.children ?? [])].filter((one) => one.tagName === 'P' && one.textContent.trim().length > 20 && one.getBoundingClientRect().top > 120)[0]
      if (!ed || !line) return null
      const box = ed.getBoundingClientRect(); const r = line.getBoundingClientRect()
      const words = box.left + parseFloat(getComputedStyle(ed).paddingLeft)
      return { x: Math.round(words - 40), y: Math.round(r.top + 8), text: line.textContent.slice(0, 30) }
    })
    see('a line stands beside the margin', !!at, JSON.stringify(at))
    if (!at) return
    await h.mouse.click(at.x, at.y); await settle(600)
    await h.keyboard.type('check this against chapter two', { delay: 15 }); await settle(300)
    await keys('Escape'); await settle(800)
    const kept = await h.evaluate((start) => [...document.querySelectorAll('[data-margin-note] .mf-margin-text')].map((one) => ({ text: one.textContent, line: one.closest('p, h1, h2, h3, blockquote, ul, ol')?.textContent.replace(one.textContent, '').slice(0, 30) })).find((one) => /chapter two/.test(one.text)) ?? null, at.text)
    see('the note stands in the margin beside the line clicked', !!kept && kept.line?.startsWith(at.text.slice(0, 12)), JSON.stringify({ kept, clicked: at.text }))
  })
  // The owner, 13 Dec, of the ribbon and the sideways section tabs: "its ugly, i dont want it". Gone from Look.
  await step('Look offers no “Book furniture”', async () => {
    await h.locator('[data-note-head] button[aria-label="More"]').first().click(); await settle(400)
    await h.locator('[data-menu-line="Look"]').last().hover(); await settle(500)
    const rows = await h.locator('[data-menu-line]').evaluateAll((all) => all.filter((one) => one.checkVisibility()).map((one) => one.getAttribute('data-menu-line')))
    await keys('Escape', 'Escape'); await settle(400)
    const tabs = await h.locator('[data-fore-tab], [data-ribbon-mark]').count()
    see('no “Book furniture” in Look, and no tab or ribbon by the words', rows.includes('Margin') && !rows.includes('Book furniture') && !tabs, JSON.stringify({ rows, tabs }))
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
// A power user writes a long note and turns on, one after another, every look and setting that changes it, then off
// again in another order: on this book as the person left it (their Field notes keep their own looks).
chapters['together-looks'] = () => togetherLooks(c, { check: chapterCheck, shots: SHOTS, size: [1280, 860], book: 'own' })

// CHAPTER: every action (from qa/together-actions.mjs)
// With everything on, every row of the note's menu, every grip row, every "/" command and every way of deleting a
// subtask, on a page of their own made here. In three chapters, so each part of the run stays inside solo's limit: the
// pages made and the note's menu; every grip row; every "/" command, the subtask and leaving.
chapters['together-actions'] = () => togetherActions(c, { check: chapterCheck, shots: SHOTS, only: ['menu'] })
chapters['every-grip'] = () => togetherActions(c, { check: chapterCheck, shots: SHOTS, only: ['grip'], made: true })
chapters['every-slash'] = () => togetherActions(c, { check: chapterCheck, shots: SHOTS, only: ['slash', 'subtask', 'leave'], made: true })

// 4. Organising: a folder, a tag, a move, a link and an embedded note.
// Features: Writing's “New folder”, “Keep in folder…” from the note's head, #tags as you type, [[ links, "/Sync a note here".
chapters.organising = async () => {
  await step('a folder in Writing', async () => {
    // Writing's own menu in the sidebar (its "···", shown when pointed at): Writing itself opens on the page last read.
    await sideRow('Writing').hover(); await settle(300)
    await h.locator('[data-side-more="article"]').first().click(); await settle(500)
    await h.getByRole('menuitem', { name: /^New folder/ }).first().click(); await settle(900)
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
  await step('“/Sync a note here” by its name', async () => {
    await toEnd(); await keys('Enter')
    await slash('Sync a note here')
    await write('My first week'); await settle(900)
    await keys('Enter'); await settle(1200)
    if ((await h.locator(NOTE).first().getAttribute('data-vim-mode').catch(() => null)) === 'insert') await keys('Escape')
    const types = await allTypes()
    see('the first note is embedded, its words shown', types.includes('noteEmbed') && /starts here/.test(await noteText()), JSON.stringify(types.slice(-6)))
  })
  // Every list's search, as a person tries it: words that are nowhere, then words found only under something folded (a
  // folder, a folded kind). Each list says “Nothing matches” in the one way Tasks says it (ui.tsx NoMatch), and a match
  // under a fold shows (the owner, 9 Dec: "we need to hunt down all such and similar bugs"; only Tasks had been swept).
  // What each list holds is made here through the screen: a person and a question by their “New”, a gem from the Inbox.
  await step('every list’s search: words that are nowhere, and words only under a fold', async () => {
    /** The search of the list on the screen: its magnifier clicked, the words typed over whatever was there. */
    const search = async (words) => {
      await h.locator('label[data-list-search]:visible').first().click(); await settle(300)
      await keys('Meta+a'); await write(words); await settle(1000)
    }
    const clear = async () => { await h.locator('label[data-list-search]:visible input').first().press('Escape').catch(() => {}); await settle(500) }
    /** What the list's own pane shows: its rows (or faces) and whether it says nothing matched. Never the sidebar's rows. */
    const listed = () => h.evaluate(() => {
      const field = [...document.querySelectorAll('label[data-list-search]')].find((one) => one.checkVisibility())
      const pane = field?.closest('[data-pane]') ?? document.querySelector('main') ?? document.body
      const seen = (one) => one.checkVisibility() && one.getBoundingClientRect().height > 0
      return {
        rows: [...pane.querySelectorAll('[data-row], [data-face]')].filter(seen).map((one) => one.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)),
        none: [...pane.querySelectorAll('[data-empty]')].some((one) => seen(one) && /Nothing matches/.test(one.textContent))
      }
    })
    /** The one check every list gets: nonsense says “Nothing matches”; the real words show their row and not that. */
    const both = async (list, words, row) => {
      await search('zqxvw')
      const miss = await listed()
      see(`${list}: words that are nowhere say “Nothing matches”`, miss.none && !miss.rows.some((one) => one.includes(row)), JSON.stringify(miss))
      await search(words)
      const hit = await listed()
      see(`${list}: “${words}” shows “${row}”`, !hit.none && hit.rows.some((one) => one.includes(row)), JSON.stringify(hit))
      await clear()
    }
    // Inbox: the welcome's thought, its kind folded shut by its own head first.
    await goKeys('i')
    const head = h.locator('[data-island-head]:visible').first()
    see('Inbox: the thought sits under a kind that folds', await head.count() > 0, JSON.stringify(await listed()))
    if ((await head.getAttribute('aria-expanded').catch(() => null)) === 'true') { await head.click(); await settle(600) }
    await both('Inbox, its kind folded', 'garden', 'Ask Mum about the garden')
    see('Inbox: the search cleared, the kind stays as it was left, folded', (await head.getAttribute('aria-expanded').catch(() => null)) === 'false')
    // Unfolded again, and the thought kept as a gem, from its own right-click menu.
    if ((await head.getAttribute('aria-expanded').catch(() => null)) === 'false') { await head.click(); await settle(600) }
    await h.locator('[data-row]:visible').filter({ hasText: 'Ask Mum about the garden' }).first().click({ button: 'right' }); await settle(500)
    await h.getByRole('menuitem', { name: /^Turn it into/ }).first().hover(); await settle(500)
    await h.getByRole('menuitem', { name: /^Keep it to see again/ }).first().click(); await settle(1200)
    await keys('Escape')
    // Writing: “Field notes” lives in the folder Birding, folded at Writing's top.
    await goKeys('a')
    await both('Writing, the note inside a folder', 'Field', 'Field notes')
    // Gems: the thought just kept.
    await goKeys('n')
    await both('Gems', 'garden', 'Ask Mum about the garden')
    // Questions: one asked by “New question”.
    await goKeys('h')
    await h.locator('[data-new-writing="question"]:visible').first().click(); await settle(700)
    await write('Why do herons stand so still?'); await keys('Enter'); await settle(1500)
    await goKeys('h')
    await both('Questions', 'herons', 'Why do herons stand so still?')
    // Sources: a person named by “New” › “A person”; drawn as faces, Sources' first look.
    await goKeys('j')
    await h.locator('[data-add-work]:visible').first().click(); await settle(500)
    await h.locator('[data-new-source="attribution"]').first().click(); await settle(600)
    await write('Rachel Carson'); await keys('Enter'); await settle(1500)
    await goKeys('j')
    await both('Sources', 'Carson', 'Rachel Carson')
  }, { types: false })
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
    // Never folded by hand, its subtasks show under it, open (the owner, 13 Dec: "default should be the non-collapsed
    // version"; folded by default they sat behind "0/4 >").
    const shown = await h.locator(`[data-task-row][data-subtask-of="${parent?.id}"]`).count()
    see('left alone, Today shows the four subtasks open under their task', shown === 4, String(shown))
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
  // Its menu is its row's menu in the list, the same words (the owner, 13 Dec: "inconsistencies buddy"): "Move to the
  // Bin", where the page once had its own "Delete" and a hover ✕ the list never had.
  await step('the subtask’s menu, “Move to the Bin”, then Undo', async () => {
    await h.locator('[data-subtasks] [data-subtask-row]').nth(1).click({ button: 'right' }); await settle(500)
    await h.getByRole('menuitem', { name: /^Move to the Bin/ }).first().click(); await settle(900)
    see('“Move to the Bin” closes it', (await taskBy(kids[1]))?.status === 'dropped', JSON.stringify(await taskBy(kids[1])))
    await undoNotice()
    await backUnder(kids[1], '“Move to the Bin” then Undo')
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
    // Still on from customising: whatever turned it off on the way is its own fault, named here.
    see('the margin is still on from customising', (await looks()).margin, JSON.stringify(await looks()))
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
    // The floating "New" stands on no row of Settings: at 110% text the column ran under it, and it sat on "+ New book"
    // and the line beside it (13 Dec, the long run). What is on top at points across New's box, past New itself.
    const underNew = await h.evaluate(() => {
      const fab = document.querySelector('div[data-new-float]:not(:root)')
      const at = fab?.getBoundingClientRect()
      if (!at?.width) return []
      const found = new Set()
      for (let y = at.top + 2; y <= at.bottom - 2; y += 6) for (let n = 0; n <= 8; n++) {
        const x = at.left + ((at.right - at.left) * n) / 8
        const top = document.elementsFromPoint(x, y).find((one) => !fab.contains(one) && one.closest('[data-settings-column]'))
        if (top && (top.closest('button, a, input, [role="switch"]') || [...top.childNodes].some((one) => one.nodeType === 3 && one.textContent.trim()))) found.add(top.textContent.trim().slice(0, 30))
      }
      return [...found]
    })
    see('Settings: the floating “New” stands on none of its rows', underNew.length === 0, JSON.stringify(underNew))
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
  look = basics(c, { check: chapterCheck, shots: SHOTS, prefix: 'long', optional: true })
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
