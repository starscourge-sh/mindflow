// What a calendar is tied to (main/events.ts, calendar-events.tsx CalendarLayers, side-folder-section.tsx folderMenu,
// folder-view.tsx): the user, 17 Nov, "what exactly is the synergy between 'calendars' and everything else...?".
// 1. A calendar's right-click "Keep its notes in a folder › Trips": said with Undo; a note made for one of its events
//    goes into Trips; Trips' page shows the calendar's coming events.
// 2. A folder's own right-click offers the same tie from its side.
// 3. A calendar is a project (4 Dec): made from the Calendar it is a project in Tasks, in the same colour, and an event
//    in it is listed there; a project with no events is not.
// Real pointer for the menus.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-q2/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/calendar-ties.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, v, go, send, close } = s
const wait = (ms) => h.waitForTimeout(ms)
const cal = async (id) => (await v('calendars')).find((one) => one.id === id)
const menuLine = (words) => h.locator('[role="menuitem"]', { hasText: words }).first()
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const folder = await v('folders:make', 'Lisbon trip', null)
  const made = await v('calendar:set', { name: 'Travel' })
  const first = new Date(Date.now() + 86_400_000); first.setHours(9, 0, 0, 0)
  await v('event:add', { title: 'Book the flights', start: first.toISOString(), end: new Date(first.getTime() + 1_800_000).toISOString(), calendarId: made.id })
  await go('calendar'); await wait(1500)
  // The left panel, where the projects are listed, opened if it is put away.
  const panel = h.locator('[data-cal-left-toggle][aria-pressed="false"]')
  if (await panel.count()) { await panel.click(); await wait(700) }
  // 1. Tied from the calendar's menu.
  await h.evaluate((id) => document.querySelector(`[data-cal-layer="${id}"]`)?.scrollIntoView({ block: 'center' }), made.id); await wait(300); await h.locator(`[data-cal-layer="${made.id}"]`).click({ button: 'right' }); await wait(400)
  await menuLine('Keep its notes in a folder').hover(); await wait(400)
  await menuLine('Lisbon trip').click(); await wait(600)
  check('the calendar\'s menu ties it to a folder', (await cal(made.id))?.folder === folder, JSON.stringify(await cal(made.id)))
  check('and says so, with Undo', (await h.locator('[role="status"]', { hasText: 'now goes to Lisbon trip' }).count()) >= 1)
  const start = new Date(Date.now() + 2 * 86_400_000); start.setHours(10, 0, 0, 0)
  const event = await v('event:add', { title: 'Lisbon flight', start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), calendarId: made.id })
  const note = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Pack the adapter' }] }] } }))
  await v('event:note:link', event.key, note); await wait(400)
  const held = await v('folders:items', folder)
  check('a note made for one of its events goes into the folder', held.some((one) => one.id === note), JSON.stringify(held.map((one) => one.title)))
  await send('folder', `folders:${folder}`); await wait(1500)
  const shown = await h.evaluate(() => [...document.querySelectorAll('[data-folder-event]')].map((one) => one.textContent))
  check('the folder\'s page shows the calendar\'s coming events', shown.some((one) => one.includes('Lisbon flight')), JSON.stringify(shown))
  // 2. From the folder's side: untied from its own menu (on Writing's page, where its folders are).
  await go('articles'); await wait(1500)
  const row = h.locator(`[data-page="articles"] [data-folder-open="${folder}"]`).first()
  if (await row.count()) {
    await row.click({ button: 'right' }); await wait(400)
    await menuLine('Notes of Travel').hover(); await wait(400)
    await h.getByRole('menuitem', { name: 'Travel', exact: true }).click(); await wait(600)
    check('a folder\'s own menu unties it', (await cal(made.id))?.folder === null, JSON.stringify(await cal(made.id)))
  } else check('Writing lists the folder', false)
  // 3. The calendar is the project: in Tasks' projects, by name and colour; a project with no events is not listed.
  const project = (await v('projects')).find((one) => one.id === made.id)
  check('a calendar made on the Calendar is a project in Tasks, in its colour', !!project && project.name === 'Travel' && (await cal(made.id))?.color === (project.color ?? (await cal(made.id))?.color), JSON.stringify(project))
  await go('calendar'); await wait(1200)
  const listed = await h.evaluate(() => [...document.querySelectorAll('[data-island="Projects"] [data-cal-layer]')].map((one) => one.getAttribute('data-cal-layer')))
  const idle = (await v('calendars')).find((one) => !one.goal && !one.events)
  check('the Calendar lists the project with events, and not one without', listed.includes(made.id) && (!idle || !listed.includes(idle.id)), JSON.stringify(listed))
  // 4. A goal's sessions on a calendar of its own, from the goal page's "…": a session on a task tied to the goal shows
  //    there, read only; taken off, the calendar goes.
  const goal = (await v('items', 'goal')).find((one) => !one.closedAt)
  const step = await v('study', goal.id, 'Practise the opening for the goal')
  const session = await v('session:start', step.id, undefined, 60_000)
  await wait(300); await v('session:end', session, '', true); await wait(300)
  await send('goal', goal.id); await wait(1800)
  await h.locator('[data-open] button[aria-label="More"], [data-open] [data-menu-button]').first().click(); await wait(400)
  await menuLine('Show its sessions on the Calendar').click(); await wait(700)
  const own = (await v('calendars')).find((one) => one.goal === goal.id)
  check('the goal page\'s "…" puts its sessions on a calendar of its own, named for it', !!own && goal.title.startsWith(own.name.replace(/…$/, '')), JSON.stringify(own))
  const day = new Date(); day.setHours(0, 0, 0, 0)
  const on = await v('events', day.toISOString(), new Date(day.getTime() + 86_400_000).toISOString())
  const mine = on.find((one) => one.calendarId === own?.id)
  check('a session on its task shows there, read only', !!mine && mine.readOnly === true && mine.key.startsWith('session:'), JSON.stringify(mine))
  await h.locator('[data-open] button[aria-label="More"], [data-open] [data-menu-button]').first().click(); await wait(400)
  await menuLine('Take its sessions off the Calendar').click(); await wait(700)
  check('and taken off, its calendar goes', !(await v('calendars')).some((one) => one.goal === goal.id))
  // 5. Tasks and Study are switches apart from the calendars (25 Nov); an event is a tap from a note about it on Today
  //    and on the Journal's day.
  await go('calendar'); await wait(1200)
  const apart = await h.evaluate(() => ({
    inMine: !!document.querySelector('[data-island="Projects"] [data-cal-layer="tasks"], [data-island="Projects"] [data-cal-layer="study"]'),
    also: [...document.querySelectorAll('[data-island="Also on the calendar"] [data-cal-layer] [role="switch"]')].length
  }))
  check('"Tasks" and "Study" sit apart from the projects, as two switches', !apart.inMine && apart.also === 2, JSON.stringify(apart))
  if (await h.locator('[data-cal-left-toggle][aria-pressed="false"]').count()) { await h.locator('[data-cal-left-toggle]').click(); await wait(700) }
  await h.evaluate(() => document.querySelector('[data-cal-layer="tasks"]')?.scrollIntoView({ block: 'center' }))
  await h.locator('[data-cal-layer="tasks"] [role="switch"]').click(); await wait(500)
  check('the Tasks switch hides the tasks', ((await v('settings')).calendarHidden ?? []).includes('tasks'))
  await h.locator('[data-cal-layer="tasks"] [role="switch"]').click(); await wait(500)
  const soon = new Date(Date.now() + 30 * 60_000)
  if (soon.getDate() === new Date().getDate() && soon.getHours() < 23) {
    const met = await v('event:add', { title: 'Coffee with Ines', start: soon.toISOString(), end: new Date(soon.getTime() + 30 * 60_000).toISOString(), calendarId: made.id })
    await go('home'); await wait(1500)
    const next = h.locator(`[data-next-event="${met.key}"]`)
    check('Today shows the next event', (await next.count()) === 1 && (await next.textContent()).includes('Coffee with Ines'))
    await next.locator('[data-event-note-for]').click(); await wait(1200)
    const linked = (await v('events', new Date(Date.now() - 86_400_000).toISOString(), new Date(Date.now() + 86_400_000).toISOString())).find((one) => one.key === met.key)
    check('"Write a note about it" makes a note tied to the event', linked?.noted === 1, JSON.stringify(linked))
    await go('day', new Date().toLocaleDateString('sv')); await wait(1800)
    const row = h.locator(`[data-day-event="${met.key}"]`)
    check('the Journal\'s day lists the event, its note one tap away', (await row.count()) === 1 && (await row.textContent()).includes('Open its note'), await row.textContent().catch(() => 'missing'))
  } else console.log('SKIP the next-event part: too late in the day for an event in half an hour')
} finally {
  await close()
}
done()
