// Apple Notes and Obsidian, folder by folder, into Folders (one folder named for where they came from, the source's
// own folders inside it), every note kept there, none in the Inbox.
//
// Real Notes cannot be driven here: a made-up export (50 notes over 3 folders,
// with pictures, a checklist and a locked note) stands in for it through
// HALIGTREE_QA_APPLE_NOTES. A made-up Obsidian config points at a vault of three
// folders. Neither the real Notes nor the real Obsidian is touched.
//
//   npx electron-vite build --outDir out-imports
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-imports/main/index.js HALIGTREE_QA_AWAY=1 node qa/note-imports.mjs [shots folder]
import { chmodSync, mkdirSync, mkdtempSync, truncateSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { sandbox } from './sandbox-lib.mjs'
import { paste } from './pasteboard.mjs'

const shots = process.argv[2] ?? process.env.QA_SHOTS ?? mkdtempSync(join(tmpdir(), 'note-imports-shots-'))
mkdirSync(shots, { recursive: true })
const root = mkdtempSync(join(tmpdir(), 'note-imports-'))

// --- a made-up Apple Notes: Recipes 20, Trips 18, Work 12 (one of them locked)
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const day = (n) => new Date(Date.UTC(2021, 0, 1 + n, 9)).toISOString()
const note = (folder, n) => ({
  id: `x-coredata://fake/ICNote/p${folder}${n}`,
  title: `${folder} note ${n + 1}`,
  html: `<div><h1>${folder} note ${n + 1}</h1></div><div>Words of <b>${folder.toLowerCase()}</b> note ${n + 1}, with <a href="https://example.com/${n}">a link</a>.</div>` +
    (n === 0 ? `<ul class="checklist"><li class="checked">Bought flour</li><li class="unchecked">Bake bread</li></ul>` : '') +
    (n % 5 === 1 ? `<div><img src="${PNG}"></div>` : '') +
    (n % 4 === 2 ? '<ul><li>One thing</li><li>Another thing</li></ul>' : ''),
  created: day(n),
  modified: day(n + 30),
  ...(folder === 'Work' && n === 11 ? { locked: true } : {})
})
const folders = [['Recipes', 20], ['Trips', 18], ['Work', 12]].map(([name, count]) => ({ id: `folder-${name}`, name, notes: Array.from({ length: count }, (_, n) => note(name, n)) }))
const notesFile = join(root, 'apple-notes.json')
writeFileSync(notesFile, JSON.stringify({ folders }))
process.env.HALIGTREE_QA_APPLE_NOTES = notesFile
process.env.HALIGTREE_QA_APPLE_NOTES_WAIT = '35'

// --- a made-up Obsidian vault: Daily (3), Projects (4), Archive (2), and one at the top
const vault = join(root, 'Garden')
mkdirSync(join(vault, '.obsidian'), { recursive: true })
for (const [folder, count] of [['Daily', 3], ['Projects', 4], ['Archive', 2]]) {
  mkdirSync(join(vault, folder), { recursive: true })
  for (let n = 0; n < count; n++) writeFileSync(join(vault, folder, `${folder} ${n + 1}.md`), `---\ntags: [${folder.toLowerCase()}]\n---\n# ${folder} ${n + 1}\n\nSome words in ${folder} ${n + 1}.\n`)
}
writeFileSync(join(vault, 'Top note.md'), 'At the top of the vault.\n')
// A folder the Mac will not open for the app, and a film of 101 MB (an empty one: it takes no room).
mkdirSync(join(vault, 'Locked'))
writeFileSync(join(vault, 'Locked', 'Hidden.md'), 'Not to be read.\n')
chmodSync(join(vault, 'Locked'), 0o000)
writeFileSync(join(vault, 'party film.mov'), 'x')
truncateSync(join(vault, 'party film.mov'), 101 * 1048576)
writeFileSync(join(root, 'obsidian.json'), JSON.stringify({ vaults: { a: { path: vault, ts: 1, open: true } } }))
process.env.HALIGTREE_OBSIDIAN_CONFIG = join(root, 'obsidian.json')

const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }

