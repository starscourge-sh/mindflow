/**
 * Crumpled paper, our own (the owner, 6 Dec: "yes build the crumpled paper for the digest"; Vox's stop-motion paper; a
 * white crumpled sheet as the look), laid behind the digest's lead-ins only: the page's name alone on a sheet that was
 * balled up and smoothed out again.
 *
 * Real crumpled paper is not soft clouds: it is many small flat facets, each tipped its own way, meeting in thin straight
 * creases that stop and cross, evenly busy edge to edge. So the sheet here is made of hundreds of creases. Each is a short
 * straight line: the paper either side of it tips away from it (a ridge) or toward it (a valley), most at the crease's
 * middle and less toward its ends, so creases die out and meet as real ones do, and between them lie the facets. The sheet
 * is lit from the top left by how each point tips: a facet facing the light a shade lighter, one facing away a shade
 * darker, and at the crease itself the tone turns on a sharp line, with a hairline of light on a ridge or of shade in a
 * valley. Over it, the paper's fibre.
 *
 * The frames are ONE sheet, re-crumpled a little each time: every crease moves a pixel or two and turns a touch round a
 * small circle, so the last frame leads back into the first as gently as any other step. Shown a quarter second each
 * (main.css `crumple-step`): stop motion, slow and small (the owner, 6 Dec: "they are movin gway too quickly").
 *
 * Each frame is drawn ONCE, the first time a digest opens, in short slices so the opening stays smooth, and kept for the
 * session as a picture: nothing is worked out while a page shows. The pictures are grey around a middle grey, so laid
 * over a page in "soft light" they crease whatever colour the page is, light or dark, and never grey it.
 */

/** How many frames: 5, a quarter second each (main.css `crumple-step`), so the sheet comes round in a second and a quarter. */
export const CRUMPLE_FRAMES = 5
/** Seconds each frame holds. Four steps a second: slow enough to read as paper settling, not a flicker. */
export const CRUMPLE_STEP = 0.25
/** The sheet's size: stretched over the card, a pixel here is about a pixel there. */
const W = 1200
const H = 760

/** A small seeded random, so the sheet is the same sheet every session. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Fold = { x: number; y: number; angle: number; half: number; wide: number; strength: number; drift: number; p: [number, number, number] }

/**
 * The sheet's creases, even over the whole sheet: [how many, length in px, how far the paper tips, drift frame to frame
 * in px]. No long ones: a few big folds read as a map folded, not a sheet crumpled.
 */
const TIERS: [number, number, number, number][] = [[70, 230, 0.55, 2.2], [210, 120, 0.42, 1.7], [520, 56, 0.3, 1.2]]

function foldsOf(seed: number): Fold[] {
  const rand = seeded(seed)
  const out: Fold[] = []
  for (const [count, length, strength, drift] of TIERS)
    for (let i = 0; i < count; i++) {
      const half = (length * (0.6 + 0.8 * rand())) / 2
      out.push({
        // A little past the edges, so the sheet's border is as busy as its middle.
        x: -40 + rand() * (W + 80), y: -40 + rand() * (H + 80), angle: rand() * Math.PI, half,
        // A crease's facets reach out about half its length either side, so neighbours overlap and meet.
        wide: half * (0.45 + 0.4 * rand()),
        strength: strength * (0.5 + rand()) * (rand() < 0.5 ? -1 : 1),
        drift, p: [rand() * 6.283, rand() * 6.283, rand() * 6.283]
      })
    }
  return out
}

/** The crease as it lies in frame `n`: nudged round a small circle, so frame to frame it moves a little and comes back. */
function nudged(fold: Fold, n: number): Fold {
  const turn = (2 * Math.PI * n) / CRUMPLE_FRAMES
  return {
    ...fold,
    x: fold.x + fold.drift * Math.cos(turn + fold.p[0]),
    y: fold.y + fold.drift * Math.sin(turn + fold.p[1]),
    angle: fold.angle + 0.02 * Math.sin(turn + fold.p[2]),
    strength: fold.strength * (1 + 0.06 * Math.sin(turn + fold.p[0] + fold.p[2]))
  }
}

