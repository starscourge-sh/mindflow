/** A deck and every deck it is inside, the nearest first: "art-italy-florence", "art-italy", "art"; "A::B", "A". */
export function deckAndUp(name: string): string[] {
  const by = name.includes('::') ? '::' : '-'
  const parts = name.split(by)
  return parts.map((_, at) => parts.slice(0, parts.length - at).join(by)).filter(Boolean)
}