process.env.QA_ARGS ??= '--sandbox'
const c = await sandbox({ width: 1100, height: 760 })
try {
  const { h, v, go, size } = c
  // Every note an import brought (one kind since 18 Dec: an imported note is a note), with its name and dates as the
  // checks read them; one still in the Inbox, or marked so, is not yet sorted.
  const articles = async () => h.evaluate(() => window.api.captures.list().then((all) => all.filter((one) => one.status !== 'discarded')
    .map((one) => ({ ...one, title: one.label, createdAt: one.capturedAt, updatedAt: one.editedAt, unsorted: one.unsorted ?? (one.status === 'open' ? 1 : 0) }))))
  // Folders (the book's one tree): each with its parent's id and how many pages it holds.
  const folderList = async () => v('folders')
  const FROM_NOTES = /^(Recipes|Trips|Work) note/
  const unsortedNow = async () => (await articles()).filter((one) => FROM_NOTES.test(one.title) && one.unsorted).length
  const before = (await articles()).length
  const waitFor = async (test, ms = 15000) => { for (let i = 0; i < ms / 200; i++) { const got = await test(); if (got) return got; await h.waitForTimeout(200) } return null }

  // 1. Asking plainly first: what macOS will ask, and that nothing changes.
  await h.evaluate(() => void window.api.importFrom('apple-notes'))
  await h.waitForSelector('[data-import-folders="ask"]', { timeout: 8000 })
  const asking = await h.textContent('[data-notes-ask]')
  check('it says macOS will ask, and that Notes is only read', /macOS will ask once/.test(asking) && /nothing in Notes is changed/.test(asking), asking.slice(0, 120))
  await h.waitForTimeout(400)
  await h.screenshot({ path: join(shots, 'apple-ask.png') })
  await h.click('[data-notes-continue]')
  await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
  await h.waitForTimeout(400)
  const rows = await h.$$eval('[data-import-folder]', (all) => all.map((one) => one.textContent))
  check('three folders, each with its count', rows.length === 3 && rows[0].includes('20 notes') && rows[1].includes('18 notes') && rows[2].includes('12 notes'), rows.join(' | '))
  const bringing = () => h.getAttribute('[data-folders-bring]', 'data-folders-bring')
  check('every folder chosen to begin with', (await bringing()) === '50', await bringing())
  await h.screenshot({ path: join(shots, 'apple-choose.png') })
  // Space on the cursor's row (wherever the pointer left it) leaves that folder out.
  await h.keyboard.press('Space')
  await h.waitForTimeout(500)
  check('leaving a folder out takes its notes off the count', ['30', '32', '38'].includes(await bringing()), await bringing())
  await h.keyboard.press('Space')
  await h.waitForTimeout(300)

  // 2. Brought in, with progress and the way to stop it.
  await h.click('[data-folders-bring]')
  const chip = await waitFor(() => h.$('[data-import-progress]'), 6000)
  check('progress shows while it comes in', !!chip, chip ? await chip.getAttribute('data-import-progress') : 'none')
  check('the progress chip offers Stop', !!(await h.$('[data-import-stop]')))
  if (chip) await h.screenshot({ path: join(shots, 'apple-progress.png') })
  await h.waitForSelector('[data-import-done]', { timeout: 30000 })
  await h.waitForTimeout(500)
  const done = await h.textContent('[data-import-done]')
  check('the report counts 49 in and the locked one left', done.includes('49 notes are in') && /1 locked note was left in Notes/.test(done), done.slice(0, 300))
  check('the report says where they went', /kept in 3 folders under “Apple Notes”, one for each of its folders/.test(done), done.slice(0, 400))
  check('the report offers to open the Apple Notes folder', (await h.textContent('[data-open-import-folder]').catch(() => '')) === 'Open')
  await h.screenshot({ path: join(shots, 'apple-done.png') })

  const all = await articles()
  const fromNotes = all.filter((one) => one.title.match(/^(Recipes|Trips|Work) note/))
  check('49 notes in, each kept in its folder, none waiting in the Inbox', fromNotes.length === 49 && fromNotes.every((one) => one.status === 'filed'), `${fromNotes.length}, ${before} before`)
  const first = fromNotes.find((one) => one.title === 'Recipes note 1')
  check('created and modified dates kept', first?.createdAt === day(0) && first?.updatedAt === day(30), `${first?.createdAt} ${first?.updatedAt}`)
  const body = await v('imports:body', 'captures', first?.id)
  // By now the window has made it the editor's own document: a checklist of two, the link, the bold word.
  const ticks = [...body.matchAll(/"taskItem","attrs":\{"checked":(true|false)\},"content":\[\{"type":"paragraph","content":\[\{"type":"text","text":"([^"]+)"/g)].map((one) => `${one[1]}:${one[2]}`)
  check('the checklist, the link and the words came through', ticks.join() === 'true:Bought flour,false:Bake bread' && body.includes('"href":"https://example.com/0"') && /"text":"recipes","marks":\[\{"type":"bold"/.test(body), ticks.join())
  check('the title line is not said twice', !/Recipes note 1\\n/.test(body.slice(0, 30)))
  const second = await v('imports:body', 'captures', fromNotes.find((one) => one.title === 'Recipes note 2')?.id)
  check('the picture is copied into Haligtree', /haligtree:\/\/assets\/[0-9a-f]{64}\.png/.test(second ?? ''), second)
  const kept = await folderList()
  const top = kept.find((one) => one.name === 'Apple Notes' && !one.parent)
  // Every note is one kind (18 Dec): a folder counts what it holds as notes, pages being notes.
  const named = kept.filter((one) => top && one.parent === top.id).map((one) => `${one.name}:${one.notes}`)
  check('a folder per Notes folder under “Apple Notes”, each with its notes', !!top && ['Recipes:20', 'Trips:18', 'Work:11'].every((one) => named.includes(one)), named.join(', '))
  // One kind of note (the owner, 18 Dec: "fix ... future imports"): an import writes notes, never Writing's old pages,
  // and each is kept in its folder (out of the Inbox), as a note filed by hand is.
  const notesIn = (await h.evaluate(() => window.api.captures.list())).filter((one) => /^(Recipes|Trips|Work) note/.test(one.label))
  check('Apple Notes writes 49 notes, each kept in its folder, and no page of the old kind', (await v('items', 'article')).length === 0 && notesIn.length === 49 && notesIn.every((one) => one.status === 'filed'),
    JSON.stringify({ pages: (await v('items', 'article')).length, notes: notesIn.length, statuses: [...new Set(notesIn.map((one) => one.status))] }))

  // 3. Imported notes with no folder wait in the Inbox to be sorted. An import from a source with no folders does that;
  // here the everyday user sends the 49 back to the Inbox, as “Back to the Inbox” on each does, and sorts them there.
  // (A window wide enough that the button is not folded into the page's “…”.)
  await h.evaluate((ids) => Promise.all(ids.map((id) => window.api.captures.save(id, { status: 'open' }))), fromNotes.map((one) => one.id))
  await size(1400, 900)
  await h.keyboard.press('Escape')
  await go('inbox')
  await h.waitForTimeout(800)
  await h.screenshot({ path: join(shots, 'inbox-to-sort.png') })
  const allLeft = await waitFor(() => h.getAttribute('[data-sort-all]', 'data-sort-all', { timeout: 500 }).catch(() => null), 6000)
  check('the list header counts every one left to sort', allLeft === '49', String(allLeft))
  await size(1100, 760)

  // 4. Sort them: plain Keep and Bin, tag chips; each one sorted, the count going down.
  await size(1400, 900)
  await h.click('[data-sort-all]')
  await h.waitForSelector('[data-sort-bar]', { timeout: 6000 })
  await h.waitForTimeout(600)
  check('the pass opens on the first of 49', (await h.getAttribute('[data-sort-bar]', 'data-sort-bar')) === '49')
  await h.screenshot({ path: join(shots, 'sort-pass.png') })
  // Simple: plain buttons, no keycaps or keys sheet, the note open to write in with the caret in it, its group quiet over it.
  const bar = await h.evaluate(() => ({ caps: document.querySelectorAll('[data-sort-bar] kbd, [data-sort-bar] [data-kbd], .mf-read footer kbd').length, keys: [...document.querySelectorAll('.mf-read button')].some((one) => /Keys/.test(one.textContent)), words: document.querySelector('[data-sort-bar]')?.innerText.replace(/\s+/g, ' '), writing: !!document.activeElement?.closest('.mf-read .ProseMirror'), hint: /to write/.test(document.querySelector('.mf-read')?.innerText ?? ''), title: document.querySelector('.mf-read h1')?.textContent, from: document.querySelector('[data-read-meta]')?.textContent }))
  check('the sort bar is plain: "49 left", Keep, Move, Bin, no keycaps', /4\s*9 left/.test(bar.words) && /Keep/.test(bar.words) && /Move/.test(bar.words) && /Bin/.test(bar.words) && !bar.caps && !bar.keys && !bar.hint, JSON.stringify(bar))
  check('the note opens with the caret in it, to write', bar.writing)
  // Its page opened on its words, its own title nowhere, and said it came from “pRecipes19”, its number inside Notes.
  check('its title is over its words, and it says it came from Apple Notes', bar.title === 'Recipes note 20' && /Apple Notes/.test(bar.from ?? '') && !/ICNote|pRecipes/.test(bar.from ?? ''), JSON.stringify([bar.title, bar.from]))
  check('tag chips offer the tags you use most, with a +', (await h.locator('[data-sort-tag-pick]').count()) > 0 && (await h.locator('[data-sort-tags] [data-tag-add]').count()) === 1)
  await h.keyboard.type(' (written while sorting)')
  await h.waitForTimeout(700)
  const unsortedIn = unsortedNow
  const importedIds = async () => (await articles()).filter((one) => FROM_NOTES.test(one.title)).map((one) => one.id)
  await h.click('[data-sort-keep]')
  await h.waitForTimeout(800)
  check('Keep keeps it: one fewer to sort', (await unsortedIn()) === 48 && (await h.getAttribute('[data-sort-bar]', 'data-sort-bar')) === '48')
  const wrote = (await Promise.all((await importedIds()).map((id) => v('imports:body', 'captures', id)))).some((one) => /written while sorting/.test(one ?? ''))
  check('what was written in it while sorting is saved', wrote)
  // A tag goes into the note's Properties and its words are left as they are (the owner, 18 Dec; main pass:tag), so it
  // is read there, as the Tags row shows it: this read the words for a written #tag, and failed once tags stopped going in.
  const keptTags = (one) => { try { return (typeof one.fields === 'string' ? JSON.parse(one.fields) : one.fields)?._tags ?? [] } catch { return [] } }
  const taggedWith = async (tag) => (await articles()).filter((one) => FROM_NOTES.test(one.title) && keptTags(one).includes(tag))
  const pick = await h.getAttribute('[data-sort-tag-pick]', 'data-sort-tag-pick')
  await h.click('[data-sort-tag-pick]')
  await h.waitForTimeout(800)
  const chipTagged = await taggedWith(pick)
  check('a tag chip tags it, which sorts it', (await unsortedIn()) === 47 && chipTagged.length >= 1 && chipTagged.every((one) => !one.unsorted), `${pick}: ${chipTagged.length} tagged`)
  // The one tag picker (tag-picker.tsx), as a note's Tags row and a task's open it.
  await h.click('[data-sort-tags] [data-tag-add]')
  await h.waitForSelector('[data-tag-picker] input', { timeout: 3000 })
  await h.keyboard.type('travel')
  await h.waitForTimeout(300)
  await h.keyboard.press('Enter')
  await h.waitForTimeout(800)
  const travel = await taggedWith('travel')
  const travelWords = travel.length ? await v('imports:body', 'captures', travel[0].id) : ''
  check('+ and a typed tag tags it, which sorts it, its words left as they were', (await unsortedIn()) === 46 && travel.length >= 1 && travel.every((one) => !one.unsorted) && !/#travel/.test(travelWords ?? ''), `${await unsortedIn()} left; ${travel.length} tagged #travel`)
  await h.click('[data-sort-bin]')
  await h.waitForTimeout(900)
  const binned = (await importedIds()).length
  check('Bin puts it in the Bin, and it no longer counts', binned === 48 && (await h.getAttribute('[data-sort-bar]', 'data-sort-bar')) === '45', `${binned} left`)
  // ⌘Z takes the Bin back, even with the caret in the next note: the note returns, still to sort.
  await h.keyboard.press('Meta+z')
  await h.waitForTimeout(900)
  check('Undo brings it back, to sort again', (await importedIds()).length === 49 && (await unsortedIn()) === 46)
  // Move opens the one folder picker, over the folders there are (it offered only groups, and said there were none).
  // Shut unused, it shuts alone: Escape ended the whole pass with it.
  await h.click('[data-sort-move]')
  await h.waitForSelector('[data-folder-picker] input', { timeout: 3000 })
  await h.waitForTimeout(400)
  await h.screenshot({ path: join(shots, 'sort-move.png') })
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  check('Escape shuts the folder picker and leaves the pass open', !(await h.$('[data-folder-picker]')) && !!(await h.$('[data-sort-bar]')))
  await h.click('[data-sort-move]')
  await h.waitForSelector('[data-folder-picker] input', { timeout: 3000 })
  await h.keyboard.type('Hist')
  await h.waitForTimeout(300)
  await h.keyboard.press('Enter')
  const leftOnBar = () => h.getAttribute('[data-sort-bar]', 'data-sort-bar').catch(() => null)
  check('Move puts it in the folder picked, and turns to the next', await waitFor(async () => (await leftOnBar()) === '45' && (await unsortedIn()) === 45, 4000), `${await leftOnBar()} on the bar, ${await unsortedIn()} left`)
  await h.keyboard.press('Meta+z')
  check('Undo takes it out of the folder, to sort again', await waitFor(async () => (await leftOnBar()) === '46' && (await unsortedIn()) === 46, 4000), `${await leftOnBar()} on the bar, ${await unsortedIn()} left`)
  await h.keyboard.press('Escape')
  await h.waitForTimeout(800)
  check('Esc ends the pass, and the button rolls to what is left', (await waitFor(() => h.getAttribute('[data-sort-all]', 'data-sort-all', { timeout: 500 }).then((n) => n === '46').catch(() => false), 4000)) === true)
  // Mark all as sorted, and Undo: with none left, the to-sort button goes.
  const everyOne = await importedIds()
  // Every one kept in Writing (sorted), then back to the Inbox, as the pass's Keep and its Undo do.
  const setStatus = (status) => h.evaluate(([ids, to]) => Promise.all(ids.map((id) => window.api.captures.save(id, { status: to }))), [everyOne, status])
  await setStatus('filed')
  check('every note sorted: no to-sort button', await waitFor(async () => !(await h.$('[data-sort-all]')), 4000))
  await setStatus('open')

  // 5. Brought in again: nothing twice.
  await h.evaluate(() => void window.api.importFrom('apple-notes'))
  await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
  check('allowed once, Notes is asked straight away next time', true)
  await h.click('[data-folders-bring]')
  await h.waitForSelector('[data-import-done]', { timeout: 30000 })
  await h.waitForTimeout(400)
  const again = await h.textContent('[data-import-done]')
  check('a second import brings nothing twice', /Nothing new came in/.test(again) && /left alone49/.test(again), again.slice(0, 200))
  await h.keyboard.press('Escape')

  // 5b. A note Notes will not give the words of: named, no empty note made of it, and there the next time (22 Dec: it
  // came in as a title with nothing under it, and was “already here” ever after).
  const letters = ['To Ada', 'To Mary', 'To Emmy'].map((title, n) => ({ ...note('Letters', n), title, html: `<div><h1>${title}</h1></div><div>Dear friend ${n + 1}.</div>` }))
  const bringLetters = async (all) => {
    writeFileSync(notesFile, JSON.stringify({ folders: [...folders, { id: 'folder-Letters', name: 'Letters', notes: all }] }))
    await h.evaluate(() => void window.api.importFrom('apple-notes'))
    await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
    await h.click('[data-folders-all]')
    await h.click('[data-import-folder="Letters"]')
    await h.click('[data-folders-bring]')
    await h.waitForSelector('[data-import-done]', { timeout: 15000 })
    await h.waitForTimeout(400)
    const said = await h.textContent('[data-import-done]')
    await h.keyboard.press('Escape')
    await h.waitForTimeout(300)
    return { said, here: (await articles()).filter((one) => /^To (Ada|Mary|Emmy)$/.test(one.title)).map((one) => one.title).sort().join() }
  }
  const partly = await bringLetters([letters[0], { ...letters[1], html: '', unread: true }, letters[2]])
  check('a note that could not be read is named, and no empty note is made of it', /1 note could not be read out of Notes/.test(partly.said) && partly.said.includes('“To Mary”') && partly.here === 'To Ada,To Emmy', JSON.stringify(partly))
  const whole = await bringLetters(letters)
  check('the next import tries it again and brings it in', whole.here === 'To Ada,To Emmy,To Mary', JSON.stringify(whole))

  // 6. Stopped part way: what came in stays, filed the same way.
  folders.push({ id: 'folder-Long', name: 'Long', notes: Array.from({ length: 60 }, (_, n) => note('Long', n)) })
  writeFileSync(notesFile, JSON.stringify({ folders }))
  await h.evaluate(() => void window.api.importFrom('apple-notes'))
  await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
  // Only the long folder, so the stop lands inside it.
  await h.click('[data-folders-all]')
  await h.click('[data-import-folder="Long"]')
  await h.click('[data-folders-bring]')
  await h.waitForSelector('[data-import-stop]', { timeout: 8000 })
  await h.waitForTimeout(500)
  await h.click('[data-import-stop]')
  await h.waitForSelector('[data-import-done]', { timeout: 15000 })
  await h.waitForTimeout(400)
  const stopped = await h.textContent('[data-import-done]')
  const long = (await articles()).filter((one) => one.title.startsWith('Long note')).length
  check('Stop ends it early and keeps what came in', /Stopped before the end/.test(stopped) && long > 0 && long < 60, `${long} of 60`)
  // A change of mind: “Go on” brings the rest, and its ticket (so “Undo import” too) is of all sixty.
  await h.click('[data-import-go-on]')
  const wholeLot = await waitFor(() => h.evaluate(() => { const said = document.querySelector('[data-import-done]')?.textContent ?? ''; return /^60 notes are in/.test(said) ? said : null }), 15000)
  check('“Go on” carries on from there, and the ticket counts all of it as one', !!wholeLot && !/Stopped before the end/.test(wholeLot) && (await articles()).filter((one) => one.title.startsWith('Long note')).length === 60, String(wholeLot ?? await h.textContent('[data-import-done]').catch(() => 'no ticket')).slice(0, 300))
  await h.keyboard.press('Escape')

  // 7. macOS said no: said plainly, with the way to Privacy settings.
  writeFileSync(notesFile, JSON.stringify({ denied: true, folders: [] }))
  await h.evaluate(() => void window.api.importFrom('apple-notes'))
  await h.waitForSelector('[data-notes-refused="denied"]', { timeout: 8000 })
  const no = await h.textContent('[data-notes-refused]')
  check('a refusal is said plainly, with Privacy settings', /macOS said no/.test(no) && /Open Privacy settings/.test(no) && /Try again/.test(no), no.slice(0, 160))
  await h.waitForTimeout(300)
  await h.screenshot({ path: join(shots, 'apple-refused.png') })
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)

  // 8. Obsidian: the vault, then which folders, each a folder under “Obsidian”.
  await h.evaluate(() => void window.api.importFrom('vault'))
  await h.waitForSelector('[data-vault-picker]', { timeout: 8000 })
  await h.waitForTimeout(300)
  check('the vault picker says how many it would bring in', /^Bring in 10 notes$/.test(await h.textContent('[data-vault-bring]')), await h.textContent('[data-vault-bring]'))
  await h.click('[data-vault-folders]')
  await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
  await h.waitForTimeout(400)
  const vaultRows = await h.$$eval('[data-import-folder]', (all) => all.map((one) => one.textContent))
  check('a folder the Mac will not open is in the list, with why, and cannot be chosen', vaultRows.some((one) => /Locked.*Could not be read: your Mac does not let Haligtree open it/.test(one)) && await h.isDisabled('[data-import-folder="Locked"]'), vaultRows.join(' | '))
  check('the vault\'s folders with counts, the top of it first', vaultRows.length === 5 && vaultRows[0].includes('Garden') && vaultRows.some((one) => one.includes('Projects') && one.includes('4 notes')), vaultRows.join(' | '))
  await h.screenshot({ path: join(shots, 'obsidian-choose.png') })
  // Leave Archive out.
  await h.click('[data-import-folder="Archive"]')
  await h.waitForTimeout(300)
  await h.click('[data-folders-bring]')
  await h.waitForSelector('[data-import-done]', { timeout: 30000 })
  await h.waitForTimeout(500)
  const obsidian = await h.textContent('[data-import-done]')
  check('8 notes in, said as kept in folders under “Obsidian”', /8 notes are in/.test(obsidian) && /kept in .*“Obsidian”/.test(obsidian), obsidian.slice(0, 300))
  check('…and the folder left behind is named with why', /1 folder could not be read.*Locked \(your Mac does not let Haligtree open it\)/.test(obsidian), obsidian.slice(0, 500))
  const keptNow = await folderList()
  const obsidianTop = keptNow.find((one) => one.name === 'Obsidian' && !one.parent)
  // The sandbox's own “Obsidian” folder already holds “Old reading notes”; the import adds to it.
  const og = keptNow.filter((one) => obsidianTop && one.parent === obsidianTop.id && one.name !== 'Old reading notes').map((one) => `${one.name}:${one.notes}`)
  check('a folder per chosen folder under “Obsidian”; Archive left out', og.sort().join() === ['Daily:3', 'Projects:4'].join(), og.join(', '))
  const vaultNotes = (await articles()).filter((one) => /^(Daily|Projects|Archive) \d|^Top note/.test(one.title))
  // The vault's notes too are notes, kept in their folders: still no page of the old kind after a second import.
  const vaultIn = (await h.evaluate(() => window.api.captures.list())).filter((one) => /^(Daily|Projects) \d|^Top note/.test(one.label))
  check('Obsidian writes its 8 notes as notes kept in their folders, and no page of the old kind', (await v('items', 'article')).length === 0 && vaultIn.length === 8 && vaultIn.every((one) => one.status === 'filed'),
    JSON.stringify({ notes: vaultIn.length, statuses: [...new Set(vaultIn.map((one) => one.status))] }))
  await h.keyboard.press('Escape')
  // A note copied out of Obsidian that shows a film too big for a note: said as that, never as not found (22 Dec).
  const filmNote = await h.evaluate(() => window.api.captures.create({ kind: 'note', title: 'The party', body: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'The party' }] }, { type: 'paragraph' }] } }))
  await h.evaluate((id) => window.api.openInHome('capture', id), filmNote)
  await waitFor(() => h.evaluate(() => /The party/.test(document.querySelector('.tiptap.ProseMirror.haligtree-editor')?.textContent ?? '')), 8000)
  await h.locator('.tiptap.ProseMirror.haligtree-editor p').first().click()
  await paste(h, '![[party film.mov]]')
  const film = await waitFor(() => h.evaluate(() => { const said = document.querySelector('.tiptap.ProseMirror.haligtree-editor .tiptap-image-placeholder')?.textContent ?? ''; return /party film/.test(said) ? said : null }), 8000)
  check('a film too big for a note says so, with its size and the most a note takes', /Too big to keep in a note.*party film\.mov, 101 MB \(100 MB is the most\)/.test(film ?? ''), String(film))
  // A link to a note left in the vault, pressed: the file will not open, then the whole vault will not. Each is said as
  // it is, and the first makes no empty page (22 Dec: either was “nothing named this in your book yet”).
  const pointing = await h.evaluate(() => window.api.captures.create({ kind: 'note', title: 'Two links', body: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Two links' }] },
    { type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: '', label: 'Archive 1' } }, { type: 'text', text: ' and ' }, { type: 'noteLink', attrs: { id: '', label: 'Archive 2' } }] }] } }))
  const press = async (name) => {
    await h.evaluate((id) => window.api.openInHome('capture', id), pointing)
    await h.locator('.tiptap.ProseMirror.haligtree-editor .tiptap-note-link', { hasText: name }).first().click()
  }
  chmodSync(join(vault, 'Archive', 'Archive 1.md'), 0o000)
  await press('Archive 1')
  const refusedFile = await waitFor(() => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).find((one) => /did not go through/.test(one ?? '')) ?? null), 8000)
  check('a vault note that will not open: the link says why, and makes no empty page', /your Mac does not let Haligtree use .*Archive 1\.md/.test(refusedFile ?? '') && !(await articles()).some((one) => one.title === 'Archive 1'), String(refusedFile))
  chmodSync(vault, 0o000)
  await press('Archive 2')
  const refusedVault = await waitFor(() => h.evaluate(() => /A new note:[^.]*\./.exec(document.body.innerText)?.[0] ?? null), 8000)
  check('a vault that will not open: the new note says so, never “nothing named this”', /could not be read at .*Garden \(your Mac does not let Haligtree open it\)/.test(refusedVault ?? ''), String(refusedVault))
  chmodSync(vault, 0o755)
  // The one failure staged above (a file that will not open) is the walk's own doing.
  c.errors.splice(0, c.errors.length, ...c.errors.filter((one) => !/vault:bring.*EACCES/.test(one)))
  check('no page errors', !c.errors.length, c.errors.join(' | '))

  // Dark, for the look.
  await h.keyboard.press('Escape')
  await c.theme('dark')
  await go('articles')
  await h.waitForTimeout(800)
  await h.screenshot({ path: join(shots, 'writing-dark.png') })
  await h.evaluate(() => void window.api.importFrom('vault'))
  await h.waitForSelector('[data-vault-picker]', { timeout: 8000 })
  await h.click('[data-vault-folders]')
  await h.waitForSelector('[data-import-folders="choose"]', { timeout: 8000 })
  await h.waitForTimeout(400)
  await h.screenshot({ path: join(shots, 'obsidian-choose-dark.png') })
} finally {
  chmodSync(vault, 0o755)
  chmodSync(join(vault, 'Locked'), 0o755)
  await c.close()
}
console.log(`${results.filter(Boolean).length}/${results.length} passed; shots in ${shots}`)
process.exit(results.every(Boolean) ? 0 : 1)
