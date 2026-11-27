// A power user with a big book (10,000 linked notes, 15,000 links, tagged in a dozen clusters) opens the Map and
// drags across it: it opens in under a second and every frame, as it fades in, at rest, dragged, zoomed, resting zoomed
// in and in the Replay ("Replay how the map grew"), is on time. With QA_SHOTS, light and dark pictures of each map as it
// opened and zoomed in, to read the names' colours by eye. The normal
// sandbox is measured the same way first, so a change that speeds the big map never slows the usual one.
//   qa/run-one.sh out-x map-10k QA_SHOTS=/some/folder
// Each frame is timed in the page, from one frame's start to the next (requestAnimationFrame's own clock): at 60
// frames a second a frame on time is 16.7ms, so a p95 under 20ms means every frame but a stray one is drawn in time.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 800 })
const { h } = c
const shots = process.env.QA_SHOTS
const canvas = '[data-page=map] canvas[data-dots]'

// The time from each frame to the next while `act` runs, in ms.
const frames = async (act) => {
  await h.evaluate(() => {
    const qa = (window.__frames = { on: true, gaps: [] })
    let last = 0
    const step = (time) => {
      if (!qa.on) return
      if (last) qa.gaps.push(time - last)
      last = time
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  await act()
  return h.evaluate(() => {
    const qa = window.__frames
    qa.on = false
    const at = (share) => { const sorted = [...qa.gaps].sort((a, b) => a - b); return Math.round((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0) * 10) / 10 }
    return { count: qa.gaps.length, p50: at(0.5), p95: at(0.95), worst: at(1) }
  })
}
// A drag across the empty middle of the map, left to right and back, over about two seconds.
const drag = async () => {
  const box = await h.locator(canvas).boundingBox()
  const [x, y] = [box.x + box.width * 0.3, box.y + box.height * 0.5]
  await h.mouse.move(x, y)
  await h.mouse.down()
  for (let i = 1; i <= 60; i++) { await h.mouse.move(x + Math.sin((i / 60) * Math.PI) * 380, y + i * 1.5); await h.waitForTimeout(16) }
  await h.mouse.up()
  await h.waitForTimeout(700)
}
const zoomIn = async () => {
  const box = await h.locator(canvas).boundingBox()
  for (let n = 0; n < 6; n++) {
    await h.evaluate(([x, y, sel]) => document.querySelector(sel).dispatchEvent(new WheelEvent('wheel', { deltaY: -30, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })), [box.x + box.width / 2, box.y + box.height / 2, canvas])
    await h.waitForTimeout(250)
  }
}
const measure = async (label, want, picture) => {
  await c.go('home')
  await h.waitForTimeout(600)
  // Timed in the page from just before the ask: to the first frame with the dots in sight (a big map waits for its layout).
  const timing = h.evaluate(async ([want, selector]) => {
    const start = performance.now()
    for (let n = 0; n < 900; n++) {
      await new Promise((go) => requestAnimationFrame(go))
      const el = document.querySelector(selector)
      if (el && Number(el.dataset.dots) === want && el.dataset.seen === "1") {
        await new Promise((go) => requestAnimationFrame(go))
        return Math.round(performance.now() - start)
      }
    }
    return -1
  }, [want, canvas])
  await c.send('view', 'map')
  const opened = await timing
  // The dots fading in and the layout easing into place, just after it opens.
  const arriving = await frames(() => h.waitForTimeout(2500))
  const idle = await frames(() => h.waitForTimeout(1500))
  // The whole map as it opened, light and dark, before the drag and zoom move it.
  if (picture && shots) await c.both(`${shots}/map-${label}`)
  const panned = await frames(drag)
  const close = await frames(zoomIn)
  // Left there, zoomed in: every frame on time while nothing moves.
  const closeRest = await frames(() => h.waitForTimeout(1500))
  if (picture && shots) await c.both(`${shots}/map-${label}-close`)
  // "Replay how the map grew", from the zoomed-in view, for three seconds, then stopped.
  const replayed = await frames(async () => {
    await h.locator('[data-map-replay]').click()
    await h.waitForTimeout(3000)
  })
  const grew = await h.evaluate((s) => Number(document.querySelector(s)?.dataset.replayed || 0), canvas)
  await h.locator('[data-map-replay]').click()
  await h.waitForTimeout(800)
  console.log(label, JSON.stringify({ opened, arriving, idle, panned, close, closeRest, replayed, grew }))
  return { opened, arriving, idle, panned, close, closeRest, replayed, grew }
}

try {
  await c.v('settings:set', { sounds: false, hintRate: 0 })
  // ---- The usual book: the sandbox as it is laid down.
  const usual = Number(await (async () => { await c.go('map'); await h.waitForTimeout(2500); return h.evaluate((s) => document.querySelector(s)?.dataset.dots, canvas) })())
  check('the sandbox has a map', usual > 10, usual)
  const normal = await measure('sandbox', usual, true)
  check('the usual map opens in under a second', normal.opened >= 0 && normal.opened < 1000, `${normal.opened}ms`)
  check('the usual map pans with every frame on time', normal.panned.count > 20 && normal.panned.p95 < 20, JSON.stringify(normal.panned))

  // ---- The big book: 10,000 notes in a dozen tag clusters, most linking inside their cluster, a few hubs.
  await c.electron.evaluate(({ ipcMain }) => {
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const words = ['Reading', 'Garden', 'Research', 'Morning', 'Project', 'Design', 'Travel', 'Health', 'Money', 'Music', 'Film', 'Code']
    const more = ['Notes', 'Review', 'Ideas', 'Plan', 'Questions', 'Log', 'Sketches', 'Summary', 'Draft', 'List']
    const tints = ['purple', 'green', 'blue', 'orange', 'pink', 'red', 'yellow']
    const kinds = ['note', 'note', 'note', 'quote', 'word', 'link', 'todo']
    const N = 10000, start = Date.parse('2021-01-01')
    const id = (i) => `big${i}`
    const nodes = Array.from({ length: N }, (_, i) => {
      const cluster = i % 12
      return { type: 'capture', id: id(i), title: `${words[cluster]} ${more[Math.floor(i / 12) % 10]} ${Math.floor(i / 120) + 1}`, kind: kinds[i % 7], links: 0,
        at: new Date(start + Math.floor((i / N) * 1800) * 86400000).toISOString(), tag: words[cluster].toLowerCase(), tint: tints[cluster % 7], tags: [words[cluster].toLowerCase()] }
    })
    const edges = [], seen = new Set()
    const add = (a, b) => { if (a === b) return; const [x, y] = a < b ? [a, b] : [b, a]; const key = `${x} ${y}`; if (!seen.has(key)) (seen.add(key), edges.push([id(x), id(y), 1 + Math.floor(random() * 2), 1])) }
    // Each note links back to an earlier one in its cluster, the early ones most; then more, mostly inside a cluster.
    for (let i = 12; i < N; i++) add(i, (Math.floor(Math.pow(random(), 2) * Math.floor(i / 12)) * 12) + (i % 12))
    while (edges.length < 15000) { const a = Math.floor(random() * N); const b = random() < 0.85 ? (Math.floor(random() * (N / 12)) * 12 + (a % 12)) % N : Math.floor(random() * N); add(a, b) }
    for (const [a, b] of edges) (nodes[+a.slice(3)].links++, nodes[+b.slice(3)].links++)
    const linked = nodes.filter((one) => one.links)
    ipcMain.removeHandler('haligtree:notes:graph:all')
    ipcMain.handle('haligtree:notes:graph:all', () => ({ nodes: linked, edges, alone: 0, lonely: [] }))
    globalThis.__bigCount = linked.length
  })
  const big = await c.electron.evaluate(() => globalThis.__bigCount)
  await h.reload(); await h.waitForTimeout(1500)
  const large = await measure('10k', big, true)
  check(`the ${big}-note map opens in under a second`, large.opened >= 0 && large.opened < 1000, `${large.opened}ms`)
  check('it fades in and settles with every frame on time', large.arriving.p95 < 20, JSON.stringify(large.arriving))
  check('at rest every frame is on time', large.idle.p95 < 20, JSON.stringify(large.idle))
  check('a drag across it draws every frame on time', large.panned.count > 20 && large.panned.p95 < 20, JSON.stringify(large.panned))
  check('zoomed in close every frame is still on time', large.close.p95 < 20, JSON.stringify(large.close))
  check('left zoomed in, every frame is on time', large.closeRest.p95 < 20, JSON.stringify(large.closeRest))
  check('the Replay grows the map with every frame on time', large.grew > 0 && large.replayed.p95 < 20, JSON.stringify({ ...large.replayed, grew: large.grew }))
  check('no errors on the page', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
