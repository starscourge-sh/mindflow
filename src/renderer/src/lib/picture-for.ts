import type { Box, Framing, Mood, Scene } from '../../../main/scenery'
import { area, cutOf, faces, SPECK, union, type Framed } from '../../../main/picture-cut.ts'

export { cutOf, type Framed }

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

/** One box round every face in a picture, small ones too (a painting's figures are often a fortieth of its width); null with none. */
export const facesIn = (frame: Framing): Box | null => {
  const people = frame.faces.filter((face) => area(face) >= SPECK)
  return people.length ? union(people) : null
}

/** That cut as CSS's object-position. */
export function framedAt(one: Framed, aspect: number): string {
  const { x, y, w, h } = cutOf(one, aspect)
  const share = (from: number, seen: number): string => `${(seen >= 1 ? 50 : (from / (1 - seen)) * 100).toFixed(1)}%`
  return `${share(x, w)} ${share(y, h)}`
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
  return scene && { scene, position: framedAt(scene, wanted.aspect ?? scene.width / scene.height) }
}
