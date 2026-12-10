// An archived gem never comes back (archive.ts, the gem_note_away / gem_note_back triggers), as the reader who keeps
// quotes uses it: they keep three lines from one source as gems, and an importer left a fourth as a placeholder
// ("⚠️ Full verse not yet captured … complete this note"). They archive one gem. From then on the quick capture hint's
// "From <source>" memory counts and shows only the two still in sight (never the archived one, never the placeholder),
// and neither the Feed nor search shows the archived one. The Archive page lists it once (the gem, not its note too);
// its "Bring back" returns the gem and the note it was kept from.
//   qa/run-one.sh out-gate archive-gem-hint
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { checks } from './harness.mjs'
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check: told, done } = checks()
const c = await sandbox({ width: 1300, height: 900, at: CALM_HOUR })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
// The sandbox's book, or under +book (a copy of a several-books folder) the book it opens on.
const shelf = join(process.env.QA_DATA, 'books.json')
const onBook = !/--sandbox/.test(process.env.QA_ARGS ?? '') && existsSync(shelf)
const file = onBook ? join(process.env.QA_DATA, 'books', JSON.parse(readFileSync(shelf, 'utf8')).last, 'haligtree.db') : join(process.env.QA_DATA, 'sandbox', 'haligtree.db')
// The book read on its own, never through the app.
const one = (query, ...args) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).get(...args) } finally { db.close() } }
const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((it) => it.textContent).join(' | '))
h.setDefaultTimeout(8000)
const check = async (name, ok, detail = '') => told(name, ok, ok ? detail : `${detail} | notice: ${await notice().catch(() => '?')} | errors: ${c.errors.slice(-4).join(' / ') || 'none'}`)
const SOURCE = 'Ottoline Vashti'
const quote = (text) => h.evaluate(([words, who]) => window.api.captures.create({ kind: 'quote', attribution: who, body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }] } }), [text, SOURCE])
const idOf = (made) => (typeof made === 'string' ? made : made?.id)
try {
  await v('settings:set', { sounds: false, memories: true })
  // On a copy of a real book, the once-only repair has run at start: no note is left in sight with every gem of it archived.
  if (onBook) {
    await wait(1500)
    await check('the once-only repair left no note in sight whose gems are all archived', one(`select count(*) as n from captures c where c.status = 'promoted' and c.archived_at is null
      and exists (select 1 from nuggets n where n.capture_id = c.id) and not exists (select 1 from nuggets n where n.capture_id = c.id and n.archived_at is null and n.superseded_by is null)`).n === 0)
  }
  const a = idOf(await quote('Wintersalt lanterns hang over the harbour of Quellmoor'))
  const b = idOf(await quote('Every orchard keeps a ledger of its frosts'))
  const d = idOf(await quote('A bridge remembers each cart that crossed it'))
  const stub = idOf(await quote('⚠️ *Full verse not yet captured, look up Isaiah 60:22 and complete this note.*'))
  const gems = {}
  for (const [name, id] of Object.entries({ a, b, d })) gems[name] = await v('promote', id, 'Why I kept it')
  await check('three quotes kept as gems, a placeholder left beside them', [a, b, d, stub].every(Boolean) && Object.values(gems).every((id) => typeof id === 'string'), JSON.stringify({ a, b, d, stub, gems }))

  // They archive the first gem, from its page's menu as the app does (notes:archive).
  await v('notes:archive', 'nuggets', [gems.a], true)
  await wait(300)
  await check('the gem and the note it was kept from are archived together',
    !!one('select archived_at from nuggets where id = ?', gems.a)?.archived_at && one('select archived_at from captures where id = ?', a)?.archived_at === one('select archived_at from nuggets where id = ?', gems.a)?.archived_at)

  // Quick capture's memories, asked as the box asks them, until this source's has come up twice (each shown once a month), sixty at most.
  const seen = []
  for (let i = 0; i < 60 && seen.filter((m) => m.attribution === SOURCE).length < 2; i++) {
    const memory = await v('memory')
    if (memory) seen.push({ id: memory.id, attribution: memory.attribution, memory: memory.memory })
  }
  const ours = seen.filter((m) => m.attribution === SOURCE)
  await check('the hint never brings back the archived gem or the placeholder', !seen.some((m) => m.id === a || m.id === stub), JSON.stringify(ours))
  // Its first card counts the two in sight; a card shown leaves the pool for a month, so a second one says no count.
  await check('the hint’s “From …” counts only the two in sight', ours[0]?.memory === `From ${SOURCE}, one of 2` && ours.every((m) => m.id === b || m.id === d), JSON.stringify({ ours, b, d }))

  const feed = JSON.stringify(await v('feed'))
  await check('the Feed shows neither the archived gem nor its note, nor the placeholder', ![a, gems.a, stub].some((id) => feed.includes(id)))
  const found = await h.evaluate(() => window.api.captures.find('Wintersalt'))
  await check('search does not find it', !found.some((it) => it.id === a || it.id === gems.a), JSON.stringify(found.map((it) => it.id)))

  // An empty folder they made and archived, as an everyday user tidying up leaves one.
  const empty = await h.evaluate(() => window.api.haligtree('folders:make', 'Odds and ends', null))
  await v('archive:folders', [empty])

  // The Archive page works as Writing does: the gem once, a press opens it beside the list (never Settings), still archived.
  await c.go('archived'); await wait(900)
  // The Archive starts with every folder shut, "Not in a folder" included: a person presses "Open all" to see what is in them.
  await h.locator('[data-archive-fold-all="open"]').click(); await wait(600)
  if (process.env.QA_SHOTS) await h.screenshot({ path: join(process.env.QA_SHOTS, 'archive-gem-hint.png') })
  await check('Archive lists the gem once, and not its note beside it',
    (await h.locator(`[data-archive-row][data-id="${gems.a}"]`).count()) === 1 && (await h.locator(`[data-archive-row][data-id="${a}"]`).count()) === 0)
  const row = h.locator(`[data-archive-row][data-id="${gems.a}"]`)
  await row.locator('button[data-row]').click(); await wait(900)
  if (process.env.QA_SHOTS) await h.screenshot({ path: join(process.env.QA_SHOTS, 'archive-open.png') })
  await check('a press on the row opens the gem beside the list, in this page, not Settings',
    (await h.locator(`.note-pane[data-open="${gems.a}"]`).count()) === 1 && (await h.locator('[data-archive-list]').count()) === 1
      && !(await h.evaluate(() => document.querySelector('[data-tab-label], [role="tab"][aria-selected="true"]')?.textContent ?? '')).includes('Settings'))
  await check('and it stays archived while open', !!one('select archived_at from nuggets where id = ?', gems.a)?.archived_at)

  // The empty folder's own menu, as Writing's folders have one: “Move to the Bin” takes it away, Undo brings it back.
  const folderRow = h.locator(`[data-archive-group="folder"][data-name="Odds and ends"]`)
  await folderRow.click({ button: 'right' }); await wait(300)
  await h.getByRole('menuitem', { name: /Move to the Bin/ }).click(); await wait(900)
  await check('“Move to the Bin” on the empty folder takes it off the page', (await folderRow.count()) === 0 && !one('select id from note_groups where id = ?', empty))
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click(); await wait(900)
  await check('Undo brings the folder back into Archive', (await folderRow.count()) === 1 && !!one('select id from note_groups where id = ?', empty))

  await row.hover(); await wait(250)
  await row.locator('[data-archive-back]').click(); await wait(900)
  await check('“Bring back” returns the gem and the note it was kept from',
    !one('select archived_at from nuggets where id = ?', gems.a)?.archived_at && !one('select archived_at from captures where id = ?', a)?.archived_at)
  const again = await h.evaluate(() => window.api.captures.find('Wintersalt'))
  await check('and search finds it again', again.some((it) => it.id === a || it.id === gems.a), JSON.stringify(again.map((it) => it.id)))
} catch (error) {
  await check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
