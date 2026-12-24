import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

import { still } from '@/lib/motion'
import { dayjs } from '../../../../main/dates'

/**
 * The black desk calendar on two steel rings (the owner's picture, 23 Dec), made as a thing: card with a grain, figures
 * printed on it with lines pressed round them, a stack behind, real rings, one lamp. Its pages go over the rings in one
 * move, eased in and out, and stop at the last day. Read by ring-calendar.tsx only when one is to be shown.
 */

/** The figures, drawn as one thick line each in a box 100 by 200. */
const LINE: Record<string, string> = {
  0: 'M19 70a31 51 0 0 1 62 0v60a31 51 0 0 1-62 0Z', 1: 'M8 19H70V200', 2: 'M19 78V68a31 49 0 0 1 62 0C81 108 30 126 21 181H100', 3: 'M19 66V62a31 43 0 0 1 62 0c0 22-13 35-36 35c23 0 36 17 36 41a31 43 0 0 1-62 0V134',
  5: 'M92 19H28L24 97C31 86 40 81 50 81c20 0 31 18 31 49c0 33-12 51-31 51c-18 0-31-13-31-37', 6: 'M80 60V58a30 39 0 0 0-61 6V130a31 51 0 0 0 62 0a31 46 0 0 0-62 0', 7: 'M2 19H76L38 200', 8: 'M50 19a28 38 0 1 1 0 76a28 38 0 1 1 0-76ZM50 95a31 43 0 1 1 0 86a31 43 0 1 1 0-86Z', 9: 'M20 140V142a30 39 0 0 0 61-6V70a31 51 0 0 0-62 0a31 46 0 0 0 62 0'
}
const FOUR = 'M62 0H104V126H124V164H104V200H66V164H0V130ZM66 126V62L36 126Z'
const WIDE: Record<string, number> = { 1: 90, 4: 124 }
const PX = 1024, HOLE = { x: 0.215, y: 0.444, r: 0.019 }, RING = 0.098, DEEP = 0.1, /** How many pages' worth of the run one page takes to go over. */ OVER = 2.2, BLACK = '#222223', LINES = '#39393b', INK = '#dddcd6'

