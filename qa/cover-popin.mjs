// An everyday person on a folder with a cover: at rest the picture is whole, no button on it; pointed at, "Change cover"
// pops in at its corner; pointer gone, it fades away; reached by Tab it shows too. Its menu says what happens to the
// picture (a picture with a plus, a crop mark, a picture with a minus), never the stock arrow or bin. Frames light and
// dark, and 50ms frames of one pop-in, go to QA_SHOTS.
//
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/cover-popin.mjs
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1300, height: 820 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && c.both(`${shots}/${name}`)
const shown = () => h.evaluate(() => { const one = document.querySelector('[data-folder-front="cover"] .mf-over'); return one ? Number(getComputedStyle(one).opacity) : -1 })
try {
  // A painting the sandbox already holds, as the folder's cover.
  let src
  for (const view of ['files', 'media', 'day', 'feed', 'home']) {
    await c.go(view)
    await wait(1500)
    src = await h.evaluate(() => [...document.querySelectorAll('img')].filter((one) => one.naturalWidth >= 300).map((one) => one.currentSrc || one.src).find((one) => one && !one.startsWith('data:')))
    if (src) break
  }
  const space = (await c.v('folders')).find((one) => one.name === 'Space')
  const set = await c.v('folders:set', space.id, { cover: src })
  check('the folder takes a cover', set === true)
  await h.reload()
  await wait(2500)
  await h.locator(`[data-side-folder="${space.id}"]`).click()
  await wait(1500)
  const cover = h.locator('[data-folder-cover]')
  await h.mouse.move(5, 400)
  await wait(500)
  check('at rest the cover shows no button', (await shown()) === 0, `${await shown()}`)
  await shot('rest')
  // 50ms frames of one pop-in.
  const box = await cover.boundingBox()
  const clip = { x: box.x + box.width - 90, y: box.y + box.height - 70, width: 90, height: 70 }
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  // What it does as it comes, read in the page itself (a screenshot takes longer than the pop): the shared pop-in, and
  // its opacity sampled each frame.
  const pop = await h.evaluate(async () => {
    const one = document.querySelector('[data-folder-front="cover"] .mf-over')
    const names = one.getAnimations().map((a) => a.animationName ?? a.transitionProperty)
    const seen = []
    const t0 = performance.now()
    while (performance.now() - t0 < 260) { await new Promise((r) => requestAnimationFrame(r)); seen.push([Math.round(performance.now() - t0), Number(getComputedStyle(one).opacity).toFixed(2), getComputedStyle(one).scale]) }
    return { names, seen }
  })
  console.log('pop', JSON.stringify(pop))
  check('it comes with the shared pop-in, from nothing to whole', pop.names.includes('mf-pop-in') && Number(pop.seen.at(-1)[1]) === 1, JSON.stringify(pop.names))
  await h.mouse.move(5, 400)
  await wait(400)
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < 6; i++) { shots && (await h.screenshot({ path: `${shots}/pop-${i * 50}ms.png`, clip })); await wait(50) }
  await wait(300)
  check('pointed at, the cover button pops in', (await shown()) === 1, `${await shown()}`)
  await shot('hover')
  await h.mouse.move(5, 400)
  await wait(400)
  check('pointer gone, it fades away', (await shown()) === 0, `${await shown()}`)
  // The menu: a picture's own drawings.
  await cover.hover()
  await wait(300)
  await h.locator('[data-folder-front="cover"] [data-cover-menu]').click()
  await wait(400)
  const icons = await h.evaluate(() => ['[data-cover-own]', '[data-cover-reposition]', '[data-cover-reset]'].map((s) => document.querySelector(`${s} svg`)?.getAttribute('class') ?? ''))
  check('the cover menu draws a picture with a plus, a crop, a picture with a minus', /image-plus/.test(icons[0]) && /crop/.test(icons[1]) && /image-minus/.test(icons[2]), JSON.stringify(icons))
  await shot('menu')
  await h.locator('[data-folder-front="cover"] [data-cover-menu]').click()
  await h.mouse.move(5, 400)
  await wait(500)
  check('closed by a click, the button does not stay pinned by its focus once the pointer leaves', (await shown()) === 0, `${await shown()}`)
} finally {
  await c.close()
}
done()
