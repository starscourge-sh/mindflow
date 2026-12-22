/** A near copy: two pictures whose prints are this close are the same picture, give or take a cursor, a clock or a crop. */
export const NEAR = 0.35

/** Whether two prints are nearer than NEAR: given up as soon as they are too far, after a few numbers for most pairs. */
const near = (a: Float32Array, b: Float32Array): boolean => {
  if (!a.length || a.length !== b.length) return false
  let sum = 0
  for (let i = 0; i < a.length; ) {
    for (const end = Math.min(i + 16, a.length); i < end; i++) sum += (a[i] - b[i]) ** 2
    if (sum >= NEAR * NEAR) return false
  }
  return true
}

/**
 * Near copies, each group in the order given, only groups of two or more. Every picture is held against every other, so
 * the thread takes a breath after each few milliseconds of it: in one go, 1,588 pictures held every window for four
 * seconds as Files opened (22 Dec).
 */
export async function nearCopies(prints: [name: string, print: Float32Array][]): Promise<string[][]> {
  const taken = new Set<string>()
  const groups: string[][] = []
  let since = performance.now()
  for (const [name, one] of prints) {
    if (taken.has(name)) continue
    if (performance.now() - since > 8) {
      await new Promise((next) => setImmediate(next))
      since = performance.now()
    }
    const group = [name, ...prints.filter(([other, two]) => other !== name && !taken.has(other) && near(one, two)).map(([other]) => other)]
    if (group.length < 2) continue
    for (const each of group) taken.add(each)
    groups.push(group)
  }
  return groups
}
