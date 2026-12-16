// One rule for a long name, read by main (naming for you) and the note's offer (suggesting), so both mean the same.
/** Long: more than seven words, or past 56 characters, its #tags left out ("send shaun loom on a.i assisted jackhammer experience"). */
export const isLong = (name: string): boolean => {
  const words = name.replace(/(?<=^|\s)#[\p{L}\p{N}_/-]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return words.split(' ').length > 7 || words.length > 56
}

/** A word as names are read here: letters, with any digits and apostrophes inside it ("test-driven" is two). */
const WORD = /\p{L}[\p{L}\p{N}'’]*/gu

/**
 * A name Hal AI gave, written the way the person writes (the owner, 16 Dec: their notes are "app ideas", "twitter
 * playbook", and the model's "Image Handle Tilt" did not sound like them). Read from the first line it was made from:
 * all lower case there, all lower case here; sentence case there, sentence case here, a word they wrote with a capital
 * (a name, "Figma") or in capitals ("AI") kept as they wrote it; Title Case there, the name as given.
 */
export function inTheirCase(name: string, source: string): string {
  const line = source.split('\n').find((one) => /\p{L}/u.test(one)) ?? ''
  const words = line.replace(/(?<=^|\s)[#@]\S+/gu, ' ').match(WORD) ?? []
  const first = words[0] ?? ''
  if (!first || !name.trim()) return name
  if (!words.some((one) => /\p{Lu}/u.test(one))) return name.toLocaleLowerCase()
  // Title Case: most of its longer words after the first start with a capital.
  const later = words.slice(1).filter((one) => one.length > 3)
  if (later.length && later.filter((one) => /^\p{Lu}/u.test(one)).length / later.length >= 0.6) return name
  // The words they gave a capital of their own: any capital but the one opening the line, unless that word is a label
  // before a colon ("Go: Code a database…"), which is a name.
  const label = new RegExp(`^\\W*${first}\\s*:`, 'u').test(line)
  const theirs = new Map(words.flatMap((one, at): [string, string][] => (/\p{Lu}/u.test(at === 0 && !label ? one.slice(1) : one) ? [[one.toLocaleLowerCase(), one]] : [])))
  const capFirst = /^\p{Lu}/u.test(first)
  let opening = true
  return name.replace(WORD, (word) => {
    const lead = opening
    opening = false
    const own = theirs.get(word.toLocaleLowerCase())
    if (own) return own
    // Capitals they would keep too: "AI", "I", "iPhone", "McKinsey".
    if ((word.length > 1 && word === word.toLocaleUpperCase()) || word === 'I' || /\p{Lu}/u.test(word.slice(1))) return word
    const low = word.toLocaleLowerCase()
    return lead && capFirst ? low.charAt(0).toLocaleUpperCase() + low.slice(1) : low
  })
}
