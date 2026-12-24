// The first run, walked as a new person: a fresh install (no sandbox), every
// chapter of the welcome, the first note written in it and one caught in the
// real box, the Ready page, and bringing notes in from Obsidian (a copy of a
// few real notes, pointed at by a made-up Obsidian config) and from Apple Notes
// (a made-up export). The real data folder, vault and Notes are never touched.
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
const chapter = () => h.evaluate(() => document.querySelector('[role="dialog"][aria-modal] footer .sr-only')?.textContent ?? '')
const waitFor = async (test, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const got = await test().catch(() => null); if (got) return got; await wait(200) } return null }
/** Settle a chapter that is playing (any key), then move on (Enter). */
const onward = async () => {
  const was = await chapter()
  await h.keyboard.press('ArrowRight')
  if (await waitFor(async () => (await chapter()) !== was, 1000)) return true
  await h.keyboard.press('ArrowRight')
  return waitFor(async () => (await chapter()) !== was, 5000)
}
const step = async (name, run) => { try { await run() } catch (error) { await shot(`err-first-${name.replace(/\W+/g, '-')}`); check(`${name}: ran`, false, String(error?.message ?? error).split('\n').filter((line) => /intercept|visible|waiting for|Timeout/.test(line)).slice(-3).join(' / ')) } }

