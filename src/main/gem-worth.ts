/**
 * Which lines of a person's notes are worth offering as gems (main/folder-gems.ts): a line someone would copy into a
 * commonplace book and still understand read cold months later. The owner, 26 Nov, on four picks: "poor suggestions"
 * (a note about the note, a line about the app, "Locke kept one" with nothing saying one what).
 *
 * The rules come first and are cheap; Hal AI (where it is on) then rates what is left (folder-gems.ts). The rules every
 * suggestion shares (a transcript, a link, code, the app, a bug) are worth.ts's.
 */
import { lineNotWorth } from './worth.ts'

/** Lines read at one go by the Mac's model, and goes in one look: a folder of thousands is read over a few visits, never in one long run. */
export const TURN = 60
export const TURNS = 5
/**
 * The best of a folder's lines, every one of them read in the end: a turn at a time, until `most` good ones are found or
 * this look's turns are up. What a line was rated is kept in `rated`, so none is read twice and the next look goes on from
 * where this one stopped. Null when the model could not answer.
 */
export async function bestInTurns(lines: string[], rated: Map<string, number>, rate: (turn: string[]) => Promise<number[] | null>, most: number): Promise<string[] | null> {
  const good = (): string[] => lines.filter((line) => (rated.get(line) ?? 0) >= 4)
  for (let turn = 0; turn < TURNS && good().length < most; turn++) {
    const next = lines.filter((line) => !rated.has(line)).slice(0, TURN)
    if (!next.length) break
    const said = await rate(next)
    if (!said) return good().length ? good() : null
    next.forEach((line, at) => rated.set(line, Number(said[at]) || 0))
  }
  return good().sort((a, b) => rated.get(b)! - rated.get(a)!).slice(0, most)
}

/** Words that point back to something the line does not say. */
const BACK = /^(it|its|it's|this|that|these|those|they|them|their|theirs|he|she|him|her|his|hers|there|then|so|but|and|or|also|too|however|still|thus|hence|such|both|which|here|another|other|others|same|instead|otherwise|yes|no)\b/i
/** "Locke kept one": a lone "one" standing for a thing named elsewhere. */
const LONE_ONE = /\b(?:kept|keeps|keep|had|has|have|wrote|writes|made|makes|found|finds|built|bought|used|uses|owned|owns|started|got|gets|wants|wanted|is|was)\s+one\b(?!\s+(?:of|who|that|which|day|thing|way|another|more|less)\b)/i
/** Notes about the note: where it came from, what this folder or page is. */
const PROVENANCE = /\b(?:brought in from|imported from|copied (?:over |in )?from|moved (?:over |in )?from|clipped from|exported from|synced from)\b|\b(?:was|is) the (?:note|card)\b|\bthe (?:longer|shorter|full) version\b|\bthis (?:folder|note|page|script|file|list|doc|document|vault|section|block|card|deck|book of mine)\b|\b(?:my|the) old (?:\w+ )?(?:vault|notes app|app)\b/i
/** How a piece of software works, not an idea: code blocks, buttons, menus. */
const SOFTWARE = /\b(?:code ?blocks?|script|scripts|button|buttons|click|clicks|menu|menus|sidebar|toolbar|shortcut|shortcuts|plugin|plugins|markdown|vault|header|headers|app|apps|the code|file ?names?|line numbers?|numbers its lines|dropdown|checkbox)\b/i
/** Things to do, not things said. */
const TODO = /^(?:\[[ x]\]|todo\b|to do\b|remember to\b|don'?t forget\b|need to\b|must\b|check\b|buy\b|call\b|email\b|ring\b|pay\b|send\b|fix\b|finish\b|look up\b)/i

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length
/** The line without the quote marks and dashes it opens with. */
const opening = (text: string): string => text.replace(/^[\s"“‘'(\-–*_]+/, '')

/** A paragraph as its sentences (abbreviations like "Mr." and "e.g." kept whole). */
export function sentencesOf(paragraph: string): string[] {
  const text = paragraph.replace(/\s+/g, ' ').trim()
  if (!text) return []
  const out: string[] = []
  let start = 0
  for (const end of text.matchAll(/[.!?]+["”’)]*\s+(?=["“‘(]?[\p{Lu}\p{Lo}\p{N}])/gu)) {
    const before = text.slice(start, end.index + 1)
    if (/\b(?:Mr|Mrs|Ms|Dr|St|Mt|vs|etc|e\.g|i\.e|cf|ca|p|pp|vol|no|[A-Z])\.$|(?<!\p{L})\p{Lu}\.$/u.test(before.trim())) continue
    out.push(text.slice(start, end.index + end[0].trimEnd().length).trim())
    start = end.index + end[0].length
  }
  out.push(text.slice(start).trim())
  return out.filter(Boolean)
}

/** Why a piece of writing is no gem, or null when it is one: stands alone, says something, a sentence or three long. */
export function whyNot(text: string): string | null {
  const line = text.replace(/\s+/g, ' ').trim()
  const n = words(line)
  if (n < 8) return 'too short'
  if (n > 60) return 'too long'
  // A lead-in ("Things I want to remember:"), never a line that only lacks its full stop (a highlight, a quote's "- Will Durant").
  if (/[:;,–-]$/.test(line)) return 'not a whole sentence'
  if (/^#|^\d+[.)]\s/.test(line)) return 'a heading or a list step'
  const first = sentencesOf(line)[0] ?? line
  if (BACK.test(opening(first))) return 'points back to something not said'
  if (LONE_ONE.test(first)) return 'points back to something not said'
  if (PROVENANCE.test(line)) return 'about the note, not an idea'
  if (SOFTWARE.test(line)) return 'about software'
  if (TODO.test(opening(line))) return 'a thing to do'
  return lineNotWorth(line)
}

/**
 * A note's lines without the app's own guide: a note that teaches (the sandbox's way, sandbox-seed.ts) says what it
 * teaches on its first lines, then "Try it: …"; those lines, and every "Try it" line, explain the app, not an idea.
 */
export function ownLines(lines: string[]): string[] {
  const tryIt = (line: string): boolean => /^\W*try it\W*:/i.test(line)
  const first = lines.findIndex(tryIt)
  return lines.slice(first + 1).filter((line) => !tryIt(line))
}

/**
 * A note an insight may be made from (book-insights.ts): one with at least one line that stands alone read cold, as a
 * gem must. A to-do, a question about a feature or a list of titles has none, so Hal AI is never asked to turn it over
 * (the owner's Reframes of 23 to 26 Nov: "have a TTL list feature...?", "pdf export looks like dogshit").
 */
export const standsAlone = (text: string): boolean => ownLines(text.split('\n').map((line) => line.trim()).filter(Boolean)).some((line) => gemPieces(line).length > 0)

/**
 * The pieces of a paragraph worth offering: the paragraph itself when it stands alone, else each sentence that does,
 * and a sentence that leans on the one before offered together with it, when the two stand alone together.
 */
export function gemPieces(paragraph: string): string[] {
  const whole = paragraph.replace(/\s+/g, ' ').trim()
  if (!whyNot(whole)) return [whole]
  const parts = sentencesOf(whole)
  if (parts.length < 2) return []
  const out: string[] = []
  parts.forEach((sentence, at) => {
    if (!whyNot(sentence)) return void out.push(sentence)
    const before = parts[at - 1]
    const pair = at > 0 ? `${before} ${sentence}` : ''
    // The one before is taken into the pair rather than offered twice.
    if (pair && !whyNot(pair)) out.splice(out.includes(before) ? out.indexOf(before) : out.length, 1, pair)
  })
  return out
}
