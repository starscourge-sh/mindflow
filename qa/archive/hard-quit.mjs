// A hard quit (kill -9 of the main process) leaves nothing behind: no helper process still running, and every small
// state file in the data folder (stickies, the window's place, moments, spots) reads whole, none half-written.
// Those files are written whole under another name, then named (src/main/write-whole.ts). And the next start brings
// back no window left over: a note's small window that was never written in comes back neither as an empty window nor
// as an empty note, while one with words comes back (src/main/small-window.ts restore).
// batch: own launch, it kills the app with kill -9 and reads what the crash left
//
//   npx electron-vite build --outDir out-w
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-w/main/index.js HALIGTREE_QA_AWAY=1 node qa/hard-quit.mjs
import { execSync } from 'child_process'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { checks, open } from './harness.mjs'

const { check, done } = checks()
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const run = await open()
const app = run.electron
await wait(5000)
const pid = await app.evaluate(() => process.pid)
// Two notes in small windows of their own: one written in, one opened and left empty, as a person does before a crash.
const kept = await run.page.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Written before the crash' }] }] } }))
if (kept) await run.page.evaluate((id) => window.api.haligtree('small:open', `capture:${id}`, null), kept)
await run.page.evaluate(() => window.api.haligtree('small:open', null, null))
await wait(2500)
const data = await app.evaluate(({ app: a }) => a.getPath('userData'))
// The folder the app was started on (HALIGTREE_USER_DATA), which is not the book's own folder above under --sandbox or a
// book: started again on `data` itself, the sandbox made a new one inside it, so nothing of this run was there to restore.
const root = await app.evaluate(() => process.env.HALIGTREE_USER_DATA)
// The window moved and a sticky's list saved, so the small files are written while the app is killed.
await app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.setBounds({ ...w.getBounds(), x: w.getBounds().x + 3 }) })
const kids = execSync(`pgrep -P ${pid} || true`).toString().trim().split('\n').filter(Boolean)
check('the app has helper processes to check', kids.length > 0, kids.join(','))
process.kill(pid, 'SIGKILL')
await wait(3000)
const alive = kids.filter((k) => { try { process.kill(Number(k), 0); return true } catch { return false } })
check('after kill -9, no helper process is left running', alive.length === 0, alive.length ? execSync(`ps -o pid,command -p ${alive.join(',')}`).toString() : '')
const files = []
const walk = (dir, depth = 0) => { for (const name of readdirSync(dir)) { const p = join(dir, name); const s = statSync(p); if (s.isDirectory() && depth < 1 && !/Cache|GPU|blob|IndexedDB|Local Storage|Session|Crashpad/i.test(name)) walk(p, depth + 1); else if (s.isFile() && name.endsWith('.json')) files.push(p) } }
walk(data)
const broken = files.filter((f) => { try { JSON.parse(readFileSync(f, 'utf8')); return false } catch { return true } })
check('every small state file reads whole', broken.length === 0, broken.join(', ') || `${files.length} files`)

// The next start, on the same data (the same folder and the same QA_ARGS): no empty window is left over from before the crash.
process.env.QA_DATA = root
const again = await open()
await wait(5000)
const same = await again.electron.evaluate(({ app: a }) => a.getPath('userData'))
check('it starts again on the same book', same === data, `${same} vs ${data}`)
const smalls = await again.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.webContents.getURL()).map((url) => (URL.canParse(url) ? new URL(url).searchParams.get('small') : null)).filter(Boolean))
check('after the crash, the empty small window does not come back', smalls.every((link) => link === `capture:${kept}`), smalls.join(', '))
check('and the one written in comes back', smalls.includes(`capture:${kept}`), smalls.join(', '))
const listed = JSON.parse(readFileSync(join(data, 'small-windows.json'), 'utf8'))
check('the list of small windows says only what came back', listed.length === smalls.length, JSON.stringify(listed.map((one) => one.link)))
await again.close?.()
done()
