// An everyday person clears the Inbox by hand: a capture carried slowly down the bottom left of the window to the Bin in
// the sidebar's foot, held there a moment, and let go. It ends in the Bin. On the way and while resting, the Bin and the
// split's "Open on the left" never take turns (the owner, 2 Dec: "drags seem to be caught in a tug of war between the
// bin and the left pane drop"), no split card shows over the sidebar, and the carried row's ghost in the list stays put
// while the pointer is still. Then several picked captures carried onto a Writing folder in the sidebar all go (item 177).
//
//   QA_DATA=<copy of the seeded sandbox> QA_ARGS=--sandbox QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/drag-to-bin.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 880 })
const { h, v, go, close } = s
const shots = process.env.QA_SHOTS
const M = '[role="main"]'
const wait = (ms) => h.waitForTimeout(ms)
// Who has the hand in this frame: the Bin, a split card, a sidebar place; whether a split card can be seen; where the
// carried row's ghost sits in the list.
const frame = (id) => h.evaluate((id) => {
  const seen = [...document.querySelectorAll('[data-split-zone]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05).length
  const ghost = document.querySelector(`[role="main"] [data-row][data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect().top
  return {
    bin: document.documentElement.dataset.binHot !== undefined,
    card: document.querySelectorAll('[data-split-zone][data-hot]').length,
    seen,
    ghost: ghost === undefined ? null : Math.round(ghost)
  }
}, id)
const said = (one) => `${one.bin ? 'B' : '-'}${one.card ? 'C' : '-'}${one.seen}@${one.ghost}`
try {
  await v('settings:set', { hintRate: 0 })
  await go('inbox')
  await wait(900)
  const rows = await h.locator(`${M} [data-row][data-type="capture"]`).all()
  check('the Inbox has captures to work through', rows.length >= 4, rows.length)
  const id = await rows[0].getAttribute('data-id')
  const box = await rows[0].boundingBox()
  const bin = await h.locator('[data-bin-drop]').first().boundingBox()
  check('the Bin is in the sidebar', !!bin)
  const area = await h.evaluate(() => document.querySelector('[data-split-area]').getBoundingClientRect().left)
  // 1. Slowly down the bottom left: into the page's bottom left corner first, then along to the Bin.
  const from = { x: box.x + 120, y: box.y + box.height / 2 }
  const corner = { x: area + 30, y: bin.y + bin.height / 2 - 6 }
  const to = { x: bin.x + bin.width / 2, y: bin.y + bin.height / 2 }
  await h.mouse.move(from.x, from.y)
  await h.mouse.down()
  await h.mouse.move(from.x + 4, from.y + 10, { steps: 3 })
  const path = []
  for (let i = 1; i <= 24; i++) {
    const [a, b, t] = i <= 14 ? [from, corner, i / 14] : [corner, to, (i - 14) / 10]
    await h.mouse.move(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
    await wait(50)
    path.push(await frame(id))
    if (shots) await h.screenshot({ path: `${shots}/bin-${String(i).padStart(2, '0')}.png` })
  }
  // 2. Rests on the Bin: twelve frames, 50 ms apart, the pointer still.
  const rest = []
  for (let i = 0; i < 12; i++) {
    await wait(50)
    rest.push(await frame(id))
  }
  const owners = path.map((one) => (one.bin ? 'B' : one.card ? 'C' : '-')).join('').replace(/-/g, '')
  check('on the way, the Bin and a split card never take turns (no B after C after B)', !/B+C+B/.test(owners) && !/C+B+C/.test(owners), path.map(said).join(' '))
  check('over the sidebar, no split card can be seen', path.slice(14).every((one) => one.seen === 0), path.slice(14).map(said).join(' '))
  check('resting on the Bin, the Bin holds it every frame', rest.every((one) => one.bin && !one.card && one.seen === 0), rest.map(said).join(' '))
  check('resting, the carried row\'s ghost in the list never moves', new Set(rest.map((one) => one.ghost)).size === 1, rest.map((one) => one.ghost).join(','))
  await h.mouse.up()
  await wait(900)
  const gone = await h.evaluate((id) => window.api.captures.get(id).then((one) => one?.status), id)
  check('let go, it is in the Bin', gone === 'discarded', gone)
  check('let go, no second pane opened', (await h.locator('[data-split-area] [data-pane]').count()) === 1)

  // 3. A power user picks three with ⌘-click and carries them onto a folder in the sidebar: all three go.
  // Whichever folder the sidebar shows first: a Writing folder (data-folder-drop) or one of Folders (data-keep-drop).
  const target = h.locator('[data-side-row][data-folder-drop], [data-side-row][data-keep-drop]:not([data-keep-drop="none"])').first()
  if (!(await target.count())) check('a folder shows in the sidebar', false)
  else {
    const three = (await h.locator(`${M} [data-row][data-type="capture"]`).all()).slice(0, 3)
    const ids = await Promise.all(three.map((one) => one.getAttribute('data-id')))
    for (const one of three) await one.click({ modifiers: ['Meta'], position: { x: 120, y: 12 } })
    await wait(300)
    const picked = await h.locator(`${M} [data-row][data-picked]`).count()
    check('three picked', picked === 3, picked)
    const start = await three[0].boundingBox()
    const end = await target.boundingBox()
    await h.mouse.move(start.x + 120, start.y + start.height / 2)
    await h.mouse.down()
    await h.mouse.move(start.x + 124, start.y + start.height / 2 + 10, { steps: 3 })
    const card = []
    for (let i = 1; i <= 16; i++) {
      await h.mouse.move(start.x + 120 + (end.x + 40 - start.x - 120) * i / 16, start.y + start.height / 2 + (end.y + end.height / 2 - start.y - start.height / 2) * i / 16)
      await wait(50)
      card.push(await h.evaluate(() => ({ said: document.querySelector('[data-split-card]')?.textContent ?? '', seen: [...document.querySelectorAll('[data-split-zone]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05).length, hot: !!document.querySelector('[data-folder-drop][data-queue-hot], [data-keep-drop][data-queue-hot]') })))
    }
    check('the carried card says how many go', card.some((one) => /3 notes/.test(one.said)), card.map((one) => one.said).join(' | '))
    check('over the folder, it lights and no split card shows', card.at(-1).hot && card.at(-1).seen === 0, JSON.stringify(card.at(-1)))
    await h.mouse.up()
    await wait(1200)
    const left = await h.locator(`${M} [data-row][data-id="${ids[0]}"], ${M} [data-row][data-id="${ids[1]}"], ${M} [data-row][data-id="${ids[2]}"]`).count()
    check('let go, all three left the Inbox for the folder', left === 0, left)
  }
} finally {
  await close()
}
done()
