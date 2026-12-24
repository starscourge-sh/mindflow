import { watchInView } from './in-view'
import { isKey } from './keys'
import { still } from './motion'
import { css, mix, ramp, type Rgb, type Worn } from './worn'

/**
 * A field of columns, drawn on a plain canvas: a week's seven days by its twenty-four hours (week-chart.tsx), or a year's
 * seven days by its weeks (year-field.tsx). Turned by dragging, seen from above, and one column brought close. Close, it no
 * longer fits: a drag or a scroll then moves along it, as far as its ends, and Shift with a drag turns it. It paints only
 * while something moves, and `stop` lets go of everything.
 */
const DAYS = 7
const ABOVE = { yaw: 0, pitch: Math.PI / 2 }
/** Narrower than this, its names are short and it is looked at more from the side. */
const SMALL = 480

type Point = [number, number]
type Cell = { h: number; d: number; tall: number; want: number; wait: number; share: number; wantShare: number; lit: number; faint: number; wantFaint: number }
/** How a field is laid: everything has the week's own value, so a week says nothing. */
export type FieldShape = {
  /** Squares along its length: a day's hours, or a year's weeks. */ hours?: number
  /** How tall the tallest column is, in squares. */ tall?: number
  /** How it is first looked at (turned, tipped), and how far round in a narrow box. */ start?: [number, number]; narrow?: number
  /** Seen from above from the first, not turned to it as it opens. */ flat?: boolean
  /** How close one column is brought: from above, and in 3D. */ close?: [number, number]
  /** The names along the front that always show, and how near the chosen one another may stand. */ marked?: (at: number) => boolean; apart?: number
  /** Squares that are not there (a day still to come), and the one that is today. */ skip?: (at: number) => boolean; ring?: number
  /** A longer lens flattens it; `fits` keeps a long field whole while it turns; `turn` is how far it goes to either side. */ lens?: number; fits?: boolean; turn?: number
}
export type View = { moved: boolean; /** Brought close, so it can be moved along. */ close: boolean; /** The column chosen (-1 for none), and where its top will be at rest. */ at: number; top: Point | null; W: number; H: number }
export type WeekField = {
  /** A value a square, Monday's whole length first; `least` is the smallest amount that may fill the height. */
  set: (values: number[], least: number) => void
  /** The colour its columns rise to, in the theme worn; it goes from the one before to this one. */
  wear: (high: Rgb, worn: Worn) => void
  above: (yes: boolean) => void
  /** Only these stay in full colour, the rest fading towards the page; null, all of them. */
  only: (these: ((at: number) => boolean) | null) => void
  home: () => void
  fly: (at: number) => void
  stop: () => void
}

const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k
const smooth = (a: number, b: number, x: number): number => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

