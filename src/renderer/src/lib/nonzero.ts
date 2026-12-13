/**
 * The zero rule (work list 311, owner 1 Dec: "why would you still go through the trouble of showing wrapped figures of
 * items that are already 0"): a figure, card, page or share line with nothing in it is left out, never drawn as "0". A
 * headline takes the strongest fact that is not zero, the facts given strongest first. One helper, used by Stats, the
 * digest and its share line, and tab counts.
 */
export type Figure = { n: number; one: string; many: string }

/** The figures with something in them, in the order given. */
export const nonZero = <T extends { n: number }>(figures: T[]): T[] => figures.filter((one) => Number.isFinite(one.n) && one.n > 0)

/** The strongest figure that is not zero (the first given), or null when all are. */
export const strongest = <T extends { n: number }>(figures: T[]): T | null => nonZero(figures)[0] ?? null

/** A figure said: "3 notes", "1 note". */
// A no-break space keeps the figure on its word's line: "4 things caught, 1" ended a line with "page begun" under it.
export const said = ({ n, one, many }: Figure): string => `${n.toLocaleString('en-GB')}\u00a0${n === 1 ? one : many}`

/**
 * A span with too little for a ceremony, said plainly: "A quiet week: 3 notes, nothing reviewed". `nothing` names what
 * was not done at all (the first one only), so the quiet reads as true and not as an empty page.
 */
export const quietLine = (span: string, figures: Figure[], nothing: string[]): string => {
  const parts = [...nonZero(figures).map(said), ...(nothing.length ? [`nothing ${nothing[0]}`] : [])]
  return `A quiet ${span}${parts.length ? `: ${parts.join(', ')}` : ''}.`
}
