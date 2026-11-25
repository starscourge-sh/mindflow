// An everyday writer keeps their book as a real folder (work list part 2, item 13; main/book-folder.ts): they turn on
// Settings › Import and backups › "Book as a folder", and the folder matches the book after each thing they do:
// a new page lands at the top under its title, a rename and a move into a folder rename its file on disk (so
// Obsidian keeps its links and history; a move is the very same file), a file they delete in Finder comes back, a page put in the Bin leaves the
// folder (its emptied folder with it), "Change…" keeps the book in a folder they pick, and once turned off nothing
// more is written.
// The folder is a throwaway one (HALIGTREE_BOOK_FOLDER); the app refuses the real ~/Documents/Haligtree under test.
//   qa/run-one.sh out-gate book-folder                  (QA_SHOTS=<folder> for a picture of the Settings row)
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const root = mkdtempSync(join(tmpdir(), 'haligtree-book-folder-'))
process.env.HALIGTREE_BOOK_FOLDER = root
const picked = mkdtempSync(join(tmpdir(), 'haligtree-book-picked-'))
const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 800 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
// At most 15 s for each change to land (the folder is written about 3 s after the book stops changing).
const until = async (ask) => { for (let i = 0; i < 150; i++) { if (await ask()) return true; await wait(100) } return !!(await ask()) }
const book = join(root, 'Sandbox')
const at = (name) => join(book, name)
const inode = (name) => (existsSync(at(name)) ? statSync(at(name)).ino : -1)
const read = (name) => (existsSync(at(name)) ? readFileSync(at(name), 'utf8') : '')
try {
  await v('settings:set', { hintRate: 0, sounds: false })
  await c.go('settings')
  await wait(600)
  await h.click('[data-section="Import and backups"]').catch(() => {})
  await wait(600)
  const row = h.locator('[data-setting]', { hasText: 'Book as a folder' })
  const words = await row.textContent()
  check('the row says where it writes, before it is on', words?.includes(root.replace(/^\/Users\/[^/]+/, '~')) || words?.includes(root), words)
  await row.getByRole('switch').click()
  check('the book is written there once turned on, with a readme and its list of files', await until(() => existsSync(at('README.md')) && existsSync(at('.haligtree-folder.json'))), root)
  await until(async () => /updated/.test((await row.textContent()) ?? ''))
  if (process.env.QA_SHOTS) await h.screenshot({ path: join(process.env.QA_SHOTS, 'book-folder-row.png') })
  check('the row then says how many files and when', /\d+ files? · updated/.test((await row.textContent()) ?? ''), await row.textContent())

  // A new page, at the top under its own title, its words and its properties in front matter.
  const page = await v('article:new')
  const body = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
  await v('item:save', page, { title: 'Letters from Seneca', body: body('Begin at once to live.') })
  check('a new page is a file at the top, named by its title', await until(() => read('Letters from Seneca.md').includes('Begin at once to live.')), read('Letters from Seneca.md'))
  check('its properties sit in front matter', /^---\n[\s\S]*title: "Letters from Seneca"[\s\S]*\n---\n/.test(read('Letters from Seneca.md')), read('Letters from Seneca.md').slice(0, 200))

  // Renamed: the file is renamed on disk, then its words say the new title.
  await v('item:save', page, { title: 'Seneca, letters' })
  check('a rename moves its file, the old name gone', await until(() => read('Seneca, letters.md').includes('# Seneca, letters') && !existsSync(at('Letters from Seneca.md'))), { old: existsSync(at('Letters from Seneca.md')) })

  // Moved into a folder: a folder in the book is a folder here, and it is the same file, renamed (its words unchanged).
  const file = inode('Seneca, letters.md')
  const stoics = await v('folders:make', 'Stoics', null)
  await v('folders:file', [{ type: 'article', id: page }], stoics)
  check('moved into a folder, the file moves into that folder', await until(() => existsSync(at('Stoics/Seneca, letters.md')) && !existsSync(at('Seneca, letters.md'))), { top: existsSync(at('Seneca, letters.md')) })
  check('the move renamed that same file on disk rather than writing a new one', inode('Stoics/Seneca, letters.md') === file, JSON.stringify({ before: file, after: inode('Stoics/Seneca, letters.md') }))

  // Deleted in Finder: the book is the one to trust, so it is written again.
  rmSync(at('Stoics/Seneca, letters.md'))
  check('a file deleted in the folder is written back', await until(() => read('Stoics/Seneca, letters.md').includes('Begin at once to live.')), null)

  // Put in the Bin: it leaves the folder, and the folder it emptied goes too.
  await v('bin:put', page)
  check('a page in the Bin leaves the folder', await until(() => !existsSync(at('Stoics/Seneca, letters.md'))), null)
  check('the folder it emptied goes with it', await until(() => !existsSync(at('Stoics'))), null)

  // Their own file already there (an Obsidian note called "Meditations.md"): a page of the same name never writes
  // over it; the page lands beside it as "Meditations (Haligtree).md", and stays there as it changes.
  writeFileSync(at('Meditations.md'), 'My own notes on Marcus.\n')
  const theirs = statSync(at('Meditations.md')).mtimeMs
  const same = await v('article:new')
  await v('item:save', same, { title: 'Meditations', body: body('Waste no more time arguing.') })
  check('a page named like their own file lands beside it, under a name of its own', await until(() => read('Meditations (Haligtree).md').includes('Waste no more time arguing.')), read('Meditations (Haligtree).md'))
  await v('item:save', same, { body: body('Waste no more time arguing what a good man should be. Be one.') })
  check('and is kept there as it changes', await until(() => read('Meditations (Haligtree).md').includes('Be one.')), read('Meditations (Haligtree).md'))
  check('their own file is never written over', read('Meditations.md') === 'My own notes on Marcus.\n' && statSync(at('Meditations.md')).mtimeMs === theirs, read('Meditations.md'))

  // "Change…": the book kept in a folder they pick (an empty one is used as it is). The pick is stood in for Finder's.
  await c.electron.evaluate(({ dialog }, folder) => void (dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })), picked)
  await row.getByRole('button', { name: 'Change…' }).click()
  check('"Change…" keeps the book in the folder they picked', await until(() => existsSync(join(picked, 'README.md'))), picked)
  check('the row then names that folder', await until(async () => ((await row.textContent()) ?? '').includes(picked.split('/').pop())), await row.textContent())

  // Turned off: the files stay, nothing more is written.
  await row.getByRole('switch').click()
  const after = await v('article:new')
  await v('item:save', after, { title: 'Written after', body: body('Not kept.') })
  await wait(7000)
  check('turned off, nothing more is written and the files stay', !existsSync(join(picked, 'Written after.md')) && existsSync(join(picked, 'README.md')), null)
} finally {
  await c.close()
  rmSync(root, { recursive: true, force: true })
  rmSync(picked, { recursive: true, force: true })
}
done()
