// An everyday user opens the Journal, then its Week and Month pages: every banner's first frame already holds the
// painting's own colours (never a bare cream box under the title, the owner's screenshot of 25 Nov), the painting
// itself is in within a second once the app has had a moment to get ready, and nothing under the banner jumps.
// QA_SHOTS=<folder> also keeps a frame every 50 ms of each opening, light and dark.
//
//   qa/run-one.sh out-gate painting-first-frame
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, go, look, close } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })

/**
 * The banner on show now: whether it holds any colour (the painting, or its blur standing in), whether the painting
 * itself is drawn, and where the first words under it sit (to see a jump).
 */
const banner = () => h.evaluate(() => {
  const scene = document.querySelector('[data-page] [data-scene]')
  if (!scene) return { scene: false }
  const blur = scene.querySelector('canvas[data-scene-blur]')
  const img = scene.querySelector('img')
  const under = document.querySelector('[data-page] [data-day-greeting], [data-page] figcaption, [data-page] h1')
  return {
    scene: true,
    coloured: scene.hasAttribute('data-shown') && (!!blur || (!!img && img.complete && img.naturalWidth > 0)),
    painted: scene.hasAttribute('data-painted') && !!img?.complete && img.naturalWidth > 0,
    under: under ? Math.round(under.getBoundingClientRect().top) : null
  }
})

/** Opens a page and reads its banner every 50 ms for 1.5 s (a frame kept each time with QA_SHOTS). */
async function open(view, name) {
  await go('inbox')
  await h.waitForTimeout(300)
  const at = Date.now()
  void go(view)
  const frames = []
  for (let i = 0; i < 30; i++) {
    const one = await banner()
    one.t = Date.now() - at
    frames.push(one)
    if (shots) await h.screenshot({ path: `${shots}/${name}-${String(i).padStart(2, '0')}.png` }).catch(() => {})
    await h.waitForTimeout(50)
  }
  return frames
}

try {
  await c.v('settings:set', { sounds: false, scenery: true, sceneryToday: true })
  // Cold: the app just started, the paintings not yet decoded in this window.
  const cold = await open('day', 'journal-cold-light')
  const first = cold.find((one) => one.scene)
  check('cold: the Report banner\'s first frame already holds colour, never a bare box', !!first?.coloured, JSON.stringify(first))
  // Warm: the window has had its idle moment to decode today's, the week's and the month's paintings.
  await h.waitForTimeout(3000)
  for (const [view, name] of [['day', 'journal'], ['weekpage', 'week'], ['monthpage', 'month']]) {
    for (const theme of ['light', 'dark']) {
      await look(theme)
      const frames = await open(view, `${name}-warm-${theme}`)
      const shown = frames.filter((one) => one.scene)
      check(`warm ${name} (${theme}): the first frame with a banner holds colour`, !!shown[0]?.coloured, JSON.stringify(shown[0]))
      const painted = shown.find((one) => one.painted)
      check(`warm ${name} (${theme}): the painting itself is in within a second`, !!painted && painted.t < 1000, painted ? `${painted.t} ms` : 'never')
      // Nothing under the banner moves once the banner is there.
      const tops = shown.map((one) => one.under).filter((one) => one !== null)
      check(`warm ${name} (${theme}): the words under the banner never jump`, tops.every((one) => Math.abs(one - tops[0]) <= 2), tops.join(','))
    }
  }
  await look('light')
  check('no page errors', !c.errors.some((one) => one.startsWith('PAGEERROR')), c.errors.join(' | '))
} finally {
  await close()
  done()
}
