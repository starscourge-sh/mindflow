/**
 * Never a group or a submenu of one line (the owner, 21 Nov; again 17 Dec: "dig deeper"). Whatever a menu left out
 * where it opened, what stays is folded so:
 * - a submenu holding one line shows that line in its place (a done task's “Move to…” with only “Move to project…”);
 * - an island holding one line loses its name, and sits with any nameless island beside it as one group (a done task's
 *   “Do” with only “Not done”). A lone row of picks (a task's priorities) keeps its name: the name says what they are.
 * Pure, over the menu's shape only, so row-menu.tsx's `fits` and its test share it.
 */
type Shape = { island: string; rows: unknown[]; said?: boolean } | { label: string; items: unknown[] } | { swatches: unknown[] } | { heading: string } | object
const real = (one: unknown): boolean => !!one && one !== 'separator' && !(typeof one === 'object' && 'heading' in one)

export function fold<T>(items: T[]): T[] {
  const out: T[] = []
  for (const item of items) {
    const one = item as Shape
    if (item && typeof item === 'object' && 'items' in one) {
      const inside = fold(one.items as T[])
      const rows = inside.filter(real)
      // A row of picks or a small tool keeps the line that opens it: alone at the top they would lose what they are for.
      const lone = rows.length === 1 && typeof rows[0] === 'object' && !('swatches' in (rows[0] as object)) && !('panel' in (rows[0] as object))
      out.push(lone ? rows[0] : ({ ...one, items: inside } as T))
      continue
    }
    if (item && typeof item === 'object' && 'island' in one) {
      const rows = fold(one.rows as T[])
      const shown = rows.filter(real)
      const said = one.said !== false && !(shown.length === 1 && !(typeof shown[0] === 'object' && 'swatches' in (shown[0] as object)))
      const last = out[out.length - 1] as Shape | undefined
      // Two nameless groups side by side are one group.
      if (!said && last && typeof last === 'object' && 'island' in last && last.said === false) out[out.length - 1] = { ...last, rows: [...last.rows, ...rows] } as T
      else out.push({ ...one, rows, said } as T)
      continue
    }
    out.push(item)
  }
  return out
}
