import type { Node as PMNode } from '@tiptap/pm/model'
import type { WorkerLinter } from 'harper.js'
import { plural } from '../../../main/dates'

/**
 * Grammar and style, checked on this computer by Harper (harper.js, Apache-2.0):
 * its slim WebAssembly build, fetched from the app's own files the first time
 * it is asked for and never at startup. Nothing leaves the computer.
 * Marking as you write leaves spelling to the spellchecker the editor already has; Proofread counts it.
 */
let linter: Promise<WorkerLinter> | null = null
/** How long the first load took, for the probes. */
let loadedIn: number | null = null
export function grammar(): Promise<WorkerLinter> {
  return (linter ??= (async () => {
    const start = performance.now()
    // In a worker of its own, never on the window's thread: a long note's check held the whole window still for
    // seconds (freeze-main-window-2026-11-29T13-33-10, inside Harper's sentence chunker).
    const [{ WorkerLinter }, { slimBinary }] = await Promise.all([import('harper.js'), import('harper.js/slimBinary')])
    const one = new WorkerLinter({ binary: slimBinary })
    await one.setup()
    loadedIn = Math.round(performance.now() - start)
    ;(window as { qaGrammarLoad?: number }).qaGrammarLoad = loadedIn
    return one
  })())
}

/** One thing to look at: where it is in the document, what to put there, and why, in a few plain words. */
export type Finding = { from: number; to: number; text: string; replacement: string | null; reason: string; kind: string }

/** The reasons, plainer than Harper's categories. */
const REASONS: Record<string, string> = {
  Repetition: 'repeated word', Agreement: 'words that do not agree', Grammar: 'grammar', Punctuation: 'punctuation', Capitalization: 'capital letter',
  Readability: 'hard to read', Redundancy: 'says it twice', Style: 'style', WordChoice: 'word choice', Usage: 'usage', Typo: 'typo',
  Eggcorn: 'a mixed-up phrase', Malapropism: 'the wrong word', BoundaryError: 'words run together or split', Formatting: 'spacing',
  Enhancement: 'could be clearer', Spelling: 'spelling', Nonstandard: 'nonstandard', Regionalism: 'regional word', WordOrder: 'word order', Miscellaneous: 'worth a look'
}
const reasonOf = (kind: string, message: string): string => (/passive/i.test(message) ? 'passive voice' : (REASONS[kind] ?? 'worth a look'))

/** What a fix does, as a menu line says it: "Change to “Often”", "Take out the space". Null where there is only a reason. */
export function fixWords({ text, replacement }: Pick<Finding, 'text' | 'replacement'>): string | null {
  if (replacement === null) return null
  if (replacement.trim()) return `Change to “${replacement}”`
  return text.trim() ? `Take out “${text.trim()}”` : replacement ? 'Leave one space' : 'Take out the space'
}
/** What an underlined slip says when pointed at: why, then how to put it right. */
export function slipTip(one: Pick<Finding, 'text' | 'replacement' | 'reason'>): string {
  const fix = fixWords(one)
  return `${one.reason[0].toUpperCase()}${one.reason.slice(1)}${fix ? `\nRight-click › ${fix}` : ''}`
}

/** The document as plain text, each block on its own line, and the way back from a place in the text to the document. */
function textOf(doc: PMNode): { text: string; at: (offset: number) => number } {
  let text = ''
  const marks: [number, number][] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      if (text) text += '\n\n'
      node.forEach((child, offset) => {
        marks.push([text.length, pos + 1 + offset])
        text += child.isText ? child.text! : '￼'
      })
      return false
    }
    return true
  })
  const at = (offset: number): number => {
    let found = marks[0] ?? [0, 0]
    for (const mark of marks) if (mark[0] <= offset) found = mark
    return found[1] + (offset - found[0])
  }
  return { text, at }
}

/**
 * A word's spelling fixes from Harper's own dictionary, for the words the spellchecker underlines but cannot
 * suggest for ("everthing", "mackbook"): its list reaches only the commonest slips. Asked only of a word the
 * spellchecker has flagged where it stands (turn-into/spelling.tsx), never as a second opinion on one it let by
 * ("feeding" for "feeling"). Empty when Harper thinks it spelt right. Kept per word, so a word is asked once.
 */
const spelt = new Map<string, Promise<string[]>>()
export function spellFixes(word: string): Promise<string[]> {
  let found = spelt.get(word)
  if (!found) {
    found = grammar().then((one) => one.lint(word, { language: 'plaintext' })).then((lints) => {
      const lint = lints.find((one) => one.lint_kind() === 'Spelling')
      const fixes = lint ? lint.suggestions().filter((one) => one.kind() === 0).map((one) => one.get_replacement_text()).filter(Boolean) : []
      // A guess that only splits the word ("ever thing") is no fix for a slip.
      return fixes.filter((one) => !/[\s-]/.test(one))
    }, () => [])
    spelt.set(word, found)
  }
  return found
}

/**
 * What Harper finds in a document, in order. Spelling is counted only when asked (Proofread, the report): a page
 * full of misspellings came back "Clean.", so Proofread seemed to do nothing. Marking as you write leaves it out,
 * the spellchecker's own wavy line already shows it.
 */
export async function findings(doc: PMNode, spelling = false): Promise<Finding[]> {
  const { text, at } = textOf(doc)
  if (!text.trim()) return []
  const one = await grammar()
  const lints = await one.lint(text, { language: 'plaintext' })
  const out = lints.flatMap((lint): Finding[] => {
    const kind = lint.lint_kind()
    if (kind === 'Spelling' && !spelling) return []
    const span = lint.span()
    const suggestion = lint.suggestions()[0]
    const replacement = !suggestion ? null : suggestion.kind() === 1 ? '' : suggestion.kind() === 2 ? lint.get_problem_text() + suggestion.get_replacement_text() : suggestion.get_replacement_text()
    return [{ from: at(span.start), to: at(span.end), text: text.slice(span.start, span.end), replacement, reason: reasonOf(kind, lint.message()), kind }]
  })
  return out.sort((a, b) => a.from - b.from)
}

/** For the Prose report: what Harper found, in a sentence. */
export async function grammarSentence(doc: PMNode): Promise<string> {
  const found = await findings(doc, true)
  // Nothing found says nothing, and the kinds are Proofread's to show: one count and the way to them (13 Dec).
  if (!found.length) return ''
  return `${plural(found.length, 'spelling or grammar mistake')} to look at; “Proofread” goes through them.`
}

const LIVE = 'grammar-live'
/** "Check as I write": off at first, kept for every page of Writing. */
export const checkingLive = (): boolean => { try { return localStorage.getItem(LIVE) === '1' } catch { return false } }
export const setCheckingLive = (on: boolean): void => {
  try { localStorage.setItem(LIVE, on ? '1' : '0') } catch { /* only a nicety */ }
  window.dispatchEvent(new CustomEvent('haligtree:grammar-live'))
}
/** Proofread the page in front (proofread.tsx answers it, on a page of Writing only). */
export const askProofread = (): void => void window.dispatchEvent(new CustomEvent('haligtree:proofread'))
