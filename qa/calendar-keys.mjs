// A power user on keys in the Calendar, never touching the pointer (27 Nov, items 36 and 37): in Week, G glides the
// hours to the day's end and g g back to its start; in Month, G picks the month's last day and g g its first; then at
// 560 by 400, N in Month and in Week opens a new event on a day, whole inside the window, its line taking the keys.
// In Month, the run moved to its top by the browser (no hand on it) goes back, never naming January 1900.
//
//   qa/run-one.sh out-gate calendar-keys            (QA_SHOTS=dir keeps a picture of each step)
import { mkdirSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${String(detail).slice(0, 400)})` : ''}`), !!ok)
// Thirteen minutes to three: the red pill saying the time now stands just above an hour's own label.
const c = await sandbox({ width: 1300, height: 860, at: '14:47' })
const { h, go, size, page } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name, target = h) => shots && target.screenshot({ path: `${shots}/${name}.png` }).catch(() => {})
const pad = (n) => String(n).padStart(2, '0')
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

try {
  await go('calendar')
  await h.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {})
  await h.keyboard.press('w')
  await wait(700)
  const hours = () => h.evaluate(() => { const el = document.querySelector('[data-cal-level] [data-cal-scroll]'); return el ? { top: Math.round(el.scrollTop), end: Math.round(el.scrollHeight - el.clientHeight) } : null })
  let at = await hours()
  await h.keyboard.press('Shift+G')
  await wait(900)
  let now = await hours()
  check('Week, G: the hours glide to the day’s end', !!now && now.top >= now.end - 2, JSON.stringify({ was: at, now }))
  // At the day's end, Sunday's last hours are clear: no floating "New" stands on them, the page's own "New event" is the
  // one way to add (13 Dec, read in a test's frames: "New" over Sunday's events).
  const over = await h.evaluate(() => {
    const fab = document.querySelector('div[data-new-float]:not(:root)')?.getBoundingClientRect()
    const grid = document.querySelector('[data-cal-level] [data-cal-scroll]')?.getBoundingClientRect()
    return { fab: !!fab, covers: !!fab && !!grid && fab.top < grid.bottom && fab.left < grid.right, own: [...document.querySelectorAll('button')].some((one) => one.textContent.trim() === 'New event') }
  })
  check('Calendar: nothing floats over the days, "New event" is there', !over.covers && over.own, JSON.stringify(over))
  await h.keyboard.press('g')
  await h.keyboard.press('g')
  await wait(900)
  now = await hours()
  check('…g g: back to the day’s first hour', !!now && now.top <= 1, JSON.stringify(now))
  await shot('week-gg')
  // The time now, in its red pill, never stands on an hour's label (at 14:47 it cut through “15:00”, 22 Dec).
  const pill = await h.evaluate(() => {
    const at = (el) => { const { top, bottom } = el.getBoundingClientRect(); return { top, bottom } }
    const now = document.querySelector('[data-cal-now-pill]'), box = now && at(now)
    const hours = [...document.querySelectorAll('[data-cal-hour]')]
    return { now: now?.textContent, hours: hours.length, met: hours.filter((one) => box && at(one).top < box.bottom && at(one).bottom > box.top).map((one) => one.textContent) }
  })
  check('Week: the time now stands clear of every hour written beside it', !!pill.now && pill.hours > 20 && !pill.met.length, JSON.stringify(pill))

  await h.keyboard.press('m')
  await wait(900)
  // The picked day, as the month draws it: the style rule that lights its number.
  const picked = () => h.evaluate(() => [...document.querySelectorAll('style')].map((one) => one.textContent?.match(/\[data-day="(\d{4}-\d{2}-\d{2})"\] \[data-day-number\]/)?.[1]).find(Boolean) ?? null)
  const month = new Date()
  await h.keyboard.press('Shift+G')
  await wait(400)
  const last = dayKey(new Date(month.getFullYear(), month.getMonth() + 1, 0))
  check(`Month, G: the month’s last day is picked (${last})`, (await picked()) === last, String(await picked()))
  await h.keyboard.press('g')
  await h.keyboard.press('g')
  await wait(400)
  const first = dayKey(new Date(month.getFullYear(), month.getMonth(), 1))
  check(`…g g: its first day (${first})`, (await picked()) === first, String(await picked()))
  await shot('month-gg')
  // The browser moving the month's run with no hand on it (laid out again, a place put back) leaves it at its top,
  // January 1900: the run puts itself back and the heading keeps this month (the owner, 14 Dec: the Calendar opened on
  // January 1900). Done in the page, as only the browser does it; no person can.
  const named = () => h.evaluate(() => document.querySelector('[data-cal-title]')?.textContent ?? '')
  await h.evaluate(() => { const run = document.querySelector('[data-month-run]'); if (run) { run.scrollTop = 0; run.dispatchEvent(new Event('scrollend')) } })
  await wait(600)
  const thisMonth = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month.getMonth()]
  const reset = await h.evaluate(() => ({ top: Math.round(document.querySelector('[data-month-run]')?.scrollTop ?? -1) }))
  check(`Month, its run reset by the browser: it goes back, the heading keeps ${thisMonth}`, reset.top > 0 && (await named()).includes(thisMonth) && !(await named()).includes('1900'), JSON.stringify({ ...reset, named: await named() }))
  await h.keyboard.press('Escape')
  await wait(300)

  // A smaller window, where a week has room for a line or two (at the smallest, for none): every name in it is whole, and
  // what has no line is counted in sight; so is the dot of a week with a summary. The smallest one drew its counts below the day's foot, then over its line at the right (22 Dec).
  for (const [wide, high] of [[1190, 730], [1190, 600], [560, 400]]) {
    await size(wide, high); await wait(900)
    // The things in each day, and the bars across days in each week.
    const cutNow = () => h.evaluate(() => {
      const run = document.querySelector('[data-month-run]')?.getBoundingClientRect()
      const past = (box, things) => {
        const at = box.getBoundingClientRect()
        if (!run || at.top < run.top - 1 || at.bottom > run.bottom + 1) return []
        return things.map((one) => ({ one, r: one.getBoundingClientRect(), list: one.closest('.overflow-hidden')?.getBoundingClientRect() })).filter(({ r, list }) => r.height > 4 && (r.bottom > Math.min(at.bottom, list?.bottom ?? at.bottom) + 1 || r.right > at.right + 1))
          .map(({ one, r, list }) => `${box.dataset.day ?? box.dataset.monthWeek}: ${one.textContent.trim().slice(0, 24)} ${Math.round(r.bottom)} past ${Math.round(Math.min(at.bottom, list?.bottom ?? at.bottom))}`)
      }
      return [...[...document.querySelectorAll('[data-month-run] [data-day]')].flatMap((day) => past(day, [...day.querySelectorAll('button')])),
        ...[...document.querySelectorAll('[data-month-run] [data-month-week]')].flatMap((week) => past(week, [...week.querySelectorAll('[data-month-bars] > div, [data-week-number] > span')]))]
    })
    // The weeks glide to their new height: read once they stand still.
    let cut = await cutNow()
    for (let n = 0; n < 12 && cut.length; n++) (await wait(250), (cut = await cutNow()))
    const days = await h.evaluate(() => document.querySelectorAll('[data-month-run] [data-day] [data-plan-more], [data-month-run] [data-day] [data-plan-more-events], [data-month-run] [data-day] [data-month-dots]').length)
    check(`Month at ${wide} by ${high}: no name in a day is cut through, and what does not fit is counted`, !cut.length && days > 0, JSON.stringify({ cut: cut.slice(0, 6), counted: days }))
    await shot(`month-${high}`)
  }
  // 560 by 400: N makes a new event on a day, in Month and in Week.
  await size(560, 400)
  await wait(700)
  for (const [key, name] of [['m', 'Month'], ['w', 'Week']]) {
    await h.keyboard.press(key)
    await wait(800)
    await h.keyboard.press('n')
    await wait(900)
    const s = await h.evaluate(() => {
      const pop = document.querySelector('[data-cal-add]')
      const r = pop?.getBoundingClientRect()
      const draft = document.querySelector('[data-cal-level] [data-cal-draft]')
      const focused = !!pop && pop.contains(document.activeElement)
      return { pop: r ? { x: r.x, y: r.y, r: r.right, b: r.bottom } : null, focused, draft: !!draft, day: draft?.closest('[data-day], [data-cal-col]')?.getAttribute('data-day') ?? draft?.closest('[data-cal-col]')?.getAttribute('data-cal-col') ?? null, win: [innerWidth, innerHeight] }
    })
    await shot(`narrow-n-${name.toLowerCase()}`)
    check(`560 by 400, ${name}: N opens a new event on a day, its line taking the keys`, !!s.pop && s.focused && s.draft, JSON.stringify(s))
    // Its times stand on one line: “15:00” ended one and “– 16:00” began the next (22 Dec).
    const times = await h.evaluate(() => { const line = [...document.querySelectorAll('[data-cal-add] p')].find((one) => /\d – \d/.test(one.innerText.replace(/\u00a0/g, ' '))); if (!line) return null
      const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT), range = document.createRange()
      for (let node = walk.nextNode(); node; node = walk.nextNode()) { const at = node.data.search(/\d+:\d\d\s–/); if (at < 0) continue; range.setStart(node, at); range.setEnd(node, at + node.data.slice(at).match(/^\S+\s–\s\d+:\d\d/)[0].length); return { says: range.toString(), lines: new Set([...range.getClientRects()].map((one) => Math.round(one.top))).size } }
      return { says: line.innerText, lines: 0 } })
    if (name === 'Week') check('…its times on one line', times?.lines === 1, JSON.stringify(times))
    check(`…whole inside the window`, !!s.pop && s.pop.x >= 0 && s.pop.y >= 0 && s.pop.r <= s.win[0] && s.pop.b <= s.win[1], JSON.stringify(s))
    await h.keyboard.press('Escape')
    await wait(500)
    // The line under the title keeps its words whole beside the late count ("Wk 4..." for weeks 49 to 53, 22 Dec).
    const line = await h.evaluate(() => { const one = document.querySelector('[data-cal-subtitle] [data-unfaded]'); return one ? { says: one.innerText, cut: one.scrollWidth > one.clientWidth + 1 } : null })
    check(`560 by 400, ${name}: the line under the title is not cut`, !!line && !line.cut, JSON.stringify(line))
  }
  await size(1300, 860)

  // A task written in the Calendar's own box, with a tag: the tags it offers stand whole under the line, over the box and
  // the page (the box cut them: one of six could be read, 22 Dec), and Tab takes the first.
  {
    await wait(500)
    await h.keyboard.press('n'); await wait(900)
    await h.locator('[data-cal-add] button', { hasText: /^Task$/ }).first().click(); await wait(500)
    await h.keyboard.type('Call mum #r', { delay: 30 }); await wait(500)
    const tags = await h.evaluate(() => [...document.querySelectorAll('[data-tag-offers] button')].map((row) => {
      const at = row.getBoundingClientRect()
      return { said: row.innerText.split('\n')[0], whole: [[at.left + 4, at.top + 3], [at.right - 4, at.top + 3], [at.left + 4, at.bottom - 3], [at.right - 4, at.bottom - 3]].every(([x, y]) => row.contains(document.elementFromPoint(x, y))) }
    }))
    await shot('task-tags')
    check('Week, a task with “#r” typed: every tag offered can be read', tags.length > 2 && tags.every((one) => one.whole), JSON.stringify(tags))
    await h.keyboard.press('Tab'); await wait(300)
    const words = await h.evaluate(() => document.querySelector('[data-cal-add] [data-task-input]')?.value ?? '')
    check('…and Tab takes the first', !!tags[0] && words.trim() === `Call mum ${tags[0].said}`, JSON.stringify({ words, first: tags[0]?.said }))
    await h.keyboard.press('Escape'); await wait(500)
  }

  // An everyday user has a project's event notes kept in a folder: its row's right-click asks the one folder picker,
  // which finds any folder by its name. The menu it had listed the first forty and said nothing of the rest (22 Dec).
  {
    const folder = (await c.v('folders')).find((one) => !one.archived)
    // The list of calendars is in the panel at the left, folded until its button is pressed.
    await h.locator('[data-cal-left-toggle][aria-pressed="false"]').click({ timeout: 3000 }).catch(() => {}); await wait(700)
    await h.locator('[data-cal-layers] [data-cal-layer]').first().click({ button: 'right' }); await wait(600)
    await h.locator('[role="menuitem"]', { hasText: /Keep its notes in a folder|Its notes go to/ }).first().click(); await wait(700)
    await h.keyboard.type(folder?.name ?? '', { delay: 25 }); await wait(500)
    await shot('project-notes-folder')
    await h.locator(`[data-folder-picker] [data-folder-pick="${folder?.id}"]`).click({ timeout: 4000 }).catch(() => {}); await wait(900)
    const said = await h.evaluate(() => document.body.innerText)
    // The panel is still out over the days: the notice stands whole in the room beside it (it began under the panel, 22 Dec).
    const apart = await h.evaluate(() => { const [notice, panel] = ['[data-toast]', '[data-cal-side-out]'].map((one) => document.querySelector(one)?.getBoundingClientRect()); return notice && panel ? Math.round(notice.left - panel.right) : null })
    check('its notice stands clear of the panel out over the days', apart !== null && apart >= 0, JSON.stringify({ apart }))
    check('a project on the Calendar keeps its event notes in the folder picked by its name', !!folder && said.includes(`now goes to ${folder.name}`), JSON.stringify({ folder: folder?.name }))
  }

} finally {
  console.log(c.errors.length ? c.errors.join('\n') : 'no page errors')
  console.log(`${results.filter(Boolean).length}/${results.length}`)
  await c.close()
}
process.exit(results.length && results.every(Boolean) ? 0 : 1)
