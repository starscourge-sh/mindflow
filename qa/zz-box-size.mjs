// A look script, for the lead to run and read by eye (the owner, 3 Dec: "im talking about the weird prompt size, why
// does it glitch like that": quick capture with its side panel low on the left, 1080 wide but only about 280 tall,
// the panel's list cut flat mid-row at the card's foot). Not a pass or fail probe: it films the box.
//
// An everyday user's day with the box, on a faked 1440x900 and 1280x800 screen, in each place Settings offers
// (“where it opens”: last place, top middle, middle) and in the corner a click close by steps it aside to:
//   opened with its panel shut, a few lines typed and ⌘\ pressed at once (the grow and the panel together), the
//   panel's tabs gone through with ⌃1 to ⌃4, ⌘\ again, the note sent, put away.
// A frame every 50 ms (as near as page.screenshot allows) through each change, of the box's own page only: never the
// owner's screen. Beside each frame, the card as the page draws it and as main keeps it, and how far the panel's list
// runs past the card's foot.
//
//   ./node_modules/.bin/electron-vite build --outDir out-gate
//   cp -cR <sandbox-seed.noindex/c-tip> <scratch>/zz-data.noindex/sb.1
//   qa/run-one.sh out-gate zz-box-size QA_SHOTS=/tmp/zz-box-size        (or QA_SCREENS=1440x900 for one screen)
//
// What it should show (each line printed as SEE or ODD):
// - every stage's frames: the card drawn by the page the same height as main's card (within 2px) once each move has
//   landed; with the panel, 600 tall (less only where the screen is shorter than 600 plus its controls' row);
// - no frame where the card's height or top changes by more than 40px from the frame before while the next frames
//   keep moving the other way (a grow that snaps back, the old glitch: drawn full by ⌘\'s move, then 280);
// - the panel's list never past the card's foot; a long list fades at its foot (read it in the frames);
// - the round controls (pencil, gear, panel) 8px above the card's top right in every frame, never left behind;
// - the whole card and its controls' row on the faked screen in every place, the corner included.
import { mkdirSync } from 'fs'
import { join } from 'path'
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'

const SHOTS = process.env.QA_SHOTS || '/tmp/zz-box-size'
mkdirSync(SHOTS, { recursive: true })
const SCREENS = (process.env.QA_SCREENS || '1440x900,1280x800').split(',').map((one) => one.split('x').map(Number))
const PLACES = ['last', 'top', 'centre', 'corner']
// Frames per stage: about 750 ms at 50 ms a frame, capped so a run stays well under solo's limit.
const FRAMES = 15

const c = await sandbox({ width: 1100, height: 760, at: CALM_HOUR })
const { page, v, electron } = c
const wait = (ms) => page.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
let odd = 0
const say = (ok, line) => (ok || odd++, console.log(`${ok ? 'SEE' : 'ODD'}  ${line}`))

/** The Mac's screen made the given size, for main's own reading of it (its `screen` module), menu bar 25 tall. */
const fakeScreen = (width, height) => electron.evaluate(({ screen }, [width, height]) => {
  const display = { id: 9001, bounds: { x: 0, y: 0, width, height }, workArea: { x: 0, y: 25, width, height: height - 25 }, scaleFactor: 2, size: { width, height }, workAreaSize: { width, height: height - 25 }, rotation: 0, internal: true, monochrome: false, touchSupport: 'unknown', accelerometerSupport: 'unknown', colorDepth: 24, colorSpace: '', depthPerComponent: 8, displayFrequency: 60, label: 'qa', detected: true, maximumCursorSize: { width: 0, height: 0 }, nativeOrigin: { x: 0, y: 0 } }
  for (const name of ['getPrimaryDisplay', 'getDisplayMatching', 'getDisplayNearestPoint']) screen[name] = () => display
  screen.getAllDisplays = () => [display]
  screen.getCursorScreenPoint = () => ({ x: Math.round(width / 2), y: Math.round(height / 2) })
}, [width, height])

