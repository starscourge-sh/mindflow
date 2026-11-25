// Someone leaving for Obsidian, or just making sure they could, exports a copy of a real book: every note, page,
// gem and deck is there as a file and counted against the book; every [[link]] and picture points at something that
// is there; the JSON is the whole book; the plug pulled mid-export leaves nothing that looks whole; a folder that
// cannot be written to says so plainly and leaves nothing behind.
//
//   qa/run-one.sh out-gate export-trust+book            (a copy of qa/local.noindex/book-master, never the real folder)
//
// The book master in qa/local.noindex has no pictures (its assets/ folders are empty), so a run on it proves nothing
// about pictures, and says so ("pictures: 0 in the book store"). To prove them, make a master that has them: copy a
// data folder WITH each book's assets/ (never the real one in place; a copy, e.g. `cp -cR` of a backup or an old
// copy) to a folder of its own and run
//   BOOK_MASTER=<that folder> qa/run-one.sh out-gate export-trust+book
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { sandbox } from './sandbox-lib.mjs'

const fails = []
const check = (ok, name, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)?.slice(0, 400)}`}`); if (!ok) fails.push(name) }
const pick = (electron, folder) => electron.evaluate(({ dialog }, folder) => void (dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })), folder)
const count = (file, sql) => { const db = new DatabaseSync(`file:${file}?mode=ro`, { readOnly: true }); try { return Number(db.prepare(sql).get().n) } catch { return 0 } finally { db.close() } }
const made = []
const folder = () => { const one = mkdtempSync(join(tmpdir(), 'haligtree-export-')); made.push(one); return one }

