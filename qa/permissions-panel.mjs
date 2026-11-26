// A first-timer finds Settings › Help › Permissions (permissions.tsx, main/permissions.ts): every macOS permission
// Haligtree uses, one row each with its true state and a count. They look under Calendar first (the wrong place),
// then search "permission", and press "Grant…" on Screen Recording, which only System Settings can give: in a test run
// System Settings is never opened, its page and the drag helper are noted instead, and the permission is granted "there".
// The row waits until the window comes back to the front, then turns "Granted" by itself and the count goes up one.
//   QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/permissions-panel.mjs   (or qa/run-one.sh out-x permissions-panel)
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

// Stand-in states (no real Mac permission is read): camera and microphone given, Reminders refused once, the rest not asked.
process.env.HALIGTREE_QA_PERMISSIONS = JSON.stringify({ screen: 'unasked', camera: 'granted', mic: 'granted', reminders: 'denied', contacts: 'unasked' })
process.env.HALIGTREE_QA_CALENDAR = '[]'
const SHOTS = process.env.QA_SHOTS ?? ''
const { check, done } = checks()
const s = await sandbox({ width: 1280, height: 860, seeded: true })
const { h, electron, errors, close } = s
const wait = (ms) => h.waitForTimeout(ms)
const state = (id) => h.getAttribute(`[data-group="Permissions"] [data-grant="${id}"]`, 'data-state')
const count = () => h.getAttribute('[data-group="Permissions"] [data-permit-count]', 'data-permit-count')
try {
  await s.go('settings')
  // The wrong place first: Calendar holds no permissions list.
  await h.click('[data-section="Calendar"]'); await wait(600)
  check('under Calendar there is no Permissions list', !(await h.locator('[data-group="Permissions"]').count()))
  // Then the search, as a first-timer does: the whole island shows, with its count.
  await h.locator('input[placeholder="Search…"]').first().fill('permission'); await wait(800)
  await h.waitForSelector('[data-group="Permissions"] [data-grant]:not([data-state="reading"])', { timeout: 8000 }).catch(() => null)
  await h.waitForSelector('[data-group="Permissions"] [data-permit-count]', { timeout: 8000 }).catch(() => null)
  const rows = await h.evaluate(() => [...document.querySelectorAll('[data-group="Permissions"] [data-grant]')].map((one) => ({ id: one.getAttribute('data-grant'), state: one.getAttribute('data-state'), text: one.textContent })))
  check('a search for "permission" shows every row: microphone, screen, contacts, calendars, reminders, notifications, camera', ['mic', 'screen', 'contacts', 'calendar', 'reminders', 'alerts', 'camera'].every((id) => rows.some((one) => one.id === id)), rows.map((one) => one.id).join())
  check('each row reads its true state: camera and microphone "Granted", screen and Reminders "Grant…"',
    rows.find((one) => one.id === 'camera')?.state === 'granted' && /Granted/.test(rows.find((one) => one.id === 'mic')?.text ?? '') && rows.find((one) => one.id === 'screen')?.state === 'unasked' && rows.find((one) => one.id === 'reminders')?.state === 'denied' && /Grant…/.test(rows.find((one) => one.id === 'reminders')?.text ?? ''),
    JSON.stringify(rows.map((one) => [one.id, one.state])))
  check('each row says why in one line, in the person’s terms ("So …")', rows.every((one) => /So /.test(one.text ?? '')), rows.map((one) => one.text).join(' | '))
  const before = await count()
  const [given, of] = (before ?? '0/0').split('/').map(Number)
  check('the count chip says how many of the rows are granted', of === rows.length && /\d+ of \d+ granted/.test(await h.locator('[data-permit-count]').innerText()), String(before))
  if (SHOTS) await s.both(`${SHOTS}/permissions-settings`)
  // Screen Recording: only System Settings can give it.
  await h.click('[data-group="Permissions"] [data-grant="screen"] [data-grant-ask]'); await wait(700)
  const seen = await electron.evaluate(() => globalThis.__qaPermits)
  check('"Grant…" on Screen Recording would open System Settings at Screen Recording, with the drag helper beside it', seen?.opened?.includes('Privacy_ScreenCapture') && seen.helper === 1, JSON.stringify(seen))
  check('...and the row waits for the person there: not "Granted" yet', (await state('screen')) !== 'granted', await state('screen'))
  // Back from System Settings: the window comes to the front again (said by main, as macOS would say it; never focused on screen).
  await electron.evaluate(({ app, BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))
    if (win) app.emit('browser-window-focus', {}, win)
  })
  await h.waitForSelector('[data-group="Permissions"] [data-grant="screen"][data-state="granted"]', { timeout: 6000 }).catch(() => null)
  check('back in Haligtree, Screen Recording turns "Granted" by itself, with no refresh', (await state('screen')) === 'granted' && /Granted/.test(await h.locator('[data-group="Permissions"] [data-grant="screen"]').innerText()), await state('screen'))
  await wait(400)
  check('and the count goes up by one', (await count()) === `${given + 1}/${of}`, `${before} → ${await count()}`)
  if (SHOTS) await s.both(`${SHOTS}/permissions-settings-after`)
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await close()
}
done()
