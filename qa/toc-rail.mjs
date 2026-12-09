// A reader works down a long note: the rail at its side lights down to the heading they are reading, the dot with
// it, says how long is left and what they are reading; a click on a heading goes there. Settings and Stats list their
// sections the same way, and "Lines" in Settings › Contents style brings back the short rules (the owner, 9 Dec:
// "i think this TOC is gorgeous ... make both an option but default to this new one").
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const hd = (level, text) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] })
const rail = () => h.evaluate(() => {
  const nav = document.querySelector('[data-open] .tiptap-toc, .tiptap-toc')
  const lit = nav?.querySelector('[data-active="true"] .tiptap-toc-text')?.textContent ?? null
  const dash = nav?.querySelector('.mf-rail-lit')?.style.strokeDasharray ?? ''
  return { rail: !!nav?.matches('.mf-rail'), lit, lit_len: parseFloat(dash) || 0, head: nav?.querySelector('.mf-rail-head')?.textContent ?? '', foot: nav?.querySelector('.mf-rail-foot')?.textContent ?? '' }
})
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const body = []
  const names = ['Why it mattered', 'Measuring the boot', 'Tracing every phase', 'Where the time went', 'Loading lazily', 'Splitting the bundle', 'Results', 'What we would do differently']
  names.forEach((name, n) => body.push(hd(n % 3 === 0 ? 1 : 2, name), p('words '.repeat(160)), p('more words '.repeat(80))))
  const id = await v('article:new')
  await v('item:save', id, { title: 'Cold starts', body: { type: 'doc', content: body } })
  await c.send('article', id); await wait(1800)
  const top = await rail()
  const start = await h.evaluate(() => !!document.querySelector('.tiptap-toc .mf-rail-dot'))
  check('above the first heading, the dot waits at the top of the line', start)
  if (shots) await h.screenshot({ path: `${shots}/note-top.png` })
  // Scrolled about halfway down the note.
  await h.evaluate(() => {
    const heading = document.querySelector('.tiptap h1, .tiptap h2')
    let box = heading?.parentElement
    while (box && !(box.scrollHeight > box.clientHeight + 10 && box.clientHeight > 200)) box = box.parentElement
    box.scrollTop = box.scrollHeight * 0.45
  })
  await wait(900)
  const middle = await rail()
  check('the rail lights further down as you read', top.rail && middle.lit && middle.lit !== top.lit && middle.lit_len > top.lit_len, JSON.stringify({ top, middle }))
  // Folded, then opened: the line must not move (continuity), and the dot sits on its row's middle (alignment).
  const geo = () => h.evaluate(() => {
    const nav = document.querySelector('.tiptap-toc')
    const line = nav.querySelector('.mf-rail-track').getBoundingClientRect()
    const dot = nav.querySelector('.mf-rail-dot').getBoundingClientRect()
    const row = nav.querySelector('.mf-rail-item[data-active="true"]').getBoundingClientRect()
    return { lineRight: Math.round(line.right), lineTop: Math.round(line.top), dotY: Math.round(dot.top + dot.height / 2), rowY: Math.round(row.top + row.height / 2) }
  })
  const shut = await geo()
  if (shots) { const b = await h.locator('.tiptap-toc').first().boundingBox(); await h.screenshot({ path: `${shots}/fold-a.png`, clip: { x: b.x + b.width - 420, y: b.y - 10, width: 420, height: b.height + 20 } }) }
  await h.locator('.tiptap-toc .mf-rail-item[data-active="true"]').first().hover(); await wait(600)
  const opened = await geo()
  if (shots) { const b = await h.locator('.tiptap-toc').first().boundingBox(); await h.screenshot({ path: `${shots}/fold-b.png`, clip: { x: b.x + b.width - 420, y: b.y - 10, width: 420, height: b.height + 20 } }) }
  check('opening keeps the line at its height, the dot on its row', Math.abs(shut.lineTop - opened.lineTop) <= 1 && Math.abs(opened.dotY - opened.rowY) <= 1, JSON.stringify({ shut, opened }))
  const open = { ...(await rail()), shown: await h.evaluate(() => { const head = document.querySelector('.tiptap-toc .mf-rail-head'); return head ? getComputedStyle(head).display !== 'none' : false }), hovered: await h.evaluate(() => !!document.querySelector('.tiptap-toc:hover')) }
  check('pointed at, it says how long is left and what you are reading', open.shown && /min left/.test(open.head) && open.foot.includes(middle.lit), JSON.stringify(open))
  if (shots) await h.screenshot({ path: `${shots}/note-open.png` })
  await h.locator('.mf-rail-item', { hasText: 'Results' }).click(); await wait(1200)
  const after = await rail()
  check('a heading clicked is where you are', after.lit === 'Results', JSON.stringify(after))
  await h.mouse.move(200, 500); await wait(500)
  if (shots) await h.screenshot({ path: `${shots}/note-folded.png` })
  // From the note's "…" › Look: the two contents choices, and the reading time turned off.
  await h.locator('[data-note-head] button[aria-label="More"]').first().click(); await wait(400)
  await h.getByRole('menuitem', { name: /^Look/ }).first().hover(); await wait(500)
  const offered = await h.evaluate(() => ['Contents always open', 'Contents when pointed at', 'Reading time left'].every((one) => document.querySelector(`[data-menu-line="${one}"]`)))
  await h.locator('[data-menu-line="Reading time left"]').click(); await wait(400)
  await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); await wait(300)
  await h.locator('.tiptap-toc .mf-rail-item[data-active="true"]').first().hover(); await wait(500)
  const quiet = await h.evaluate(() => getComputedStyle(document.querySelector('[data-rail-minutes]') ?? document.body).display)
  check('a note\'s "…" › Look offers the contents choices and turns off the time left', offered && quiet === 'none', JSON.stringify({ offered, quiet }))
  if (shots) await h.screenshot({ path: `${shots}/no-minutes.png` })
  await v('settings:set', { tocMinutes: true }); await h.mouse.move(200, 500); await wait(300)
  await go('settings'); await wait(1500)
  const settings = await h.evaluate(() => ({ rail: !!document.querySelector('[data-page-contents].mf-rail'), rows: document.querySelectorAll('[data-page-contents] .mf-rail-item').length }))
  check('Settings lists its sections on the rail', settings.rail && settings.rows > 5, JSON.stringify(settings))
  if (shots) await h.screenshot({ path: `${shots}/settings.png` })
  await v('settings:set', { tocStyle: 'lines' }); await wait(800)
  const lines = await h.evaluate(() => ({ rail: !!document.querySelector('[data-page-contents].mf-rail'), rules: document.querySelectorAll('[data-page-contents] .tiptap-toc-rule').length }))
  check('"Lines" brings back the rules', !lines.rail && lines.rules > 5, JSON.stringify(lines))
  await v('settings:set', { tocStyle: 'rail' }); await wait(500)
  if (shots) {
    // Its part of Settings first, then its own row on the rail, as a person would.
    await h.getByText('Appearance', { exact: true }).first().click(); await wait(1200)
    await h.locator('[data-page-contents] .mf-rail-item', { hasText: 'Contents style' }).first().click(); await wait(1200)
    const s = await h.locator('[data-setting-title="Contents style"]').first().boundingBox()
    await h.mouse.move(10, 10); await h.waitForTimeout(400)
    if (s) await h.screenshot({ path: `${shots}/setting.png`, clip: { x: s.x - 20, y: s.y - 20, width: 560, height: 230 }, scale: 'device' })
  }
} catch (error) { check('ran to the end', false, String(error).slice(0, 400)) } finally { await c.close(); done() }
