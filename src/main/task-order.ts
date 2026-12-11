/**
 * One order for every task (item 40). A task's `sort_order` is one number, shared by every list it can stand in, so a
 * drop must never number the rows it can see 0 to n again: a task placed in another list with the same number would
 * then land among them. A drop instead leaves every number that is still in the right order alone and writes a number
 * between its neighbours' for the rows that are out of place (one row, for a single drag). Plain functions with no
 * Electron in them, read by Tasks and the main process alike.
 */

/** The rows to give a number, and the number each gets: rows in `order` (the order they now stand), `now` what each has. */
export function orderNumbers(order: readonly string[], now: ReadonlyMap<string, number | null | undefined>): Map<string, number> {
  const out = new Map<string, number>()
  const n = order.length
  const value = (at: number): number | null => {
    const one = now.get(order[at])
    return typeof one === 'number' && Number.isFinite(one) ? one : null
  }
  // The most rows that already stand in strictly rising order are kept as they are (a longest rising run), so one row
  // dragged far changes one number, however many rows it passed.
  const tails: number[] = []
  const before: number[] = new Array(n).fill(-1)
  for (let at = 0; at < n; at++) {
    const one = value(at)
    if (one === null) continue
    let low = 0
    let high = tails.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (value(tails[mid])! < one) low = mid + 1
      else high = mid
    }
    before[at] = low > 0 ? tails[low - 1] : -1
    tails[low] = at
  }
  const kept: (number | null)[] = new Array(n).fill(null)
  for (let at = tails.length ? tails[tails.length - 1] : -1; at >= 0; at = before[at]) kept[at] = value(at)

  for (let from = 0; from < n; ) {
    if (kept[from] !== null) {
      from++
      continue
    }
    let to = from
    while (to < n && kept[to] === null) to++
    const count = to - from
    const prev = from > 0 ? kept[from - 1] : null
    const next = to < n ? kept[to] : null
    // Between its neighbours; past the last, one more each; before the first, one less each; nothing numbered yet, 0 to n.
    const step = prev !== null && next !== null ? (next - prev) / (count + 1) : 1
    const base = prev !== null ? prev : next !== null ? next - count - 1 : -1
    // No room left between two numbers (halved too often): number every row again, as a first order is.
    if (step < 1e-6) return new Map(order.map((id, at) => [id, at]))
    for (let t = 0; t < count; t++) out.set(order[from + t], base + step * (t + 1))
    from = to
  }
  return out
}
