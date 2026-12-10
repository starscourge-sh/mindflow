// An everyday reader flicks a page past its top and past its foot, as on any Mac. The page stretches and springs
// back as one sheet: at every frame each line keeps its place against every other (the owner, 3 Dec, Home: the goals
// slid down over "Library talk" while the Now cards stayed put, letters on letters). Home first, then every long page.
// The flick is driven as swipe-back.mjs drives the wheel: the Mac's "fingers on", small trackpad pushes, "fingers off".
// QA_SHOTS=dir writes Home's frames every 50 ms while it stretches.
//   qa/run-one.sh out-gate overscroll-together QA_SHOTS=/tmp/shots
import { sandbox } from './sandbox-lib.mjs'
import { mkdirSync } from 'node:fs'
process.env.QA_ARGS ??= '--sandbox'
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))
const c = await sandbox({ width: 1300, height: 900 })
const { h, go, send, electron, v } = c
const SHOTS = process.env.QA_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const pause = (ms) => h.waitForTimeout(ms)
const phase = (kind) => h.evaluate((kind) => window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: kind })), kind)

// Brings the page's own scroller to its top or foot, waits for it to settle, then notes every line of words on show.
// A line that moves by itself at rest (a hint typing in, a number rolling) is left out: it would move without the flick.
const ready = (end) => h.evaluate(async (end) => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const main = document.querySelector('[data-pane]') ?? document.body
  const r = main.getBoundingClientRect()
  const x = r.left + r.width / 2, y = r.top + r.height * 0.45
  let box = null
  for (let el = document.elementFromPoint(x, y); el && el !== document.body; el = el.parentElement)
    if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) { box = el; break }
  if (!box) return null
  // Twice, for a page that draws more as its foot comes into view.
  for (let n = 0; n < 3; n++) (box.scrollTop = end === 'top' ? 0 : box.scrollHeight, await wait(400))
  const view = box.getBoundingClientRect()
  const inNested = (el) => { for (let p = el.parentElement; p && p !== box; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return true; return false }
  const lines = [...box.querySelectorAll('*')].filter((el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false
    const b = el.getBoundingClientRect()
    if (b.height < 4 || b.bottom < view.top + 2 || b.top > view.bottom - 2) return false
    return getComputedStyle(el).position !== 'fixed' && !inNested(el)
  })
  const tops = () => lines.map((el) => el.getBoundingClientRect().top)
  const first = tops()
  await wait(300)
  const steady = tops().map((t, i) => Math.abs(t - first[i]) < 0.5)
  window.__band = { box, x, y, lines: lines.filter((_, i) => steady[i]), rest: first.filter((_, i) => steady[i]), names: lines.filter((_, i) => steady[i]).map((el) => el.textContent.trim().slice(0, 40)) }
  return window.__band.lines.length
}, end)

// The flick: small pushes every 16 ms past the end while the fingers are on, then off. Every frame until it has sprung
// back, each line's move is noted; the page moved as one when every line moved by the same amount.
const flick = (dy, steps = 24) => h.evaluate(([dy, steps]) => new Promise((done) => {
  const { box, x, y, lines, rest, names } = window.__band
  const target = document.elementFromPoint(x, y) ?? box
  let sent = 0, worst = { spread: 0 }, most = 0
  const was = box.scrollTop
  const push = setInterval(() => {
    if (sent++ >= steps) { clearInterval(push); window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: 'ended' })); return }
    target.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true }))
  }, 16)
  const start = performance.now()
  const frame = () => {
    const moved = lines.map((el, i) => el.getBoundingClientRect().top - rest[i])
    const lo = Math.min(...moved), hi = Math.max(...moved)
    most = Math.max(most, Math.abs(hi), Math.abs(lo))
    if (hi - lo > worst.spread) worst = { spread: hi - lo, still: names[moved.indexOf(lo)], slid: names[moved.indexOf(hi)], at: Math.round(performance.now() - start) }
    if (performance.now() - start < steps * 16 + 900) requestAnimationFrame(frame)
    else done({ most: Math.round(most), spread: Math.round(worst.spread * 10) / 10, worst, drift: Math.round(Math.abs(box.scrollTop - was)) })
  }
  requestAnimationFrame(frame)
}), [dy, steps])

// Home's frames, every 50 ms while it stretches and springs back (at most 30).
const frames = async (name) => {
  if (!SHOTS) return
  for (let n = 0; n < 30; n++) {
    const t = Date.now()
    await h.screenshot({ path: `${SHOTS}/${name}-${String(n).padStart(2, '0')}.png` })
    const left = 50 - (Date.now() - t)
    if (left > 0) await pause(left)
  }
}

