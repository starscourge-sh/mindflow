import { deflateSync } from 'node:zlib'

/**
 * A picture engraved as a stamp or a bank note is: straight lines, each as thick as the picture is dark under it, a
 * little uneven as a hand cuts them. What comes out holds no colour, only where there is ink (a PNG of clear and ink),
 * so one file serves every theme: the page fills it with the card's own ink. No Electron in it: it runs on a thread
 * of its own (engrave-worker.ts, asked by engraved.ts), and each picture is cut once, ever.
 *
 * `light`: which part of the picture takes the ink. Dark ink on a pale card: its shadows. Pale ink on a dark one: its
 * lights, or it would read as a negative.
 */

/** The sizes a card draws an engraving at, in the page's pixels, and how many of the file's to each. */
export const SHAPES = {
  /** Beside the words of a small card, and of the card being studied. */
  small: { w: 132, h: 170, scale: 3 }, full: { w: 300, h: 386, scale: 2.5 },
  /** Lying across: the studied card stood up, in a narrow window; a deck's small stamp. */
  band: { w: 360, h: 220, scale: 2.5 }, mini: { w: 30, h: 27, scale: 4 }
} as const
export type EngravedShape = keyof typeof SHAPES
export const isShape = (one: string): one is EngravedShape => Object.hasOwn(SHAPES, one)

/** A picture's pixels, blue first as the system gives them, and the part of it to cut (shares of it). */
export type Pixels = { data: Uint8Array; width: number; height: number; box: { x: number; y: number; w: number; h: number } }

const noise = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
/** An even waver along a line: noise at whole steps, eased between them. */
const soft = (x: number, y: number): number => {
  const i = Math.floor(x)
  const f = x - i
  const g = f * f * (3 - 2 * f)
  return noise(i + y * 57) * (1 - g) + noise(i + 1 + y * 57) * g
}
/** A name's own number, the same every time. */
const seedOf = (name: string): number => Math.abs([...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) % 997)

/** The picture's brightness on a grid `w` by `h`, 0 to 1; its clear parts read as white paper. */
function brightness({ data, width, height, box }: Pixels, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h)
  const at = (x: number, y: number): number => {
    const q = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4
    return (data[q] * 0.0722 + data[q + 1] * 0.7152 + data[q + 2] * 0.2126 + (255 - data[q + 3])) / 255
  }
  const [stepX, stepY] = [(box.w * width) / w, (box.h * height) / h]
  // Every pixel under a place counts, or, where the picture is the smaller, the four round it.
  const [nx, ny] = [Math.max(2, Math.ceil(stepX)), Math.max(2, Math.ceil(stepY))]
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let sum = 0
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const x = box.x * width + (i + (a + 0.5) / nx) * stepX - 0.5
      const y = box.y * height + (j + (b + 0.5) / ny) * stepY - 0.5
      const [x0, y0] = [Math.floor(x), Math.floor(y)]
      if (stepX >= 1) sum += at(Math.round(x), Math.round(y))
      else sum += (at(x0, y0) * (x0 + 1 - x) + at(x0 + 1, y0) * (x - x0)) * (y0 + 1 - y) + (at(x0, y0 + 1) * (x0 + 1 - x) + at(x0 + 1, y0 + 1) * (x - x0)) * (y - y0)
    }
    out[j * w + i] = Math.min(1, sum / (nx * ny))
  }
  return out
}

/** The same grid out of focus: three runs of a plain average, near enough to a true blur for what it is used for. */
function blurred(from: Float32Array, w: number, h: number, rx: number, ry: number): Float32Array {
  let now = from
  for (let turn = 0; turn < 3; turn++) for (const [across, reach] of [[true, rx], [false, ry]] as const) {
    const next = new Float32Array(now.length)
    const [lines, long, step, jump] = across ? [h, w, 1, w] : [w, h, w, 1]
    for (let l = 0; l < lines; l++) {
      let sum = 0
      const get = (k: number): number => now[l * jump + Math.min(long - 1, Math.max(0, k)) * step]
      for (let k = -reach; k <= reach; k++) sum += get(k)
      for (let k = 0; k < long; k++) {
        next[l * jump + k * step] = sum / (reach * 2 + 1)
        sum += get(k + reach + 1) - get(k - reach)
      }
    }
    now = next
  }
  return now
}

