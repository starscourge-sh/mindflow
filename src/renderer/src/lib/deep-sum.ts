/**
 * What each one of a tree holds with all inside it, by its own number (a folder's notes, a project's open tasks): the
 * whole list added up in one pass and kept with that list. Each row used to add up its own by going through the whole
 * list again, and again for everything inside it: a sidebar full of folders did so at every card answered in Review.
 */
export function deepSum<T extends { id: string; parent?: string | null }>(own: (one: T) => number): (all: T[], id: string) => number {
  const kept = new WeakMap<T[], Map<string, number>>()
  return (all, id) => {
    let sums = kept.get(all)
    if (!sums) {
      kept.set(all, (sums = new Map()))
      const byId = new Map(all.map((one) => [one.id, one]))
      for (const one of all) {
        // Itself, and everything it lies in. A tree that runs in a ring is gone round once.
        const seen = new Set<string>()
        for (let at: T | undefined = one; at && !seen.has(at.id); at = at.parent ? byId.get(at.parent) : undefined) {
          seen.add(at.id)
          sums.set(at.id, (sums.get(at.id) ?? 0) + own(one))
        }
      }
    }
    return sums.get(id) ?? 0
  }
}
