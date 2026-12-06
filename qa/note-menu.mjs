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
  // The islands a row's right-click menu has, in its order (item 183): Keep, Edit, Share, and no “Deal with it” on a gem.
  check('its lines sit in labelled islands: Keep, Edit and Share, in that order, and a gem has no “Deal with it”', groups.indexOf('Keep') >= 0 && groups.indexOf('Keep') < groups.indexOf('Edit') && groups.indexOf('Edit') < groups.indexOf('Share') && !groups.includes('Deal with it'), groups.join(', '))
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
    'Page width', 'Show details', 'Show in list', 'Proofread', 'Keep in folder…', 'Make it private', 'Stick on the desktop',
    'Open in a new tab', 'Reading queue', 'Change kind…', 'Archive', 'Export', 'Move to the Bin', 'Date it…', 'Scrapbook look']
  const lost = OLD.filter((name) => ![...seen].some((one) => one.startsWith(name)))
  check('every line the long menu had is still in it', !lost.length && [...seen].some((one) => /Favorites$/.test(one)), `missing: ${lost.join(', ')}`)
  check('the footer’s two looks are in it too', seen.has('Footer as a strip') && seen.has('Footer to the bottom'), [...seen].join(', '))
  await h.keyboard.press('Escape'); await wait(200); await h.keyboard.press('Escape'); await wait(300)

  // An everyday user tidying the Inbox opens a note's ⋯: every way to be done with it is in one island, “Deal with it”
  // (the owner, 28 Nov: "isn't 'turn into' a form of resolving?"), and “Turn it into” names Quote and Term, so a note
  // becomes a quote in two clicks, not three through “Change kind…”.
  const lineNames = (group) => h.evaluate(([sel, group]) => [...(document.querySelector(`${sel} [data-menu-group="${group}"]`)?.querySelectorAll('[role^="menuitem"]') ?? [])].map((one) => one.innerText.split('\n')[0].trim()), [MENU, group])
  const note = (await h.evaluate(() => window.api.captures.list())).find((one) => one.status === 'open' && one.kind === 'note')
  await c.send('capture', note.id); await wait(1600)
  await open()
  const deal = await lineNames('Deal with it')
  check('a capture’s ⋯ has “Deal with it”: Resolve, Turn it into, Keep in folder…, Hide until…', ['Resolve', 'Turn it into', 'Keep in folder…', 'Hide until…'].every((one) => deal.includes(one)), deal.join(', '))
  const keep = await lineNames('Keep')
  check('“Make it private” and “Change kind…” are in Keep, as on its row', keep.some((one) => /^Make it (not )?private$/.test(one)) && keep.includes('Change kind…'), keep.join(', '))
  await h.locator(`${MENU} [data-slot="dropdown-menu-sub-trigger"]`, { hasText: 'Turn it into' }).first().hover(); await wait(450)
  const into = await names(`${SUB}[data-state="open"]`)
  check('“Turn it into” names Quote and Term, and not “Change kind…”', into.includes('Make it a quote') && into.includes('Make it a term') && !into.includes('Change kind…'), into.join(', '))
  if (shots) await h.screenshot({ path: `${shots}/note-menu-capture.png` })
  await h.locator(`${SUB}[data-state="open"] [role="menuitem"]`, { hasText: 'Make it a quote' }).first().click(); await wait(800)
  const after = await h.evaluate((id) => window.api.captures.get(id), note.id)
  check('picked, the note is a quote, still in the Inbox', after?.kind === 'quote' && after?.status === 'open', JSON.stringify({ kind: after?.kind, status: after?.status }))
  await h.keyboard.press('Escape'); await wait(300)

  // The owner, 6 Dec, right-clicking a quote in Gems: "what the fuck is happening here": “Keep in folder…” twice,
  // “Copy link” twice, and “Open in a new window” and “Open in a small window” twice each under “Open in…”. A person
  // right-clicks one gem's row and opens “Open in…”: no line is there twice.
  await c.go('nuggets'); await wait(800)
  const gemRow = h.locator('[data-row]:visible').first()
  await gemRow.click({ button: 'right' }); await wait(500)
  const lineTexts = (sel) => h.evaluate((sel) => [...(document.querySelector(sel)?.querySelectorAll('[role^="menuitem"]') ?? [])]
    .filter((one) => !one.closest('[data-slot="context-menu-sub-content"]') || sel.includes('sub-content'))
    .map((one) => one.innerText.split('\n')[0].trim()), sel)
  const rowLines = await lineTexts('[data-slot="context-menu-content"]')
  await h.locator('[data-slot="context-menu-content"] [data-slot="context-menu-sub-trigger"]', { hasText: 'Open in…' }).first().hover(); await wait(450)
  const openLines = await lineTexts('[data-slot="context-menu-sub-content"][data-state="open"]')
  const twice = (list) => list.filter((one, at) => one && list.indexOf(one) !== at)
  check('a gem row’s menu has no line twice', rowLines.length > 5 && !twice(rowLines).length, twice(rowLines).join(', ') || rowLines.join(', '))
  check('nor does its “Open in…”', openLines.length > 2 && !twice(openLines).length, twice(openLines).join(', ') || openLines.join(', '))
  await h.keyboard.press('Escape'); await wait(200); await h.keyboard.press('Escape')
} catch (error) {
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  check('no errors on the page', !errors.length, errors.join(' | ').slice(0, 300))
  await c.close()
  done()
}
