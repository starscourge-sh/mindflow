import { gitHubEmojis, shortcodeToEmoji } from '@tiptap/extension-emoji'
import { ownName } from './property-words.ts'
import { AUDIO_END } from './media-words.ts'
import { soundName } from './sound-words.ts'

// What a #tag is, as in tag-words.ts (test/tag-words.test.ts keeps the two the same):
// written out here because node's test runner loads this file on its own.
export const TAG_HERE = String.raw`[\p{L}\p{Extended_Pictographic}][\p{L}\p{M}\p{N}\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u20e3_-]*`

/**
 * Turning a Markdown file of jottings into captures.
 *
 * One capture per top-level line, with whatever is indented under it. A code
 * block is one capture whole. Headings, quotes, rules and blank lines only
 * separate things, and a `## Related` section ends the file. The body stays
 * Markdown; the editor reads it as such the first time it is opened.
 */
export function chunks(text: string): string[] {
  const lines = text.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n')
  const out: string[] = []
  let current: string[] | null = null
  let fenced = false
  const flush = (): void => {
    if (current) out.push(current.join('\n').trim())
    current = null
  }

  for (const line of lines) {
    if (fenced) {
      current?.push(line)
      if (line.trim().startsWith('```')) fenced = false
      continue
    }
    if (/^## Related/.test(line)) break
    if (line.trim().startsWith('```')) {
      flush()
      current = [line]
      fenced = true
    } else if (!line.trim() || /^(#|>|---)/.test(line)) flush()
    else if (/^\s/.test(line) && current) current.push(line)
    else {
      flush()
      current = [line]
    }
  }
  flush()
  return out.filter(Boolean)
}

/**
 * The first line as plain words: no list marker, no bold, links as their text.
 * Past a code block's opening fence, or every block of commands is "bash".
 */
export const titleOfMarkdown = (chunk: string): string =>
  // Past the frontmatter, rules, and lines that are only a picture: "---" or
  // "!" is no name for a note.
  (chunk.replace(/^---\n[\s\S]*?\n---(\n|$)/, '').split('\n').find((line) => {
    const words = line.replace(/!\[\[.*?\]\](?!\])|!\[[^\]]*\]\([^)]*\)/g, '').trim()
    return words && !words.startsWith('```') && !/^([-*_])(\s*\1){2,}$/.test(words)
  }) ?? '')
    .replace(/!\[\[.*?\]\](?!\])|!\[[^\]]*\]\([^)]*\)/g, '')
    // A heading's #s, a quote's >, and a callout's [!type] are marks, not words.
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*(>\s*)+(\[![\w-]+\][+-]?\s*)?/, '')
    .replace(/^\s*([-*]|\d+\.)\s+(\[[ x]\]\s+)?/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Obsidian's own marks: [[page|shown]], [[page]], $maths$, ==highlight==, ~~struck~~.
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\$(?=\S)([^$\n]*?\S)\$(?!\d)/g, '$1')
    .replace(/==|~~/g, '')
    .replace(/[*_`]/g, '')
    .trim()

/** A file or folder name without the 32-character id a Notion export adds: "Classes e2293dde…" is "Classes". */
export const withoutNotionId = (name: string): string => name.replace(/\s+[0-9a-f]{32}$/i, '')

/**
 * A note's frontmatter as plain words: `key: value`, `key: [a, b]`, and a
 * key with a list of `- a` lines under it, each list joined with commas.
 * Not a whole YAML reader; Obsidian's properties are only ever these shapes.
 */
export function propertiesOf(front: string): Record<string, string> {
  const unquote = (text: string): string => text.trim().replace(/^(["'])([\s\S]*)\1$/, '$2').trim()
  const found: Record<string, string> = {}
  let key = ''
  for (const line of front.split('\n')) {
    const item = /^\s*-\s+(.*)$/.exec(line)
    if (item && key) {
      found[key] = [found[key], unquote(item[1])].filter(Boolean).join(', ')
      continue
    }
    const pair = /^([^\s:#-][^:]*):(?:\s+(.*))?$/.exec(line)
    if (!pair) continue
    key = ownName(pair[1].trim())
    const value = (pair[2] ?? '').trim()
    found[key] = /^\[.*\]$/.test(value) ? value.slice(1, -1).split(',').map(unquote).filter(Boolean).join(', ') : unquote(value)
  }
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value))
}

/**
 * A file that holds credentials themselves, not notes about them: `.env`,
 * `credentials.csv`, `passwords.md`, keys and keychains, and folders named for
 * them. "Secrets Manager" and "Store credentials in SSM" are study notes and
 * come in.
 */
export const isPrivateFile = (name: string, folder: boolean): boolean =>
  folder
    ? /^((r-)?creds?|credentials|secrets|passwords|private[-_ ]?keys?)$/i.test(name)
    : /^\.env(\..*)?$|(^|[-_ .])(credentials?|passwords?|creds|secrets)(\.\w+)?$|\.(pem|key|p12|pfx|kdbx|keychain)$|^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$|private[-_ ]?key/i.test(name)

/**
 * A name that is about passwords and logins without being a key file: a note
 * called "Passwords 2024", "Recovery codes" or "AWS logins", or anything in a
 * folder called that, or "Private" or "Keys". It comes in, marked private,
 * rather than being left behind. "Secrets Manager" is a study note and comes in as it is.
 */
export const looksPrivate = (path: string): boolean =>
  path.split(/[/\\]/).some((part, at, all) =>
    /(?<![a-z])(passwords?|credentials?|creds|recovery[-_ ]?codes?|api[-_ ]?keys?|logins?)(?![a-z])/i.test(part) ||
    (at < all.length - 1 && /^(private|keys)$/i.test(part)) ||
    isPrivateFile(part, at < all.length - 1))

/** When the file says it was made, or nothing. */
export const createdOf = (text: string): string | null => {
  const said = /^created:\s*(\S+)/m.exec(text)?.[1]
  // "created: soon" is no date: the file's own is used instead.
  return said && !Number.isNaN(Date.parse(said)) ? said : null
}

/**
 * A best guess at what a jotting is, from the cheap signals only: the tags the
 * old inbox used, a name and a colon, a question, a lone word, a link, length.
 * Anything it cannot place is the file's own kind. It is a first pass for
 * triage to correct, not a judgement.
 */
export function guessKind(chunk: string, fallback: string): string {
  const text = titleOfMarkdown(chunk)
  // The old inbox's own tags, where they name a kind: a goal is a todo.
  // #bit is a tag of its own now: the note keeps it, and is private by it.
  const tag = /#(quote|goal|word)\b/.exec(chunk)?.[1]
  if (tag) return tag === 'goal' ? 'todo' : tag
  if (/^\s*[-*]\s+\[ \]/.test(chunk)) return 'todo'
  return kindOf(text.replace(/^\s*[-*]\s*\[?/, '')) ?? fallback
}

/** The old inbox's "$2026-06-05 08:34:42$ 💭 »" prefix: its time, and the text without it. */
export function unstamp(chunk: string): { text: string; at: string | null } {
  const match = /\$(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\$\s*💭\s*»\s*/.exec(chunk)
  const at = match ? new Date(match[1].replace(' ', 'T')) : null
  // A stamp that is no real time ("2026-13-45") keeps the words, undated.
  return match
    ? { text: chunk.replace(match[0], ''), at: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null }
    : { text: chunk, at: null }
}

/** A joke or a bit by its first words: a note that gets #bit, and so stays private. */
export const isBit = (line: string): boolean => /^(joke|bit)\b/i.test(line.trim())

/** How a quote names who said it, before or after the words: "said", "told me", "wrote", "put it". */
// "said by Socrates" names Socrates, not "by Socrates" (the owner, 19 Dec: “Know thy self” said by soc gave "by soc").
const SAID = String.raw`(?:once |always |used to |would )?(?:said|says|say|told me|tells me|wrote|writes|asked|asks|put it|puts it)(?:\s+by)?`

/** One letter of a credit after its dash: a hyphen or an apostrophe inside a word is part of the name ("Slaughterhouse-Five", "Flannery O'Connor"), never its end. */
export const CREDIT_LETTER = String.raw`(?:[^-–—”"']|(?<=\p{L})[-'](?=\p{L}|$))`
const CREDITED = new RegExp(String.raw`[”"']\s*([-–—]\s*(${CREDIT_LETTER}{2,90}?))\s*$`, 'u')

/**
 * Who said a quote, and where its line says so (`from` to `to`), so the box
 * can light it and the note keep the words without it. Read three ways:
 * “Words” - Marcus Aurelius, Meditations · “Words,” said Tom · Tom said “words”
 * (or Tom: “words”). Only beside quote marks, so a dash or a "said" in the
 * middle of a thought is left alone. Empty when the line names no one.
 */
export function saidBy(line: string): { who: string; where: string; year: string; page: string; from: number; to: number; said: boolean } {
  const tail = CREDITED.exec(line)
  if (tail) {
    const [who = '', ...rest] = tail[2].trim().split(',').map((part) => part.trim())
    // A year ("1818") and a page ("p. 42") after the source are their own fields, not part of its name.
    const year = rest.find((part) => /^(1\d|20)\d\d$/.test(part)) ?? ''
    const page = rest.find((part) => /^pp?\.?\s*\d+(\s*[-–]\s*\d+)?$/i.test(part)) ?? ''
    return { who, where: rest.filter((part) => part && part !== year && part !== page).join(', '), year, page, from: tail.index + 1, to: line.length, said: true }
  }
  const after = new RegExp(String.raw`[”"]([,.]?\s*${SAID}\s+([^,”"“.!?]{2,40}?))\s*[.!]?\s*$`, 'i').exec(line)
  const before = new RegExp(String.raw`^(\s*([^"“”:]{1,40}?)(?:\s+${SAID}[,:]?|:)\s*)(?=["“])`, 'i').exec(line)
  const who = (after?.[2] ?? before?.[2] ?? '').trim()
  // "She said “…”" is a quote all the same; only a name goes in Who said it.
  if (!who || /^(i|we|you|it|this|that|he|she|they|someone|somebody)$/i.test(who)) return { who: '', where: '', year: '', page: '', from: -1, to: -1, said: !!who }
  return after ? { who, where: '', year: '', page: '', from: after.index + 1, to: line.length, said: true } : { who, where: '', year: '', page: '', from: 0, to: before![1].length, said: true }
}

/**
 * What a line of text most likely is, from how it is worded: the kind the
 * capture box suggests as you type, and the import's guess. Null when it reads
 * as a plain note.
 */
/**
 * Words shaped as a paragraph, never a task: a task is said in a few words. Past 20 words, or three sentences or more,
 * it is a thought or a brief, whatever its first word, and whatever "today" or a capitalised name sits inside it (the
 * owner, 2 Dec: a 103-word paragraph about pipelines read as "A task, today, with Claude").
 */
export const isProse = (line: string): boolean => {
  const text = line.trim()
  if (text.split(/\s+/).length > 20) return true
  // A sentence ends at . ! or ? followed by a space and more words ("e.g." and "3.5" are not ends).
  return (text.match(/(?<!\b\p{L})[.!?]["”’)]*\s+(?=\S)/gu)?.length ?? 0) >= 2
}

/**
 * The kinds the Mac's model may give a quick capture line where kindOf read nothing: something to do, or a note.
 * Never a quote: someone else's words come marked (quotation marks round them, "said", "- name") and kindOf reads
 * those signs; an unmarked line is the person's own thought ("i want to be the context machine ...", the owner,
 * 7 Dec: "why 'quote'?"). The model only suggests; it never names their words as someone else's.
 */
export const MODEL_KINDS = ['task', 'note'] as const
export const modelKind = (answer: unknown): 'todo' | null => (answer === 'task' ? 'todo' : null)

/** "What is entropy?", "What's a gerund?": a few words asked after, a Word to look up (Lookups), not a question to carry for weeks.
 * Not "What is the meaning of life?" or "What is the point?": words that ask for a view, not a definition. */
const SHORT_WHAT = /^what(?:'s|’s| is| are) (?!(?:an? |the )?(?:meaning|point|purpose|reason|difference|best|right|answer|truth|future|plan|catch)\b)(?:an? |the )?[\p{L}\p{N}'’-]+(?: [\p{L}\p{N}'’-]+){0,2}\s*\?$/iu

export function kindOf(line: string): string | null {
  const text = line.trim()
  if (/^https?:\/\/\S+$/.test(text)) return 'link'
  if (isProse(text)) return /^["“].+["”]/.test(text) || (/["“].+["”]/.test(text) && saidBy(text).said) ? 'quote' : null
  // Starts with something to do, or to tell someone: "tell rory to", "ping Sam".
  // Done again counts too: "rewatch", "reread", "resend".
  if (/^(?:re-?)?(todo|to do|fix|add|buy|call|phone|ring|book|email|mail|ask|tell|ping|text|message|reply|respond|chase|follow up|check|look into|look up|find|remind|cancel|pay|get|send|order|renew|schedule|arrange|organise|organize|plan|prepare|return|pick up|drop off|collect|finish|start|sort out|set up|install|update|clean|tidy|move|write|read|watch|try|visit|meet|contact|confirm|sign|submit|file|build|make|create|design|draft|research|learn|study|practi[cs]e|review|refactor|deploy|ship|implement|test|debug|publish|post|upload|download|back up|prep|apply|register|sign up|wash|cook|bake|repair|replace|print|scan|share|invite|thank|figure out|work on|need to|have to|must|should|remember to|don'?t forget)\b(?!\s*:)/i.test(text) && !/\?\s*$/.test(text)) return 'todo'
  // "Book: Thinking, Fast and Slow" is a label, not something to do; but
  // anything that comes round again ("water the plants every 3 days") is.
  if (/\b(every!?\s+(other )?(\d+ )?(day|week|month|year|morning|evening|night|weekday|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?|daily|weekly|fortnightly|monthly|yearly)\b/i.test(text) && !/\?\s*$/.test(text)) return 'todo'
  // A question is a question, not a todo; "Name: words" is a quote only when
  // there are words enough to be said, not a label like "Shopping list: eggs", and only when
  // the words carry no aside of your own: "Vigil: for everything you capture (is this a good
  // tag line)" asks you something, so it is your note, not Vigil's words.
  const named = /^\p{Lu}[\p{L}\p{M}\p{N}_.'-]*(?: \p{Lu}[\p{L}\p{M}\p{N}_.'-]*){0,2}( \([^)]*\))?: ((?:\S+\s+){4,}\S.*)$/u.exec(text)
  const aside = !!named && (/\?/.test(named[2]) || /\([^)]*\)/.test(named[2]))
  if (/^["“].+["”]/.test(text) || (/["“].+["”]/.test(text) && saidBy(text).said) || (named && !aside) || /^["“'].+["”']\s*[-—]\s*\w/.test(text)) return 'quote'
  if (/^[\p{L}\p{N}_'-]+$/u.test(text) || /\bmeaning$/i.test(text) || /^(define|what does .+ mean)/i.test(text) || SHORT_WHAT.test(text)) return 'word'
  return null
}

type Node = { type?: string; text?: string; attrs?: { latex?: string; label?: string; name?: string }; content?: Node[] }

/**
 * A node's own words, as a reader sees them: text, the source of its maths,
 * and an emoji as its character, which the editor stores only by name.
 */
export const wordsOf = (node: Node): string =>
  node.type === 'hardBreak'
    ? '\n'
    : node.type === 'noteLink'
      ? (node.attrs?.label ?? '')
    : node.type === 'emoji'
      ? (shortcodeToEmoji(node.attrs?.name ?? '', gitHubEmojis)?.emoji ?? '')
      : (node.text ?? node.attrs?.latex ?? (node.content ?? []).map(wordsOf).join(''))
/** The blocks that hold words directly: paragraphs and headings, however deep. */
const textBlocks = (node: Node): Node[] =>
  // A code block is not a line of words: a note of code alone is named "Code", never "// block 1".
  node.type === 'codeBlock' ? [] :
  // A formula on a line of its own is a line of its own: taken as words of the note around it, a note holding one
  // was named its title and its formula run together ("Slash passE = mc^2").
  node.type === 'blockMath' ? [node] :
  node.content?.some((child) => child.text !== undefined || child.type === 'hardBreak' || child.type === 'emoji' || child.type === 'noteLink' || child.type === 'inlineMath') ? [node] : (node.content ?? []).flatMap(textBlocks)

/** A note holding a file alone goes by the file's own name ("box-book.pdf"), read from its stored body: it was "File". A recording's is the one it shows, without the file's ending. */
export function fileNamed(raw: string): string {
  const name = /"type":"attachment","attrs":\{[^}]*?"name":"((?:[^"\\]|\\.)+)"/.exec(raw)?.[1]
  try {
    const own = name ? (JSON.parse(`"${name}"`) as string) : ''
    return AUDIO_END.test(own) ? soundName(own) : own
  } catch {
    return ''
  }
}

/**
 * The first line with words in it: what a capture is called. From the
 * editor's JSON, a line runs to the end of its block or a line break, with its
 * bold and links kept whole; from Markdown, its first line without markers.
 */
export function firstLine(body: unknown, /** Only the start of a document was read: tags alone are no answer, as words may follow them. */ start = false): string {
  if (typeof body === 'string') return titleOfMarkdown(body.replace(/^\s*\n/, ''))
  // A line of tags alone ("#bit" over a joke) names nothing: the first line
  // with words does, its tags kept after it so lists still show them.
  let tags = ''
  for (const block of body ? textBlocks(body as Node) : []) {
    for (const one of wordsOf(block).split('\n')) {
      // A transcript's time ("[0:00] Pick up eggs") is not a name: a voice note is named by its first words.
      const line = one.trim().replace(/^\[(?:\d{1,2}:)?\d{1,2}:[0-5]\d\]\s*/, '')
      if (!line) continue
      if (!line.replace(new RegExp(`(?:^|\\s)#${TAG_HERE}(?:/${TAG_HERE})*`, 'gu'), '').trim()) {
        tags ||= line
        continue
      }
      return tags ? `${line} ${tags}` : line
    }
  }
  return start ? '' : tags
}
