// An everyday user's quick capture keeps the place they gave it (item 270, the owner 30 Nov: "why does the prompt keep
// opening looking like this?", the box low in the lower left corner; the dev log "box thrown to 12,630 on screen 1",
// which was the box stepping aside from a click close by, kept as if it had been put there).
// One app, its box parked off the real screen (HALIGTREE_QA_VIRTUAL keeps the place main gives it):
//  1. moved and its side panel opened (⌘\), put away, opened again: the same place and size, the panel as left; a look
//     at the Inbox (⌃1) instead, put away, opened again: the box alone, where it was;
//  2. kept open, it steps aside from a click (as a person's click close by makes it), put away, opened again: back
//     where it was placed, not in the corner it stepped to;
//  3. a place stored by the last run that is off every screen (box-place.json in this run's own data folder, never the
//     owner's), the app started again on it: the box opens whole on a screen, its controls' row on it too.
//   QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/box-place.mjs
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { checks, open } from './harness.mjs'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'
const own = !process.env.QA_DATA
process.env.QA_DATA ??= mkdtempSync(join(tmpdir(), 'haligtree-qa-'))
const { check, done } = checks()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const box4 = (b) => (b ? `${b.x},${b.y} ${b.width}x${b.height}` : '-')
// The box's window, its card (what main reads and sets), whether its panel is out, and the screen it is on.
const read = (electron) => electron.evaluate(({ BrowserWindow, screen }) => {
  const win = BrowserWindow.getAllWindows().find((w) => !/view=/.test(w.webContents.getURL()) && /index\.html/.test(w.webContents.getURL()))
  const card = win.getBounds()
  return { card, shown: win.isVisible(), panel: globalThis.haligtreeBoxSize?.().panelShown ?? null, area: screen.getDisplayMatching(card).workArea, areas: screen.getAllDisplays().map((d) => d.workArea) }
})
const ROW = 40 // the controls' row above the card (BOX_ROOM.top in src/main/index.ts)
const whole = ({ card, areas }) => areas.some((a) => card.x >= a.x && card.y - ROW >= a.y && card.x + card.width <= a.x + a.width && card.y + card.height <= a.y + a.height)

let c = await open()
try {
  const { page, electron } = c
  const show = async () => (await page.evaluate(() => window.api.showPrompt()), await wait(800))
  const hide = async () => (await page.evaluate(() => window.api.hidePrompt()), await wait(500))
  await page.evaluate(() => window.api.haligtree?.('settings:set', { sounds: false, hintRate: 0, boxAutoHide: false })).catch(() => {})

  // 1. Moved by hand and given its side panel, then put away and opened again.
  await show()
  const first = await read(electron)
  await electron.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((w) => !/view=/.test(w.webContents.getURL()) && /index\.html/.test(w.webContents.getURL()))
    const b = win.getBounds()
    win.setPosition(b.x - 160, b.y + 120)
  })
  await page.click('.tiptap.ProseMirror')
  await page.keyboard.press('Meta+\\')
  await wait(900)
  const left = await read(electron)
  await hide()
  await show()
  const back = await read(electron)
  console.log(`  first ${box4(first.card)}; left at ${box4(left.card)} panel ${left.panel}; opened again at ${box4(back.card)} panel ${back.panel}`)
  check('moved, given its panel, put away and opened again: the same place and size, the panel still out', left.panel === true && back.panel === true && back.card.x === left.card.x && back.card.y === left.card.y && back.card.width === left.card.width && back.card.height === left.card.height, `${box4(left.card)} -> ${box4(back.card)}`)
  // The panel put away again, as a person who opened it once would.
  await page.click('.tiptap.ProseMirror')
  await page.keyboard.press('Meta+\\')
  await wait(900)
  const placed = await read(electron)

  // 1b. A look at the Inbox (⌃1) brings the panel out for this showing only: put away and opened again, the box alone,
  // where it was. Kept as the choice, one glance made every later open the wide box with its lists.
  await page.click('.tiptap.ProseMirror')
  await page.keyboard.press('Control+1')
  await wait(900)
  const peeked = await read(electron)
  await hide()
  await wait(600)
  await show()
  const unpeeked = await read(electron)
  console.log(`  ⌃1: ${box4(peeked.card)} panel ${peeked.panel}; put away, opened again at ${box4(unpeeked.card)} panel ${unpeeked.panel}`)
  check('a look at the Inbox with ⌃1, put away and opened again: the box alone, where and as it was', peeked.panel === true && unpeeked.panel === false && unpeeked.card.x === placed.card.x && unpeeked.card.y === placed.card.y && unpeeked.card.width === placed.card.width, `${box4(placed.card)} -> ${box4(unpeeked.card)}`)

  // 2. Kept open, a click close by: it steps aside to a corner. Put away and opened again: where it was placed.
  await electron.evaluate(() => globalThis.haligtreeBoxStepAside(-1, 1))
  await wait(900)
  const aside = await read(electron)
  await hide()
  await show()
  const after = await read(electron)
  console.log(`  placed ${box4(placed.card)}; stepped aside to ${box4(aside.card)}; opened again at ${box4(after.card)}`)
  check('stepped aside from a click, put away and opened again: back where it was placed, not in the corner', (aside.card.x !== placed.card.x || aside.card.y !== placed.card.y) && after.card.x === placed.card.x && after.card.y === placed.card.y, `placed ${box4(placed.card)}, corner ${box4(aside.card)}, opened at ${box4(after.card)}`)
  check('opened again it is whole on its screen, its controls\' row too', whole(after), `${box4(after.card)} in ${box4(after.area)}`)

  // 3. A stored place off every screen, the app started again on it.
  const folder = await electron.evaluate(({ app }) => app.getPath('userData'))
  await hide()
  await c.close()
  writeFileSync(join(folder, 'box-place.json'), JSON.stringify({ x: -4200, y: 9600 }))
  c = await open()
  await c.page.evaluate(() => window.api.showPrompt())
  await wait(1000)
  const pulled = await read(c.electron)
  console.log(`  stored at -4200,9600; opened at ${box4(pulled.card)} on ${box4(pulled.area)}`)
  check('a stored place off every screen: it opens whole on a screen, its controls\' row on it too', pulled.shown && whole(pulled), `${box4(pulled.card)} in ${JSON.stringify(pulled.areas)}`)
} finally {
  await c.close().catch(() => {})
  if (own) rmSync(process.env.QA_DATA, { recursive: true, force: true })
}
done()
