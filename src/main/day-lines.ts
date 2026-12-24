import { wordsOf } from './blocks.ts'
import { num, plural } from './dates.ts'
/**
 * Lines of a written list, read the way people write them in Raycast Notes or
 * Apple Notes: "- [ ] call the bank", "  - [x] send the form" (indented: a
 * step of the line above). Tags are Haligtree's own #tag, as everywhere. Shared: Today's written page, the box's paste offer and
 * "Sort this out" all read lines with these, and the tests run them as they are.
 */

export type Line = { text: string; depth: number; done: boolean }

/** A list mark at the start of a line: "- ", "* ", "• ", "1. ", "a) ", with a "[ ]" or "[x]" after it or alone. */
const MARK = /^(?:[-*+•▪◦‣]\s+|\d{1,3}[.)]\s+|[a-z][.)]\s+(?=\S))?(?:\[( |x|X)\]\s*)?/

/** How deep a line sits: a tab or two spaces a step, a list mark alone counting nothing. */
const depthOf = (lead: string): number => Math.floor(lead.replace(/\t/g, '  ').length / 2)

/**
 * Pasted or typed lines, each with its depth and whether it was ticked.
 * Blank lines go; a line of only a mark goes too. Depth is counted from the
 * shallowest line, so a list copied from halfway in starts at nought.
 */
export function readLines(text: string): Line[] {
  const raw = text.replace(/\r\n?/g, '\n').split('\n')
  const lines = raw
    .map((line) => {
      const lead = /^[\t ]*/.exec(line)![0]
      const rest = line.slice(lead.length)
      const mark = MARK.exec(rest)!
      const words = rest.slice(mark[0].length).trim()
      return { text: words, depth: depthOf(lead), done: !!mark[1] && mark[1].toLowerCase() === 'x' }
    })
    .filter((line) => line.text)
  const least = Math.min(...lines.map((line) => line.depth))
  return lines.map((line) => ({ ...line, depth: line.depth - (Number.isFinite(least) ? least : 0) }))
}

/** Whether words are a list rather than a thought: two or more lines that each read as an item. */
export const isList = (text: string): boolean => readLines(text).length >= 2

/** A leading "[acme]": in "Sort this out", offered as a tag you can choose, never applied by itself. */
const PROJECT = /^\[([^\]\s][^\]]{0,30})\]\s*/

/** A heading or project name as a tag: "Big Co" → "big-co". */
export const tagOf = (name: string): string =>
  name.trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').replace(/^(\d)/, 'p$1')

/** The tag a line's leading "[word]" could be, if it has one ("[x]" is a tick, never a tag). */
export const suggestedTag = (line: string): string | null => {
  const found = PROJECT.exec(line.trim())
  return found && !/^x$/i.test(found[1]) ? tagOf(found[1]) || null : null
}

/** The tasks a list makes: each top line, with the lines indented under it as its steps. */
export type ListTask = { text: string; done: boolean; steps: { text: string; done: boolean }[] }
export function tasksOf(lines: Line[]): ListTask[] {
  const out: ListTask[] = []
  for (const line of lines) {
    const parent = out[out.length - 1]
    if (line.depth > 0 && parent) parent.steps.push({ text: line.text, done: line.done })
    else out.push({ text: line.text, done: line.done, steps: [] })
  }
  // "camping:" over its steps is a heading for them: the task is named without the colon.
  return out.map((task) => (task.steps.length && /:$/.test(task.text) && task.text.length > 1 ? { ...task, text: task.text.replace(/\s*:$/, '') } : task))
}

/** What a list will make, said plainly: "7 tasks, 5 steps", "a task with 2 steps". */
export function tasksSaid(tasks: { steps: unknown[] }[]): string {
  const steps = tasks.reduce((sum, task) => sum + task.steps.length, 0)
  const head = tasks.length === 1 ? 'a task' : `${num(tasks.length)} tasks`
  return steps ? `${head}${tasks.length === 1 ? ' with' : ','} ${plural(steps, 'subtask')}` : head
}

// --- Sort this out --------------------------------------------------------

/** What a line of a mixed page is best kept as. */
export type Sort = 'task' | 'link' | 'word' | 'saying' | 'note' | 'skip'
export type Sorted = { id: string; kind: Sort; text: string; steps: { text: string; done: boolean }[]; done: boolean; under: string | null; tag: string | null
  /** A leading "[word]" read as a tag you may choose: shown, never applied unless picked. */
  suggest: string | null }

