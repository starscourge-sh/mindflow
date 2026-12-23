import type { Cover, Occlusion } from './occlusion'

/**
 * Loose ink, the one way the app hides something it will ask you: the part of the picture has come apart into grains of
 * its own colours, over those colours out of focus. Nothing of it can be read, and nothing foreign is laid on the picture.
 * Shown, the grains fly home and are the picture again.
 *
 * Pure sums on pixels, so the same ink is drawn once for a small card's still picture (main/engrave-worker.ts) and, for the
 * card being studied, moving (components/haligtree/picture-cards.tsx).
 */

/** A steady scatter: the same number, the same place, every time. */
export const roll = (n: number): number => {
  const s = Math.sin((n * 0.7389 + 11.7) * 127.1) * 43758.5453
  return s - Math.floor(s)
}
/** Most near nothing, a few far off. */
export const bell = (n: number): number => (roll(n) + roll(n + 0.137) + roll(n + 0.291) - 1.5) * 1.15
export const glide = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)))

type Spot = { x: number; y: number; w: number; h: number }
/** How far a place on the picture lies outside a cover, in the picture's own pixels (0 inside it). */
function outside(cover: Cover, w: number, h: number): (x: number, y: number) => number {
  const points = (cover.points ?? []).map(([x, y]) => [x * w, y * h] as const)
  const along = (x: number, y: number, closed: boolean): number => {
    let near = Infinity
    for (let n = closed ? 0 : 1; n < points.length; n++) {
      const [ax, ay] = points[(n || points.length) - 1]
      const [bx, by] = points[n]
      const [dx, dy] = [bx - ax, by - ay]
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t))
    }
    return near
  }
  if (cover.kind === 'brush' && points.length) return (x, y) => Math.max(0, along(x, y, false) - ((cover.size ?? 0.03) * w) / 2)
  if (cover.kind === 'shape' && points.length > 2) return (x, y) => {
    let within = false
    for (let n = 0, was = points.length - 1; n < points.length; was = n++) {
      const [ax, ay] = points[n]
      const [bx, by] = points[was]
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within
    }
    return within ? 0 : along(x, y, true)
  }
  const [cx, cy, rx, ry] = [(cover.x + cover.w / 2) * w, (cover.y + cover.h / 2) * h, (cover.w / 2) * w, (cover.h / 2) * h]
  if (cover.kind === 'oval') return (x, y) => Math.max(0, (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry))
  return (x, y) => Math.hypot(Math.max(0, Math.abs(x - cx) - rx), Math.max(0, Math.abs(y - cy) - ry))
}

/** The room a cover's loose ink takes on a picture `w` by `h` pixels: the cover, and a little round it where the ink thins out. */
export function looseSpot(cover: Cover, w: number, h: number): Spot & { pad: number; least: number } {
  const brush = cover.kind === 'brush' && cover.points
  const reach = brush ? ((cover.size ?? 0.03) * w) / 2 : 0
  const xs = cover.points && cover.kind !== 'box' && cover.kind !== 'oval' ? cover.points.map((one) => one[0]) : [cover.x, cover.x + cover.w]
  const ys = cover.points && cover.kind !== 'box' && cover.kind !== 'oval' ? cover.points.map((one) => one[1]) : [cover.y, cover.y + cover.h]
  const [x0, y0, x1, y1] = [Math.min(...xs) * w - reach, Math.min(...ys) * h - reach, Math.max(...xs) * w + reach, Math.max(...ys) * h + reach]
  const least = Math.min(x1 - x0, y1 - y0)
  const pad = Math.round(Math.min(28, Math.max(5, least * 0.15)))
  const [x, y] = [Math.max(0, Math.floor(x0 - pad)), Math.max(0, Math.floor(y0 - pad))]
  return { x, y, w: Math.max(1, Math.min(w, Math.ceil(x1 + pad)) - x), h: Math.max(1, Math.min(h, Math.ceil(y1 + pad)) - y), pad, least }
}

export type Loose = { w: number; h: number; clear: Uint32Array; under: Uint32Array; grain: number; from: Uint32Array; ox: Float32Array; oy: Float32Array; late: Float32Array; lift: number }

/** A colour (alpha, blue, green, red, as a canvas keeps it) lifted towards pale paper. */
const pale = (c: number, k: number): number => {
  const [r, g, b] = [c & 255, (c >> 8) & 255, (c >> 16) & 255]
  return ((255 << 24) | (Math.round(b + (222 - b) * k) << 16) | (Math.round(g + (236 - g) * k) << 8) | Math.round(r + (243 - r) * k)) >>> 0
}

/** Pixels out of focus: three runs of a plain average each way. */
function soften(from: Uint32Array, w: number, h: number, reach: number): Uint32Array {
  let now = Float32Array.from({ length: w * h * 3 }, (_, q) => (from[(q / 3) | 0] >> ((q % 3) * 8)) & 255)
  for (let turn = 0; turn < 3; turn++) for (const across of [true, false]) {
    const next = new Float32Array(now.length)
    const [lines, long, step, jump] = across ? [h, w, 3, w * 3] : [w, h, w * 3, 3]
    const near = Math.min(reach, long - 1)
    for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
      const get = (k: number): number => now[l * jump + Math.min(long - 1, Math.max(0, k)) * step + c]
      let sum = 0
      for (let k = -near; k <= near; k++) sum += get(k)
      for (let k = 0; k < long; k++) {
        next[l * jump + k * step + c] = sum / (near * 2 + 1)
        sum += get(k + near + 1) - get(k - near)
      }
    }
    now = next
  }
  return Uint32Array.from({ length: w * h }, (_, q) => ((255 << 24) | (now[q * 3 + 2] << 16) | (now[q * 3 + 1] << 8) | now[q * 3]) >>> 0)
}

