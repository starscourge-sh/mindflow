// The first run, walked as a new person who clicks the wrong thing first: a fresh install (no sandbox), the
// welcome's eight pages by mouse (page 1, then “Skip the welcome” too early, which takes them to the Book page and
// no further; Back to where they were), a book named and a first note written on the Book page, the Ready page, then
// back to bringing notes in from Obsidian (a copy of a few real notes, pointed at by a made-up Obsidian config) and
// from Apple Notes (a made-up export). The real data folder, vault and Notes are never touched.
//   QA_DATA=$(mktemp -d) QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 SHOTS=<dir> VAULT=<copy of a vault> node qa/walk-first.mjs
// No sandbox: QA_ARGS stays empty.
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { sandbox } from './sandbox-lib.mjs'
// A fresh install, not the sandbox: run-one.sh hands every probe --sandbox, so this one says its own (empty) launch flags.
process.env.QA_ARGS = ''

const SHOTS = process.env.SHOTS ?? mkdtempSync(join(tmpdir(), 'walk-first-'))
mkdirSync(SHOTS, { recursive: true })
const root = mkdtempSync(join(tmpdir(), 'walk-first-src-'))
// A vault: the copy given, or a small made-up one.
let vault = process.env.VAULT
/** The welcome's page on bringing notes in, as read before “Choose your vault…” was pressed. */
let promised = ''
if (!vault) {
  vault = join(root, 'Garden')
  mkdirSync(join(vault, '.obsidian'), { recursive: true })
  mkdirSync(join(vault, 'Daily'), { recursive: true })
  writeFileSync(join(vault, 'Daily', 'Monday.md'), '# Monday\n\nA long walk. #walks\n')
}
writeFileSync(join(root, 'obsidian.json'), JSON.stringify({ vaults: { a: { path: vault, ts: 1, open: true } } }))
process.env.HALIGTREE_OBSIDIAN_CONFIG = join(root, 'obsidian.json')
const notesFile = join(root, 'apple-notes.json')
writeFileSync(notesFile, JSON.stringify({ folders: [{ id: 'f1', name: 'Recipes', notes: [1, 2, 3].map((n) => ({ id: `x-coredata://fake/ICNote/p${n}`, title: `Bread ${n}`, html: `<div><h1>Bread ${n}</h1></div><div>Flour, water, salt, ${n} hours.</div>`, created: '2021-01-01T09:00:00Z', modified: '2021-02-01T09:00:00Z' })) }] }))
process.env.HALIGTREE_QA_APPLE_NOTES = notesFile
process.env.HALIGTREE_QA_APPLE_NOTES_WAIT = '10'

const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${String(detail).slice(0, 300)})` : ''}`))
const c = await sandbox({ width: 1100, height: 760, seeded: false })
const { h, page: box, v, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name, w = h) => { try { await w.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 15000 }) } catch (e) { console.log('no shot', name, String(e.message).split('\n')[0]) } }
const welcome = () => h.evaluate(() => (document.querySelector('[role="dialog"][aria-modal]')?.innerText ?? '').replace(/\s+/g, ' '))
/** The page on screen, as the frame marks it (welcome.tsx, data-page-id). */
const page = () => h.evaluate(() => document.querySelector('.mf-welcome')?.getAttribute('data-page-id') ?? '')
const waitFor = async (test, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const got = await test().catch(() => null); if (got) return got; await wait(200) } return null }
const at = (id) => waitFor(async () => (await page()) === id, 5000)
/** A click on the footer's button, as a person makes it, then a beat for the page to turn. */
const press = async (which) => { await h.click(`.mf-welcome [data-${which}]`); await wait(600) }
const step = async (name, run) => { try { await run() } catch (error) { await shot(`err-first-${name.replace(/\W+/g, '-')}`); check(`${name}: ran`, false, String(error?.message ?? error).split('\n').filter((line) => /intercept|visible|waiting for|Timeout/.test(line)).slice(-3).join(' / ')) } }

