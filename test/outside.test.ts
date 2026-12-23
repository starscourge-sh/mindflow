// Run with: node --test test/outside.test.ts
// Everything the app asks of the internet leaves one way (src/main/outside.ts). Someone on a company's network, where
// only the Mac's proxy gets out and only it can look names up, gets Wikipedia, citations and link cards as anyone does;
// a page's link still never reaches the person's own network; and what went wrong is said as it was.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { setTimeout as pause } from 'node:timers/promises'

type Reply = { status?: number; headers?: Record<string, string | string[]>; to?: string; body?: Iterable<string> | AsyncIterable<string> }
/** The network as this Mac sees it: what its own look-up knows, and what a site answers once asked through Chromium. */
const world = {
  online: true,
  names: {} as Record<string, string[]>,
  site: (_url: string): Reply => ({}),
  asked: [] as { url: string; credentials?: string; headers: Record<string, string> }[],
  prefs: { on: true, giphyKey: '', giphyWords: 'a cat', giphyStars: [], pins: {} },
  data: ''
}
Object.assign(globalThis, { world })

// Electron's own sender (net.request), as its documents say it behaves: a redirect not followed at once is cancelled.
class Asked extends EventEmitter {
  one: { url: string; credentials?: string; headers: Record<string, string> }
  message?: Readable
  constructor(options: { url: string; credentials?: string; redirect?: string }) {
    super()
    assert.equal(options.redirect, 'manual')
    this.one = { url: options.url, credentials: options.credentials, headers: {} }
  }
  setHeader(name: string, value: string): void {
    this.one.headers[name] = value
  }
  end(): void {
    world.asked.push(this.one)
    setImmediate(() => {
      const { status = 200, headers = {}, to, body = [] } = world.site(this.one.url)
      if (to) {
        this.emit('redirect', status, 'GET', new URL(to, this.one.url).href, { location: [to] })
        return void this.emit('error', new Error('Redirect was cancelled'))
      }
      this.message = Object.assign(Readable.from(body, { objectMode: false }), { statusCode: status, statusMessage: '', headers })
      this.emit('response', this.message)
    })
  }
  abort(): void {
    this.message?.destroy()
  }
}
Object.assign(world, { Asked })

registerHooks({
  resolve: (name, context, next) => {
    const stand = (code: string): { url: string; shortCircuit: true } => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true })
    if (name === 'electron') return stand(`export const net = { isOnline: () => world.online, request: (o) => new world.Asked(o) }; export const app = { getPath: () => world.data }`)
    if (name === 'dns/promises') return stand(`export const lookup = async (name) => { if (!world.names[name]) throw new Error('ENOTFOUND'); return world.names[name].map((address) => ({ address })) }`)
    if (name === './haligtree') return stand(`export const celebrationPrefs = () => world.prefs`)
    return next(name.startsWith('./') && !/\.\w+$/.test(name) ? `${name}.ts` : name, context)
  }
})
const { fetchOutside, unreached } = await import('../src/main/outside.ts')

beforeEach(() => {
  Object.assign(world, { online: true, names: {}, asked: [], site: () => ({}) })
  // Node's own fetch knows of no proxy: nothing may leave by it.
  globalThis.fetch = () => assert.fail('asked past the proxy')
})

test('a saved link is followed to where it leads, and the services are asked though only the proxy knows their names', async () => {
  world.names = { 'short.example': ['93.184.216.34'], 'long.example': ['93.184.216.35'] }
  world.site = (url) =>
    url === 'https://short.example/a' ? { status: 301, to: 'https://long.example/story' }
      : { headers: { 'content-type': 'text/html', 'set-cookie': ['a=1', 'b=2'] }, body: ['<title>', 'A story</title>'] }
  const page = await fetchOutside('https://short.example/a', { headers: { 'user-agent': 'A browser' } })
  assert.equal(page.url, 'https://long.example/story')
  assert.equal(await page.text(), '<title>A story</title>')
  assert.deepEqual(world.asked.map((one) => [one.url, one.credentials, one.headers['user-agent']]), [
    ['https://short.example/a', 'omit', 'A browser'],
    ['https://long.example/story', 'omit', 'A browser']
  ])

  for (const service of ['https://en.wikipedia.org/wiki/Seneca', 'https://api.crossref.org/works/1', 'https://openlibrary.org/api/books', 'https://api.met.no/x', 'https://media2.giphy.com/a.mp4'])
    assert.equal((await fetchOutside(service)).status, 200, service)

  // A site that turns robots away with a number of its own (LinkedIn's 999) is refused, not broken.
  world.site = () => ({ status: 999, body: ['no'] })
  const turned = await fetchOutside('https://long.example/in')
  assert.deepEqual([turned.status, turned.ok], [999, false])
})

