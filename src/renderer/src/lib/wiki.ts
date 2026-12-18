import { useEffect, useState } from 'react'
import { call } from './haligtree'

/** Wikipedia's summary of an article, as main asks for it and keeps it (pdf-highlights.ts, `wiki_answers`). */
export type WikiPage = { title: string; description: string; extract: string; url: string; picture?: string | null; /** The words asked, when Wikipedia redirected them to this page. */ from?: string | null; /** No article by the words asked: the closest its search found (main/pdf-highlights.ts), never their own. */ near?: true }
/** `resting`: Wikipedia asked for a pause after many asks (its 429), for so many seconds (main/free-sites.ts). */
export type WikiAnswer = WikiPage | { missing: true } | { offline: true } | { failed: true } | { resting: number } | null

/** A pause Wikipedia asked for, said as ⌘K says it (search.tsx), never as "did not answer". */
export const pauseLine = (seconds: number): string =>
  `Wikipedia asked for a pause after many searches: try again in ${seconds <= 90 ? `${seconds} second${seconds === 1 ? '' : 's'}` : `${Math.ceil(seconds / 60)} minutes`}`

/** Its first two sentences: a line or two about them, never the whole lead. */
export const firstSentences = (text: string, count = 2): string => {
  const parts = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+(?:[.!?]+["”’)]?|$)(?:\s+|$)/g) ?? [text]
  return parts.slice(0, count).join('').trim()
}

/**
 * Wikipedia asked for `term` (kept answers first, from main), and asked again
 * when the machine comes back online after an offline answer: never a spinner
 * left turning, never an error. `null` term asks nothing.
 */
export function useWiki(term: string | null): { state: 'asking' | 'found' | 'missing' | 'offline' | 'failed' | 'idle'; page: WikiPage | null; resting?: number } {
  const [answer, setAnswer] = useState<{ term: string; said: WikiAnswer } | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!term) return
    let live = true
    void call<WikiAnswer>('wiki', term).then((said) => live && setAnswer({ term, said }), () => live && setAnswer({ term, said: { failed: true } }))
    return () => void (live = false)
  }, [term, tries])
  const said = answer?.term === term ? answer.said : undefined
  const offline = !!said && 'offline' in said
  useEffect(() => {
    if (!offline) return
    const back = (): void => setTries((n) => n + 1)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [offline])
  if (!term) return { state: 'idle', page: null }
  if (said === undefined) return { state: 'asking', page: null }
  if (said && 'extract' in said) return { state: 'found', page: said }
  if (said && 'resting' in said) return { state: 'failed', page: null, resting: said.resting }
  return { state: offline ? 'offline' : said && 'failed' in said ? 'failed' : 'missing', page: null }
}

/** A title and a name are the same thing: "Dune (novel)" is "Dune", capitals and accents aside. */
export const sameTitle = (title: string, name: string): boolean => {
  const bare = (text: string): string => text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^the\s+/i, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()
  return bare(title) === bare(name)
}

/**
 * The page is the one the name asked for: its own title, or the page Wikipedia itself sent that
 * very name on to ("Napoleon Bonaparte" to "Napoleon"). Never a guess from words that merely look alike.
 */
export const pageFor = (page: WikiPage, name: string): boolean => sameTitle(page.title, name) || (!!page.from && sameTitle(page.from, name))

/** Asked once per term in this window; only an answer (a page, or none) is kept, so offline is asked again next time. */
const meanings = new Map<string, Promise<{ text: string; page: WikiPage } | null>>()
/**
 * A term's meaning from Wikipedia, for when the dictionary has none (a name, a phrase: "Ebbinghaus bug"): the first
 * two sentences of its own article (`pageFor`), else of the closest article Wikipedia's search finds, its page marked
 * `near` so every place says so ("Wikipedia, closest: Forgetting curve"); null with none, or not reached.
 * The one way both ask it: a word's empty "Meaning or answer" (property-strip.tsx) and the Look Up card.
 */
export const wikiMeaning = (term: string): Promise<{ text: string; page: WikiPage } | null> => {
  const key = term.trim().toLowerCase()
  const known = meanings.get(key)
  if (known) return known
  let answered = false
  const one = call<WikiAnswer>('wiki', term.trim()).then((said) => {
    answered = !!said && ('extract' in said || 'missing' in said)
    return said && 'extract' in said && said.extract.trim() && (pageFor(said, term) || said.near) ? { text: firstSentences(said.extract), page: said } : null
  }, () => null)
  meanings.set(key, one)
  void one.then(() => void (!answered && meanings.delete(key)))
  return one
}
