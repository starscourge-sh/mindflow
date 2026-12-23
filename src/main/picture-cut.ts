import type { Box, Scene } from './scenery'

/**
 * The part of a picture that shows once it covers a box of another shape: the one rule for every picture cut to a
 * shape, whatever draws it (the pages through lib/picture-for.ts and lib/picture-focus.ts, an engraving through
 * main/engraved.ts). No Electron in it.
 */

/** Room kept round a face so a crop shows the head, not a mask: a share of the face's own size on each side. */
const AROUND = 0.35
/** A face this small in its picture is a figure in a crowd, not a portrait: the picture reads as a scene. */
const FIGURE = 0.004
/** A face this small is a speck, or a pattern Vision took for one. */
export const SPECK = 0.0006
/** Where a person's head is in a picture taller than it is wide, as a rule: this far down it. */
const HEAD = 0.18

export const area = (box: Box): number => box.w * box.h
export const union = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map((one) => one.x))
  const y = Math.min(...boxes.map((one) => one.y))
  return { x, y, w: Math.max(...boxes.map((one) => one.x + one.w)) - x, h: Math.max(...boxes.map((one) => one.y + one.h)) - y }
}
/** What a cut is placed by: a picture's framing and its size. */
export type Framed = Pick<Scene, 'frame' | 'width' | 'height'>
/** The faces that make it a portrait: any as big as a figure's, else none. */
export const faces = (one: Framed): Box[] => (one.frame?.faces ?? []).filter((face) => area(face) >= FIGURE)

const clip = (box: Box): Box => {
  const x = Math.max(0, box.x)
  const y = Math.max(0, box.y)
  return { x, y, w: Math.min(1, box.x + box.w) - x, h: Math.min(1, box.y + box.h) - y }
}
/** Room round what a cut keeps; more above than below: the top of a head sits above the box Vision draws round a face. */
const roomy = (box: Box): Box => {
  const pad = Math.max(box.w, box.h) * AROUND
  return clip({ x: box.x - pad, y: box.y - pad * 1.4, w: box.w + pad * 2, h: box.h + pad * 2.4 })
}

/**
 * The cut for a box `aspect` wide (width over height), as shares of the picture. Its faces with room round them; faces
 * too spread for the box, the largest whole; no face, what the eye goes to first; nothing known, a picture taller than
 * its box from where a head would be (a portrait in a wide frame was all shoulders), else its middle.
 */
export function cutOf(one: Framed, aspect: number): Box {
  const own = one.width / one.height
  const [w, h] = [Math.min(1, aspect / own), Math.min(1, own / aspect)]
  const fits = (box: Box): boolean => box.w <= w && box.h <= h
  const people = faces(one).length ? faces(one) : (one.frame?.faces ?? []).filter((face) => area(face) >= SPECK)
  const largest = [...people].sort((a, b) => area(b) - area(a))[0]
  const kept = largest ? [roomy(union(people)), union(people), roomy(largest), largest].find(fits) ?? largest : one.frame?.subject
  const from = (centre: number, seen: number): number => Math.min(1 - seen, Math.max(0, centre - seen / 2))
  return { x: from(kept ? kept.x + kept.w / 2 : 0.5, w), y: from(kept ? kept.y + kept.h / 2 : h < 1 ? HEAD : 0.5, h), w, h }
}
