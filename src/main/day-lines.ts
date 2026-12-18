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
const BY = /^.{8,200}\s[-–—]\s?[A-Z][\w.' ]{1,40}$/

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
  const words = (node: DocNode): string =>
    node.type === 'noteLink' ? String(node.attrs?.label ?? '') : node.text ?? (node.content ?? []).map(words).join('')
  const walk = (node: DocNode, depth: number, done: boolean, item: boolean): void => {
    if (!node || typeof node !== 'object' || node.type === 'codeBlock') return
    if (node.type === 'paragraph' || node.type === 'heading') {
      const text = words(node).trim()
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
 * one a comma): only what is said to be done is kept, each as a plain thing to do. "I need to call Mom back" is "Call
 * Mom back"; "I never replied to Priya's email" is "Reply to Priya's email"; "the review is due Friday" stays with its
 * day; "the kitchen tap is dripping" is "Fix the kitchen tap"; "I'm supposed to be drinking more water, getting a
 * haircut" is one task each. Worry, asides and reasons ("because she's the one who has the numbers") are left out.
 */
const PAST: Record<string, string> = { 'replied to': 'Reply to', replied: 'Reply to', sent: 'Send', opened: 'Open', told: 'Tell', called: 'Call', booked: 'Book', paid: 'Pay', done: 'Do', finished: 'Finish', started: 'Start', answered: 'Answer', emailed: 'Email', written: 'Write', fixed: 'Fix', bought: 'Buy', checked: 'Check', cancelled: 'Cancel', canceled: 'Cancel' }
/** "getting" "get", "booking" "book", "drinking" "drink", "making" "make". */
const base = (ing: string): string => {
  const stem = ing.replace(/ing$/i, '')
  if (/([b-df-hj-np-tv-z])\1$/i.test(stem) && !/(ll|ss|ff|zz)$/i.test(stem)) return stem.slice(0, -1)
  if (/(?:mak|tak|giv|hav|writ|driv|us|bak|mov|leav|com|clos|chang|rid)$/i.test(stem)) return `${stem}e`
  return stem
}
const cap = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1)
/** Where a thing to do ends and the reason or the aside begins. */
const REASON = /\s*(?:,|;|:|\s-\s)?\s*\b(?:because|but|since|though|which is|so that|so i|so (?:he|she|they|we|it)|and at this point|before i|if i|or i|like it'?s)\b.*$|[,;:].*$/i

/** A line that starts with one of these is something to do, said as an order to yourself ("Call mom on Sunday."). */
const DOING = new Set(('add answer apply archive arrange ask back bake book buy call cancel change chase check choose clean clear close collect '
  + 'complete confirm cook delete deliver do download draft drop email empty file fill finish fix follow get give go hand install learn '
  + 'look mail make message move nudge order organise organize pack pay phone pick plan post practise practice prepare print publish '
  + 'put read record register remind renew reply research return review ring schedule sell send set ship sign sort start study submit '
  + 'take tell test text tidy try update upload visit wash watch write').split(' '))
const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day'
/** Words that point back ("look at that", "nudge them", "cancel it before then"), standing where a thing to do should. */
const POINTS = /^\w+(?:\s+(?:at|to|on|up|with|about|into|over))?\s+(that|it|this|them|him|her)(?=\s*$|\s+(?:before|after|by|on|again|today|tomorrow|soon|now|up|out|down|then)\b)/i

/**
 * What one sentence says to do, each made to stand alone: "maybe I should nudge them" after "still waiting on DENOSA's
 * numbers" is "Nudge DENOSA about the numbers", "cancel it before then" after "a subscription that charges on the 20th"
 * is "Cancel the subscription before the 20th", and "I have to look at that" beside "Fix the Dropbox to S3 sync" is the
 * same job, kept once. Said in a sentence with no "I need to" ("Call mom on Sunday.", "Clean my desk.") it is kept too
 * (the owner's dump of 18 Dec: 7 of its 23 things came out, 4 of them reading "Look at that", "Nudge them").
 */
function thingsSaid(said: string): string[] {
  // Curly apostrophes read as straight ones (“haven’t” as “haven't”); the words kept are written back as they were.
  const sentence = said.replace(/[’‘]/g, "'").replace(/\bby around\b/gi, 'by')
  return settle(sentenceSaid(sentence), sentence).map((one) => one.replace(/'/g, '’').replace(/[.,;!?\s]+$/, '')).filter((one) => one.split(/\s+/).length >= 2 && !/^(?:do it|it|that|this|have|be)\b/i.test(one))
}

/** The sentence's own words for what "it", "them", "then" and a short "book a service" leave out. */
function settle(said: string[], sentence: string): string[] {
  const found = said.map((one) => one.replace(/[.,;!?\s]+$/, ''))
  const plain = found.filter((one) => !POINTS.test(one))
  const out: string[] = []
  for (const one of found) {
    const m = POINTS.exec(one)
    if (m) {
      if (plain.length) continue
      const who = /\bwaiting\s+(?:on|for)\s+([A-Z][\w-]*)(?:'s)?\s+([a-z][\w-]*)/.exec(sentence)
      const name = /\b(?<!^)([A-Z][A-Z\d-]{1,}|[A-Z][a-z][\w-]*)(?:'s)?\b/.exec(sentence.replace(/^\S+\s*/, ''))
      const thing = /\b(?:a|an|the|my|our)\s+([a-z][\w-]*)/i.exec(sentence.replace(one, ''))
      const pronoun = m[1].toLowerCase()
      const to = /^(?:them|him|her)$/.test(pronoun) ? (who ? `${who[1]} about the ${who[2]}` : name?.[1]) : thing ? `the ${thing[1]}` : null
      if (!to) continue
      let made = one.replace(new RegExp(`\\b${m[1]}\\b`), to)
      const day = new RegExp(`\\b(?:on|by|before)\\s+(the\\s+\\d{1,2}(?:st|nd|rd|th)\\b|${WEEKDAY}\\b|tomorrow\\b)`, 'i').exec(sentence)
      if (day) made = made.replace(/\bthen\b/i, day[1])
      out.push(made)
      continue
    }
    // Short, or "they": whose it is, from the sentence's start ("The car's making that noise ... book a service").
    const whose = /^(?:(?:also|oh|and|so)\s+)*(?:the|my|our)\s+([\w-]+?)(?:'s|\s+is|\s+has|\s+keeps)\b/i.exec(sentence) ?? /^([A-Z][\w-]*(?:\s+[a-z][\w-]*)?)\s+(?:opens|closes|starts|is|are)\b/.exec(sentence)
    if (whose && (one.split(/\s+/).length <= 3 || /\bthey\b/i.test(one)) && !one.toLowerCase().includes(whose[1].toLowerCase()))
      out.push(`${one} for ${/^[A-Z]/.test(whose[1]) ? whose[1] : `the ${whose[1]}`}`)
    else out.push(one)
  }
  return out
}

function sentenceSaid(sentence: string): string[] {
  const found: string[] = []
  const whole = sentence.replace(/^(?:(?:oh|and|but|so|also|plus|okay|ok|still|then)\b[\s,]*)+/i, '').replace(/[.!?]+$/, '')
  let w: RegExpExecArray | null
  // "For Vigil, tags don't save offline and search crawls, both need fixing": one fix each, for that thing.
  if ((w = /^(?:for|in|on)\s+([\w-]+),\s*(.+?),?\s*(?:both|they|all|each)\s+needs?\s+fixing/i.exec(whole))) return w[2].split(/\s+and\s+/i).map((one) => `Fix ${w![1]}: ${one.trim()}`)
  // "I'm out of coffee, so groceries, actually just milk, bread and coffee."
  if ((w = /\bgroceries\b[,:]?\s*(?:actually\s+)?(?:just\s+)?(.*)$/i.exec(whole))) return [w[1] ? `Buy groceries: ${w[1]}` : 'Buy groceries']
  // "Something in us-east-1 is running that shouldn't be and it's pushing the AWS bill up."
  if ((w = /\bsomething\s+(?:in|on)\s+(\S+)\s+is\s+(\w+ing)\b/i.exec(whole))) {
    const pushing = /\bpushing\s+(.+?)\s+up\b/i.exec(whole)
    return [`Find what is ${w[2]} in ${w[1]}${pushing ? ` and pushing ${pushing[1]} up` : ''}`]
  }
  // "People are still seeing old images on sagreetings, which is probably the CloudFront cache headers."
  if ((w = /\b(?:people|users|customers|clients)\s+(?:are|keep)\s+(?:still\s+)?(?:seeing|getting|hitting)\s+(.+?)(?:,\s*which is\s+(?:probably\s+|likely\s+)?(.+))?$/i.exec(whole)))
    return [`Fix ${w[1]}${w[2] ? ` (probably ${w[2]})` : ''}`]
  // "I either write up Tuesday's meeting notes myself or just send the AI notes to admin and let her do it."
  if ((w = /\bi\s+either\s+(.+?)\s+or\s+(?:just\s+)?(.+)$/i.exec(whole)))
    return [`${cap(w[1].replace(/\s+myself$/i, ''))} or ${w[2].replace(/\s+and let (?:him|her|them) do it$/i, '')}`]
  // "Gym, starting again Monday, for real this time."
  if ((w = new RegExp(`^([a-z][\\w\\s-]*?),\\s*start(?:ing)?\\s+(?:it\\s+)?(?:again\\s+)?(?:on\\s+)?(${WEEKDAY}|tomorrow|next week)\\b`, 'i').exec(whole)))
    return [`Start ${w[1].toLowerCase()} again ${/day$/i.test(w[2]) ? `on ${cap(w[2].toLowerCase())}` : w[2]}`]
  // "And the dentist, I think I'm due?"
  if ((w = /^(?:the\s+|my\s+)?([\w\s-]+?),\s*i\s+think\s+i'?m\s+(?:over)?due\b/i.exec(whole))) return [`Book the ${w[1]}`]
  const clauses = sentence.split(/\s*;\s*|,\s*(?=(?:but|and|so|or|plus)\s+(?:i|we|tonight|also|still)\b)|\s+(?:but|and)\s+(?=i\s+(?:also|still|never|haven|need|have|should|want))/i)
  for (const clause of clauses) {
    const lead = clause.replace(/^(?:(?:oh|and|but|so|also|plus|okay|ok|still|then|maybe|just|please|actually|work-?wise)\b[\s,]*)+/i, '')
    const before = found.length
    let m: RegExpExecArray | null
    if ((m = /^(?:need|have|got|gotta)\s+to\s+(.+)$/i.exec(lead))) {
      found.push(cap(m[1].replace(REASON, '').trim()))
      continue
    }
    if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:is|are)\s+(?:up for renewal|due for renewal|expiring)\b/i.exec(lead))) {
      found.push(`Renew the ${m[1]}`)
      continue
    }
    if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:got|have got|has got|are getting|is getting|became)\s+(?:much\s+|a lot\s+|way\s+)?(?:worse|slower)\b/i.exec(lead))) {
      found.push(`Look into the ${m[1]}`)
      continue
    }
    // "I'm supposed to be drinking more water, getting a haircut ..., and starting that book": one task each.
    if ((m = /\bsupposed to be\s+([a-z]+ing\b.*)$/i.exec(lead))) {
      for (const item of m[1].split(/,\s*(?:and\s+)?|\s+and\s+(?=[a-z]+ing\b)/i)) {
        const one = /^([a-z]+ing)\b\s*(.*)$/i.exec(item.trim().replace(/^(?:finally|also|actually|really|maybe|still)\s+/i, ''))
        if (one) found.push(cap(`${base(one[1])} ${one[2]}`.replace(REASON, '').trim()))
      }
      continue
    }
    if ((m = /\b(?:i|we)\s+(?:also\s+|still\s+|really\s+|just\s+)*(?:need|have|want|ought|got|gotta)\s+to\s+(?:also\s+)?(.+)$/i.exec(lead)) ||
      (m = /\b(?:i|we)\s+(?:also\s+|still\s+|really\s+)*(?:should|must)\s+(?:also\s+|really\s+|probably\s+)*(.+)$/i.exec(lead)) ||
      (m = /\bremember to\s+(.+)$/i.exec(lead))) {
      found.push(cap(m[1].replace(REASON, '').trim()))
      continue
    }
    if ((m = /\b(?:never|haven'?t|have not|hasn'?t|didn'?t)\s+(?:even\s+|yet\s+|actually\s+)*(replied to|replied|sent|opened|told|called|booked|paid|done|finished|started|answered|emailed|written|fixed|bought|checked|cancell?ed|canceled)\b\s*(.*)$/i.exec(lead))) {
      found.push(`${PAST[m[1].toLowerCase()] ?? cap(m[1])} ${m[2].replace(REASON, '')}`.trim())
      continue
    }
    if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+(?:is|are)\s+(due\s+.+)$/i.exec(lead))) {
      found.push(cap(`${/^the\b/i.test(lead) ? 'the ' : ''}${m[1]} ${m[2].replace(REASON, '').replace(/\s+and\s+.*$/i, '')}`.trim()))
      continue
    }
    if ((m = /^(?:the\s+|my\s+|our\s+)?(.+?)\s+expires?\s+(.+)$/i.exec(lead))) {
      found.push(`Renew the ${m[1]} by ${m[2].replace(/^(?:at|on|by)\s+/i, '').replace(REASON, '')}`.trim())
      continue
    }
    if ((m = /\b(?:that|the)\s+([\w\s-]+?)\s+(?:that\s+)?auto-?renews\s+(on\s+the\s+\d+\w*|on\s+\S+)/i.exec(lead))) {
      found.push(`Decide on the ${m[1].trim()} before it renews ${m[2]}`)
      continue
    }
    if ((m = /^(?:the\s+|my\s+|our\s+)?([a-z][\w\s-]{2,40}?)\s+(?:has been|have been|is|are|keeps?|kept)\s+(?:\w+\s+)?(out|broken|dripping|leaking|not working|blocked|flat|dead)\b/i.exec(lead))) {
      found.push(`${m[2] === 'out' || m[2] === 'dead' ? 'Replace' : 'Fix'} the ${m[1].trim()}`)
    }
    // Said as an order to yourself, at the clause's start or after a comma ("..., cancel it before then").
    if (found.length === before) {
      const parts = lead.split(/,\s*/)
      const order = parts.find((part) => DOING.has(part.trim().split(/\s+/)[0]?.toLowerCase() ?? ''))
      if (order) found.push(cap(order.trim().replace(REASON, '').trim()))
    }
  }
  return found
}

/** True for a dump written in sentences, not said as a list: long lines of prose, a few words to a comma or more. */
export const isProse = (text: string): boolean => {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).filter((one) => one.trim())
  const words = text.split(/\s+/).filter(Boolean).length
  return words >= 60 && words / Math.max(1, sentences.length) >= 9
}

/** What a prose dump says needs doing, once each: a thing said twice, in two words, is kept the first time. */
export function thingsToDo(text: string): string[] {
  const kept: string[] = []
  const words = (one: string): Set<string> => new Set(one.toLowerCase().match(/[\p{L}\p{N}']{3,}/gu) ?? [])
  for (const sentence of text.replace(/\r\n?/g, '\n').split(/(?<=[.!?…])\s+(?=["“'‘(]?[A-Z])|\n+/)) {
    for (const one of thingsSaid(sentence.trim())) {
      const these = words(one)
      const same = kept.some((was) => { const those = words(was); const both = [...these].filter((w) => those.has(w)).length; return both / Math.max(1, Math.min(these.size, those.size)) >= 0.7 })
      if (!same) kept.push(one)
    }
  }
  return kept
}

/** A brain dump as the sheet shows it: each piece a task to fix, change or leave out before any is made. */
export const dumpOut = (text: string): Sorted[] =>
  (isProse(text) ? thingsToDo(text) : splitDump(text)).map((words, n) => ({ id: `d${n}`, kind: 'task', text: words.charAt(0).toUpperCase() + words.slice(1), steps: [], done: false, under: null, tag: null, suggest: null }))
