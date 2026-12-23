import { app, ipcMain } from 'electron'
import { decodeHTML } from 'entities'
import { parseHTML } from 'linkedom'
import { fetchOutside, unreached } from './outside'

/**
 * The free sites ⌘K searches and the reader reads: Wikipedia, Wiktionary,
 * Project Gutenberg and the Stanford Encyclopedia of Philosophy. Each is asked
 * only when a person picks its line in ⌘K, with the words typed and nothing
 * else (never a note), through the same guard as every page the app reads.
 */
export const SITES = ['wikipedia', 'wiktionary', 'gutenberg', 'sep'] as const
export type Site = (typeof SITES)[number]
/** One answer: its name, one line about it, the page the reader opens, and its picture where it is free (Commons). */
export type Hit = { title: string; line: string; href: string; picture: string | null }

// The app named as Wikimedia's rules for its APIs ask (a bare "node" was answered 429 every time), and the same for
// Gutenberg's and the Stanford Encyclopedia's.
const AGENT = { 'User-Agent': `Haligtree/${app.getVersion()} (a commonplace book)`, 'Api-User-Agent': 'Haligtree (a commonplace book)' }
/**
 * When each site said to stop asking for a while (the user, 2 Dec 2026: ⌘K's Wikipedia search kept failing). The cause:
 * Wikimedia answers 429 "too many requests" after about a dozen asks in a few seconds, then for up to a minute (its
 * Retry-After), and ⌘K asked at every letter typed, two searches each. A refusal is kept here until the time the site
 * gave, so nothing asks it again before then, and ⌘K says so (not "did not answer").
 */
const restUntil = new Map<string, number>()
/** A site that asked to be left alone, and for how many seconds more. */
export class Resting extends Error {
  constructor(readonly seconds: number) {
    super(`Asked to wait ${seconds} s`)
  }
}
/**
 * A site asked, keeping to its pause: a 429 throws Resting with the seconds it gave, any other refusal its status.
 * Shared with the Wikipedia look-ups of words (pdf-highlights.ts), which test against a stand-in on this Mac (`get`).
 */
export const ask = (url: string, wait = 8000, get: (url: string, init?: RequestInit) => Promise<Response> = fetchOutside): Promise<Response> => {
  const host = new URL(url).host
  const until = restUntil.get(host) ?? 0
  if (until > Date.now()) return Promise.reject(new Resting(Math.ceil((until - Date.now()) / 1000)))
  return get(url, { headers: AGENT, signal: AbortSignal.timeout(wait) }).then((response) => {
    if (response.status === 429) {
      const said = Number(response.headers.get('retry-after'))
      const seconds = Number.isFinite(said) && said > 0 ? Math.min(said, 600) : 60
      restUntil.set(host, Date.now() + seconds * 1000)
      throw new Resting(seconds)
    }
    if (!response.ok) throw new Error(`${response.status}`)
    return response
  })
}
/** A site's marked-up words as plain words: its tags gone, its entities read. One line of an answer: read as a whole web
 * page, the first one loaded all of linkedom, and every window stood still while ⌘K was typed in (up to 1.4 s, 23 Dec). */
