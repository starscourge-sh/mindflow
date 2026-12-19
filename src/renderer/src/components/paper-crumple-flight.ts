import { bezier, stageBusy, stageReady, stageSheet, warmShape, warmStage, PAPER } from './paper-crumple'
import { keepPath, pathKey, type PaperPath } from './paper-path'
import type { Box, Landing } from '@/lib/fly-home'
import { warmLater } from '@/lib/warm'

/** The app's curve for what travels on screen (STANDARDS), as in lib/fly-home.ts. */
const IN_OUT = bezier(0.77, 0, 0.175, 1)
/**
 * The paper shapes worked out ahead, as height over width: rows from very long
 * to short, then cards. A sheet takes the nearest, so its folds are ready.
 */
const SHAPES = [1 / 24, 1 / 18, 1 / 14, 1 / 11, 1 / 8, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 3 / 4, 1, 4 / 3]
const nearest = (aspect: number): number => SHAPES.reduce((best, one) => (Math.abs(Math.log(one / aspect)) < Math.abs(Math.log(best / aspect)) ? one : best))
const keyOf = (aspect: number): string => pathKey(1000, 1000 * aspect, PAPER.detail, PAPER.foldCount, PAPER.foldSharpness, PAPER.wrinkleDepth, PAPER.seed)

let warmed = false
/**
 * Once the app is idle: every shape's fold path worked out in a worker, one
 * after another, each shape's mesh built as it comes in, and last the one
 * stage made with its shaders compiled. A move to the Bin then draws at once.
 */
export function warmPaper(): void {
  if (warmed) return
  warmed = true
  const worker = new Worker(new URL('./paper-path.worker.ts', import.meta.url), { type: 'module' })
  const asks = SHAPES.map((aspect) => ({ width: 1000, height: 1000 * aspect, detail: PAPER.detail, folds: PAPER.foldCount, sharpness: PAPER.foldSharpness, depth: PAPER.wrinkleDepth, seed: PAPER.seed, key: keyOf(aspect) }))
  const next = (): void => {
    const ask = asks.shift()
    if (ask) return void worker.postMessage(ask)
    worker.terminate()
    // Each step its own idle moment, and none while the welcome plays (lib/warm.ts): compiling the stage's shaders
    // holds the page for a tenth of a second.
    warmLater(() => warmStage(), { timeout: 1000 })
  }
  worker.onmessage = (event: MessageEvent<{ key: string } & PaperPath>): void => {
    keepPath(event.data.key, { samples: event.data.samples, creased: event.data.creased })
    const aspect = SHAPES[SHAPES.length - asks.length - 1]
    // A shape's mesh is a few milliseconds: done in the next idle moment, or within a second at the most, so all of it is
    // ready a few seconds after the window shows even while the app is busy (a drag that early found no paper, 19 Dec).
    warmLater(() => (warmShape(1000, 1000 * aspect), next()), { timeout: 1000 })
  }
  worker.onerror = () => worker.terminate()
  next()
}

/**
 * The paper's back: a shade lighter than the page (the foreground mixed in), so
 * in a dark theme a ball of it reads as paper, not a hole. As rgb: three.js reads no oklch.
 */
const paperBack = (): string => {
  const probe = document.createElement('span')
  probe.style.color = 'color-mix(in srgb, var(--foreground) 14%, var(--popover))'
  document.body.append(probe)
  const seen = getComputedStyle(probe).color
  probe.remove()
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen) return '#f4f0e8'
  pen.fillStyle = seen || '#f4f0e8'
  return pen.fillStyle
}

/** A sheet laid over a row: `go` crumples it and sends it to its place, `drop` takes it away untouched. */
export type Sheet = { go: (to: () => Landing | null, after?: () => void) => void; drop: () => void }

/**
 * A row's picture laid over the row as paper, flat, on the one stage. Once
 * its first frame is on screen, `lay` takes away the copy of the row that
 * stood in for it; `go` crumples it where it was and flies it to `to` (the
 * sidebar's Bin), or with nowhere to go, fades it where it was. With the
 * stage taken (several rows at once), the copy simply fades.
 */
export async function sheetOver(box: Box, png: Uint8Array, lay: (fade?: boolean) => void, crumpleMs: number, flightMs: number): Promise<Sheet> {
  // Busy, or not yet made ready while the app was idle (the first seconds after it opens): the copy simply fades.
  if (stageBusy() || !stageReady(box.width, box.width * nearest(box.height / box.width))) return { go: (_to, after) => (lay(true), after?.()), drop: () => lay() }
  // Decoded off the page's thread, upside down as WebGL reads it.
  const image = await createImageBitmap(new Blob([new Uint8Array(png)], { type: 'image/png' }), { imageOrientation: 'flipY' })
  if (stageBusy()) return (image.close(), { go: (_to, after) => (lay(true), after?.()), drop: () => lay() })
  // The nearest shape worked out ahead: as wide as the row, as tall as that shape makes it.
  const tall = box.width * nearest(box.height / box.width)
  let [drawn, asked] = [false, null as null | (() => Landing | null)]
  let then: (() => void) | undefined
  const crumple = (to: () => Landing | null): void => {
    sheet.crumple()
    // It crumples where it was for a moment, then flies, still crumpling, to its place.
    void sheet.canvas.animate([{ opacity: 1 }, { opacity: 1 }], { duration: crumpleMs, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }).finished.then(() => fly(to()), () => (sheet.clear(), then?.()))
  }
  const sheet = stageSheet(image, box.width, tall, box.left + box.width / 2, box.top + box.height / 2, paperBack(), () => {
    drawn = true
    // The copy of the row goes as its paper is on screen.
    lay()
    if (asked) crumple(asked)
  })
  const fly = (to: Landing | null): void => {
    if (!to) {
      void sheet.canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => (sheet.clear(), then?.()), () => (sheet.clear(), then?.()))
      return
    }
    const [cx, cy] = [box.left + box.width / 2, box.top + box.height / 2]
    // A slight arc: lifted on its way, as a ball of paper is tossed. Drawn in the scene, so the ball is never resampled.
    sheet.fly({ dx: to.end.left + to.end.width / 2 - cx, dy: to.end.top + to.end.height / 2 - cy, lift: 24, scale: 0.45, opacity: 0.5, ms: flightMs, ease: IN_OUT, done: () => (sheet.clear(), to.nod(), then?.()) })
  }
  return {
    go: (to, after) => ((then = after), drawn ? crumple(to) : void (asked = to)),
    drop: () => (sheet.clear(), lay())
  }
}