const both = async (page, needStretch) => {
  for (const [end, dy] of [['top', -9], ['foot', 9]]) {
    const count = await ready(end)
    if (!count) { console.log(`note  ${page}: no scroller with room at its ${end}`); continue }
    await phase('began')
    const [got] = await Promise.all([flick(dy), page === 'home' ? frames(`home-${end}`) : null])
    console.log(`note  ${page} ${end}: ${count} lines, stretched ${got.most}px, worst spread ${got.spread}px ${JSON.stringify(got.worst)}`)
    if (needStretch) check(`${page}: flicked past its ${end}, it stretches`, got.most >= 8, `${got.most}px`)
    check(`${page}: past its ${end}, every line moves as one, none over another`, got.spread <= 1.5, `${got.spread}px apart, "${got.worst.still}" against "${got.worst.slid}" at ${got.worst.at} ms`)
    // Sprung back, the page rests where it was: a stretch that shrank the box's scroll range left it scrolled off its foot.
    check(`${page}: sprung back past its ${end}, it rests where it was`, got.drift <= 1, `${got.drift}px off`)
    await pause(500)
  }
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // Home, as the owner had it: goals, then the Now cards under them.
  await go('home'); await pause(1500)
  const goals = await h.evaluate(() => !!document.querySelector('[data-strip-goal]'))
  console.log('note  goals on Home:', goals)
  await both('home', true)

  // Every other long page, the same flick.
  for (const page of ['inbox', 'articles', 'day', 'weekpage', 'monthpage', 'alltasks', 'calendar', 'nuggets', 'feed', 'stats', 'settings']) {
    await go(page); await pause(800)
    await both(page, false)
  }
  const note = await electron.evaluate((_, q) => globalThis.qaFeedSql(q), "select id from nuggets where tier = 'article' and binned_at is null order by length(body) desc limit 1")
  if (note?.[0]) { await send('article', note[0].id); await pause(1500); await both('note', false) }

  // Item 34 (the owner, 7 Dec, Settings › Writing in a narrow pane: "i tried scrolling to the bottom, it glitches and
  // snaps up"). An everyday reader scrolls a Settings section from its top to its foot on the trackpad, then flicks once
  // more at the foot, narrow (the sections folded to their tiles) and wide. Read every frame: going down, the page never
  // steps back up, and it rests at its foot. Every section, since the owner's was one of several.
  const sections = await (async () => { await go('settings'); await pause(1000); return h.evaluate(() => [...document.querySelectorAll('[data-section]')].map((one) => one.dataset.section)) })()
  for (const [label, width] of [['narrow', 760], ['wide', 1300]]) {
    await electron.evaluate(({ BrowserWindow }, width) => { const w = BrowserWindow.getAllWindows().find((one) => one.getBounds().width >= 700); w?.setBounds({ ...w.getBounds(), width }) }, width)
    await pause(800)
    for (const section of sections) {
      await h.locator(`[data-section="${section}"]`).first().click(); await pause(900)
      const got = await h.evaluate(() => new Promise((done) => {
        const box = document.querySelector('[data-settings-column]')?.closest('.mf-more')
        if (!box || box.scrollHeight <= box.clientHeight + 40) return done(null)
        const r = box.getBoundingClientRect()
        const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) ?? box
        // Uneven trackpad pushes 16 ms apart (never a whole 100 or 120, which reads as a notched mouse wheel) until the
        // page reaches its foot or has not moved for about 1.5 s, at most 1,500 of them; then a flick's fading pushes there.
        const FLICK = Array.from({ length: 18 }, (_, i) => Math.max(1, 30 - i * 1.6))
        let sent = 0, flicked = 0, idle = 0, last = box.scrollTop, back = { px: 0, at: 0, top: 0 }, prev = box.scrollTop, band = 0, ended = 0
        const start = performance.now()
        const atFoot = () => box.scrollHeight - box.clientHeight - box.scrollTop <= 1
        const push = setInterval(() => {
          idle = Math.abs(box.scrollTop - last) > 0.5 ? 0 : idle + 1
          last = box.scrollTop
          if (sent < 1500 && !atFoot() && idle < 90) return void target.dispatchEvent(new WheelEvent('wheel', { deltaY: 31 + (sent++ % 7), deltaMode: 0, bubbles: true, cancelable: true }))
          if (flicked < FLICK.length) return void target.dispatchEvent(new WheelEvent('wheel', { deltaY: FLICK[flicked++], deltaMode: 0, bubbles: true, cancelable: true }))
          clearInterval(push)
          ended = performance.now()
        }, 16)
        const frame = () => {
          const now = box.scrollTop
          if (prev - now > back.px) back = { px: Math.round((prev - now) * 10) / 10, at: Math.round(performance.now() - start), top: Math.round(now) }
          prev = now
          band = Math.max(band, Math.abs(parseFloat(getComputedStyle(box).getPropertyValue('--mf-band')) || 0))
          if (!ended || performance.now() - ended < 1200) return requestAnimationFrame(frame)
          done({ back, band: Math.round(band), pushes: sent, left: Math.round(box.scrollHeight - box.clientHeight - box.scrollTop), room: box.scrollHeight - box.clientHeight })
        }
        requestAnimationFrame(frame)
      }))
      if (!got) { console.log(`note  settings ${section} (${label}): no room to scroll`); continue }
      console.log(`note  settings ${section} (${label}): ${got.room}px to scroll, stretched ${got.band}px at the foot`)
      check(`Settings › ${section}, ${label}: scrolled down to the foot, it never steps back up`, got.back.px <= 2, JSON.stringify(got.back))
      check(`Settings › ${section}, ${label}: it rests at its foot`, got.left <= 2, `${got.left}px short of ${got.room}, after ${got.pushes} pushes`)
    }
  }
} catch (error) {
  check('the journey ran to the end', false, String(error).slice(0, 300))
} finally {
  const failed = results.filter((one) => !one).length
  console.log(`${results.length - failed} passed, ${failed} failed`)
  await c.close()
  process.exit(failed ? 1 : 0)
}
