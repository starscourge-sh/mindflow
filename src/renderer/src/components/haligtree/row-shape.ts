import type { CSSProperties } from 'react'

/**
 * One shape for every row in a list of notes: a page, a page in a group, a
 * group's heading and a folded group. Its box sits on the list's box edge
 * (the list's own list-edge margin), its tile and words start on the ink edge,
 * and the box (a menu line's small corners: the owner, 16 Dec, "reduce the highlight border radius") is what lights on hover, what the focus ring outlines and, for
 * a group, what its panel is drawn round.
 */
export const ROW_SHAPE = 'group/row relative flex w-full items-center gap-2.5 rounded-sm list-ink text-left'
/**
 * A row's padding and its least height: a page's title line (1.25rem), the
 * gap and the quiet line under it (1rem), so a one-line row is as tall as a
 * page's two-line row. A group's heading is a slimmer bar (kept-groups.tsx).
 */
export const ROW_PAD = 'py-1.5 min-h-[calc(1.25rem+0.125rem+1rem+0.75rem)]'
/**
 * The square an icon or picture sits in at a row's start: level with the top of the row's words, never centred on a row
 * of two or three lines (the owner, 4 Dec: "always justify start ... icon/image needs to align with start of its content").
 */
export const ROW_TILE = 'relative flex size-9 shrink-0 self-start items-center justify-center overflow-hidden rounded-md'
export const tileTint = (tint?: string | null): CSSProperties => ({
  background: tint ? `color-mix(in srgb, ${tint} 9%, var(--accent))` : 'var(--accent)',
  // A fine edge of its own, so it keeps its shape on a row lit in the same fill (the owner, 24 Nov: on a picked row the
  // question's tile melted into the highlight).
  boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent)'
})
/**
 * A picked row, in every list that picks several: one quiet fill in the accent, no outline, and picked rows one under
 * another joined into one run with only its outer corners round (main.css `.mf-picked`, its place in the run from
 * lib/picked-run.ts as `data-run`). Seven picked rows were seven boxes each in its own bright ring (the owner, 18 Dec).
 * The one look: a list never draws a picked row its own way.
 */
export const PICKED = 'mf-picked'