const read = () => Promise.all([
  page.evaluate(() => {
    const round = (r) => r && { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
    const card = document.querySelector('.app-container')?.getBoundingClientRect()
    const list = document.querySelector('.app-container [data-slot=resizable-panel] ~ [data-slot=resizable-panel] .overflow-y-auto')?.getBoundingClientRect()
    const controls = document.querySelector('.mf-top')?.getBoundingClientRect()
    return { card: round(card), listFoot: card && list?.height ? Math.round(list.bottom - card.bottom) : null, controlsGap: card && controls?.height ? Math.round(card.top - controls.bottom) : null, held: document.documentElement.hasAttribute('data-card-held') }
  }),
  electron.evaluate(() => globalThis.haligtreeBoxSize?.())
]).then(([drawn, main]) => ({ ...drawn, main: main?.card ?? null }))

/** Frames through one change: `act` starts it, then a frame and a reading every 50 ms. */
async function film(name, act) {
  const seen = []
  const start = Date.now()
  await act()
  for (let i = 0; i < FRAMES; i++) {
    const at = Date.now()
    await page.screenshot({ path: join(SHOTS, `${name}-${String(i).padStart(2, '0')}.png`) })
    seen.push({ ms: at - start, ...(await read()) })
    const left = 50 - (Date.now() - at)
    if (left > 0) await wait(left)
  }
  const last = seen.at(-1)
  say(!!last.card && !!last.main && Math.abs(last.card.height - last.main.height) <= 2, `${name}: landed, the page draws the card ${last.card?.width}x${last.card?.height}, main keeps ${last.main?.width}x${last.main?.height}${last.held ? ' (held)' : ''}`)
  say(last.listFoot === null || last.listFoot <= 1, `${name}: the panel's list ${last.listFoot === null ? 'not drawn' : `ends ${-last.listFoot}px inside the card's foot`}`)
  say(last.controlsGap === null || Math.abs(last.controlsGap - 8) <= 2, `${name}: the round controls ${last.controlsGap}px above the card`)
  // A jump: more than 40px in one frame, then back the other way in the frames after (grown, then snapped short).
  for (let i = 1; i < seen.length - 1; i++) {
    const [a, b] = [seen[i - 1].card, seen[i].card]
    if (!a || !b) continue
    const dh = b.height - a.height
    const back = seen.slice(i + 1).some((one) => one.card && Math.sign(one.card.height - b.height) === -Math.sign(dh) && Math.abs(one.card.height - b.height) > 40)
    if (Math.abs(dh) > 40 && back) say(false, `${name}: frame ${i} (${seen[i].ms} ms) the card went ${a.height} → ${b.height}px tall, then back`)
  }
  console.log(`      ${name}: ${seen.map((one) => `${one.ms}ms ${one.card?.height ?? '-'}/${one.main?.height ?? '-'}`).join(' · ')}`)
}

try {
  await v('settings:set', { hintRate: 0, comeBack: { captures: { on: false } }, sounds: false, boxOneLine: false, boxGlance: false, boxAutoHide: false })
  for (const [width, height] of SCREENS) {
    await fakeScreen(width, height)
    for (const place of PLACES) {
      const name = `${width}x${height}-${place}`
      await v('settings:set', { boxPlace: place === 'corner' ? 'last' : place })
      await page.evaluate(() => window.api.hidePrompt())
      await wait(400)
      await film(`${name}-1-open`, () => page.evaluate(() => window.api.showPrompt()))
      if (place === 'corner') {
        // Kept open, a click close by steps it aside to the lower left (the owner's 12,630), as a person's click makes it.
        await film(`${name}-1b-aside`, () => electron.evaluate(() => globalThis.haligtreeBoxStepAside?.(-1, 1)))
      }
      await page.click(EDITOR)
      // Lines typed and ⌘\ pressed at once: the box growing for them and the panel opening together.
      await film(`${name}-2-panel`, async () => {
        for (const line of ['Notes from the walk', 'the river was high', 'two herons']) (await page.keyboard.type(line), await page.keyboard.press('Enter'))
        await page.keyboard.press('Meta+\\')
      })
      for (const [key, tab] of [['2', 'tasks'], ['3', 'review'], ['4', 'saved'], ['1', 'inbox']]) await film(`${name}-3-${tab}`, () => page.keyboard.press(`Control+${key}`))
      // Sent: the draft empties with the panel still open (the owner's empty box).
      await film(`${name}-4-sent`, () => page.keyboard.press('Meta+Enter'))
      await film(`${name}-5-shut`, () => page.keyboard.press('Meta+\\'))
      await film(`${name}-6-away`, () => page.evaluate(() => window.api.hidePrompt()))
    }
  }
} finally {
  await c.close?.()
}
console.log(`zz-box-size: frames in ${SHOTS}; ${odd} odd lines to look at`)
process.exit(0)
