/**
 * Websites blocked during a focus session: what a typed site means, which
 * collections there are, and whether an address is one of them. Plain
 * functions with no Electron in them, read by the main process (site-block.ts),
 * the Settings field and the tests alike.
 *
 * The list is kept as entries: a site ("x.com"), a collection ("@social"), or
 * a site taken out of a collection ("-reddit.com").
 */

/** The collections you add in one click, each shown as one chip that opens to its sites. */
export const COLLECTIONS: Record<string, { name: string; sites: readonly string[] }> = {
  social: { name: 'Social media', sites: ['x.com', 'instagram.com', 'facebook.com', 'tiktok.com', 'reddit.com', 'youtube.com', 'threads.net', 'linkedin.com'] }
}

/** Blocked in every session with “Block the big three” on (Settings), whatever the list says. */
export const ALWAYS_BLOCKED: readonly string[] = ['youtube.com', 'x.com', 'linkedin.com']
/** The list with the always-blocked sites in it too, each one let through put back. */
export const withAlways = (list: readonly string[]): string[] => ALWAYS_BLOCKED.reduce((out, site) => withSite(out, site), [...list])

/** Sites offered as you type, after the one you typed: the usual ones people block. */
export const SUGGESTED: readonly string[] = [
  ...COLLECTIONS.social.sites,
  'pinterest.com', 'snapchat.com', 'tumblr.com', 'bsky.app', 'mastodon.social', 'discord.com', 'web.whatsapp.com', 'messenger.com',
  'netflix.com', 'twitch.tv', 'primevideo.com', 'disneyplus.com', 'hulu.com', 'spotify.com',
  'news.ycombinator.com', 'cnn.com', 'bbc.com', 'nytimes.com', 'theguardian.com', 'espn.com',
  'amazon.com', 'ebay.com', 'aliexpress.com', 'temu.com', 'etsy.com', 'imgur.com', '9gag.com', 'quora.com', 'medium.com'
]

/**
 * What was typed or pasted, as a site: "https://www.YouTube.com/watch?v=1"
 * is "youtube.com". The scheme, a login, "www.", the port and everything
 * after the host go; a name with no dot gets ".com", so "reddit" is
 * "reddit.com". Null when it cannot be a website at all.
 */
