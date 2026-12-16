// One rule for a long name, read by main (naming for you) and the note's offer (suggesting), so both mean the same.
/** Long: more than seven words, or past 56 characters, its #tags left out ("send shaun loom on a.i assisted jackhammer experience"). */
export const isLong = (name: string): boolean => {
  const words = name.replace(/(?<=^|\s)#[\p{L}\p{N}_/-]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return words.split(' ').length > 7 || words.length > 56
}
