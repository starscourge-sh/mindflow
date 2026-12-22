/** A place to drop a pane, across the page: which side of a pane it opens on, where among the panes, and its left edge and width. */
export type DropPlace = { side: 'left' | 'between' | 'right'; at: number; left: number; width: number }

/** How far a place sits in from the page's side. */
const INSET = 24
/** The least room between two places. */
const AIR = 12
/** The least a place is wide: "Open between" on two lines. */
const LEAST = 96

/**
 * The places for a page from `left` to `right` with a pane's edge at each of `edges`: one at each side, one on each
 * edge. One width for all of them (the owner, 29 Nov: "why are they uneven?"): the full one where they stand apart at
 * it, else the widest that keeps them apart. At one width whatever the panes' own, three panes in a small window had
 * four places lying over each other, "Open betwe" under "Open on the right" (22 Dec frames). Where the panes run wider
 * than the page and scroll, an edge too near the page's side or out of sight has no place: the side's own is there.
 */
export function dropPlaces(left: number, right: number, edges: number[]): DropPlace[] {
  const full = Math.max(180, Math.min(320, (right - left) * 0.24))
  // How wide each place may be for the one before it, and the last for the page's right one.
  const widthFor = (at: { x: number }[]): number =>
    at.length
      ? Math.min(full, (at[0].x - left - INSET - AIR) / 1.5, (right - INSET - AIR - at[at.length - 1].x) / 1.5, ...at.slice(1).map((one, i) => one.x - at[i].x - AIR))
      : Math.min(full, (right - left - 2 * INSET - AIR) / 2)
  const fit = (x: number): boolean => widthFor([{ x }]) >= LEAST
  const shown = edges.map((x, i) => ({ x, at: i + 1 })).filter((one) => fit(one.x))
  const width = Math.max(LEAST, Math.floor(widthFor(shown)))
  return [
    { side: 'left', at: 0, left: left + INSET, width },
    ...shown.map((one): DropPlace => ({ side: 'between', at: one.at, left: one.x - width / 2, width })),
    { side: 'right', at: edges.length + 1, left: right - INSET - width, width }
  ]
}
