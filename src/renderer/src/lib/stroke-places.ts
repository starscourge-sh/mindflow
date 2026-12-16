/**
 * Where each stroke of a row stands (the Journal's year, a book's page strip;
 * drawn by components/haligtree/time-strokes.tsx). One rule: the strokes stand
 * on the screen's own pixels at one whole pitch, and what is left over goes
 * where a gap means something (between two months), never into a gap between
 * two days. Everything that asks where a stroke is asks here: the drawing,
 * the names and words set at a stroke, the pointer, the pan, the pinch and the
 * swell. Rounding a stretched, fractional pitch onto pixels drew some gaps a
 * pixel wider than their neighbours at most widths (the owner, 5 Dec: "why
 * the gap?"; 16 Dec: "why do weird gaps appear sometimes, + inconsistent
 * width and cert zooms").
 */

/** A stroke's width and the least gap between two, in CSS px; on the screen each is a whole number of its pixels. */
export const STROKE = 1
export const GAP = 1

export type Places = {
  /** Screen pixels in a CSS px. */
  scale: number
  /** In whole screen pixels: a stroke's width, the step from one stroke to the next, and what a group stands further off than a step. */
  stroke: number; pitch: number; space: number
  /** How many strokes each group holds (a month's days); one group for a plain row. */
  groups: readonly number[]
  count: number
  /** A stroke's left edge in whole screen pixels from the row's start; the row's whole width the same way. */
  px: (i: number) => number
  span: number
  /** The same in CSS px, for the page: a stroke's left edge, its width, the pitch and the row's width. */
  x: (i: number) => number
  wide: number
  step: number
  width: number
  /** The stroke nearest a place along the row (CSS px), and the same or null past either end: what a pointer is on. */
  near: (x: number) => number
  at: (x: number) => number | null
}

/** A stroke and the least pitch on a screen, in its own pixels: never thinner than one, never closer than one. */
const strokeOn = (scale: number): number => Math.max(1, Math.round(STROKE * scale))
const leastPitch = (scale: number): number => strokeOn(scale) + Math.max(1, Math.round(GAP * scale))

/** A row at a pitch and a group space, both in whole screen pixels. */
export function places(groups: readonly number[], pitch: number, space: number, scale: number): Places {
  const stroke = strokeOn(scale)
  // Each group's first stroke.
  const firsts: number[] = []
  let count = 0
  for (const one of groups) (firsts.push(count), (count += one))
  const groupOf = (i: number): number => { let g = 0; while (g + 1 < firsts.length && firsts[g + 1] <= i) g++; return g }
  const px = (i: number): number => i * pitch + groupOf(i) * space
  const span = count ? px(count - 1) + stroke : 0
  const near = (x: number): number => {
    const mid = x * scale - stroke / 2
    // The group whose strokes lie nearest: past half the space before a group, it is that group's.
    let g = 0
    while (g + 1 < firsts.length && mid >= px(firsts[g + 1]) - (pitch + space) / 2) g++
    const last = (g + 1 < firsts.length ? firsts[g + 1] : count) - 1
    return Math.max(firsts[g], Math.min(last, firsts[g] + Math.round((mid - px(firsts[g])) / pitch)))
  }
  const reach = (pitch - stroke) / 2
  return {
    scale, stroke, pitch, space, groups, count, px, span,
    x: (i) => px(i) / scale, wide: stroke / scale, step: pitch / scale, width: span / scale, near,
    at: (x) => (count && x * scale >= -reach && x * scale < span + reach ? near(x) : null)
  }
}

/** The narrowest a row of these groups can be, in CSS px: every stroke at the least pitch, one empty place between two groups. */
export const least = (groups: readonly number[], scale: number): number => fit(groups, 0, scale).width

/**
 * The groups as rows filling `room`: one row when they fit, else cut into two, three or four bands of whole groups (the
 * year, in bands of months). Every band stands at the one pitch, the longest band's, so no band is drawn denser than
 * the next; each then fills the room with its own groups' spaces.
 */
export function bands(groups: readonly number[], room: number, scale: number): Places[] {
  const cut = (n: number): number[][] => Array.from({ length: n }, (_, b) => groups.slice((b * groups.length) / n, ((b + 1) * groups.length) / n))
  const parts = cut([1, 2, 3, 4].find((n) => !room || cut(n).every((band) => least(band, scale) <= room)) ?? 4)
  const pitch = Math.min(...parts.map((band) => fit(band, room, scale).pitch))
  return parts.map((band) => fit(band, room, scale, pitch))
}

