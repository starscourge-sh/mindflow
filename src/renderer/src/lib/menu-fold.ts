/**
 * Never a group or a submenu of one line (the owner, 21 Nov; again 17 Dec: "dig deeper", and a list of them: a done
 * task's “Move to…” and “Do”, a question's “Make it”, the tab bar's “Split”, the Bin alone at the foot of every
 * “⋯”). Whatever a menu left out where it opened, what stays is folded so:
 * - a submenu holding one line shows that line in its place (a done task's “Move to…” with only “Move to project…”).
 *   Where its lines are the person's own names (groups, folders, sections), `alone` is what choosing one does, said
 *   before the name: “Move to “Space””, never a line that says only “Space”;
 * - an island holding one line joins the group above it, as its last line (the tab's “Move to a new split” under “Tab”),
 *   or with none above, the group below it, as its first; with no group beside it, it stands as a plain line. A lone row
 *   of picks (a task's priorities) keeps its group and name: the name says what they are;
 * - the Bin (a line that takes the thing away) is the last line of the last group, in its red, never a group of its own.
 * Pure, over the menu's shape only, so row-menu.tsx's `fits`, the note's “⋯” (note-extras.tsx) and the test share it.
 */
type Island = { island: string; rows: unknown[]; said?: boolean }
const real = (one: unknown): boolean => !!one && one !== 'separator' && !(typeof one === 'object' && 'heading' in one)
const isIsland = (one: unknown): one is Island => !!one && typeof one === 'object' && 'island' in one
const picks = (one: unknown): boolean => !!one && typeof one === 'object' && ('swatches' in one || 'panel' in one)
/** A group a line can join: an island that is more than a row of picks. */
const joinable = (one: unknown): one is Island => isIsland(one) && one.rows.some((row) => real(row) && !picks(row))
/** A line about picking in the list (lib/one-or-many.ts pickLines). */
const selecting = (one: unknown): boolean => !!one && typeof one === 'object' && 'label' in one && /^(Select|Unselect|Select all|Clear the selection)$/.test(String((one as { label: unknown }).label))
const danger = (one: unknown): boolean => !!one && typeof one === 'object' && 'run' in one && 'danger' in one && !!(one as { danger?: boolean }).danger