/** Adds one crease to the sheet's slopes and hairlines, for the rows from `top` to `bottom` (a slice). */
function lay(fold: Fold, gx: Float32Array, gy: Float32Array, hair: Float32Array, top: number, bottom: number): void {
  const ax = Math.cos(fold.angle), ay = Math.sin(fold.angle)
  const nx = -ay, ny = ax
  const reachX = Math.abs(ax) * fold.half + Math.abs(nx) * fold.wide
  const reachY = Math.abs(ay) * fold.half + Math.abs(ny) * fold.wide
  const x0 = Math.max(0, Math.floor(fold.x - reachX)), x1 = Math.min(W - 1, Math.ceil(fold.x + reachX))
  const y0 = Math.max(top, Math.floor(fold.y - reachY)), y1 = Math.min(bottom - 1, Math.ceil(fold.y + reachY))
  const half2 = 1 / (fold.half * fold.half), wide2 = 1 / (fold.wide * fold.wide)
  for (let y = y0; y <= y1; y++) {
    const dy = y - fold.y
    let i = y * W + x0
    for (let x = x0; x <= x1; x++, i++) {
      const dx = x - fold.x
      const along = dx * ax + dy * ay
      const across = dx * nx + dy * ny
      const ua = 1 - along * along * half2
      const uc = 1 - across * across * wide2
      if (ua <= 0 || uc <= 0) continue
      // Which side of the crease, turning over a few pixels: a sharp turn drew each facet's edge as a line, and the
      // sheet read as polygons (the owner, 6 Dec: "fade out the polygon lines of the vox paper").
      const side = across > SOFT ? 1 : across < -SOFT ? -1 : Math.sin((across / SOFT) * (Math.PI / 2))
      const tilt = fold.strength * ua * ua * uc * side
      gx[i] += tilt * nx
      gy[i] += tilt * ny
      // The crease's own hairline: light along a ridge, shade along a valley, faint and soft, fading out toward the
      // crease's ends.
      const off = across < 0 ? -across : across
      if (off < 2.5) hair[i] += fold.strength * ua * ua * (1 - off / 2.5)
    }
  }
}

/** Light from the top left, a little above the sheet. */
const LIGHT = (() => {
  const l = [-0.5, -0.62, 0.6]
  const m = Math.hypot(l[0], l[1], l[2])
  return l.map((v) => v / m) as [number, number, number]
})()
/** How far from middle grey the facets' light and shade go, and the hairlines'. */
const SPREAD = 110
const HAIR = 12
/** How many pixels a crease takes to turn the paper over: soft enough that no facet edge reads as a drawn line. */
const SOFT = 6

/** Turns the slopes of rows `top` to `bottom` into grey, middle grey where the sheet lies flat, with the paper's fibre. */
function light(gx: Float32Array, gy: Float32Array, hair: Float32Array, grain: () => number, out: Uint8ClampedArray, top: number, bottom: number): void {
  for (let i = top * W; i < bottom * W; i++) {
    const sx = -gx[i], sy = -gy[i]
    const lit = (sx * LIGHT[0] + sy * LIGHT[1] + LIGHT[2]) / Math.sqrt(sx * sx + sy * sy + 1)
    const v = 128 + (lit - LIGHT[2]) * SPREAD + hair[i] * HAIR + (grain() - 0.5) * 6
    const o = i * 4
    out[o] = out[o + 1] = out[o + 2] = v
    out[o + 3] = 255
  }
}

/** One frame of the sheet as grey pixels (RGBA, W by H), in slices so a caller can pause between them. */
export function* crumpleSlices(frame: number, seed = 7, rows = 96): Generator<void, { data: Uint8ClampedArray; width: number; height: number }> {
  const folds = foldsOf(seed).map((fold) => nudged(fold, frame))
  const gx = new Float32Array(W * H), gy = new Float32Array(W * H), hair = new Float32Array(W * H)
  const data = new Uint8ClampedArray(W * H * 4)
  // The fibre is the same in every frame: it is the paper, not the crumple.
  const grain = seeded(seed * 31 + 5)
  for (let top = 0; top < H; top += rows) {
    const bottom = Math.min(H, top + rows)
    for (const fold of folds) lay(fold, gx, gy, hair, top, bottom)
    light(gx, gy, hair, grain, data, top, bottom)
    yield
  }
  return { data, width: W, height: H }
}

/** One frame drawn into a picture's address (a blob, kept for the session), a slice at a time between other work. */
async function draw(frame: number): Promise<string> {
  const slices = crumpleSlices(frame)
  let step = slices.next()
  while (!step.done) {
    await new Promise((go) => setTimeout(go, 0))
    step = slices.next()
  }
  const { data, width, height } = step.value
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.9))
  if (!blob) throw new Error('The crumpled paper could not be drawn')
  return URL.createObjectURL(blob)
}

let made: Promise<string[]> | null = null
let kept: string[] | null = null
/** The frames if already drawn, so a lead-in drawn after the first has them from its first frame. */
export const crumpleKept = (): string[] | null => kept
/** The frames, drawn the first time they are asked for (a digest opening), a slice at a time so the opening stays smooth. */
export function crumpleFrames(): Promise<string[]> {
  made ??= (async () => {
    const out: string[] = []
    for (let n = 0; n < CRUMPLE_FRAMES; n++) out.push(await draw(n))
    kept = out
    return out
  })().catch((error) => ((made = null), Promise.reject(error)))
  return made
}

let still: Promise<string> | null = null
/**
 * The sheet held still, for a page's paper (Settings › Paper › Crumpled; the owner, 7 Dec: "a still version of the vox
 * style moving svg crumpled paper background"): the digest's first frame, drawn once (or taken from the digest's
 * frames if already drawn) and worn by the whole app as `--mf-crumple`, so every page and the swatch share one picture.
 */
export function wearCrumple(): Promise<void> {
  still ??= (kept ? Promise.resolve(kept[0]) : draw(0)).catch((error) => ((still = null), Promise.reject(error)))
  return still.then((url) => void document.documentElement.style.setProperty('--mf-crumple', `url("${url}")`))
}