/** Up to eight pages from the first day to the last: a day at a time at first, then more and more of them at once. */
const pagesOf = (from: string, to: string): string[] => {
  const far = Math.max(1, dayjs(to).diff(dayjs(from), 'day')), many = Math.min(7, far)
  return Array.from({ length: many + 1 }, (_, i) => dayjs(from).add(Math.round(far * (i / many) ** (far > many ? 1.7 : 1)), 'day').format('YYYY-MM-DD')).filter((day, i, all) => day !== all[i - 1])
}
/** Chance that comes out the same every time. */
const dice = (seed: number) => (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const board = (paint: (c: CanvasRenderingContext2D) => void, size = PX): HTMLCanvasElement => { const el = Object.assign(document.createElement('canvas'), { width: size, height: size }), c = el.getContext('2d')!; paint(c); return el }
/** The card's own tooth, as heights round the middle grey: grains three or four points wide, and longer fibres. */
const tooth = (): HTMLCanvasElement => board((c) => {
  const roll = dice(77), specks = board((d) => { const all = d.createImageData(340, 340); for (let i = 0; i < all.data.length; i += 4) { const v = 128 + (roll() + roll() + roll() - 1.5) * 118; all.data[i] = all.data[i + 1] = all.data[i + 2] = v; all.data[i + 3] = 255 } d.putImageData(all, 0, 0) }, 340)
  c.imageSmoothingQuality = 'high'; c.drawImage(specks, 0, 0, PX, PX); c.globalAlpha = 0.42; c.translate(PX, PX); c.rotate(Math.PI); c.drawImage(specks, 0, 0, PX * 1.9, PX * 1.9); c.resetTransform(); c.globalAlpha = 1
  for (let i = 0; i < 1500; i++) { const x = roll() * PX, y = roll() * PX, a = roll() * 7, l = 14 + roll() * 34; c.strokeStyle = `rgb(${roll() > 0.45 ? '225 225 225' : '40 40 40'}/${0.12 + roll() * 0.24})`; c.lineWidth = 1.6 + roll() * 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 5, y + Math.sin(a) * l * 0.5 - 5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke() }
})
const figuresOn = (c: CanvasRenderingContext2D, day: string, draw: (one: string, path: Path2D) => void): void => {
  const all = [...String(dayjs(day).date())], wide = all.map((one) => WIDE[one] ?? 100), gap = 14, whole = wide.reduce((a, b) => a + b, 0) + gap * (all.length - 1), size = Math.min(1, 262 / whole)
  c.save(); c.scale(PX / 320, PX / 320); c.translate((320 - whole * size) / 2, 152 - 100 * size); c.scale(size, size)
  let x = 0; all.forEach((one, i) => { c.save(); c.translate(x, 0); draw(one, new Path2D(one === '4' ? FOUR : LINE[one])); c.restore(); x += wide[i] + gap }); c.restore()
}
/** Hair lines round each figure, one outside the other: a layer for each figure, laid over one another. */
let sheet: HTMLCanvasElement | null = null
const rippled = (c: CanvasRenderingContext2D, day: string, ink: string, strong: number): void => figuresOn(c, day, (one, path) => {
  const r = (sheet ??= board(() => undefined)).getContext('2d')!, four = one === '4'; r.resetTransform(); r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, PX, PX); r.setTransform(c.getTransform())
  for (let w = 214; w > 46; w -= 10.5) { r.lineWidth = four ? w - 38 : w; r.strokeStyle = r.fillStyle = ink; r.globalCompositeOperation = 'source-over'; r.stroke(path); if (four) r.fill(path); r.lineWidth -= 1.5; r.globalCompositeOperation = 'destination-out'; r.stroke(path); if (four) r.fill(path) }
  c.save(); c.resetTransform(); c.globalAlpha = strong; c.drawImage(sheet, 0, 0); c.restore()
})
const inked = (c: CanvasRenderingContext2D, day: string): void => figuresOn(c, day, (one, path) => (one === '4' ? c.fill(path, 'evenodd') : c.stroke(path)))
const printed = (day: string, written: string | null, grain: HTMLCanvasElement): HTMLCanvasElement => board((c) => {
  c.fillStyle = BLACK; c.fillRect(0, 0, PX, PX); rippled(c, day, LINES, 1); c.fillStyle = c.strokeStyle = INK; c.lineWidth = 38; inked(c, day)
  const say = (words: string, x: number, y: number, size: number, weight: number, right = false): void => { c.font = `${weight} ${size}px ui-monospace, "SF Mono", Menlo, monospace`; c.textAlign = right ? 'right' : 'left'; c.fillText(words, x, y) }, at = dayjs(day)
  say(at.format('dddd').toUpperCase(), 62, 906, 62, 600); say(at.format('MMMM YYYY').toUpperCase(), 62, 960, 40, 500)
  if (written) (say('FROM YOU', PX - 62, 906, 40, 600, true), say(`WRITTEN ${dayjs(written).format('D MMM').toUpperCase()}`, PX - 62, 958, 28, 500, true))
  c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.34; c.drawImage(grain, 0, 0)
})
/** Heights: the tooth, the hair lines pressed in, the ink standing a little proud and a little smoother. */
const pressed = (day: string, grain: HTMLCanvasElement): HTMLCanvasElement => board((c) => { c.drawImage(grain, 0, 0); rippled(c, day, '#000', 0.26); c.globalAlpha = 0.3; c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 38; inked(c, day) })
const outline = (c: { roundRect: CanvasRenderingContext2D['roundRect'] }): void => c.roundRect(2, 2, PX - 4, PX - 4, 30)
/** Which part of the square is card: round corners and the two holes. */
const cutOut = (): HTMLCanvasElement => board((c) => { c.fillStyle = '#000'; c.fillRect(0, 0, PX, PX); c.fillStyle = '#fff'; c.beginPath(); outline(c); c.fill(); c.fillStyle = '#000'; for (const x of [-HOLE.x, HOLE.x]) { c.beginPath(); c.arc((x + 0.5) * PX, (0.5 - HOLE.y) * PX, HOLE.r * PX, 0, 7); c.fill() } })
const slab = (thick: number): THREE.ExtrudeGeometry => {
  const s = new THREE.Shape(), a = 0.498, r = 0.03
  s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a)
  for (const x of [-HOLE.x, HOLE.x]) s.holes.push(new THREE.Path().absarc(x, HOLE.y, HOLE.r, 0, Math.PI * 2, true))
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.0014, bevelThickness: 0.0014, bevelSegments: 2, curveSegments: 14 })
}
const smooth = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
/** A page going over: picked up by its foot, it curls up and over the rings and comes down behind. */
const bend = (geo: THREE.PlaneGeometry, p: number, z: number): void => {
  const at = geo.attributes.position as THREE.BufferAttribute, rows = geo.parameters.heightSegments, cols = geo.parameters.widthSegments + 1, step = 1 / rows, most = 5.9, late = 0.95
  let y = 0.5, d = 0; const from = 0.5 - HOLE.y, points: [number, number][] = []
  const lean = (s: number): number => most * smooth(p * (1 + late) - late * (1 - s))
  const first = lean(0); y = HOLE.y + from * Math.cos(first); d = -from * Math.sin(first)
  for (let r = 0; r <= rows; r++) { points.push([y, d]); const a = lean(Math.max(0, (r + 0.5) * step - from)); y -= Math.cos(a) * step; d += Math.sin(a) * step }
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) at.setXYZ(r * cols + c, (c / (cols - 1) - 0.5) * 0.998, points[r][0], z + points[r][1])
  at.needsUpdate = true; geo.computeVertexNormals()
}

