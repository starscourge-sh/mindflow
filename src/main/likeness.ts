/**
 * Notes like the one you are writing, found offline and without any AI
 * service: each note's words weighed by how rare they are across all your
 * notes (TF-IDF), and the notes whose weighed words point the same way
 * (cosine). Private notes are never offered, nor offered to.
 */

const STOP = new Set('the and for are but not you all any can had her was one our out has his how its may new now old see two way who did get let put say she too use that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were what into also each then there their about would these other which could after first never where those being while again under might every'.split(' '))

export const tokens = (text: string): string[] =>
  text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3 && !STOP.has(word) && !/^\d+$/.test(word))

export type Doc = { type: string; id: string; title: string; kind: string; text: string }

/** Fewer own words than this and a note is too short to judge: a seven-word quote shares one word with half the book. */
const MIN_WORDS = 6
/** A likeness needs at least this many words in common, so the one shared word ("hype") is never enough. */
const MIN_SHARED = 2
/** How many of the shared words are said, under the offer. */
const SAID = 3

/** The `n` notes nearest `id` by their words, best first; none under a faint likeness, none for a note too short to judge. `shared` is why: the words that tie them, the most telling first. */
export function similar(docs: Doc[], id: string, n = 4): { type: string; id: string; title: string; kind: string; score: number; shared: string[] }[] {
  const counts = docs.map((doc) => {
    const tf = new Map<string, number>()
    for (const word of tokens(`${doc.title} ${doc.title} ${doc.text}`)) tf.set(word, (tf.get(word) ?? 0) + 1)
    return tf
  })
  const df = new Map<string, number>()
  for (const tf of counts) for (const word of tf.keys()) df.set(word, (df.get(word) ?? 0) + 1)
  const vector = (tf: Map<string, number>): Map<string, number> => {
    const out = new Map<string, number>()
    let size = 0
    for (const [word, n] of tf) {
      const weight = (1 + Math.log(n)) * Math.log(1 + docs.length / (df.get(word) ?? 1))
      out.set(word, weight)
      size += weight * weight
    }
    size = Math.sqrt(size) || 1
    for (const [word, weight] of out) out.set(word, weight / size)
    return out
  }
  const at = docs.findIndex((doc) => doc.id === id)
  if (at < 0) return []
  if (counts[at].size < MIN_WORDS) return []
  const own = vector(counts[at])
  return docs
    .map((doc, index) => {
      if (index === at) return null
      let score = 0
      const common: [string, number][] = []
      for (const [word, weight] of vector(counts[index])) {
        const part = weight * (own.get(word) ?? 0)
        score += part
        if (part > 0) common.push([word, part])
      }
      const shared = common.sort((a, b) => b[1] - a[1]).map(([word]) => word)
      return { type: doc.type, id: doc.id, title: doc.title, kind: doc.kind, score, shared: shared.slice(0, SAID), count: shared.length }
    })
    .filter((one): one is NonNullable<typeof one> => !!one && one.score >= 0.12 && one.count >= MIN_SHARED)
    .map(({ count: _count, ...one }) => one)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
}