const words = (html: string | null | undefined): string => decodeHTML((html ?? '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()

/** A picture of an answer, only one on Wikimedia Commons (freely licensed): an English-only file can be fair use. */
async function commons(src: string | null | undefined): Promise<string | null> {
  if (!src || !/^(https:)?\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(src)) return null
  try {
    const response = await ask(new URL(src.replace(/\?.*$/, ''), 'https://upload.wikimedia.org').href, 5000)
    const type = (response.headers.get('content-type') ?? '').split(';')[0].trim()
    if (!/^image\//.test(type)) return null
    // Kept as words, so the list draws it at once and no page asks the internet for it.
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

/** How many pages a site's search gives ⌘K: the first four, its best (the user, 19 Nov 2026: "only do first four results"). */
const HITS = 4

type WikiPage = { key: string; title: string; excerpt?: string | null; description?: string | null; thumbnail?: { url?: string } | null }

/**
 * Wikipedia's or Wiktionary's own search, as its search box answers (the user, 20 Nov 2026: "Thought you said wiki can
 * autocomplete and guess?"): its title autocomplete first, the prefix search that forgives spelling ("serendipit" and
 * "serendipty" both find Serendipity), then its full-text search's pages to fill the four where titles give fewer.
 * Each page's name, its one-line description (else the start of its words), its picture. Nothing found by either:
 * the search's own "Did you mean", the words it would try instead.
 */
async function mediaWiki(host: string, typed: string): Promise<{ hits: Hit[]; suggest?: string }> {
  const q = encodeURIComponent(typed)
  const pages = (kind: 'title' | 'page'): Promise<WikiPage[]> =>
    ask(`https://${host}/w/rest.php/v1/search/${kind}?q=${q}&limit=${HITS}`).then(async (response) => ((await response.json()) as { pages?: WikiPage[] }).pages ?? [])
  // Asked together, so the four come no later than the slower of the two; titles failing alone still leave the words' pages.
  const [titles, text] = await Promise.all([pages('title').catch((): WikiPage[] => []), pages('page')])
  const inText = new Map(text.map((page) => [page.key, page]))
  const seen = new Set<string>()
  const chosen = [...titles, ...text].filter((page) => !seen.has(page.key) && !!seen.add(page.key)).slice(0, HITS)
  if (!chosen.length) return { hits: [], suggest: await didYouMean(host, q) }
  const hits = await Promise.all(
    chosen.map(async (page) => {
      // A title's own excerpt is only its title again: its words come from the full-text search, where that found it too.
      const found = inText.get(page.key)
      return {
        title: page.title,
        line: page.description?.trim() || found?.description?.trim() || (found ? words(found.excerpt) : ''),
        href: `https://${host}/wiki/${page.key.split('/').map(encodeURIComponent).join('/')}`,
        picture: await commons(page.thumbnail?.url ?? found?.thumbnail?.url)
      }
    })
  )
  return { hits }
}

/** The search's own "Did you mean": the words it would try instead, or none (it has none, or did not say in time). */
async function didYouMean(host: string, q: string): Promise<string | undefined> {
  try {
    const found = (await (await ask(`https://${host}/w/api.php?action=query&list=search&srsearch=${q}&srinfo=suggestion&srlimit=1&srprop=&format=json&formatversion=2`, 5000)).json()) as {
      query?: { searchinfo?: { suggestion?: string } }
    }
    return found.query?.searchinfo?.suggestion?.trim() || undefined
  } catch {
    return undefined
  }
}

/** Project Gutenberg's own catalogue (its OPDS feed): each book's title and author, read as one page of the whole book. */
async function gutenberg(typed: string): Promise<Hit[]> {
  const feed = await (await ask(`https://www.gutenberg.org/ebooks/search.opds/?query=${encodeURIComponent(typed)}`, 10000)).text()
  const hits: Hit[] = []
  for (const [entry] of feed.matchAll(/<entry>[\s\S]*?<\/entry>/g)) {
    // A book's entry; the feed's first ones are ways to narrow the search ("Authors", "Subjects").
    const book = /<id>https?:\/\/www\.gutenberg\.org\/ebooks\/(\d+)\.opds<\/id>/.exec(entry)?.[1]
    if (!book) continue
    const title = words(/<title>([\s\S]*?)<\/title>/.exec(entry)?.[1])
    if (title) hits.push({ title, line: words(/<content[^>]*>([\s\S]*?)<\/content>/.exec(entry)?.[1]), href: `https://www.gutenberg.org/cache/epub/${book}/pg${book}-images.html`, picture: null })
    if (hits.length === 8) break
  }
  return hits
}

/** The Stanford Encyclopedia of Philosophy's own search: each entry's title and who wrote it. */
async function sep(typed: string): Promise<Hit[]> {
  const { document } = parseHTML(await (await ask(`https://plato.stanford.edu/search/searcher.py?query=${encodeURIComponent(typed)}`, 10000)).text())
  return [...document.querySelectorAll('.result_listing')]
    .flatMap((one) => {
      const href = one.querySelector('.result_url')?.textContent?.trim() ?? ''
      const title = words(one.querySelector('.result_title')?.innerHTML)
      return /^https:\/\/plato\.stanford\.edu\/entries\/[\w-]+\/?$/.test(href) && title ? [{ title, line: words(one.querySelector('.result_author')?.innerHTML), href, picture: null }] : []
    })
    .slice(0, HITS)
}

const SEARCH: Record<Site, (typed: string) => Promise<{ hits: Hit[]; suggest?: string }>> = {
  wikipedia: (typed) => mediaWiki('en.wikipedia.org', typed),
  wiktionary: (typed) => mediaWiki('en.wiktionary.org', typed),
  gutenberg: async (typed) => ({ hits: await gutenberg(typed) }),
  sep: async (typed) => ({ hits: await sep(typed) })
}

type Answer = { hits: Hit[]; suggest?: string } | { offline: true } | { failed: true } | { resting: number } | { gaveWay: true }

/** Each site's answers by the words asked, so words typed again (a letter taken back) never ask the site twice. */
const answered = new Map<string, { hits: Hit[]; suggest?: string }>()
/**
 * Each site is asked one search at a time. Words typed while one is out wait behind it, and a letter typed after them
 * takes their place: typing "serendipity" asks two or three times, not eleven.
 */
const line = new Map<Site, { out: boolean; waiting: ((go: boolean) => void) | null }>()
function turn(site: Site): Promise<boolean> {
  const one = line.get(site) ?? { out: false, waiting: null }
  line.set(site, one)
  if (!one.out) return Promise.resolve((one.out = true))
  one.waiting?.(false)
  return new Promise((resolve) => void (one.waiting = resolve))
}
function done(site: Site): void {
  const one = line.get(site)
  if (!one) return
  const next = one.waiting
  one.waiting = null
  if (next) next(true)
  else one.out = false
}

async function search(site: Site, asked: string): Promise<Answer> {
  const key = `${site} ${asked.toLowerCase()}`
  const kept = answered.get(key)
  if (kept) return kept
  if (!(await turn(site))) return { gaveWay: true }
  try {
    const found = answered.get(key) ?? (await SEARCH[site](asked))
    answered.set(key, found)
    if (answered.size > 200) answered.delete(answered.keys().next().value as string)
    return found
  } catch (error) {
    // Said as it is: the site asked for a pause; else offline only when the Mac is; else it did not answer.
    return error instanceof Resting ? { resting: error.seconds } : unreached()
  } finally {
    done(site)
  }
}

/** ⌘K asks one site for the words typed: its answers (and, with none, its "Did you mean"), or why there are none. */
export function registerFreeSites(): void {
  ipcMain.handle('haligtree:free:search', async (_event, site: unknown, typed: unknown) => {
    const asked = typeof typed === 'string' ? typed.replace(/\s+/g, ' ').trim() : ''
    if (!SITES.includes(site as Site) || !asked || asked.length > 200) return { hits: [] }
    return search(site as Site, asked)
  })
}
