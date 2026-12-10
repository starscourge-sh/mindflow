// Someone who keeps years of notes wants to know the daily copies can be trusted, on a copy of real books:
// two days of writing, each day's copy read back and counted against the book; a note deleted for good and brought
// back from the copy; the whole book restored from a copy and compared with it row for row; the plug pulled
// mid-backup, then the app started again; a backup folder that cannot be written to, said plainly; Settings saying
// when the copy was checked, not only made. Three real paintings put in a note: each is in the backup, and in the book
// restored from it, byte for byte, and opens there as a picture; a restore into a folder that refuses says so.
//
//   qa/run-one.sh out-gate backup-trust+book            (a copy of qa/local.noindex/book-master, never the real folder)
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { sandbox } from './sandbox-lib.mjs'

const DATA = process.env.QA_DATA
const fails = []
const check = (ok, name, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)?.slice(0, 300)}`}`); if (!ok) fails.push(name) }
const key = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const today = key(new Date())
const yesterday = key(new Date(Date.now() - 86400000))
const look = (file) => new DatabaseSync(`file:${file}?mode=ro`, { readOnly: true })
const whole = (file) => { const db = look(file); try { return String(Object.values(db.prepare('pragma quick_check').get())[0]) === 'ok' } catch { return false } finally { db.close() } }
const rowsOf = (file, sql) => { const db = look(file); try { return db.prepare(sql).all() } finally { db.close() } }
const NOTES = "select id, body from captures where status != 'discarded' order by id"
/** Every stored table compared, rows sorted as text: the tables that differ. */
const differ = (a, b) => {
  const one = look(a), two = look(b)
  try {
    const names = (db) => db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and coalesce(sql, '') not like 'create virtual%' order by name").all().map((row) => row.name)
    const text = (db, name) => db.prepare(`select * from "${name}"`).all().map((row) => JSON.stringify(row, (_, v) => (typeof v === 'bigint' ? String(v) : v instanceof Uint8Array ? Buffer.from(v).toString('base64') : v))).sort().join('\n')
    const right = new Set(names(two))
    return names(one).filter((name) => !right.has(name) || text(one, name) !== text(two, name))
  } finally { one.close(); two.close() }
}
/** Three of the app's own landscapes, real pictures of different sizes. */
const PAINTINGS = ['the-oxbow', 'hay-wain', 'cotopaxi'].map((name) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src/renderer/src/assets/scenery', `${name}.webp`)))
const paragraph = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

if (!DATA) throw new Error('QA_DATA is not set: run through qa/run-one.sh with +book')
// Only on a copy of a real book (run-one.sh's +book): the sandbox has none of the pictures and years of notes this reads.
if (!existsSync(join(DATA, 'books.json'))) { console.log('SKIP  backup-trust needs a copy of a real book: qa/run-one.sh out-gate backup-trust+book'); process.exit(0) }
let c = await sandbox({ width: 1100, height: 800, seeded: false })
let where = ''
let dir = ''
try {
  const { h, v, electron } = c
  await v('settings:set', { sounds: false, hintRate: 0 })
  where = String(await v('backups:where')).replace(/^~/, homedir())
  if (!where.startsWith(DATA)) throw new Error(`refusing: backups go to ${where}, outside this run's copy`)
  dir = join(where, 'database')
  const book = join(await electron.evaluate(({ app }) => app.getPath('userData')), 'haligtree.db')

  // --- Day one: a thought written, a backup made, the copy read back and counted ----------------------------------
  const first = await h.evaluate((doc) => window.api.captures.create({ body: doc }), paragraph('Day one: the Lindisfarne Gospels were made on an island'))
  // Three paintings dropped into a note, stored the way a pasted picture is (content-named in the book's assets).
  const srcs = await h.evaluate(async (all) => Promise.all(all.map((bytes) => window.api.saveImage('image/webp', new Uint8Array(bytes)))), PAINTINGS.map((bytes) => [...bytes]))
  const pictures = srcs.map((src) => String(src).split('/').pop())
  await h.evaluate((all) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Three landscapes to remember' }] }, ...all.map((src) => ({ type: 'image', attrs: { src } }))] } }), srcs)
  check(pictures.length === 3 && pictures.every((name) => /^[a-f0-9]{64}\.webp$/.test(name ?? '')), 'three pictures are kept in the book', srcs)
  /** Each picture at `folder` is the very bytes that went in, and the page can draw it: its widths, 0 for one that fails. */
  const sameAndOpens = async (folder) => {
    const files = pictures.map((name) => join(folder, name))
    const same = files.every((file, n) => existsSync(file) && readFileSync(file).equals(PAINTINGS[n]))
    const widths = same ? await h.evaluate(async (all) => Promise.all(all.map(async (bytes) => (await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/webp' })).catch(() => ({ width: 0 }))).width)), files.map((file) => [...readFileSync(file)])) : []
    return { same, widths }
  }
  let status = await v('backups:now')
  check(!status.failing && status.checked?.matched === true, 'a backup is checked row for row against the book when it is made', status)
  const backedUp = await sameAndOpens(join(where, 'assets'))
  check(backedUp.same && backedUp.widths.every((w) => w >= 1600), 'the backup holds each picture byte for byte, and each opens', backedUp)
  const copyToday = join(dir, `haligtree-${today}.db`)
  check(existsSync(`${copyToday}.checked.json`), 'what was proven is kept beside the copy', readdirSync(dir))
  // As if that copy were made yesterday: the next one is today's.
  renameSync(copyToday, join(dir, `haligtree-${yesterday}.db`))
  renameSync(`${copyToday}.checked.json`, join(dir, `haligtree-${yesterday}.db.checked.json`))

  // --- Day two: more writing, and today's copy -------------------------------------------------------------------
  const second = await h.evaluate((doc) => window.api.captures.create({ body: doc }), paragraph('Day two: vellum is calfskin, scraped thin'))
  await h.waitForTimeout(600)
  status = await v('backups:now')
  check(status.checked?.matched === true && existsSync(copyToday), 'day two has its own checked copy', status)
  const dayOne = rowsOf(join(dir, `haligtree-${yesterday}.db`), NOTES).map((row) => row.id)
  const dayTwo = rowsOf(copyToday, NOTES).map((row) => row.id)
  check(dayOne.includes(first) && !dayOne.includes(second), 'day one’s copy holds day one’s note and not day two’s', { first: dayOne.includes(first), second: dayOne.includes(second) })
  check(dayTwo.includes(first) && dayTwo.includes(second), 'day two’s copy holds both', { first: dayTwo.includes(first), second: dayTwo.includes(second) })
  check(whole(join(dir, `haligtree-${yesterday}.db`)) && whole(copyToday), 'both copies open and read whole', null)
  // Every note, page, gem, card, highlight and review in the book is in today's copy, word for word.
  for (const [name, sql] of [
    ['notes', NOTES],
    ['pages, gems and cards', 'select id, tier, title, body, prompt from nuggets order by id'],
    ['highlights', 'select * from pdf_highlights'],
    ['reviews', 'select * from review_log']
  ]) {
    let live, copy
    const sorted = (file) => rowsOf(file, sql).map((row) => JSON.stringify(row)).sort().join('\n')
    try { live = sorted(book); copy = sorted(copyToday) } catch (error) { live = copy = `missing: ${error.message}` }
    check(live === copy, `today’s copy holds every one of the book’s ${name}`, { live: live.length, copy: copy.length })
  }

  // --- Settings says when it was checked --------------------------------------------------------------------------
  await c.go('settings')
  await h.evaluate(() => document.querySelector('[data-section="Import and backups"]')?.click())
  await h.waitForTimeout(700)
  const said = await h.evaluate(() => { const one = document.querySelector('[data-backup-checked]'); one?.scrollIntoView({ block: 'center' }); return { state: one?.getAttribute('data-backup-checked'), text: one?.textContent ?? '' } })
  check(said.state === 'matched' && /^Checked just now: it opens, and holds every row the book had/.test(said.text), 'Settings says when the copy was checked, and what was proven', said)
  if (process.env.QA_SHOTS) await h.screenshot({ path: join(process.env.QA_SHOTS, 'backup-checked.png') })

  // --- A note deleted for good, brought back from the copy -------------------------------------------------------
  // To the Bin the way a note's own menu sends it (captures.ts: a capture is binned by its status), then out of it for good.
  await h.evaluate((id) => window.api.captures.save(id, { status: 'discarded', bin: true }), second)
  await v('bin:forget', 'capture', second)
  check(!rowsOf(book, NOTES).some((row) => row.id === second), 'the note is gone from the book for good', second)
  const listed = await v('snapshots:rows', today)
  const there = listed.find((row) => row.id === second)
  const brought = there ? await v('snapshots:bring', today, there.table, there.id) : null
  const back = brought?.id ? rowsOf(book, `select body from captures where id = '${brought.id}'`)[0] : null
  check(!!back && String(back.body).includes('vellum is calfskin'), 'it comes back from today’s copy with its words', { listed: !!there, brought })

  // --- The whole book restored from the copy, compared row for row ----------------------------------------------
  const restored = await v('snapshots:restore', today)
  const restoredFile = restored ? join(DATA, 'books', restored, 'haligtree.db') : ''
  check(!!restored && existsSync(restoredFile), 'the copy becomes a new book on the shelf', restored)
  if (restoredFile) check(differ(copyToday, restoredFile).length === 0, 'the restored book matches its copy in every table, row for row', differ(copyToday, restoredFile))
  const restoredPictures = restored ? await sameAndOpens(join(DATA, 'books', restored, 'assets')) : { same: false }
  check(restoredPictures.same && restoredPictures.widths.every((w) => w >= 1600), 'the restored book has every picture, byte for byte, and each opens', restoredPictures)

  // --- A restore into a folder that refuses says why, not the sandbox's polite no ---------------------------------
  chmodSync(join(DATA, 'books'), 0o555)
  const refused = await v('snapshots:restore', today).finally(() => chmodSync(join(DATA, 'books'), 0o755))
  check(/can't be written to/.test(refused?.failed ?? ''), 'a restore into a folder that cannot be written to is said plainly', refused)

  // --- A folder that cannot be written to says so plainly --------------------------------------------------------
  const locked = mkdtempSync(join(tmpdir(), 'haligtree-locked-'))
  chmodSync(locked, 0o555)
  await electron.evaluate(({ dialog }, folder) => void (dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })), locked)
  status = await v('backups:choose', false)
  check(/can't be written to/.test(status?.failing ?? ''), 'a read-only backup folder is said plainly', status)
  await v('backups:choose', true)
  chmodSync(locked, 0o755)
  rmSync(locked, { recursive: true, force: true })

  // --- The plug pulled mid-backup ---------------------------------------------------------------------------------
  rmSync(copyToday, { force: true })
  rmSync(`${copyToday}.checked.json`, { force: true })
  void v('backups:now').catch(() => undefined)
  let caught = false
  for (let n = 0; n < 600 && !caught; n++) {
    caught = readdirSync(dir).some((name) => name.endsWith('.part'))
    if (!caught) await new Promise((done) => setTimeout(done, 5))
  }
  electron.process().kill('SIGKILL')
  await new Promise((done) => setTimeout(done, 500))
  console.log(caught ? '(the kill landed while a copy was being written)' : '(the copy finished before the kill landed)')
  const left = readdirSync(dir)
  const days = left.filter((name) => /^haligtree-\d{4}-\d{2}-\d{2}\.db$/.test(name))
  check(days.every((name) => whole(join(dir, name))), 'after the kill, every copy under a day’s name opens whole', days)
  check(!existsSync(copyToday) || existsSync(`${copyToday}.checked.json`), 'after the kill, today’s copy is either absent or checked', left)
  await c.close()

  // The app started again: the cut copy is cleared and today's is made and checked.
  c = await sandbox({ width: 1100, height: 800, seeded: false })
  status = await c.v('backups:now')
  check(status.checked?.matched === true && !readdirSync(dir).some((name) => name.endsWith('.part')), 'started again, the cut copy is gone and today’s copy is checked', { status, left: readdirSync(dir) })
} catch (error) {
  fails.push('threw: ' + error.message.split('\n')[0])
  console.log('threw', error.message.split('\n').slice(0, 8).join(' '))
} finally {
  await c.close()
}
console.log(fails.length ? `FAIL ${fails.length}: ${fails.join('; ')}` : 'PASS backup trust')
process.exit(fails.length ? 1 : 0)
