import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockedSite, hoursEnd, letThrough, onlyList } from '../src/main/site-hosts.ts'

// Item 12: a person studying with "only allow some sites" on (Wikipedia and Google) keeps searching, and every other
// site is sent away, but never this Mac's own block page (or the tab would be sent away from it again and again).
test('allow-only blocks everything but the sites let through, and never the block page', () => {
  const list = onlyList(['wikipedia.org', 'google.com'])
  assert.equal(blockedSite('https://en.wikipedia.org/wiki/Sumer', list), null)
  assert.equal(blockedSite('https://www.google.com/search?q=sumer', list), null)
  assert.equal(blockedSite('https://www.youtube.com/watch?v=1', list), 'youtube.com')
  assert.equal(blockedSite('https://news.ycombinator.com/', list), 'news.ycombinator.com')
  assert.equal(blockedSite('http://127.0.0.1:5173/haligtree-blocked?site=x.com', list), null)
  assert.equal(blockedSite('https://notwikipedia.org/', list), 'notwikipedia.org')
  // A task's own site, let through for its sessions, opens too.
  assert.equal(blockedSite('https://www.youtube.com/watch?v=1', letThrough(list, ['youtube.com'])), null)
})

// Work hours run on their own: Monday to Friday, nine to five; and a night shift that runs past midnight.
test('work hours say when they end, only while they run', () => {
  const week = { on: true, days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }
  const tuesday10 = new Date(2026, 11, 8, 10, 0)
  assert.equal(new Date(hoursEnd(week, tuesday10)!).getHours(), 17)
  assert.equal(hoursEnd(week, new Date(2026, 11, 8, 17, 0)), null)
  assert.equal(hoursEnd(week, new Date(2026, 11, 12, 10, 0)), null)
  assert.equal(hoursEnd({ ...week, on: false }, tuesday10), null)
  const night = { on: true, days: [5], from: '22:00', to: '06:00' }
  const saturday2 = new Date(2026, 11, 12, 2, 0)
  assert.equal(new Date(hoursEnd(night, saturday2)!).getDate(), 12)
  assert.equal(hoursEnd(night, new Date(2026, 11, 12, 23, 0)), null)
})
