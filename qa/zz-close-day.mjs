// Look script for item 305, Close the day laid out like a brief. For the lead to run and read by eye:
//   qa/run-one.sh out-gate zz-close-day QA_SHOTS=/tmp/close-day
// An everyday person at 21:30: opens Close the day from ⌘K's event, reads the opening, scrolls the page, points at an
// open task (its three choices come up on that row only), sends one to tomorrow with its key, closes the day with
// ⌘↵ and watches the light dim round the signed line. Frames every 50 ms through each change. A few checks ride along:
// no task is both done and open, one count on the page, the closing line kept on the day's page.
import { mkdirSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const shots = process.env.QA_SHOTS || '/tmp/zz-close-day'
mkdirSync(shots, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ at: '21:30', width: 1200, height: 820 })
const { h } = c
/** `n` frames 50 ms apart, named `name-00.png` and on: at most 80, so no loop outlives its moment. */
const frames = async (name, n) => {
  for (let at = 0; at < Math.min(n, 80); at++) {
    await h.screenshot({ path: `${shots}/${name}-${String(at).padStart(2, '0')}.png` })
    await h.waitForTimeout(50)
  }
}
try {
  await c.go('home')
  // 1. Opened: the page fades and glides in over the whole window.
  await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:close-day')))
  await frames('1-open', 14)
  await h.waitForSelector('[data-close-day] [data-close-opening]')
  await h.waitForTimeout(800)
  await h.screenshot({ path: `${shots}/1-open-settled.png` })
  const page = await h.evaluate(() => {
    const box = document.querySelector('[data-close-day]')?.getBoundingClientRect()
    const done = [...document.querySelectorAll('[data-close-done] li p:first-child')].map((one) => one.textContent?.trim())
    const open = [...document.querySelectorAll('[data-close-task] p:first-child span:first-child')].map((one) => one.textContent?.trim())
    return {
      full: !!box && box.left === 0 && box.top === 0 && box.width === innerWidth && box.height === innerHeight,
      done, open,
      line: document.querySelector('[data-close-line-of-day]')?.textContent ?? '',
      credit: document.querySelector('[data-close-credit]')?.textContent ?? '',
      names: [...document.querySelectorAll('[data-close-day] h3')].map((one) => [one.textContent, getComputedStyle(one).fontStyle]),
      shown: [...document.querySelectorAll('[data-close-task]')].filter((row) => getComputedStyle(row.querySelector('[data-close-choices]')).opacity === '1').length,
      examples: /Ask Ana|Buy bread|Email Sam/.test(document.querySelector('[data-close-tomorrow]')?.textContent ?? '')
    }
  })
  console.log(JSON.stringify(page, null, 1))
  check('the page fills the whole window', page.full)
  check('no task is listed both as done and as still open', !page.done.some((one) => page.open.includes(one)), JSON.stringify({ done: page.done, open: page.open }))
  check('the opening line counts what the page lists', page.done.length === 0 || page.line.toLowerCase().includes('done'), page.line)
  check('the painting is credited', page.credit.length > 10, page.credit)
  check('every part is named in italic', page.names.every(([, style]) => style === 'italic'), JSON.stringify(page.names))
  check('one row shows its three choices at rest, not every row', page.shown <= 1, `${page.shown}`)
  check('no made-up task sits in the tomorrow line', !page.examples)

  // 2. Scrolled: the wheel, frames through it.
  await h.mouse.move(600, 500)
  for (let step = 0; step < 6; step++) {
    await h.mouse.wheel(0, 260)
    await frames(`2-scroll-${step}`, 3)
  }
  await h.waitForTimeout(400)
  await h.screenshot({ path: `${shots}/2-scrolled.png` })

  // 3. Pointed at: a still-open row's choices fade up on that row alone.
  const row = h.locator('[data-close-task]').nth(1)
  if (await row.count()) {
    await row.scrollIntoViewIfNeeded()
    await h.waitForTimeout(300)
    const box = await row.boundingBox()
    await h.mouse.move(box.x + 40, box.y + box.height / 2, { steps: 6 })
    await frames('3-hover', 8)
    const lit = await h.evaluate(() => [...document.querySelectorAll('[data-close-task]')].filter((one) => getComputedStyle(one.querySelector('[data-close-choices]')).opacity === '1').length)
    check('pointing at a row shows its choices, and only its', lit === 1, `${lit}`)
    // T sends it to tomorrow; its row then says where it went.
    await h.keyboard.press('t')
    await h.mouse.move(box.x + 40, box.y - 200, { steps: 4 })
    await frames('3-sent', 8)
    check('a row sent on says where it went', (await h.locator('[data-close-sent]').count()) >= 1)
  } else console.log('(no open rows in this copy: the hover step was skipped)')

  // 4. Closed: ⌘↵ signs it; the closing line shows, the light dims round it, the page goes.
  await h.keyboard.press('Meta+Enter')
  await frames('4-close', 60)
  // At 21:30 the night being closed is today's date.
  const after = await h.evaluate(async () => {
    const now = new Date()
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const day = await window.api.haligtree('notes:day', key).catch(() => null)
    return { gone: !document.querySelector('[data-close-day]'), page: JSON.stringify(day?.body ?? '') }
  })
  check('the page has gone once the light has dimmed', after.gone)
  check('the day’s page keeps the closing line', /Closed at \d\d:\d\d/.test(after.page), after.page.slice(-200))
  await h.screenshot({ path: `${shots}/4-after.png` })
} finally {
  if (c.errors.length) console.log('errors:\n' + c.errors.join('\n'))
  await c.close()
}
done()