export function fold<T>(items: T[]): T[] {
  // Submenus first, and each island's own lines.
  const out: unknown[] = items.map((item) => {
    if (item && typeof item === 'object' && 'items' in item) {
      const inside = fold((item as { items: unknown[] }).items)
      const rows = inside.filter(real)
      // A row of picks or a small tool keeps the line that opens it: alone at the top they would lose what they are for.
      if (rows.length !== 1 || typeof rows[0] !== 'object' || picks(rows[0])) return { ...item, items: inside }
      const { alone } = item as { alone?: string }
      const only = rows[0] as { label: string }
      // Named by what it does, it is drawn as its menu's other lines are, not with the icon of the thing it names.
      return alone ? { ...only, label: `${alone} “${only.label}”`, icon: undefined } : only
    }
    return isIsland(item) ? { ...item, rows: fold(item.rows) } : item
  })
  // A group of one line joins its neighbour.
  for (let at = 0; at < out.length; at++) {
    const one = out[at]
    if (!isIsland(one)) continue
    const rows = one.rows.filter(real)
    if (rows.length !== 1 || picks(rows[0])) continue
    const near = (from: number, step: 1 | -1): number => {
      for (let i = from; i >= 0 && i < out.length; i += step) if (out[i] !== 'separator' && out[i]) return joinable(out[i]) ? i : -1
      return -1
    }
    const above = near(at - 1, -1)
    const below = above < 0 ? near(at + 1, 1) : -1
    if (above >= 0) out[above] = { ...(out[above] as Island), rows: [...(out[above] as Island).rows, ...rows] }
    else if (below >= 0) out[below] = { ...(out[below] as Island), rows: [...rows, ...(out[below] as Island).rows] }
    out.splice(at, 1, ...(above >= 0 || below >= 0 ? [] : ['separator', ...rows, 'separator']))
    at--
  }
  // In a menu of groups, every line is in one: loose lines between or after them (picking in the list: “Select all”,
  // “Clear the selection”; a thing's own “Open”) are a group of their own with no name, or one alone joins the group
  // beside it as above. Left loose under a “Keep” island, “Clear the selection” and the Bin stood out of line with its
  // rows, their icons 4px and their words 6px left of the island's (the owner, 18 Dec).
  if (out.some(joinable)) {
    const loose = (one: unknown): boolean => real(one) && !isIsland(one) && !danger(one) && !picks(one)
    for (let at = 0; at < out.length; at++) {
      if (!loose(out[at])) continue
      let end = at
      while (end + 1 < out.length && (loose(out[end + 1]) || (out[end + 1] === 'separator' && loose(out[end + 2])))) end++
      const rows = out.slice(at, end + 1)
      const lines = rows.filter(real)
      if (lines.length > 1) {
        out.splice(at, rows.length, { island: lines.every(selecting) ? 'Selection' : 'More', rows, said: false })
        continue
      }
      const near = (from: number, step: 1 | -1): number => {
        for (let i = from; i >= 0 && i < out.length; i += step) if (out[i] !== 'separator' && out[i]) return joinable(out[i]) ? i : -1
        return -1
      }
      const above = near(at - 1, -1)
      const below = above < 0 ? near(end + 1, 1) : -1
      if (above >= 0) out[above] = { ...(out[above] as Island), rows: [...(out[above] as Island).rows, ...lines] }
      else if (below >= 0) out[below] = { ...(out[below] as Island), rows: [...lines, ...(out[below] as Island).rows] }
      else continue
      out.splice(at, rows.length)
      at--
    }
    // Groups stand apart by their own space: a rule beside one, or beside another rule, is a second divider.
    for (let at = out.length - 1; at >= 0; at--) if (out[at] === 'separator' && (isIsland(out[at - 1]) || isIsland(out[at + 1]) || out[at + 1] === 'separator')) out.splice(at, 1)
  }
  // Plain lines after the last group, in a menu of no groups to put them in: the Bin stays the menu's last line, under
  // them with no rule between, never above them in a group they would then trail.
  const last = out.map(joinable).lastIndexOf(true)
  if (out.slice(last + 1).some((one) => real(one) && !danger(one) && !isIsland(one))) {
    const away = out.filter(danger)
    const rest = out.filter((one) => !danger(one))
    while (rest.length && (rest.at(-1) === 'separator' || !rest.at(-1))) rest.pop()
    return [...rest, ...away] as T[]
  }
  // The Bin as the last line of the last group.
  if (last >= 0) {
    const away = out.filter(danger)
    if (away.length) {
      out[last] = { ...(out[last] as Island), rows: [...(out[last] as Island).rows, ...away] }
      const rest = out.filter((one) => !danger(one))
      while (rest.length && (rest.at(-1) === 'separator' || !rest.at(-1))) rest.pop()
      return rest as T[]
    }
  }
  return out as T[]
}

/**
 * The groups of a menu whose lines are parted only by rules: each run of them is a group with no name, so every menu is
 * drawn in groups as a note's and a task's are, never as bare rows with hairlines between. A heading stays over the run
 * it starts. With fewer than two groups left once lone lines have joined, there is nothing to part: plain lines.
 */
export function grouped<T>(items: T[]): T[] {
  if (items.some(isIsland)) return fold(items)
  const out: unknown[] = []
  let run: unknown[] | null = null
  for (const one of items) {
    if (!one) continue
    if (real(one)) {
      if (!run) out.push({ island: 'More', rows: (run = []), said: false })
      run.push(one)
    } else {
      run = null
      if (one !== 'separator') out.push(one)
    }
  }
  const laid = fold(out)
  return (laid.filter(isIsland).length < 2 ? laid.flatMap((one) => (isIsland(one) ? one.rows : [one])) : laid) as T[]
}
