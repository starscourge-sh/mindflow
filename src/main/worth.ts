/**
 * The one "worth showing" check every suggestion the app makes from a person's notes passes first: the Feed's posts
 * and "From the archives" (book-insights.ts, the pool), the insights Hal AI writes (Connect, Stretch,
 * Surprise me), and a folder's "Could be gems" (gem-worth.ts `whyNot`). The owner, 27 Nov: "i have on multiple
 * occasions complained about how weak and sometimes down right pointless your gems are": a meeting's transcript of song
 * lyrics as "From the archives", a Reframe of "pdf export looks like dogshit", a link with a title.
 *
 * Code first and cheap: a transcript, a to-do, a bug or a line about the app, a placeholder, a link or code with
 * little else, a list of names, too little said. Hal AI then judges what is left where it is on (insights.ts,
 * folder-gems.ts). No Electron and no database in it, so a unit test runs it as it is (test/worth.test.ts).
 */

import { APP_NAME } from './name.ts'

/** Web addresses, written out or bare ("davrous.com/2013/06/13/..."). */
const URL = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|dev|sh|co|uk|za|ai|app|me|edu|gov|ly|tv|gg)(?:\/\S*)?/gi
/** A transcript's line: "[0:18] Speaker 1: ...", "12:04 Anna: ...". */
const SPOKEN = /^\s*[[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?\s*[-–]?\s*\p{L}[\p{L}\p{N} .'-]{0,30}:/u
/** A line of code, a shell prompt or markup. */
const CODE = /(?:[;{}]\s*$|=>|^\s*(?:const|let|var|function|def|class|import|from|return|public|private|static|SELECT|INSERT|UPDATE|npm|git|cd|sudo|brew|pip)\s|^\s*<\/?[a-z][\w-]*[\s>/]|^\s*[$>]\s+\w|^\s*\w+(?:\.\w+)*\([^)]*\)\s*;?\s*$)/
/** The app itself, by the name it has now, a space typed in it or not: a name it once had is a word a person may write (a candlelight vigil). */
const APP = new RegExp(`\\b(?:${[...APP_NAME].join('\\s?')}|hal ai)\\b`, 'i')
/** A bug or a complaint about software, not an idea. */
const BUG = /\b(?:bugs?|buggy|glitch(?:y|es)?|(?:does ?n[o']?t|doesnt|won'?t|cant|can'?t) work(?:s|ing)?|not working|looks? like (?:dog)?shit|looks? like crap|looks? (?:bad|awful|terrible|off|wrong)|feature request)\b/i
/** A placeholder, nothing said. */
const PLACEHOLDER = /^(?:test(?:ing)?\s*\d*|this is a test|lorem ipsum.*|untitled|asdf\w*|tbd|todo|xxx+|placeholder|new (?:note|page)|hello world|[.\-–_?!]+)$/i
/** A to-do: it starts with what to do. Someone's words are never read this way. */
export const TODO = /^(?:\[[ x]\]|todo\b|to do\b|remember to\b|don'?t forget\b|need to\b|i need to\b|must\b|please\b|look into\b|make sure\b|check\b|buy\b|call\b|email\b|ring\b|pay\b|send\b|fix\b|finish\b|look up\b|create\b|add\b|remove\b|delete\b|update\b|install\b|set up\b|reach out\b|follow up\b|schedule\b|reply\b|submit\b|use\b|get\b|find\b|reference\b|research\b|copy\b|move\b|clean\b|prep(?:are)?\b|sign up\b|cancel\b|renew\b|order\b|post\b|publish\b|record\b|watch\b|read\b|try\b|ask\b|look at\b|make a\b|build a\b|write a\b|have (?:a|an|some)\b|support\b|allow\b|let (?:me|users?)\b)/i
/** A label and a title, not a sentence: "Go: Build Your Own Database from Scratch", "Python: RAG for Document Search". */
const TITLE = /^[^\s:]+(?:\s[^\s:]+){0,2}:\s/
const ENDED = /[.!?"”’]\)?$/
/** Tags that file a note as work or as a recording. */
const WORK_TAGS = new Set(['todo', 'bug', 'task', 'fix', 'recording', 'meeting', 'transcript'])

const linesOf = (text: string): string[] => text.split('\n').map((line) => line.trim()).filter(Boolean)
const wordsOf = (text: string): string[] => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []
const opening = (text: string): string => text.replace(/^[\s"“‘'(\-–*_•·]+/, '')
/** The share of a text's lines that are a transcript's, or code. */
const share = (lines: string[], rule: RegExp): number => (lines.length ? lines.filter((line) => rule.test(line)).length / lines.length : 0)

/**
 * Why one line or sentence is not worth showing whatever else it says, or null: a transcript's line, a web address,
 * code, a placeholder, the app or a bug in it. Gems and an insight's quote read this.
 */
export function lineNotWorth(line: string): string | null {
  const flat = line.replace(/\s+/g, ' ').trim()
  if (SPOKEN.test(flat)) return 'a transcript'
  if (PLACEHOLDER.test(flat)) return 'a placeholder'
  // A web address read cold is a pointer, not something said.
  if (flat.replace(URL, ' ') !== flat) return 'a link'
  if (CODE.test(flat)) return 'code'
  if (APP.test(flat)) return 'about the app'
  if (BUG.test(flat)) return 'a bug note'
  if (TITLE.test(flat) && !ENDED.test(flat)) return 'a title'
  return null
}

export type WorthAsk = { title?: string; tags?: string[]; kind?: string; pictured?: boolean }

/**
 * Why a note is not worth bringing back to a person, or null when it is: read cold, it says something (a claim, an
 * image, a rule, someone's words), and is not app chatter, a to-do, a bug, a placeholder, a link dump, a transcript, code
 * or a list of names. Someone's words (a quote, a highlight) need only a few words; a picture says enough on its own.
 */
export function notWorth(text: string, ask: WorthAsk = {}): string | null {
  const title = (ask.title ?? '').trim()
  const body = text.trim()
  const lines = linesOf(body)
  const tags = (ask.tags ?? []).map((tag) => tag.toLowerCase())
  if (tags.some((tag) => tag === 'recording' || tag === 'meeting' || tag === 'transcript') || (lines.length >= 2 && share(lines, SPOKEN) >= 0.3) || SPOKEN.test(body)) return 'a transcript'
  if (tags.some((tag) => WORK_TAGS.has(tag))) return tags.includes('bug') ? 'a bug note' : 'a thing to do'
  // What a post shows: its name, then its words (the name said once).
  const said = !title || body.toLowerCase().includes(title.toLowerCase()) ? body : `${title}\n${body}`
  // A picture says enough on its own, if its words are no to-do, bug or line about the app.
  if (!ask.pictured && (PLACEHOLDER.test(said.replace(/\s+/g, ' ').trim()) || !wordsOf(said).length)) return 'a placeholder'
  if (lines.length >= 2 && share(lines, CODE) >= 0.4) return 'code'
  const bare = said.replace(URL, ' ')
  const count = wordsOf(bare).length
  const quoted = ask.kind === 'quote' || ask.kind === 'highlight'
  if (!ask.pictured && bare !== said && count < 12) return 'only a link'
  if (quoted) return count < 3 ? 'too little said' : null
  // The app or a bug in its name or first line, or anywhere in a short note: a long Journal day that names the app in
  // passing is still the person's day.
  const head = linesOf(said).slice(0, title ? 2 : 1).join(' ')
  const short = count <= 40
  if (APP.test(head) || (short && APP.test(said))) return 'about the app'
  if (BUG.test(head) || (short && BUG.test(said))) return 'a bug note'
  if (TODO.test(opening(linesOf(said)[0] ?? ''))) return 'a thing to do'
  if (ask.pictured) return null
  // Titles of things to read or watch, one to a line ("C++: How OpenGL works: software rendering in 500 lines of code").
  if (linesOf(said).every((line) => TITLE.test(line) && !ENDED.test(line))) return 'a title'
  // A list of names or places ("Botswana · Namibia · Cape Town ..."): four or more items of three words or fewer.
  const items = said.split(/\n|\s[·•|]\s|,\s/).map((one) => one.trim()).filter(Boolean)
  if (items.length >= 4 && items.filter((one) => wordsOf(one).length <= 3).length / items.length >= 0.75) return 'a list of names'
  if (count < 8) return 'too little said'
  return null
}
