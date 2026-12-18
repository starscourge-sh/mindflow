// The one-time move of Writing's pages into notes (src/main/one-note.ts), tried on copies of the owner's books.
// Run with: node scripts/one-note-dry.mjs [books folder]
// Each book (default: qa/local.noindex/book-master/books/*/haligtree.db) is copied, with its -wal, into a temporary
// folder; the move runs on the copy and its counts are printed before and after. The originals are only ever copied.
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { oneNote } from '../src/main/one-note.ts'
import { versionTriggers } from '../src/main/version-rule.ts'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const books = process.argv[2] ?? join(repo, 'qa/local.noindex/book-master/books')
const work = mkdtempSync(join(tmpdir(), 'one-note-dry-'))
const counts = (db) => {
  const n = (sql) => Number(db.prepare(sql).get().n)
  const tiers = Object.fromEntries(db.prepare('select tier, count(*) as n from nuggets group by tier').all().map((row) => [row.tier, Number(row.n)]))
  return { captures: n('select count(*) as n from captures'), nuggets: n('select count(*) as n from nuggets'), tiers, versions: n('select count(*) as n from versions') }
}
try {
  for (const name of readdirSync(books)) {
    const from = join(books, name, 'haligtree.db')
    if (!existsSync(from)) continue
    const to = join(work, name)
    for (const end of ['', '-wal', '-shm']) if (existsSync(from + end)) cpSync(from + end, join(to, 'haligtree.db' + end), { recursive: false })
    const db = new DatabaseSync(join(to, 'haligtree.db'))
    const before = counts(db)
    const started = performance.now()
    const told = oneNote(db, { backupDir: join(to, 'backup'), versionTriggers })
    const took = Math.round(performance.now() - started)
    const after = counts(db)
    const pages = before.tiers.article ?? 0
    console.log(`${name}: ${told.moved ? 'moved' : `not moved (${told.why})`} in ${took} ms`)
    console.log(`  notes    ${before.captures} + ${pages} pages = ${after.captures}`)
    console.log(`  gems etc ${before.nuggets} - ${pages} = ${after.nuggets}  before ${JSON.stringify(before.tiers)}  after ${JSON.stringify(after.tiers)}`)
    console.log(`  versions ${before.versions} = ${after.versions}`)
    const kept = (sql) => { try { return Number(db.prepare(sql).get().n) } catch { return 'no table' } }
    console.log(`  Start fresh's archive as notes: ${kept("select count(*) as n from fresh_away where kind = 'capture'")}; words-a-day rows as notes: ${kept("select count(*) as n from word_days where kind = 'capture'")}; Feed days still naming a page: ${kept(`select count(*) as n from feed_days where instr(keys, '"article:') > 0`)}`)
    console.log(`  links left: ${Number(db.prepare(`select (select count(*) from captures where instr(body, '"article:') + instr(body, '@article:') > 0)
      + (select count(*) from nuggets where instr(body, '"article:') + instr(body, '@article:') > 0)
      + (select count(*) from versions where instr(body, '"article:') + instr(body, '@article:') > 0) as n`).get().n)}`)
    console.log(`  by status: ${JSON.stringify(Object.fromEntries(db.prepare(`select status, count(*) as n from captures where id in (select value from json_each(coalesce((select value from settings where key = 'oneNote'), '{}'), '$.ids')) group by status`).all().map((row) => [row.status, Number(row.n)])))}`)
    db.close()
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
