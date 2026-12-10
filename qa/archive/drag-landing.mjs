// Letting go of a dragged row, read frame by frame (item 32, 25 Nov: "there's something about the moment you let go a
// drag item that feels janky"). A power user carries a Today task up onto one of Today's three slots (a swap), then
// moves one of the three onto another's slot (they change places). On every frame after letting go, no row stands more than 4px from where it was just before (the room it had
// opened) or from where it ends; and the card glides onto the row's own words in its new place, then is gone.
// Before the fix: on the first frame the rows jumped a room's height (one onto the "Today" heading), and the card
// vanished as the row popped in.
//   qa/run-one.sh out-gate drag-landing [QA_SHOTS=/some/folder]
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 900 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
h.setDefaultTimeout(4000)

try {
  for (const old of await v('tasks')) if (old.status === 'open') await v('task:save', old.id, { status: 'dropped' })
  const add = async (title) => (await v('task:add', `${title} today`)).id
  const t = { water: await add('Water the plants'), soil: await add('Get soil'), seeds: await add('Sow seeds'), paint: await add('Paint the fence'), sweep: await add('Sweep the path') }
  await h.evaluate((ids) => localStorage.setItem(`three:${new Date().toLocaleDateString('en-CA')}`, JSON.stringify(ids)), [t.water, t.soil, t.seeds])
  await h.evaluate(() => localStorage.setItem('view:tasks:today', JSON.stringify({ sort: 'manual', group: 'when' })))
  await h.reload(); await wait(1500); await c.go('today'); await wait(1200)

  const box = (id) => h.evaluate((one) => { const r = document.querySelector(`[data-pane] [data-sortable-id="${CSS.escape(one)}"]`)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, h: r.height } }, id)
  /** Every row's top and the card's words, on each of the 24 frames after the pointer comes up; and the rows just before. */
  const watch = () => h.evaluate(() => {
    const rows = () => Object.fromEntries([...document.querySelectorAll('[data-pane] [data-sortable-id]')].map((el) => [el.dataset.sortableId, Math.round(el.getBoundingClientRect().top * 10) / 10]))
    const card = () => { const r = [...document.querySelectorAll('[data-carried-card] .private-text')].at(-1)?.getBoundingClientRect(); return r ? { mid: r.top + r.height / 2, left: r.left } : null }
    window.__land = { before: {}, frames: [] }
    window.addEventListener('pointerup', () => {
      window.__land.before = rows()
      let n = 0
      const tick = () => { window.__land.frames.push({ rows: rows(), card: card() }); if (++n < 24) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }, { capture: true, once: true })
  })
  /** Carried from its words to a point, a step every 30ms, held there, let go; read once everything has settled. */
  const drop = async (id, to, name) => {
    const from = await box(id)
    await watch()
    await h.mouse.move(from.x + 220, from.y + 14); await h.mouse.down()
    for (let i = 1; i <= 12; i++) { await h.mouse.move(from.x + 220, from.y + 14 + ((to - from.y - 14) * i) / 12); await wait(30) }
    await wait(400)
    if (SHOTS) await h.screenshot({ path: `${SHOTS}/${name}-held.png` })
    await h.mouse.up()
    if (SHOTS) for (let i = 0; i < 8; i++) { await h.screenshot({ path: `${SHOTS}/${name}-${String(i).padStart(2, '0')}.png` }); await wait(50) }
    await wait(900)
    const seen = await h.evaluate(() => window.__land)
    const end = await h.evaluate((one) => {
      const row = document.querySelector(`[data-pane] [data-sortable-id="${CSS.escape(one)}"]`)
      const words = row?.querySelector('.private-text, [data-title]')?.getBoundingClientRect()
      return { rows: Object.fromEntries([...document.querySelectorAll('[data-pane] [data-sortable-id]')].map((el) => [el.dataset.sortableId, el.getBoundingClientRect().top])), words: words && { mid: words.top + words.height / 2, left: words.left }, cards: document.querySelectorAll('[data-carried-card]').length, shown: row ? +getComputedStyle(row).opacity : 0 }
    }, id)
    // Each row but the one carried, on each frame: by where it stood before, or where it ends.
    const off = []
    seen.frames.forEach((frame, n) => {
      for (const [row, top] of Object.entries(frame.rows)) {
        if (row === id || seen.before[row] === undefined || end.rows[row] === undefined) continue
        const far = Math.min(Math.abs(top - seen.before[row]), Math.abs(top - end.rows[row]))
        if (far > 4) off.push(`frame ${n}: ${row} ${Math.round(far)}px off`)
      }
    })
    check(`${name}: no frame after letting go has a row more than 4px from its old or new place`, seen.frames.length >= 20 && !off.length, off.slice(0, 4).join('; ') || `${seen.frames.length} frames`)
    const cards = seen.frames.map((one) => one.card)
    const last = cards.filter(Boolean).at(-1)
    check(`${name}: the card is there on the first frame after letting go, never vanishing in place`, !!cards[0], JSON.stringify(cards.slice(0, 3)))
    check(`${name}: the card ends on the row's own words, then is gone and the row shown`, !!last && !!end.words && Math.abs(last.mid - end.words.mid) <= 4 && Math.abs(last.left - end.words.left) <= 4 && end.cards === 0 && end.shown > 0.99, JSON.stringify({ last, words: end.words, cards: end.cards, shown: end.shown }))
  }

  // Out of "Today" onto Today's three: let go on "Get soil"'s slot, it takes that slot and "Get soil" goes back to Today.
  const soil = await box(t.soil)
  await drop(t.paint, soil.y + soil.h * 0.5, 'into-the-three')
  const three = JSON.parse(await h.evaluate(() => localStorage.getItem(`three:${new Date().toLocaleDateString('en-CA')}`)))
  check('Into the three: it takes the slot it was let go on', three.join() === [t.water, t.paint, t.seeds].join(), three.join())
  // Inside Today's three: the first one onto the second's slot, and they change places.
  const second = await box(t.paint)
  await drop(t.water, second.y + second.h * 0.5, 'within-the-three')
  const after = JSON.parse(await h.evaluate(() => localStorage.getItem(`three:${new Date().toLocaleDateString('en-CA')}`)))
  check('Within the three: dropped on another\'s slot, they change places', after.join() === [t.paint, t.water, t.seeds].join(), after.join())
} catch (error) {
  check('the journey could be driven', false, String(error.message).split('\n')[0])
}
await c.close()
done()
