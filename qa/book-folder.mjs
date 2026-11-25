// An everyday writer keeps their book as a real folder (work list part 2, item 13; main/book-folder.ts): they turn on
// Settings › Import and backups › "Book as a folder", and the folder matches the book after each thing they do:
// a new page lands at the top under its title, a rename moves its file, a move into a folder moves it there, a file
// they delete in Finder comes back, a page put in the Bin leaves the folder (its emptied folder with it), and once
// turned off nothing more is written.
// The folder is a throwaway one (HALIGTREE_BOOK_FOLDER); the app refuses the real ~/Documents/Haligtree under test.
//   qa/run-one.sh out-gate book-folder                  (QA_SHOTS=<folder> for a picture of the Settings row)
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const root = mkdtempSync(join(tmpdir(), 'haligtree-book-folder-'))
process.env.HALIGTREE_BOOK_FOLDER = root
const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 800 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
// At most 15 s for each change to land (the folder is written about 3 s after the book stops changing).
const until = async (ask) => { for (let i = 0; i < 150; i++) { if (await ask()) return true; await wait(100) } return !!(await ask()) }
const book = join(root, 'Sandbox')
const at = (name) => join(book, name)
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

  // Renamed: the file moves with it.
  await v('item:save', page, { title: 'Seneca, letters' })
  check('a rename moves its file, the old name gone', await until(() => existsSync(at('Seneca, letters.md')) && !existsSync(at('Letters from Seneca.md'))), { old: existsSync(at('Letters from Seneca.md')) })

  // Moved into a folder: a folder in the book is a folder here.
  const stoics = await v('folders:make', 'Stoics', null)
  await v('folders:file', [{ type: 'article', id: page }], stoics)
  check('moved into a folder, the file moves into that folder', await until(() => existsSync(at('Stoics/Seneca, letters.md')) && !existsSync(at('Seneca, letters.md'))), { top: existsSync(at('Seneca, letters.md')) })

  // Deleted in Finder: the book is the one to trust, so it is written again.
  rmSync(at('Stoics/Seneca, letters.md'))
  check('a file deleted in the folder is written back', await until(() => read('Stoics/Seneca, letters.md').includes('Begin at once to live.')), null)

  // Put in the Bin: it leaves the folder, and the folder it emptied goes too.
  await v('bin:put', page)
  check('a page in the Bin leaves the folder', await until(() => !existsSync(at('Stoics/Seneca, letters.md'))), null)
  check('the folder it emptied goes with it', await until(() => !existsSync(at('Stoics'))), null)

  // Turned off: the files stay, nothing more is written.
  await row.getByRole('switch').click()
  const after = await v('article:new')
  await v('item:save', after, { title: 'Written after', body: body('Not kept.') })
  await wait(7000)
  check('turned off, nothing more is written and the files stay', !existsSync(at('Written after.md')) && existsSync(at('README.md')), null)
} finally {
  await c.close()
  rmSync(root, { recursive: true, force: true })
}
done()
