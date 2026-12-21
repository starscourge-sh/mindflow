import { personKey } from './names.ts'

/**
 * The people and sources a task's name points at. Who is a person is never worked out here: the Mac's own reader says
 * (sources.ts namedIn), and this only looks each one up in the book. The rules that stood here (a word after "with"
 * or "call", two capitals in a row, lists of everyday words) offered "+ Proven Method" and "+ Digital Life" as people out
 * of a book's title (the owner, 20 Dec: "i dont want the app guessing names", "dont do it in code"). One the book has is
 * linked; a full name it does not have is offered ("+ Mrs Hudson"). Where the Mac cannot answer there are no names at all.
 *
 * A source is only ever one the book already has, by its whole name: one word just as the book writes it ("Dune", never
 * "dune tickets"), two or more in any capitals ("read tiny experiments").
 *
 * Shared by the task field (task-input.tsx), quick capture (lib/box-tokens.ts) and the main process, which links
 * what it finds once the task is made or renamed (sources.ts linkTaskPeople): one reading, so what is lit is what is linked.
 */

export type Known = { field: 'attribution' | 'medium'; name: string }
/** What the Mac's reader said of some words: every person in them, as written, and the full names fit to offer as someone new. */
export type NamedIn = { people: string[]; fresh: string[] }
/** A name in the words: `known` links it, otherwise it is only offered ("+ Mrs Hudson"). */
export type Named = { from: number; to: number; name: string; field: Known['field']; known: boolean }

/**
 * Every name the words point at, in order. `read`: what the Mac said of them, null when it could not be asked. `skip`
 * are places already read as something else (a date, a priority) or kept as plain words: no name is read in them. `off`
 * are names turned down (by their key): never lit or offered again.
 */
export function namesInTask(text: string, read: NamedIn | null, known: Known[], skip: { from: number; to: number }[] = [], off: Set<string> = new Set()): Named[] {
  if (!read) return []
  const out: Named[] = []
  /** `written`, wherever it stands as whole words in no place already read as something else. */
  const put = (written: string, one: Known, inBook: boolean, anyCase = false): void => {
    if (off.has(personKey(one.name))) return
    const words = written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
    for (const hit of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, anyCase ? 'giu' : 'gu'))) {
      const [from, to] = [hit.index, hit.index + hit[0].length]
      if (![...skip, ...out].some((other) => other.from < to && from < other.to)) out.push({ from, to, name: one.name, field: one.field, known: inBook })
    }
  }
  const sources = known.filter((one) => one.field === 'medium' && one.name.length >= 3).sort((a, b) => b.name.length - a.name.length)
  for (const one of sources) put(one.name, one, true, /\s/.test(one.name))
  const mine = known.filter((one) => one.field === 'attribution')
  // By the whole name, or by a first name alone where only one person in the book has it.
  const inBook = (written: string): Known | undefined => {
    const key = personKey(written)
    const firsts = mine.filter((one) => personKey(one.name).split(' ')[0] === key)
    return mine.find((one) => personKey(one.name) === key) ?? (firsts.length === 1 ? firsts[0] : undefined)
  }
  for (const written of read.people) {
    const one = inBook(written)
    if (one) put(written, one, true)
  }
  for (const name of read.fresh) if (!inBook(name)) put(name, { field: 'attribution', name }, false)
  return out.sort((a, b) => a.from - b.from)
}
