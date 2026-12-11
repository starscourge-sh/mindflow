import { execFile } from 'child_process'

/**
 * The Mac's own Dictionary, the one Look Up and the Dictionary app read:
 * asked through Dictionary Services (DCSCopyTextDefinition), so it works
 * offline, answers in a fraction of a second, knows plurals and other forms
 * ("running", "groceries"), places and people, and any other language the
 * person has turned on in Dictionary. Its entry comes back as one long line,
 * read here into the parts the box shows.
 */

type MacEntry = { word: string; phonetic: string; part: string; definition: string; example: string; also: string }

// JavaScript for Automation: the word arrives as an argument, never as code.
const SCRIPT = `ObjC.import('CoreServices')
function run(argv) {
  const word = argv[0]
  const found = $.DCSCopyTextDefinition(null, $(word), $.CFRangeMake(0, word.length))
  return found ? String(ObjC.castRefToObject(found).js) : ''
}`

/** The Dictionary's whole entry for a word, '' when it has none (or this is not a Mac), null when it was not answered
 * (slow or failed: a busy Mac starting up once took past 4s over "light", and it was kept as no word for a day). */
export const macLookUp = (word: string): Promise<string | null> =>
  process.platform !== 'darwin'
    ? Promise.resolve('')
    : new Promise((done) => execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', SCRIPT, word], { timeout: 4000 }, (error, out) => done(error ? null : out.trim())))

const PARTS = ['plural noun', 'modal verb', 'auxiliary verb', 'combining form', 'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'exclamation', 'determiner', 'predeterminer', 'prefix', 'suffix', 'abbreviation', 'symbol', 'contraction', 'number']
const PART = new RegExp(`^(${PARTS.join('|')})\\b\\s*`)
// Where one sense stops: the next sense, a sub-sense, another part of speech, or the notes after.
const STOP = new RegExp(`\\s(?:\\d{1,2}\\s(?=[a-z(\\[])|•|\\||ORIGIN\\b|DERIVATIVES\\b|PHRASES\\b|PHRASAL VERBS\\b|USAGE\\b)|(?<=\\.)\\s(?:${PARTS.join('|')})\\s(?=[a-z[(\\d])`)
// Grammar notes before a sense: [mass noun], [with object], (plural groceries), a sense number.
const LEAD = /^(?:\[[^\]]*\]\s*|\(plural [^)]*\)\s*|\d{1,2}\s+)+/
// A bracket that may hold one more inside it, as a sound does: "(ˈteɪk(ə)n)".
const GROUP = String.raw`\((?:[^()]|\([^()]*\))*\)`
// The word's forms after its part of speech, "(runs) (, running) (past; ran) (past participle; run)", before the
// first sense starts with its number or a grammar note. They are left out: they are not the meaning.
const FORMS = new RegExp(`^(?:${GROUP}\\s*)+(?=\\d{1,2}\\s|\\[)`)
// Another spelling's own sound in brackets, "(über- | ˈyːbə |)" or "(past participle; taken | ˈteɪk(ə)n |)".
const SOUNDED = new RegExp(`\\s\\((?:[^()|]|\\([^()]*\\))*\\|(?:[^()]|\\([^()]*\\))*\\)`, 'g')

const sentence = (text: string): string => {
  const line = text.replace(/\s+/g, ' ').trim().replace(/[\s:;,.]+$/, '')
  return line ? line.charAt(0).toUpperCase() + line.slice(1) + '.' : ''
}

/** One sense: its meaning, and the example after its colon. A long one is cut at a sentence or a semicolon. */
function sense(text: string): { definition: string; example: string } {
  const body = text.replace(LEAD, '')
  const end = body.search(STOP)
  const one = end < 0 ? body : body.slice(0, end)
  const colon = one.indexOf(': ')
  // A grammar note inside a sense, "(usually lead to) [no object] be a route", is not part of what it means.
  let definition = (colon < 0 ? one : one.slice(0, colon)).replace(/\s*\[[^\]]*\]/g, '')
  const example = colon < 0 ? '' : one.slice(colon + 2).split(/\s\|\s/)[0].replace(/[\s.]+$/, '').trim()
  // An entry for a place or a person runs on: its first sentence, and before a semicolon if still long.
  const stop = definition.search(/\.\s+[A-Z]/)
  if (stop > 0) definition = definition.slice(0, stop)
  if (definition.length > 80 && definition.includes('; ')) definition = definition.slice(0, definition.indexOf('; '))
  return { definition: sentence(definition), example }
}