test('a page a link names on the person’s own network is never asked, proxy or not', async () => {
  world.names = {
    'router.example': ['192.168.1.1'], 'half.example': ['93.184.216.34', '10.0.0.5'], 'six.example': ['fd00::1'], 'cloud.example': ['169.254.169.254'],
    'out.example': ['93.184.216.34'], 'en.wikipedia.org': ['10.0.0.9']
  }
  for (const link of [
    'http://router.example/reset', 'https://half.example/', 'http://six.example/', 'http://cloud.example/latest', 'http://127.0.0.1:8080/', 'http://[::1]/', 'http://[::ffff:10.0.0.1]/', 'http://2130706433/',
    'http://localhost/', 'http://printer.local/', 'file:///etc/passwd', 'haligtree://assets/x',
    // A name only the proxy could look up may be anything, inside too; and a service's name counts only over https.
    'https://wiki.corp.example/', 'http://en.wikipedia.org/'
  ])
    await assert.rejects(fetchOutside(link), /Refused/, link)
  assert.deepEqual(world.asked, [], 'something was sent')

  // Bounced: by a page out on the internet, and by one of the services.
  for (const from of ['https://out.example/', 'https://openlibrary.org/b'])
    for (const to of ['http://router.example/reset', 'http://10.0.0.5/', 'file:///etc/passwd', 'https://wiki.corp.example/']) {
      world.asked = []
      world.site = () => ({ status: 302, to })
      await assert.rejects(fetchOutside(from), /Refused/, `${from} to ${to}`)
      assert.deepEqual(world.asked.map((one) => one.url), [from], 'the bounce was followed')
    }
})

test('a big paper on a slow line comes whole however long it takes; one that stops coming is given up on, and so said', async () => {
  world.names = { 'papers.example': ['93.184.216.34'] }
  const slowly = async function* (parts: number, then = 0): AsyncGenerator<string> {
    for (let n = 0; n < parts; n++) (await pause(30), yield 'part ')
    if (then) await pause(then, undefined, { ref: false })
  }
  world.site = () => ({ body: slowly(8) })
  assert.equal(await (await fetchOutside('https://papers.example/a.pdf', { quiet: 120 })).text(), 'part '.repeat(8))
  world.site = () => ({ body: slowly(2, 500) })
  await assert.rejects(fetchOutside('https://papers.example/a.pdf', { quiet: 120 }).then((page) => page.text()), { name: 'TimeoutError' })
})

test('Giphy says why it has nothing: the key, its hourly limit, no connection, no answer, or no such words', async () => {
  world.data = mkdtempSync(join(tmpdir(), 'giphy-'))
  Object.assign(process.env, { HALIGTREE_USER_DATA: world.data, HALIGTREE_GIPHY_KEY: 'k' })
  const { giphyList, giphySearch } = await import('../src/main/giphy.ts')
  const both = async (): Promise<unknown[]> => [(await giphySearch('a cat')).why, (await giphyList()).why]
  try {
    for (const [status, why] of [[403, 'refused'], [429, 'resting'], [500, 'failed']] as const) {
      world.site = () => ({ status })
      assert.deepEqual(await both(), [why, why], `${status}`)
    }
    world.site = () => ({ body: ['{"data":[]}'] })
    assert.deepEqual(await both(), ['none', 'none'])
    world.online = false
    world.site = () => ({ status: 502 })
    assert.deepEqual(await both(), ['offline', 'offline'])
    assert.deepEqual(unreached(), { offline: true })
  } finally {
    rmSync(world.data, { recursive: true, force: true })
  }
})
