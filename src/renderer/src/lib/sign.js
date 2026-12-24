/* eslint-disable */
/**
 * The shop's sign, on the notice of a site kept closed (components/haligtree/desk-card.tsx) and, put into it as it stands here,
 * on the page in the site's place (main/site-block.ts). Plain JavaScript, since that page is read by any browser.
 *
 * A sign on a rope over a pin. Take hold of it and swing it; let go and it swings itself to rest. Pressed, it turns
 * over on its rope, and the twist turns it back. `turn(true)` leaves it on its other side. Nothing runs while it is still.
 *   <div class="sign"><canvas></canvas><div class="swing"><div class="board"><div class="pr">Closed</div><div class="pr">Open</div></div></div></div>
 */
const hang = (el, open = false, still = matchMedia('(prefers-reduced-motion:reduce)').matches) => {
  const swing = el.querySelector('.swing'), board = el.querySelector('.board'), cv = el.querySelector('canvas'), g = cv.getContext('2d')
  const W = el.offsetWidth, H = el.offsetHeight, big = W > 150, top = board.offsetTop, bw = board.offsetWidth
  const pin = { x: W / 2, y: big ? 12 : 6 }, r = big ? 7 : 3.6, rope = big ? 4.4 : 2.3, a = bw / 2 - (big ? 25 : 12), hy = top + (big ? 19 : 8.5), room = big ? 70 : 24, far = 900, most = big ? .62 : .34
  const px = Math.min(3, Math.max(2, devicePixelRatio || 1))
  Object.assign(cv.style, { left: `${-room}px`, top: `${-room}px`, width: `${W + room * 2}px`, height: `${H + room * 2}px` }); cv.width = (W + room * 2) * px; cv.height = (H + room * 2) * px
  swing.style.transformOrigin = `${pin.x}px ${pin.y}px`
  let q = 0, qv = 0, f = open ? Math.PI : 0, fv = 0, rest = f, down = 0, dv = 0, held = null, raf = 0, last = 0
  // A twisted rope: two strands laid round each other, lit from above, its edge in shade.
  const strand = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.atan2(y2 - y1, x2 - x1), w = rope / 2, lay = rope * 1.02
    g.save(); g.translate(x1, y1); g.rotate(n); g.beginPath(); g.rect(0, -w, len, rope); g.clip()
    const c = g.createLinearGradient(0, -w, 0, w); const flip = Math.cos(n) < 0; [[0, '#e6d3a8'], [.35, '#c9b080'], [1, '#6b5635']].forEach(([s, ink]) => c.addColorStop(flip ? 1 - s : s, ink)); g.fillStyle = c; g.fillRect(0, -w, len, rope)
    for (let x = -rope; x < len + rope; x += lay) { g.beginPath(); g.moveTo(x, w); g.bezierCurveTo(x + lay * .45, w * .7, x + lay * .55, -w * .7, x + lay, -w); g.strokeStyle = 'rgba(48,34,16,.72)'; g.lineWidth = rope * .17; g.stroke(); g.beginPath(); g.moveTo(x + lay * .34, w * .6); g.quadraticCurveTo(x + lay * .72, 0, x + lay * 1.16, -w * .7); g.strokeStyle = 'rgba(255,240,205,.34)'; g.lineWidth = rope * .13; g.stroke() }
    g.restore()
  }
  const draw = () => {
    swing.style.transform = `translateY(${down}px) rotate(${q}rad)`; board.style.transform = `perspective(${far}px) rotateY(${f}rad)`
    // The light is above and in front: a face turned away from it darkens, and its shadow on the wall slides as it swings.
    board.style.setProperty('--dim', (1 - Math.abs(Math.cos(f))) * .5); swing.style.setProperty('--sx', `${(-Math.sin(q) * 26).toFixed(1)}px`)
    g.setTransform(px, 0, 0, px, room * px, room * px); g.clearRect(-room, -room, W + room * 2, H + room * 2)
    const at = (side) => { const z = side * a * Math.sin(f) * -1, s = far / (far - z), x = side * a * Math.cos(f) * s, y = hy - pin.y; return [pin.x + x * Math.cos(q) - y * Math.sin(q), pin.y + down + x * Math.sin(q) + y * Math.cos(q)] }
    const ends = [at(-1), at(1)].sort((m, n) => m[0] - n[0]), over = r * .42
    // Its shadow on the wall first, then the rope up over the pin and down the other side.
    g.save(); g.filter = `blur(${big ? 2.4 : 1.2}px)`; g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = rope; g.beginPath(); g.moveTo(ends[0][0] + 2, Math.min(ends[0][1], hy) - 2 + rope); g.lineTo(pin.x + 1, pin.y + rope * 1.4); g.lineTo(ends[1][0] + 2, ends[1][1] - 2 + rope); g.stroke(); g.restore()
    for (const [n, [x, y]] of ends.entries()) { const s = n ? 1 : -1; strand(pin.x + s * over * .2, pin.y - over, x, y) }
    // The knot's end, let into the hole.
    for (const [x, y] of ends) { g.beginPath(); g.ellipse(x, y, rope * .62 * Math.max(.25, Math.abs(Math.cos(f))), rope * .62, 0, 0, 7); g.fillStyle = '#2a2015'; g.fill(); g.beginPath(); g.ellipse(x, y - rope * .3, rope * .5 * Math.max(.25, Math.abs(Math.cos(f))), rope * .42, 0, 0, 7); g.fillStyle = '#a98e5e'; g.fill() }
    // The pin: a domed steel head standing off the wall, over the rope.
    g.save(); g.filter = `blur(${r * .4}px)`; g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.ellipse(pin.x + r * .25, pin.y + r * .75, r * 1.02, r * .95, 0, 0, 7); g.fill(); g.restore()
    const d = g.createRadialGradient(pin.x - r * .34, pin.y - r * .42, r * .06, pin.x, pin.y, r); [[0, '#ffffff'], [.16, '#e9ebee'], [.46, '#a5aab1'], [.78, '#5a5f67'], [.93, '#33373d'], [1, '#6f757d']].forEach((s) => d.addColorStop(...s)); g.fillStyle = d; g.beginPath(); g.arc(pin.x, pin.y, r, 0, 7); g.fill()
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = r * .1; g.beginPath(); g.arc(pin.x, pin.y, r * .84, .5, 2.2); g.stroke()
  }
  const step = (now) => {
    const all = Math.min(.05, (now - (last || now - 16)) / 1000); last = now
    for (let n = 0; n < 5; n++) { const t = all / 5
      if (held?.moved) { const to = Math.max(-most, Math.min(most, held.to)), v = (to - q) * 26; qv += (v - qv) * Math.min(1, t * 60); q += qv * t; down += ((held.pull || 0) - down) * Math.min(1, t * 24); dv = 0 }
      else { qv += (-(big ? 38 : 62) * Math.sin(q) - 1.15 * qv) * t; q += qv * t; dv += (-900 * down - 22 * dv) * t; down += dv * t }
      // Turned over it twists the rope, which turns it back; a swing twists it a little too.
      fv += (-20 * (f - rest) - 2.5 * fv + qv * (held?.moved ? .5 : .16)) * t; f += fv * t }
    draw()
    const done = !held && Math.abs(q) + Math.abs(qv) * .2 < .003 && Math.abs(f - rest) + Math.abs(fv) * .2 < .008 && Math.abs(down) < .05
    if (done || !el.isConnected) { q = qv = fv = dv = down = 0; f = rest; raf = 0; last = 0; if (el.isConnected) draw(); return }
    raf = requestAnimationFrame(step)
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(step) }
  const where = (e) => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left - pin.x, y: e.clientY - b.top - pin.y } }
  board.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); board.setPointerCapture(e.pointerId); const p = where(e); held = { from: Math.atan2(p.x, p.y) + q, y: p.y, to: q, x: e.clientX, top: e.clientY, moved: false }; el.classList.add('held') }
  board.onpointermove = (e) => { if (!held) return; if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.top) < 4) return; held.moved = true; const p = where(e); held.to = held.from - Math.atan2(p.x, Math.max(20, p.y)); held.pull = Math.max(0, Math.min(big ? 5 : 2, (p.y - held.y) * .12)); if (!still) wake() }
  const push = () => { if (still) return; fv += 21; qv += .5; wake() }
  board.onpointerup = () => { if (held && !held.moved) push(); held = null; el.classList.remove('held') }
  board.onpointercancel = board.onlostpointercapture = () => { held = null; el.classList.remove('held') }
  board.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) push() } }
  draw()
  return { turn: (to) => { rest = to ? Math.PI : 0; if (still) { f = rest; draw() } else { qv += .35; wake() } }, nudge: () => { if (!still) { qv += big ? 1.1 : 1; wake() } } }
}
export { hang }
