import { personKey } from './names.ts'

/**
 * The people and sources a task's name points at, read the way its date is read (task-words.ts readTask): plain
 * matching on its own words, offline, no guessing from any word. A person or a source the book already knows
 * (People and Sources, sources.ts) is linked: "meeting with shaun" names Shaun. A name it does not know is only
 * offered, and only after a clear cue: "with", "call", "email", "ask", "@", or a full name of two capitalised words in
 * the middle of the line ("Rory Smith"; never the first word, never one capital alone). A source is never made from a task: only one the book already has is matched.
 *
 * Shared by the task field (task-input.tsx), quick capture (lib/box-tokens.ts) and the main process, which links
 * what it finds as the task is made or renamed (haligtree.ts addTask): one reading, so what is lit is what is linked.
 */

export type Known = { field: 'attribution' | 'medium'; name: string }
/** A name in the words: `known` links it, otherwise it is only offered ("+ Rory"). */
export type Named = { from: number; to: number; name: string; field: Known['field']; known: boolean }

/** The words after which the next name is a person: "with Shaun", "call Rory", "@sam". */
const CUES = new Set(['with', 'call', 'email', 'ask', 'phone', 'text', 'meet', 'tell'])
/** Words that join one person to the next after a cue: "with shaun and rory", "with shaun, rory". */
const JOINS = new Set(['and', '&'])
/** Never a person, cued or capitalised: who you are, everyone, the days and months a date reads. */
const NEVER = new Set(
  ('i me my mine you your we us our they them their he him his she her it its this that these those everyone everybody someone somebody anyone ' +
    'team all both the a an and or of on at by for to in from about re again back up out over before after today tonight tomorrow yesterday ' +
    'monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun weekend week month year morning afternoon evening night noon midnight ' +
    'january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec ' +
    'next last this every each later soon now asap urgent mum mom dad home work office doctor dentist boss client clients')
    .split(' ')
)

/**
 * Everyday English words that are never offered as someone new, cued or not: "ask. No", "with Any", "call So" (the
 * owner, 2 Dec: "+ Any", "+ No", "+ So" offered as people). Plain words, kept here so the box (in the window) and main
 * read the same list, with no word file to load. A person the book already knows is still matched by their name.
 */
const EVERYDAY = new Set(
  ('any no so yes not nor but if then than as is are was were be been being am do does did done doing have has had having ' +
    'will would can could shall should may might must ought just only also even still yet ever never always often sometimes ' +
    'here there where when what which who whom whose why how whether while until unless because since though although ' +
    'some many much more most less least few several such same other another own each either neither none nothing ' +
    'something anything everything somewhere anywhere everywhere maybe perhaps please thanks thank okay ok sure well ' +
    'very too quite rather really almost already enough instead else like unlike into onto upon within without through ' +
    'across along around between among against toward towards during under above below behind beside near off down ' +
    'first second third one two three four five six seven eight nine ten new old good bad big small long short high low ' +
    'right left great little best better worse worst whole half full empty open close done start end part way thing things ' +
    'people person man woman men women kid kids child children friend friends guy guys folks someone ' +
    'make get go come see look take give find think know want need use try keep let put say tell show call ask work run ' +
    'feel seem leave hold bring turn move live play pay meet send read write learn talk speak help check note notes ' +
    'idea ideas plan plans list lists task tasks project projects meeting meetings email emails message messages ' +
    'text texts doc docs file files code data app apps site page pages book books post posts hook hooks pipeline pipelines')
    .split(' ')
)

