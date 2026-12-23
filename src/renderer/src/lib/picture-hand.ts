/**
 * The sums of turning, mirroring and sizing something by hand (components/image/picture-hands.ts): a note's picture
 * and a sticker alike. Angles are in degrees, clockwise; what is kept is always between -180 and 180.
 */
const wrap = (angle: number): number => ((((angle % 360) + 540) % 360) + 360) % 360 - 180

/** The same angle, as it is kept and said. */
export const near = (angle: number): number => (wrap(angle) === -180 ? 180 : wrap(angle))

/** `to` as the number nearest `from` that is the same angle, so a turn goes the short way round. */
export const shortWay = (from: number, to: number): number => from + wrap(to - from)

/**
 * Near straight it holds a little: the first degree and a half to either side is straight, and by four and a half the
 * hand has all of it back, so nothing jumps on the way out.
 */
export const eased = (angle: number): number => {
  const whole = Math.round(angle / 360) * 360
  const far = Math.abs(angle - whole)
  return far >= 4.5 ? angle : whole + Math.sign(angle - whole) * Math.max(0, far - 1.5) * 1.5 || 0
}

/** With ⇧, the fifteenth nearest to where the hand is. */
export const fifteenth = (angle: number): number => Math.round(angle / 15) * 15

/** The next multiple of five that way (⌥[ and ⌥]): 7 goes to 10, or back to 5. */
export const nextFive = (angle: number, way: 1 | -1): number => near(way > 0 ? Math.floor(angle / 5 + 1.0001) * 5 : Math.ceil(angle / 5 - 1.0001) * 5)

/** An angle as it is said: “−11°” to the left, “11°” to the right. */
export const signed = (angle: number): string => {
  const whole = Math.round(near(angle))
  return `${whole < 0 ? '−' : ''}${Math.abs(whole)}°`
}

/** What a turn did, for its notice. */
export const turnSaid = (angle: number): string => (Math.round(near(angle)) === 0 ? 'Set straight' : `Turned to ${signed(angle)}`)

/** Which way round it is, as it is kept: neither, one or both. */
export type Mirror = 'x' | 'y' | 'xy' | null
export const mirrored = (now: Mirror, axis: 'x' | 'y'): Mirror => {
  const x = !!now?.includes('x') !== (axis === 'x')
  const y = !!now?.includes('y') !== (axis === 'y')
  return x ? (y ? 'xy' : 'x') : y ? 'y' : null
}
export const mirrorSaid = (now: Mirror, axis: 'x' | 'y'): string =>
  now?.includes(axis) ? 'No longer mirrored' : axis === 'x' ? 'Mirrored left to right' : 'Mirrored top to bottom'

/** A width taken by a corner, as the share of its column it is kept as; within a hair of Small, Medium or Full width, that. */
export const widthKept = (wide: number, column: number): string => {
  const share = Math.max(1, Math.min(100, (wide / Math.max(1, column)) * 100))
  const named = [35, 60, 100].find((one) => Math.abs(one - share) < 1.2)
  return `${named ?? Math.round(share * 10) / 10}%`
}