let c = await sandbox({ width: 1100, height: 800, seeded: false })
try {
  const { v, electron } = c
  await v('settings:set', { sounds: false, hintRate: 0 })
  const book = join(await electron.evaluate(({ app }) => app.getPath('userData')), 'haligtree.db')

  // --- The export, counted against the book ----------------------------------------------------------------------
  const into = folder()
  await pick(electron, into)
  const done = await v('export')
  check(!!done?.folder && !!done.checked, 'the export ends with what it counted', done)
  const out = done?.folder ?? ''
  const files = out ? readdirSync(out, { recursive: true }).map(String) : []
  const md = files.filter((name) => name.endsWith('.md'))
  const under = (top) => md.filter((name) => name.startsWith(`${top}/`)).length
  const notes = count(book, "select count(*) as n from captures where status != 'discarded'")
  const kept = count(book, "select count(*) as n from nuggets where binned_at is null and superseded_by is null and tier not in ('goal', 'deck', 'card')")
  const cards = count(book, "select count(*) as n from nuggets where binned_at is null and superseded_by is null and tier = 'card'")
  // A note, page or gem in a folder sits in Writing/, Gems/ or Notes/ under that folder's path.
  check(under('Notes') + under('Writing') + under('Gems') === notes + kept, 'every note, page and gem in the book is a file', { files: under('Notes') + under('Writing') + under('Gems'), book: notes + kept })
  const callouts = md.filter((name) => name.startsWith('Decks/')).reduce((sum, name) => sum + (readFileSync(join(out, name), 'utf8').match(/^> \[!card\]- /gm) ?? []).length, 0)
  check(callouts === cards, 'every review card is in a deck file, question showing and answer folded', { callouts, cards })
  check(existsSync(join(out, 'README.md')), 'a readme says what each part is', files.slice(0, 5))
  const json = out ? JSON.parse(readFileSync(join(out, 'haligtree.json'), 'utf8')) : {}
  check(json.captures?.length === count(book, 'select count(*) as n from captures') && json.nuggets?.length === count(book, 'select count(*) as n from nuggets'), 'the JSON holds the whole book, row for row', { captures: json.captures?.length, nuggets: json.nuggets?.length })

  // Every [[link]] goes to a file in the export; every picture a note points at is there.
  const stems = new Set(md.map((name) => basename(name, '.md')))
  const broken = []
  const missing = []
  const store = join(dirname(book), 'assets')
  let absent = 0
  for (const name of md) {
    // Code is not a link in Obsidian: fenced blocks and `inline code` left out before links are read.
    // "\[\[" is brackets kept as words (a "[[" typed in a note), which Obsidian shows as words, not a link.
    const text = readFileSync(join(out, name), 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').replace(/\\\[\\\[/g, '')
    for (const [, link] of text.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) if (!stems.has(link.trim())) broken.push(`${name} → ${link}`)
    // A file path only, its #page or #fragment left off (a PDF link lands on a page), as a person's Markdown app reads it.
    for (const [, src] of text.matchAll(/\]\(((?:\.\.\/)*assets\/[^)\s#]+)(?:#[^)\s]*)?\)/g)) {
      // Counted against the book's own store: a picture the book itself no longer has cannot be exported (a copied book without its pictures).
      const file = basename(decodeURIComponent(src))
      if (existsSync(join(store, file)) && !existsSync(resolve(join(out, dirname(name)), decodeURIComponent(src)))) missing.push(`${name} → ${src}`)
      else if (!existsSync(join(store, file))) absent += 1
    }
  }
  check(!broken.length, 'every link opens a note that is in the export', { count: broken.length, first: broken.slice(0, 12) })
  // Said every run, so a run on a book without its pictures never reads as proof that pictures export.
  const inStore = existsSync(store) ? readdirSync(store).filter((one) => !/\.(tmp|part)$/.test(one)).length : 0
  const exported = existsSync(join(out, 'assets')) ? readdirSync(join(out, 'assets')).length : 0
  console.log(`pictures: ${inStore} in the book store, ${exported} exported; ${absent} picture links point at files the store does not have`)
  check(exported >= inStore, 'every picture and file in the book store is in the export', { inStore, exported })
  check(!missing.length, 'every picture a note shows is in the export', { count: missing.length, first: missing.slice(0, 4) })
  check(!readdirSync(into).some((name) => /unfinished/.test(name)), 'nothing unfinished is left beside it', readdirSync(into))

  // --- A folder that cannot be written to ------------------------------------------------------------------------
  const locked = folder()
  chmodSync(locked, 0o555)
  await pick(electron, locked)
  const refused = await v('export')
  chmodSync(locked, 0o755)
  check(/can't be written to/.test(refused?.failed ?? ''), 'a read-only folder is said plainly', refused)
  check(readdirSync(locked).length === 0, 'and nothing is left in it', readdirSync(locked))

  // --- The plug pulled mid-export --------------------------------------------------------------------------------
  const cut = folder()
  await pick(electron, cut)
  void v('export').catch(() => undefined)
  let caught = false
  for (let n = 0; n < 1000 && !caught; n++) {
    caught = readdirSync(cut).some((name) => /unfinished/.test(name))
    if (!caught) await new Promise((done) => setTimeout(done, 5))
  }
  electron.process().kill('SIGKILL')
  await new Promise((done) => setTimeout(done, 500))
  console.log(caught ? '(the kill landed while the export was being written)' : '(the export finished before the kill landed)')
  const after = readdirSync(cut)
  // Whatever is there either says it is unfinished or was finished and counted before it got its name.
  check(caught ? after.every((name) => /unfinished/.test(name)) : true, 'a cut export is never left under a name that looks whole', after)
  await c.close()

  c = await sandbox({ width: 1100, height: 800, seeded: false })
  await pick(c.electron, cut)
  const again = await c.v('export')
  check(!!again?.checked && readdirSync(cut).every((name) => !/unfinished/.test(name)), 'exporting there again clears the cut one and finishes whole', readdirSync(cut))
} catch (error) {
  fails.push('threw: ' + error.message.split('\n')[0])
  console.log('threw', error.message.split('\n').slice(0, 8).join(' '))
} finally {
  await c.close()
  for (const one of made) { try { chmodSync(one, 0o755) } catch {} rmSync(one, { recursive: true, force: true }) }
}
console.log(fails.length ? `FAIL ${fails.length}: ${fails.join('; ')}` : 'PASS export trust')
process.exit(fails.length ? 1 : 0)