/**
 * A cover's part of the picture come loose. `clear`: its pixels as they are, over `looseSpot`'s room, of a picture `w` by `h`.
 * `asked`: the one the card asks, a step paler than the rest. A small cover (a label's) is scattered the further for its
 * size, so its letters are never spelt by their own grains.
 */
export function loosen(clear: Uint32Array, cover: Cover, w: number, h: number, asked: boolean): Loose {
  const spot = looseSpot(cover, w, h)
  const far = outside(cover, w, h)
  const lift = asked ? 0.42 : 0.1
  const under = soften(clear, spot.w, spot.h, Math.round(Math.max(8, Math.min(30, spot.least * 0.4))))
  for (let j = 0, q = 0; j < spot.h; j++) for (let i = 0; i < spot.w; i++, q++) {
    // Whole over all that is covered; past its edge it breaks up into grains and is gone.
    const n = 1 - far(spot.x + i + 0.5, spot.y + j + 0.5) / spot.pad
    under[q] = n > 0 && (n >= 1 || n * n * (3 - 2 * n) > 0.06 + roll(q) * 0.9) ? pale(under[q], lift) : 0
  }
  const grain = spot.least < 90 ? 2 : 3
  const from: number[] = []
  for (let y = 0; y + grain <= spot.h; y += grain) for (let x = 0; x + grain <= spot.w; x += grain) if (far(spot.x + x + 1, spot.y + y + 1) === 0) from.push(y * spot.w + x)
  const scatter = Math.max(0.13, 0.55 - spot.least / 330) * spot.least
  const wide = Math.max(scatter, Math.min(60, (spot.w - spot.pad * 2) * 0.3) * Math.max(0, 1 - spot.least / 160))
  return {
    w: spot.w, h: spot.h, clear, under, grain, lift, from: Uint32Array.from(from),
    ox: Float32Array.from(from, (_, n) => bell(n + 0.3) * wide), oy: Float32Array.from(from, (_, n) => bell(n + 9.1) * scatter * 1.25), late: Float32Array.from(from, (_, n) => roll(n + 4.4))
  }
}

/** One frame of it: `open` 0 loose, 1 home; `at`, the seconds gone, stirs the grains when it is given. */
export function strew({ w, h, clear, under, grain, from, ox, oy, late, lift }: Loose, out: Uint32Array, open = 0, at: number | null = null): void {
  if (open < 1) out.set(under)
  // The picture itself comes back under the grains as they land.
  if (open > 0.55) for (let q = 0; q < out.length; q++) if (under[q]) out[q] = clear[q]
  for (let n = 0; n < from.length; n++) {
    const [x, y] = [from[n] % w, (from[n] / w) | 0]
    const away = open ? 1 - glide((open * 900 - late[n] * 260) / 640) : 1
    const stir = at === null ? 0 : Math.sin(at * (0.5 + late[n]) + late[n] * 40) * 3
    const gx = Math.round(x + (ox[n] + stir) * away)
    const gy = Math.round(y + (oy[n] + stir) * away)
    if (gx < 0 || gy < 0 || gx > w - grain || gy > h - grain) continue
    const colour = pale(clear[from[n] + (grain > 2 ? w + 1 : 0)], lift * away)
    // Only over its own ink: a grain that strays past the edge is lost, not dropped on the picture beside it.
    for (let b = 0; b < grain; b++) for (let a = 0; a < grain; a++) {
      const q = (gy + b) * w + gx + a
      if (under[q]) out[q] = colour
    }
  }
}

/** Which covers are on: with “hide all”, every one but, once shown, the one asked; else only the one asked. */
export const coversOn = ({ covers, ask, hide }: Occlusion, shown: boolean): Cover[] => covers.filter((one) => (one.group === ask ? !shown : hide === 'all'))

/** A picture with its covers in loose ink, still: `pixels` (as a canvas keeps them) are changed in place. */
export function hidden(pixels: Uint32Array, w: number, h: number, occlusion: Occlusion, shown: boolean): void {
  const whole = pixels.slice()
  for (const cover of coversOn(occlusion, shown)) {
    const spot = looseSpot(cover, w, h)
    const clear = new Uint32Array(spot.w * spot.h)
    for (let y = 0; y < spot.h; y++) clear.set(whole.subarray((spot.y + y) * w + spot.x, (spot.y + y) * w + spot.x + spot.w), y * spot.w)
    const out = new Uint32Array(clear.length)
    strew(loosen(clear, cover, w, h, cover.group === occlusion.ask), out)
    for (let y = 0, q = 0; y < spot.h; y++) for (let x = 0; x < spot.w; x++, q++) if (out[q]) pixels[(spot.y + y) * w + spot.x + x] = out[q]
  }
}
