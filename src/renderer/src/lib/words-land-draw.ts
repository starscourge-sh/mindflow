import { clamp, ground, lerp, lineStep, linePhase, soft, triangles, type Land } from './words-land'
import { landFor } from './words-land-start'
import { watchInView } from './in-view'
import { isKey } from './keys'
import { still } from './motion'
import { mix, type Rgb } from './worn'

/**
 * Paints the land of the words used most (words-land.ts), by the graphics chip: thin lines round each hill, as on a map.
 * Turned by dragging; a hill pressed comes close. It draws only while something moves.
 */
const MANY = 12
const TALL = 1.08
const FAR = 7.4
const REST = { yaw: 0, pitch: 0.6 }

const VERTEX = `#version 300 es
in vec3 p; uniform mat4 M; uniform float grow, tall; uniform vec4 hill[${MANY}]; uniform vec2 lead; out float h, deep, lit, own;
void main() {
  float up = 0.; lit = 0.; h = p.y * grow;
  for (int i = 0; i < ${MANY}; i++) { float d = distance(p.xz, hill[i].xy); lit = max(lit, hill[i].z * (1. - smoothstep(.2, 1.02, d))); up += hill[i].z * exp(-d * d / .16); }
  own = 1. - smoothstep(.32, .9, distance(p.xz, lead)); gl_Position = M * vec4(p.x, h * tall + up * .055, p.z, 1.); deep = gl_Position.w;
}`
const FRAGMENT = `#version 300 es
precision highp float; in float h, deep, lit, own; out vec4 ink; uniform float lines, dpr, beatAt, beat, haze, phase; uniform vec2 reach; uniform vec4 word[${MANY}]; uniform float said[${MANY}]; uniform vec3 line, first, bright;
void main() {
  float v = h * lines + phase, w = max(fwidth(v), 1e-5), k = floor(v + .5), off = abs(v - k) / w, back = smoothstep(reach.x, reach.y, deep), heavy = (mod(k, 5.) < .5 && k > .5) ? 1. : 0.;
  float wide = dpr * mix(mix(.62, .4, back), mix(1.05, .7, back), heavy) * (1. + .22 * lit), edge = dpr * mix(.42, .75, back), on = k < .5 ? 0. : 1. - smoothstep(wide - edge, wide + edge, off);
  on = mix(on, min(1., 2. * wide * w), smoothstep(.22, .5, w));
  float hot = lit + beat * lit * exp(-pow((h - beatAt) / .07, 2.)), up = smoothstep(0., .8, h), strong = mix(mix(.42, 1., up), 1., heavy * .5) * mix(1., .34, back);
  vec3 c = mix(line, first, own); c = mix(c, bright, clamp(.26 * up * (1. - back) + .66 * hot, 0., 1.)); strong = mix(strong, 1., clamp(hot, 0., 1.) * .85);
  // The lines break where a name stands, as they do on a printed map.
  float gap = 0.; for (int i = 0; i < ${MANY}; i++) gap = max(gap, said[i] * (1. - smoothstep(0., 7. * dpr, length(max(abs(gl_FragCoord.xy - word[i].xy) - word[i].zw, 0.))))); strong *= 1. - .86 * gap;
  float glow = k < .5 ? 0. : exp(-off * off / (26. * dpr * dpr)) * (.07 * up * (1. - back) + .42 * clamp(hot, 0., 1.5)) * haze * (1. - gap);
  // Bare ground is left clear, so that the paper of the box shows through; it still hides what stands behind it.
  float tint = .055 * up * (1. - back) + .07 * lit * up; ink = vec4(mix(line, first, own) * tint, tint); ink = mix(ink, vec4(mix(line, first, own), 1.), glow); ink = mix(ink, vec4(c, 1.), on * strong);
}`