/** The headings people give a running page, and what is under each. */
const TASK_HEADS = /^(now|next|later|todo|to do|to-do|tasks?|today|tomorrow|this week|holding|doing|backlog|errands?)$/i
const SAYING_HEADS = /^(bits|quotes?|sayings?|lines?|words to live by)$/i
const WORD_HEADS = /^(words?|vocab|vocabulary|to learn)$/i
const LINK_HEADS = /^(links?|reading|to read|read later|watch(list)?|to watch)$/i
const KNOWN = [TASK_HEADS, SAYING_HEADS, WORD_HEADS, LINK_HEADS]

/** A heading: "Now:", "## Next", "LATER", a short line ending in a colon with nothing after it. */
function headingOf(line: string): string | null {
  const text = line.trim()
  const hashed = /^#{1,6}\s+(.+)$/.exec(text)
  if (hashed) return hashed[1].replace(/:$/, '').trim()
  const colon = /^([^:]{1,40}):$/.exec(text)
  if (colon && colon[1].split(/\s+/).length <= 5) return colon[1].trim()
  return null
}

const URL = /^(?:<)?(https?:\/\/\S+?)(?:>)?$/i
const URL_IN = /https?:\/\/\S+/i
/** A short saying: quoted, or a short line with a dash and a name after it. */
const QUOTED = /^["“'‘].+["”'’](?:\s*[-–—]\s*.+)?$/
const BY = /^.{8,200}\s[-–—]\s?\p{Lu}[\p{L}\p{M}\p{N}_.' ]{1,40}$/u

/**
 * A pasted page, line by line, as what each line is best kept as. A line
 * under a task heading ("Now:", "Next:", "Todo") is a task, its indented lines
 * its steps; a ticked line ("[x]") anywhere is a task already done; a bare
 * link is a link; a single word is a word to learn; a quoted line, or one
 * under "Bits" or "Quotes", is a saying; the rest are notes, tagged with the
 * heading they sat under. Headings themselves are only read, never kept.
 * Nothing is decided here: the sheet shows it, and you change any of it.
 */
export function sortOut(text: string): Sorted[] {
  const raw = text.replace(/\r\n?/g, '\n').split('\n')
  const out: Sorted[] = []
  let under: string | null = null
  let n = 0
  const least = Math.min(...raw.filter((line) => line.trim()).map((line) => depthOf(/^[\t ]*/.exec(line)![0])))
  for (const line of raw) {
    if (!line.trim()) continue
    const lead = /^[\t ]*/.exec(line)![0]
    const depth = depthOf(lead) - (Number.isFinite(least) ? least : 0)
    const rest = line.slice(lead.length)
    const mark = MARK.exec(rest)!
    const words = rest.slice(mark[0].length).trim()
    if (!words) continue
    const ticked = !!mark[1]
    const done = ticked && mark[1].toLowerCase() === 'x'
    let head = depth === 0 && !ticked && !mark[0] ? headingOf(words) : null
    // Under Now or Todo, "Address the changes:" with lines under it is a task
    // with steps, not a new heading; a known heading ("Next:") still is one.
    if (head && under && TASK_HEADS.test(under) && !KNOWN.some((known) => known.test(head!))) head = null
    if (head) {
      under = head
      continue
    }
    const parent = out[out.length - 1]
    const taskHead = !!under && TASK_HEADS.test(under)
    // An indented line under a task is one of its steps.
    if (depth > 0 && parent?.kind === 'task') {
      parent.steps.push({ text: words, done })
      continue
    }
    const tag = under && !TASK_HEADS.test(under) ? tagOf(under) || null : null
    const kind: Sort =
      ticked || taskHead ? 'task'
      : URL.test(words) || (LINK_HEADS.test(under ?? '') && URL_IN.test(words)) ? 'link'
      : WORD_HEADS.test(under ?? '') || /^[\p{L}'-]{2,30}$/u.test(words) ? 'word'
      : SAYING_HEADS.test(under ?? '') || QUOTED.test(words) || BY.test(words) ? 'saying'
      : 'note'
    // An indented line under anything else rides with it as a note of its own.
    out.push({ id: `l${n++}`, kind, text: words.replace(/:$/, ''), steps: [], done, under, tag, suggest: suggestedTag(words) })
  }
  return out
}

/** Whether a paste looks like a page to sort: eight lines or more, with headings or a mix of kinds. */
export function worthSorting(text: string): boolean {
  const sorted = sortOut(text)
  if (sorted.length < 5) return false
  // A line of one word is as likely a to-do ("laundry") or a step ("outline")
  // as a word to learn: only a heading for words makes it a kind of its own.
  const kinds = new Set(sorted.map((one) => (one.kind === 'word' && !WORD_HEADS.test(one.under ?? '') ? 'note' : one.kind)))
  const heads = text.split('\n').filter((line) => headingOf(line) && !MARK.exec(line.trim())![0]).length
  return kinds.size >= 2 || heads >= 2
}

// --- A note's own lines ---------------------------------------------------

type DocNode = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: DocNode[] }
const LIST_NODES = new Set(['bulletList', 'orderedList', 'taskList'])
const ITEMS = new Set(['listItem', 'taskItem'])

/**
 * A note's lines as its editor holds them: each block of words, how many lists
 * deep it sits, whether its to-do is ticked, and whether it is a list item at
 * all. Code is left out. The same reading as the note editor's (lib/line-tasks.ts).
 */
function docLines(doc: unknown): (Line & { item: boolean })[] {
  const out: (Line & { item: boolean })[] = []
  const walk = (node: DocNode, depth: number, done: boolean, item: boolean): void => {
    if (!node || typeof node !== 'object' || node.type === 'codeBlock') return
    if (node.type === 'paragraph' || node.type === 'heading') {
      const text = wordsOf(node).trim()
      if (text) out.push({ text, depth, done, item })
      return
    }
    const inList = LIST_NODES.has(node.type ?? '')
    for (const child of node.content ?? [])
      walk(child, depth + (inList ? 1 : 0), node.type === 'taskItem' ? !!node.attrs?.checked : ITEMS.has(node.type ?? '') ? false : done, item || ITEMS.has(node.type ?? ''))
  }
  walk(doc as DocNode, 0, false, false)
  const least = Math.min(...out.map((line) => line.depth))
  return out.map((line) => ({ ...line, depth: line.depth - (Number.isFinite(least) ? least : 0) }))
}

/**
 * A note that reads as a list of to-dos, as "Make it a task" and quick
 * capture's Create read it: two lines or more, each a task, each indented
 * line a step of the one above. A Todo's lines all count; any other note only
 * when its lines are list items (a first line over them, "camping:", may be
 * plain). `mixed`: links or sayings among the lines, a page to sort rather
 * than a task a line. Null for one line, or a note of plain paragraphs.
 */
export function docList(doc: unknown, todo: boolean): { list: ListTask[]; mixed: boolean; text: string } | null {
  const lines = docLines(doc)
  if (lines.length < 2) return null
  if (!todo && !lines.slice(1).every((line) => line.item)) return null
  const text = lines.map((line) => `${'  '.repeat(line.depth)}${line.text}`).join('\n')
  const mixed = worthSorting(text) && sortOut(text).some((one) => one.kind === 'link' || one.kind === 'saying')
  return { list: tasksOf(lines), mixed, text }
}

/**
 * A brain dump, said or pasted as it came ("call mum friday, pay rent by the 1st and then book the dentist"): one
 * thing a piece. Lines stay lines; inside one, a comma or semicolon, a full stop, or a joining "and then", "then",
 * "also" or "plus" starts the next. A comma before a number ("5 Dec, 2026", "1,000") stays put, and so does a plain
 * "and" ("mum and dad"): it is rarely two things. Fillers at the start ("um", "so", "I need to") go.
 */
export function splitDump(text: string): string[] {
  const FILLER = /^(?:(?:um+|uh+|er+|so|ok(?:ay)?|right|well|and|also|plus|then|oh)\b[\s,]*)+|^(?:i\s+(?:need|have|want|ought|should|must|gotta|got)\s+(?:to\s+)?|i'?ll\s+|remember\s+to\s+|don'?t\s+forget\s+to\s+)/i
  return text.replace(/\r\n?/g, '\n').split('\n')
    .flatMap((line) => line.trim().replace(MARK, '').split(/\s*;\s*|,(?!\s*\d)\s*|(?<=[a-z\d)])[.!?]+\s+(?=\S)|\s+(?:and then|and also|then|also|plus)\s+/i))
    .map((one) => {
      let words = one.trim()
      for (let was = ''; was !== words; ) (was = words), (words = words.replace(FILLER, '').trim())
      return words.replace(/[.,;!?\s]+$/, '')
    })
    .filter((one) => /[\p{L}\p{N}]{2}/u.test(one))
}

/**
 * A dump written as it runs through your head, in sentences (the owner, 3 Dec: a page of worries came out as 72 "tasks",
 * one a comma). Every sentence is a thing to do unless it only sets the scene ("the landlord emailed about the lease")
 * or says how things are with no job in it ("coffee with Jess was fun"). Each is made to read alone: an order stays as
 * written ("Water the plants"); "I need to", "I should", "maybe", "I keep forgetting to" go; "never replied" is "Reply";
 * "the kitchen tap is dripping" is "Fix the kitchen tap"; "it", "them", "him" are the thing or person they point at.
 */
const PAST: Record<string, string> = { 'replied to': 'Reply to', replied: 'Reply to', sent: 'Send', opened: 'Open', told: 'Tell', called: 'Call', booked: 'Book', paid: 'Pay', done: 'Do', finished: 'Finish', started: 'Start', answered: 'Answer', emailed: 'Email', written: 'Write', fixed: 'Fix', bought: 'Buy', checked: 'Check', cancelled: 'Cancel', canceled: 'Cancel' }
/** "getting" "get", "booking" "book", "running" "run", "making" "make". */
const base = (ing: string): string => {
  const stem = ing.replace(/ing$/i, '')
  if (/([b-df-hj-np-tv-z])\1$/i.test(stem) && !/(ll|ss|ff|zz)$/i.test(stem)) return stem.slice(0, -1)
  if (/(?:[cvz]|mak|tak|hav|writ|us|bak|com|clos|chang|rid)$/i.test(stem)) return `${stem}e`
  return stem
}
const cap = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1)
/** Where a thing to do ends and the reason or the aside begins. */
const REASON = /\s*(?:,|;|:|\s-\s)?\s*\b(?:because|but|since|though|which is|so that|so i|so (?:he|she|they|we|it)|and at this point|before i|if i|or i|like it'?s)\b.*$|[,;:].*$/i
/** Words that open a clause: "so", "maybe", "also" go, and what is left is what was said. */
const FILL = /^(?:(?:oh|and|but|so|also|plus|okay|ok|right|still|then|maybe|just|please|actually|honestly|work-?wise)\b[\s,]*)+/i

/** Verbs that are always orders at a sentence's start, whatever follows ("call mom", "clean my desk"). */
const DOING = new Set(('add answer apply archive arrange ask back bake book buy call cancel change chase check choose clean clear close collect '
  + 'complete confirm cook delete deliver do download draft drop email empty file fill finish fix follow get give go hand install learn '
  + 'look mail make message move nudge order organise organize pack pay phone pick plan post practise practice prepare print publish '
  + 'put read record register remind renew reply research return review ring schedule sell send set ship sign sort start study submit '
  + 'take tell test text tidy try update upload visit wash watch write').split(' '))
const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day'
/** Words that never start an order: a clause opening with one says how things are. */
const SAYS = new RegExp(`^(?:the|a|an|my|our|your|his|her|their|its|this|that|these|those|i|we|he|she|it|they|you|there|people|someone|something|nothing|anything|everything|nobody|everyone|morning|evening|today|tonight|tomorrow|yesterday|now|${WEEKDAY}|in|on|at|for|with|from|by|of|about|after|before|to|into|as|like|if|when|because|or|and|but|no|not|yes|which|what|how|why|where|who)$`, 'i')
/** What an order's verb acts on, next after it: "water the plants", "ask Sam", "top it up". */
const ACTS_ON = /^(?:the|a|an|my|our|your|some|more|any|all|that|this|these|those|it|them|him|her|me|up|out|back|off|down|[A-Z][\w'-]*)$/
const isOrder = (clause: string): boolean => {
  const [first = '', next = ''] = clause.split(/\s+/)
  return DOING.has(first.toLowerCase()) || (/^[a-z]+$/i.test(first) && !SAYS.test(first) && ACTS_ON.test(next))
}
/** Said as needing doing: "I need to", "we should", "I keep forgetting to", "I either", "remember to". */
const MEANS = /(?:^|\b(?:i|we)\s+(?:(?:also|still|really|just|probably)\s+)*)(?:(?:need|have|want|ought|got|gotta)\s+to|(?:should|must)(?:\s+(?:also|really|probably))*|keep\s+(?:forgetting|meaning)\s+to|either)\s+(?:also\s+)?(.+)$|\bremember to\s+(.+)$/i
/** Something broken, and what is done about it. */
const BROKEN = /^(?:the\s+|my\s+|our\s+)?([a-z][\w\s-]{2,40}?)\s+(?:has been|have been|is|are|keeps?|kept)\s+(?:\w+\s+)?(out|broken|dripping|leaking|not working|blocked|flat|dead|stuck|crashing|failing)\b/i

/** A word standing for something named elsewhere: "sign it", "chase him", "look at that". "Her cake" is not one. */
const POINTS = /\b(it|them|him|her|that|this)\b(?=\s*$|\s+(?:before|after|by|on|in|at|to|for|again|today|tomorrow|tonight|soon|now|this|next|up|out|down|then|back|off|over|from|with|into|looked|done|fixed|sorted|and|or|properly)\b)/i
/** Verbs done to people: "nudge them" is a who, "send them" a what. */
const TO_PEOPLE = /^(?:nudge|chase|ask|call|email|text|tell|remind|ring|message|phone|reply|thank|invite|answer)\b/i
/** Not names, though written with a capital. */
const NOT_NAMES = new RegExp(`^(?:i|the|a|an|my|our|your|also|right|so|okay|ok|oh|and|but|still|maybe|then|just|need|there|${WEEKDAY}|january|february|march|april|may|june|july|august|september|october|november|december)$`, 'i')
/** Words a thing's name stops at: "the photos from the wedding" is "the photos". */
const ENDS = new Set(("is are was were be been has have had do does did will would can could should must may might start starts keep keeps want wants need needs owe owes "
  + "asked emailed sent loved expires expire load loads sticks from for on in at to by with about into than that which who and or but so if when because before "
  + "after again still already also too very really just now soon today tomorrow tonight yesterday last next this every ago i i'm he she they we it you me").split(' '))

/** The things a sentence names, in order: "the lease", "a proof of address", "Zoe's swimming lessons". */
function things(text: string): { np: string; at: number }[] {
  const out: { np: string; at: number }[] = []
  for (const m of text.matchAll(/(?<![\p{L}\p{N}_])(?:[Tt]he|[Aa]n?|[Mm]y|[Oo]ur|[Yy]our|[Hh]is|[Hh]er|[Tt]heir|[Ss]ome|\p{Lu}[\p{L}\p{M}\p{N}_-]*'s)\s+/gu)) {
    const words: string[] = []
    for (const raw of text.slice(m.index! + m[0].length).split(/\s+/).slice(0, 5)) {
      const word = raw.replace(/[.,;!?"]+$/, '')
      if (!word || ENDS.has(word.toLowerCase()) || /^\d/.test(word)) break
      words.push(word)
      if (word !== raw) break
    }
    if (words.length && words[words.length - 1] !== 'of') out.push({ np: `${m[0].trim()} ${words.join(' ')}`.replace(/^(?:A|An|a|an)\s/, 'the ').replace(/^(?:The|My|Our|Your|Some)\s/, (d) => d.toLowerCase()), at: m.index! })
  }
  return out
}

/** "It", "them", "him" in a thing to do, made into what they point at in the sentence, or null when it cannot be told. */
function pointedAt(one: string, sentence: string): string | null {
  const m = POINTS.exec(one)
  const mine = (np: string): boolean => one.toLowerCase().includes(np.toLowerCase().replace(/^the /, ''))
  const before = (np: { at: number }): boolean => np.at < Math.max(0, sentence.toLowerCase().indexOf(one.split(/\s+/).slice(0, 2).join(' ').toLowerCase()))
  // The person the sentence names, not in the job already: "Thabo", "DENOSA", "my sister".
  const person = (): string | undefined => [...sentence.matchAll(/(?<![\p{L}\p{N}_])(\p{Lu}[\p{L}\p{M}\p{N}_-]*)/gu)].map((n) => n[1]).find((n) => !NOT_NAMES.test(n) && !one.includes(n))
    ?? /\b((?:my|our)\s+[a-z]+)'s\b/i.exec(sentence)?.[1].toLowerCase()
  // "Order her cake" is my sister's cake; "send her flowers" sends them to Grandma.
  if (!m) {
    const her = /\b(?:her|his)\s+(?=[a-z])/i.exec(one)
    const who = her && !/\s\p{Lu}/u.test(one) ? person() : undefined
    return who ? one.replace(her![0], /^(?:send|give|buy|get|bring|show|lend|make|pay)\b/i.test(one) ? `${who} ` : `${who}'s `) : one
  }
  // "Sign it and send it back", "write up the notes ... and let her do it": after "and" or "or", "it" is the job's own.
  if (/\b(?:the|a|an|my|our|[A-Z][\w-]*'s)\s+\w+.*\b(?:and|or)\b/i.test(one.slice(0, m.index))) return one
  const word = m[1].toLowerCase()
  let to: string | null = null
  if (word === 'him' || word === 'her' || (word === 'them' && TO_PEOPLE.test(one))) {
    const name = person()
    if (!name) return null
    const theirs = new RegExp(`(?<!\\p{L})${name}'s\\s+(\\p{Ll}[\\p{L}\\p{M}\\p{N}_-]*)`, 'u').exec(sentence)
    const about = theirs ? `the ${theirs[1]}` : things(sentence.slice(sentence.indexOf(name))).map((t) => t.np).find((np) => !mine(np))
    to = about ? `${name} about ${about}` : name
  } else {
    const plain = sentence.replace(FILL, '')
    const wanted = /\b(?:wants?|needs?|asks? for|asked for)\s+((?:the|a|an|my|our|some)\s+[^,.;]+)/i.exec(sentence)
    const subject = /^((?:the|my|our)\s+)?([a-z][\w'-]*(?:\s+[\w'-]+){0,4}?)\s+(?:is|are|was|were|keeps?|has|have|expires?)\b/i.exec(plain)
    const near = things(sentence).filter((t) => !mine(t.np) && before(t))
    const plural = near.filter((t) => /s$/.test(t.np))
    to = wanted ? things(wanted[1])[0]?.np ?? null
      : subject && !/^(?:i|we|he|she|it|they|there)$/i.test(subject[2]) ? `${(subject[1] ?? 'the ').toLowerCase()}${subject[1] ? subject[2] : subject[2].charAt(0).toLowerCase() + subject[2].slice(1)}`
      : ((word === 'them' ? plural : near).at(-1) ?? near.at(-1))?.np ?? null
  }
  if (!to) return null
  // "Give his drill back": Sipho's drill.
  const owner = /^(?:his|her|their)\s/i.test(to) ? person() : undefined
  if (owner) to = to.replace(/^\w+/, `${owner}'s`)
  let made = one.slice(0, m.index) + to + one.slice(m.index + m[1].length)
  const day = new RegExp(`\\b(?:on|by|before)\\s+(the\\s+\\d{1,2}(?:st|nd|rd|th)\\b|${WEEKDAY}\\b|tomorrow\\b)`, 'i').exec(sentence)
  if (day) made = made.replace(/\bthen\b/i, day[1])
  return made
}

/** What one sentence says to do, each made to stand alone. */
function thingsSaid(said: string): string[] {
  // Curly apostrophes read as straight ones (“haven’t” as “haven't”); the words kept are written back as they were.
  const sentence = said.replace(/[’‘]/g, "'").replace(/\bby around\b/gi, 'by')
  const jobs = sentenceSaid(sentence)
  // A trouble told with no job in it ("People are still seeing old images", "Something is running that shouldn't be",
  // "The fridge is making a weird sound"): one thing to look into, in its own words, never dropped.
  const trouble = /\b(?:still|again|shouldn'?t|broken|worse|slower|keeps?|weird|strange|wrong|not working|stopped)\b/i
  if (!jobs.length && trouble.test(sentence) && sentence.split(/\s+/).length >= 6 && !/\b(?:i|we)\s+(?:need|have|want|should|must|ought)\b/i.test(sentence) && !/^(?:i|we)\s+(?:feel|felt|am|was)\b/i.test(sentence))
    return [`Look into: ${sentence.replace(/[.!?]+\s*$/, '').replace(/,\s*which is probably\b/i, ', probably')}`.replace(/'/g, '’')]
  return jobs
    // Each word pointing elsewhere in turn: "send it to him" is the spreadsheet, then Mandla (at most three, so it ends).
    .map((one) => {
      let job: string | null = one.replace(/[.,;!?\s]+$/, '')
      for (let turn = 0; turn < 3 && job; turn++) { const next = pointedAt(job, sentence); if (next === job) break; job = next }
      return job
    })
    .filter((one): one is string => !!one && one.split(/\s+/).length >= 2)
    .map((one) => whose(one, sentence).replace(/'/g, '’'))
}

/** A short thing to do, or one saying "they", gets whose it is from the sentence's start ("book a service" for the car). */
function whose(one: string, sentence: string): string {
  const of = /^(?:(?:also|oh|and|so)\s+)*(?:the|my|our)\s+([\w-]+?)(?:'s|\s+is|\s+has|\s+keeps)\b/i.exec(sentence) ?? /^([A-Z][\w-]*(?:\s+[a-z][\w-]*)?)\s+(?:opens|closes|starts|is|are)\b/.exec(sentence)
  if (!of || !(one.split(/\s+/).length <= 3 || /\bthey\b/i.test(one)) || one.toLowerCase().includes(of[1].toLowerCase())) return one
  return `${one} for ${/^[A-Z]/.test(of[1]) ? of[1] : `the ${of[1]}`}`
}

/** How things are, made into what to do about it: "the passport expires in March" is "Renew the passport by March". */
function doneAbout(lead: string): string | null {
  let m: RegExpExecArray | null
  if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:is|are)\s+(?:up for renewal|due for renewal|expiring)\b/i.exec(lead))) return `Renew the ${m[1]}`
  if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:got|have got|has got|are getting|is getting|became)\s+(?:much\s+|a lot\s+|way\s+)?(?:worse|slower)\b/i.exec(lead))) return `Look into the ${m[1]}`
  if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:is|are)\s+(due\s+.+)$/i.exec(lead))) return cap(`${/^the\b/i.test(lead) ? 'the ' : ''}${m[1]} ${m[2].replace(REASON, '').replace(/\s+and\s+.*$/i, '')}`.trim())
  if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+expires?\s+(.+)$/i.exec(lead))) return `Renew the ${m[1]} by ${m[2].replace(/^(?:at|on|by|in)\s+/i, '').replace(REASON, '')}`.trim()
  if ((m = /\b(?:that|the)\s+([\w\s-]+?)\s+(?:that\s+)?auto-?renews\s+(on\s+the\s+\d+\w*|on\s+\S+)/i.exec(lead))) return `Decide on the ${m[1].trim()} before it renews ${m[2]}`
  // "The printer is out of ink": what to buy, for what.
  if ((m = /^(?:the\s+|my\s+|our\s+)?([a-z][\w\s-]{2,30}?)\s+(?:is|are)\s+(?:all\s+)?out of\s+(.+)$/i.exec(lead))) return `Buy ${m[2].replace(REASON, '')} for the ${m[1].trim()}`
  // "The lawn needs cutting": the job, said as a job.
  if ((m = /(?:^|\band\s+)(?:the\s+|my\s+|our\s+)?([a-z](?:(?!\s(?:is|are|and)\s)[\w\s-]){2,30}?)\s+needs?\s+(\w+ing)\b\s*(.*)$/i.exec(lead)) && !/^(?:i|we)$/i.test(m[1])) return `${cap(base(m[2]).toLowerCase())} the ${m[1].trim()}${m[3] ? ` ${m[3]}` : ''}`
  if ((m = BROKEN.exec(lead))) return `${m[2] === 'out' || m[2] === 'dead' ? 'Replace' : 'Fix'} the ${m[1].trim()}`
  if ((m = /^(?:the\s+|my\s+|our\s+)?([a-z][\w\s-]{2,30}?)\s+needs?\s+(.+)$/i.exec(lead)) && !/^(?:i|we)$/i.test(m[1])) return `Get ${m[2].replace(REASON, '')} for the ${m[1]}`
  if ((m = /\b(?:i'?m|we'?re|i am|we are)\s+(?:all\s+)?out of\s+(.+)$/i.exec(lead))) return `Buy ${m[1].replace(REASON, '')}`
  return null
}

function sentenceSaid(sentence: string): string[] {
  const whole = sentence.replace(FILL, '').replace(/[.!?]+$/, '')
  let w: RegExpExecArray | null
  // "For the website, the form is broken and the images load slowly, both need sorting": a fix for each.
  if ((w = /^(?:(?:for|in|on|with)\s+([^,]+),\s*)?(.+?),?\s*(?:both|they both|all|each)\s+(?:of them\s+)?needs?\s+(\w+ing)(?:\s+out)?\b\s*(.*)$/i.exec(whole))) {
    const [, topic, parts, doing, tail] = w
    const verb = cap(base(doing).toLowerCase())
    return parts.split(/\s+and\s+|,\s*/i).map((part) => {
      const noun = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:is|are)\s/i.exec(part)
      const when = tail ? ` ${tail}` : ''
      return noun ? `${verb} ${topic ? `${topic}'s ` : 'the '}${noun[1]}${when}` : `${verb} ${topic ? `${topic}: ` : ''}${part}${tail ? `, ${tail}` : ''}`
    })
  }
  // "The dentist, I think I'm due?": a visit to book.
  if ((w = /^(?:the\s+|my\s+)?([a-z][\w-]*(?:\s+[\w-]+){0,2}),\s*(?:i\s+think\s+)?(?:i'?m|i am|we'?re)\s+(?:over)?due\b/i.exec(whole))) return [`Book the ${w[1]}`]
  // "Gym, starting again Monday" and "Running again from Wednesday": the thing, to start.
  if ((w = /^(?:([a-z][\w-]*(?:\s+[a-z][\w-]*){0,2}),\s*)?([a-z]{3,}ing)\b\s+(.*)$/i.exec(whole)) && !SAYS.test(w[2]) && whole.split(/\s+/).length <= 8)
    return [`${cap(base(w[2]).toLowerCase())}${w[1] ? ` ${w[1].toLowerCase()}` : ''} ${w[3].replace(REASON, '')}`.trim()]
  const found: { one: string; job: boolean }[] = []
  for (const clause of sentence.split(/\s*;\s*|,\s*(?=(?:but|and|so|or|plus)\s+(?:i|we|tonight|also|still)\b)|\s+(?:but|and)\s+(?=i\s+(?:also|still|never|haven|need|have|should|want))/i)) {
    const lead = clause.replace(FILL, '').replace(/[.!?]+$/, '')
    let m: RegExpExecArray | null
    if ((m = MEANS.exec(lead))) found.push({ one: cap((m[1] ?? m[2]).replace(REASON, '').trim()), job: true })
    else if ((m = /\b(?:never|haven'?t|have not|hasn'?t|didn'?t)\s+(?:even\s+|yet\s+|actually\s+)*(replied to|replied|sent|opened|told|called|booked|paid|done|finished|started|answered|emailed|written|fixed|bought|checked|cancell?ed|canceled)\b\s*(.*)$/i.exec(lead)))
      found.push({ one: `${PAST[m[1].toLowerCase()] ?? cap(m[1])} ${m[2].replace(REASON, '')}`.trim(), job: true })
    // "I'm supposed to be drinking more water, getting a haircut ..., and starting that book": one task each.
    else if ((m = /\bsupposed to be\s+([a-z]+ing\b.*)$/i.exec(lead))) {
      for (const item of m[1].split(/,\s*(?:and\s+)?|\s+and\s+(?=[a-z]+ing\b)/i)) {
        const one = /^([a-z]+ing)\b\s*(.*)$/i.exec(item.trim().replace(/^(?:finally|also|actually|really|maybe|still)\s+/i, ''))
        if (one) found.push({ one: cap(`${base(one[1])} ${one[2]}`.replace(REASON, '').trim()), job: true })
      }
    } else {
      // Said as an order, at the clause's start or after a comma or "so" ("the card is empty so top it up").
      const order = lead.split(/,\s*|\s+so\s+/).map((part) => part.replace(FILL, '').trim()).find(isOrder)
      const about = order ? null : doneAbout(lead)
      if (order || about) found.push({ one: order ? cap(order.replace(REASON, '').trim()) : about!, job: !!order })
    }
  }
  // "So I should do that before it lapses" beside "the domain is up for renewal": the renewal is the job.
  const vague = (one: string): boolean => /^(?:do|look at|look into|deal with|sort|sort out|handle|see to)\s+(?:that|it|this)\b/i.test(one)
  const told = found.some((f) => !f.job)
  return found.filter((f) => !(told && vague(f.one))).map((f) => f.one)
}

/** True for a dump written in sentences, not said as a list: long lines of prose, a few words to a comma or more. */
export const isProse = (text: string): boolean => {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).filter((one) => one.trim())
  const words = text.split(/\s+/).filter(Boolean).length
  // A paragraph, not a list: many sentences run on in few lines ("Water the plants. Return the books." is prose, short
  // as each sentence is). A list keeps one thing to a line, full stop or not.
  const lines = text.split('\n').filter((one) => one.trim()).length
  const ends = (text.match(/[.!?](?=\s|$)/g) ?? []).length
  // Said in one breath, one thing a comma ("call mum friday, pay rent, book the dentist", fifty of them): a list however
  // long, with next to no full stops. Taken for one endless sentence, fifty things came out as one task (24 Dec).
  const commas = (text.match(/[,;](?!\s*\d)/g) ?? []).length
  if (commas > 4 * ends && words / (commas + 1) <= 8) return false
  return (words >= 60 && words / Math.max(1, sentences.length) >= 9) || (words >= 30 && ends >= 2 * lines)
}

/** What a prose dump says needs doing, once each: a thing said again in a later sentence, in two words, is kept the first time. */
export function thingsToDo(text: string): string[] {
  const kept: string[] = []
  const words = (one: string): Set<string> => new Set(one.toLowerCase().match(/[\p{L}\p{N}']{3,}/gu) ?? [])
  for (const sentence of text.replace(/\r\n?/g, '\n').split(/(?<=[.!?…])\s+(?=["“'‘(]?\p{Lu})|\n+/u)) {
    const earlier = kept.length
    for (const one of thingsSaid(sentence.trim())) {
      const these = words(one)
      const same = kept.slice(0, earlier).some((was) => { const those = words(was); const both = [...these].filter((w) => those.has(w)).length; return both / Math.max(1, Math.min(these.size, those.size)) >= 0.7 })
      if (!same) kept.push(one)
    }
  }
  return kept
}

/** A brain dump as the sheet shows it: each piece a task to fix, change or leave out before any is made. */
export const dumpOut = (text: string): Sorted[] =>
  (isProse(text) ? thingsToDo(text) : splitDump(text)).map((words, n) => ({ id: `d${n}`, kind: 'task', text: words.charAt(0).toUpperCase() + words.slice(1), steps: [], done: false, under: null, tag: null, suggest: null }))
