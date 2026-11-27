// An everyday person whose calls start in another app (Teams, Zoom, FaceTime): the recording card comes up as the call
// takes the microphone (a stand-in signal: a test run never reads the Mac's own flags), as Settings' “When a call
// starts” says. Ask: the card asks, “Not now” sends it away, “Start recording” records, and the call ending stops it
// and opens the meeting's page. Start by itself: recording starts with no press. Off: nothing comes.
//   QA_ARGS=--sandbox QA_DATA=<seed copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/call-starts.mjs
import { checks } from './harness.mjs'
import { recorded } from './meeting-flow.mjs'

const { check, done } = checks()
const { c, made, card } = await recorded()
const mic = (on) => c.electron.evaluate((_electron, on) => globalThis.haligtreeSignal('mic', on), on)
const cardShown = () => c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => !w.isDestroyed() && w.isVisible() && w.webContents.getURL().includes('view=meeting')))
const until = async (test, ms = 8000) => {
  for (let at = 0; at < ms; at += 100) {
    if (await test()) return true
    await c.h.waitForTimeout(100)
  }
  return false
}
try {
  // Ask, to start. A wrong guess (a voice memo) costs one “Not now”.
  await mic(true)
  let m = await card()
  await m?.waitForSelector('[data-meeting-card="ready"] [data-meeting-by-call]', { timeout: 8000 }).catch(() => null)
  check('a call starting puts up the card, saying a call has started', !!m && (await m.locator('[data-meeting-by-call]').count()) === 1)
  check('asking, it records nothing until asked', (await m.locator('[data-meeting-card="ready"]').count()) === 1)
  await m.getByRole('button', { name: 'Not now' }).click()
  check('“Not now” sends the card away', await until(async () => !(await cardShown())))
  await mic(false)

  // The next call: taken this time, and stopped by the call ending.
  await mic(true)
  m = await card()
  await m.waitForSelector('[data-meeting-start]', { timeout: 8000 })
  await m.click('[data-meeting-start]')
  check('“Start recording” records the call', !!(await m.waitForSelector('[data-meeting-card="live"]', { timeout: 8000 }).catch(() => null)))
  await c.h.waitForTimeout(made.seconds * 1000 + 1500)
  await mic(false)
  check('the call ending stops the recording and opens its page', !!(await c.h.waitForSelector('[data-meeting-page]', { timeout: 60000 }).catch(() => null)))

  // Start by itself.
  await c.v('settings:set', { callRecord: 'auto' })
  await mic(true)
  m = await card()
  check('“Start by itself” records with no press, the card up to say so', !!(await m?.waitForSelector('[data-meeting-card="live"]', { timeout: 10000 }).catch(() => null)))
  await mic(false)
  check('and stops when the call ends', await until(async () => !(await cardShown()), 60000))

  // Off.
  await c.v('settings:set', { callRecord: 'off' })
  await mic(true)
  check('“Off”: a call brings no card', !(await until(cardShown, 3000)))
  await mic(false)
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close()
}
done()
