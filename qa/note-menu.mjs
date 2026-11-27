// A note's "⋯" menu, as an everyday user meets it on a gem (the owner, 27 Nov: 27 lines, "some of these options can be
// grouped together"): it opens as a few labelled islands, "Move to the Bin" is its last line, alone, and every line
// the long menu had is still there, at the top or one step in ("Open in…", "Read", "Look", "Export"). Prints the
// menu's height; QA_SHOTS=<folder> keeps it light and dark, and with "Look" open.
//   qa/run-one.sh out-x note-menu QA_SHOTS=/tmp/shots
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1320, height: 1000 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const MENU = '[data-slot="dropdown-menu-content"]'
const SUB = '[data-slot="dropdown-menu-sub-content"]'
const names = (sel) => h.evaluate((sel) => [...document.querySelectorAll(`${sel} [role^="menuitem"]`)]
  .filter((one) => !one.closest('[data-slot="dropdown-menu-sub-content"]') || sel.includes('sub-content'))
  .map((one) => one.innerText.split('\n')[0].trim()), sel)
const open = async () => { await h.click('[data-open] [data-note-head] button[aria-label="More"]'); await wait(500) }

try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const gems = await v('items', 'nugget')
  const gem = gems.find((one) => one.kind === 'quote') ?? gems[0]
  await c.send('nugget', gem.id); await wait(1600)

  await open()
  const size = await h.evaluate((sel) => { const menu = document.querySelector(sel); const box = menu?.querySelector('[data-menu-scroll]'); return { height: Math.round(menu?.getBoundingClientRect().height ?? 0), whole: box?.scrollHeight ?? 0, rows: menu?.querySelectorAll('[role^="menuitem"]').length ?? 0 } }, MENU)
  console.log(`menu: ${size.height}px shown, ${size.whole}px whole, ${size.rows} lines at the top`)
  if (shots) await c.both(`${shots}/note-menu`)
  const top = await names(MENU)
  check('it opens with a dozen or so lines at the top, not 27', top.length >= 8 && top.length <= 15, `${top.length}: ${top.join(', ')}`)
  const groups = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} [data-menu-group]`)].map((one) => one.dataset.menuGroup), MENU)
  check('its lines sit in labelled islands: Keep and Change among them', groups.includes('Keep') && groups.includes('Change'), groups.join(', '))
  const last = await h.evaluate((sel) => { const rows = [...document.querySelectorAll(`${sel} [role^="menuitem"]`)].filter((one) => !one.closest('[data-slot="dropdown-menu-sub-content"]')); const end = rows.at(-1); return { text: end?.textContent?.trim(), red: end?.dataset.variant === 'destructive', alone: end?.closest('[data-menu-group]')?.querySelectorAll('[role^="menuitem"]').length } }, MENU)
  check('“Move to the Bin” is the last line, alone and red', /^Move to the Bin/.test(last.text ?? '') && last.red && last.alone === 1, JSON.stringify(last))

  // Every line the long menu had, at the top or behind the line that opens it.
  const seen = new Set(top)
  for (const name of top) {
    const trigger = h.locator(`${MENU} [data-slot="dropdown-menu-sub-trigger"]`, { hasText: name }).first()
    if (!(await trigger.count())) continue
    await trigger.hover(); await wait(450)
    for (const inner of await names(`${SUB}[data-state="open"]`)) seen.add(inner)
    if (name === 'Look' && shots) await h.screenshot({ path: `${shots}/note-menu-look.png` })
  }
  const OLD = ['Copy link', 'Version history', 'Read it to me', 'Read', 'Open in a new window', 'Open in a small window', 'Open to the side',
    'Page width', 'Smooth scrolling', 'Show details', 'Show in list', 'Proofread', 'Keep in folder…', 'Make it private', 'Stick on the desktop',
    'Open in a new tab', 'Reading queue', 'Change kind…', 'Archive', 'Export', 'Move to the Bin', 'Date it…', 'Scrapbook look']
  const lost = OLD.filter((name) => ![...seen].some((one) => one.startsWith(name)))
  check('every line the long menu had is still in it', !lost.length && [...seen].some((one) => /Favorites$/.test(one)), `missing: ${lost.join(', ')}`)
  check('the footer’s two looks are in it too', seen.has('Footer as a strip') && seen.has('Footer to the bottom'), [...seen].join(', '))
  await h.keyboard.press('Escape'); await wait(200); await h.keyboard.press('Escape'); await wait(300)
} catch (error) {
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  check('no errors on the page', !errors.length, errors.join(' | ').slice(0, 300))
  await c.close()
  done()
}