/** One canvas for the whole app, moved to wherever the land stands now: a browser only allows a few. */
type Pen = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; prog: WebGLProgram; at: (name: string) => WebGLUniformLocation | null; linked: () => boolean; many: number }
let pen: Pen | null = null
let gone: (() => void) | null = null
function start(): Pen | null {
  if (pen) return pen
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: document.documentElement.hasAttribute('data-print') })
  if (!gl) return null
  canvas.setAttribute('aria-hidden', 'true')
  // Made off the page's own thread where the browser can: asked for its result at once, it would hold the page until it had one.
  const later = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  const prog = gl.createProgram()!
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const one = gl.createShader(kind)!
    gl.shaderSource(one, text)
    gl.compileShader(one)
    gl.attachShader(prog, one)
  }
  gl.bindAttribLocation(prog, 0, 'p')
  gl.linkProgram(prog)
  const order = triangles()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  const spots = new Map<string, WebGLUniformLocation | null>()
  let used = false
  pen = {
    canvas, gl, prog, many: order.length,
    at: (name) => (spots.has(name) || spots.set(name, gl.getUniformLocation(prog, name)), spots.get(name)!),
    linked: () => used || ((!later || !!gl.getProgramParameter(prog, later.COMPLETION_STATUS_KHR)) && (gl.useProgram(prog), (used = true)))
  }
  // Without its chip the land goes and the list stays: never an empty box.
  canvas.addEventListener('webglcontextlost', () => ((pen = null), gone?.()))
  return pen
}

export type Box = [left: number, top: number, right: number, bottom: number]
/** `top`: where the chosen hill's summit will be once everything rests. */
export type LandView = { moved: boolean; close: boolean; top: [number, number] | null; W: number; H: number }
export type LandLook = { line: Rgb; first: Rgb; bright: Rgb; /** Only the tallest hill wears `first`. */ alone: boolean; haze: number }
export type WordsLand = { wear: (look: LandLook) => void; home: () => void; point: (at: number) => void; fly: (at: number) => void; stop: () => void }

