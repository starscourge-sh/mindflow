// Which line of a quote says who said it.
//
// People end a quote with its source on a line of its own: "Marcus Aurelius, Meditations, Book 4", or the same after
// a dash. The quote is drawn in the page's display italic and that last line as a small upright credit under it
// (haligtree-editor.scss, "A quote"), so the app has to tell a credit from the last line of the quote itself. It is
// told from the words alone, and strictly: a line of the quote drawn small by mistake is worse than a credit left in
// the quote's voice, which a dash in front always puts right.

/** A dash, a swung dash or two hyphens in front of a name. One hyphen and a space is a list. */
const DASH = /^(?:[—–―~]|--)\s*\S/u
/** The words before have come to a stop (or lead on to what follows, as a colon does). A comma is a verse running on. */
const STOPPED = /[.!?…:;]["'”’»)\]]*$/u
/** A sentence, or a line of verse, not a name. */
const SENTENCE = /[.!?…:;,]["'”’»)\]]*$/u
/** A word that starts with a capital or a figure, the word "I" apart. */
const NAMED = /^(?!I(?:['’]\w+)?$)[\p{Lu}\p{N}]/u

/**
 * What the last line of a quote is, given the line before it: 'dashed' when it opens with a dash, 'plain' when it
 * reads as a name or a title with no dash, null when it is part of the quote.
 */
export function creditOf(last: string, before: string): "dashed" | "plain" | null {
  const line = last.trim()
  if (!line || !before.trim() || line.length > 140) return null
  if (DASH.test(line)) return "dashed"
  if (line.length > 110 || !STOPPED.test(before.trim()) || SENTENCE.test(line)) return null
  const words = line.split(/\s+/).map((word) => word.replace(/^["“‘'(]+/u, ""))
  if (words.length > 16) return null
  // "from Walden", "after Seneca": a credit may open with one of these and no capital.
  if (!/^(?:from|after|via)$/i.test(words[0]) && !NAMED.test(words[0])) return null
  // A name alone ("Seneca", "Mary Oliver"), or a name, a title or a figure somewhere after the first word
  // ("Letters from a Stoic", "Ecclesiastes 3:1, the King James Bible"). "Stay foolish" has neither.
  const alone = words.length <= 3 && words.every((word) => NAMED.test(word))
  return alone || words.slice(1).some((word) => NAMED.test(word)) ? "plain" : null
}