/** A page this white at its edges is paper, not picture. */
const PAPER = 0.93
/** Whether most of a picture's edge is bare white paper (a vase photographed on white, a drawing): it is then shown whole. */
export function onPaper(pixels: Pixels): boolean {
  const l = brightness({ ...pixels, box: { x: 0, y: 0, w: 1, h: 1 } }, 40, 40)
  let bare = 0
  for (let i = 0; i < 40; i++) for (const q of [i, 39 * 40 + i, i * 40, i * 40 + 39]) if (l[q] >= PAPER) bare += 1
  return bare > 112
}

/** The least step between one place and the next, of all that a picture's strongest edges make, that lines can show. */
const EDGE = 0.04
/**
 * Whether there is nothing in a picture for lines to show: no edge anywhere, only one tone going slowly into another (a
 * night sky, fog, a plain ground), which comes out as mud. The Pale Blue Dot's strongest edges are a step of 0.016 and
 * the faintest other picture's, a pencil title page, 0.075.
 */
export function faint(pixels: Pixels): boolean {
  const l = brightness({ ...pixels, box: { x: 0, y: 0, w: 1, h: 1 } }, 60, 60)
  const steps: number[] = []
  for (let q = 0; q < l.length; q++) {
    if (q % 60 < 59) steps.push(Math.abs(l[q] - l[q + 1]))
    if (q < 59 * 60) steps.push(Math.abs(l[q] - l[q + 60]))
  }
  return steps.sort((a, b) => a - b)[Math.floor(steps.length * 0.98)] < EDGE
}

/** How much ink each place takes, 0 to 1: the picture's own light and shade, evened out, its fine shapes brought up. */
function tones(pixels: Pixels, w: number, h: number, light: boolean): Float32Array {
  const paper = onPaper(pixels)
  let box = pixels.box
  if (paper) {
    // Whole, on lines of one even tone: cropped, a vase was a wall of clay.
    const own = pixels.width / pixels.height
    const want = ((w - 1) * 1.25) / ((h / 2) * PITCH.at(-1)!)
    const k = own > want ? { w: 1.06, h: (1.06 * own) / want } : { w: (1.06 * want) / own, h: 1.06 }
    box = { x: 0.5 - k.w / 2, y: 0.5 - k.h / 2, ...k }
  }
  const l = brightness({ ...pixels, box }, w, h)
  const bare = new Uint8Array(w * h)
  if (paper) {
    // Past the picture's own edge its last pixel goes on, white: all of it one ground with the paper that touches it.
    const reach: number[] = []
    for (let i = 0; i < w; i++) reach.push(i, (h - 1) * w + i)
    for (let j = 0; j < h; j++) reach.push(j * w, j * w + w - 1)
    while (reach.length) {
      const q = reach.pop()!
      if (q < 0 || q >= l.length || bare[q] || l[q] < PAPER) continue
      bare[q] = 1
      if (q % w) reach.push(q - 1)
      if (q % w < w - 1) reach.push(q + 1)
      reach.push(q - w, q + w)
    }
  }
  const far = blurred(l, w, h, Math.max(1, Math.round(w / 40)), Math.max(1, Math.round(w / 40)))
  for (let q = 0; q < l.length; q++) if (!bare[q]) l[q] += (l[q] - far[q]) * 0.75
  const sorted = Float32Array.from(l.filter((_, q) => !bare[q])).sort()
  const low = sorted[Math.floor(sorted.length * 0.02)] ?? 0
  const high = sorted[Math.floor(sorted.length * 0.98)] ?? 1
  for (let q = 0; q < l.length; q++) {
    const v = Math.min(1, Math.max(0, (l[q] - low) / (high - low || 1)))
    l[q] = bare[q] ? 0.3 : light ? v ** 0.85 : 1 - v ** 0.8
  }
  return l
}
/** How far apart the lines are, at the least and at the most: closer than this they run together, further they are bars. */
const PITCH = [2.3, 3.3]