export function hostOf(text: string): string | null {
  let rest = String(text ?? '').trim().toLowerCase()
  // Words with a space between are not one site.
  if (!rest || /\s/.test(rest.split(/[/?#]/)[0])) return null
  rest = rest.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^\/\//, '')
  rest = rest.split(/[/?#]/)[0]
  rest = rest.replace(/^[^@]*@/, '').replace(/:\d*$/, '').replace(/\.+$/, '')
  if (!rest) return null
  if (!rest.includes('.')) rest = `${rest}.com`
  let host: string
  try {
    host = new URL(`http://${rest}`).hostname
  } catch {
    return null
  }
  host = host.replace(/^www\d*\./, '')
  // An address by number is not a website anyone types to block.
  if (/^[\d.]+$/.test(host) || host.startsWith('[')) return null
  const labels = host.split('.')
  if (labels.length < 2 || labels.some((one) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(one))) return null
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1)!)) return null
  return host
}

/**
 * A site as a person says it, the one name for it wherever the app shows one (the blocked list, Stats, the digest,
 * the notice under the pill, the page a blocked tab lands on, a link's site): no "www.", and x.com as twitter.com (the
 * owner, 27 Nov: "something about x.com feels nsfw"; 22 Dec: "global rule, x.com is twitter"). An address stays an
 * address, small letters and all, so it reads like the youtube.com beside it; only a page that gives its own name,
 * "X (formerly Twitter)", is Twitter. The entry kept in the list stays "x.com".
 */
export const siteSaid = (site: string): string => {
  const bare = site.trim().replace(/^www\d*\./i, '')
  return /^(?:[a-z0-9-]+\.)*(?:x|twitter)\.com$/i.test(bare) ? 'twitter.com' : /^x(?: \(formerly twitter\))?$/i.test(bare) ? 'Twitter' : bare
}

/** The names of the sites most often kept closed, where a name reads better than an address; any other goes by its address. */
const NAMES: Record<string, string> = { 'youtube.com': 'YouTube', 'twitter.com': 'Twitter', 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'tiktok.com': 'TikTok', 'reddit.com': 'Reddit', 'threads.net': 'Threads', 'linkedin.com': 'LinkedIn' }
export const siteName = (site: string): string => NAMES[siteSaid(site)] ?? siteSaid(site)

/** The site an address is on, as a person says it (x.com is twitter.com); '' when it is no web address. */
export const siteAt = (href: string): string => siteSaid(URL.parse(href)?.hostname ?? '')

/** A site's own small picture, for the page at `href`; none for Twitter, whose own is an X: its name stands alone, or its letter, a T. */
export const siteIcon = (href: string, icon: string): string => (siteAt(href) === 'twitter.com' ? '' : icon)

/** A collection's entry ("@social"), or null for a site. */
export const collectionOf = (entry: string): string | null => (entry.startsWith('@') && COLLECTIONS[entry.slice(1)] ? entry.slice(1) : null)

/** Every site the list blocks, collections opened up, sites taken out of them left out, each once. */
export function sitesIn(list: readonly string[]): string[] {
  const out = new Set<string>()
  const left = new Set(list.filter((one) => one.startsWith('-')).map((one) => one.slice(1)))
  for (const entry of list) {
    const name = collectionOf(entry)
    if (name) for (const site of COLLECTIONS[name].sites) !left.has(site) && out.add(site)
    else if (!entry.startsWith('-') && !entry.startsWith('@')) out.add(entry)
  }
  return [...out]
}

/** Whether `host` is `site` or a part of it: "m.youtube.com" is youtube.com, "notyoutube.com" is not. */
export const within = (host: string, site: string): boolean => host === site || host.endsWith(`.${site}`)

/**
 * The blocked site an address is on, or null: only web pages (http and
 * https), with "www." and subdomains counted as the site itself. The most
 * exact match wins, so "news.ycombinator.com" is said as itself.
 */
export function blockedSite(url: string | null | undefined, list: readonly string[]): string | null {
  if (!url || !/^https?:\/\//i.test(url)) return null
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\d*\./, '').replace(/\.$/, '')
  } catch {
    return null
  }
  // Allow-only: every site but the ones let through. Never this Mac's own pages (the block page is one), nor a number.
  if (list.includes(ONLY)) {
    if (host === 'localhost' || host.endsWith('.local') || /^[\d.]+$/.test(host) || host.startsWith('[')) return null
    return list.some((entry) => (entry.startsWith('+') || entry.startsWith('-')) && within(host, entry.slice(1))) ? null : host
  }
  const hits = sitesIn(list).filter((site) => within(host, site))
  return hits.sort((a, b) => b.length - a.length)[0] ?? null
}

/** The list with a site added, once, at the end; one that was taken out of a collection is put back instead. */
export function withSite(list: readonly string[], site: string): string[] {
  if (list.includes(`-${site}`)) return list.filter((one) => one !== `-${site}`)
  return sitesIn(list).includes(site) ? [...list] : [...list, site]
}

/** A task's sites let through while a session runs on it (the owner, 7 Dec, studying their Twitter bookmarks for a
 * task with Twitter blocked): kept on the task as sites with spaces between ("x.com reddit.com"). */
export const throughOf = (kept: string | null | undefined): string[] => [...new Set(String(kept ?? '').split(/\s+/).filter(Boolean))]
/** The task's sites added to what it keeps, once each, as it keeps them. */
export const withThrough = (kept: string | null | undefined, site: string): string => [...new Set([...throughOf(kept), site])].join(' ')
/** The block list for a session on a task: its sites let through, whether named alone or in a collection. */
export const letThrough = (list: readonly string[], through: readonly string[]): string[] =>
  through.length ? [...list.filter((entry) => !through.includes(entry)), ...through.filter((site) => !list.includes(`-${site}`)).map((site) => `-${site}`)] : [...list]

/**
 * Allow-only (the owner, 7 Dec: "just choose wikipedia and google home page ... but blocks out everything else"): the
 * list a session reads when it is on. `ONLY` says every site is blocked; each `+site` is let through (a task's own
 * sites let through come as `-site`, as they do for a block list).
 */
export const ONLY = '*only'
export const onlyList = (allow: readonly string[]): string[] => [ONLY, ...allow.map((site) => `+${site}`)]

/** Work hours: some days of the week, from one time of day to another (a night shift runs past midnight). */
export type Hours = { on: boolean; days: readonly number[]; from: string; to: string }
const minuteOf = (hhmm: string): number => {
  const [hours, minutes] = String(hhmm).split(':').map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}
/** When the work hours running at `now` end (ms), or null when none run. Sunday is day 0, as `Date.getDay`. */
export function hoursEnd(hours: Hours | undefined, now: Date): number | null {
  if (!hours?.on || !hours.days.length) return null
  const from = minuteOf(hours.from)
  const to = minuteOf(hours.to)
  if (from === to) return null
  const minutes = now.getHours() * 60 + now.getMinutes()
  const ends = (plusDays: number): number => {
    const at = new Date(now)
    at.setDate(at.getDate() + plusDays)
    at.setHours(Math.floor(to / 60), to % 60, 0, 0)
    return at.getTime()
  }
  const today = hours.days.includes(now.getDay())
  const yesterday = hours.days.includes((now.getDay() + 6) % 7)
  if (from < to) return today && minutes >= from && minutes < to ? ends(0) : null
  if (today && minutes >= from) return ends(1)
  return yesterday && minutes < to ? ends(0) : null
}

type BrowserKind = 'safari' | 'chromium'
/**
 * The browsers whose address can be read, by their bundle id, with how to ask
 * each. Every test build of a browser speaks its browser's AppleScript. A
 * Chrome web app (com.google.Chrome.app.*) has no AppleScript of its own, so
 * it cannot be read and is left out.
 */
export const BROWSERS: Record<string, { name: string; kind: BrowserKind }> = {
  'com.apple.Safari': { name: 'Safari', kind: 'safari' },
  'com.apple.SafariTechnologyPreview': { name: 'Safari Technology Preview', kind: 'safari' },
  // Orion (Kagi) answers as Safari does.
  'com.kagi.kagimacOS': { name: 'Orion', kind: 'safari' },
  'com.google.Chrome': { name: 'Google Chrome', kind: 'chromium' },
  'com.google.Chrome.beta': { name: 'Google Chrome Beta', kind: 'chromium' },
  'com.google.Chrome.dev': { name: 'Google Chrome Dev', kind: 'chromium' },
  'com.google.Chrome.canary': { name: 'Google Chrome Canary', kind: 'chromium' },
  'company.thebrowser.Browser': { name: 'Arc', kind: 'chromium' },
  // Dia, Arc's makers' newer browser: asked the same way; if it does not answer, it is simply not blocked.
  'company.thebrowser.dia': { name: 'Dia', kind: 'chromium' },
  'com.brave.Browser': { name: 'Brave', kind: 'chromium' },
  'com.brave.Browser.beta': { name: 'Brave Beta', kind: 'chromium' },
  'com.brave.Browser.nightly': { name: 'Brave Nightly', kind: 'chromium' },
  'com.microsoft.edgemac': { name: 'Microsoft Edge', kind: 'chromium' },
  'com.microsoft.edgemac.Beta': { name: 'Microsoft Edge Beta', kind: 'chromium' },
  'com.microsoft.edgemac.Dev': { name: 'Microsoft Edge Dev', kind: 'chromium' },
  'com.microsoft.edgemac.Canary': { name: 'Microsoft Edge Canary', kind: 'chromium' },
  'com.vivaldi.Vivaldi': { name: 'Vivaldi', kind: 'chromium' },
  'com.vivaldi.Vivaldi.snapshot': { name: 'Vivaldi Snapshot', kind: 'chromium' },
  'com.operasoftware.Opera': { name: 'Opera', kind: 'chromium' },
  'com.operasoftware.OperaGX': { name: 'Opera GX', kind: 'chromium' },
  'org.chromium.Chromium': { name: 'Chromium', kind: 'chromium' }
}
/** The browsers in words, for Settings: each once, its test builds with it ("Safari, Orion, Chrome, Arc … and Chromium"). */
export const browsersSaid = (): string => {
  const names = Object.values(BROWSERS).map((one) => one.name)
  const own = names.filter((name) => !names.some((other) => name.startsWith(`${other} `))).map((name) => name.replace(/^(?:Google|Microsoft) /, ''))
  return `${own.slice(0, -1).join(', ')} and ${own.at(-1)}`
}
