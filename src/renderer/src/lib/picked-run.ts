/**
 * Where a picked row stands among the picked rows next to it, as Finder draws a picked run: one joined fill, only the
 * run's outer corners round (the owner, 18 Dec: seven picked rows read as "a wall of yellow", each its own box with its
 * own outline). The row says it in `data-run` beside its `data-picked`, and main.css (`.mf-picked`) draws it: the one
 * look every list's picked rows share. qa/folders.mjs measures it in a folder.
 *
 * - 'first': a picked row under it, so its foot is square and its fill runs on into the gap;
 * - 'mid': picked rows on both sides;
 * - 'last': a picked row over it, so its head is square;
 * - undefined: picked alone, or not picked.
 */
export type Run = 'first' | 'mid' | 'last'

/** A row's place in its run, from whether the rows over and under it are picked. */
export const runOf = (picked: boolean, above: boolean, below: boolean): Run | undefined =>
  !picked ? undefined : above ? (below ? 'mid' : 'last') : below ? 'first' : undefined

/** The run of the row at `at` in a list drawn top to bottom, one row a line. */
export const runAt = <T>(list: readonly T[], at: number, picked: (one: T) => boolean): Run | undefined =>
  runOf(picked(list[at]), at > 0 && picked(list[at - 1]), at < list.length - 1 && picked(list[at + 1]))
