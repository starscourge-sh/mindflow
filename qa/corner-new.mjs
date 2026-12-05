// An everyday writer, on a 900-wide window: "New" waits at the bottom right (not in the top bar), a long list scrolled
// to its end keeps its last row clear of it, "Top" comes up just over it in the same corner, and the "Got it" hint bar
// is never under it. Then the sidebar: its own button, just after the fold-all chevrons beside Search, hides it, a slim handle at the window's edge
// brings it back, and Settings › Appearance › "New" button hides the floating button.
// A reader on keys: in an article, ⌘K offers "Copy link" (never pressed: the clipboard is the person's).
// A returning reader: an article read into its fourth section, left and opened again, shows a small ribbon on that
// section in its contents.
//   qa/run-one.sh out-x corner-new
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 900, height: 760 })
const { electron, h, send, go, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const sql = (q, ...args) => electron.evaluate((_, [q, args]) => globalThis.qaFeedSql(q, ...args), [q, args])
const rect = (sel) => h.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } : null }, sel)
const meets = (a, b) => !!a && !!b && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom
try {
  await v('settings:set', { sounds: false })
  // 1. New in the corner, not in the top bar.
  await go('articles'); await wait(900)
  // The page's own bottom right: the "Got it" hint bar, when up, sits under the page, so New is measured from the page.
  const page = await rect('[role="main"]')
  const fab = await rect('[data-new-float] [data-new]')
  check('New floats at the bottom right of the page', !!fab && !!page && page.right - fab.right < 40 && page.bottom - fab.bottom < 48, JSON.stringify({ fab, page }))
  check('The top bar has no "New" pill', !(await h.evaluate(() => [...document.querySelectorAll('[data-on-frame] button')].some((one) => one.textContent?.trim() === 'New'))))
  // 2. A list scrolled to its end: its last row clear of New; Top just over New, never on it.
  const end = await h.evaluate(async () => {
    const boxes = [...document.querySelectorAll('[role="main"] *')].filter((one) => one.scrollHeight > one.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(one).overflowY))
    const box = boxes.sort((a, b) => b.clientHeight - a.clientHeight)[0]
    if (!box) return null
    box.scrollTop = 40; box.dispatchEvent(new Event('scroll'))
    await new Promise((go) => setTimeout(go, 300))
    box.scrollTop = box.scrollHeight
    await new Promise((go) => setTimeout(go, 700))
    const rows = [...box.querySelectorAll('[data-id], [data-row], li')].filter((one) => one.getBoundingClientRect().height > 10)
    const last = rows.at(-1)?.getBoundingClientRect()
    return last ? { x: last.x, y: last.y, w: last.width, h: last.height, right: last.right, bottom: last.bottom } : null
  })
  check('The last row of Writing scrolls clear of New', !!end && !meets(end, await rect('[data-new-float] [data-new]')), JSON.stringify(end))
  // "Top" comes only a trip down (ui.tsx BackToTop: past one and a half screens), and the example book's Writing is
  // shorter than that now: Gems, a hundred long, is scrolled to its end for it, a few steps as a wheel does.
  await go('nuggets'); await wait(900)
  await h.evaluate(async () => {
    const boxes = [...document.querySelectorAll('[role="main"] *')].filter((one) => one.scrollHeight > one.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(one).overflowY))
    const box = boxes.sort((a, b) => b.clientHeight - a.clientHeight)[0]
    for (let at = 1; box && at <= 6; at++) { box.scrollTop = (box.scrollHeight * at) / 6; box.dispatchEvent(new Event('scroll')); await new Promise((go) => setTimeout(go, 150)) }
  })
  await wait(700)
  const top = await rect('[data-back-to-top] button')
  check('"Top" shows beside New without overlapping it', !!top && !meets(top, await rect('[data-new-float] [data-new]')), JSON.stringify(top))
  // 3. The "Got it" hint bar, when up, is never under New.
  const hint = await h.evaluate(() => { const b = [...document.querySelectorAll('button')].find((one) => one.textContent?.trim() === 'Got it'); const r = b?.closest('div')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } : null })
  check('New never sits over the "Got it" hint', !hint || !meets(hint, await rect('[data-new-float] [data-new]')), JSON.stringify(hint))
  // 3b. In a note, New stands over its "Add a thought…" bar, never on it.
  const note = await sql("select id from nuggets where tier = 'article' and binned_at is null order by length(body) desc limit 1")
  await send('article', note[0].id); await wait(1500)
  const dock = await rect('[data-thought-dock]')
  check('In a note, New never sits on the thought bar', !dock || !meets(dock, await rect('[data-new-float] [data-new]')), JSON.stringify({ dock, fab: await rect('[data-new-float] [data-new]') }))
  await go('articles'); await wait(800)
  // 4. The sidebar's button sits right after the fold-all chevrons beside Search (the owner, 5 Dec), and the top's tabs
  // stand clear of the traffic lights, in both looks; hidden, the handle brings it back.
  for (const look of ['notes', 'haligtree']) {
    await v('settings:set', { sidebarLook: look, placeHomes: {}, ribbonOrder: [], topOrder: [] }); await wait(900)
    const [toggle, fold, tabs] = [await rect('aside [data-side-toggle]'), await rect('aside [data-side-fold-all]'), await rect('aside [data-top-tabs]')]
    check(`“${look}” look: the sidebar button stands just after the chevrons, on their line`, !!toggle && !!fold && toggle.x >= fold.right && toggle.x - fold.right < 12 && Math.abs((toggle.y + toggle.h / 2) - (fold.y + fold.h / 2)) < 2, JSON.stringify({ toggle, fold }))
    check(`“${look}” look: the top's tabs clear the traffic lights`, !tabs || tabs.x > 80, JSON.stringify(tabs))
  }
  await h.click('aside [data-side-toggle]'); await wait(700)
  check('Pressed, the sidebar hides', !(await h.locator('aside[data-chrome]').count()))
  const handle = await rect('[data-side-handle]')
  check('A slim handle waits at the window\'s left edge', !!handle && handle.x < 12, JSON.stringify(handle))
  await h.click('[data-side-handle]'); await wait(700)
  check('The handle brings the sidebar back', (await h.locator('aside[data-chrome]').count()) > 0 && !(await h.locator('[data-side-handle]').count()))
  // 5. Settings hides New.
  await v('settings:set', { newButton: false }); await wait(800)
  check('Settings › Appearance hides New', !(await h.locator('div[data-new-float]').count()))
  await v('settings:set', { newButton: true }); await wait(600)
  // 6. The reader: ⌘K offers Copy link; a return visit shows the ribbon where you were.
  const para = (n) => `<p>${Array.from({ length: n }, (_, i) => ['the', 'river', 'keeps', 'its', 'own', 'counsel'][i % 6]).join(' ')}.</p>`
  const html = '<!-- reader 4 -->' + ['Where it starts', 'The long middle', 'A turn in the road', 'What the river said', 'Coming home', 'Afterwards'].map((t) => `<h2>${t}</h2>${para(140)}${para(90)}`).join('')
  const HREF = 'https://example.org/river'
  await sql('insert or replace into web_articles (id, href, title, byline, site, published, html, saved_at) values (?, ?, ?, ?, ?, ?, ?, ?)', 'qa-river', HREF, 'The river keeps its counsel', '', 'example.org', '', html, new Date().toISOString())
  await c.size(1280, 800)
  await send('web', HREF); await wait(1800)
  check('A first visit shows no ribbon', !(await h.locator('[data-outline-ribbon]').count()))
  await h.keyboard.press('Meta+k'); await wait(700)
  await h.keyboard.type('copy link'); await wait(400)
  check('⌘K offers "Copy link" in the reader', await h.evaluate(() => [...document.querySelectorAll('[data-action-label]')].some((one) => one.textContent?.trim() === 'Copy link')))
  await h.keyboard.press('Escape'); await wait(400)
  await h.locator('h2', { hasText: 'What the river said' }).first().scrollIntoViewIfNeeded()
  await h.evaluate(() => [...document.querySelectorAll('h2')].find((one) => one.textContent === 'What the river said')?.scrollIntoView({ block: 'start' })); await wait(600)
  await go('home'); await wait(700)
  await send('web', HREF); await wait(1800)
  const ribbon = await h.evaluate(() => document.querySelector('[data-outline-ribbon]')?.closest('[data-outline-row]')?.getAttribute('data-outline-title') ?? null)
  check('Back again, a ribbon marks "What the river said" in the contents', ribbon === 'What the river said', ribbon)
} catch (error) {
  check('ran to the end', false, error?.message ?? error)
} finally {
  await c.close()
  done()
}
