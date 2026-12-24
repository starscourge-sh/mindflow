/**
 * The notch at the screen's edge: its measures, where it stands, and whether an app fills the screen beside it. Shared
 * by main (its window, index.ts) and its page (notch.tsx), and pure, so each rule is tested on its own (test/notch-place.test.ts).
 */
type Box = { x: number; y: number; width: number; height: number }
export type Side = 'left' | 'right'

/**
 * How much of it shows once it has stepped into the edge, and how far off the glass the pointer may be before it steps
 * back in. Tucked, it comes out only for a pointer on what shows, as the Dock does: it came out for one within 90 points,
 * over the button that pointer was on its way to (a video's own menu; the owner, 22 Dec: "opens too early").
 */
export const TUCK = { shows: 9, leave: 16 }
/** Whether the pointer keeps the notch out of the edge: `inward` from the screen's edge, `off` how far below the notch's middle (above it, less than none); `above`: the session timer's room at its top. */
export const holdsOut = (out: boolean, inward: number, off: number, rings: number, above = 0): boolean =>
  inward <= (out ? NOTCH.wide + TUCK.leave : TUCK.shows) && off <= notchTall(rings) / 2 + (out ? TUCK.leave : 0) && -off <= notchTall(rings) / 2 + above + (out ? TUCK.leave : 0)

/** The strip of glass: this wide, its rings 40 points across and 8 apart, 8 from its ends, its flares where it meets the edge 14. */
export const NOTCH = { wide: 54, ring: 40, gap: 8, pad: 8, flare: 14, card: 336 }
/**
 * Its one window, never resized: room on its inner side for a name at its widest, and above and below the middle for a
 * goal's whole card hung from a notch at the screen's very end. The notch's middle is always the window's, so carrying
 * it moves the window alone and nothing in it.
 */
export const NOTCH_WINDOW = { width: 460, height: 800 }
/** How far a ring's top is from the one above it. */
export const STEP = NOTCH.ring + NOTCH.gap
/** What the session timer adds at the top of the strip: its ring, and a faint line between it and the goals. The rings under it stay where they are. */
export const TIMER_ROOM = 58
/** The notch's height with this many rings and the “+” under them. */
export const notchTall = (rings: number): number => (rings + 1) * STEP - NOTCH.gap + 2 * NOTCH.pad

/** The notch's middle, held where the whole of it (its flares too) is on the screen. Never carried: the screen's middle. */
export function notchMiddle(wanted: number | null, rings: number, area: Box, above = 0): number {
  const half = notchTall(rings) / 2 + NOTCH.flare
  return Math.round(Math.max(area.y + half + above, Math.min(wanted ?? area.y + area.height / 2, area.y + area.height - half)))
}

/**
 * From where to where the glass reaches, swollen to hold a card this tall: about the same middle, so no ring moves, and
 * slid along only as far as the screen's ends (`room`, in the same measure as `middle`) ask. With the session timer on
 * it (`above`), its room is on top of that; its own card, open (`timer`, how tall), hangs down from there.
 */
export function notchSpan(middle: number, rings: number, card: number, room: [number, number] | null, above = 0, timer = 0): { top: number; bottom: number } {
  const half = notchTall(rings) / 2
  const top = Math.min(middle - Math.max(half, card / 2), middle - half - above)
  const tall = Math.max(middle + Math.max(half, card / 2) - top, timer)
  const held = room ? Math.max(room[0] + NOTCH.flare, Math.min(top, room[1] - NOTCH.flare - tall)) : top
  return { top: held, bottom: held + tall }
}

/**
 * Whether an app's window fills the screen up to this edge: it comes within 24 points of it (a tiling window manager
 * leaves a gap), and covers nine tenths of the height and half the width, so two apps tiled side by side count too.
 */
export const fillsEdge = (windows: Box[], area: Box, side: Side): boolean =>
  windows.some((one) => {
    const left = Math.max(one.x, area.x)
    const right = Math.min(one.x + one.width, area.x + area.width)
    const tall = Math.min(one.y + one.height, area.y + area.height) - Math.max(one.y, area.y)
    const reaches = side === 'right' ? right >= area.x + area.width - 24 : left <= area.x + 24
    return reaches && right - left >= area.width / 2 && tall >= area.height * 0.9
  })

/**
 * Whether an app is full screen on this display (a film, a talk): a window of it covers the whole of it, the menu bar's
 * room too. Beside a camera notch the window starts under it, where a menu bar left showing would hold it lower still.
 */
export const coversScreen = (windows: Box[], screen: Box, area: Box, notch = 0): boolean =>
  windows.some((one) => one.x <= screen.x && one.x + one.width >= screen.x + screen.width && one.y + one.height >= screen.y + screen.height
    && (one.y <= screen.y || (one.y <= screen.y + notch && one.y < area.y)))
