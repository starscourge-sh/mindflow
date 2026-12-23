import { net } from 'electron'
import { lookup } from 'dns/promises'
import { BlockList, isIP } from 'net'
import { Readable } from 'stream'

/**
 * Addresses on this machine or its own network: loopback, the private ranges,
 * link-local (where cloud metadata lives), and the odd reserved blocks. A page
 * you saved is never allowed to make the app ask one of these for anything.
 */
const inside = new BlockList()
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4]
] as const)
  inside.addSubnet(address, bits, 'ipv4')
for (const [address, bits] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const)
  inside.addSubnet(address, bits, 'ipv6')

const isInside = (address: string): boolean => {
  // An IPv4 address written as IPv6 (::ffff:127.0.0.1) is still that address.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1]
  if (mapped) return inside.check(mapped, 'ipv4')
  const family = isIP(address)
  return family === 4 ? inside.check(address, 'ipv4') : family === 6 ? inside.check(address, 'ipv6') : true
}

/**
 * A test's stand-in for the free sites the reader searches and reads
 * (free-sites.ts) and Wikimedia's pictures: with a test's data folder and
 * HALIGTREE_QA_SITES set, they are asked of that server on this machine, so a
 * test never asks the real ones. Nothing else is ever sent there.
 */
const FREE_HOSTS = /^(en\.wikipedia\.org|en\.wiktionary\.org|www\.gutenberg\.org|plato\.stanford\.edu|upload\.wikimedia\.org|thumb\.wikimedia\.org)$/
const standIn = (url: URL): string | null => {
  const base = process.env.HALIGTREE_USER_DATA && process.env.HALIGTREE_QA_SITES
  return base && FREE_HOSTS.test(url.hostname) ? `${base}/${url.hostname}${url.pathname}${url.search}` : null
}

/**
 * The services the app asks by a name of its own, never one a page gave it. On a network whose names only its proxy can
 * look up, the check below found no address for any of them and refused them all. Over https none can be stood in for by
 * a machine inside: it would have to hold that service's own certificate.
 */
const OURS = /^(commons\.wikimedia\.org|api\.crossref\.org|openlibrary\.org|api\.dictionaryapi\.dev|ssl\.gstatic\.com|api\.giphy\.com|media\d*\.giphy\.com|api\.met\.no|www\.youtube\.com|i\.ytimg\.com)$/
const isOurs = (url: URL): boolean => url.protocol === 'https:' && (FREE_HOSTS.test(url.hostname) || OURS.test(url.hostname))

/**
 * Where an address is: out on the internet, by its name and by every address that name leads to, or inside. One whose
 * address cannot be looked up here is not known to be out, so it is refused as one inside is, proxy or not.
 */
async function placeOf(url: URL): Promise<'outside' | 'inside' | 'unknown'> {
  if (!['http:', 'https:'].includes(url.protocol)) return 'inside'
  if (standIn(url) || isOurs(url)) return 'outside'
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (/^localhost$|\.localhost$|\.local$/i.test(host)) return 'inside'
  if (isIP(host)) return isInside(host) ? 'inside' : 'outside'
  try {
    const found = await lookup(host, { all: true })
    return !found.length ? 'unknown' : found.every((one) => !isInside(one.address)) ? 'outside' : 'inside'
  } catch {
    return 'unknown'
  }
}
export const isOutside = async (url: URL): Promise<boolean> => (await placeOf(url)) === 'outside'

/**
 * Who the app says it is when it asks a site, set once at start (index.ts: the browser line it uses for pages). Sent
 * as Node's bare "node", every Wikipedia and Wiktionary search was answered 429 and said as "offline" (15 Nov 2026).
 */
let agent = ''
export const setOutsideAgent = (name: string): void => void (agent = name)

/** A site that did not answer, said truly: offline only when this Mac is (net.isOnline()); otherwise it did not answer. */
export const unreached = (): { offline: true } | { failed: true } => (net.isOnline() ? { failed: true } : { offline: true })

/**
 * Why an ask came to nothing, in Chromium's own names, for the window to say in words (renderer lib/pictures.ts `webWhy`,
 * which says a web picture's the same): offline only when this Mac is.
 */
