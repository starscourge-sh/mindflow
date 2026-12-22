import { KEPT_KEYS } from '../../../main/property-words.ts'
import { OLD_LABELS } from '../components/capture-kinds/kind-fields.ts'

/**
 * A list sorted by any property its notes have: one "By Author" for each
 * property in use (the app's own kept keys left out), each sorting the notes
 * that have it first, by its value: numbers and dates in order, words A to Z.
 */

/** A property's name as it reads anywhere it is shown: its first letter capital ("tags" reads "Tags"); the stored key is never changed. */
export const propSaid = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

/**
 * What sorts nothing: what the app keeps for itself, the switch that draws a note as a board (Obsidian's own name for
 * it), what Display already sorts and filters by (rating, status), a looked-up word's meaning, example and Kindle place
 * ("By Definition" meant nothing to anyone: the owner, 17 Nov), a link's title and address, and what an old decision or
 * experiment asked ("By Ask", "By Back", "By Call").
 */
const NO_ORDER = new Set([...KEPT_KEYS, ...Object.keys(OLD_LABELS), 'kanban-plugin', 'rating', 'definition', 'example', 'location', 'title', 'url', 'takeaway'])

/** A value that stands in an order a person would look for: a number, a date, a name; never a sentence, an address or a list of things. */
const inOrder = (value: unknown): boolean => typeof value === 'string' ? value.length <= 40 && !/[.!?…]$|^https?:/.test(value) : typeof value !== 'object'

const read = (fields: string | null | undefined): Record<string, unknown> => {
  try {
    const value = JSON.parse(fields ?? 'null') as unknown
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function propertySorts<T extends { fields?: string | null }>(rows: T[], tie: (a: T, b: T) => number): { choices: { id: string; label: string }[]; compare: Record<string, (a: T, b: T) => number> } {
  const all = rows.map((one) => read(one.fields))
  // Only a property two or more notes hold with different values, most of them in an order: with one note, or one value,
  // there is nothing to sort, and sentences A to Z are no order.
  const sorts = (name: string): boolean => {
    const values = all.map((one) => one[name]).filter((v) => v !== undefined && v !== null && v !== '')
    return new Set(values.map((v) => JSON.stringify(v))).size > 1 && values.filter(inOrder).length * 2 > values.length
  }
  const names = [...new Set(all.flatMap((one) => Object.keys(one)))].filter((name) => !NO_ORDER.has(name) && sorts(name)).sort((a, b) => a.localeCompare(b)).slice(0, 12)
  const compare: Record<string, (a: T, b: T) => number> = {}
  for (const name of names) {
    compare[`prop:${name}`] = (a, b) => {
      const x = read(a.fields)[name]
      const y = read(b.fields)[name]
      const none = (v: unknown): boolean => v === undefined || v === null || v === ''
      if (none(x) || none(y)) return Number(none(x)) - Number(none(y)) || tie(a, b)
      if (typeof x === 'number' && typeof y === 'number') return x - y || tie(a, b)
      return String(x).localeCompare(String(y), undefined, { numeric: true }) || tie(a, b)
    }
  }
  return { choices: names.map((name) => ({ id: `prop:${name}`, label: `By ${propSaid(name)}` })), compare }
}