export type Desk = {
  /** Stood in `el`, at its last day; with `turning` seconds, its pages go over from the first to the last once `at` (a moment of performance.now) comes. */
  start: (el: HTMLElement, turning: number, at: number) => { stop: () => void; turn: (seconds: number) => void; /** Reached by a key: it turns to face you, as under the pointer. */ face: (on: boolean) => void }
  close: () => void
}
/** The calendar itself, made once for its days and kept: drawing its pages takes a moment, so it is done while the note is being written, a page at a time, never as it is sent. */
export const deskOf = (from: string, to: string, written: string | null): Desk => {
  const pages = pagesOf(from, to), many = pages.length - 1
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }); gl.setPixelRatio(Math.min(2.5, devicePixelRatio * 1.25)); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NeutralToneMapping
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(13, 1, 0.1, 20), thing = new THREE.Group(), room = new THREE.PMREMGenerator(gl); eye.position.set(0, 0.17, 6.35); eye.lookAt(0, 0.17, 0)
  scene.environment = room.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.42; scene.add(thing)
  // One lamp, up on the left and close to the card's own plane, so its grain and its edges catch it.
  const lamp = new THREE.DirectionalLight('#fffaf2', 4.4); lamp.position.set(-2.5, 2.5, 2.1); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 7; lamp.shadow.bias = -0.0009; lamp.shadow.normalBias = 0.004; Object.assign(lamp.shadow.camera, { left: -0.95, right: 0.95, top: 1.1, bottom: -0.9, near: 1, far: 7 }); scene.add(lamp)
  const grain = tooth(), sharp = gl.capabilities.getMaxAnisotropy(), pic = (canvas: HTMLCanvasElement, colour = false): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(canvas); t.anisotropy = sharp; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t }
  const cut = pic(cutOut()), rough = pic(grain); rough.wrapS = rough.wrapT = THREE.RepeatWrapping
  // The stack behind the page on top, back to front, none quite square to the next.
  const roll = dice(9), stack: [string, number][] = [['#1a1a1b', 0.02], ['#7d7c78', 0.008], ['#e6e4dc', 0.013], ['#bdbbb4', 0.006], ['#efede6', 0.013], ['#a3a19b', 0.005], ['#e2e0d8', 0.012]]; let z = -DEEP
  for (const [colour, thick] of stack) { const one = new THREE.Mesh(slab(thick), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95 })); one.position.set((roll() - 0.4) * 0.008, (roll() - 0.3) * 0.009, z); one.rotation.z = (roll() - 0.5) * 0.007; one.castShadow = one.receiveShadow = true; thing.add(one); z += thick + 0.0036 }
  const card = new THREE.Mesh(slab(0.006), new THREE.MeshStandardMaterial({ color: '#1d1d1e', roughness: 0.9 })); card.position.z = z; card.castShadow = card.receiveShadow = true; thing.add(card); z += 0.0092
  const leaves = pages.map((day, i) => {
    const face = new THREE.MeshStandardMaterial({ color: '#fff', bumpScale: 0.95, alphaMap: cut, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.8 }), back = new THREE.MeshStandardMaterial({ color: '#d6d4cc', bumpMap: rough, bumpScale: 0.9, alphaMap: cut, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.95, side: THREE.BackSide })
    const geo = new THREE.PlaneGeometry(0.998, 1, 1, 56), one = new THREE.Group(); for (const side of [new THREE.Mesh(geo, face), new THREE.Mesh(geo, back)]) (side.castShadow = side.receiveShadow = true, one.add(side))
    const at = z + (many - i) * 0.0012; bend(geo, 0, at); thing.add(one)
    const paint = (): void => { if (!face.map) (face.map = pic(printed(day, written, grain), true), face.bumpMap = pic(pressed(day, grain)), gl.initTexture(face.map), gl.initTexture(face.bumpMap)) }
    return { one, geo, at, p: 0, paint }
  })
  const steel = new THREE.MeshStandardMaterial({ color: '#dadde1', metalness: 1, roughness: 0.16, envMapIntensity: 2.6 })
  for (const [x, turn] of [[-HOLE.x, 0.98], [HOLE.x, 0.86]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.0095, 24, 96), steel); const deep = 0.042, down = Math.asin(deep / (RING * Math.sin(turn))); ring.position.set(x + deep / Math.tan(turn), HOLE.y + RING * Math.cos(down), z - deep); ring.rotation.y = turn; ring.castShadow = true; thing.add(ring) }
  thing.rotation.set(0.13, -0.25, 0)
  const draw = (): void => gl.render(scene, eye)
  // The pages still to be drawn, one whenever nothing else is going on; the last one, which stays, first. Then one look at it all out of sight, so the first one in sight costs nothing.
  const owed = [...[leaves[many], ...leaves.slice(0, many)].map((leaf) => leaf.paint), draw]; let idle = requestIdleCallback(function next() { owed.shift()?.(); if (owed.length) idle = requestIdleCallback(next, { timeout: 400 }) }, { timeout: 400 })
  const ready = (): void => { cancelIdleCallback(idle); while (owed.length) owed.shift()!() }
  const start: Desk['start'] = (el, turning, begun) => {
    // The whole run is one move that starts and ends at rest, quickest half way; each page is a stretch of it, the next one lifting before the last has come down.
    const way = many - 1 + OVER
    let frame = 0, over = !turning, takes = turning, t0 = begun
    // Under the pointer it turns to face it, as a thing in your hand would, its top page's foot coming up a little; let go, it stands as it stood.
    const REST = [0.13, -0.25, 0], TURN = [0.17, 0.34, 1], now = [0, 0, 0], speed = [0, 0, 0], want = [0, 0, 0], lively = !still(); let last = 0
    const turn = (time: number): boolean => {
      const dt = Math.min(0.034, (time - last) / 1000 || 0.016); last = time; let busy = false
      now.forEach((_, i) => { const f = want[i] - now[i]; speed[i] += (90 * f - 19 * speed[i]) * dt; now[i] += speed[i] * dt; if (Math.abs(f) > 0.0008 || Math.abs(speed[i]) > 0.002) busy = true; else (now[i] = want[i], speed[i] = 0) })
      thing.rotation.set(REST[0] + now[0] * TURN[0], REST[1] + now[1] * TURN[1], 0); if (over) bend(leaves[many].geo, now[2] * 0.055, leaves[many].at); return busy
    }
    const go = (): void => { if (!frame) (last = performance.now(), frame = requestAnimationFrame(tick)) }
    const hover = (e: PointerEvent): void => { const r = el.getBoundingClientRect(); Object.assign(want, e.type === 'pointerleave' ? [0, 0, 0] : [((e.clientY - r.y) / r.height) * 2 - 1, ((e.clientX - r.x) / r.width) * 2 - 1, 1]); go() }
    if (lively) { el.addEventListener('pointermove', hover); el.addEventListener('pointerleave', hover) }
    thing.rotation.set(REST[0], REST[1], 0)
    // Standing still it shows its last page alone: the others go on being drawn as there is time for them.
    if (turning) ready()
    else leaves[many].paint()
    const lay = (): void => { leaves.forEach((leaf, i) => { leaf.p = over && i < many ? 1 : 0; bend(leaf.geo, 0, leaf.at); leaf.one.visible = over ? i === many : i < 2 }); el.dataset.calendar = pages[over ? many : 0] }
    lay()
    // Its clock says when the last page is over, never that page's own share of the run: over seven pages that came to 0.9999999999999996, so the calendar never stood, was drawn again at every frame, and a press did nothing.
    const tick = (time: number): void => {
      const t = Math.max(0, Math.min(1, (time - t0) / 1000 / takes)), far = way * (0.5 - 0.5 * Math.cos(Math.PI * t))
      if (!over) { let top = 0; leaves.forEach((leaf, i) => { if (i === many) return; const p = t === 1 ? 1 : Math.max(0, Math.min(1, (far - i) / OVER)); if (p !== leaf.p) (bend(leaf.geo, p, leaf.at), leaf.p = p); if (p > 0) top = i + 1 }); leaves.forEach((leaf, i) => (leaf.one.visible = leaf.p < 1 && i <= top + 1)); el.dataset.calendar = pages[top]; over = t === 1 }
      const busy = turn(time); draw(); frame = over && !busy ? 0 : requestAnimationFrame(tick)
    }
    const seen = new ResizeObserver(() => { const { clientWidth: w, clientHeight: h } = el; if (!w || !h) return; gl.setSize(w, h, false); eye.aspect = w / h; eye.updateProjectionMatrix(); draw() })
    el.append(gl.domElement); seen.observe(el); if (!over) frame = requestAnimationFrame(tick)
    return {
      stop: () => { cancelAnimationFrame(frame); seen.disconnect(); el.removeEventListener('pointermove', hover); el.removeEventListener('pointerleave', hover); if (gl.domElement.parentElement === el) gl.domElement.remove() },
      // Turned again from its first day; a press while it is still turning changes nothing.
      turn: (seconds) => { if (!over) return; ready(); over = false; takes = seconds; t0 = performance.now(); lay(); go() },
      face: (on) => { Object.assign(want, on ? [-0.5, 0.75, 1] : [0, 0, 0]); go() }
    }
  }
  const close = (): void => { cancelIdleCallback(idle); scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const one of [m.material].flat()) if (one) { const { map, bumpMap } = one as THREE.MeshStandardMaterial; map?.dispose(); bumpMap?.dispose(); one.dispose() } }); room.dispose(); gl.dispose(); gl.forceContextLoss(); gl.domElement.remove() }
  return { start, close }
}