/** The near `share` of a picture, its far end faded into `ground` over `fade` CSS pixels, upside down as WebGL reads it. */
async function cutPicture(whole: ImageBitmap, share: number, cut: { width: number; ground: string; fade: number }): Promise<ImageBitmap> {
  // Its size read before it is let go: a closed picture is 0 by 0, and a fade 0 tall threw, so no row had paper.
  const [across, tall] = [Math.max(1, Math.round(whole.width * share)), whole.height]
  const canvas = new OffscreenCanvas(across, tall)
  const pen = canvas.getContext('2d')!
  pen.drawImage(whole, 0, 0)
  whole.close()
  // The fade: the ground laid over the far end, see-through at its start and solid at the very end.
  const fade = Math.min(across, (cut.fade * across) / cut.width)
  const ground = new OffscreenCanvas(Math.max(1, Math.ceil(fade)), tall)
  const brush = ground.getContext('2d')!
  brush.fillStyle = cut.ground
  brush.fillRect(0, 0, ground.width, ground.height)
  brush.globalCompositeOperation = 'destination-in'
  const ramp = brush.createLinearGradient(0, 0, ground.width, 0)
  ramp.addColorStop(0, 'rgba(0, 0, 0, 0)')
  ramp.addColorStop(1, 'rgba(0, 0, 0, 1)')
  brush.fillStyle = ramp
  brush.fillRect(0, 0, ground.width, ground.height)
  pen.drawImage(ground, across - ground.width, 0)
  return createImageBitmap(canvas, { imageOrientation: 'flipY' })
}

/**
 * The row in hand, as paper (split-drop.tsx): its picture on the one stage, flat and out of sight until the hand nears
 * the Bin. `at` folds it as far as the hand is near (0 flat and hidden, the copy in the hand showing; above 0 the paper
 * in its place, see-through as anything in hand is at first and solid once balled up); `fall` drops the ball into the
 * Bin's mouth; `clear` takes it off. The stage is laid once per carry; every move after that only folds and draws.
 * Null when the stage is busy (a row's paper still flying from a ⌫): the copy is carried as it is.
 */
export type Held = { /** `ball`: how wide it is balled up all the way, whatever `width` it is flat. */ at: (fold: number, cx: number, cy: number, width: number, see: number, ball?: number) => void; fall: (x: number, y: number, ms: number, done: () => void) => void; clear: () => void; folded: () => number }
/**
 * `cut`: the paper is only the row's near end, this wide, its far end fading into `ground` over `fade` (as the row in the
 * hand is drawn there, carry.tsx RowFace), so the paper is the very picture in the hand.
 */
export async function heldSheet(box: Box, png: Uint8Array, cut?: { width: number; ground: string; fade: number }): Promise<Held | null> {
  const wide = Math.min(box.width, cut?.width ?? box.width)
  // Laid in the middle of a carry, so only when it takes a frame: not yet made ready while the app was idle, laying it
  // would build its folds and compile its shaders with the hand held still, and the row is carried as itself.
  if (stageBusy() || !stageReady(wide, wide * nearest(box.height / wide))) return null
  const blob = new Blob([new Uint8Array(png)], { type: 'image/png' })
  const image = wide < box.width && cut ? await cutPicture(await createImageBitmap(blob), wide / box.width, cut) : await createImageBitmap(blob, { imageOrientation: 'flipY' })
  if (stageBusy()) return (image.close(), null)
  const tall = wide * nearest(box.height / wide)
  const sheet = stageSheet(image, wide, tall, box.left + wide / 2, box.top + box.height / 2, paperBack(), () => {})
  // Out of sight until it folds, and over the carry's own layer (z 80) and the Bin's well, so nothing cuts it.
  Object.assign(sheet.canvas.style, { visibility: 'hidden', zIndex: '82' })
  let [fold, gone, falling] = [0, false, false]
  return {
    folded: () => fold,
    at: (next, cx, cy, width, see, ball) => {
      if (gone || falling) return
      fold = next
      sheet.canvas.dataset.fold = next.toFixed(3)
      if (next <= 0) return void (sheet.canvas.style.visibility = 'hidden')
      sheet.hold(next, cx, cy, width, ball)
      sheet.canvas.style.opacity = `${see}`
      sheet.canvas.style.visibility = 'visible'
    },
    fall: (x, y, ms, done) => {
      if (gone || fold <= 0) return done()
      falling = true
      const at = sheet.canvas.dataset.at?.split(',').map(Number) ?? [x, y]
      sheet.fly({ dx: x - at[0], dy: y - at[1], lift: 0, scale: 0.45, opacity: 0, ms, ease: bezier(0.11, 0, 0.5, 0), done: () => ((gone = true), sheet.clear(), done()) })
    },
    clear: () => {
      if (gone) return
      gone = true
      sheet.clear()
    }
  }
}