/** The file being drawn: how much ink lies on each of its pixels, 0 to 1. */
type Plate = { ink: Float32Array; width: number; height: number; scale: number }

/** Every line of the plate, as thick along it as `dark` says (0 to 1, by the line and the place along it). */
function rule({ ink, width, height, scale }: Plate, rows: number, dark: (row: number, i: number) => number, seed: number): void {
  const step = 1.25 * scale
  const apart = height / rows
  const cols = Math.ceil(width / step)
  for (let j = 0; j < rows; j++) {
    const top = new Float32Array(cols + 2)
    const foot = new Float32Array(cols + 2)
    for (let i = 0; i <= cols + 1; i++) {
      const y = (j + 0.5) * apart + (soft(i / 26, j + seed) - 0.5) * apart * 0.16
      const half = Math.max(0.32 * scale, (apart * Math.min(0.95, 0.04 + 1.02 * dark(j, Math.min(i, cols)))) / 2) * (0.93 + 0.14 * soft(i / 3, j * 3 + seed))
      top[i] = y - half
      foot[i] = y + half
    }
    for (let x = 0; x < width; x++) {
      const at = (x + 0.5) / step
      const i = Math.floor(at)
      const f = at - i
      const a = top[i] * (1 - f) + top[i + 1] * f
      const b = foot[i] * (1 - f) + foot[i + 1] * f
      for (let y = Math.max(0, Math.floor(a)); y < Math.min(height, Math.ceil(b)); y++) {
        const q = y * width + x
        ink[q] = Math.min(1, ink[q] + Math.min(b, y + 1) - Math.max(a, y))
      }
    }
  }
}

/** A fine line drawn on the plate through points, `wide` across. */
function stroke({ ink, width, height }: Plate, points: [number, number][], wide: number): void {
  for (let n = 1; n < points.length; n++) {
    const [[ax, ay], [bx, by]] = [points[n - 1], points[n]]
    const [dx, dy] = [bx - ax, by - ay]
    const long = dx * dx + dy * dy || 1
    const room = wide / 2 + 1
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - room)); y <= Math.min(height - 1, Math.ceil(Math.max(ay, by) + room)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - room)); x <= Math.min(width - 1, Math.ceil(Math.max(ax, bx) + room)); x++) {
        const t = Math.min(1, Math.max(0, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / long))
        const off = Math.hypot(x + 0.5 - ax - dx * t, y + 0.5 - ay - dy * t)
        const q = y * width + x
        ink[q] = Math.max(ink[q], Math.min(1, Math.max(0, wide / 2 + 0.5 - off)))
      }
  }
}
const ring = (cx: number, cy: number, r: number): [number, number][] => Array.from({ length: 73 }, (_, i) => [cx + Math.cos((i / 72) * Math.PI * 2) * r, cy + Math.sin((i / 72) * Math.PI * 2) * r])
/** A bent line's points, from its two ends and what pulls it. */
const curve = (p: [number, number][]): [number, number][] => Array.from({ length: 21 }, (_, n) => {
  const t = n / 20
  const u = 1 - t
  const by = p.length === 4 ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t]
  return [by.reduce((s, k, i) => s + k * p[i][0], 0), by.reduce((s, k, i) => s + k * p[i][1], 0)]
})