/**
 * A row filling `room` CSS px: the widest whole pitch that fits with one empty place between two groups (as a printed
 * year planner parts its months), and what is then left shared equally between the groups, to the screen pixel. Under
 * one pixel a space is left at the row's end. How far apart the groups stand is not a free choice: a pitch one pixel
 * wider needs a pixel more for every stroke, so until the card is that much wider the spaces take it, each up to the
 * strokes there are to a space in screen pixels (34 for the year's twelve months), and then the pitch steps up and they
 * close again.
 */
export function fit(groups: readonly number[], room: number, scale: number, /** A pitch not to pass, in screen pixels: the one its fellow bands stand at. */ atMost = Infinity): Places {
  const stroke = strokeOn(scale)
  const count = groups.reduce((sum, one) => sum + one, 0)
  const spaces = Math.max(0, groups.length - 1)
  const steps = Math.max(1, count - 1 + spaces)
  const pitch = Math.max(leastPitch(scale), Math.min(atMost, Math.floor((Math.floor(room * scale) - stroke) / steps)))
  const spare = Math.max(0, Math.floor(room * scale) - stroke - steps * pitch)
  return places(groups, pitch, spaces ? pitch + Math.floor(spare / spaces) : 0, scale)
}

/** The row pinched to `z` times its resting pitch: the pitch steps through whole screen pixels and the groups' spaces grow with it. */
export function zoomed(rest: Places, z: number): Places {
  const pitch = Math.max(leastPitch(rest.scale), Math.round(rest.pitch * z))
  return pitch === rest.pitch ? rest : places(rest.groups, pitch, Math.round((rest.space * pitch) / rest.pitch), rest.scale)
}

/**
 * A plain strip of at most `most` strokes in `room` CSS px (a book's pages, a stroke for each stretch of them): a stroke
 * for each when they fit at a whole pitch with less than a pitch left over, else as many as fill the room at the next
 * pitch. Either way the strip ends less than one pitch short of its room, the only place its remainder goes.
 */
export function strip(most: number, room: number, scale: number): Places {
  const stroke = strokeOn(scale)
  const free = Math.max(0, Math.floor(room * scale) - stroke)
  const all = Math.max(1, most)
  const each = all > 1 ? Math.floor(free / (all - 1)) : leastPitch(scale)
  if (each >= leastPitch(scale) && free - (all - 1) * each < each) return places([all], each, 0, scale)
  const pitch = Math.max(leastPitch(scale), each + 1)
  return places([Math.max(1, Math.min(all, Math.floor(free / pitch) + 1))], pitch, 0, scale)
}

/** How far apart, in CSS px, the swell stands the strokes by the pointer; over how many strokes it falls off; and the furthest a stroke can be moved from. */
const APART = 5
const FALL = 3
export const FAN_REACH = 64

/**
 * The swell's spread: how far each stroke near stroke `c` moves aside, in whole screen pixels, at `a` of the way in
 * (0 to 1). Counted outward from the pointed-at stroke, which stays where it is: each gap is given whole pixels, more
 * the nearer, and the gaps after them give one pixel back each until all of it is returned, so what is added to a gap
 * only ever falls going outward and no stroke past the last of those moves. A row with no pixel to give between two
 * strokes, or already `APART` apart, does not spread; a side with no room for the whole of it spreads less.
 */
export function fan(row: Places, c: number, a: number): { first: number; by: number[] } {
  const most = Math.max(0, Math.round(APART * row.scale) - row.pitch)
  const side = (room: number): number[] => {
    if (row.pitch - row.stroke < 2) return []
    for (let top = most; top > 0; top--) {
      const moved: number[] = []
      let sum = 0
      for (let k = 1; k <= FAN_REACH; k++) {
        const more = Math.round(Math.max(0, Math.min(1, a)) * top * Math.exp(-(k * k) / (2 * FALL * FALL)))
        if (more <= 0) break
        moved.push((sum += more))
      }
      if (moved.length + sum > Math.min(room, FAN_REACH)) continue
      while (sum > 0) moved.push(--sum)
      return moved
    }
    return []
  }
  const left = side(c)
  const right = side(row.count - 1 - c)
  return { first: c - left.length, by: [...left.map((by) => -by).reverse(), 0, ...right] }
}