export function weekField(stage: HTMLElement, canvas: HTMLCanvasElement, {
  dayName, hourName, onPick, onView,
  hours: HOURS = 24, tall: TALL = 5.6, start: [YAW, PITCH] = [0.5, 0.6], narrow = 0.92, close = [1.5, 1.75], marked = (h) => h % 3 === 0, apart: ROOM = 3, skip = () => false, ring = -1, lens = 1, fits = false, turn = Infinity, flat = false
}: FieldShape & {
  dayName: (day: number) => string; hourName: (hour: number, small: boolean) => string; onPick: (at: number, held: boolean) => void; onView: (view: View) => void
}): WeekField {
  const WIDE = HOURS / 24
  const [CX, CZ] = [HOURS / 2, DAYS / 2]
  const whole = { zoom: 1, x: CX, z: CZ, y: 1.5, off: 1 }
  const pen = canvas.getContext('2d')!
  const heard = new AbortController()
  const { signal } = heard
  const start = { yaw: YAW, pitch: PITCH }
  const turned = (yaw: number): number => clamp(yaw, start.yaw - turn, start.yaw + turn)
  // Everything that moves goes after its goal and never past it.
  const view = { ...(flat ? ABOVE : start), flat: flat ? 1 : 0, ...whole }
  type Way = keyof typeof view
  const ways = Object.keys(view) as Way[]
  const goal = { ...view }
  const speed = Object.fromEntries(ways.map((way) => [way, 0])) as Record<Way, number>
  const cells: Cell[] = Array.from({ length: HOURS * DAYS }, (_, i) => ({ h: i % HOURS, d: Math.floor(i / HOURS), tall: 0, want: 0, wait: 0, share: 0, wantShare: 0, lit: 0, faint: 0, wantFaint: 0 }))
  // The two lines glide from square to square; the names at their ends, and every name that makes room for them, fade.
  const cross = { h: 0, d: 0, a: 0 }
  const names = { h: Array.from({ length: HOURS }, (_, h) => ({ a: marked(h) ? 1 : 0, c: 0 })), d: Array.from({ length: DAYS }, (_, d) => ({ a: d % 2 === 0 ? 1 : 0, c: 0 })) }
  let [W, H] = [0, 0]
  let fit = [1, 1]
  const shift: Point[] = [[0, 0], [0, 0]]
  let worn: Worn | null = null
  // The colour now, the one it left and the one it goes to.
  let tint: { from: Rgb; to: Rgb; at: number } | null = null
  let [on, held] = [-1, -1]
  let drag: { x: number; y: number; sx: number; sy: number; moved: boolean; t: number; v: number; slid?: Point } | null = null
  let [spin, last, frame] = [0, 0, 0]
  let seen = false
  let faces: [number, Point[][], Point[]][] = []

  const look = (): { D: number; s: number; c: number; sp: number; cp: number; x: number; z: number } => {
    const D = lerp(36, 90, view.flat) * WIDE * lens
    const [s, c, sp, cp] = [Math.sin(view.yaw), Math.cos(view.yaw), Math.sin(view.pitch), Math.cos(view.pitch)]
    return { D, s, c, sp, cp, x: view.x - s * cp * D, z: view.z + c * cp * D }
  }
  let eye = look()
  let [k, mx, my] = [1, 0, 0]
  const at = (x: number, y: number, z: number): Point => {
    const deep = 1 + 0.42 * view.flat
    const [dx, dz, dy] = [x - view.x, (z - view.z) * deep, y - view.y * (1 - view.flat)]
    const [X, near] = [dx * eye.c + dz * eye.s, -dx * eye.s + dz * eye.c]
    const q = (eye.D / Math.max(2, eye.D - near * eye.cp - dy * eye.sp)) * k
    return [mx + X * q, my - (dy * eye.cp - near * eye.sp) * q]
  }
  // How large the field may be for the room there is, seen this way (`i` is 1 from above).
  const roomFor = (pose: { yaw: number; pitch: number }, i: 0 | 1): [number, Point] => {
    const keep = { ...view }
    const [left, right] = W < SMALL ? [38, 12] : [i ? 50 : 40, 20]
    Object.assign(view, pose, whole, { flat: i })
    eye = look()
    ;[k, mx, my] = [1, 0, 0]
    const tall: [number, number, number][] = i ? [] : [[HOURS * 0.3, TALL * 0.7, 0], [HOURS * 0.875, TALL, 0], [HOURS * 0.96, TALL, 0], [0, TALL * 0.4, DAYS]]
    const all = [...([[0, 0, 0], [HOURS, 0, 0], [0, 0, DAYS], [HOURS, 0, DAYS]] as [number, number, number][]), ...tall].map((p) => at(...p))
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])]
    const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const one = Math.min((W - left - right) / (r - l), (H - (i ? 60 : 54)) / (b - t))
    Object.assign(view, keep)
    return [one, [(left - right) / 2 - ((l + r) / 2) * one, (i ? -8 : -10) - ((t + b) / 2) * one]]
  }
  const measure = (): void => {
    ;[fit[0], shift[0]] = roomFor(start, 0)
    ;[fit[1], shift[1]] = roomFor(ABOVE, 1)
  }
  const near = (): boolean => goal.zoom > 1.02
  const poly = (points: Point[]): void => { pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath() }
  const lay = (): void => {
    if (fits && view.flat < 1) [fit[0], shift[0]] = roomFor({ yaw: view.yaw, pitch: view.pitch }, 0)
    eye = look()
    k = lerp(fit[0], fit[1], view.flat) * view.zoom
    mx = W / 2 + lerp(shift[0][0], shift[1][0], view.flat) * view.off
    my = H / 2 + lerp(shift[0][1], shift[1][1], view.flat) * view.off
  }
  // How it will stand once everything has come to rest, asked without moving it.
  const atRest = <T>(ask: () => T): T => {
    const now = { ...view }
    Object.assign(view, goal)
    lay()
    const said = ask()
    Object.assign(view, now)
    lay()
    return said
  }
  // An end of its length: the columns within four squares of it, and where it stands in the box, from its own two corners,
  // the name under it, and the tallest column there.
  const nearEnd = (end: number): Cell[] => cells.filter((one) => Math.abs(one.h + 0.5 - end) < 4)
  const stands = (end: number, by: Cell[]): { left: number; right: number; foot: number; top: number } => {
    const names = 0.95 * Math.sqrt(WIDE)
    const name = end ? end - 0.5 : 0.5
    const [[a, b], [c, d]] = [at(end, 0, 0), at(end, 0, DAYS)]
    return {
      left: Math.min(a, c), right: Math.max(a, c),
      foot: Math.max(at(name, 0, DAYS + names)[1], at(name, 0, -names)[1]),
      top: Math.min(b, d, ...by.map((one) => at(one.h + 0.5, one.want * TALL * (1 - view.flat), one.d + 0.5)[1]))
    }
  }
  // How far along it may go: until its own end stands inside the box, with its name under it and the tallest column near it
  // whole. Where the box is too small for all of that, as near to it as can be. In 3D its height is seen to by looking at it
  // higher or lower (`level`), so it is never carried past its end for that.
  const ends = (): Point => atRest(() => {
    const over = (by: number): number => Math.max(0, by)
    const short = (x: number, end: number, by: Cell[]): number => {
      view.x = x
      lay()
      const { left, right, foot, top } = stands(end, by)
      return over(46 - left) + over(right - W + 30) + (view.flat ? over(foot - H + 14) + over(12 - top) : 0)
    }
    return [0, HOURS].map((end) => {
      const by = nearEnd(end)
      let [best, least] = [CX, short(CX, end, by)]
      for (let i = 1; least > 0.5 && i <= 90; i++) {
        const x = lerp(CX, end ? HOURS + 5 : -5, i / 90)
        const left = short(x, end, by)
        if (left < least - 0.01) [best, least] = [x, left]
      }
      return best
    }) as Point
  })
  // In 3D, the end gone towards is looked at, once it is in the box, as high as shows the name under it, and its tallest column
  // too where there is room for both.
  const level = (end: number): void => {
    const by = nearEnd(end)
    const { left, right, foot, top } = atRest(() => stands(end, by))
    if (right < 0 || left > W) return
    const [low, high] = [foot - H + 14, top - 12]
    const up = low > 0 ? low : high < 0 ? Math.max(low, high) : 0
    // A square higher is not the same on the screen near and far: three looks, each from where the last one left it.
    for (let n = 0; up && n < 3; n++) goal.y -= atRest(() => (stands(end, by).foot - foot + up) / (at(end, 0, DAYS)[1] - at(end, 1, DAYS)[1]))
  }
  // `dx`, `dy` on the screen, as squares of the field: what lies under the hand stays under it. `along` keeps to its length.
  const slide = (dx: number, dy: number, along = false): boolean => {
    const [ax, ay, bx, by] = atRest(() => {
      const [o, a, b] = [at(view.x, 0, view.z), at(view.x + 1, 0, view.z), at(view.x, 0, view.z + 1)]
      return [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]]
    })
    const det = ax * by - ay * bx
    const was = goal.x
    const to = (x: number): void => { const [lo, hi] = ends(); goal.x = clamp(x, lo, hi) }
    if (held >= 0 || on >= 0) { held = on = -1; onPick(-1, false) }
    if (!along) goal.z = clamp(goal.z - (ax * dy - ay * dx) / det, 1.5, DAYS - 1.5)
    const far = along ? (dx + dy) / Math.hypot(ax, ay) : -(dx * by - dy * bx) / det
    to(goal.x + far)
    // Looked at as high as the columns there are tall, which moves its ends a little.
    goal.y = 1.2 + 0.42 * TALL * Math.max(...cells.map((c) => (Math.abs(c.h - goal.x) < HOURS / 3.2 ? c.want : 0)))
    to(goal.x)
    if (!goal.flat) level(far < 0 ? 0 : HOURS)
    go()
    return goal.x !== was
  }
  // Where a column's top will be once everything has come to rest: its card goes straight there, never across it on the way.
  const rests = (c: Cell): Point => atRest(() => at(c.h + 0.5, Math.max(0.07, c.want * TALL) * (1 - view.flat), c.d + 0.5))
  const draw = (): void => {
    if (!W || !worn || !tint) return
    lay()
    const { light, ink, page, soft } = worn
    const gone = clamp((performance.now() - tint.at) / 380, 0, 1)
    const { floor, hue } = ramp(mix(tint.from, tint.to, smooth(0, 1, gone)), worn)
    const gap = lerp(0.045, 0.085, view.flat)
    faces = []
    pen.clearRect(0, 0, W, H)
    pen.lineJoin = 'round'
    // The far ones first.
    const far = (n: number, mid: number): number[] => [...Array(n).keys()].sort((a, b) => Math.abs(b + 0.5 - mid) - Math.abs(a + 0.5 - mid))
    const [xs, zs] = [far(HOURS, eye.x), far(DAYS, eye.z)]
    const dark: Rgb = light ? mix(ink, [0, 0, 0], 0.2) : [0, 0, 0]
    for (const d of zs) for (const h of xs) {
      const i = d * HOURS + h
      if (skip(i)) continue
      const cell = cells[i]
      const tall = Math.max(0.07, cell.tall * TALL) * (1 - view.flat)
      const [x0, x1, z0, z1] = [h + gap, h + 1 - gap, d + gap, d + 1 - gap]
      const coloured = mix(hue(cell.share), page, 0.84 * cell.faint)
      const base = cell.lit ? mix(coloured, ink, (light ? 0.1 : 0.14) * cell.lit) : coloured
      const own: Point[][] = []
      const side = (a: Point, b: Point, shade: number): void => {
        const p = [at(a[0], 0, a[1]), at(b[0], 0, b[1]), at(b[0], tall, b[1]), at(a[0], tall, a[1])]
        const down = pen.createLinearGradient(0, p[2][1], 0, p[1][1])
        const top = mix(base, dark, shade)
        down.addColorStop(0, css(top))
        down.addColorStop(1, css(mix(top, floor, tall > 0.3 ? 0.62 : 0.2)))
        poly(p)
        pen.fillStyle = down
        pen.fill()
        own.push(p)
      }
      if (view.flat < 0.995) {
        if (eye.x < x0) side([x0, z0], [x0, z1], light ? 0.2 : 0.3)
        else if (eye.x > x1) side([x1, z0], [x1, z1], light ? 0.2 : 0.3)
        if (eye.z < z0) side([x0, z0], [x1, z0], light ? 0.1 : 0.16)
        else if (eye.z > z1) side([x0, z1], [x1, z1], light ? 0.1 : 0.16)
      }
      const top = [at(x0, tall, z0), at(x1, tall, z0), at(x1, tall, z1), at(x0, tall, z1)]
      poly(top)
      pen.fillStyle = css(base)
      pen.fill()
      own.push(top)
      faces.push([i, own, top])
    }
    const mark = held >= 0 ? held : on
    // From above: a line from the square to its day and its hour.
    if (cross.a > 0.01 && view.flat > 0.4) {
      const { h, d } = cross
      pen.strokeStyle = css(ink, (0.42 * cross.a * (view.flat - 0.4)) / 0.6)
      pen.lineWidth = 1
      pen.beginPath()
      pen.moveTo(...at(h + 0.5, 0, d + 1 - gap))
      pen.lineTo(...at(h + 0.5, 0, DAYS + 0.55))
      pen.moveTo(...at(h + gap, 0, d + 0.5))
      pen.lineTo(...at(-0.5, 0, d + 0.5))
      pen.stroke()
    }
    const today = faces.find(([i]) => i === ring)
    if (today) { poly(today[2]); pen.strokeStyle = css(ink); pen.lineWidth = 1.6; pen.stroke() }
    for (const [i, , top] of faces) if (cells[i].lit > 0.01) { poly(top); pen.strokeStyle = css(ink, cells[i].lit); pen.lineWidth = 1.6; pen.stroke() }
    // The names of the hours and the days stand along the two edges nearest to you.
    pen.font = `${parseFloat(getComputedStyle(stage).fontSize) * (W < SMALL ? 0.72 : 0.8)}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`
    pen.textBaseline = 'middle'
    pen.textAlign = 'center'
    const word = (text: string, x: number, z: number, alpha: number, chosen: number, end = false): void => {
      if (alpha < 0.02) return
      const [px, py] = at(x, 0, z)
      const w = pen.measureText(text).width
      if (px < -30 || px > W + 30 || py < -20 || py > H + 20) return
      const [X, Y] = [Math.max(end ? px - w / 2 : px, w / 2 + 9), clamp(py, 10, H - 11)]
      if (chosen > 0.01) { pen.fillStyle = css(ink, alpha * chosen); pen.beginPath(); pen.roundRect(X - w / 2 - 7, Y - 9.5, w + 14, 19, 9.5); pen.fill() }
      pen.fillStyle = css(mix(soft, page, chosen), alpha)
      pen.fillText(text, X, Y + 0.5)
    }
    const [front, left] = [smooth(-0.3, -0.08, eye.c), smooth(-0.34, -0.1, eye.s)]
    for (const [z, a] of [[DAYS + 0.95 * Math.sqrt(WIDE), front], [-0.95 * Math.sqrt(WIDE), 1 - front]]) for (let h = 0; h < HOURS; h++) word(hourName(h, W < SMALL), h + 0.5, z, a * names.h[h].a, names.h[h].c)
    for (const [x, a] of [[-0.75, left], [HOURS + 0.75, 1 - left]]) for (let d = 0; d < DAYS; d++) word(dayName(d), x, d + 0.5, a * names.d[d].a, names.d[d].c, x < 0)
    const rest = goal.flat ? ABOVE : start
    onView({ moved: Math.abs(Math.sin((goal.yaw - rest.yaw) / 2)) > 0.01 || Math.abs(goal.pitch - rest.pitch) > 0.02 || Math.abs(goal.zoom - 1) > 0.02 || Math.abs(goal.x - CX) > 0.05, close: near(), at: mark, top: mark >= 0 ? rests(cells[mark]) : null, W, H })
  }
  // Everything the pointer answers goes to its strength in about a fifth of a second.
  const answer = (dt: number, calm: boolean): boolean => {
    const m = held >= 0 ? held : on
    const me = m >= 0 ? cells[m] : null
    const q = calm ? 1 : 1 - Math.exp(-13 * dt)
    let busy = false
    const to = <K extends string>(o: Record<K, number>, key: K, want: number): void => {
      const left = want - o[key]
      if (Math.abs(left) < 0.004) o[key] = want
      else { o[key] += left * q; busy = true }
    }
    if (me && cross.a < 0.02) Object.assign(cross, { h: me.h, d: me.d })
    if (me) { to(cross, 'h', me.h); to(cross, 'd', me.d) }
    to(cross, 'a', me ? 1 : 0)
    cells.forEach((c, i) => to(c, 'lit', i === on || i === held ? 1 : 0))
    for (const [key, always, room] of [['h', marked, ROOM], ['d', (d: number) => d % 2 === 0, 2]] as const) names[key].forEach((name, i) => {
      const mine = me?.[key] === i
      to(name, 'a', mine || (always(i) && !(me && Math.abs(me[key] - i) < room)) ? 1 : 0)
      to(name, 'c', mine ? 1 : 0)
    })
    return busy
  }
  const step = (now: number): void => {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016)
    const calm = still()
    last = now
    let busy = answer(dt, calm) || !!drag
    if (tint && performance.now() - tint.at < 380) busy = true
    if (!drag && Math.abs(spin) > 0.02) { goal.yaw = view.yaw = turned(goal.yaw + spin * dt); spin *= Math.exp(-3.6 * dt); busy = true }
    for (const way of ways) {
      const left = goal[way] - view[way]
      if (calm) { view[way] = goal[way]; speed[way] = 0; continue }
      const w = way === 'flat' ? 9 : 8.5
      speed[way] += (w * w * left - 2 * w * speed[way]) * dt
      view[way] += speed[way] * dt
      if (Math.abs(left) > 0.0006 || Math.abs(speed[way]) > 0.002) busy = true
      else { view[way] = goal[way]; speed[way] = 0 }
    }
    for (const c of cells) {
      if (c.wait > 0 && !calm) { c.wait -= dt; busy = true; continue }
      for (const [is, wants] of [['tall', 'want'], ['share', 'wantShare'], ['faint', 'wantFaint']] as const) {
        const left = c[wants] - c[is]
        if (calm || Math.abs(left) < 0.0008) c[is] = c[wants]
        else { c[is] += left * (1 - Math.exp(-7.5 * dt)); busy = true }
      }
    }
    draw()
    frame = busy ? requestAnimationFrame(step) : 0
  }
  const go = (): void => { if (!frame && !signal.aborted) { last = performance.now(); frame = requestAnimationFrame(step) } }
  const inside = ([x, y]: Point, p: Point[]): boolean => {
    let hit = false
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit
    return hit
  }
  const spot = (p: Point): number => {
    for (let i = faces.length - 1; i >= 0; i--) if (faces[i][1].some((face) => inside(p, face))) return faces[i][0]
    return cells.findIndex((c, i) => !skip(i) && inside(p, [at(c.h, 0, c.d), at(c.h + 1, 0, c.d), at(c.h + 1, 0, c.d + 1), at(c.h, 0, c.d + 1)]))
  }
  // A finger is wider than a square: it takes the nearest one round where it came down.
  const under = (event: PointerEvent): number => {
    const box = canvas.getBoundingClientRect()
    const [x, y] = [event.clientX - box.x, event.clientY - box.y]
    for (const far of event.pointerType === 'touch' ? [0, 8, 16, 24] : [0]) for (let a = 0; a < (far ? 8 : 1); a++) {
      const i = spot([x + far * Math.sin((a * Math.PI) / 4), y - far * Math.cos((a * Math.PI) / 4)])
      if (i >= 0) return i
    }
    return -1
  }
  const point = (i: number): void => { if (i === on) return; on = i; onPick(held >= 0 ? held : on, held >= 0); go() }
  // One column brought to the middle, close; the same column again, or Esc, goes back.
  const fly = (i: number): void => {
    held = i === held ? -1 : i
    spin = 0
    if (held >= 0) {
      const c = cells[held]
      Object.assign(goal, { x: c.h + 0.5, z: c.d + 0.5, y: Math.min(3.4, 1 + c.want * TALL * 0.55) + (W < SMALL ? 2.4 : 0), zoom: close[goal.flat ? 0 : 1], off: 0 })
      on = held
    } else Object.assign(goal, whole)
    onPick(held >= 0 ? held : on, held >= 0)
    go()
  }
  const home = (): void => {
    held = on = -1
    spin = 0
    const turns = Math.round((view.yaw - start.yaw) / (Math.PI * 2)) * Math.PI * 2
    Object.assign(goal, goal.flat ? { yaw: turns, pitch: ABOVE.pitch } : { yaw: start.yaw + turns, pitch: start.pitch }, whole)
    onPick(-1, false)
    go()
  }
  const zoom = (by: number): void => {
    goal.zoom = clamp(goal.zoom * by, 0.7, 3 * WIDE)
    if (!near()) Object.assign(goal, { ...whole, zoom: goal.zoom })
    go()
  }
  const peak = (): number => cells.reduce((top, c, i) => (c.want > cells[top].want ? i : top), 0)

  const fingers = new Map<number, Point>()
  let apart = 0
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return
    canvas.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId, [event.clientX, event.clientY])
    drag = { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, moved: fingers.size > 1, t: performance.now(), v: 0 }
    spin = apart = 0
  }, { signal })
  canvas.addEventListener('pointermove', (event) => {
    if (!fingers.has(event.pointerId)) {
      if (event.pointerType !== 'mouse') return
      const i = under(event)
      if (held < 0) point(i)
      canvas.style.cursor = i >= 0 ? 'pointer' : goal.flat && !near() ? 'default' : 'grab'
      return
    }
    fingers.set(event.pointerId, [event.clientX, event.clientY])
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()]
      const now = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (apart) zoom(now / apart)
      apart = now
      return
    }
    if (!drag || (!drag.moved && Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) < 5)) return
    if (!drag.moved) {
      drag.moved = true
      if (!goal.flat) { canvas.style.cursor = 'grabbing'; if (held < 0) point(-1) }
    }
    const [dx, dy, now] = [event.clientX - drag.x, event.clientY - drag.y, performance.now()]
    if (near() && !(event.shiftKey && !goal.flat)) {
      const by = Math.max(0.008, (now - drag.t) / 1000)
      canvas.style.cursor = 'grabbing'
      slide(dx, dy)
      for (const way of ['x', 'z'] as const) { view[way] = goal[way]; speed[way] = 0 }
      Object.assign(drag, { x: event.clientX, y: event.clientY, t: now, slid: [lerp(drag.slid?.[0] ?? 0, dx / by, 0.4), lerp(drag.slid?.[1] ?? 0, dy / by, 0.4)] })
      return
    }
    if (goal.flat) return
    goal.yaw = view.yaw = turned(view.yaw + dx * 0.0075)
    goal.pitch = view.pitch = clamp(view.pitch + dy * 0.006, 0.16, 1.45)
    speed.yaw = speed.pitch = 0
    drag.v = lerp(drag.v, (dx * 0.0075) / Math.max(0.008, (now - drag.t) / 1000), 0.4)
    Object.assign(drag, { x: event.clientX, y: event.clientY, t: now })
    go()
  }, { signal })
  const up = (event: PointerEvent): void => {
    fingers.delete(event.pointerId)
    const was = drag
    if (fingers.size) return
    drag = null
    canvas.style.cursor = ''
    if (!was) return
    const let_go = event.type === 'pointerup'
    if (was.moved) {
      if (let_go && was.slid) {
        // Let go of while moving, it goes on a little and stops at its ends.
        if (!still() && performance.now() - was.t < 60) slide(was.slid[0] * 0.22, was.slid[1] * 0.22)
        return go()
      }
      if (let_go && !goal.flat && !still() && performance.now() - was.t < 60) spin = clamp(was.v, -4, 4)
      return go()
    }
    if (!let_go) return
    const i = under(event)
    if (i >= 0) fly(i)
    else if (held >= 0) fly(held)
    else point(-1)
  }
  canvas.addEventListener('pointerup', up, { signal })
  canvas.addEventListener('pointercancel', up, { signal })
  canvas.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse' && !drag && held < 0) point(-1) }, { signal })
  // A scroll that was moving the page goes on moving the page as the field comes under it.
  let paged = 0
  addEventListener('wheel', (event) => { if (event.target !== canvas) paged = event.timeStamp }, { passive: true, capture: true, signal })
  canvas.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      return zoom(Math.exp(-event.deltaY * 0.01))
    }
    if (!near()) return
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)
    if (event.timeStamp - paged < 250 && !sideways) return void (paged = event.timeStamp)
    // At its end, the page takes the scroll again.
    if (slide(event.deltaX, event.deltaY, true) || sideways) event.preventDefault()
  }, { passive: false, signal })
  stage.addEventListener('keydown', (event) => {
    if (event.target !== stage || event.metaKey || event.ctrlKey || event.altKey) return
    const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, Point | undefined>)[event.key]
    const now = held >= 0 ? held : on
    if (arrow && event.shiftKey) {
      if (!goal.flat) { goal.yaw = turned(goal.yaw + arrow[0] * 0.26); goal.pitch = clamp(goal.pitch + arrow[1] * 0.16, 0.16, 1.45); go() }
    } else if (arrow || event.key === 'Home' || event.key === 'End') {
      const c = cells[now < 0 ? peak() : now]
      const h = event.key === 'Home' ? 0 : event.key === 'End' ? HOURS - 1 : now < 0 ? c.h : clamp(c.h + arrow![0], 0, HOURS - 1)
      const to = (now < 0 || !arrow ? c.d : clamp(c.d + arrow[1], 0, DAYS - 1)) * HOURS + h
      if (skip(to)) return event.preventDefault()
      if (held < 0) point(to)
      else if (to !== held) fly(to)
    } else if (event.key === 'Enter' || event.key === ' ') fly(now < 0 ? peak() : now)
    else if (isKey(event, '+')) zoom(1.2)
    else if (isKey(event, '−')) zoom(1 / 1.2)
    else if (event.key === 'Escape' && (held >= 0 || on >= 0 || near())) { if (held >= 0) fly(held); else if (near()) home(); else point(-1) }
    else return
    event.preventDefault()
    event.stopPropagation()
  }, { signal })
  stage.addEventListener('focus', () => { if (stage.matches(':focus-visible') && on < 0 && held < 0) point(peak()) }, { signal })
  stage.addEventListener('blur', () => { if (held < 0) point(-1) }, { signal })

  const size = (): void => {
    const [w, h] = [stage.clientWidth, stage.clientHeight]
    if (!w || (w === W && h === H)) return
    ;[W, H] = [w, h]
    const was = start.yaw
    start.yaw = W < SMALL ? narrow : YAW
    if (start.yaw !== was && !goal.flat && Math.abs(goal.yaw - was) < 0.001) goal.yaw = view.yaw = start.yaw
    const dots = Math.min(2, devicePixelRatio || 1)
    ;[canvas.width, canvas.height] = [W * dots, H * dots]
    pen.setTransform(dots, 0, 0, dots, 0, 0)
    measure()
    draw()
  }
  const sized = new ResizeObserver(size)
  sized.observe(stage)
  size()
  // The columns rise once they are looked at.
  const unwatch = watchInView(stage, (now) => { if (now && !seen) { seen = true; go() } }, { part: 0.3 })
  return {
    set: (values, least) => {
      const most = Math.max(least, ...values)
      cells.forEach((c, i) => { c.want = c.wantShare = values[i] / most; c.wait = Math.hypot((c.h - CX) / WIDE, (c.d - 3) * 1.6) * 0.014 })
      if (seen) go()
      else draw()
    },
    wear: (high, next) => {
      const now = tint && worn?.light === next.light ? mix(tint.from, tint.to, smooth(0, 1, clamp((performance.now() - tint.at) / 380, 0, 1))) : null
      worn = next
      tint = { from: now ?? high, to: high, at: now && !still() ? performance.now() : -1000 }
      draw()
      go()
    },
    above: (yes) => { goal.flat = yes ? 1 : 0; home() },
    only: (these) => { cells.forEach((c, i) => { c.wantFaint = these && !these(i) ? 1 : 0 }); go() },
    home,
    fly: (i) => { if (i !== held) fly(i) },
    stop: () => { heard.abort(); sized.disconnect(); unwatch(); cancelAnimationFrame(frame) }
  }
}
