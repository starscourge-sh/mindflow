/**
 * The exact address a note keeps for the page it was written over, not only the page: where in a video the words were
 * said (`?t=`), and which sentence of the page they were (`#:~:text=`, a "text fragment", read by Chrome, Arc, Dia and
 * Safari: opening the address scrolls to the sentence and lights it). Pure, shared by main (saving) and the app (showing).
 * Mac-only in what reads the player's time (site-block.ts, a browser's own JavaScript through Apple Events); the rest is
 * plain text and works anywhere.
 */

/** A few seconds earlier than the moment the box came up, so the sentence is heard from its start. */
const LEAD_IN = 4

type Player = 'youtube' | 'vimeo' | 'twitch'

const playerOf = (at: URL): Player | null => {
  const host = at.hostname.replace(/^(www|m|music)\./, '')
  if (host === 'youtu.be') return at.pathname.length > 1 ? 'youtube' : null
  if (host === 'youtube.com' && (at.pathname === '/watch' || /^\/(live|embed)\//.test(at.pathname)) && (at.searchParams.has('v') || at.pathname !== '/watch')) return 'youtube'
  if (host === 'vimeo.com' && /^\/(\d+|channels\/[^/]+\/\d+)/.test(at.pathname)) return 'vimeo'
  if (host === 'twitch.tv' && /^\/videos\/\d+/.test(at.pathname)) return 'twitch'
  return null
}

const parse = (url: string): URL | null => {
  try {
    const at = new URL(url)
    return /^https?:$/.test(at.protocol) ? at : null
  } catch {
    return null
  }
}

/** Whether the page is a video whose player says the time, so the box asks the browser for it. */
export const isVideoPage = (url: string): boolean => {
  const at = parse(url)
  return !!at && !!playerOf(at)
}

/** "1h2m3s", "83s" or "83" as seconds; null for anything else. */
const secondsOf = (said: string): number | null => {
  const hit = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(said.trim())
  if (!hit || !said.trim()) return null
  return Number(hit[1] ?? 0) * 3600 + Number(hit[2] ?? 0) * 60 + Number(hit[3] ?? 0)
}

/** The second a video address opens at (`?t=83`, `?t=1m23s`, `&start=83`, Vimeo's `#t=83s`); null when it says none. */
export const momentIn = (url: string): number | null => {
  const at = parse(url)
  if (!at) return null
  const said = at.searchParams.get('t') ?? at.searchParams.get('start') ?? /^#t=(.+)$/.exec(at.hash)?.[1] ?? ''
  return secondsOf(said)
}

/** "1:23", or "1:02:03" past the hour: how the moment is said. */
export const clock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds))
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = whole % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/** A video address that opens at `seconds` (a little before it, so the sentence is whole); the address unchanged for any other page or a time it already has. */
export const withMoment = (url: string, seconds: number | null | undefined): string => {
  const at = parse(url)
  const player = at && playerOf(at)
  if (!at || !player || seconds == null || !Number.isFinite(seconds) || seconds < 1 || momentIn(url) !== null) return url
  const second = Math.max(0, Math.floor(seconds) - LEAD_IN)
  if (!second) return url
  if (player === 'vimeo') at.hash = `t=${second}s`
  else if (player === 'twitch') at.searchParams.set('t', `${Math.floor(second / 3600)}h${Math.floor((second % 3600) / 60)}m${second % 60}s`)
  else at.searchParams.set('t', String(second))
  return at.toString()
}

/** Words picked on a page, as a text fragment's target: one run, at most 300 characters, no stray spaces. */
const fragmentOf = (picked: string): string => {
  const words = picked.replace(/\s+/g, ' ').trim()
  if (words.length < 3) return ''
  // A long pick names its first and last words (`start,end`), so the address stays short and still finds it.
  const encode = (text: string): string => encodeURIComponent(text).replace(/-/g, '%2D')
  if (words.length <= 120) return encode(words)
  const parts = words.split(' ')
  return `${encode(parts.slice(0, 5).join(' '))},${encode(parts.slice(-5).join(' '))}`
}

/** The address with the words you had picked in it, so it opens scrolled to them and lit. Not on a page whose address already ends in a "#" of its own (a web app's routes), nor a video. */
export const withWords = (url: string, picked: string | null | undefined): string => {
  const at = parse(url)
  if (!at || at.hash || playerOf(at) || !picked) return url
  const fragment = fragmentOf(picked)
  if (!fragment) return url
  at.hash = `:~:text=${fragment}`
  return at.toString()
}

/** What a note keeps as its page's address: the page, at the moment of a video, or at the words picked in it. */
export const exactAddress = (url: string, extra: { picked?: string | null; seconds?: number | null } = {}): string =>
  withWords(withMoment(url, extra.seconds), extra.picked)

/** The address as it reads: no scheme, no "www.", and none of a text fragment (which the browser reads, a person need not). */
export const readable = (url: string): string => url.replace(/#:~:text=.*$/, '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

/** The site's name from an address: "reddit.com" for a thread at www.reddit.com/r/... */
export const siteOf = (url: string): string => parse(url)?.hostname.replace(/^www\./, '') ?? ''

/**
 * The address a gem's words hold when it was lifted from a page in the reader: the reader's own link
 * (`haligtree://article?href=…`), else the last web link in its words. '' when they hold none.
 */
export const addressInWords = (words: string): string => {
  const reader = /haligtree:\/\/article\?href=([^&)\s]+)/.exec(words)
  if (reader) {
    try {
      const href = decodeURIComponent(reader[1])
      if (parse(href)) return href
    } catch {
      // Not an address after all.
    }
  }
  const webs = [...words.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)]
  return webs.length ? webs[webs.length - 1][1] : ''
}

/** The name its words give that page: the text of the link that holds the address ("[Title, Site](haligtree://article…)"); '' when there is none. */
export const nameInWords = (words: string): string => {
  const hit = /\[((?:\\.|[^\]\\])+)\]\(haligtree:\/\/article\?href=/.exec(words)
  return hit ? hit[1].replace(/\\(.)/g, '$1').trim().slice(0, 300) : ''
}

/** One page whatever the moment or sentence in it: the address without its text fragment, its video time or its tracking, to group notes by. */
export const pageKey = (url: string): string => {
  const at = parse(url)
  if (!at) return url
  at.hash = ''
  for (const drop of ['t', 'start', 'si', 'feature', 'utm_source', 'utm_medium', 'utm_campaign', 'ref']) at.searchParams.delete(drop)
  return readable(at.toString())
}