/** A crest of a deck's own, drawn from its name: five to twelve petals in a ring, notched, pointed or round, on the same lines. */
function crest(plate: Plate, rows: number, name: string): void {
  const { ink, width, height, scale } = plate
  const seed = seedOf(name)
  rule(plate, rows, (j, i) => 0.12 + 0.5 * soft(i / 34, j / 3 + seed) * soft(i / 13, j + seed), seed)
  const [cx, cy] = [width / 2, height / 2]
  const r = Math.min(width, height) * 0.39
  const line = Math.max(scale, r / 62)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const inside = r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
    if (inside > 0) ink[y * width + x] *= 1 - Math.min(1, inside)
  }
  // On a deck's small stamp the outline alone: finer lines close up there.
  const fine = r > 60
  for (const one of fine ? [r, r * 0.82, r * 0.13] : [r]) stroke(plate, ring(cx, cy, one), line)
  const petals = 5 + (seed % 8)
  const a = r * 0.8
  const b = (Math.PI / petals) * 0.93
  const side = [
    curve([[0, -r * 0.17], [Math.tan(b) * a * 0.75, -a * 0.42], [Math.sin(b) * a, -a * 0.98], [a * 0.06, -a * 0.93]]),
    curve([[0, -r * 0.17], [Math.sin(b) * a * 0.9, -a * 0.36], [Math.sin(b) * a * 0.8, -a * 0.72], [0, -a]]),
    curve([[0, -r * 0.17], [Math.sin(b) * a * 0.72, -a * 0.36], [Math.sin(b) * a * 1.24, -a * 1.02], [0, -a * 0.98]])
  ]
  const tip = (seed >> 3) % 3
  const half: [number, number][] = tip ? side[tip] : [...side[0], ...curve([[a * 0.06, -a * 0.93], [a * 0.03, -a * 0.88], [0, -a * 0.875]])]
  for (let i = 0; i < petals; i++) {
    const turn = (i / petals) * Math.PI * 2
    const put = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn)])
    stroke(plate, put(half), line)
    stroke(plate, put(half.map(([x, y]) => [-x, y])), line)
    if (!fine) continue
    stroke(plate, put([[0, -r * 0.2], [0, -a * 0.6]]), line)
    stroke(plate, put(ring(0, -a * 0.66, line * 1.9)), line)
  }
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (bytes: Uint8Array): number => {
  let c = 0xffffffff
  for (const one of bytes) c = TABLE[(c ^ one) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
/** The plate as a PNG of sixteen steps from clear to ink, two pixels to a byte: a few dozen KB each. */
function png({ ink, width, height }: Plate): Buffer {
  const row = Math.ceil(width / 2) + 1
  const raw = Buffer.alloc(row * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw[y * row + 1 + (x >> 1)] |= Math.round(ink[y * width + x] * 15) << (x & 1 ? 0 : 4)
  const chunk = (kind: string, data: Uint8Array): Buffer => {
    const body = Buffer.concat([Buffer.from(kind, 'latin1'), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([4, 3, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.alloc(48)), chunk('tRNS', Buffer.from(Array.from({ length: 16 }, (_, i) => i * 17))), chunk('IDAT', deflateSync(raw, { level: 7 })), chunk('IEND', Buffer.alloc(0))])
}

/** One engraving, as a PNG: a picture's, or, with none, the crest of a name. */
export function engrave(of: Pixels | string, shape: EngravedShape, light: boolean): Buffer {
  const { w, h, scale } = SHAPES[shape]
  const [width, height] = [Math.round(w * scale), Math.round(h * scale)]
  const plate: Plate = { ink: new Float32Array(width * height), width, height, scale }
  const rows = Math.round(h / Math.max(PITCH[0], Math.min(PITCH[1], h / 72)))
  if (typeof of === 'string') crest(plate, rows, of)
  else {
    const cols = Math.ceil(w / 1.25) + 1
    const dark = tones(of, cols, rows * 2, light)
    rule(plate, rows, (j, i) => (dark[j * 2 * cols + Math.min(cols - 1, i)] + dark[(j * 2 + 1) * cols + Math.min(cols - 1, i)]) / 2, seedOf(String(of.width * 7 + of.height)))
  }
  return png(plate)
}
