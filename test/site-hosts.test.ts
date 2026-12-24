// Run with: node --test test/site-hosts.test.ts
// A site typed into "Block" is read as the website it names, and an address
// in a browser is matched to it, subdomains and all, but never a lookalike.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BROWSERS, browsersSaid, blockedSite, hostOf, letThrough, siteAt, siteIcon, siteName, siteSaid, sitesIn, throughOf, withSite, withThrough } from '../src/main/site-hosts.ts'
import { linkName } from '../src/main/task-links.ts'
import { linkOut } from '../src/main/link-facts.ts'

test('a typed site becomes its host', () => {
  assert.equal(hostOf('https://www.YouTube.com/watch?v=1'), 'youtube.com')
  assert.equal(hostOf('x.com'), 'x.com')
  assert.equal(hostOf('  http://user@m.facebook.com:8080/path#top '), 'm.facebook.com')
  assert.equal(hostOf('reddit'), 'reddit.com')
  assert.equal(hostOf('www2.example.org/'), 'example.org')
  assert.equal(hostOf('news.ycombinator.com/item?id=1'), 'news.ycombinator.com')
  assert.equal(hostOf('bücher.de'), 'xn--bcher-kva.de')
  assert.equal(hostOf('X.COM.'), 'x.com')
})

test('what is not a website is refused', () => {
  for (const bad of ['', '   ', '192.168.0.1', 'http://', 'a b', 'foo_bar.com', '-x.com', 'x.c0m', 'file:///etc', '..']) assert.equal(hostOf(bad), null, bad)
})

test('an address matches its site and the parts of it, never a lookalike', () => {
  const list = ['x.com', 'youtube.com']
  assert.equal(blockedSite('https://x.com/home', list), 'x.com')
  assert.equal(blockedSite('https://www.youtube.com/watch?v=1', list), 'youtube.com')
  assert.equal(blockedSite('https://m.youtube.com/', list), 'youtube.com')
  assert.equal(blockedSite('https://notyoutube.com/', list), null)
  assert.equal(blockedSite('https://x.com.example.org/', list), null)
  assert.equal(blockedSite('about:blank', list), null)
  assert.equal(blockedSite('file:///Users/x.com', list), null)
  assert.equal(blockedSite(null, list), null)
})

test('the most exact site is the one said', () => {
  assert.equal(blockedSite('https://news.ycombinator.com/', ['ycombinator.com', 'news.ycombinator.com']), 'news.ycombinator.com')
})

test('a collection opens to its sites, less the ones taken out', () => {
  const all = sitesIn(['@social'])
  assert.equal(all.length, 8)
  assert.ok(all.includes('threads.net'))
  assert.deepEqual(sitesIn(['@social', '-reddit.com']).includes('reddit.com'), false)
  assert.equal(blockedSite('https://old.reddit.com/r/x', ['@social', '-reddit.com']), null)
  assert.equal(blockedSite('https://www.instagram.com/', ['@social']), 'instagram.com')
  assert.deepEqual(sitesIn(['@nothing', 'x.com']), ['x.com'])
})

test('adding a site keeps the list tidy', () => {
  assert.deepEqual(withSite(['x.com'], 'x.com'), ['x.com'])
  assert.deepEqual(withSite(['@social'], 'x.com'), ['@social'])
  assert.deepEqual(withSite(['@social', '-x.com'], 'x.com'), ['@social'])
  assert.deepEqual(withSite([], 'cnn.com'), ['cnn.com'])
})

test('x.com is said as twitter.com wherever a site is named, and a lookalike is not', () => {
  for (const one of ['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com']) assert.equal(siteSaid(one), 'twitter.com', one)
  // A name a page gives itself is a name, with its capital.
  assert.equal(siteSaid('X (formerly Twitter)'), 'Twitter')
  for (const [one, said] of [['netflix.com', 'netflix.com'], ['www.youtube.com', 'youtube.com'], ['box.com', 'box.com'], ['x.company.com', 'x.company.com']]) assert.equal(siteSaid(one), said, one)
  // By its address too: a link's name, a page's site, a feed post's source.
  for (const [href, said] of [['https://x.com/i/bookmarks', 'twitter.com'], ['https://www.nature.com/articles/1', 'nature.com'], ['not an address', '']]) assert.equal(siteAt(href), said, href)
  // Its own small picture is an X: never drawn beside the name; every other site keeps its own.
  assert.deepEqual(['https://x.com/i/bookmarks', 'https://twitter.com', 'https://www.nature.com/articles/1'].map((href) => siteIcon(href, 'its.ico')), ['', '', 'its.ico'])
  assert.equal(linkName('https://x.com/visakanv/status/1'), 'twitter.com · visakanv/status/1')
  // A link's card kept before the rule, as its site goes into the note's own "where" and so into Sources.
  const old = { type: 'doc', content: [{ type: 'bookmark', attrs: { href: 'https://x.com/visakanv/status/1', site: 'X (formerly Twitter)' } }] }
  assert.equal(linkOut(old).link?.site, 'Twitter')
})

// The owner, 7 Dec: a task that needs Twitter (studying their bookmarks) while Twitter is blocked. Its session lets its
// own sites through, whether the list names them alone, in a collection, or with "Block the big three"; nothing else.
test('a task lets its own sites through, and only those', () => {
  const list = ['@social', 'youtube.com', 'x.com', 'news.ycombinator.com']
  const through = letThrough(list, throughOf('x.com  x.com reddit.com'))
  assert.equal(blockedSite('https://x.com/i/bookmarks', through), null)
  assert.equal(blockedSite('https://mobile.x.com/home', through), null)
  assert.equal(blockedSite('https://www.reddit.com/r/macapps', through), null)
  assert.equal(blockedSite('https://www.youtube.com/watch?v=1', through), 'youtube.com')
  assert.equal(blockedSite('https://instagram.com', through), 'instagram.com')
  assert.equal(withThrough('x.com', 'x.com'), 'x.com')
  assert.equal(withThrough(null, 'reddit.com'), 'reddit.com')
  assert.deepEqual(letThrough(list, []), list)
})

test('Settings names every browser the blocker can read, Orion too, and no test build of one (22 Dec: its list was written by hand)', () => {
  const said = browsersSaid()
  for (const one of Object.values(BROWSERS)) assert.match(said, new RegExp(one.name.replace(/^(?:Google|Microsoft) /, '').split(' ')[0]), one.name)
  assert.match(said, /^Safari, Orion, Chrome, .* and Chromium$/)
  assert.doesNotMatch(said, /Beta|Canary|Preview|Nightly|GX/)
})

test('a closed site is said by its name where it has one we know, else by its address', () => {
  assert.equal(siteName('x.com'), 'Twitter')
  assert.equal(siteName('youtube.com'), 'YouTube')
  assert.equal(siteName('news.ycombinator.com'), siteSaid('news.ycombinator.com'))
})