export const whyNot = (error: unknown): string =>
  !net.isOnline() ? 'INTERNET_DISCONNECTED' : (error as Error)?.name === 'TimeoutError' ? 'STALLED' : String((error as Error)?.message ?? error)

/** How long a file a link names may send nothing before it is given up on, however long the whole of it takes. */
export const QUIET = 20_000

/**
 * One ask, sent the way a window's own are, so it goes through the proxy the Mac is set to: Node's `fetch` knows of none,
 * and on a company's or a university's network nothing asked with it was ever answered. No cookies, nothing kept on disk.
 * A redirect is handed back, never followed (`net.fetch` cannot say where one leads): fetchOutside checks it first.
 */
const send = (at: URL, headers: Headers, signal: AbortSignal, heard: () => void, over: () => void): Promise<Response | { next: URL }> =>
  new Promise((done, fail) => {
    signal.throwIfAborted()
    const request = net.request({ url: standIn(at) ?? at.href, redirect: 'manual', credentials: 'omit', cache: 'no-store' })
    let body: Readable | undefined
    const stop = (): void => {
      fail(signal.reason)
      body?.destroy(signal.reason)
      request.abort()
    }
    signal.addEventListener('abort', stop, { once: true })
    headers.forEach((value, name) => request.setHeader(name, value))
    // Read against the site's own address, a stand-in's too.
    request.on('redirect', (_status, _method, next, { location }) => {
      const to = URL.parse(location?.[0] ?? next, at)
      if (to) done({ next: to })
    })
    request.on('error', fail)
    request.on('response', (message) => {
      // Electron's answer is a Node stream, though its types do not say so.
      body = message as unknown as Readable
      body.on('error', fail)
      body.once('close', () => (signal.removeEventListener('abort', stop), over()))
      const { statusCode: status, statusMessage: statusText } = message
      const said = Object.entries(message.headers).map(([name, value]): [string, string] => [name, [value].flat().join(', ')])
      const bare = status === 204 || status === 304
      if (bare) body.resume()
      try {
        // A number a Response cannot be made with (LinkedIn turns robots away with 999) is still a refusal, and still said.
        const response = new Response(bare ? null : (Readable.toWeb(body) as ReadableStream), { status: Math.min(status, 599), statusText, headers: said })
        body.on('data', heard)
        done(Object.defineProperties(response, { status: { value: status }, url: { value: at.href } }))
      } catch (error) {
        fail(error)
      }
    })
    request.end()
  })

/** What an ask may carry. `quiet`: given up on after this many milliseconds with nothing coming, however long the whole takes. */
type Ask = Pick<RequestInit, 'headers' | 'signal'> & { quiet?: number }

/**
 * `fetch`, for every site outside and for addresses a page handed us: each hop of a redirect is checked the same way,
 * so a public page cannot bounce the request back inside. The answer's `url` is the last address followed.
 */
export async function fetchOutside(url: string | URL, { headers: own, signal, quiet }: Ask = {}): Promise<Response> {
  const headers = new Headers(own)
  if (agent && !headers.has('user-agent')) headers.set('user-agent', agent)
  const silent = new AbortController()
  let clock: ReturnType<typeof setTimeout> | undefined
  const over = (): void => clearTimeout(clock)
  const heard = (): void => {
    over()
    if (quiet) clock = setTimeout(() => silent.abort(new DOMException('Nothing came', 'TimeoutError')), quiet)
  }
  const stop = signal ? AbortSignal.any([silent.signal, signal]) : silent.signal
  heard()
  try {
    let at = new URL(url)
    for (let hop = 0; hop < 6; hop++) {
      const place = await placeOf(at)
      if (place !== 'outside') throw new Error(`Refused ${at.host}: ${place === 'unknown' ? 'NAME_NOT_RESOLVED' : 'not on the internet'}`)
      const got = await send(at, headers, stop, heard, over)
      heard()
      if (got instanceof Response) return got
      at = got.next
    }
    throw new Error('Too many redirects')
  } catch (error) {
    over()
    throw error
  }
}
