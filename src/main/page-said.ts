import { parseHTML } from 'linkedom'
import { articleNames } from './article-names'

/**
 * Who a web page says wrote it, for quick capture's "Who said it" offer on a quote: only what the page itself states
 * (its byline in the page's own data: a JSON-LD author, a scholar's citation_author, an author meta tag), never a
 * guess from the words. An earlier guess from how a quote is worded was right 2 times in 10 and is not offered
 * (Studio research, mac-features.md row "Who said it"). With no stated author there is no offer: a site's name alone
 * says where you met the words, not who said them. `site` is the page's own name for itself, the "where".
 */
export type PageSaid = { who: string; site: string; /** A video's own title, from the player's page: the work the words are from (item 55). */ title?: string }

/** A name a person goes by: a few words, no address, no handle, not the site's own name. */
const person = (name: string, site: string): string => {
  const said = name.replace(/\s+/g, ' ').replace(/^by\s+/i, '').trim()
  if (!said || said.length > 60 || said.split(' ').length > 6) return ''
  if (/https?:|www\.|@|\.(com|org|net|co)\b/i.test(said) || /^\d|staff|editor|team|admin|news ?desk/i.test(said)) return ''
  if (site && said.toLowerCase() === site.toLowerCase()) return ''
  return said
}

/** The people one JSON-LD block names as its author, any depth of @graph. */
const ldAuthors = (data: unknown): string[] => {
  if (Array.isArray(data)) return data.flatMap(ldAuthors)
  if (!data || typeof data !== 'object') return []
  const one = data as Record<string, unknown>
  if (one['@graph']) return ldAuthors(one['@graph'])
  const by = one.author ?? one.creator
  const names = (Array.isArray(by) ? by : by ? [by] : []).map((who) => {
    if (typeof who === 'string') return who
    const it = who as Record<string, unknown>
    // An organisation is a publisher, not who said it.
    if (/organization/i.test(String(it['@type'] ?? ''))) return ''
    return typeof it.name === 'string' ? it.name : ''
  })
  return names.filter(Boolean)
}

export function pageSaid(html: string, url: string): PageSaid | null {
  let at: URL
  try {
    at = new URL(url)
  } catch {
    return null
  }
  // The head says it; the body is read only for its JSON-LD blocks, which some pages put at the foot.
  const head = html.slice(0, Math.max(0, html.search(/<\/head>/i)) || 200_000)
  const { document } = parseHTML(`<!doctype html><html>${head}</head><body></body></html>`)
  const meta = (name: string): string[] =>
    [...document.querySelectorAll(`meta[property="${name}"], meta[name="${name}"]`)].map((one) => one.getAttribute('content')?.trim() ?? '').filter(Boolean)
  const titles = [meta('og:title')[0] ?? '', document.querySelector('title')?.textContent ?? '']
  const site = articleNames({ titles, siteName: meta('og:site_name')[0] ?? '', publisher: '', hostname: at.hostname }).site
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((one) => {
    try {
      return ldAuthors(JSON.parse(one[1]))
    } catch {
      return []
    }
  })
  // In order of trust: the page's structured data, a paper's citation, then the plain author tags.
  for (const found of [ld, meta('citation_author'), meta('author'), meta('article:author'), meta('parsely-author'), meta('byl')]) {
    const names = [...new Set(found.map((one) => person(one, site)).filter(Boolean))]
    if (!names.length) continue
    // "Surname, First" as a paper's citation writes it: said the way a person is named.
    const named = names.map((one) => (/^[^,\s]+,\s*[^,]+$/.test(one) ? one.split(',').map((part) => part.trim()).reverse().join(' ') : one))
    return { who: named.length > 2 ? `${named[0]} and others` : named.join(' and '), site }
  }
  return null
}

/**
 * A video page states its channel and title to the player's own "oEmbed" address, not in the page's head (YouTube's page
 * names its channel deep in its scripts, and asks a consent page first in some countries): `oembed` is where that answer
 * is, null for a page that is not a video's.
 */
export const oembedOf = (url: string): string | null => {
  let at: URL
  try {
    at = new URL(url)
  } catch {
    return null
  }
  const host = at.hostname.replace(/^(www|m|music)\./, '')
  if (host === 'youtu.be' || (host === 'youtube.com' && /^\/(watch|live|shorts)/.test(at.pathname))) return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
  if (host === 'vimeo.com' && /^\/\d+/.test(at.pathname)) return `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`
  return null
}

/** The channel and title a video's oEmbed answer states; null when it names no one. */
export function videoSaid(json: string, url: string): PageSaid | null {
  try {
    const one = JSON.parse(json) as { author_name?: unknown; title?: unknown; provider_name?: unknown }
    const site = typeof one.provider_name === 'string' ? one.provider_name : ''
    const who = person(typeof one.author_name === 'string' ? one.author_name : '', site)
    if (!who) return null
    const title = typeof one.title === 'string' ? one.title.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
    return { who, site: site || new URL(url).hostname.replace(/^www\./, ''), ...(title ? { title } : {}) }
  } catch {
    return null
  }
}

/** Read one page's head for its author, at most once a page; nothing when it cannot be had in 4 seconds. */
const read = new Map<string, Promise<PageSaid | null>>()
export function saidOnPage(url: string, fetchPage: (url: string, page: string) => Promise<string | null>): Promise<PageSaid | null> {
  if (!/^https?:\/\//i.test(url)) return Promise.resolve(null)
  let one = read.get(url)
  if (!one) {
    const video = oembedOf(url)
    one = fetchPage(video ?? url, url).then((text) => (text ? (video ? videoSaid(text, url) : pageSaid(text, url)) : null), () => null)
    read.set(url, one)
    if (read.size > 50) read.delete(read.keys().next().value!)
  }
  return one
}