/** Null where there is no graphics chip to draw it. `labels`: each word's name, laid over its summit; `taken`: what else stands on the stage, which names step round. */
export function wordsLand(stage: HTMLElement, { tall, ties, labels, onPick, onView, taken, onGone }: {
  tall: number[]; ties: number[][]; labels: HTMLElement[]
  onPick: (at: number, held: boolean) => void; onView: (view: LandView) => void; taken: () => Box[]; onGone: () => void
}): WordsLand | null {
  const mine = start()
  if (!mine) return null
  const { canvas, gl, at: slot, many } = mine
  gone = onGone
  stage.prepend(canvas)
  const heard = new AbortController()
  const { signal } = heard
  const most = Math.max(...tall)
  const step = lineStep(most)
  const phase = linePhase(tall, step)
  const names = labels.map((el) => ({ el, a: 0, ox: 0, oy: 0, pick: 0, w: 0, h: 0, at: [0, 0, 0] }))
  const HOME = { ...REST, zoom: 1, x: 0, y: 0.3, z: 0, off: 1, grow: 1 }
  type Eye = typeof HOME
  const view: Eye = { ...HOME, grow: 0 }
  const goal: Eye = { ...view }
  const speed = Object.fromEntries(Object.keys(view).map((key) => [key, 0])) as Eye
  const each = Object.keys(view) as (keyof Eye)[]
  const lit = tall.map(() => 0)
  let [W, H] = [0, 0]
  let small: boolean | null = null
  let land: Land | null = null
  let [ready, seen, stopped] = [false, false, false]
  let look: LandLook | null = null
  let wearing: { from: LandLook; to: LandLook; at: number } | null = null
  let [on, held] = [-1, -1]
  let drag: { x: number; y: number; sx: number; sy: number; moved: boolean; t: number; v: number; slid?: [number, number] } | null = null
  let spin = 0
  let beat = { i: -1, t: 1 }
  let fit = 1
  let shift = [0, 0]

  // --- from the land to the stage
  let eye = { s: 0, c: 1, sp: 0, cp: 1 }
  let [F, mx, my] = [1, 0, 0]
  const at = (x: number, y: number, z: number): [number, number, number] => {
    const [dx, dy, dz] = [x - view.x, y - view.y, z - view.z]
    const [across, near] = [dx * eye.c + dz * eye.s, -dx * eye.s + dz * eye.c]
    const w = Math.max(0.4, FAR - near * eye.cp - dy * eye.sp)
    return [mx + (across * F) / w, my - ((dy * eye.cp - near * eye.sp) * F) / w, w]
  }
  const aim = (): void => {
    eye = { s: Math.sin(view.yaw), c: Math.cos(view.yaw), sp: Math.sin(view.pitch), cp: Math.cos(view.pitch) }
    F = fit * view.zoom * FAR
    mx = W / 2 + shift[0] * view.off * view.zoom
    my = H / 2 + shift[1] * view.off * view.zoom
  }
  const peak = (i: number, lift = lit[i]): [number, number, number] => at(land!.hills[i][0], land!.hills[i][2] * view.grow * TALL + lift * 0.055, land!.hills[i][1])
  /** As large as it can be with every hill's foot and every name inside the box, however it is turned. */
  const measure = (): void => {
    const keep = { ...view }
    Object.assign(view, HOME, { yaw: keep.yaw, pitch: keep.pitch })
    fit = 1
    shift = [0, 0]
    aim()
    const all = land!.hills.flatMap(([x, z, h], i): [number, number, number, number][] => {
      const [top, left, right, front] = [at(x, h * TALL, z), at(x - 0.5, 0, z), at(x + 0.5, 0, z), at(x, 0, z + 0.42)]
      return [[top[0], top[1], names[i].w, names[i].h + 10], [left[0], left[1], 0, 0], [right[0], right[1], 0, 0], [front[0], front[1], 0, 0]]
    })
    const need = (k: number): Box => all.reduce<Box>(([l, t, r, b], [x, y, w, h]) => {
      const [px, py] = [(x - mx) * k, (y - my) * k]
      return [Math.min(l, px - w / 2), Math.min(t, py - h), Math.max(r, px + w / 2), Math.max(b, py)]
    }, [1e9, 1e9, -1e9, -1e9])
    let [low, high] = [1, 2000]
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2
      const [l, t, r, b] = need(middle)
      if (r - l < W - 20 && b - t < H - 22) low = middle
      else high = middle
    }
    const [l, t, r, b] = need(low)
    fit = low
    shift = [-(l + r) / 2, -(t + b) / 2 + 2]
    Object.assign(view, keep)
  }
  const lay = (): void => { if (land && W) measure(); aim() }
  const near = (): boolean => goal.zoom > 1.02
  const chosen = (): number => (held >= 0 ? held : on)

  const build = (): void => {
    small = W < 480
    HOME.pitch = small ? 0.7 : REST.pitch
    if (!near()) goal.pitch = view.pitch = HOME.pitch
    ready = false
    const ask = { tall, ties, small, step, phase }
    void landFor(ask).then(({ spots, points }) => {
      if (stopped || pen !== mine || ask.small !== small) return
      land = ground(ask, spots)
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
      ready = true
      if (seen) goal.grow = 1
      if (still()) view.grow = goal.grow
      go()
    }, onGone)
  }

  /** Whether another hill stands between a summit and you. */
  const hidden = (i: number): boolean => {
    const [x, z, h] = land!.hills[i]
    const y = h * TALL + 0.03
    const [ex, ey, ez] = [view.x - eye.s * eye.cp * FAR, view.y + eye.sp * FAR, view.z + eye.c * eye.cp * FAR]
    const long = Math.hypot(ex - x, ez - z)
    for (let r = 0.3; r < 2.6; r += 0.16) {
      const k = r / long
      if (land!.at(x + (ex - x) * k, z + (ez - z) * k) * TALL > y + (ey - y) * k) return true
    }
    return false
  }
  const PLACES = [[0, 0], [0, -17], [0.5, 13], [-0.5, 13], [0, -34]]
  /** Each name stands over its summit. Where two would meet, the word written less steps aside, or fades until there is room. */
  const label = (dt: number): boolean => {
    const quick = still() ? 1 : 1 - Math.exp(-11 * dt)
    const mark = chosen()
    const full = taken()
    let busy = false
    for (const i of [...names.keys()].sort((a, b) => Number(b === mark) - Number(a === mark) || tall[b] - tall[a])) {
      const one = names[i]
      const [px, py] = peak(i)
      const clear = (k: number, room: number): Box | null => {
        const l = clamp(px + PLACES[k][0] * (one.w + 22) - one.w / 2, 5, W - one.w - 5)
        const t = py + PLACES[k][1] - one.h - 9
        return t >= 3 && t + one.h < H - 2 && !full.some((r) => l < r[2] + 5 + room && l + one.w > r[0] - 5 - room && t < r[3] + 1 + room && t + one.h > r[1] - 1 - room) ? [l, t, l + one.w, t + one.h] : null
      }
      let box: Box | null = null
      if (px > -4 && px < W + 4 && py > 8 && py < H + 4 && view.grow > 0.72 && (i === mark || !hidden(i))) for (let k = 0; k < PLACES.length && !box; k++) {
        box = clear(k, k < one.pick && one.a > 0.03 ? 5 : 0)
        if (!box) continue
        if (one.a < 0.03) [one.ox, one.oy] = [PLACES[k][0] * (one.w + 22), PLACES[k][1]]
        one.pick = k
      }
      if (box) full.push(box)
      const want = { a: box ? 1 : 0, ox: PLACES[one.pick][0] * (one.w + 22), oy: PLACES[one.pick][1] }
      for (const key of ['a', 'ox', 'oy'] as const) {
        const f = want[key] - one[key]
        if (Math.abs(f) < 0.01) one[key] = want[key]
        else { one[key] += f * quick; busy = true }
      }
      const [left, top] = [clamp(px + one.ox - one.w / 2, 5, W - one.w - 5), py + one.oy - one.h - 9]
      one.at = [left, top, one.a * soft(0, 11, top) * soft(0, 11, H - top - one.h) * soft(-10, 10, px) * soft(-10, 10, W - px)]
      one.el.style.opacity = one.at[2].toFixed(3)
      one.el.style.transform = `translate(${left.toFixed(2)}px,${top.toFixed(2)}px)`
      one.el.toggleAttribute('data-on', i === mark)
    }
    return busy
  }
  /** Where a summit will be once everything has come to rest: the card goes straight there. */
  const rests = (i: number): [number, number] => {
    const now = { ...view }
    Object.assign(view, goal)
    lay()
    const [x, y] = peak(i, 1)
    Object.assign(view, now)
    lay()
    return [x, y]
  }
  const draw = (dt = 0): boolean => {
    if (!W || !look || !ready || !land || pen !== mine) return false
    if (!mine.linked()) return true
    lay()
    const mark = chosen()
    onView({ moved: Math.abs(goal.yaw - REST.yaw) > 0.02 || Math.abs(goal.pitch - HOME.pitch) > 0.02 || Math.abs(goal.zoom - 1) > 0.02, close: near(), top: mark >= 0 ? rests(mark) : null, W, H })
    const busy = label(dt)
    const k = canvas.width / W
    const [room, said, tops] = [new Float32Array(MANY * 4), new Float32Array(MANY), new Float32Array(MANY * 4)]
    names.forEach((one, i) => {
      room.set([(one.at[0] + one.w / 2) * k, canvas.height - (one.at[1] + one.h / 2) * k, (one.w / 2 - 2) * k, (one.h / 2 - 4) * k], i * 4)
      said[i] = one.at[2]
    })
    for (let i = 0; i < MANY; i++) tops.set(i < tall.length ? [land.hills[i][0], land.hills[i][1], lit[i], 0] : [99, 99, 0, 0], i * 4)
    const turned = (x: number, y: number, z: number): [number, number, number] => { const deep = -x * eye.s + z * eye.c; return [x * eye.c + z * eye.s, y * eye.cp - deep * eye.sp, -deep * eye.cp - y * eye.sp] }
    const put = ([x, y, w]: [number, number, number], last = false): number[] => [((2 * mx) / W - 1) * w + ((2 * F) / W) * x, (1 - (2 * my) / H) * w + ((2 * F) / H) * y, 1.12 * w - (last ? 2.2 : 0), w]
    const [vx, vy, vw] = turned(-view.x, -view.y, -view.z)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(slot('M'), false, [...put(turned(1, 0, 0)), ...put(turned(0, 1, 0)), ...put(turned(0, 0, 1)), ...put([vx, vy, vw + FAR], true)])
    gl.uniform4fv(slot('hill'), tops)
    gl.uniform4fv(slot('word'), room)
    gl.uniform1fv(slot('said'), said)
    for (const [name, n] of Object.entries({ grow: view.grow, tall: TALL, lines: most / step, haze: look.haze, phase, dpr: k, beatAt: beat.i < 0 ? 0 : land.hills[beat.i][2] * (1 - beat.t), beat: beat.i < 0 ? 0 : 1.5 * (1 - beat.t) })) gl.uniform1f(slot(name), n)
    gl.uniform2f(slot('reach'), FAR - 1.6, FAR + 2.1)
    const lead = land.hills[tall.indexOf(most)]
    gl.uniform2fv(slot('lead'), look.alone ? [lead[0], lead[1]] : [99, 99])
    for (const name of ['line', 'first', 'bright'] as const) gl.uniform3fv(slot(name), look[name].map((x) => x / 255))
    gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, 0)
    return busy
  }

  // --- what moves it
  let frame = 0
  let last = 0
  const tick = (now: number): void => {
    frame = 0
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016)
    last = now
    let busy = !!drag?.moved
    if (!drag && Math.abs(spin) > 0.02) {
      goal.yaw = view.yaw = clamp(goal.yaw + spin * dt, -0.8, 0.8)
      spin *= Math.exp(-4.5 * dt)
      busy = true
    }
    for (const key of each) {
      const f = goal[key] - view[key]
      if (still()) { view[key] = goal[key]; speed[key] = 0; continue }
      const w = key === 'grow' ? 4.6 : 8.5
      speed[key] += (w * w * f - 2 * w * speed[key]) * dt
      view[key] += speed[key] * dt
      if (Math.abs(f) > 0.0006 || Math.abs(speed[key]) > 0.002) busy = true
      else { view[key] = goal[key]; speed[key] = 0 }
    }
    lit.forEach((n, i) => {
      const f = (i === held || i === on ? 1 : 0) - n
      if (still() || Math.abs(f) < 0.004) lit[i] = n + f
      else { lit[i] += f * (1 - Math.exp(-11 * dt)); busy = true }
    })
    if (beat.t < 1) { beat.t = still() ? 1 : Math.min(1, beat.t + dt / 0.85); busy = true } else beat.i = -1
    if (wearing) {
      const { from, to, at: began } = wearing
      const k = clamp((now - began) / 380, 0, 1)
      const e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2
      look = k === 1 ? to : { ...to, alone: to.alone || from.alone, line: mix(from.line, to.line, e), first: mix(from.first, to.first, e), bright: mix(from.bright, to.bright, e) }
      if (k === 1) wearing = null
      busy = true
    }
    const more = draw(dt) || busy
    if (more) go()
    else if (ready) stage.dataset.drawn = ''
  }
  const go = (): void => {
    if (frame || stopped) return
    if (performance.now() - last > 100) last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  // --- what lies under the pointer: a name first, else the ground it points at and the hill that ground belongs to
  const under = (event: PointerEvent): number => {
    if (!land || !ready) return -1
    for (const [i, one] of names.entries()) {
      if (one.a <= 0.5) continue
      const r = one.el.getBoundingClientRect()
      if (event.clientX > r.left - 6 && event.clientX < r.right + 6 && event.clientY > r.top - 4 && event.clientY < r.bottom + 8) return i
    }
    lay()
    const box = canvas.getBoundingClientRect()
    const [x, y] = [(event.clientX - box.x - mx) / F, -(event.clientY - box.y - my) / F]
    const way = [eye.s * eye.cp + eye.c * x + eye.s * eye.sp * y, -eye.sp + eye.cp * y, -eye.c * eye.cp + eye.s * x - eye.c * eye.sp * y]
    const from = [view.x - eye.s * eye.cp * FAR, view.y + eye.sp * FAR, view.z + eye.c * eye.cp * FAR]
    if (way[1] > -0.02) return -1
    let t = (from[1] - TALL - 0.1) / -way[1]
    const more = (from[1] / -way[1] - t) / 90
    for (let i = 0; i < 90 && from[1] + way[1] * t >= land.at(from[0] + way[0] * t, from[2] + way[2] * t) * TALL; i++) t += more
    const [a, c] = land.bend(from[0] + way[0] * t, from[2] + way[2] * t)
    const own = land.hills.map((_, i) => land!.hill(i, a, c))
    const i = own.indexOf(Math.max(...own))
    return Math.hypot(a - land.hills[i][0], c - land.hills[i][1]) < 0.62 ? i : -1
  }
  const point = (i: number): void => {
    if (i === on) return
    on = i
    onPick(chosen(), held >= 0)
    go()
  }
  const home = (): void => {
    held = on = -1
    spin = 0
    Object.assign(goal, HOME)
    onPick(-1, false)
    go()
  }
  const fly = (i: number): void => {
    if (!land) return
    if (i === held) return home()
    held = on = i
    spin = 0
    beat = { i, t: 0 }
    const [x, z, h] = land.hills[i]
    Object.assign(goal, { x, z, y: h * TALL * 0.5 + (small ? 0.12 : 0), zoom: small ? 1.65 : 1.75, off: 0 })
    onPick(i, true)
    go()
  }
  const zoom = (by: number): void => {
    goal.zoom = clamp(goal.zoom * by, 1, 3.4)
    if (!near()) return home()
    if (goal.off) Object.assign(goal, { off: 0, y: 0.3 })
    go()
  }
  /** Close up, what lies under the hand stays under it, as far as the last hill each way. */
  const slide = (dx: number, dy: number): boolean => {
    if (!land) return false
    const now = { ...view }
    Object.assign(view, goal)
    lay()
    const [o, a, b] = [at(view.x, 0, view.z), at(view.x + 0.1, 0, view.z), at(view.x, 0, view.z + 0.1)]
    const [ax, ay, bx, by] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]]
    const det = ax * by - ay * bx
    Object.assign(view, now)
    lay()
    if (chosen() >= 0) { held = on = -1; onPick(-1, false) }
    const [xs, zs] = [land.hills.map((one) => one[0]), land.hills.map((one) => one[1])]
    const was = [goal.x, goal.z]
    goal.x = clamp(goal.x - ((dx * by - dy * bx) / det) * 0.1, Math.min(...xs), Math.max(...xs))
    goal.z = clamp(goal.z - ((ax * dy - ay * dx) / det) * 0.1, Math.min(...zs), Math.max(...zs))
    go()
    return Math.abs(goal.x - was[0]) + Math.abs(goal.z - was[1]) > 1e-4
  }

  canvas.style.cursor = 'grab'
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return
    canvas.setPointerCapture(event.pointerId)
    drag = { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, moved: false, t: performance.now(), v: 0 }
    spin = 0
  }, { signal })
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) {
      const i = under(event)
      canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'
      if (held < 0) point(i)
      return
    }
    if (!drag.moved && Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) < 5) return
    if (!drag.moved) {
      drag.moved = true
      canvas.style.cursor = 'grabbing'
      if (held < 0) point(-1)
    }
    const [dx, dy, now] = [event.clientX - drag.x, event.clientY - drag.y, performance.now()]
    const by = Math.max(0.008, (now - drag.t) / 1000)
    if (near() && !event.shiftKey) {
      slide(dx, dy)
      for (const key of ['x', 'z'] as const) { view[key] = goal[key]; speed[key] = 0 }
      drag.slid = [lerp(drag.slid?.[0] ?? 0, dx / by, 0.4), lerp(drag.slid?.[1] ?? 0, dy / by, 0.4)]
    } else {
      goal.yaw = view.yaw = clamp(view.yaw + dx * 0.005, -0.8, 0.8)
      goal.pitch = view.pitch = clamp(view.pitch + dy * 0.004, 0.34, 1.3)
      speed.yaw = speed.pitch = 0
      drag.v = lerp(drag.v, (dx * 0.005) / by, 0.4)
      go()
    }
    Object.assign(drag, { x: event.clientX, y: event.clientY, t: now })
  }, { signal })
  const up = (event: PointerEvent): void => {
    const was = drag
    drag = null
    canvas.style.cursor = 'grab'
    if (!was) return
    const quick = event.type === 'pointerup' && !still() && performance.now() - was.t < 60
    if (was.moved) {
      if (quick && was.slid) slide(was.slid[0] * 0.2, was.slid[1] * 0.2)
      else if (quick) spin = clamp(was.v, -3, 3)
      return go()
    }
    if (event.type !== 'pointerup') return
    const i = under(event)
    if (i >= 0) fly(i)
    else if (held >= 0) home()
    else point(-1)
  }
  canvas.addEventListener('pointerup', up, { signal })
  canvas.addEventListener('pointercancel', up, { signal })
  canvas.addEventListener('pointerleave', () => void (!drag && held < 0 && point(-1)), { signal })
  // A scroll that was moving the page goes on moving the page as the land comes under it.
  let paged = 0
  addEventListener('wheel', (event) => void (event.target !== canvas && (paged = event.timeStamp)), { passive: true, capture: true, signal })
  canvas.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey) return (event.preventDefault(), zoom(Math.exp(-event.deltaY * 0.01)))
    if (!near()) return
    if (event.timeStamp - paged < 250) return void (paged = event.timeStamp)
    if (slide(-event.deltaX, -event.deltaY)) event.preventDefault()
    else paged = event.timeStamp
  }, { passive: false, signal })

  const tallest = tall.indexOf(most)
  stage.addEventListener('keydown', (event) => {
    if (event.target !== stage || event.metaKey || event.ctrlKey || event.altKey || !ready) return
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key]
    const now = chosen()
    if (way && event.shiftKey) {
      goal.yaw = clamp(goal.yaw + way[0] * 0.2, -0.8, 0.8)
      goal.pitch = clamp(goal.pitch + way[1] * 0.14, 0.34, 1.3)
      go()
    } else if (way || event.key === 'Home' || event.key === 'End') {
      let to = event.key === 'End' ? tall.lastIndexOf(Math.min(...tall)) : tallest
      if (way && now >= 0) {
        // The nearest summit that way, one straight ahead before one aside.
        const [x, y] = peak(now)
        const found = names.map((_, i): [number, number] => {
          const [a, b] = peak(i)
          const along = (a - x) * way[0] + (b - y) * way[1]
          return [i, along > 6 ? along + (Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0])) * 1.8 : Infinity]
        }).sort((a, b) => a[1] - b[1])[0]
        if (found[1] === Infinity) return event.preventDefault()
        to = found[0]
      }
      if (held < 0) point(to)
      else if (to !== held) fly(to)
    } else if (event.key === 'Enter' || event.key === ' ') fly(now < 0 ? tallest : now)
    else if (isKey(event, '+')) zoom(1.25)
    else if (isKey(event, '−')) zoom(1 / 1.25)
    else if (event.key === 'Escape' && (held >= 0 || near())) home()
    else if (event.key === 'Escape' && on >= 0) point(-1)
    else return
    event.preventDefault()
    // Spent here: the page's own keys never hear it as well.
    event.stopPropagation()
  }, { signal })
  stage.addEventListener('focus', () => void (stage.matches(':focus-visible') && ready && chosen() < 0 && point(tallest)), { signal })
  stage.addEventListener('blur', () => void (held < 0 && point(-1)), { signal })

  const sized = new ResizeObserver(() => {
    const box = stage.getBoundingClientRect()
    const dpr = Math.min(2, devicePixelRatio || 1)
    if (!box.width || (box.width === W && box.height === H)) return
    W = box.width
    H = box.height
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    for (const one of names) [one.w, one.h] = [one.el.offsetWidth, one.el.offsetHeight]
    if (small !== W < 480) build()
    else draw()
    go()
  })
  sized.observe(stage)
  // It rises once a third of it is in view.
  const met = watchInView(stage, (inView) => {
    if (!inView || seen) return
    seen = true
    if (ready) goal.grow = 1
    go()
  }, { part: 0.35 })

  return {
    wear: (to) => {
      if (look && !still()) wearing = { from: look, to, at: performance.now() }
      else look = to
      go()
    },
    home, fly,
    point: (i) => void (held < 0 && point(i)),
    stop: () => {
      stopped = true
      cancelAnimationFrame(frame)
      heard.abort()
      sized.disconnect()
      met()
      if (gone === onGone) gone = null
      if (canvas.parentElement === stage) canvas.remove()
    }
  }
}
