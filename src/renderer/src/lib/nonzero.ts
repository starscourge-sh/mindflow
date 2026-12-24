/**
 * The zero rule (work list 311, owner 1 Dec: "why would you still go through the trouble of showing wrapped figures of
 * items that are already 0"): a figure or card with nothing in it is left out, never drawn as "0": the figures with
 * something in them, in the order given.
 */
export const nonZero = <T extends { n: number }>(figures: T[]): T[] => figures.filter((one) => Number.isFinite(one.n) && one.n > 0)