try {
  await v('settings:set', { sounds: false })
  await waitFor(async () => (await welcome()).includes('Most notes'), 20000)

  await step('why', async () => {
    check('a fresh install opens on the welcome', (await welcome()).includes('Most notes are written once'))
    await shot('01-why')
    // Esc settles; it never leaves or goes back.
    await h.keyboard.press('Escape')
    await wait(500)
    check('Esc on the first page keeps the welcome up', (await welcome()).includes('Most notes'))
    await onward()
    check('Show me goes to You', (await chapter()).includes('You'), await chapter())
  })

  await step('you', async () => {
    await wait(1200)
    await shot('02-you')
    const mind = h.locator('[role="dialog"] input[placeholder^="A thought"]')
    await mind.click()
    await h.keyboard.type('Ask Mum about the garden 🌱')
    // About you is five questions, one to a page ("About you · 1 of 5"). Enter in the first keeps it as the first note and
    // goes on to the next question, never past You.
    const on = async () => (await welcome()).match(/About you · (\d) of 5/)?.[1] ?? ''
    // A key on the page (not in a field): a question on.
    const nextQuestion = async () => { await h.locator('[role="dialog"]').focus(); await h.keyboard.press('ArrowRight'); await wait(900) }
    await h.keyboard.press('Enter')
    await wait(900)
    check('Enter in “What’s on your mind?” goes on to question 2, still on You', (await chapter()).includes('You') && (await on()) === '2', `${await chapter()} / ${await on()}`)
    // Every question has the same room, whatever its example beside it says: the long one for “Study” squeezed the
    // question to three short lines beside empty paper (22 Dec).
    const room = () => h.evaluate(() => Math.round(document.querySelector('[data-you-answer]')?.getBoundingClientRect().width ?? 0))
    const roomAt2 = await room()
    await h.getByRole('button', { name: 'Study', exact: true }).click(); await wait(400)
    const roomPicked = await room()
    await nextQuestion()
    const rooms = [roomAt2, roomPicked, await room()]
    check('questions 2 and 3 have a wide column of their own, the same before and after an answer', rooms[0] >= 400 && new Set(rooms).size === 1, JSON.stringify(rooms))
    check('→ goes on to question 3', (await on()) === '3', await on())
    // Ticked, no answer moves: “Apple Notes” grew by its tick and dropped to the next line under the pointer (22 Dec).
    const answersAt = () => h.evaluate(() => [...document.querySelectorAll('[role="dialog"] button[aria-pressed]')].filter((one) => one.checkVisibility()).map((one) => { const r = one.getBoundingClientRect(); return [one.textContent, Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(' ') }))
    const answersWere = await answersAt()
    await h.getByRole('button', { name: 'Obsidian', exact: true }).click()
    await h.getByRole('button', { name: 'Apple Notes', exact: true }).click()
    await wait(400)
    const answersAre = await answersAt()
    check('ticking two answers moves none of them', answersWere.length > 4 && answersAre.join() === answersWere.join(), JSON.stringify({ answersWere, answersAre }))
    await shot('02-you-filled')
    await nextQuestion()
    await nextQuestion()
    check('→ twice more reaches question 5, the last', (await on()) === '5', await on())
    // After the last, what the answers made is done and said, with its Undo.
    await nextQuestion()
    await waitFor(async () => (await welcome()).includes('is shaped for you now'), 10000)
    check('after the last question the page says what the answers made', (await welcome()).includes('is shaped for you now'), (await welcome()).slice(0, 200))
    await shot('02-you-summary')
    await onward()
    check('Next goes to Catch', (await chapter()).includes('Catch'), await chapter())
    // A second press inside 400ms of the last is taken as the same press (welcome.tsx, go): a moment between, as a person leaves.
    await wait(600)
    await h.keyboard.press('ArrowLeft')
    await wait(900)
    check('← goes back to You', (await chapter()).includes('You'))
    // Back first shows what your answers made, then the questions, last to first.
    for (let i = 0; i < 7 && (await on()) !== '1'; i++) { await wait(600); await h.locator('[role="dialog"]').focus(); await h.keyboard.press('ArrowLeft'); await wait(900) }
    check('Back through the questions reaches the first', (await on()) === '1', await on())
    check('what was typed in You is kept after Back', (await h.locator('[role="dialog"] input[placeholder^="A thought"]').inputValue().catch(() => '')) === 'Ask Mum about the garden 🌱')
    await h.locator('[role="dialog"]').focus()
    // On through the questions and the summary, one press at a time, as a person reads.
    for (let i = 0; i < 8 && !(await chapter()).includes('Catch'); i++) { await h.locator('[role="dialog"]').focus(); await h.keyboard.press('ArrowRight'); await wait(1300) }
    check('on through the answers again, to Catch', (await chapter()).includes('Catch'), await chapter())
  })

  await step('catch', async () => {
    // Let it play to its end, then try the real box.
    // Esc settles a chapter that is playing at its end (never a page on), as a person in a hurry would.
    await wait(1500)
    // Only while it is still playing: an Esc once it has ended asks to leave the welcome, and Enter would then leave it.
    if (!(await welcome()).includes('Now you: press')) await h.keyboard.press('Escape')
    await waitFor(async () => (await welcome()).includes('Now you: press'), 20000)
    await shot('03-catch')
    // A first thought written on You is not quick capture tried: the turn still waits.
    // Chrome draws a moved thing's letters twice inside words lit by a passing light: the ⌘ stood over the “N” of “Now you” (22 Dec).
    const movedInLight = await h.evaluate(() => [...document.querySelectorAll('.mf-sheen *')].filter((one) => { const s = getComputedStyle(one); return s.translate !== 'none' || s.transform !== 'none' }).map((one) => one.outerHTML.slice(0, 90)))
    const litKeys = await h.locator('.mf-sheen kbd').count()
    check('no key inside the lit line is drawn a second time over its words', litKeys > 0 && movedInLight.length === 0, JSON.stringify({ litKeys, movedInLight }))
    check('Catch ends on “Now you: press …”, even after a first thought on You', (await welcome()).includes('Now you: press'), (await welcome()).slice(-200))
    await h.keyboard.press('Enter')
    await waitFor(() => box.evaluate(() => document.hasFocus()), 5000)
    await wait(800)
    check('Enter on Your turn opens quick capture', (await welcome()).includes('Now write something'))
    await shot('03-catch-open')
    await shot('03-box', box)
    await box.keyboard.type('Rewatch Spirited Away on Saturday at 20:00', { delay: 15 })
    await wait(500)
    await shot('03-box-typed', box)
    await box.keyboard.press('Meta+Enter')
    const kept = await waitFor(async () => (await welcome()).includes('Saved'), 8000)
    check('⌘↵ saves it and the welcome says where it went', !!kept, (await welcome()).slice(-200))
    await shot('03-catch-kept')
    await h.locator('[role="dialog"]').focus()
    await onward()
    check('Next goes to Write', (await chapter()).includes('Write'), await chapter())
  })

  for (const [n, name] of [[4, 'write'], [5, 'remember'], [6, 'yours']]) {
    await step(name, async () => {
      await h.keyboard.press('ArrowRight')
      await wait(1500)
      // Two notes caught by now: the way out stays all the same.
      const skip = await h.evaluate(() => document.querySelector('[role="dialog"][aria-modal] [data-skip]')?.textContent?.trim() ?? '')
      check(`“Skip the welcome” is still there on ${name}, after notes were caught`, skip === 'Skip the welcome', skip || 'none')
      await shot(`0${n}-${name}`)
      console.log(`  ${name}: ${(await welcome()).slice(0, 400)}`)
      await onward()
    })
  }

  // Out of the box, then Name it, Make it yours, Permissions and Your notes: each goes on with a press, to Ready.
  await step('on to Ready', async () => {
    for (let i = 0; i < 8 && !(await chapter()).includes('Ready'); i++) { await h.locator('[role="dialog"]').focus(); await onward(); await wait(900) }
    check('a press at a time reaches Ready', (await chapter()).includes('Ready'), await chapter())
  })

  await step('ready', async () => {
    await wait(1500)
    await shot('07-ready')
    const said = await welcome()
    console.log(`  ready: ${said.slice(0, 600)}`)
    check('Ready names what was written in the welcome: the first note, and the line with a day in it as the task it is', /Your first note and your first task are in it/i.test(said), said.slice(0, 300))
    // Its last card whole at every size, its shadow too: the box that holds it ends past the card, never on its foot
    // (cut along a straight line there, 22 Dec).
    const cards = []
    for (const [w, hh] of [[900, 700], [1600, 1000]]) {
      await c.size(w, hh); await shot(`07-ready-${w}`)
      cards.push([w, await h.evaluate(() => {
        const [page, card] = ['[data-start-page]', '[data-start-choices] [data-choice]'].map((one) => [...document.querySelectorAll(one)].at(-1)?.getBoundingClientRect())
        return page && card ? { under: Math.round(page.bottom - card.bottom), left: Math.round(card.left - page.left) } : null
      })])
    }
    check('Ready: the card stands clear of the edges of the box that holds it, so nothing cuts its shadow', cards.every(([, one]) => one && one.under >= 24 && one.left >= 24), JSON.stringify(cards))
    await c.size(1100, 760)
    // Bringing notes in is the chapter before Ready ("Your notes"), with the app named on You already chosen.
    await h.locator('[role="dialog"]').focus()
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
    await h.keyboard.press('ArrowLeft')
    check('turning back, one page\'s words show at a time', (await twoPages) <= 1, `${await twoPages} pages showing at once`)
    await wait(1200)
    await shot('07-ready-import')
    promised = await welcome()
    check('Your notes offers the app named before, with what each thing becomes', (await chapter()).includes('Your notes') && (await welcome()).includes('Choose your vault'), `${await chapter()} / ${(await welcome()).slice(-300)}`)
    await h.getByRole('button', { name: 'Choose your vault…' }).click()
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
    const caught = rows.find((one) => one.label.includes('Spirited Away'))
    console.log('  first captures:', rows.map((one) => `${one.kind}:${one.label}`).join(' | '))
    check('what was on your mind is the first note, in the Inbox', mind?.status === 'open', mind?.kind)
    // The welcome's own example is "Rewatch Empire…, Dated for you": typed the same way, it is a task.
    const tasks = await v('tasks').catch(() => null)
    console.log('  tasks:', JSON.stringify(tasks)?.slice(0, 300))
    check('“Rewatch … on Saturday at 20:00” is caught as a task, as the welcome showed', caught?.kind === 'todo' || JSON.stringify(tasks ?? '').includes('Spirited Away'), caught?.kind)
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