type Word = { from: number; to: number; text: string }
const WORDS = /[\p{L}][\p{L}\p{N}'’-]*/gu

const capital = (word: string): boolean => /^\p{Lu}/u.test(word) && !/^\p{Lu}+$/u.test(word.length > 1 ? word : 'x')
const title = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

/**
 * Every name the words point at, in order. `skip` are places already read as something else (a date, a priority)
 * or kept as plain words: no name is read in them. `off` are names offered once and turned down (by their key):
 * never offered again.
 */
export function namesInTask(text: string, known: Known[], skip: { from: number; to: number }[] = [], off: Set<string> = new Set()): Named[] {
  const words: Word[] = []
  for (const match of text.matchAll(WORDS)) words.push({ from: match.index, to: match.index + match[0].length, text: match[0].replace(/['’]s$/, '') })
  const skipped = (from: number, to: number): boolean => skip.some((one) => one.from < to && from < one.to)
  const out: Named[] = []
  const taken = (from: number, to: number): boolean => out.some((one) => one.from < to && from < one.to)

  // Known people and sources first, longest name first, as whole words. A name of one word that is also an everyday
  // word ("Will", "Grace") counts only where it is cued or written with its capital.
  const keyed = known.filter((one) => personKey(one.name).replace(/[^\p{L}]/gu, '').length >= 3).sort((a, b) => b.name.length - a.name.length)
  const lower = text.toLowerCase()
  // Cued: right after "with", "call"..., or joined by "and" or a comma to a name that is ("with shaun and rory").
  // The cue and the name stand in one sentence, side by side: "call. No one" is no cue for "No".
  const cuedAt = (index: number): boolean => {
    if (index <= 0) return false
    const before = words[index - 1].text.toLowerCase()
    const gap = text.slice(words[index - 1].to, words[index].from)
    if (CUES.has(before)) return /^\s+$/.test(gap)
    if (!/^\s*,?\s*$/.test(gap)) return false
    if (JOINS.has(before)) return index >= 2 && !NEVER.has(words[index - 2].text.toLowerCase()) && cuedAt(index - 2)
    if (/^\s*,\s*$/.test(text.slice(words[index - 1].to, words[index].from))) return !NEVER.has(before) && cuedAt(index - 1)
    return false
  }
  const at = (from: number): number => words.findIndex((one) => one.from === from)
  for (const one of keyed) {
    // Said to be no name here (“Not a name” on its tint, task-input.tsx): never lit again.
    if (off.has(personKey(one.name))) continue
    const wanted = personKey(one.name)
    // The full name, and for a person the first name alone where only one person has it.
    const firsts = one.field === 'attribution' && wanted.includes(' ') && keyed.filter((other) => other.field === 'attribution' && personKey(other.name).split(' ')[0] === wanted.split(' ')[0]).length === 1 ? [wanted.split(' ')[0]] : []
    for (const form of [wanted, ...firsts]) {
      if (form.length < 3) continue
      const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`, 'gu')
      for (const hit of lower.matchAll(pattern)) {
        const [from, to] = [hit.index, hit.index + hit[0].length]
        if (skipped(from, to) || taken(from, to)) continue
        const index = at(from)
        const written = text.slice(from, to)
        const marked = text[from - 1] === '@'
        const sure = marked || cuedAt(index) || capital(written) || form.includes(' ')
        if (!sure || (form !== wanted && NEVER.has(form))) continue
        out.push({ from: marked ? from - 1 : from, to, name: one.name, field: one.field, known: true })
      }
    }
  }

  // Names the book does not know: only people, only after a cue or written as a name mid-line.
  for (let index = 0; index < words.length; index++) {
    const word = words[index]
    if (taken(word.from, word.to) || skipped(word.from, word.to)) continue
    const lowered = word.text.toLowerCase()
    if (NEVER.has(lowered) || EVERYDAY.has(lowered) || CUES.has(lowered) || JOINS.has(lowered) || word.text.length < 2) continue
    const marked = text[word.from - 1] === '@'
    // The first word of the line or of a sentence is capitalised for the sentence, not for a name: never offered
    // unless written "@sam", whatever cue came before it.
    const opens = index === 0 || /[.!?:;]\s*$/.test(text.slice(words[index - 1].to, word.from))
    if (opens && !marked) continue
    // "Rory Smith": the capitalised words that follow are the same name.
    let end = index
    if (capital(word.text)) while (end + 1 < words.length && capital(words[end + 1].text) && !NEVER.has(words[end + 1].text.toLowerCase()) && /^\s+$/.test(text.slice(words[end].to, words[end + 1].from)) && !skipped(words[end + 1].from, words[end + 1].to)) end++
    // With no cue, a capital alone is no name ("update Figma file", "read the Bible"): only a full name of two or more
    // capitalised words mid-line ("lunch, Rory Smith") is offered. Never a list of words to guess against.
    const named = marked || cuedAt(index) || (capital(word.text) && !opens && end > index)
    if (!named) continue
    const name = words.slice(index, end + 1).map((one) => title(one.text)).join(' ')
    const [from, to] = [marked ? word.from - 1 : word.from, word.from + word.text.length + (end > index ? words[end].to - word.to : 0)]
    if (off.has(personKey(name)) || known.some((one) => personKey(one.name) === personKey(name))) {
      index = end
      continue
    }
    out.push({ from, to, name, field: 'attribution', known: false })
    index = end
  }
  return out.sort((a, b) => a.from - b.from)
}
