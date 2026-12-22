import type { CSSProperties } from 'react'

/**
 * The cut edge of a stamp or a ticket, worked out as a line to draw and as a mask. In a file that needs no other: the
 * postcard cuts its own edge as it loads, and asked of digest-prints.tsx, which can still be loading then, it threw
 * "Cannot access 'cutTo' before initialization" as the dev app took in a change (22 Dec).
 */
type Point = [number, number]
/** One side of a cut shape: where it is `t` of the way along, and how long it is. Sides run clockwise. */
type Side = { at: (t: number) => Point; long: number }
const line = (a: Point, b: Point): Side => ({ at: (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], long: Math.hypot(b[0] - a[0], b[1] - a[1]) })
/** A perforated edge: half-round bites walked evenly round any shape, `pitch` apart, the last paper between them left flat. */
export const bitten = (sides: Side[], pitch: number, bite = 0.29): string => {
  let d = ''
  const put = ([x, y]: Point): string => `${x.toFixed(2)} ${y.toFixed(2)}`
  for (const side of sides) {
    d += `${d ? 'L' : 'M'}${put(side.at(0))}`
    const n = Math.max(1, Math.round(side.long / pitch))
    const half = (bite * pitch) / side.long
    const r = (bite * pitch).toFixed(2)
    for (let i = 0; i < n; i++) d += `L${put(side.at((i + 0.5) / n - half))}A${r} ${r} 0 0 0 ${put(side.at((i + 0.5) / n + half))}`
  }
  return `${d}Z`
}
export const sheet = (w: number, h: number): Side[] => [line([0, 0], [w, 0]), line([w, 0], [w, h]), line([w, h], [0, h]), line([0, h], [0, 0])]
/** A round-topped ticket: its arch is a half circle as wide as it is. */
export const arch = (w: number, h: number): Side[] => {
  const r = w / 2
  return [{ at: (t) => [r - r * Math.cos(Math.PI * t), r - r * Math.sin(Math.PI * t)], long: Math.PI * r }, line([w, r], [w, h]), line([w, h], [0, h]), line([0, h], [0, r])]
}
/** A card with a stamp's edge, as the postcard is cut: its outline in its own `w` by `h`. */
export const stampEdge = (w: number, h: number, pitch: number): string => bitten(sheet(w, h), pitch)

/** The same cut, as a mask for whatever is printed on the sheet or worn into it. */
export const cutTo = (d: string, w: number, h: number): CSSProperties => {
  const image = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`
  return { maskImage: image, maskSize: '100% 100%', maskRepeat: 'no-repeat' }
}
