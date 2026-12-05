// The one Archive, as the person who started fresh uses it (archive.ts, archive-view.tsx): after Start fresh, Writing
// shows none of the folders it archived and no "From Obsidian"; the Archive page lists them, each a folder row saying
// what it holds, shut until pressed open, and its pages under it; they bring one folder back with its "Bring back", see it in Writing with its pages, then
// change their mind with ⌘Z and it is back in Archive. Start fresh's own hold and plan are qa/start-fresh.mjs.
//   qa/run-one.sh out-gate archive-one
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check: told, done } = checks()
const c = await sandbox({ width: 1300, height: 900 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const file = join(process.env.QA_DATA, 'sandbox', 'haligtree.db')
// The book read on its own, never through the app.
const all = (query, ...args) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).all(...args) } finally { db.close() } }
const n = (query, ...args) => Number(Object.values(all(query, ...args)[0] ?? {})[0] ?? 0)
const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).join(' | '))
h.setDefaultTimeout(8000)
const check = async (name, ok, detail = '') => told(name, ok, ok ? detail : `${detail} | notice: ${await notice().catch(() => '?')} | errors: ${c.errors.slice(-4).join(' / ') || 'none'}`)
const shot = (name) => (process.env.QA_SHOTS ? h.screenshot({ path: join(process.env.QA_SHOTS, `archive-one-${name}.png`) }) : Promise.resolve())
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // A top-level folder of Writing that holds pages: the one they will want back.
  const folder = (await v('folders')).find((one) => !one.parent && one.pages > 0)
  const pages = all("select id from nuggets where folder_id = ? and tier = 'article' and binned_at is null and superseded_by is null and archived_at is null", folder.id).map((one) => one.id)
  // Start fresh run as its hold runs it (its button is qa/start-fresh.mjs's journey).
  const ran = await v('fresh:run')
  await check('Start fresh ran', ran?.done === true, JSON.stringify(ran))
  await c.go('articles'); await wait(600)
  await check('Writing in the sidebar shows none of the archived folders, and no “From Obsidian”',
    (await h.locator(`[data-side-folder="${folder.id}"]`).count()) === 0 && (await h.locator('[data-folder-name="From Obsidian"]').count()) === 0)
  await check('the folder was archived where it was, not moved', n('select count(*) from note_groups where id = ? and parent_id is null and archived_at is not null', folder.id) === 1)
  // The Archive page, from the sidebar's foot as a person goes there.
  await c.go('archived'); await wait(900)
  await shot('archive')
  const heading = h.locator(`[data-archive-section="f:${folder.id}"] [data-archive-group="folder"]`).first()
  // Its heading is Writing's own folder row (since 27 Nov): what it holds is said on its quiet line ("12 things archived"),
  // and the folder starts shut (since 29 Nov), so they press it open to see its pages.
  const count = Number((await heading.locator('[data-folder-held]').textContent())?.replace(/\D/g, '') || 0)
  await heading.click(); await wait(600)
  const rows = await h.locator(`[data-archive-section="f:${folder.id}"] [data-archive-row="page"]`).evaluateAll((list) => list.map((one) => one.getAttribute('data-id')))
  await check('Archive groups it under its folder’s heading, with its count and its pages', count >= pages.length && pages.every((id) => rows.includes(id)), `count ${count}, pages ${pages.length}, rows ${rows.length}`)
  await check('loose things and decks have their own groups', (await h.locator('[data-archive-group="loose"], [data-archive-group="deck"]').count()) > 0)
  // An everyday user points at the heading and presses its “Bring back”.
  await heading.hover(); await wait(300)
  // The heading's own "Bring back", the first in its section (the rows' come after it).
  await h.locator(`[data-archive-section="f:${folder.id}"] [data-archive-back]`).first().click(); await wait(900)
  await check('it says it was brought back, with Undo', /Brought back/.test(await notice()) && /Undo/i.test(await notice()), await notice())
  await check('the folder and every page in it are back in sight',
    n('select count(*) from note_groups where id = ? and archived_at is null', folder.id) === 1 && pages.every((id) => n('select count(*) from nuggets where id = ? and archived_at is null', id) === 1))
  await check('it has left the Archive page', (await h.locator(`[data-archive-section="f:${folder.id}"]`).count()) === 0)
  await c.go('articles'); await wait(700)
  await shot('writing-back')
  const items = await v('folders:items', folder.id)
  await check('Writing shows it again, its pages in it', (await h.locator(`[data-side-folder="${folder.id}"]`).count()) > 0 && pages.every((id) => items.some((one) => one.id === id && !one.archived)))
  // They change their mind, on keys.
  await h.keyboard.press('Meta+z'); await wait(1000)
  await check('⌘Z sends the folder and its pages back to Archive',
    n('select count(*) from note_groups where id = ? and archived_at is not null', folder.id) === 1 && pages.every((id) => n('select count(*) from nuggets where id = ? and archived_at is not null', id) === 1))
  await check('and out of Writing again', (await h.locator(`[data-side-folder="${folder.id}"]`).count()) === 0)
} catch (error) {
  await check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
