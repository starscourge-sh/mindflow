// Pinch in Files' pictures as in Photos (17 Nov item 41): spread the fingers and the grid steps to fewer, larger
// pictures (9, 7, 5, 3 across), pinch back for more, the picture under the fingers kept where it was, and ⌘0 puts it
// back to as many as fit. A trackpad's pinch reaches a page as wheel events with ctrlKey, sent here as the Mac sends them.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/files-pinch.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const across = () => h.evaluate(() => {
  const grid = [...document.querySelectorAll('[data-media-grid] .grid')].find((one) => /repeat\(/.test(one.style.gridTemplateColumns))
  return grid ? Number(/repeat\((\d+)/.exec(grid.style.gridTemplateColumns)[1]) : 0
})
// A pinch over a point: `spread` > 0 opens the fingers, < 0 closes them, a frame apart, then the fingers lift.
const pinch = async (x, y, spread) => {
  await h.evaluate(async ([x, y, spread]) => {
    const target = document.elementFromPoint(x, y)
    for (let i = 0; i < 24; i++) {
      target.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -spread, clientX: x, clientY: y, bubbles: true, cancelable: true }))
      await new Promise((go) => requestAnimationFrame(go))
    }
  }, [x, y, spread])
  await h.waitForTimeout(700)
}
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: true })
  // A library the size of the owner's (about 400 pictures), so the grid scrolls and a pinch re-lays a lot: the sandbox's
  // own paintings added again through Files' "Add", each made its own by a few bytes after its end (Files keeps one per hash).
  const art = new URL('../src/renderer/src/assets/sandbox/', import.meta.url).pathname
  const pics = join(process.env.QA_DATA, 'pinch-pictures')
  mkdirSync(pics, { recursive: true })
  const names = readdirSync(art).filter((one) => one.endsWith('.webp'))
  const items = Array.from({ length: 360 }, (_, i) => { const path = join(pics, `${i}-${names[i % names.length]}`); writeFileSync(path, Buffer.concat([readFileSync(join(art, names[i % names.length])), Buffer.from(`pad${i}`)])); return { path } })
  for (let at = 0; at < items.length; at += 60) await v('media:add', items.slice(at, at + 60))
  await c.go('media'); await h.waitForTimeout(1200)
  await h.locator('[data-page=media] [data-media-kinds] button', { hasText: 'Pictures' }).first().click().catch(() => {})
  await h.waitForTimeout(1200)
  const fit = await across()
  const tile = h.locator('[data-media-grid] [data-src]').nth(4)
  const box = await tile.boundingBox()
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const src = await tile.getAttribute('data-src')
  await pinch(at.x, at.y, 8)
  const opened = await across()
  const kept = await h.evaluate(([src, x, y]) => { const one = document.querySelector(`[data-media-grid] [data-src="${CSS.escape(src)}"]`); if (!one) return null; const b = one.getBoundingClientRect(); return { inside: b.top <= y + 4 && b.bottom >= y - 4, top: Math.round(b.top) } }, [src, at.x, at.y])
  check('item 41: spreading the fingers steps to fewer, larger pictures, in Photos\' steps', fit > 0 && opened < fit && [9, 7, 5, 3].includes(opened), `${fit} across, then ${opened}`)
  check('item 41: the picture under the fingers stays under them', !!kept?.inside, JSON.stringify(kept))
  if (shots) await c.both(`${shots}/files-pinch`)
  await pinch(at.x, at.y, -8)
  const back = await across()
  check('item 41: pinching in steps back to more', back > opened, `${opened} then ${back}`)
  await pinch(at.x, at.y, 8); await pinch(at.x, at.y, 8)
  const twice = await across()
  await h.keyboard.press('Meta+0'); await h.waitForTimeout(500)
  check('item 41: ⌘0 puts it back to as many as fit', twice < back && (await across()) === fit, `${twice}, then ${await across()} (fit ${fit})`)
  // Pinched further in, past nine: Photos' "Months", then "Years", one close mosaic with each month's (year's) name on a pill.
  const mosaic = async () => h.evaluate(() => ({ by: document.querySelector('[data-mosaic]')?.getAttribute('data-mosaic') ?? null, labels: [...document.querySelectorAll('[data-mosaic-label]')].map((one) => one.textContent), heads: document.querySelectorAll('[data-media-grid] h2, [data-media-grid] h3').length }))
  const seen = []
  // A gentler pinch than above: 24 frames at 8 ask for nearly seven times as many across, past both mosaics at once
  // (from 5 across, 34: the years). At 4, about two and a half times: 5 to 13 lands on the months, then 15 to 39 on the years.
  for (let i = 0; i < 6; i++) {
    await pinch(at.x, at.y, -4)
    const now = await mosaic()
    seen.push(now.by ?? String(await across()))
    if (now.by === 'months' && !seen.months) seen.months = now
    if (now.by === 'years') { seen.years = now; break }
  }
  check('item 41: pinched in past nine, the months mosaic, each month named on a pill', !!seen.months && seen.months.labels.length > 0 && seen.months.labels.every((one) => /^[A-Z][a-z]{2,3} \d{4}$|^Undated$/.test(one)), JSON.stringify({ seen, months: seen.months }))
  check('item 41: and then the years mosaic, each year on a pill', !!seen.years && seen.years.labels.length > 0 && seen.years.labels.every((one) => /^\d{4}$|^Undated$/.test(one)), JSON.stringify(seen.years))
  if (shots) await c.both(`${shots}/files-years`)
  await h.keyboard.press('Meta+0'); await h.waitForTimeout(500)
  check('item 41: ⌘0 from the mosaic puts the grid back', !(await mosaic()).by && (await across()) === fit, String(await across()))
  // 26 Nov, "zooming in and out has a jarring jolt": an everyday user scrolled into their pictures pinches out two
  // counts, back in past nine into the mosaic and out again, and every frame is read. In the frame the grid takes its
  // new count, every picture that was in sight is still where it was (it glides to its new place from there; before,
  // all but the one under the fingers were swapped for others in one frame), no part of the grid on screen is empty,
  // and the page keeps its place.
  await h.mouse.move(650, 500); await h.mouse.wheel(0, 700); await h.waitForTimeout(800)
  const film = await h.evaluate(async () => {
    const body = document.querySelector('[data-pinch-body]')
    const grid = document.querySelector('[data-media-grid]')
    const g = grid.getBoundingClientRect()
    const finger = { x: Math.round(g.left + g.width * 0.42), y: Math.round(Math.max(g.top, 0) + (innerHeight - Math.max(g.top, 0)) * 0.4) }
    const count = () => body.querySelector('[data-mosaic]') ? 'mosaic' : (/repeat\((\d+)/.exec(body.querySelector('.grid')?.style.gridTemplateColumns ?? '') ?? [])[1]
    const frames = []
    let on = true
    const rec = () => {
      const vis = {}
      for (const one of body.querySelectorAll('[data-src]')) { const r = one.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) vis[one.dataset.src] = [r.left, r.top] }
      const b = grid.getBoundingClientRect()
      // Empty: a point over the grid's own list where no line is drawn (a line not drawn yet). Past the list's first or
      // last line, shrunk under the fingers, there is nothing to draw, as in Photos: that is not a hole.
      let hole = 0
      for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const e = document.elementFromPoint(b.left + b.width * i / 6, Math.max(b.top, 0) + (innerHeight - Math.max(b.top, 0)) * j / 6); if (e && body.contains(e) && !e.closest('[data-src], [data-files-group], [data-files-stuck], .grid')) hole++ }
      frames.push({ vis, hole, count: count() })
      if (on) requestAnimationFrame(rec)
    }
    requestAnimationFrame(rec)
    const frame = () => new Promise((go) => requestAnimationFrame(go))
    let top = Infinity
    // Each: frames of one wheel event a frame (spread < 0), then the fingers lift for a moment.
    for (const [n, dy] of [[30, -2.2], [30, -2.2], [40, 2.2], [40, 2.2], [40, -2.2]]) {
      for (let i = 0; i < n; i++) {
        ;(document.elementFromPoint(finger.x, finger.y) ?? body).dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: dy, clientX: finger.x, clientY: finger.y, bubbles: true, cancelable: true }))
        await frame()
      }
      await new Promise((go) => setTimeout(go, 600))
      let s = body.parentElement
      while (s && !/(auto|scroll)/.test(getComputedStyle(s).overflowY)) s = s.parentElement
      if (body.querySelector('[data-mosaic]') === null) top = Math.min(top, s?.scrollTop ?? 0)
    }
    on = false
    const swaps = []
    for (let i = 1; i < frames.length; i++) {
      if (frames[i].count === frames[i - 1].count) continue
      const [a, b] = [frames[i - 1].vis, frames[i].vis]
      const both = Object.keys(b).filter((k) => k in a)
      swaps.push({ to: frames[i].count, kept: both.length, leapt: both.filter((k) => Math.hypot(b[k][0] - a[k][0], b[k][1] - a[k][1]) > 2).length })
    }
    return { frames: frames.length, swaps, holes: frames.filter((one) => one.hole > 2).length, top: Math.round(top) }
  })
  check('26 Nov: in the frame a pinch lands on a new count, every picture in sight is where it was, and glides on from there', film.swaps.length >= 4 && film.swaps.some((one) => one.to === 'mosaic') && film.swaps.every((one) => one.kept > 0 && one.leapt === 0), JSON.stringify(film))
  check('26 Nov: no part of the grid on screen is ever empty while pinching, and the page keeps its place', film.holes === 0 && film.top > 100, JSON.stringify(film))
} finally {
  await c.close()
}
done()
