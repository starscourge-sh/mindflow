import type { Scene } from '../../../main/scenery'
import { cutOf, faces, union, type Framed } from '../../../main/picture-cut.ts'

export { cutOf, type Framed }

/**
 * The crop that never cuts through a face (item 306). Each scenery picture carries how Vision framed it on this Mac
 * (main/scenery.ts `frame`: every face, the box the eye goes to first, three main colours), worked out once when its
 * copy is made. Every scenery picture's crop asks here (scenery.tsx `at`, which places the Day, Week and Month banners,
 * pages' covers, rest pages and Focus), and a wide place never takes a picture whose face a strip would cut
 * (scenery.tsx `choose`).
 */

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
