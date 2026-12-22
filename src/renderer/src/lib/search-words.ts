import { propertyFilters } from '../../../main/property-words.ts'

/**
 * The words that narrow a search, offered in ⌘K as they are begun and under “Search by…”: `kind:`, and every property in
 * use on a note, since `rating:` means nothing to a book with no rating (property-words.ts `propertyFilters` reads them,
 * main/book-find.ts and, all but `kind:`, every list's own search answer them). They were read for months and named nowhere (the owner,
 * 22 Dec: "allegedly in the app, but ive never seen before").
 */
export type SearchWord = { word: string; /** One to copy, whole. */ example: string; /** What it finds. */ says: string; /** Values it is known to take. */ values: string[] }

/** The app's own, with one to copy and what it finds. Any other property says so in general. */
const OWN: Record<string, [example: string, says: string, values?: string[]]> = {
  kind: ['kind:quote', 'One kind of thing: quotes, passages, terms, links, tasks, questions or plain notes'],
  author: ['author:le guin', 'What that person wrote'],
  rating: ['rating:5', 'What you gave that many stars'],
  status: ['status:reading', 'Books by where you are with them', ['want to read', 'reading', 'finished', 'dropped']],
  finished: ['finished:2026', 'Books by when you finished them'],
  takeaway: ['takeaway:', 'Books you wrote what you will keep from'],
  location: ['location:chapter 3', 'Quotes from that page or place'],
  year: ['year:1965', 'Quotes said or written that year'],
  definition: ['definition:', 'Terms with their meaning written'],
  example: ['example:', 'Terms with a sentence that uses them'],
  language: ['language:french', 'Terms from that language'],
  url: ['url:wikipedia', 'Links whose address has that in it'],
  title: ['title:rome', 'Links whose page is called that'],
  site: ['site:nytimes.com', 'Links kept from that site']
}

/** Where one stands in the list: the app's own in the order above, author and rating first; then the person's own. */
const known = (name: string): number => (Object.keys(OWN).indexOf(name.toLowerCase()) + 1) || Infinity

/** Every word this book's search answers: `kind:` first, then each property in use (two words are joined with a dash: `pages-read:`). */
export const searchWords = (kinds: string[], inUse: { name: string; options?: string[] }[]): SearchWord[] =>
  [{ name: 'kind', options: kinds }, ...[...inUse].sort((a, b) => known(a.name) - known(b.name))].map(({ name, options = [] }) => {
    const word = name.toLowerCase().replace(/\s+/g, '-')
    const [example, says, own = []] = OWN[word] ?? [`${word}:${options[0]?.toLowerCase() ?? ''}`, `Notes with ${name} filled in, or with the words you type after it`]
    return { word, example, says, values: options.length ? options.map((one) => one.toLowerCase()) : own }
  })

/** What the last word typed has begun: a search word by its first three letters, or a value of one already written (`kind:qu`). */
export function begun(query: string, words: SearchWord[]): { write: string; example: string; says: string }[] {
  const last = /\S*$/.exec(query.toLowerCase())![0]
  const written = (word: string): string => query.slice(0, query.length - last.length) + word
  const [name, value] = last.split(':')
  // A name of your own that begins with "the" or "my" is begun by what comes after it: "the" alone is a word you are
  // searching for, and “Search by the call” stood over the notes at every one (22 Dec).
  if (value === undefined) return last.length < 3 ? [] : words.filter((one) => one.word.startsWith(last) && last.length > (/^(the|my|an?)-/.exec(one.word)?.[0].length ?? 0)).slice(0, 2).map((one) => ({ ...one, write: written(`${one.word}:`) }))
  const one = words.find((each) => each.word === name)
  return (one?.values ?? []).filter((each) => each.startsWith(value) && each !== value).map((each) => ({ write: written(`${name}:${each} `), example: `${name}:${each}`, says: one!.says }))
}

/** The words of a search that are looked for in the writing itself: its filters taken out. */
export const plainOf = (query: string, words: SearchWord[]): string[] =>
  propertyFilters(query.toLowerCase().split(/\s+/).filter(Boolean), words.map((one) => one.word)).rest.filter((word) => !word.startsWith('kind:'))