/** The Dictionary's line read into its parts, or null when it holds no meaning. */
export function readMac(text: string | null): MacEntry | null {
  if (!text) return null
  // Another spelling's own sound in brackets is left out: it would read as the sense.
  const line = text.replace(/\s+/g, ' ').replace(SOUNDED, '').trim()
  if (!line) return null
  const said = /^(.+?) \| (.+?) \| (.*)$/.exec(line)
  const head = said ? said[1] : (line.match(new RegExp(`^(.+?)\\s(?=${PARTS.join('|')}\\b)`))?.[1] ?? line.split(' ')[0])
  let rest = said ? said[3] : line.slice(head.length).trim()
  const word = head.replace(/\s+\d+$/, '').replace(/,.*$/, '').trim()
  const phonetic = said ? said[2].split(/,\s*/)[0].trim() : ''
  const part = PART.exec(rest)?.[1] ?? ''
  rest = rest.slice(part ? PART.exec(rest)![0].length : 0).replace(FORMS, '')
  const first = sense(rest)
  if (!first.definition) return null
  // A second sense, when the entry numbers them: "1 … 2 …".
  const second = /^(?:\[[^\]]*\]\s*)*1\s/.test(rest) ? / 2 (?=[a-z(\[])/.exec(rest) : null
  const also = second ? sense(rest.slice(second.index + 3)).definition : ''
  return { word, phonetic, part, ...first, also: also !== first.definition ? also : '' }
}

// A label before a thesaurus word ("literary fugacious") marks one rarer than its sisters.
const LABELS = new Set(['literary', 'informal', 'formal', 'dated', 'archaic', 'rare', 'humorous', 'technical', 'derogatory', 'offensive', 'dialect', 'slang', 'vulgar', 'poetic', 'chiefly', 'north', 'british', 'australian', 'figurative', 'euphemistic', 'historical', 'mainly'])

/**
 * Words of nearly the same meaning, read from the Mac's Thesaurus line for a word (mac-thesaurus.ts):
 * "happy adjective 1 She looked happy. contented, cheerful, merry; carefree; literary joyous. ANTONYMS sad. WORD LINKS …".
 * The first sense's words, nearest first; [] when the line holds none.
 */
export function readThesaurus(text: string | null, word: string, most = 6): string[] {
  if (!text) return []
  const line = text.replace(/\s+/g, ' ').trim()
  const head = new RegExp(`^.+?\\s(?:${PARTS.join('|')})\\s(?:\\d{1,2}\\s)?`).exec(line)
  if (!head) return []
  // The example sentence comes first, then the words: "she ran across the road. sprint, race, dart".
  let rest = line.slice(head[0].length)
  const example = /[.!?]\s(?=[a-z])/.exec(rest)
  if (example) rest = rest.slice(example.index + example[0].length)
  const end = rest.search(/\s(?:ANTONYMS|WORD LINKS|PHRASES|ORIGIN|DERIVATIVES)\b|\s\d{1,2}\s/)
  if (end >= 0) rest = rest.slice(0, end)
  const seen = new Set([word.toLowerCase()])
  const words: string[] = []
  for (const piece of rest.split(/[,;]\s*/)) {
    const one = piece.replace(/[\s.]+$/, '').trim()
    if (!one || LABELS.has(one.split(' ')[0].toLowerCase()) || one.split(' ').length > 2 || /[()[\]:]/.test(one) || seen.has(one.toLowerCase())) continue
    seen.add(one.toLowerCase())
    words.push(one)
    if (words.length >= most) break
  }
  return words
}
