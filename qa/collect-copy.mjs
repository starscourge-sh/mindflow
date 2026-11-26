// Collect what I copy, as an everyday user meets it: reading on the web, they turn it on from ⌘K and copy three
// things in other apps (one of them a password a password manager marked secret). A new note "Copied · <today>" is in
// the Inbox holding the two quotes, each with where it came from (the app, and the page with its link); the password
// is nowhere. The pill in the window says "2 copies"; Stop says "2 copies kept in “Copied · …”" with Open and Undo.
// Then on again from its key from anywhere (⌃⌥⌘C), the main window closed: a copy still lands in the new note, and
// the menu bar's menu says "Collecting · 1 copy" with the way to stop.
// Copies come through main's test hook (main/collect.ts qaCollect): put on the stand-in clipboard, never the Mac's.
//   QA_DATA=<a copy of the sandbox seed> QA_ARGS=--sandbox QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/collect-copy.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const s = await sandbox({ width: 1200, height: 800 })
const { h, electron, close } = s
const wait = (ms) => h.waitForTimeout(ms)
const waitFor = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await test().catch(() => false)) return true; return false }
const RAW = (format) => `electron application/osclipboard;format="${format}"`
const copy = (kinds, app) => electron.evaluate((_, [kinds, app]) => globalThis.qaCollect.copy(kinds, app), [kinds, app])
const state = () => electron.evaluate(() => globalThis.qaCollect.now())
const body = (id) => electron.evaluate((_, id) => globalThis.qaBook.database().prepare('select body from captures where id = ?').get(id)?.body ?? null, id)
const pill = () => h.evaluate(() => document.querySelector('[data-collecting]')?.textContent ?? '')

try {
  // On from ⌘K, as a person finds it: typing what they want.
  await h.keyboard.press('Meta+k')
  await wait(600)
  await h.keyboard.type('collect what', { delay: 30 })
  const row = () => h.evaluate(() => [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-action-label]')].find((one) => /^Collect what I copy$/.test(one.textContent?.trim() ?? '')))
  check('⌘K offers “Collect what I copy”', await waitFor(row))
  await h.evaluate(() => [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-action-label]')].find((one) => /^Collect what I copy$/.test(one.textContent?.trim() ?? '')).closest('button').click())
  check('on: a new note named “Copied · <today>” is collecting', await waitFor(async () => /^Copied · \d{1,2} \w+/.test((await state())?.title ?? '')), JSON.stringify(await state()))
  const first = await state()
  check('the pill shows in the main window at 0 copies, with the note and Stop', await waitFor(async () => /Collecting · 0 copies/.test(await pill()) && (await pill()).includes(first.title) && (await pill()).includes('Stop')), await pill())

  // Three copies in other apps: words, a password (marked secret), a page with its link.
  await copy({ 'text/plain': 'The unexamined life is not worth living.' }, 'Preview')
  await copy({ 'text/plain': 'hunter2-correct-horse', [RAW('org.nspasteboard.ConcealedType')]: '' }, '1Password')
  await copy({ 'text/plain': 'Light takes about eight minutes to reach us from the Sun.', 'text/html': '<p>Light takes about eight minutes</p>', [RAW('org.chromium.source-url')]: 'https://example.org/light', [RAW('public.url-name')]: 'How far is the Sun?' }, 'Google Chrome')
  const kept = await body(first.id)
  const doc = JSON.parse(kept ?? '{}')
  const quotes = (doc.content ?? []).filter((one) => one.type === 'blockquote')
  check('the note holds two quotes: the secret copy was passed over', quotes.length === 2 && !kept.includes('hunter2'), `${quotes.length} quotes`)
  check('each quote says where it came from: the app, and the page with its link', kept.includes('From Preview') && kept.includes('From Google Chrome · ') && kept.includes('"href":"https://example.org/light"') && kept.includes('How far is the Sun?'))
  check('the pill counts 2 copies', await waitFor(async () => /Collecting · 2 copies/.test(await pill())), await pill())
  const inInbox = await electron.evaluate((_, id) => globalThis.qaBook.database().prepare('select status, title from captures where id = ?').get(id), first.id)
  check('the note is in the Inbox under its name', inInbox?.status === 'open' && inInbox?.title === first.title, JSON.stringify(inInbox))

  // Stop from the pill: the notice says what was kept, with Open and Undo.
  await h.click('[data-collect-stop]')
  const notice = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' | '))
  check('Stop: “2 copies kept in “Copied · …”” with Open and Undo', await waitFor(async () => { const said = await notice(); return said.includes(`2 copies kept in “${first.title}”`) && /Open/.test(said) && /Undo/.test(said) }), await notice())
  check('the pill is gone', await waitFor(async () => !(await pill())))

  // On again from the key from anywhere, then the main window closed: a copy still lands.
  await electron.evaluate(() => globalThis.haligtreeChords.get('⌃⌥⌘C')())
  check('⌃⌥⌘C turns it on again, into a second note of its own', await waitFor(async () => { const now = await state(); return !!now && now.id !== first.id }))
  const second = await state()
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.close())
  await wait(800)
  await copy({ 'text/plain': 'Whatever you are, be a good one.' }, 'Books')
  check('with the main window closed, the copy lands in the note', (await body(second.id))?.includes('Whatever you are, be a good one.'))
  const menu = await electron.evaluate(() => (globalThis.trayMenu ?? []).map((one) => one.label))
  check('the menu bar menu says “Collecting · 1 copy” and offers “Stop collecting”', menu.includes('Collecting · 1 copy') && menu.includes('Stop collecting'), menu.filter((one) => /collect/i.test(one)).join(' | '))
  await electron.evaluate(() => globalThis.haligtreeChords.get('⌃⌥⌘C')())
  check('⌃⌥⌘C stops it; the note is kept', await waitFor(async () => !(await state()) && !!(await body(second.id))))
} catch (error) {
  check('the journey ran to its end', false, error?.message ?? error)
} finally {
  await close()
}
done()
