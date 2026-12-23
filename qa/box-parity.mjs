// Quick capture beside the main window, outcome by outcome (the user, 15 Nov 2026: "why are there two sounds that run
// when i quick capture 'test 3' ... if so why doesnt the capture say so?", and then: "i dont want you adding features or
// in this case a variant of something pre-exisitng and then marking it complete yet it is not to parity with the
// version it is a variant of"). For each send: what the box says before it (its "This will" line, its "Similar to"
// chip), every sound either window asks for after the send (sound.ts keeps each cue by name on window.haligtreeCued,
// played or not), and the notice the main window shows, with its Undo. Last, /PDF in the box: the Mac's own sheet on
// the box, which stays while it is up. Beside it, the main window's own way: "Make it a
// task" on the same note, its words and its one sound.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/box-parity.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { checks } from './harness.mjs'
import { paste } from './pasteboard.mjs'
import { pickKind, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760 })
const { page, h, v, send, both, electron, boxUp, boxAway, mainUp } = c
// The box's line, light and dark, to read by eye beside each other (QA_SHOTS).
// Of quick capture's box unless said: a picture of the main window is asked of the main window, since the box is put away
// then and a hidden window gives no frame to take (r19, r20: “locked-main” waited 30 s on the hidden box).
const shot = (name, target = page) => (process.env.QA_SHOTS ? both(join(process.env.QA_SHOTS, `box-parity-${name}`), target) : undefined)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const JOINED = 'Already on your list, so this was linked to that task instead of adding it twice'
const clear = (win) => win.evaluate(() => void (window.haligtreeCued && (window.haligtreeCued.length = 0)))
const cues = (win) => win.evaluate(() => [...(window.haligtreeCued ?? [])])
const shown = (words) => h.waitForFunction((w) => [...document.querySelectorAll('[role="status"]')].some((one) => one.textContent?.includes(w)), words, { timeout: 8000 }).then(() => true, () => false)
const openNamed = (name) => v('tasks').then((list) => list.filter((one) => one.status === 'open' && one.title.trim().toLowerCase() === name).length)
// Every capture of that name, with its status: a real book may hold some from before (the owner's has five "test 3").
const capture = (name) => h.evaluate((n) => window.api.captures.list().then((all) => all.filter((one) => (one.label ?? '').trim().toLowerCase() === n).map((one) => ({ id: one.id, status: one.status }))), name)

