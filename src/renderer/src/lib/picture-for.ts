import type { Box, Mood, Scene } from '../../../main/scenery'

/**
 * The owner's open art, used properly (item 306): a picture chosen by what it is (a portrait, or a scene without
 * people), and the crop that never cuts through a face. Each scenery picture carries how Vision framed it on this Mac
 * (main/scenery.ts `frame`: every face, the box the eye goes to first, three main colours), worked out once when its
 * copy is made.
 *
 * Where it is used: every scenery picture's crop (scenery.tsx `at`, which places the Day, Week and Month banners,
 * pages' covers, rest pages and Focus), and a wide place never takes a picture whose face a strip would cut
 * (scenery.tsx `choose`). `pictureFor` is for pages that want a person or a place: the evening page's night
 * painting (`pictureFor(scenes, { kind: 'scene', mood: 'night', seed: day, aspect })`), the digest's people page
 * (`kind: 'portrait'`).
 */

/** A face this small in its picture is a figure in a crowd, not a portrait: the picture reads as a scene. */
const FIGURE = 0.004
/** Room kept round a face so a crop shows the head, not a mask: a share of the face's own size on each side. */
const AROUND = 0.35

const area = (box: Box): number => box.w * box.h
const union = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map((one) => one.x))
  const y = Math.min(...boxes.map((one) => one.y))
  return { x, y, w: Math.max(...boxes.map((one) => one.x + one.w)) - x, h: Math.max(...boxes.map((one) => one.y + one.h)) - y }
}
/** The faces that make it a portrait: any as big as a figure's, else none. */
const faces = (scene: Scene): Box[] => (scene.frame?.faces ?? []).filter((one) => area(one) >= FIGURE)

/** What the crop must keep whole: the faces with room round them, else the subject, else nothing (centred). */
export function keep(scene: Scene): Box | null {
  const people = faces(scene)
  if (people.length) {
    const all = union(people)
    const pad = Math.max(all.w, all.h) * AROUND
    // More room above than below: the top of a head sits above the box Vision draws round a face.
    return clip({ x: all.x - pad, y: all.y - pad * 1.4, w: all.w + pad * 2, h: all.h + pad * 2.4 })
  }
  return scene.frame?.subject ?? null
}
const clip = (box: Box): Box => {
  const x = Math.max(0, box.x)
  const y = Math.max(0, box.y)
  return { x, y, w: Math.min(1, box.x + box.w) - x, h: Math.min(1, box.y + box.h) - y }
}

/**
 * Where a picture sits when it covers a box `aspect` wide (width over height), as CSS's object-position: the part the
 * crop must keep centred as nearly as the picture allows. Null when there is nothing to centre on (no framing yet).
 */
export function framedAt(scene: Scene, aspect: number): string | null {
  const roomy = keep(scene)
  if (!roomy || !scene.width || !scene.height) return null
  const own = scene.width / scene.height
  // The share of the picture's width and height that shows once it covers the box.
  const seenW = Math.min(1, aspect / own)
  const seenH = Math.min(1, own / aspect)
  // A strip too narrow for the room round a face is centred on the faces themselves, so they at least stay whole.
  const people = faces(scene)
  const box = people.length && (roomy.w > seenW || roomy.h > seenH) ? union(people) : roomy
  const along = (centre: number, seen: number): number => (seen >= 1 ? 50 : (Math.min(1 - seen, Math.max(0, centre - seen / 2)) / (1 - seen)) * 100)
  return `${along(box.x + box.w / 2, seenW).toFixed(1)}% ${along(box.y + box.h / 2, seenH).toFixed(1)}%`
}

/** Whether a box `aspect` wide shows every face whole (a picture with none always fits). */
export function facesFit(scene: Scene, aspect: number): boolean {
  const people = faces(scene)
  if (!people.length || !scene.width || !scene.height) return true
  const all = union(people)
  const own = scene.width / scene.height
  return all.w <= Math.min(1, aspect / own) && all.h <= Math.min(1, own / aspect)
}

/** How far apart two colours look, roughly (by their red, green and blue, weighted as the eye weighs them). */
const apart = (a: string, b: string): number => {
  const [r1, g1, b1] = [1, 3, 5].map((at) => parseInt(a.slice(at, at + 2), 16))
  const [r2, g2, b2] = [1, 3, 5].map((at) => parseInt(b.slice(at, at + 2), 16))
  return Math.sqrt(2 * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + 3 * (b1 - b2) ** 2)
}
/** A number from words, the same every time, so a seed always picks the same picture. */
const hash = (text: string): number => {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return n >>> 0
}

export type Wanted = {
  kind: 'portrait' | 'scene'
  /** The light it should have; any when none of that mood is there. */
  mood?: Mood
  /** A colour it should lean to ('#1d2a44'): the nearest third of the pictures, by their main colours. */
  colour?: string
  /** The same seed, the same picture (a day, a person's name). */
  seed: string
  /** The box it will fill, width over height: no picture whose faces it would cut. */
  aspect?: number
}

/** A picture of the kind wanted and where it sits in its box, or null when the folders hold none of that kind. */
export function pictureFor(scenes: Scene[], wanted: Wanted): { scene: Scene; position: string } | null {
  const framed = scenes.filter((one) => one.frame)
  let pool = framed.filter((one) => (wanted.kind === 'portrait' ? faces(one).length > 0 : faces(one).length === 0))
  if (wanted.aspect) pool = pool.filter((one) => facesFit(one, wanted.aspect!))
  if (wanted.mood && pool.some((one) => one.mood === wanted.mood)) pool = pool.filter((one) => one.mood === wanted.mood)
  if (wanted.colour) {
    const near = (one: Scene): number => Math.min(...(one.frame!.colours.length ? one.frame!.colours : [one.color]).map((colour) => apart(colour, wanted.colour!)))
    pool = [...pool].sort((a, b) => near(a) - near(b)).slice(0, Math.max(1, Math.ceil(pool.length / 3)))
  }
  const scene = pool.reduce<Scene | null>((top, one) => (!top || hash(`${wanted.seed}:${one.id}`) > hash(`${wanted.seed}:${top.id}`) ? one : top), null)
  return scene && { scene, position: framedAt(scene, wanted.aspect ?? scene.width / scene.height) ?? 'center' }
}
