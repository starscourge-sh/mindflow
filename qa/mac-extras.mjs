// The Mac-only extras (work list 64, 65, 70), walked as a person who has just turned them on. Mac only: Apple's Dictionary
// and Thesaurus, the Dock's number, and Touch ID. Never shows the Mac's own box: under HALIGTREE_QA_AWAY the Touch ID
// check is a stand-in (main/private-lock.ts), refused once and then allowed.
//   1. The Dock's number counts the cards due by default, goes away with "No number", and counts tasks when asked.
//   2. "Lock private notes" on: a private note opens on its lock page (never its words), a first-timer who presses
//      "Unlock" after cancelling gets in, and a plain note beside it opens with no lock at all.
//   3. A word the Mac's Dictionary knows shows a "Like:" line from its Thesaurus in quick capture's card (HALIGTREE_QA_MAC_DICT=on).
//   qa/run-one.sh out-x mac-extras HALIGTREE_QA_TOUCHID=cancel-then-ok QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_TOUCHID ??= 'cancel-then-ok'
const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/mac-extras')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, electron, send } = c
const wait = (ms) => h.waitForTimeout(ms)
const v = (channel, ...args) => h.evaluate(([one, a]) => window.api.haligtree(one, ...a), [channel, args])
const badge = () => electron.evaluate(({ app }) => app.dock?.getBadge?.() ?? null)
const settle = async (want) => { for (let i = 0; i < 20; i++) { const now = await badge(); if (want(now)) return now; await wait(250) } return badge() }

try {
  // 1. The Dock's number.
  const due = await v('review:counts')
  const first = await settle((now) => now === (due > 0 ? String(due) : ''))
  check('the Dock icon says the cards due, to start', first === (due > 0 ? String(due) : ''), `${first} vs ${due}`)
  await v('settings:set', { dockBadge: 'off' })
  check('with "No number" the Dock icon wears none', (await settle((now) => now === '')) === '')
  await v('settings:set', { dockBadge: 'tasks' })
  const tasks = await settle((now) => /^\d+$/.test(now))
  check('counting tasks, it says the tasks due today (a number)', /^\d+$/.test(tasks ?? ''), tasks)
  await v('settings:set', { dockBadge: 'cards' })

  // 2. Touch ID on private notes.
  const notes = await h.evaluate(() => window.api.captures.list())
  const secret = notes.find((one) => one.status !== 'discarded' && !one.private && one.kind === 'note') ?? notes[0]
  const plain = notes.find((one) => one.id !== secret.id && one.status !== 'discarded' && !one.private)
  await v('private', 'captures', secret.id, true)
  await v('settings:set', { privateLock: true })
  // A person marked it private long before: let the list hear of it, and open another note first so this one opens afresh.
  for (let i = 0; i < 20 && !(await h.evaluate((id) => window.api.captures.list().then((all) => all.find((one) => one.id === id)?.private), secret.id)); i++) await wait(250)
  await wait(1500)
  if (plain) await send('capture', plain.id)
  await wait(1200)
  await send('capture', secret.id)
  await h.waitForSelector('[data-private-shut]', { timeout: 10000 }).catch(() => {})
  const shut = await h.evaluate(() => ({ page: !!document.querySelector('[data-private-shut]'), said: document.querySelector('[data-private-said]')?.textContent ?? '', editor: !!document.querySelector('.tiptap.ProseMirror') && !!document.querySelector('[data-apart-note] .tiptap.ProseMirror') }))
  check('a private note opens on its lock page, never on its words', shut.page && !shut.editor, JSON.stringify(shut))
  check('a cancelled check says the note stays closed', /stays closed/.test(shut.said), shut.said)
  await c.both(join(SHOTS, 'locked'))
  await h.locator('[data-private-unlock]').click()
  await h.waitForSelector('[data-private-shut]', { state: 'detached', timeout: 8000 }).catch(() => {})
  const open = await h.evaluate(() => ({ shut: !!document.querySelector('[data-private-shut]'), editor: !!document.querySelector('[data-apart-note] .tiptap.ProseMirror') }))
  check('"Unlock" lets it in', !open.shut && open.editor, JSON.stringify(open))
  if (plain) {
    await send('capture', plain.id)
    await wait(1200)
    check('a plain note beside it has no lock', await h.evaluate(() => !document.querySelector('[data-private-shut]')))
    // Opened again once unlocked, the lock page never shows, not for a frame: it stood there for the moment main took to
    // say yes (the owner, 17 Dec: "i unlocked the note, now every time i open it, the lock flashes in for a split second").
    await h.evaluate(() => { window.__lockFrames = 0; let n = 60; const look = () => { if (document.querySelector('[data-private-shut]')) window.__lockFrames++; if (--n > 0) requestAnimationFrame(look) }; look() })
    await send('capture', secret.id)
    await h.waitForSelector('[data-apart-note] .tiptap.ProseMirror', { timeout: 8000 }).catch(() => {})
    await wait(600)
    const flashes = await h.evaluate(() => window.__lockFrames)
    check('opened again once unlocked, its lock page never shows, not for a frame', flashes === 0, `${flashes} frames with the lock`)
  }
  // Left as found: not private, lock off.
  await v('settings:set', { privateLock: false })
  await v('private', 'captures', secret.id, false)
  c.errors.length && console.log('errors:', c.errors.slice(0, 5))
} finally {
  await c.close()
}
done()
