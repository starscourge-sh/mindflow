import type { WrapBook } from '../../../../main/wrap-book'

/**
 * "Your kind of curious" (the owner, 8 Dec: "i'm not against it, i like 'The Rabbit-Hole Diver'"): a friendly type for
 * what you did in the span, worked out from counts and never by a model, each with the figures that earned it. Nothing
 * is judged: every type is a way of being curious, a span that earned none shows no page, and a quiet one is rest.
 *
 * Each type has a measure, the figure it is earned by, and a bar that figure must reach, scaled to the span (a month
 * holds about three weeks' worth, a year about a dozen). The type with the most over its bar is yours; the next two
 * that also cleared theirs are named as "also in you". "The Rabbit-Hole Diver" is earned from what is kept, as the
 * path from note to note is not recorded: a chain of notes each linking on to the next.
 */
export type Curious = {
  /** Its name ("The Rabbit-Hole Diver"). */
  name: string
  /** What it means, in a plain line. */
  means: string
  /** The figures that earned it, each said as a count and what it counts. */
  figures: { n: number; of: string }[]
  /** How far over its bar: only the biggest is yours. */
  over: number
  /** For the Rabbit-Hole Diver, the notes of its longest chain, in the order they led on. */
  chain?: string[]
}

/** The figures of a span the types are read from (WrapStory's Facts, narrowed here so this stays a pure function). */
export type CuriousFacts = {
  period: 'week' | 'month' | 'year'
  days: number
  gems: number
  book: Pick<WrapBook, 'quotes' | 'hands' | 'words' | 'links' | 'themes' | 'journal' | 'streak' | 'sources'>
  counts: { reviews: number; reviewDays: number }
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

export function curiousOf(f: CuriousFacts): { yours: Curious; also: Curious[] } | null {
  const b = f.book
  // A week's bar, scaled up for a longer span.
  const m = f.period === 'week' ? 1 : f.period === 'month' ? 3 : 12
  const all: Curious[] = []
  const add = (name: string, means: string, bar: number, figure: number, figures: { n: number; of: string }[], more: Partial<Curious> = {}): void => {
    if (figure >= bar) all.push({ name, means, figures: figures.filter((one) => one.n > 0), over: figure / bar, ...more })
  }
  const chain = b.links.chain
  add('The Rabbit-Hole Diver', 'You follow one thing into the next, and the next. Your notes lead on from each other.', 4, chain.n,
    [{ n: chain.n, of: 'notes in your longest chain, each linking on to the next' }, { n: b.links.linked, of: plural(b.links.linked, 'note that links on to another', 'notes that link on to others') }], { chain: chain.names })
  add('The Quote Keeper', 'You collect what other people said well, and keep it where you will find it again.', 4 * m, b.quotes,
    [{ n: b.quotes, of: plural(b.quotes, 'line kept', 'lines kept') }, { n: b.hands > 1 ? b.hands : 0, of: 'voices besides your own' }])
  add('The Connector', 'You put things next to each other until they speak. Your themes meet in your notes.', 3 * Math.max(1, m / 2), b.links.crossings,
    [{ n: b.links.crossings, of: plural(b.links.crossings, 'time two themes met', 'times two themes met') }, { n: b.themes.length, of: plural(b.themes.length, 'theme', 'themes') }])
  add('The Wanderer', 'You are curious about a lot at once, and you let each thing have its turn.', 5 + (m > 1 ? 1 : 0), b.themes.length,
    [{ n: b.themes.length, of: 'themes you came back to' }])
  add('The Collector', 'You gather what catches you, so it is there when you want it.', 6 * m, f.gems,
    [{ n: f.gems, of: plural(f.gems, 'gem kept', 'gems kept') }, { n: b.sources.length, of: plural(b.sources.length, 'work you drew on', 'works you drew on') }])
  add('The Rememberer', 'You do not only keep things, you go back and learn them.', 5 * Math.max(1, m / 2), f.counts.reviewDays,
    [{ n: f.counts.reviews, of: plural(f.counts.reviews, 'card reviewed', 'cards reviewed') }, { n: f.counts.reviewDays, of: plural(f.counts.reviewDays, 'day you reviewed', 'days you reviewed') }])
  add('The Chronicler', 'You write the days down, so none of them is lost.', Math.max(4, Math.round(f.days * 0.4)), b.journal.days,
    [{ n: b.journal.days, of: plural(b.journal.days, 'day in the journal', 'days in the journal') }, { n: b.journal.run.n >= 3 ? b.journal.run.n : 0, of: 'days in your longest run' }])
  add('The Wordsmith', 'You think by writing, and a lot of it is in your own words.', 1500 * m, b.words,
    [{ n: b.words, of: plural(b.words, 'word written', 'words written') }])
  const [yours, ...rest] = all.sort((a, b2) => b2.over - a.over)
  return yours ? { yours, also: rest.slice(0, 2) } : null
}
