// The owner's own look and keys (Vim, theme, line numbers' Relative, the sidebar's state: everything the app keeps in
// localStorage), read from a COPY of their book, for the gate's owner setup (qa/run-one.sh OWNER_SETUP=1).
//   ./node_modules/.bin/electron qa/owner-look.cjs [book id] [out.json]
// The app keeps these per book (books/<id>/Local Storage), under the address the window was loaded from: the dev app's
// http://localhost:5173 (the owner runs `npm run dev`) or a built app's file://. Neither can be read as a file (Chromium
// keeps it compressed in LevelDB), so this opens the copy as Chromium would, in a hidden window, and reads it there.
// It never opens the owner's folder: the Local Storage folder is copied into a temp folder first and read from there.
// Never on the screen: no window is shown, the app is never in the Dock or brought forward, no sound.
const { app, BrowserWindow, protocol } = require('electron')
const { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { homedir, tmpdir } = require('node:os')
const { join, resolve } = require('node:path')

const real = join(homedir(), 'Library/Application Support/haligtree')
const shelf = JSON.parse(readFileSync(join(real, 'books.json'), 'utf8'))
const args = process.argv.slice(2)
const id = args.find((arg) => !arg.endsWith('.json')) ?? shelf.last
const out = resolve(args.find((arg) => arg.endsWith('.json')) ?? join(__dirname, 'local.noindex/owner-look.json'))
if (out.startsWith(real)) throw new Error(`Refusing to write inside the owner's folder: ${out}`)
const from = join(real, 'books', id, 'Local Storage')
if (!existsSync(from)) throw new Error(`No Local Storage for book ${id} at ${from}`)

// Inside a folder whose name ends .noindex, so Spotlight never indexes the copy (12 Dec: indexing copies of the owner's
// book took the Mac's load to 300).
const quiet = join(tmpdir(), 'haligtree-qa.noindex')
mkdirSync(quiet, { recursive: true })
const scratch = mkdtempSync(join(quiet, 'owner-look-'))
cpSync(from, join(scratch, 'Local Storage'), { recursive: true })
rmSync(join(scratch, 'Local Storage/leveldb/LOCK'), { force: true })
app.setPath('userData', scratch)
if (process.platform === 'darwin') app.setActivationPolicy('accessory')

const blank = join(scratch, 'blank.html')
const read = async (win, url) => {
  await win.loadURL(url)
  return win.webContents.executeJavaScript('JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))').then(JSON.parse)
}
app.whenReady().then(async () => {
  try {
    // The dev app's address answered here with an empty page, so its storage is read without its server.
    protocol.handle('http', () => new Response('<!doctype html><title>look</title>', { headers: { 'content-type': 'text/html' } }))
    writeFileSync(blank, '<!doctype html><title>look</title>')
    const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
    win.webContents.setAudioMuted(true)
    const dev = await read(win, 'http://localhost:5173/index.html')
    const built = await read(win, `file://${blank}`)
    // The one the owner uses: the dev app's when it has their keys, else a built app's.
    const look = Object.keys(dev).length ? dev : built
    // The main window's size as the owner keeps it (the app's own record of it, read only).
    let size = null
    try { const { width, height } = JSON.parse(readFileSync(join(real, 'books', id, 'main-window.json'), 'utf8')); size = { width, height } } catch {}
    writeFileSync(out, JSON.stringify({ book: id, from: Object.keys(dev).length ? 'dev' : 'built', at: new Date().toISOString(), size, look }, null, 1))
    console.log(`owner look: ${Object.keys(look).length} keys from the ${Object.keys(dev).length ? 'dev' : 'built'} app's storage of book ${id} -> ${out}`)
    console.log(`  vim=${look.vim ?? '(unset)'} theme=${look.theme ?? '(unset)'} window=${size ? `${size.width}x${size.height}` : '(unknown)'}`)
    win.destroy()
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    rmSync(scratch, { recursive: true, force: true })
    app.exit(process.exitCode ?? 0)
  }
})
