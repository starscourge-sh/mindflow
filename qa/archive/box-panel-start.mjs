// Quick capture's page starting with its side panel open and a draft taller than the short box (work list 213, the
// owner 29 Nov: "the hell happened to the height here?"): the box with its panel must stand at its full height, the
// panel's list never cut off at its foot. Two starts, as a person meets them:
// - the box's page loaded again while it stood open with its panel (the dev server's full reload);
// - the app started again with the panel chosen, the window still the short box alone (a relaunch, as main makes it).
// The card as drawn by the page is set beside the card main keeps, and against the box with its panel's 600.
//   QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/box-panel-start.mjs
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'

const c = await sandbox({ width: 1100, height: 760, at: CALM_HOUR })
const { page, v, electron } = c
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))
const wait = (ms) => page.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const FULL = 600
const mainCard = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => !/view=/.test(w.webContents.getURL()))?.getBounds())
const drawn = () => page.evaluate(() => {
  const card = document.querySelector('.app-container')?.getBoundingClientRect()
  const panel = document.querySelector('.app-container [data-slot=resizable-panel] ~ [data-slot=resizable-panel]')?.getBoundingClientRect()
  return card ? { height: Math.round(card.height), width: Math.round(card.width), panelFoot: panel ? Math.round(card.bottom - panel.bottom) : null } : null
})
const standsFull = async (name) => {
  const card = await drawn()
  const kept = await mainCard()
  check(`${name}: the box with its panel stands at its full height, as main keeps it`, !!card && Math.abs(card.height - FULL) <= 2 && Math.abs(card.height - kept.height) <= 2 && card.panelFoot !== null && card.panelFoot >= -1, `drawn ${JSON.stringify(card)}, main ${kept?.width}x${kept?.height}`)
}
const restart = async () => {
  await page.reload()
  await page.waitForSelector(EDITOR, { timeout: 30000 })
  await wait(1500)
  await page.evaluate(() => window.api.showPrompt())
  await wait(1200)
}

try {
  await v('settings:set', { hintRate: 0, comeBack: { captures: { on: false } }, sounds: false, boxOneLine: false, boxGlance: false })
  await page.evaluate(() => window.api.showPrompt())
  await wait(1000)
  await page.click(EDITOR)
  // A draft of five lines: taller than the short box (280), well under the panel's 600.
  for (const line of ['Notes from the walk', 'the river was high', 'two herons', 'a man fishing in the rain', 'come back in May']) {
    await page.keyboard.type(line)
    await page.keyboard.press('Enter')
  }
  await wait(600)
  await page.keyboard.press('Meta+\\')
  await wait(1000)
  await standsFull('opened by ⌘\\')

  // The dev server reloads the box's page while it stands open with its panel.
  await page.evaluate(() => localStorage.setItem('capture-draft-at', String(Date.now())))
  await restart()
  await standsFull('after its page loaded again')

  // A relaunch: the panel chosen, the window the short box alone (main starts with its panel shut).
  await page.keyboard.press('Meta+\\')
  await wait(1000)
  await page.evaluate(() => window.api.hidePrompt())
  await wait(600)
  await page.evaluate(() => (localStorage.setItem('boxPanel', 'open'), localStorage.setItem('capture-draft-at', String(Date.now()))))
  await restart()
  await standsFull('after a relaunch with the panel chosen')
} finally {
  await c.close?.()
}
const failed = results.filter((ok) => !ok).length
console.log(`box-panel-start: ${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
