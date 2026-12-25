// Start fresh, as the person who imported Obsidian and tested for months runs it (start-fresh.ts, start-fresh.tsx): Settings ›
// Your book, "Start fresh…" unfolds what it will do with the book's real counts; they hold to confirm; Writing is empty
// (every folder archived where it was, no "From Obsidian"), the Feed, Home and Review show nothing archived, the stats are
// gone, highlights wait in the Archive and come back whole, and a whole copy was made first. Bringing things back from the Archive page is qa/archive-one.mjs.
//   cp -cR <sandbox-seed.noindex/c-tip> <yours>; QA_ARGS=--sandbox QA_DATA=<yours> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/start-fresh.mjs
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { LIGHT } from '../src/main/light-subtask.ts'
import { topGap } from './top-gap.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check: told, done } = checks()
const c = await sandbox({ width: 1300, height: 900 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const file = join(process.env.QA_DATA, 'sandbox', 'haligtree.db')
// The book read on its own, never through the app: what the screen's numbers must equal.
const sql = (query, ...args) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).get(...args) } finally { db.close() } }
const n = (query, ...args) => Number(Object.values(sql(query, ...args))[0] ?? 0)
const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).join(' | '))
h.setDefaultTimeout(8000)
// A failed check says what was on screen: the notice and the page's last errors.
const check = async (name, ok, detail = '') => told(name, ok, ok ? detail : `${detail} | notice: ${await notice().catch(() => '?')} | errors: ${c.errors.slice(-4).join(' / ') || 'none'}`)
// Frames for the lead to read, with QA_SHOTS set: the plan, mid-hold, after.
const shot = (name) => (process.env.QA_SHOTS ? h.screenshot({ path: join(process.env.QA_SHOTS, `start-fresh-${name}.png`) }) : Promise.resolve())
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // An Inbox note kept in a folder, as a person files one (opened, ⌘K “Move to folder in Writing…”, a folder picked): Start fresh puts it away
  // with its folder, and the Calendar's week then shows it nowhere. The example book files none of its Inbox notes.
  const filedBefore = n("select count(*) from captures where status != 'discarded' and folder_id is not null")
  await c.go('inbox'); await wait(800)
  await h.locator('[data-page="inbox"] [data-row][data-type="capture"]').first().click(); await wait(800)
  await h.keyboard.press('Meta+k'); await wait(450); await h.keyboard.type('Move to folder in Writing', { delay: 10 }); await wait(500); await h.keyboard.press('Enter')
  await h.waitForSelector('[data-folder-picker] [data-folder-pick]', { timeout: 5000 }).catch(() => {})
  // Every frame until the next note is drawn: the one on its way out offered “Not in this list · Show it” for 0.7 s.
  await h.evaluate(() => { window.__lost = 0; const until = performance.now() + 2000; const look = () => { if (document.querySelector('[data-not-listed]')?.checkVisibility({ visibilityProperty: true })) window.__lost++; if (performance.now() < until) requestAnimationFrame(look) }; look() })
  await h.locator('[data-folder-picker] [data-folder-pick]').first().click().catch(() => {}); await wait(2100)
  await check('an Inbox note kept in a folder from ⌘K with it open (“Move to folder in Writing…”, a folder picked)', n("select count(*) from captures where status != 'discarded' and folder_id is not null") === filedBefore + 1, await notice())
  await check('…and on its way out it never says it is not in the list', await h.evaluate(() => window.__lost) === 0, `${await h.evaluate(() => window.__lost)} frames`)
  // A thought sent from quick capture minutes before the fresh start, as the owner sent "math app for ios and mac" at 02:26
  // and held Start fresh at 02:38 (18 Dec): the week's summary by Hal AI still read it afterwards.
  await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'math app for ios and mac' }] }] } }))
  // A task tagged as a person types it on Tasks, its tag mid-sentence: Start fresh holds it in "From before", and its tag
  // then counts it as waiting in Maybe, never as live (the owner, 18 Dec: #vigil said "2 tasks with #vigil", both held in
  // "From before"; 23 Dec: left out whole, the page said everything with it was done).
  await c.go('today'); await wait(600)
  await h.locator('form input[data-task-input]').first().click(); await wait(300)
  await h.keyboard.type('Ring the framer #framing-shop about the print', { delay: 8 }); await wait(300); await h.keyboard.press('Enter'); await wait(900)
  await check('set up: a task typed with #framing-shop is counted under its tag', (await v('tags')).some((one) => one.tag === 'framing-shop' && one.count === 1), JSON.stringify((await v('tags')).find((one) => one.tag === 'framing-shop') ?? null))
  // A reader's marks in a PDF that no note holds, kept only in Books: a line highlighted in blue with a note on it and
  // kept as a passage, and a ribbon. The PDF went with its file, and the line and its passage were deleted for good.
  const pdf = sql("select src from media_added where binned_at is null and src like '%.pdf' and not exists (select 1 from captures where instr(coalesce(body, ''), media_added.src) > 0) limit 1")?.src ?? 'haligtree://assets/' + 'a'.repeat(64) + '.pdf'
  const passage = await v('gem:from', 'A line worth keeping from the book', { passage: 'p. 1' })
  const markId = await v('pdf:highlight', pdf, { page: 1, quote: 'A line worth keeping from the book', start: 0, end: 34, gemId: passage, color: 'blue' })
  await v('pdf:mark', markId, { note: 'Say this to Sam' })
  const markOf = () => JSON.stringify(sql('select * from pdf_highlights where id = ?', markId) ?? null)
  const markBefore = markOf()
  await v('ribbon:lay', pdf, { page: 3 })
  const before = {
    folders: n("select count(*) from note_groups where list = 'folders' and archived_at is null"),
    // A gem is a note marked to remember, wherever it is (kept things, 19 Dec).
    gems: n("select count(*) from captures where status != 'discarded' and archived_at is null and remembered_at is not null"),
    // Writing's notes, a question among them: kept at its top or in a folder, not marked to remember.
    pages: n("select count(*) from captures where status != 'discarded' and archived_at is null and remembered_at is null and (status = 'filed' or folder_id is not null)"),
    // A light subtask is no task of its own (it is counted nowhere): only under its task, and it goes with it.
    tasks: n(`select count(*) from tasks where status = 'open' and not ${LIGHT}`),
    highlights: n('select count(*) from pdf_highlights'),
    // Days, not rows: each day has a row for every note written in, so ten notes in a day read as ten days (24 Dec).
    days: n('select count(distinct case when words > 0 then day end) from word_days'),
    // A gem waiting in the Inbox (P keeps it there) is put away with the gems.
    inbox: n("select count(*) from captures where status = 'open' and folder_id is null and archived_at is null and remembered_at is null"),
    // The Journal, the Calendar's own events, routines offered and named people, as the old book had them.
    journal: n('select (select count(*) from day_pages) + (select count(*) from journal) + (select count(*) from period_pages)'),
    events: n('select count(*) from events where binned_at is null'),
    practices: (await v('practices:list')).length,
    // Where each open task stood: Start fresh holds it there, never in "From before" (the owner, 18 Dec: 86 tasks taken
    // out of nine projects, "these projects are not honestly empty").
    filed: (() => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(`select id, project_id as project from tasks where status = 'open' and project_id is not null and not ${LIGHT}`).all() } finally { db.close() } })(),
    projects: n("select count(*) from note_groups where list = 'projects'")
  }
  // Something opened from ⌘K before the fresh start, as anyone would have.
  await v('picks:add', 'view:home', 'ho')
  // Tabs left open on the old book, as a person has them: Review and Journal, then Settings in a third.
  await c.go('review'); await wait(600); await h.keyboard.press('Meta+t'); await wait(800); await c.go('journal'); await wait(600)
  await h.keyboard.press('Meta+t'); await wait(800)
  const tabsBefore = await h.locator('[data-tab]').count()
  await c.go('settings'); await h.click('[data-section="Your book"]'); await wait(600)
  // The reader card's stamps, read as the person sees them beside the book: after the fresh start they count what is
  // left in sight, never the archived notes too ("140 of 1,000" stayed after 172 things were archived, 13 Dec sheets).
  const stampSays = async () => ((await h.locator('[data-stamp="A thousand notes"]').first().textContent({ timeout: 3000 }).catch(() => '')) ?? '').replace(/\s+/g, ' ')
  const stampBefore = await stampSays()
  await h.click('[data-fresh-open]'); await wait(1200)
  const shown = await h.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-fresh-line]')].map((one) => [one.getAttribute('data-fresh-line'), Number(one.getAttribute('data-n'))])))
  // Writing's notes are said on two lines, those at its top and those in a folder: together, every one kept.
  await check('the plan says the book’s own counts: folders, Writing’s notes (top and in folders), gems, open tasks, highlights',
    (shown.folders ?? 0) === before.folders && shown.gems === before.gems && (shown.pages ?? 0) + (shown.notes ?? 0) === before.pages && shown.tasks === before.tasks && shown.highlights === before.highlights, JSON.stringify({ shown, before }))
  await check('the days of words written are counted as days', (shown.word_days ?? 0) === before.days, JSON.stringify({ said: shown.word_days ?? 0, days: before.days }))
  await check('it says where the copy goes before anything happens', /before start fresh/.test(await h.locator('[data-fresh-backup]').textContent()))
  // A first-timer clicks the hold button instead of holding it: nothing happens.
  // The plan is long: its button brought into view first, as a person scrolls to it (raw pointer moves never scroll).
  const button = h.locator('[data-fresh-plan] button', { hasText: 'Hold to start fresh' })
  await button.scrollIntoViewIfNeeded(); await wait(400)
  await shot('plan')
  const hold = await button.boundingBox()
  await h.mouse.click(hold.x + hold.width / 2, hold.y + hold.height / 2); await wait(800)
  await check('a plain click does nothing', n("select count(*) from note_groups where list = 'folders' and archived_at is not null") === 0)
  // Held as settings-books holds: 1,500 ms on the button's centre.
  await h.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2); await h.mouse.down(); await wait(500)
  // The red has burned about half across under the words, with sparks off its edge. Read before the picture: taking one
  // can last longer than the rest of the hold.
  const burning = await button.evaluate((el) => {
    const red = el.querySelector('[data-hold-red]')
    const sparks = [...document.querySelectorAll('canvas[data-embers]')].some((one) => one.getContext('2d').getImageData(0, 0, one.width, one.height).data.some((n, k) => k % 4 === 3 && n > 0))
    return { across: 100 - parseFloat(getComputedStyle(red).clipPath.split(' ')[1]), sparks, words: getComputedStyle(red).color }
  })
  await shot('mid-hold')
  await wait(900); await h.mouse.up()
  await check('while held, the red comes across under the words with sparks at its edge', burning.across > 30 && burning.across < 90 && burning.sparks, JSON.stringify(burning))
  let ran = false
  for (let i = 0; i < 40 && !ran; i++) (await wait(200), (ran = /Started fresh/.test(await notice())))
  await shot('after')
  await check('held, it runs and says what it did, with “Open Archive”', ran && /Open Archive/.test(await notice()), await notice())
  // A clean slate leaves no tabs on what it put away: only Settings, where it was run, stays (the owner, 18 Dec: "how
  // come tabs stayed open").
  await wait(600)
  const tabsAfter = await h.locator('[data-tab]').count()
  // Quick capture's card, picked while it was hidden, is asked again as it shows: a gem Start fresh archived is not in sight.
  const archivedGem = sql("select id from captures where archived_at is not null and remembered_at is not null limit 1")?.id
  await check('a card picked before for a gem now archived is dropped, not shown', !!archivedGem && (await v('hints:alive', archivedGem)) === false, archivedGem)
  await check('the other tabs close, Settings stays in front', tabsBefore >= 3 && tabsAfter === 1 && (await h.locator('[data-tab-on]').textContent()).includes('Settings'), JSON.stringify({ tabsBefore, tabsAfter }))
  const backups = join(process.env.QA_DATA, 'sandbox', 'backups')
  const copy = existsSync(backups) ? readdirSync(backups).find((one) => one.startsWith('before start fresh')) : null
  await check('a whole copy of the book was made first', !!copy && existsSync(join(backups, copy, 'haligtree.db')), copy)
  const top = await v('folders')
  await check('Writing shows no folder: each archived where it was, none moved, no “From Obsidian”',
    top.filter((one) => !one.archived).length === 0 && !top.some((one) => one.name === 'From Obsidian') && top.length === before.folders, top.filter((one) => !one.archived).map((one) => one.name).join())
  await check('no page or gem left loose in Writing', (await v('folders:items', 'unfiled')).length === 0)
  {
    // Every page, gem and question not in the Bin ends put away, earlier wordings too; none deleted (all of them still there).
    const KEPT = "status != 'discarded' and (status = 'filed' or folder_id is not null or remembered_at is not null)"
    const live = n(`select count(*) from captures where ${KEPT} and archived_at is null`)
    const total = n(`select count(*) from captures where ${KEPT} and (archived_at is null or archived_at = (select json_extract(value, '$.at') from settings where key = 'startFresh'))`)
    const left = (() => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(`select kind, remembered_at is not null as gem, substr(coalesce(nullif(title, ''), body, ''), 1, 40) as words from captures where ${KEPT} and archived_at is null limit 8`).all() } finally { db.close() } })()
    await check('every gem, question and page put away, none deleted', live === 0 && total === before.gems + before.pages, `still in sight ${live}, there ${total} of ${before.gems + before.pages} before; left: ${JSON.stringify(left)}`)
  }
  {
    const after = await stampSays()
    const said = Number((/([\d,]+) of 1,000/.exec(after)?.[1] ?? 'NaN').replace(/,/g, ''))
    const inSight = n("select (select count(*) from captures where status not in ('discarded', 'promoted') and archived_at is null) + (select count(*) from nuggets where binned_at is null and archived_at is null and tier in ('nugget', 'question'))")
    await check('the reader card’s stamp counts only the notes still in sight', said === inSight && after !== stampBefore, `before "${stampBefore}", after "${after}", in sight ${inSight}`)
  }
  // The example book's notes carry their #tags on their last line, as every note made now does: written into their
  // names, the Inbox's once-a-book sweep moved 65 the first time it opened and said "Tags moved from 65 notes' names",
  // a notice a first-timer reads as something they did (18 Dec). Asked as the Inbox asks it.
  const moved = await h.evaluate(() => window.api.captures.tagsMoved()).catch((error) => ({ error: String(error) }))
  await check('the Inbox has no "Tags moved" notice: no example note held a #tag in its name', moved === null, JSON.stringify(moved))
  await check('the Inbox kept as it was', n("select count(*) from captures where status = 'open' and folder_id is null and archived_at is null and remembered_at is null") === before.inbox)
  // Nor a deck made from a tag with its cards all put away: “Painters leonardo” stayed on the shelf with 0 cards.
  const made = await v('decks:made')
  await check('Review has no decks and nothing due', (await v('decks:list')).length === 0 && made.length === 0 && (await v('review:queue')).length === 0, `decks from tags: ${made.join(', ')}`)
  // ⌘K forgets what was opened before too (the owner, 3 Dec): before typing it leads with nothing from the old book.
  await check('⌘K remembers no picks from before', n('select count(*) from picks') === 0, String(n('select count(*) from picks')))
  // Every open task is on hold, each in the project it stood in (a task in no project in "From before"), its light
  // subtasks with it; no project is deleted, each archived holding its own tasks.
  {
    const moved = before.filed.filter((one) => sql('select project_id as project from tasks where id = ?', one.id)?.project !== one.project)
    const projects = n("select count(*) from note_groups where list = 'projects'")
    await check(`every open task held in its own project (${before.filed.length}), no project deleted`, before.filed.length > 0 && moved.length === 0 && projects >= before.projects, JSON.stringify({ moved: moved.length, projects, was: before.projects }))
  }
  const standing = n(`select count(*) from tasks where status = 'open' and held_at is null and not ${LIGHT}`)
  const leftBehind = n(`select count(*) from tasks k join tasks p on p.id = k.step_of where k.status = 'open' and p.held_at is not null and k.project_id is not p.project_id`)
  await check('Tasks shows none of the old open tasks, their light subtasks gone with them', standing === 0 && leftBehind === 0, JSON.stringify({ standing, leftBehind }))
  await check('no highlight left in sight, each one waiting in the Archive', n("select count(*) from fresh_away where kind = 'highlight' and back_at is null") === before.highlights, String(before.highlights))
  await check('highlights, ribbons, reading progress and review history at zero', n('select count(*) from pdf_highlights') + n('select count(*) from ribbons') + n('select count(*) from pdf_reading') + n('select count(*) from review_log') === 0)
  // Put away, by id (a deck is listed by its name, so its cards are checked by their own ids): none in the Feed or Home.
  const away = new Set([
    ...(await v('archive:list')).things.map((one) => one.id),
    ...(() => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare("select id from fresh_away where kind in ('nugget', 'capture') and back_at is null").all().map((one) => one.id) } finally { db.close() } })()
  ])
  // Where each one shows: which page (feed or home), and the path to the field that holds it.
  const found = []
  const walk = (where, value, path) => {
    if (typeof value === 'string') { for (const id of away) if (value.includes(id)) found.push(`${where}${path} = ${id}`); return }
    if (value && typeof value === 'object') for (const [key, one] of Object.entries(value)) walk(where, one, `${path}.${key}`)
  }
  walk('feed', await v('feed'), '')
  walk('home', await v('home'), '')
  await check('the Feed and Home show nothing put away', found.length === 0, found.slice(0, 6).join('; '))
  // And as drawn, every frame from the moment it opens: a page opened again starts on its last answer, so Home drew the
  // notes just put away before its new one came (22 Dec).
  await h.evaluate(() => { const seen = window.__homeSeen = new Set(), from = performance.now(); const look = () => { for (const one of document.querySelectorAll('[data-page="home"] [data-nav]')) if (one.checkVisibility()) seen.add(one.innerText); if (performance.now() - from < 2500) requestAnimationFrame(look) }; look() })
  await c.go('home'); await wait(2600)
  const homeWords = await h.evaluate(() => [...window.__homeSeen].join('\n'))
  const homeSays = JSON.stringify(await v('home'))
  const drawn = (await v('archive:list')).things.map((one) => (one.title ?? one.name ?? '').trim()).filter((one) => one.length > 8 && homeWords.includes(one) && !homeSays.includes(one))
  await check('Home, as drawn, names nothing put away', homeWords.length > 40 && drawn.length === 0, JSON.stringify({ words: homeWords.length, drawn: drawn.slice(0, 6) }))
  // Tags: the held task's tag counts nothing live; its one task is there as waiting in Maybe. (Tasks' own Maybe leaves out
  // what an archived project holds; a tag's page has no other place to say it is still open.)
  {
    const listed = (await v('tags')).find((one) => one.tag === 'framing-shop')
    const page = await v('tag', 'framing-shop')
    await check('Tags: a tag only a task held in “From before” carried counts none live, and one in Maybe', listed?.count === 0 && listed.maybe === 1 && page.length === 1 && page[0].maybe, JSON.stringify({ listed, page }))
  }
  // The week's summary reads only what was written since the fresh moment: nothing yet, so it has nothing to sum up.
  {
    const monday = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
    const said = await v('ai:week', monday)
    await check('the week’s Hal AI summary reads nothing from before the fresh start', said?.error === 'Nothing was written this week to sum up', JSON.stringify(said))
  }

  // --- The Calendar after Start fresh (18 Dec). The owner held “Start fresh” on their book and asked "ive just started
  // afresh...?": the Calendar still said "23 late", the old tasks stood on their days, and old notes and pictures on
  // 9, 12 and 16 Dec. An everyday user opens the Calendar by keys and looks: no late count, none of the tasks now in
  // Maybe on their days, no day wearing a picture only archived notes held, and in Week, with the Inbox shown, none of
  // the archived notes at the minute they were caught.
  {
    const rows = (query) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).all() } finally { db.close() } }
    const pad = (k) => String(k).padStart(2, '0')
    const dayOf = (at) => (/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : ((d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)(new Date(at)))
    const today = dayOf(new Date().toISOString())
    const months = (key) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7))
    const press = async (key, times = 1) => { for (let i = 0; i < times; i++) (await h.keyboard.press(key), await wait(500)) }
    const held = rows(`select id, due_at as at from tasks where status = 'open' and held_at is not null and due_at is not null and not ${LIGHT} order by due_at desc`)
    const late = held.filter((one) => dayOf(one.at) < today)
    await c.go('calendar')
    await h.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {})
    await press('m'); await wait(400)
    const pill = await h.locator('[data-late-pill]').count()
    await check('the Calendar counts nothing late: the old book’s late tasks are in Maybe', late.length > 0 && pill === 0, `${late.length} late tasks held; "${await h.locator('[data-late-pill]').first().textContent().catch(() => 'no pill')}"`)
    // An empty month says so in one line at the page's foot, which the pane's soft foot leaves out: it stood blurred for
    // good, with nothing to scroll it clear (22 Dec frames).
    const said = await h.evaluate(() => {
      const line = document.querySelector('[data-month-empty]')?.getBoundingClientRect(), foot = document.querySelector('[data-pane-card] > [data-pane-foot]')
      if (!line || !foot) return null
      const f = foot.getBoundingClientRect(), px = (name) => (foot.style.getPropertyValue(name) || '0px 0px').split(' ').map(parseFloat)
      const [x, y] = px('--mf-hole-at'), [w, k] = px('--mf-hole-size')
      return { sharp: f.left + x <= line.left + 1 && f.left + x + w >= line.right - 1 && f.top + y <= line.top + 1 && f.top + y + k >= line.bottom - 1, line: Math.round(line.bottom), foot: Math.round(f.top) }
    })
    await check('“Nothing planned in …” stands sharp at the foot of an empty month', !!said && (said.sharp || said.line <= said.foot), JSON.stringify(said))
    // A goal reached before Start fresh stays in Goals' “Ended”, off the Calendar (the owner, 18 Dec, a reached goal on
    // 31 December: "why do i still see this after start over"). The example book's Kessel Run, reached, due 3 days ago.
    {
      const fresh = JSON.parse(rows("select value from settings where key = 'startFresh'")[0]?.value ?? '{}').at ?? ''
      const reached = rows(`select id, goal_at as at from nuggets where tier = 'goal' and closed_how = 'made it' and goal_at is not null and archived_at is null and closed_at < '${fresh}' order by goal_at desc`)
      const back = months(today) - months(dayOf(reached[0]?.at ?? today))
      await press('ArrowLeft', back)
      const marked = await h.evaluate((ids) => ids.filter((id) => document.querySelector(`[data-cal-goal="${id}"]`)), reached.map((one) => one.id))
      await check('no goal reached before Start fresh stands on the Calendar', reached.length > 0 && marked.length === 0, `${reached.length} reached before; marked: ${marked.join(', ')}`)
      await press('ArrowRight', back)
    }
    // The month of the latest late one, stepped back to as a person steps (←).
    const month = dayOf(late[0]?.at ?? new Date().toISOString())
    await press('ArrowLeft', months(today) - months(month)); await wait(400)
    const inMonth = held.filter((one) => dayOf(one.at).slice(0, 7) === month.slice(0, 7)).map((one) => one.id)
    const standing = await h.evaluate((ids) => ids.filter((id) => document.querySelector(`[data-plan-task="${id}"], [data-cal-task-bar="${id}"]`)), inMonth)
    await check(`its month (${month.slice(0, 7)}) shows none of the ${inMonth.length} tasks in Maybe on their days`, inMonth.length > 0 && standing.length === 0,
      `"${await h.locator('[data-cal-title]').first().textContent().catch(() => '?')}"; still on their days: ${standing.join(', ')}`)
    // A day wears a picture only a note in sight holds: the days whose pictures only archived notes held stay bare (a
    // day where a note in sight holds a picture, or a picture both kinds hold, is not judged).
    const notes = rows(`select archived_at is not null as away, captured_at as at, body from captures where status != 'discarded' and body like '%://assets/%'
      union all select archived_at is not null, created_at, body from nuggets where binned_at is null and superseded_by is null and tier not in ('card', 'deck') and body like '%://assets/%'
      union all select 0, day, body from day_pages where body like '%://assets/%'`)
    const pics = (body) => body.match(/:\/\/assets\/[\w.-]+\.(?:png|jpe?g|webp|heic|avif)/gi) ?? []
    const inSight = new Set(notes.filter((one) => !one.away).flatMap((one) => pics(one.body)))
    const notJudged = new Set(notes.filter((one) => !one.away || pics(one.body).some((src) => inSight.has(src))).map((one) => dayOf(one.at)))
    const bare = [...new Set(notes.filter((one) => one.away && pics(one.body).some((src) => !inSight.has(src))).map((one) => dayOf(one.at)))].filter((day) => !notJudged.has(day))
    const pictured = await h.evaluate((days) => days.filter((day) => document.querySelector(`[data-day="${day}"] [data-day-picture]`)), bare)
    await check('no day wears a picture only archived notes held', pictured.length === 0, `${bare.length} such days; pictured: ${pictured.join(', ')}`)
    // Week, the Inbox's notes shown at their minute (the switch on the bar, “What waits in the Inbox, when it was caught”), at the week of the
    // latest note put away: none of the archived ones is there.
    const away = rows("select c.id, c.captured_at as at from captures c join fresh_away f on f.kind = 'capture' and f.id = c.id where f.back_at is null and c.archived_at is not null and c.status != 'discarded' order by c.captured_at desc")
    const monday = (key) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d }
    await press('t'); await press('w'); await wait(400)
    const marks = h.locator('[data-day-captures-switch]')
    if ((await marks.getAttribute('aria-pressed')) !== 'true') (await marks.click(), await wait(400))
    const week = away[0] ? dayOf(away[0].at) : today
    await press('ArrowLeft', Math.round((monday(today) - monday(week)) / (7 * 864e5)))
    const thatWeek = away.filter((one) => monday(dayOf(one.at)).getTime() === monday(week).getTime()).map((one) => one.id)
    const marked = await h.evaluate((ids) => ids.filter((id) => document.querySelector(`[data-cal-capture="${id}"]`)), thatWeek)
    await shot('calendar-week')
    await check(`Week of ${week}: none of its ${thatWeek.length} archived notes shows at the minute it was caught`, thatWeek.length > 0 && marked.length === 0, `still marked: ${marked.join(', ')}`)
  }

  // ---- Goals and every count start from the fresh moment (the owner, 18 Dec, after holding it on their book: "ive just
  // started afresh...?", over two goals still under "Needs you now", a Month saying "22 of your 48 notes" and "33 tasks
  // done", a Year saying "226 captures" and "81% dealt with"). An everyday user walks Goals, Month, Year and Stats.
  {
    const rows = (query) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).all() } finally { db.close() } }
    // Each goal with a day was on ice from the moment, and its record kept for bringing it back.
    const iced = rows("select f.id from fresh_away f join nuggets n on n.id = f.id where f.kind = 'goal' and n.closed_how = 'on ice'").map((one) => one.id)
    const stillOpen = n("select count(*) from nuggets where tier = 'goal' and goal_at is not null and closed_at is null and binned_at is null and archived_at is null")
    await c.go('goals'); await wait(1200)
    const needs = await h.evaluate(() => [...document.querySelectorAll('[data-need-card], [data-goals-table] [data-goal-row]')].filter((one) => one.checkVisibility() && !one.closest('[data-example]')).map((one) => one.innerText.replace(/\s+/g, ' ').slice(0, 60)))
    await check('Goals: every goal with a day is on ice, none stands under way', iced.length > 0 && stillOpen === 0 && needs.length === 0, JSON.stringify({ iced: iced.length, stillOpen, needs }))
    await c.go('monthpage'); await wait(1500)
    const month = await h.evaluate(() => ({
      keep: [...document.querySelectorAll('[data-keep-drop="month"] [data-keep-row]')].map((one) => one.getAttribute('data-keep-row')),
      about: document.querySelector('[data-about-you]')?.innerText.replace(/\s+/g, ' ').slice(0, 160) ?? null
    }))
    await check('Month: “Keep or drop” asks about no goal, and “About you” says nothing of the old book', !month.keep.some((id) => iced.includes(id)) && month.about === null, JSON.stringify(month))
    await shot('fresh-month')
    // Nothing was added since the fresh moment, so the year has no notes to place and this week counts none.
    await c.go('yearpage'); await wait(1500)
    const yearSays = await h.evaluate(() => [...document.querySelectorAll('[data-year-kept] [data-group]')].map((one) => one.dataset.group))
    await check('Year: no notes from before under “Where your notes went”', yearSays.length === 0, `still shown: ${yearSays.join(', ')}`)
    await shot('fresh-year')
    await c.go('stats'); await wait(1500)
    const shades = await h.evaluate(() => { const chart = document.querySelector('[data-tag-split]'); return chart && { inks: new Set([...chart.querySelectorAll('[data-mark]')].map((one) => getComputedStyle(one).backgroundColor)).size, says: /faint part of a bar/.test(chart.parentElement.textContent) } })
    await check('Stats: “The faint part of a bar” is said only when the tags\' bars show two shades', !!shades && shades.says === shades.inks > 1, JSON.stringify(shades))
    const statsSays = await h.evaluate(() => ['Today', 'This week'].filter((title) => document.querySelector(`[data-page="stats"] [data-group="${title}"]`)))
    await check('Stats: “Today” and “This week” count nothing from before', statsSays.length === 0, `still shown: ${statsSays.join(', ')}`)
    await shot('fresh-stats')
  }

  // ---- Files, Sources and Gems after Start fresh (the owner, 18 Dec, "ive just started afresh...?": Files said 355
  // files and Unlinked 293, most of them pictures of notes in the Bin; Gems showed five made-up "Example" gems).
  // Self-contained: its own setup runs here, after Start fresh, so it changes nothing the steps above read.
  {
    const pictures = /(?:haligtree|mindflow):\/\/assets\/[^"'\s)\\]+/g
    const srcsOf = (query) => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare(query).all().flatMap((one) => [...(one.body ?? '').matchAll(pictures)].map((hit) => hit[0])) } finally { db.close() } }
    const unlinkedOnScreen = async () => Number(((await h.locator('[data-media-unlinked]').first().textContent({ timeout: 3000 }).catch(() => '')) ?? '').replace(/[^\d]/g, '') || 0)
    await c.go('media'); await wait(800)
    const unlinkedBefore = await unlinkedOnScreen()
    // An everyday user bins an Inbox note that holds a picture only it holds, by its row's right-click, as the owner
    // binned hundreds of bug-report screenshots before starting fresh.
    const elsewhere = new Set(srcsOf("select body from captures where not (status = 'open' and folder_id is null and archived_at is null) union all select body from nuggets union all select body from day_pages union all select src as body from media_added"))
    const holders = (() => { const db = new DatabaseSync(file, { readOnly: true }); try { return db.prepare("select id, body from captures where status = 'open' and folder_id is null and archived_at is null and body like '%://assets/%'").all() } finally { db.close() } })()
    const counts = new Map()
    for (const one of holders) for (const src of new Set([...(one.body ?? '').matchAll(pictures)].map((hit) => hit[0]))) counts.set(src, (counts.get(src) ?? 0) + 1)
    const own = new Map(holders.map((one) => [one.id, [...(one.body ?? '').matchAll(pictures)].map((hit) => hit[0]).find((src) => counts.get(src) === 1 && !elsewhere.has(src))]).filter(([, src]) => src))
    await c.go('inbox')
    const drawn = await h.locator('[data-page="inbox"] button[data-row][data-type="capture"]').evaluateAll((rows) => rows.map((one) => one.getAttribute('data-id')))
    const binned = drawn.find((id) => own.has(id))
    if (binned) {
      await h.locator(`[data-page="inbox"] button[data-row][data-id="${binned}"]`).first().click({ button: 'right' }); await wait(250)
      await h.getByRole('menuitem', { name: 'Move to the Bin' }).first().click(); await wait(800)
    }
    await check('set up: an Inbox note holding its own picture went to the Bin by its right-click', !!binned && n('select count(*) from captures where id = ? and status = ?', binned, 'discarded') === 1, `${own.size} candidates, ${drawn.length} rows drawn`)
    // What Files lists: no file held only by notes put away (archived by Start fresh, or in the Bin), and Unlinked
    // the same number as before: a file whose notes are put away is not "unlinked".
    const away = new Set(srcsOf("select body from captures where archived_at is not null or status = 'discarded' union all select body from nuggets where archived_at is not null or binned_at is not null"))
    for (const src of srcsOf("select body from captures where archived_at is null and status != 'discarded' union all select body from nuggets where archived_at is null and binned_at is null and superseded_by is null union all select body from day_pages union all select src as body from media_added where binned_at is null")) away.delete(src)
    await c.go('media'); await wait(800)
    const listed = (await v('media:list')).filter((one) => away.has(one.src)).map((one) => `${one.src.slice(-16)} (${one.uses.length} notes, ${one.how})`)
    const unlinkedAfter = await unlinkedOnScreen()
    await shot('files')
    await check('Files lists none of the files of notes put away, the binned note’s picture included', listed.length === 0, `${listed.length} of ${away.size} listed: ${listed.slice(0, 4).join(', ')}`)
    await check('Unlinked says the same number as before the note went to the Bin and the book started fresh', unlinkedAfter === unlinkedBefore, `before ${unlinkedBefore}, after ${unlinkedAfter}`)
    // Sources counts only notes and gems in sight: for who and for where, the counts add up to the notes and gems in
    // sight that name one (not archived, not in the Bin, not taken into a gem or a question's clues), never more.
    const inSight = (field) => n(`select (select count(*) from captures where status not in ('discarded', 'promoted') and archived_at is null and kind not in ('task', 'todo') and id not in (select capture_id from nuggets where capture_id is not null) and coalesce(trim(${field}), '') != '')
      + (select count(*) from nuggets where tier != 'card' and binned_at is null and archived_at is null and coalesce(trim(${field}), '') != '')`)
    const summed = (await v('sources')).reduce((sum, one) => ({ ...sum, [one.field]: (sum[one.field] ?? 0) + one.count }), {})
    const wrong = ['attribution', 'medium'].filter((field) => (summed[field] ?? 0) !== inSight(field)).map((field) => `${field}: counted ${summed[field] ?? 0}, in sight ${inSight(field)}`)
    await c.go('sources'); await wait(800)
    await shot('sources')
    await check('Sources counts only the notes and gems still in sight', wrong.length === 0, wrong.slice(0, 6).join(', '))
    // Gems: every gem is in the Archive. The page shows its ghost example, labelled "Example" and faded, as every empty page
    // does (the owner, 18 Dec, of the plain "in the Archive" card: "regarding ghost examples"), and its "Try it" says where
    // the person's own went.
    await c.go('nuggets'); await wait(800)
    await shot('gems')
    const made = await h.locator('[data-page="nuggets"] [data-example]').count()
    const says = (await h.locator('[data-page="nuggets"] [data-example-line]').first().textContent({ timeout: 3000 }).catch(() => '')) ?? ''
    await check('Gems shows its ghost example, saying the gems are in the Archive', made === 1 && /^Example/.test(says) && /in the Archive/.test(says), `examples drawn ${made}, says "${says}"`)
    // In the owner's sidebar (Notes first, Writing as its list), the sidebar beside Gems is Writing's, as beside every
    // page (the owner, 21 Dec), so it says nothing of the gems and never draws the page's painting a second time.
    await v('settings:set', { sidebarLook: 'notes', sidebarWritingView: 'list' }); await wait(900)
    await c.go('nuggets'); await wait(900)
    const side = await h.evaluate(() => ({
      tree: document.querySelector('[data-side-tab-tree]')?.getAttribute('data-side-tab-tree'),
      cards: document.querySelectorAll('[data-side-tab-tree] [data-empty]').length
    }))
    await shot('gems-sidebar')
    await check('beside Gems the sidebar is Writing’s, with no second card of the page’s words', side.tree === 'articles' && side.cards === 0, JSON.stringify(side))
  }

  // ---- Every empty page is the one empty page (the owner, 18 Dec, four empty pages side by side after Start fresh:
  // "where is the consistency?"; and on Review's: "notice the misalignment"). A first-timer who has just started fresh
  // walks the pages: each with nothing in it says so the one way (ui.tsx Empty: a title, one line, on the day's painting
  // unless it is a folder), once in the window, the painting on the page's own left edge under its toolbar. A page that
  // still holds rows (the Inbox was kept) or shows its made-up example is not empty, and is passed over by name.
  {
    const pages = ['articles', 'nuggets', 'questions', 'reading', 'goals', 'recent', 'feed', 'queue', 'projects', 'sources', 'tags', 'map', 'discarded']
    const wrong = []
    const passed = []
    const examples = []
    const wide = {}
    for (const id of pages) {
      await c.go(id); await wait(900)
      if (id === 'tags') {
        // The tasks done before are still on record, so their tags are: each says what it holds, never a bare 0 (22 Dec).
        const counts = await h.evaluate(() => [...document.querySelectorAll('[data-page="tags"] [data-tag-count]')].map((one) => one.innerText.trim()))
        // One whose open tasks went to Maybe says how many wait there (23 Dec).
        await check('Tags: a tag with nothing live says what is in Maybe or done, never 0', counts.some((one) => / (done|in Maybe)$/.test(one)) && !counts.includes('0'), JSON.stringify(counts))
      }
      const seen = await h.evaluate((id) => {
        const on = (one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true })
        const page = [...document.querySelectorAll(`[data-page="${id}"]`)].find(on)
        if (!page) return { gone: true }
        const empties = [...page.querySelectorAll('[data-empty]')].filter(on)
        const titles = [...document.querySelectorAll('[data-empty] h2')].filter(on).length
        const full = [...page.querySelectorAll('[data-row], [data-example], [data-recent-page] button, [data-projects-page] [data-project-row]')].some(on)
        // A page with nothing of the person's yet shows its ghost example (example.tsx): the owner, 18 Dec, "i like the empty
        // pages with ghost made up examples, i just want consistency". Its painting and its "Example" line both stand on
        // the page's box edge, as every empty page's painting does.
        const ex = [...page.querySelectorAll('[data-example-frame]')].find(on)
        const exScene = ex?.parentElement?.parentElement?.querySelector(':scope > [data-scene="rest"]')
        const exLine = ex?.querySelector('[data-example-line]')
        // The made-up rows stand where the real ones will: on that same box edge.
        const exRows = ex?.querySelector('[data-example] .list-edge')
        const box = empties[0]
        const art = box?.querySelector(':scope > [data-empty-art]')
        const rest = box?.parentElement?.parentElement?.querySelector(':scope > [data-scene="rest"]')
        const under = box ?? ex
        const head = [...page.querySelectorAll('header, [data-list-tabs], h1')].find((one) => on(one) && (!under || one.getBoundingClientRect().bottom <= under.getBoundingClientRect().top + 1))
        // How far in from its column a page's boxes stand (main.css --list-edge), as “Add a task” and every row do.
        const boxEdge = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--list-edge')) * parseFloat(getComputedStyle(document.documentElement).fontSize)
        return { boxEdge, empties: empties.length, titles, h2: !!box?.querySelector('h2'), full, folder: !!art, painting: rest ? Math.round(rest.getBoundingClientRect().left) : null, edge: head ? Math.round(head.getBoundingClientRect().left) : null, example: !!ex, exPainting: exScene ? Math.round(exScene.getBoundingClientRect().left) : null, exWide: exScene ? Math.round(exScene.getBoundingClientRect().width) : null, exLine: exLine ? Math.round(exLine.getBoundingClientRect().left) : null, exRows: exRows ? Math.round(exRows.getBoundingClientRect().left) : null }
      }, id)
      if (seen.gone) { wrong.push(`${id}: page never came`); continue }
      // It starts as far under its bar as a full page does (21 Dec: Goals' example stood 51px down, its rows 17).
      const top = id === 'map' ? null : await topGap(h)
      if (top && (top.gap < 16 || top.gap > 25)) wrong.push(`${id}: starts ${top.gap}px under its bar`)
      if (seen.example) {
        const at = seen.edge + 12 + seen.boxEdge
        const off = [
          seen.exPainting !== null && Math.abs(seen.exPainting - at) > 2 && `example's painting at ${seen.exPainting}px`,
          seen.exLine !== null && Math.abs(seen.exLine - at) > 2 && `"Example" line at ${seen.exLine}px`,
          seen.exRows !== null && Math.abs(seen.exRows - at) > 2 && `its rows at ${seen.exRows}px`
        ].filter(Boolean)
        if (off.length) wrong.push(`${id}: ${off.join(', ')}, the page's box edge at ${at}px`)
        else examples.push(id)
        if (seen.exWide !== null) wide[id] = seen.exWide
        continue
      }
      if (!seen.empties) { passed.push(id); continue }
      const why = [
        seen.empties !== 1 && `${seen.empties} empty blocks on the page`,
        seen.titles !== 1 && `${seen.titles} empty titles in the window`,
        !seen.h2 && 'no h2',
        !seen.folder && seen.painting === null && 'no painting',
        seen.painting !== null && (seen.edge === null || Math.abs(seen.painting - seen.edge - 12 - seen.boxEdge) > 2) && `painting at ${seen.painting}px, the page's box edge at ${seen.edge + 12 + seen.boxEdge}px`
      ].filter(Boolean)
      if (why.length) wrong.push(`${id}: ${why.join(', ')}`)
    }
    // Each as wide as the widest: Books' kept room for a book's panel with no book to open (22 Dec).
    const widest = Math.max(...Object.values(wide))
    for (const [id, w] of Object.entries(wide)) if (w < widest - 2) wrong.push(`${id}: its example is ${w}px wide, the others ${widest}px`)
    await shot('empty-pages')
    // Nor is a digest or a milestone of the old book still in the corner: it said "You wrote on 107 days" (22 Dec).
    const corner = await h.locator('[data-wrap-corner], [data-celebration] > *').filter({ visible: true }).allInnerTexts()
    await check('no digest or milestone of the old book is left in the sidebar’s corner', corner.length === 0, JSON.stringify(corner))
    await check(`every empty page is the one empty page: painted, titled, once, on the page's left edge (examples: ${examples.join(', ') || 'none'}; not empty: ${passed.join(', ') || 'none'})`, wrong.length === 0, wrong.join('; '))
    // Projects too: every project, done tasks and all, under “Archived”, so the page shows its example (the owner, 18 Dec,
    // "work" with "3 in Maybe" and 11 done after Start fresh: "not going all the way").
    await check('Projects shows no project of the old book, only its example', examples.includes('projects'), `examples: ${examples.join(', ')}; not empty: ${passed.join(', ')}`)
    // Nor their finished tasks: All's “Done” listed every old project's done tasks, and those in no project.
    await c.go('alltasks'); await wait(900)
    const done = await h.locator('[data-done-fold]').filter({ visible: true }).count()
    // Nor their open tasks, held by Start fresh in the archived "From before": All showed “Maybe 30”.
    const maybe = await h.locator('h2, button').filter({ visible: true, hasText: /^Maybe\s*\d/ }).count()
    await check('Tasks’ “All” has no “Maybe” of the old book', maybe === 0, `${maybe} Maybe headings`)
    await check('Tasks’ “All” has no “Done” of the old book', done === 0, `${done} Done headings: "${await h.locator('[data-done-fold]').first().textContent().catch(() => '')}"`)
    // Each empty page says where the person's own went (24 Dec: only Gems and Questions did, so Tasks, Goals and Review
    // showed nothing but made-up rows, as if theirs were lost).
    const said = {}
    for (const [id, mark] of [['alltasks', '[data-example-line]'], ['goals', '[data-example-line]'], ['review', '[data-first-ways], [data-example-line]']]) {
      await c.go(id); await wait(700)
      if (id === 'review') { await h.locator('[data-chips="review"] [data-chip="decks"]').first().click(); await wait(700) }
      said[id] = (await h.locator(`[data-page="${id}"]`).locator(mark).filter({ visible: true }).first().textContent({ timeout: 3000 }).catch(() => '')) ?? ''
    }
    await check('Tasks, Goals and Review say where yours from before went', /under Projects, in “Archived”/.test(said.alltasks) && /under “On ice”/.test(said.goals) && /from before are in the Archive/.test(said.review), JSON.stringify(Object.fromEntries(Object.entries(said).map(([id, one]) => [id, one.slice(-110)]))))
    // A first-timer acts from the example card itself: a real button named for the page under its sentence, never
    // underlined words inside it (the owner, 18 Dec, Goals' “set a goal” read as text), and pressing it makes the thing.
    const card = (id) => h.evaluate((id) => {
      const page = [...document.querySelectorAll(`[data-page="${id}"]`)].find((one) => one.checkVisibility())
      const line = page?.querySelector('[data-example-line]')
      return line ? { acts: [...line.querySelectorAll('[data-example-act]')].map((one) => one.textContent.trim()), inWords: line.querySelectorAll('.mf-prose button, .mf-prose a').length, hand: [...line.querySelectorAll('[data-example-act]')].every((one) => getComputedStyle(one).cursor === 'pointer') } : null
    }, id)
    await c.go('goals'); await wait(900)
    const goals = await card('goals')
    await c.go('projects'); await wait(900)
    const projectsCard = await card('projects')
    const had = n("select count(*) from note_groups where list = 'projects' and archived_at is null")
    await h.locator('[data-page="projects"] [data-example-act="New project"]').first().click().catch(() => {}); await wait(900)
    const made = n("select count(*) from note_groups where list = 'projects' and archived_at is null") - had
    await h.keyboard.press('Enter'); await wait(400)
    await check('the example cards on Goals and Projects each have a button named for the page (“New goal”, “New project”), no link in their words, and “New project” makes one',
      goals?.acts[0] === 'New goal' && projectsCard?.acts[0] === 'New project' && goals.inWords === 0 && projectsCard.inWords === 0 && goals.hand && projectsCard.hand && made === 1,
      JSON.stringify({ goals, projects: projectsCard, made }))
  }
  // Everything the person made, not only notes (the owner, 18 Dec: "dude, everthing ... unless it comes from outside e.g
  // apple calendar"): the Journal, the Calendar's own events, Tasks' Routines and People show nothing of the old book, and
  // every row of it is kept in fresh_away, none deleted.
  {
    await c.go('journal'); await wait(900)
    const words = await h.evaluate(() => [...document.querySelectorAll('[data-page="journal"] .ProseMirror')].filter((one) => one.checkVisibility()).map((one) => one.textContent.trim()).join(''))
    const journal = n('select (select count(*) from day_pages) + (select count(*) from journal) + (select count(*) from period_pages)')
    await c.go('calendar'); await wait(900)
    const events = await h.locator('[data-cal-event], [data-cal-event-chip]').filter({ visible: true }).count()
    // Nor a task of it, done ones too: “Water the plants”, done that morning, still stood on its day (22 Dec).
    const onDays = await h.locator('[data-cal-block], [data-cal-untimed], [data-cal-task-bar]').filter({ visible: true }).allInnerTexts()
    await c.go('routines'); await wait(900)
    const routines = await h.locator('[data-page="routines"] [data-task-row]:not([data-example] *)').filter({ visible: true }).count()
    const offered = (await v('practices:list')).length
    const named = (await v('sources')).filter((one) => one.count === 0).map((one) => one.name)
    const kept = { journal: n("select count(*) from fresh_away where kind in ('day_pages', 'journal', 'period_pages')"), events: n("select count(*) from fresh_away where kind = 'events'") }
    await shot('journal-calendar-routines')
    await check('the Journal, the Calendar’s own events, Routines and People show nothing of the old book, each kept, none deleted',
      before.journal + before.events + before.practices > 0 && journal === 0 && words === '' && events === 0 && onDays.length === 0 && routines === 0 && offered === 0 && named.length === 0 && kept.journal === before.journal && kept.events >= before.events,
      JSON.stringify({ before: { journal: before.journal, events: before.events, practices: before.practices }, after: { journal, words: words.slice(0, 60), events, onDays: onDays.slice(0, 4), routines, offered, named: named.slice(0, 4), kept } }))
  }
  // A page's main button is one filled box on every page (the owner, 18 Dec: "why doesn't that CTA look like 'new goal'";
  // 21 Dec: "what is the CTA on this page and have you stayed consistent with other pages?").
  {
    const look = async (page, sel) => {
      await c.go(page); await wait(900)
      return h.evaluate((sel) => {
        const one = [...document.querySelectorAll(sel)].find((el) => el.checkVisibility())
        if (!one) return null
        const st = getComputedStyle(one)
        return { fill: st.backgroundColor, line: st.borderTopColor, border: st.borderTopWidth, radius: st.borderTopLeftRadius, plus: !!one.querySelector('svg') }
      }, sel)
    }
    const want = await look('goals', '[data-new-goal]')
    const got = { calendar: await look('calendar', '[data-cal-new-event]'), review: await look('review', '[data-main-act]'), reading: await look('reading', '[data-reading-add]'), writing: await look('articles', '[data-new-writing="note"]'), gems: await look('nuggets', '[data-new-writing="gem"]'), questions: await look('questions', '[data-new-writing="question"]') }
    const off = Object.entries(got).filter(([, one]) => JSON.stringify(one) !== JSON.stringify(want)).map(([page]) => page)
    await check('the one main button of Review, Books, Writing, Gems, Questions and the Calendar looks like Goals’ “New goal”',
      !!want && off.length === 0, JSON.stringify({ want, off, ...Object.fromEntries(off.map((page) => [page, got[page]])) }))
  }
  // Someone whose picture folder is empty (moved, or not filled yet) is never told that pictures are on their way: the
  // first empty page opened kept a painting's room for them, then jumped up over it.
  {
    const bare = mkdtempSync(join(tmpdir(), 'no-pictures-'))
    const { sceneryFolders } = await v('settings')
    const told = await v('scenery', [bare])
    await v('scenery', sceneryFolders ?? []); rmSync(bare, { recursive: true, force: true })
    await check('an empty picture folder never has a page wait for a painting', told.scanning === false && told.scenes.length === 0, JSON.stringify(told))
  }
  // Someone who turns Scenery off has every page start at the same height still: with no painting over it, Goals' example
  // stood 31px under its bar, its rows 17.
  {
    await c.go('settings'); await h.click('[data-section="Scenery"]'); await wait(600)
    const toggle = h.locator('[data-setting-title="Scenery"] [role="switch"]').first()
    const folder = () => h.locator('[data-scenery-folder]').first().innerText().then((text) => text.replace(/\s+/g, ' ')).catch(() => 'no folder')
    const full = await folder()
    await toggle.click(); await wait(600)
    const tops = {}
    const turned = await toggle.getAttribute('aria-checked')
    const off = await folder()
    // Its small copies may still be being made ("40 pictures, 2 ready"): it says what it holds from the first, never none.
    const held = (said) => Number(/· ([1-9]\d*) picture/.exec(said)?.[1] ?? 0)
    await check('with Scenery off, its folder still says how many pictures it holds, never that it is empty', held(full) > 0 && held(off) >= held(full), JSON.stringify({ full, off }))
    for (const id of ['goals', 'queue', 'sources', 'discarded']) { await c.go(id); await wait(900); tops[id] = (await topGap(h))?.gap }
    await shot('no-scenery')
    // The first task typed in: the example goes out over it as it does over a painting, not simply gone from the page.
    await h.evaluate(() => {
      window.__ghosts = []
      new MutationObserver((all) => all.forEach((one) => one.addedNodes.forEach((node) => {
        if (node.nodeType === 1 && node.hasAttribute('inert') && (node.matches('[data-example-frame]') || node.querySelector('[data-example-frame]'))) window.__ghosts.push(node)
      }))).observe(document.body, { childList: true })
    })
    await c.go('alltasks'); await wait(900)
    const shown = await h.locator('[data-page="alltasks"] [data-example-frame]').filter({ visible: true }).count()
    await h.getByPlaceholder(/^Add a task/).filter({ visible: true }).first().click(); await h.keyboard.type('Water the ferns'); await h.keyboard.press('Enter'); await wait(1200)
    const faded = await h.evaluate(() => ({ drawn: window.__ghosts.length, left: window.__ghosts.filter((one) => one.isConnected).length }))
    await check('with Scenery off, the first task fades the example out over the page, and nothing of it is left', shown === 1 && faded.drawn === 1 && faded.left === 0, JSON.stringify({ shown, ...faded }))
    await check('with Scenery off, an empty page starts as far under its bar as any other', turned === 'false' && Object.values(tops).every((gap) => gap >= 16 && gap <= 25), JSON.stringify({ turned, tops }))
  }
  // Weeks on, the reader wants that book's marks again (the owner, 22 Dec: "archive them"). The Archive lists the book
  // under “Highlights in books”; “Bring back” puts the line where it stood, its colour, note and passage with it, and ⌘Z
  // puts both away again. The PDF itself never went.
  {
    await c.go('archived'); await wait(1000)
    await h.locator('[data-page="archived"] [data-archive-group="marks"]').first().click(); await wait(700)
    const row = h.locator(`[data-page="archived"] [data-archive-marks="${pdf}"]`).first()
    const words = (await row.innerText().catch(() => '')).replace(/\s+/g, ' ')
    await shot('highlights-archived')
    await check('the Archive lists the book’s highlights and the passage kept from them', /\d+ highlights?, \d+ kept as (a passage|passages)/.test(words), words)
    const waits = () => n('select count(*) from captures where id = ? and archived_at is not null', passage)
    await row.hover(); await wait(300)
    await row.locator('[data-archive-back]').first().click(); await wait(1200)
    await check('“Bring back” puts the highlight back whole, its passage with it', markOf() === markBefore && markBefore !== 'null' && waits() === 0, JSON.stringify({ was: markBefore, now: markOf(), passageWaits: waits() }))
    await check('the book they are in was kept', !pdf.includes('aaaa') && n('select count(*) from media_added where src = ?', pdf) === 1, pdf)
    await h.keyboard.press('Meta+z'); await wait(1200)
    await check('⌘Z puts both away again', markOf() === 'null' && waits() === 1 && (await row.count()) === 1, JSON.stringify({ now: markOf(), passageWaits: waits() }))
  }
  // The old Journal and events wanted back too: Settings, where they were put away, says how many wait and brings them
  // back whole, with ⌘Z (24 Dec: it said all of it waits “until you bring it back”, and nothing could).
  {
    await c.go('settings'); await wait(900)
    const row = h.locator('[data-fresh-rows]').first()
    await row.scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => undefined)
    const waits = () => n("select count(*) from fresh_away where kind in ('day_pages', 'journal', 'events', 'milestones') and back_at is null")
    const [was, says] = [waits(), (await row.innerText().catch(() => 'no row')).replace(/\s+/g, ' ')]
    await shot('rows-waiting')
    await row.locator('[data-fresh-rows-back]').click({ timeout: 5000 }).catch(() => undefined); await wait(1200)
    const now = waits()
    await h.keyboard.press('Meta+z'); await wait(1200)
    await check('Settings brings the old Journal and events back, and ⌘Z puts them away again', was > 0 && /Still put away:/.test(says) && now === 0 && waits() === was, JSON.stringify({ was, now, after: waits(), says }))
  }
} catch (error) {
  await check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