try {
  await v('settings:set', { sounds: false })
  // Left to play, the arrival ends a breath after its light is whole: page 1 by about 8 s, never a lit, empty window
  // for eight more (the owner, 26 Dec: "then a star, then it hangs").
  const opened = Date.now()
  await waitFor(() => h.$('.mf-welcome [data-intro]'), 8000)
  await waitFor(() => h.$('[data-welcome-page="main"] h1'), 20000)
  const took = (Date.now() - opened) / 1000

  await step('main', async () => {
    check('left to play, the arrival lands on page 1 within 10 s', took < 10, `${took.toFixed(1)} s`)
    check('a fresh install opens on the welcome, “Welcome to Haligtree.”', (await welcome()).includes('Welcome to Haligtree.'))
    await wait(2500)
    await shot('01-main')
    // Esc on the first page with no book named yet goes to the Book page, as the skip does: it never ends the welcome.
    await h.locator('.mf-welcome').focus()
    await h.keyboard.press('Escape')
    check('Esc on page 1 with no name goes to the Book page, the welcome still up', await at('book'), await page())
    // Clicked at once after Esc: each press is its own.
    await press('back')
    check('Back returns to page 1, where they were', await at('main'), await page())
    // The wrong click: “Skip the welcome” before anything was named.
    await press('skip')
    check('“Skip the welcome” on page 1 goes to the Book page, never past it', await at('book'), await page())
    await shot('02-skipped-to-book')
    await press('back')
    check('Back after the skip returns to page 1', await at('main'), await page())
  })

  await step('pages 2 and 3', async () => {
    await press('next')
    check('“Get started” goes to Write', await at('write'), await page())
    await wait(1500)
    await shot('03-write')
    await press('next')
    check('“Continue” goes to Back', await at('back'), await page())
    await wait(1500)
    await shot('04-back')
    await press('next')
    check('“Continue” goes to the Book page', await at('book'), await page())
  })

  await step('book', async () => {
    const name = h.locator('[data-welcome-book-name]')
    await name.fill('')
    await wait(300)
    // Clicked anyway: dimmed, and it does nothing.
    await h.click('.mf-welcome [data-next]', { force: true })
    await wait(600)
    check('with no name, “Continue” does nothing', (await page()) === 'book', await page())
    await name.fill('Gypsy’s quiet pages')
    const mind = h.locator('[data-welcome-first]')
    await mind.fill('Ask Mum for the bread recipe')
    await mind.blur()
    await wait(800)
    await shot('05-book')
    // Pointing at each face says its line under the faces, in a room kept for it: nothing below moves.
    const before = () => h.evaluate(() => [...document.querySelectorAll('.mf-welcome [data-welcome-page="book"] *')].find((one) => one.textContent === 'Before, you used')?.getBoundingClientRect().top ?? -1)
    const rest = await before()
    let moved = 0
    for (const who of ['students', 'researchers', 'writers', 'readers', 'curious', 'apps']) {
      await h.hover(`.mf-welcome [data-who="${who}"]`)
      await wait(250)
      moved = Math.max(moved, Math.abs((await before()) - rest))
    }
    check('pointing at each face in turn moves “Before, you used” by no more than 1px', rest > 0 && moved <= 1, `${moved}px`)
    await press('next')
    check('named, “Continue” goes to Look', await at('look'), await page())
  })

  await step('book kept', async () => {
    // Leaving the Book page names the book and keeps the first note: the sidebar, under the welcome, already shows both.
    const kept = await waitFor(async () => {
      const name = await h.evaluate(() => document.querySelector('[data-sidebar-book-name]')?.textContent ?? '')
      const note = (await h.evaluate(() => window.api.captures.list())).find((one) => one.label.includes('Ask Mum'))
      return name.startsWith('Gypsy’s quiet') && note?.status === 'open' ? { name, note: note.label } : null
    }, 5000)
    check('after “Continue”, the sidebar shows the book by the name typed, and the note typed waits in the Inbox', !!kept, JSON.stringify(kept))
  })

  await step('on to Ready', async () => {
    for (const id of ['grants', 'notes', 'ready']) {
      await wait(900)
      await shot(`06-${(await page())}`)
      await press('next')
      check(`“Continue” goes to ${id}`, await at(id), await page())
    }
  })

  await step('ready', async () => {
    await wait(1500)
    await shot('07-ready')
    check('Ready’s button says “Open my book”', (await h.textContent('.mf-welcome [data-next]'))?.trim() === 'Open my book')
    // Watched frame by frame as it turns back: never two pages' words at once (13 Dec: "Bring your notes in." printed over
    // "Your commonplace book is ready" while the page in front faded).
    const twoPages = h.evaluate(() => new Promise((done) => {
      let most = 0
      const t0 = performance.now()
      const look = () => {
        const shown = [...document.querySelectorAll('.mf-welcome main > section')].filter((one) => Number(getComputedStyle(one).opacity) > 0.3).length
        most = Math.max(most, shown)
        if (performance.now() - t0 < 700) requestAnimationFrame(look); else done(most)
      }
      requestAnimationFrame(look)
    }))
    await press('back')
    check('turning back, one page\'s words show at a time', (await twoPages) <= 1, `${await twoPages} pages showing at once`)
    await wait(1200)
    await shot('07-notes')
    await h.click('.mf-welcome [data-source="Obsidian"]')
    await wait(500)
    promised = await welcome()
    check('the Notes page offers Obsidian, with what each thing becomes', (await page()) === 'notes' && promised.includes('Choose your vault'), `${await page()} / ${promised.slice(-300)}`)
    await h.getByRole('button', { name: 'Choose your vault…' }).click()
    // Chosen, the welcome goes on to its last page, which says the notes are coming; they come in as the book opens.
    await waitFor(() => h.$('.mf-welcome [data-welcome-page="ready"]'), 4000)
    await wait(900)
    const coming = await h.textContent('.mf-welcome [data-ready="notes"]').catch(() => '')
    check('the last page says the Obsidian notes come in as the book opens', /Your Obsidian notes come in/.test(coming ?? ''), coming)
    await h.getByRole('button', { name: 'Open my book' }).click()
  })

  await step('obsidian', async () => {
    const picker = await waitFor(() => h.$('[data-vault-picker]'), 8000)
    check('the vault picker lists the vault from Obsidian', !!picker)
    await shot('08-vault-pick')
    // Your own book first (the owner, 24 Dec); a new book is one box, off until ticked. Tried and thought better of.
    const into = () => h.textContent('[data-vault-where]')
    check('the vault picker brings them into the book you have open, unless a box is ticked', /the book you have open/.test(await into()) && (await h.getAttribute('[data-vault-apart]', 'aria-checked')) === 'false', await into())
    await h.click('[data-vault-apart]')
    check('ticked, it says a new book', /copied into a new book/.test(await into()), await into())
    await h.click('[data-vault-apart]')
    await h.click('[data-vault-bring]')
    await h.waitForSelector('[data-import-done]', { timeout: 60000 })
    await wait(600)
    const done = await h.textContent('[data-import-done]')
    console.log(`  done: ${done}`)
    check('the import says what came in and where', /are in|is in/.test(done), done)
    // Said as the app it came from, with the vault's own name: "From Garden" alone read as another app (13 Dec frames).
    check('the import names Obsidian and the vault: "From Obsidian vault “…”"', /From Obsidian vault “[^”]+”/.test(done), done.slice(0, 160))
    await shot('08-vault-done')
  })

  await step('obsidian report adds up', async () => {
    const done = await h.textContent('[data-import-done]')
    // What the welcome's page promised a moment before (`promised`): each folder a folder in Writing, each note kept in
    // it, none in the Inbox. It said “A group” and “not yet sorted” for days after neither was true (22 Dec).
    const made = Number(/(\d+) notes? (are|is) in/.exec(done)?.[1] ?? 0)
    const kept = (await h.evaluate(() => window.api.captures.list())).filter((one) => one.importedAt && one.status === 'filed').length
    check('the import does what the welcome said: every note kept in a folder of Writing',
      /A folder in “Writing”/.test(promised) && /A note, kept in its folder/.test(promised) && !/yet sorted|A group/.test(promised) && made > 0 && kept === made, JSON.stringify({ made, kept, promised: promised.slice(-260) }))
    await h.locator('[data-import-close]').click()
    await wait(600)
  })

  await step('first notes', async () => {
    const rows = await h.evaluate(() => window.api.captures.list())
    const mind = rows.find((one) => one.label.includes('Ask Mum'))
    console.log('  first captures:', rows.map((one) => `${one.kind}:${one.label}`).join(' | '))
    check('what was on your mind, written on the Book page, is the first note, in the Inbox', mind?.status === 'open', mind?.kind)
    const shelf = await v('books:list').catch(() => null)
    check('the book carries the name given on the Book page', JSON.stringify(shelf ?? '').includes('Gypsy’s quiet pages'), JSON.stringify(shelf)?.slice(0, 200))
    await shot('09-home')
  })

  await step('apple notes', async () => {
    // Getting started's row for the app you came from, or the same sheet from ⌘K.
    const row = h.locator('button:visible:enabled', { hasText: /Bring your notes from/ }).first()
    if (await row.count()) await row.click()
    else await h.evaluate(() => void window.api.importFrom('apple-notes'))
    await wait(800)
    await shot('10-import-sheet')
    const sheet = h.locator('[role="dialog"][aria-label="Bring your notes"]')
    if (await sheet.count()) {
      await sheet.getByRole('tab', { name: 'Apple Notes' }).click()
      await sheet.getByRole('button', { name: 'Choose folders…' }).click()
    }
    await h.waitForSelector('[data-import-folders="ask"], [data-import-folders="choose"]', { timeout: 8000 })
    await shot('10-apple-ask')
    if (await h.$('[data-notes-continue]')) await h.click('[data-notes-continue]')
    await h.waitForSelector('[data-import-folders="choose"]', { timeout: 15000 })
    await h.click('[data-folders-bring]')
    await h.waitForSelector('[data-import-done]', { timeout: 30000 })
    await wait(500)
    const done = await h.textContent('[data-import-done]')
    console.log('  apple done:', done)
    check('Apple Notes: three notes in, said where', /3 notes are in/.test(done) && /Apple Notes › Recipes/.test(done), done)
    await shot('10-apple-done')
    await h.locator('[data-import-close]').click()
  })

  await step('files', async () => {
    const md = join(root, 'Reading list.md')
    writeFileSync(md, '# Reading list\n\n- Dune\n- The Left Hand of Darkness\n  - lent by Sam\n')
    await electron.evaluate(({ dialog }, paths) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: paths }) }, [md])
    await h.evaluate(() => void window.api.importFrom('files'))
    const said = await waitFor(async () => { const now = await h.evaluate(() => document.querySelector('[data-import-done]')?.textContent ?? ''); return /Reading list/.test(now) ? now : null }, 20000)
    await wait(600)
    console.log('  files done:', said)
    await shot('11-files-done')
    // Where, as the sidebar shows it (the folder under Writing), and the card opens it, as every import filed into a folder does.
    check('a Markdown file comes in and its card says where, and opens it', /Reading list/.test(said ?? '') && /kept in “Markdown”, in Writing/.test(said ?? '') && (await h.textContent('[data-open-import-folder]')) === 'Open', said)
  })

  console.log('errors:', c.errors.join(' | ') || 'none')
} finally {
  await c.close()
}
const passed = results.filter(Boolean).length
console.log(`${passed}/${results.length} passed`)
process.exit(passed === results.length ? 0 : 1)
