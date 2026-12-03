// An everyday user, on the sandbox: reading a note they already dealt with (it lives in the Inbox's "Show dealt with
// too"), they jot a new note in quick capture, then find it at once with ⌘K and press Return. The new note's pane opens
// with its words. Before 3 Dec it landed on the Inbox with nothing open: the step to the new note switched "Show dealt
// with too" off, the open note seemed to leave the list in the same moment, and moving on from it undid the open.
//
//   qa/run-one.sh out-gate open-fresh
import { loadavg } from 'os'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1400, height: 900 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // 1. A note dealt with (resolved, made a gem, promoted), opened as a notice's “Open” opens it: in the Inbox, with
  //    "Show dealt with too" on.
  const all = await h.evaluate(() => window.api.captures.list())
  const dealt = all.find((one) => one.status !== 'open' && one.status !== 'discarded' && !one.archivedAt && one.kind !== 'todo')
  check('the sandbox has a note already dealt with', !!dealt, dealt ? `${dealt.kind}, ${dealt.status}` : 'none')
  await c.send('capture', dealt.id)
  const dealtOpen = await h.waitForFunction((one) => !!document.querySelector(`[data-open="${one}"].note-pane .tiptap.ProseMirror`), dealt.id, { timeout: 8000 }).then(() => true, () => false)
  check('the dealt-with note opens in its pane', dealtOpen)

  // 2. A new note from quick capture (another window: the main window hears of it only as a change).
  const title = 'A long walk through Frankenstein'
  const words = 'Beware; for I am fearless, and therefore powerful.'
  const id = await h.evaluate((t) => window.api.captures.create({ kind: 'note', title: t, body: null }), title)
  await h.evaluate(([one, t, w]) => window.api.captures.save(one, { body: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: t }] }, { type: 'paragraph', content: [{ type: 'text', text: w }] }] } }), [id, title, words])

  // 3. At once: ⌘K, its name, Return.
  await h.keyboard.press('Meta+k')
  await h.locator('div[aria-label="Search"] input').first().waitFor({ timeout: 5000 })
  await h.keyboard.type(title)
  // Its row is there and lit before Return is pressed, as a person waits to see it.
  const row = await h.waitForFunction((one) => !!document.querySelector(`div[aria-label="Search"] [data-search-at][data-drag-open="capture:${one}"]`), id, { timeout: 5000 }).then(() => true, () => false)
  check('⌘K finds the new note by its name, lit first', row, await h.evaluate(() => document.querySelector('div[aria-label="Search"] [data-search-at]')?.textContent?.slice(0, 80) ?? 'nothing lit'))
  await h.keyboard.press('Enter')
  const opened = await h.waitForFunction(([one, w]) => !!document.querySelector(`[data-open="${one}"].note-pane .tiptap.ProseMirror`)?.textContent?.includes(w), [id, words], { timeout: 5000 }).then(() => true, () => false)
  const seen = await h.evaluate(() => ({ title: document.querySelector('h1')?.textContent?.slice(0, 30), panes: [...document.querySelectorAll('[data-open]')].map((one) => one.getAttribute('data-open')) }))
  check('Return opens the new note in its pane, with its words', opened, JSON.stringify(seen))
  // And it stays open: nothing a moment later moves the pane off it.
  await wait(800)
  check('it is still the note open a moment later', await h.evaluate((one) => !!document.querySelector(`[data-open="${one}"].note-pane`), id))
} catch (error) {
  check('the walk ran to its end', false, String(error).slice(0, 300))
} finally {
  await c.close()
  done()
}