/** The box opened and the words typed: what it says before the send, once it has read them. */
async function typed(words, joins = null) {
  await boxUp()
  await page.waitForSelector(EDITOR, { state: 'visible' })
  await page.click(EDITOR)
  await page.keyboard.type(words, { delay: 30 })
  // Read after a pause in the typing; whether a task of that name is open comes from main after that, and on a big book
  // with the Mac busy the line went from “A task” to “Join your task …” after the pause (23 Dec): waited for as long as it asks.
  await page.waitForTimeout(1200)
  if (joins) await page.waitForFunction((words) => document.querySelector('[data-will-do]')?.textContent?.includes(words), joins, { timeout: 4000 }).catch(() => {})
  return page.evaluate(() => ({
    will: document.querySelector('[data-will-do]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    like: [...document.querySelectorAll('button')].map((one) => one.textContent?.trim() ?? '').find((w) => /^(Similar to|You kept this already)/.test(w)) ?? '',
    words: document.querySelector('.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)')?.textContent ?? ''
  }))
}
/** ⌘↵ (⌥⌘↵ keeps the box for the next one): the sounds each window asked for, once the main window has said `words`. */
async function sent(words, more = false) {
  await clear(page)
  await clear(h)
  await page.keyboard.press(more ? 'Alt+Meta+Enter' : 'Meta+Enter')
  const said = words ? await (more ? page.waitForFunction((w) => document.body.innerText.includes(w), words, { timeout: 8000 }).then(() => true, () => false) : shown(words)) : true
  await page.waitForTimeout(600)
  return { said, box: await cues(page), home: await cues(h) }
}
// A milestone the send reached ("7 days in a row", celebrate.tsx) is a moment of its own, with its card and its cheer:
// logged, not counted as the send's.
const own = (got) => [...got.box, ...got.home].filter((cue) => cue !== 'cheer')
const one = (got, cue) => own(got).length === 1 && own(got)[0] === cue

try {
  await v('settings:set', { sounds: true, hintRate: 0 })

  // 0. The empty box teaches what it reads (the owner, 19 Dec: "i did not know that 'said by' is a short cut to adding
  // attribution"): each opening types in the next tip, in order; “Quiet” in Settings keeps its one line instead.
  const emptySays = () => page.evaluate(() => ({
    tip: document.querySelector('[data-box-tip]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    // Its ink against the words a person types: a tip in full ink was read as words already there (the owner, 19 Dec).
    ink: (() => { const t = document.querySelector('[data-box-tip]'); const p = document.querySelector('.tiptap.ProseMirror'); return t && p ? [getComputedStyle(t).color, getComputedStyle(p).color] : null })(),
    line: document.querySelector('.tiptap.ProseMirror p.is-editor-empty')?.getAttribute('data-placeholder') ?? ''
  }))
  const reopen = async () => { await boxAway(); await boxUp(); await page.waitForSelector(EDITOR, { state: 'visible' }); await page.waitForTimeout(2500) }
  await reopen()
  const firstTip = await emptySays()
  await reopen()
  const nextTip = await emptySays()
  check('the tip is drawn in a faded ink, never the ink of typed words', !!firstTip.ink && firstTip.ink[0] !== firstTip.ink[1], JSON.stringify(firstTip.ink))
  // A person who opens the box and waits sees the tips turn over (the owner, 19 Dec: "why dont they cycle?").
  await page.waitForTimeout(11000)
  const waited = await emptySays()
  check('left open and empty, the box turns to another tip within 11 s', !!waited.tip && waited.tip !== nextTip.tip, JSON.stringify([nextTip.tip, waited.tip]))
  check('the empty box types in a tip, and the next opening the next one', !!firstTip.tip && !!nextTip.tip && firstTip.tip !== nextTip.tip && !firstTip.line, JSON.stringify([firstTip, nextTip]))
  await v('settings:set', { boxHint: 'quiet' })
  await reopen()
  const quiet = await emptySays()
  check('with “Quiet” chosen it says its one line, and no tip', !quiet.tip && /^Write/.test(quiet.line), JSON.stringify(quiet))
  await v('settings:set', { boxHint: 'tips' })
  await boxAway()

  // 1. The user's case: "test 3" is a task on your list already.
  await v('task:add', 'test 3')
  const had = await capture('test 3')
  const before = await typed('test 3', 'Join your task')
  console.log(`(before the send, the box says: “${before.will}”${before.like ? `, and “${before.like}”` : ''})`)
  check('a task already on your list: the box says it will join it, before the send', before.will.includes('Join your task “test 3”, already on your list'), before.will)
  await shot('join')
  const joined = await sent(JOINED)
  console.log(`(after ⌘↵: the box asked for ${joined.box.join(', ') || 'nothing'}; the main window for ${joined.home.join(', ') || 'nothing'})`)
  check('one sound for the send, and no other', one(joined, 'send'), JSON.stringify(joined))
  check('the main window says what became of it, in the main window’s own words', joined.said, (await h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).join(' | '))))
  check('and it is not made twice', (await openNamed('test 3')) === 1, String(await openNamed('test 3')))
  // Its Undo, in the main window: the note back in the Inbox, the task as it was.
  await h.getByRole('button', { name: /^Undo/ }).first().click()
  const sentNow = async () => (await capture('test 3')).filter((one) => !had.some((old) => old.id === one.id))
  await h.waitForFunction(async (old) => (await window.api.captures.list()).some((one) => (one.label ?? '').trim() === 'test 3' && one.status === 'open' && !old.includes(one.id)), had.map((one) => one.id), { timeout: 5000 }).catch(() => {})
  const undone = await sentNow()
  check('Undo there puts the note back in the Inbox and leaves the task', JSON.stringify(undone.map((one) => one.status)) === '["open"]' && (await openNamed('test 3')) === 1, JSON.stringify(undone))

  // 2. The main window's own way, on that note: its Kind, first of its properties, made “A task” (the owner, 22 Dec),
  // the same words, one sound.
  const id = undone[0]?.id
  await send('capture', id)
  await h.waitForTimeout(1200)
  // The sounds counted from the choice itself: the list's own opening sound is the list's, not the task's.
  await pickKind(h, id, 'A task', () => clear(h))
  const main = { said: await shown(JOINED), box: [], home: (await page.waitForTimeout(600), await cues(h)) }
  console.log(`(the main window's Kind, “A task”: ${main.said ? `“${JOINED}”` : 'other words'}, sounds ${main.home.join(', ') || 'none'})`)
  check('the main window’s own way says the same words', main.said)
  check('with one sound of its own', one(main, 'nope'), JSON.stringify(main.home))
  await h.keyboard.press('Escape')

  // 3. A new task: said as one, one sound, and the main window says it with Open.
  const fresh = await typed('call the plumber')
  check('a new task: the box says it will be one', fresh.will.startsWith('A task'), fresh.will)
  await shot('add')
  const made = await sent('Added to your tasks')
  check('one sound for it', one(made, 'send'), JSON.stringify(made))
  check('the main window says it, with Open', made.said && (await h.locator('[role="status"]').getByRole('button', { name: /^Open/ }).count()) > 0)

  // 3b. The owner, 19 Dec: "not even sure why i tasks in inbox ... i had looked endlessly for a task i needed". The task
  // just typed in the box never waits in the Inbox: not its words, and no "Tasks" fold there (the sandbox's own to-dos
  // were moved to Tasks as the book opened). It is found first in Tasks › All with its “New” on, pressed as a person does.
  await c.go('inbox')
  const inbox = await h.evaluate(() => {
    const pages = [...document.querySelectorAll('[data-page="inbox"]')].filter((one) => one.checkVisibility())
    return { pages: pages.length, words: pages.some((one) => (one.textContent ?? '').toLowerCase().includes('call the plumber')), tasks: pages.some((one) => !!one.querySelector('[data-island="Tasks"]')) }
  })
  check('the task typed in the box is not in the Inbox, and the Inbox has no Tasks fold', inbox.pages > 0 && !inbox.words && !inbox.tasks, JSON.stringify(inbox))
  await c.go('today')
  await h.getByRole('tab', { name: 'All', exact: true }).first().click()
  await h.waitForTimeout(700)
  await h.locator('[data-page="alltasks"]').getByRole('button', { name: 'New', exact: true }).first().click()
  await h.waitForTimeout(900)
  const newest = await h.evaluate(() => [...document.querySelectorAll('[data-page="alltasks"] [data-task-row]')].filter((one) => one.checkVisibility())
    .map((one) => one.querySelector('[data-title]')?.textContent?.trim() ?? '').slice(0, 3))
  check('…and it is first under All’s “New”, the newest on top', /^call the plumber/i.test(newest[0] ?? ''), JSON.stringify(newest))

  // 3b2. A line that asks something (the owner, 19 Dec: "its just seeing a note on quick capture then also seeing save as
  // question is cognitive overload"): the box says its kind once, on its kind chip, “Question”, as it says Quote or
  // Term; no other line offers to keep it as a question. Sent, it is a question.
  await typed('Why do cities grow?')
  const asking = await page.evaluate(() => ({
    chip: document.querySelector('[data-kind-chip]')?.textContent?.trim() ?? '',
    lines: [...document.querySelectorAll('[data-will-do], [data-box-offers]')].map((one) => one.textContent?.replace(/\s+/g, ' ').trim() ?? '').filter((one) => /question/i.test(one))
  }))
  check('a line that asks: the kind chip reads “Question”, and no other line offers to keep it as one', asking.chip === 'Question' && !asking.lines.length, JSON.stringify(asking))
  await shot('question-chip')
  await page.keyboard.press('Meta+Enter')
  const asked = await h.waitForFunction(() => window.api.captures.list().then((all) => all.some((one) => one.kind === 'question' && /^Why do cities grow\?/.test((one.label ?? '').trim()))), null, { timeout: 8000 }).then(() => true, () => false)
  check('…and sent, it is kept as a question', asked)

  // 3c. A private to-do stays private as a task (the owner's rule, 19 Dec: a private note never becomes a public task).
  // Typed in the box, made private from its Options menu (“Private”), sent: under All’s “New” its name is blurred as a
  // private note's is in a list, until pointed at.
  await typed('buy a gift for sam')
  await page.getByRole('button', { name: 'Options' }).first().click()
  await page.waitForTimeout(400)
  // The gear menu as every menu now is (the owner, 20 Dec: "it does not match any of our recent work"): its rows in
  // labelled islands (the note's switches, what to add, where it goes, its headings, New, the box's own, Window), the
  // theme a grid of swatches inline, never a submenu of radio lines, and the whole menu inside the box's window.
  const gear = await page.evaluate(() => {
    const menu = document.querySelector('[data-slot="dropdown-menu-content"][data-state="open"]')
    if (!menu) return null
    const box = menu.getBoundingClientRect()
    return {
      groups: [...menu.querySelectorAll('[data-menu-group]')].filter((one) => one.checkVisibility()).map((one) => one.dataset.menuGroup),
      themes: menu.querySelectorAll('[data-theme-pick]').length,
      // The theme grid's island says "Theme" over it: a grid of colour pairs with no name read as nothing.
      themeSaid: !!menu.querySelector('[data-menu-group="Theme"] > [data-menu-island-label]')?.checkVisibility(),
      submenus: menu.querySelectorAll('[data-slot="dropdown-menu-sub-trigger"]').length,
      top: Math.round(box.top), bottom: Math.round(box.bottom), tall: innerHeight
    }
  })
  check('the box\'s Options menu: its rows in labelled islands, the theme a row of swatches, no submenu, whole in the window',
    !!gear && ['This note', 'New', 'Theme', 'Window'].every((one) => gear.groups.includes(one)) && gear.themes >= 10 && gear.themeSaid && gear.submenus === 0 && gear.top >= 0 && gear.bottom <= gear.tall,
    JSON.stringify(gear))
  if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, 'box-parity-options-menu.png') })
  await page.getByRole('menuitemcheckbox', { name: /^Private/ }).first().click()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await page.click(EDITOR)
  await sent('Added to your tasks')
  await h.mouse.move(2, 2)
  await h.waitForTimeout(900)
  const secret = await h.evaluate(() => {
    const row = [...document.querySelectorAll('[data-page="alltasks"] [data-task-row]')].filter((one) => one.checkVisibility())
      .find((one) => /buy a gift for sam/i.test(one.querySelector('[data-task-title]')?.textContent ?? ''))
    const title = row?.querySelector('[data-task-title]')
    return { found: !!row, private: !!row?.querySelector('[data-private]'), filter: title ? getComputedStyle(title).filter : '' }
  })
  // Blurred unless Settings' “Blur private notes” is off, as it is in the owner's book.
  const blurs = (await v('settings')).blur !== false
  check('a to-do made private in the box is a private task: its name blurred under All’s “New”, unless blurring is off', secret.found && secret.private && /blur/.test(secret.filter) === blurs, JSON.stringify({ ...secret, blurs }))
  // And it can stop being private as a note does: its row's right-click menu, “Mark it” › “Make it not private”.
  const row = h.locator('[data-page="alltasks"] [data-task-row]', { hasText: /buy a gift for sam/i }).first()
  await row.click({ button: 'right' }); await h.waitForTimeout(400)
  const unprivate = await h.locator('[role="menuitem"]', { hasText: 'Make it not private' }).count()
  await h.locator('[role="menuitem"]', { hasText: 'Make it not private' }).last().click().catch(() => {})
  await h.mouse.move(2, 2)
  await h.waitForTimeout(900)
  const plain = await row.evaluate((one) => ({ private: !!one.querySelector('[data-private]'), filter: getComputedStyle(one.querySelector('[data-task-title]')).filter })).catch((error) => ({ error: String(error) }))
  check('…and its row menu offers “Make it not private”, after which its name is plain', unprivate > 0 && plain.private === false && !/blur/.test(plain.filter ?? ''), JSON.stringify({ unprivate, ...plain }))

  // 4. ⌥⌘↵, the box kept for the next one: it says it there itself, still with one sound.
  await typed('pay the rent')
  const more = await sent('Added to your tasks', true)
  check('kept open for the next one: the box says it, with one sound', more.said && one(more, 'send'), JSON.stringify(more))
  await boxAway()

  // 5. An everyday user keeps a short note from the box, then types the same words again: the box says plainly they were
  // kept already (the owner's work list: identical words say "Similar to …" where they "could say 'You kept this
  // already'"), where words only like a kept note's still say "Similar to". Kept through the box, as a person keeps it.
  const firstJam = await typed('fig jam')
  const note = await sent('')
  check('one sound for a note', one(note, 'send'), JSON.stringify(note))
  check('the note is kept', (await capture('fig jam')).length > 0, JSON.stringify(firstJam))
  const again = await typed('fig jam')
  console.log(`(the same words again: “${again.like || 'no chip'}”)`)
  check('the same words again: the box says “You kept this already”, not “Similar to”', again.like.includes('You kept this already') && !again.like.includes('Similar'), JSON.stringify(again))
  await sent('')

  // 5b. A power user sends the moment they stop typing (the owner, 6 Dec: Home offered "A draft in quick capture" of a
  // note already in the Inbox). The editor waits half a second after the last key before it hands its words on, and
  // the one let go as the box is made fresh hands them on as it goes; taken, they came back as the box's draft
  // (7dde78407). typed() above waits out that half second, so only ⌘↵ straight after the last key meets it.
  const QUICK = 'sent the moment the typing stopped'
  await boxUp()
  await page.waitForSelector(EDITOR, { state: 'visible' })
  await page.click(EDITOR)
  await page.keyboard.type(QUICK, { delay: 30 })
  await page.keyboard.press('Meta+Enter')
  // Kept, and the box made fresh as it hides: its editor let go, which is the moment it hands its last words on.
  const kept = await h.waitForFunction((w) => window.api.captures.list().then((all) => all.some((one) => (one.label ?? '').includes(w))), QUICK, { timeout: 8000 }).then(() => true, () => false)
  const freshBox = await page.waitForFunction((sel) => !(document.querySelector(sel)?.textContent ?? '').trim(), EDITOR, { timeout: 8000 }).then(() => true, () => false)
  // Longer than the editor's half-second pause, so words handed on late would have landed by now.
  await page.waitForTimeout(800)
  const draft = await page.evaluate(() => localStorage.getItem('capture-draft') ?? '')
  await c.go('home')
  const offered = await h.locator('[data-resume="draft"]').count()
  check('sent straight after typing: kept once, never back as "A draft in quick capture"', kept && freshBox && !draft.includes('typing stopped') && !offered, JSON.stringify({ kept, freshBox, draft: draft.slice(0, 80), offered }))

  // 6. A first-timer types /PDF in the box (the owner, 12 Dec: "the / pdf slash command is buggy"). The browser's own
  // picker went unheard in main: the box lost the keys to it and put itself away behind it, and the PDF picked went to
  // a box no longer there. Now the Mac's own sheet, asked from main on the box and counted as a dialog that is up, so the
  // box stays. Neither reaches the screen: a stand-in takes the sheet's place under the count (globalThis.nativeDialog),
  // and the browser's picker is caught through the box's debugger (DevTools' "file chooser opened"). Each takes the keys
  // from the box as the real one does (its blur), with the box putting itself away as a person's does (autohide on).
  const paper = join(process.env.QA_DATA, 'probe-paper.pdf')
  const pdf = await PDFDocument.create()
  pdf.addPage([300, 400]).drawText('A paper for /PDF', { x: 30, y: 300 })
  writeFileSync(paper, await pdf.save())
  const boxUrl = page.url()
  const ready = await electron.evaluate(async ({ BrowserWindow }, [file, url]) => {
    const g = globalThis
    const box = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)
    if (!box) return 'no box'
    const d = box.webContents.debugger
    try {
      if (!d.isAttached()) d.attach('1.3')
      await d.sendCommand('Page.enable')
      await d.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true })
    } catch (e) { return `the browser's picker could not be kept off the screen: ${e}` }
    g.qaChooser = null
    d.on('message', (_e, method, params) => {
      if (method !== 'Page.fileChooserOpened') return
      box.emit('blur')
      g.qaChooser = { stayed: box.isVisible() }
      void d.sendCommand('DOM.setFileInputFiles', { files: [file], backendNodeId: params.backendNodeId }).catch(() => {})
    })
    process.env.HALIGTREE_QA_AUTOHIDE = '1'
    if (g.nativeDialog) {
      g.qaRealOpen = g.nativeDialog.showOpenDialog
      g.nativeDialog.showOpenDialog = async (owner, options) => {
        owner?.emit('blur')
        g.qaAsked = { fromBox: owner === box, title: options?.title, filters: options?.filters, stayed: box.isVisible() }
        return { canceled: false, filePaths: [file] }
      }
    }
    return 'ready'
  }, [paper, boxUrl])
  check('the pickers are kept off the screen', ready === 'ready', ready)
  if (ready === 'ready') {
    try {
      // On an empty line: a draft left in the box would take "/PDF" as words.
      await typed('')
      await page.keyboard.press('Meta+A')
      await page.keyboard.press('Backspace')
      await page.keyboard.type('/PDF', { delay: 30 })
      await page.waitForTimeout(400)
      await page.keyboard.press('Enter')
      const landed = await page.waitForFunction((sel) => JSON.stringify(document.querySelector(sel)?.editor?.getJSON() ?? {}).includes('probe-paper.pdf'), EDITOR, { timeout: 8000 }).then(() => true, () => false)
      const { asked, browser, shown } = await electron.evaluate(({ BrowserWindow }, url) => ({ asked: globalThis.qaAsked ?? null, browser: globalThis.qaChooser ?? null, shown: !!BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)?.isVisible() }), boxUrl)
      console.log(`(/PDF in the box: ${browser ? `the browser's own picker; the box ${browser.stayed ? 'stayed' : 'went away behind it'}` : `the Mac's sheet, asked ${JSON.stringify(asked)}`})`)
      check('/PDF in the box opens the Mac’s own sheet through main, never the browser’s picker', !browser && !!asked, JSON.stringify({ browser, asked }))
      check('the sheet is on the box, titled, and offers PDFs only', !!asked?.fromBox && asked?.title === 'Add a PDF' && JSON.stringify(asked?.filters) === '[{"name":"PDF","extensions":["pdf"]}]', JSON.stringify(asked))
      check('the box stays while the picker has the keys', (asked ?? browser)?.stayed === true, JSON.stringify(asked ?? browser))
      check('the picked PDF lands in the note, in the box still shown', landed && shown, JSON.stringify({ landed, shown }))
    } finally {
      await electron.evaluate(({ BrowserWindow }, url) => {
        delete process.env.HALIGTREE_QA_AUTOHIDE
        if (globalThis.qaRealOpen) globalThis.nativeDialog.showOpenDialog = globalThis.qaRealOpen
        const d = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)?.webContents.debugger
        try { d?.detach() } catch {}
      }, boxUrl)
      await page.keyboard.press('Escape').catch(() => {})
    }
  }
  // ">" at a line's start is a quote, as the slash menu's tip says ("Type > and a space"); after words it files the note in
  // a folder (the owner, 13 Dec: ">" on an empty line opened the Folders list). Typed as a person types, into the box.
  await typed('')
  await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')
  await page.keyboard.type('>', { delay: 30 }); await page.waitForTimeout(500)
  // The box's window has no sidebar, so a "Projects and folders" heading on show is the list of places.
  const folderList = () => page.evaluate(() => /(^|\n)(Projects and folders|Folders|Projects)\s*\n/.test(document.body.innerText))
  const early = await folderList()
  await page.keyboard.type(' A quote worth keeping', { delay: 30 }); await page.waitForTimeout(500)
  const quoted = await page.evaluate((sel) => !!document.querySelector(sel)?.querySelector('blockquote'), EDITOR)
  check('quick capture: ">" and a space on an empty line makes a quote, with no folder list in the way', !early && quoted, JSON.stringify({ early, quoted }))
  await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')
  await page.keyboard.type('buy stamps >', { delay: 30 }); await page.waitForTimeout(500)
  check('…and after words, ">" still opens the list of places to file it', await folderList())
  // One list whatever the words read as (the owner, 18 Dec: "its too confusing that '>' sends to different places
  // depending on whether the capture is a task or a note"): projects and folders together, each row saying which it is.
  const rowKinds = await page.evaluate(() => [...document.querySelectorAll('.tiptap-slash-menu button')].map((one) => one.textContent ?? ''))
  check('the list of places holds projects and folders together, each row saying “Project” or “Folder”', rowKinds.some((one) => /· Project/.test(one)) && rowKinds.some((one) => /· Folder/.test(one)), JSON.stringify(rowKinds))
  // A new folder from “>” that cannot be made says why, where the press did nothing at all (22 Dec).
  await electron.evaluate(({ ipcMain }) => {
    globalThis.__makeFolder = ipcMain._invokeHandlers.get('haligtree:folders:make')
    ipcMain.removeHandler('haligtree:folders:make')
    ipcMain.handle('haligtree:folders:make', () => { throw new Error('SQLITE_FULL: database or disk is full') })
  })
  await page.keyboard.type('postoffice', { delay: 30 }); await page.waitForTimeout(500)
  await page.locator('.tiptap-slash-menu button', { hasText: 'New folder' }).first().click()
  const notMade = await page.waitForFunction(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent ?? '').find((one) => /did not go through/.test(one)), null, { timeout: 5000 }).then((one) => one.jsonValue(), () => null)
  check('“New folder” from “>” that fails says why', /your disk is full/.test(notMade ?? ''), String(notMade))
  await electron.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('haligtree:folders:make')
    ipcMain.handle('haligtree:folders:make', globalThis.__makeFolder)
  })
  await page.keyboard.press('Escape'); await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')
  // "/quote" on the empty line under a thought quotes that line only (the owner, 13 Dec: "why????, i wasnt on that line",
  // the whole note had gone into the quote), typed as the owner typed it: a tag, words, a new line, then the menu.
  await typed('')
  await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')
  await page.keyboard.type('#idea progress when claude is doing its work', { delay: 20 }); await page.keyboard.press('Escape').catch(() => {})
  // With Vim on (the owner's setup), that Escape left insert for normal mode, where "/" searches: back in at the line's
  // end with A, as a Vim user does.
  if (await page.evaluate((sel) => document.querySelector(`${sel} [data-vim-mode="normal"], ${sel}[data-vim-mode="normal"]`) !== null, EDITOR)) await page.keyboard.press('Shift+A')
  // A new line as the owner made it: ⇧↵ keeps one paragraph (a line break inside it), ↵ starts another; both are tried.
  await page.keyboard.press(process.env.QA_QUOTE_ENTER ?? 'Shift+Enter'); await page.keyboard.type('/quote', { delay: 30 }); await page.waitForTimeout(500)
  await page.keyboard.press('Enter'); await page.waitForTimeout(500)
  const blocks = await page.evaluate((sel) => (document.querySelector(sel)?.editor?.getJSON()?.content ?? []).map((one) => ({ type: one.type, text: JSON.stringify(one).replace(/.*?"text":"([^"]*)".*/, '$1').slice(0, 30) })), EDITOR)
  console.log('(/quote under a thought: ' + JSON.stringify(blocks) + ')')
  check('quick capture: “Quote” from the / menu on an empty line quotes that line, never the thought above it', blocks[0]?.type === 'paragraph' && /progress/.test(blocks[0]?.text ?? '') && blocks.some((one) => one.type === 'blockquote'), JSON.stringify(blocks))
  await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')

  // Everyday user: a callout from Obsidian and a drawing in a note in quick capture, then ⌘K “Lock this note” (the main
  // window's own lock is walked below). The
  // blocks read the lock as they are drawn: the locked note's callout title took typing, its icon still changed, and its
  // drawing stayed open to draw in. Unlocked again, the title types.
  await typed('')
  await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace')
  await paste(page, '> [!tip] Heads up\n> Read this before the exam.\n'); await page.waitForTimeout(800)
  await page.keyboard.press('Meta+ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  await page.keyboard.type('/drawing', { delay: 30 }); await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.waitForTimeout(2500)
  const lockBlocks = () => page.evaluate((sel) => {
    const words = document.querySelector(sel)
    const title = words?.querySelector('.tiptap-callout-title-text')
    return { title: title?.value ?? null, readOnly: title?.readOnly ?? null, canvas: !!words?.querySelector('.tiptap-excalidraw-canvas'), drawing: !!words?.querySelector('.tiptap-excalidraw') }
  }, EDITOR)
  const lockBefore = await lockBlocks()
  // ⌘K and the command's own row, clicked: what the palette lists under those words, if not the command, is logged.
  const command = async (name) => {
    await page.keyboard.press('Meta+k'); await page.waitForTimeout(500); await page.keyboard.type(name); await page.waitForTimeout(900)
    const rows = page.locator('div[aria-label="Search"] button')
    const row = rows.filter({ hasText: name }).first()
    const found = (await row.count()) > 0
    if (found) await row.click()
    else console.log(`(⌘K “${name}”: no such row, the palette shows ${JSON.stringify((await rows.allInnerTexts().catch(() => [])).slice(0, 6))})`), await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
    return found
  }
  const lockFound = await command('Lock this note')
  await page.locator('.tiptap-callout-title-text').last().click({ timeout: 2000 }).catch(() => {}); await page.keyboard.press('Meta+ArrowRight'); await page.keyboard.type(' now', { delay: 20 }); await page.waitForTimeout(300)
  await page.locator('.tiptap-callout-icon').last().click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(500)
  const pickerOpen = await page.evaluate(() => !!document.querySelector('.tiptap-icon-picker'))
  if (pickerOpen) await page.keyboard.press('Escape')
  await page.locator('.tiptap-excalidraw-empty, .tiptap-excalidraw-preview').last().click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(800)
  const locked = await lockBlocks()
  const unlockFound = await command('Unlock this note')
  await page.locator('.tiptap-callout-title-text').last().click({ timeout: 2000 }).catch(() => {}); await page.keyboard.press('Meta+ArrowRight'); await page.keyboard.type(' again', { delay: 20 }); await page.waitForTimeout(400)
  const unlocked = await lockBlocks()
  check('quick capture: a note locked from ⌘K keeps its callout title, icon and drawing as they are (no typing, no icon picker, no canvas); unlocked, the title types again',
    lockFound && unlockFound && lockBefore.title === 'Heads up' && lockBefore.drawing && locked.title === 'Heads up' && locked.readOnly === true && !pickerOpen && !locked.canvas && unlocked.title === 'Heads up again' && unlocked.readOnly === false,
    JSON.stringify({ lockFound, unlockFound, lockBefore, locked, pickerOpen, unlocked }))
  // The box emptied for the next steps as a person empties it: out of the drawing (it had the keys, so ⌘A and ⌫ took its
  // strokes and left the callout and drawing in the note, and the next words were read after them), into the words, all of
  // it picked and gone. (On a Mac “End” does not move the caret in a field; ⌘→ does.)
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  for (let i = 0; i < 2; i++) {
    await typed('')
    await page.locator(`${EDITOR} p`).last().click().catch(() => {})
    await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(300)
    if (await page.evaluate((sel) => { const ed = document.querySelector(sel); return !!ed && !ed.textContent.trim() && !ed.querySelector('.tiptap-callout, .tiptap-excalidraw') }, EDITOR)) break
  }

  // Everyday user, the lock in the main window too (the owner, 18 Dec: "add the lock to the main window too"): a note
  // kept from the box and written out to Writing, opened in the main window from ⌘K, locked from its ⋯ menu. Typing there
  // changes nothing and says so once, with “Unlock”; the note opened in quick capture is still locked (kept with the note);
  // unlocked from ⌘K there, back in the main window it types again. Before, only quick capture had a lock, and it was
  // forgotten as soon as another note opened.
  {
    const WORDS = 'Ferns unfurl in a spiral'
    await typed(WORDS)
    await page.keyboard.press('Meta+Enter'); await page.waitForTimeout(1500)
    const kept = (await h.evaluate((w) => window.api.captures.list().then((all) => all.find((one) => (one.label ?? '').trim() === w)), WORDS)) ?? null
    await boxAway(); await mainUp(); await h.keyboard.press('Escape')
    const openFerns = async () => {
      await h.keyboard.press('Meta+k'); await h.waitForSelector('[role="dialog"] input', { timeout: 5000 }).catch(() => {})
      await h.keyboard.type('Ferns unfurl', { delay: 25 }); await h.waitForTimeout(900)
      await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Ferns unfurl' }).first().click({ timeout: 4000 }).catch(() => {}); await h.waitForTimeout(2000)
    }
    await openFerns()
    // A lock is for a kept note: in the Inbox it is not settled yet and has none to offer (the owner, 19 Dec: "why am i
    // locking an inbox item? it has to go somewhere first"). Moved to Writing from ⌘K, as a person on keys keeps it, then
    // opened again where it lives now.
    await h.keyboard.press('Meta+k'); await h.waitForSelector('[role="dialog"] input', { timeout: 5000 }).catch(() => {})
    await h.keyboard.type('Move to Writing', { delay: 25 }); await h.waitForTimeout(900)
    await h.locator('div[aria-label="Search"] button', { hasText: 'Move to Writing' }).first().click({ timeout: 4000 }).catch(() => {}); await h.waitForTimeout(1500)
    const written = (await h.evaluate((id) => window.api.captures.get(id), kept?.id))?.status
    check('main window: “Move to Writing” from ⌘K keeps the note from quick capture in Writing', written === 'filed', String(written))
    await openFerns()
    // The front pane's when the window is split; with one pane there is no front one (panes.tsx marks it only in a
    // split), and the note was looked for nowhere: no ⋯ was pressed and the lock read as not offered (r17).
    const NOTE = `:is([data-pane-front], body:not(:has([data-pane-front]))) [data-open="${kept?.id}"]`
    // The note's own words: the editor's text without what the app draws in it that is not the person's (the property
    // strip, “Add property” and “Add a tag”, a widget inside the editor, shown again once unlocked: r21 read it as typed).
    const words = (win = h, at = `${NOTE} .tiptap.ProseMirror`) => win.evaluate((sel) => {
      const ed = document.querySelector(sel)
      if (!ed) return null
      const copy = ed.cloneNode(true)
      copy.querySelectorAll('[contenteditable="false"], .ProseMirror-widget').forEach((one) => one.remove())
      return copy.textContent.trim()
    }, at)
    // Where its first line stands: locked or not, the same (“Add property” went, and the words jumped up 36px, 22 Dec).
    const lineAt = () => h.evaluate((sel) => Math.round(document.querySelector(`${sel} .tiptap.ProseMirror > p`)?.getBoundingClientRect().top ?? -1), NOTE)
    const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].filter((one) => one.textContent?.includes('This note is locked')).map((one) => ({ text: one.textContent?.replace(/\s+/g, ' ').trim(), unlock: [...one.querySelectorAll('button')].some((b) => /Unlock/.test(b.textContent ?? '')) })))
    // Its ⋯, “Lock this note” in its “This note” group, kept in Writing now.
    await h.locator(`${NOTE} [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await h.waitForTimeout(600)
    const lockLine = h.locator('[role="menuitem"][data-menu-line="Lock this note"]').first()
    const offered = await lockLine.isVisible().catch(() => false)
    const stood = await lineAt()
    await lockLine.click({ timeout: 2000 }).catch(() => h.keyboard.press('Escape')); await h.waitForTimeout(1200)
    const stands = await lineAt()
    check('main window: locking a note moves none of its words', stood > 0 && stands === stood, JSON.stringify({ stood, stands }))
    const sign = await h.locator(`${NOTE} [data-note-head] [data-note-lock]`).first().isVisible().catch(() => false)
    const signCursor = sign ? await h.locator(`${NOTE} [data-note-lock]`).first().evaluate((one) => getComputedStyle(one).cursor) : null
    // A word typed into it, as a person who forgot it was locked.
    const before = await words()
    await h.locator(`${NOTE} .tiptap.ProseMirror p`).first().click({ timeout: 3000 }).catch(() => {}); await h.keyboard.press('Meta+ArrowRight')
    await h.keyboard.type(' nope', { delay: 40 }); await h.waitForTimeout(800)
    const after = await words()
    const told = await notice()
    const stored = (await h.evaluate((id) => window.api.captures.get(id), kept?.id))?.label ?? ''
    check('main window: “Lock this note” in the open note\'s ⋯; locked, the lock shows by its tools (the hand on it), a word typed changes nothing, kept or shown, and one notice says “This note is locked” with “Unlock”',
      !!kept && offered && sign && signCursor === 'pointer' && before === WORDS && after === WORDS && stored.trim() === WORDS && told.length === 1 && told[0].unlock,
      JSON.stringify({ kept: kept?.id, offered, sign, signCursor, before, after, stored, told }))
    // A picture from Finder let go over the locked note (the drop a person makes without thinking): refused, nothing
    // put in its words, and the notice says why. Once the typing's notice has gone (capped at 10 s), so the one after
    // the drop is the drop's own.
    for (let i = 0; i < 40 && (await notice()).length; i++) await h.waitForTimeout(250)
    await h.waitForTimeout(300)
    const dropped = await h.evaluate((sel) => {
      const at = document.querySelector(`${sel} .tiptap.ProseMirror p`)
      if (!at) return null
      const dt = new DataTransfer()
      dt.items.add(new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'leaf.png', { type: 'image/png' }))
      const box = at.getBoundingClientRect()
      const how = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: box.left + 10, clientY: box.top + box.height / 2 }
      at.dispatchEvent(new DragEvent('dragenter', how)); at.dispatchEvent(new DragEvent('dragover', how))
      const drop = new DragEvent('drop', how)
      at.dispatchEvent(drop)
      return { refused: drop.defaultPrevented }
    }, NOTE)
    await h.waitForTimeout(1200)
    const afterDrop = { words: await words(), pictures: await h.locator(`${NOTE} .tiptap.ProseMirror img`).count() }
    const toldDrop = await notice()
    const storedDrop = JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), kept?.id))?.body ?? '')
    check('main window: a picture dropped on the locked note is refused: nothing put in it, kept or shown, and “This note is locked” says why',
      !!dropped?.refused && afterDrop.words === WORDS && afterDrop.pictures === 0 && !storedDrop.includes('"image"') && toldDrop.length === 1,
      JSON.stringify({ dropped, afterDrop, toldDrop }))
    await shot('locked-main', h)
    // The same note in quick capture, found from its ⌘K by its words (kept in Writing, it is out of the Inbox's tab):
    // still read only there, and ⌘K offers “Unlock this note”.
    await boxUp(); await page.waitForTimeout(500)
    await command(WORDS); await page.waitForTimeout(1500)
    const boxLocked = await page.evaluate((sel) => document.querySelector(sel)?.getAttribute('contenteditable'), EDITOR)
    const boxWords = await words(page, EDITOR)
    const freed = await command('Unlock this note')
    await page.waitForTimeout(600)
    const boxOpen = await page.evaluate((sel) => document.querySelector(sel)?.getAttribute('contenteditable'), EDITOR)
    check('quick capture: the note locked in the main window opens there locked too; ⌘K there unlocks it',
      boxWords === WORDS && boxLocked === 'false' && freed && boxOpen === 'true', JSON.stringify({ boxWords, boxLocked, freed, boxOpen }))
    // Back in the main window: the sign is gone and the words take typing again, kept.
    await boxAway(); await mainUp(); await h.waitForTimeout(1200)
    const signGone = !(await h.locator(`${NOTE} [data-note-lock]`).first().isVisible().catch(() => false))
    await h.locator(`${NOTE} .tiptap.ProseMirror p`).first().click({ timeout: 3000 }).catch(() => {}); await h.keyboard.press('Meta+ArrowRight')
    // With Vim on, as in the owner's book, a note taken up again is in its normal mode: “A” writes on at the line's end.
    if (await h.evaluate((sel) => document.querySelector(`${sel} [data-vim-mode]`)?.getAttribute('data-vim-mode') === 'normal', NOTE)) await h.keyboard.press('Shift+A')
    await h.keyboard.type(' again', { delay: 40 }); await h.waitForTimeout(2000)
    const typedAgain = await words()
    const keptAgain = (await h.evaluate((id) => window.api.captures.get(id), kept?.id))?.label ?? ''
    check('main window: unlocked in quick capture, the note here loses its lock sign and types again, kept',
      signGone && typedAgain === `${WORDS} again` && keptAgain.trim() === `${WORDS} again`, JSON.stringify({ signGone, typedAgain, keptAgain }))
    await boxUp()
  }

  // 7. ">place" decides what a capture becomes, and saving it plays one sound, the one for where it went (the owner,
  // 18 Dec, of "have claude do a thing >haligtree": "why are there two sounds after saving such a note? almost as if there
  // is a sound for saving it then a sound for moving it to the project"). An everyday user files both ways: words that
  // read as a task sent to a folder are a note kept there; a plain thought sent to a project is a task there.
  const [allProjects, allFolders] = [await v('projects'), await v('folders')]
  const free = (one, others) => !one.archived && !one.parent && /^[\p{L}\p{N} ]+$/u.test(one.name) && !others.some((other) => other.name.toLowerCase() === one.name.toLowerCase())
  const project = allProjects.find((one) => free(one, allFolders))
  const shelf = allFolders.find((one) => one.side === 'writing' && free(one, allProjects))
  const mark = (name) => `>${name.trim().replace(/[^\p{L}\p{N}_'’-]+/gu, '-')}`
  check('the sample book has a project and a Writing folder to file in', !!project && !!shelf, JSON.stringify({ projects: allProjects.map((one) => one.name), folders: allFolders.map((one) => one.name) }))
  if (project && shelf) {
    const TASKY = 'have claude do a thing'
    const asNote = await typed(`${TASKY} ${mark(shelf.name)} `)
    console.log(`(task words sent to a folder, the box says: “${asNote.will}”)`)
    check('task words sent to a folder: the box says “A note in …”, not a task', asNote.will.startsWith(`A note in ${shelf.name}`) && !/task/i.test(asNote.will), asNote.will)
    await shot('place-folder')
    const keptThere = await sent(`into “${shelf.name}”`)
    console.log(`(sent: the box asked for ${keptThere.box.join(', ') || 'nothing'}; the main window for ${keptThere.home.join(', ') || 'nothing'})`)
    check('…one sound as it is kept there, the one for where it went', one(keptThere, 'gather'), JSON.stringify(keptThere))
    const inShelf = JSON.stringify(await v('folders:items', shelf.id)).includes(TASKY)
    const asTask = (await v('tasks')).some((one) => one.title.includes(TASKY))
    check('…and it is a note in that folder, no task made', inShelf && !asTask, JSON.stringify({ inShelf, asTask }))

    const THOUGHT = 'a thought on why the second act drags'
    const asTaskThere = await typed(`${THOUGHT} ${mark(project.name)} `)
    console.log(`(a plain thought sent to a project, the box says: “${asTaskThere.will}”)`)
    check('a plain thought sent to a project: the box says “A task in …”, said once', asTaskThere.will.startsWith(`A task in ${project.name}`) && (asTaskThere.will.match(/task/gi) ?? []).length === 1, asTaskThere.will)
    await shot('place-project')
    const madeThere = await sent(`Added to your tasks in ${project.name}`)
    console.log(`(sent: the box asked for ${madeThere.box.join(', ') || 'nothing'}; the main window for ${madeThere.home.join(', ') || 'nothing'})`)
    check('…one sound as it is made there, the one for where it went, and one notice that says where', madeThere.said && one(madeThere, 'gather'), JSON.stringify(madeThere))
    const filed = (await v('tasks')).find((one) => one.title.includes(THOUGHT))
    check('…and it is a task in that project', filed?.projectId === project.id, JSON.stringify(filed ? { title: filed.title, projectId: filed.projectId } : null))
  }
  // The one failure staged above (“New folder” from “>”) is the walk's own doing.
  c.errors.splice(0, c.errors.length, ...c.errors.filter((one) => !/folders:make.*SQLITE_FULL/.test(one)))
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
