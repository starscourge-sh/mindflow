// Rebuilds qa/local.noindex/book-master (the data folder "+book" probes copy, see qa/run-one.sh) from copies of
// every book the owner has: the books on the shelf and the whole copies kept under "deleted books".
//   node qa/make-book-master.mjs [destination]
// Only reads the owner's folders. Each database (with its -wal) is cloned into a temp folder first, and SQLite opens
// that clone, never the original, to write one clean file into the master. Pictures and other files stay behind:
// the master holds each book's database, its own books.json, and nothing else.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dest = resolve(process.argv[2] ?? join(root, 'qa/local.noindex/book-master'))
const real = join(homedir(), 'Library/Application Support/haligtree')
const shelf = JSON.parse(readFileSync(join(real, 'books.json'), 'utf8'))
const backupRoots = [shelf.backupFolder, join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/haligtree'), join(real, 'backups')]
if (dest.startsWith(real) || backupRoots.some((b) => b && dest.startsWith(b))) throw new Error(`Refusing to write inside the owner's folders: ${dest}`)

/** Every book to copy: [id, name, folder holding its haligtree.db, colour, made on]. */
const books = []
for (const b of shelf.books ?? []) books.push([b.id, b.name, join(real, 'books', b.id), b.color, b.createdAt])
if (!shelf.defaultGone && existsSync(join(real, 'haligtree.db'))) books.push(['b-d0fa017b00', 'My book', real])
for (const base of backupRoots) {
  const gone = base && join(base, 'deleted books')
  if (!gone || !existsSync(gone)) continue
  for (const folder of readdirSync(gone)) {
    const m = folder.match(/^(.*) (\d{4}-\d{2}-\d{2}) (\S+)$/)
    if (!m || !existsSync(join(gone, folder, 'haligtree.db'))) continue
    const id = m[3] === 'default' ? 'b-d0fa017b00' : m[3]
    if (!books.some(([known]) => known === id)) books.push([id, m[1], join(gone, folder), undefined, `${m[2]}T09:00:00.000Z`])
  }
}

const making = `${dest}.making`
rmSync(making, { recursive: true, force: true })
// The clones sit in a folder Spotlight skips (its name ends .noindex): indexing copies of the owner's book took the
// Mac's load to 300 on 12 Dec.
mkdirSync(join(tmpdir(), 'haligtree-qa.noindex'), { recursive: true })
const scratch = mkdtempSync(join(tmpdir(), 'haligtree-qa.noindex', 'book-master-'))
const sql = (db, ...args) => execFileSync('sqlite3', [db, ...args], { encoding: 'utf8' }).trim()
try {
  for (const [id, name, from] of books) {
    const clone = join(scratch, id)
    mkdirSync(clone)
    for (const f of ['haligtree.db', 'haligtree.db-wal']) if (existsSync(join(from, f))) cpSync(join(from, f), join(clone, f))
    const into = join(making, 'books', id)
    mkdirSync(into, { recursive: true })
    sql(join(clone, 'haligtree.db'), `.backup '${join(into, 'haligtree.db')}'`)
    const ok = sql(join(into, 'haligtree.db'), 'PRAGMA quick_check')
    const notes = sql(join(into, 'haligtree.db'), "SELECT count(*) FROM captures")
    console.log(`${name} (${id}): ${notes} rows in captures, check ${ok}, from ${from}`)
    if (ok !== 'ok') throw new Error(`${name}'s copy failed its check: ${ok}`)
  }
  const [first] = books
  writeFileSync(join(making, 'books.json'), JSON.stringify({
    books: books.map(([id, name, , color, made]) => ({ id, name, createdAt: made ?? new Date().toISOString(), ...(color ? { color } : {}) })),
    last: first[0], order: books.map(([id]) => id), defaultGone: true,
  }, null, 2))
  rmSync(dest, { recursive: true, force: true })
  renameSync(making, dest)
  console.log(`${books.length} books in ${dest}`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
  rmSync(making, { recursive: true, force: true })
}
