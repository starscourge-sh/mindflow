// The Feed: opened from ⌘K, about twenty of your own posts picked once a day
// (the same after a reload), quotes signed by their author, a picture post,
// never a private note, Reply keeps a thought under the post, and it ends.
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const SHOTS = process.env.SHOTS ?? '/private/tmp/claude-501/-Users-starscourge-Documents-forge-mindflow/703b99ba-c755-40e3-a385-896560d19061/scratchpad/briefs/shots/feed'
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, go, errors, theme, close } = s
try {
  // One gem made private before the day's set is picked: it must never come up.
  const gems = (await v('items', 'nugget')).filter((one) => !one.archivedAt)
  const secret = gems.find((one) => !one.private)
  if (secret) await v('private', 'nuggets', secret.id, true)
  const privateIds = new Set([...gems.filter((one) => one.private).map((one) => one.id), secret?.id].filter(Boolean))

  await go('home')
  await h.keyboard.press('Meta+k')
  await h.waitForTimeout(500)
  await h.keyboard.type('Feed', { delay: 30 })
  await h.waitForTimeout(500)
  // Every frame while it reads in, something shows: the page before it, the Feed itself, or the orb with its words. A
  // window blank for longer than a blink read as broken (13 Dec sheets: Feed, Decide, Map, the welcome, first-week).
  await h.evaluate(() => {
    const out = { blank: 0, longest: 0, orb: false }
    window.__blank = out
    const start = performance.now()
    let since = null
    const look = () => {
      const t = performance.now()
      if (t - start > 4000) return
      const pages = [...document.querySelectorAll('[data-page]')]
      const showing = pages.some((one) => one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().height > 40)
      const waiting = !!document.querySelector('[data-page-waiting]')
      if (waiting) out.orb = true
      if (!showing && !waiting) { since ??= t; out.blank++; out.longest = Math.max(out.longest, Math.round(t - since)) } else since = null
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(4200)
  const blank = await h.evaluate(() => window.__blank)
  check('opening the Feed, no frame is blank for longer than a blink: the page before, the Feed, or the orb with its words', blank.longest <= 400, JSON.stringify(blank))
  check('⌘K "Feed" opens the Feed', await h.locator('[data-page="feed"] [data-feed]').count() === 1)

  const ids = () => h.locator('[data-feed-post]:not([data-feed-post="insight"])').evaluateAll((all) => all.map((one) => `${one.dataset.feedPost}:${one.dataset.feedId}`))
  const first = await ids()
  check('15 to 25 posts', first.length >= 15 && first.length <= 25, first.length)
  // No note twice in a day: a pair's two notes, a poll's or quiz card's, and each post's own, all different.
  const notes = first.flatMap((key) => key.slice(key.indexOf(':') + 1).split('+').map((id) => id.slice(id.lastIndexOf(':') + 1)))
  check('no note twice, a pair\'s notes counted too', new Set(notes).size === notes.length, `${notes.length} notes`)
  const kinds = await h.locator('[data-feed-post]').evaluateAll((all) => all.map((one) => one.dataset.feedKind === 'quote' ? 'quote' : one.dataset.feedPost))
  check('a mix of kinds', new Set(kinds).size >= 3, [...new Set(kinds)].join(', '))
  check('no private note', !first.some((key) => privateIds.has(key.slice(key.indexOf(':') + 1))), [...privateIds].length)

  const quote = h.locator('[data-feed-kind="quote"]').filter({ has: h.locator('[data-feed-author]') }).first()
  const author = await quote.locator('[data-feed-author]').innerText().catch(() => '')
  const account = await quote.locator('[data-feed-account]').innerText().catch(() => '')
  check('a quote card shows its author as the account', !!author && author === account, `${account} / ${author}`)
  // Your own post carries no name: its avatar says it is yours, and it leads with what it is ("Gem · 28 Nov").
  check('a gem with no source names no one', await h.locator('[data-feed-post="nugget"]:not([data-feed-kind="quote"])').count() > 0 && await h.locator('[data-feed-post="nugget"]:not([data-feed-kind="quote"]) [data-feed-account]').count() === 0)
  // The day's picks are by shares of new and old, so a day may hold no picture: when one comes, it shows.
  if (await h.locator('[data-feed-picture]').count()) {
    const picture = h.locator('[data-feed-picture] img').first()
    await picture.scrollIntoViewIfNeeded().catch(() => {})
    await h.waitForTimeout(800)
    check('a picture post shows its picture', await picture.evaluate((img) => img.complete && img.naturalWidth > 0).catch(() => false))
  }

  // Reply: the gloss line opens under the post, and the thought shows there at once.
  const post = h.locator('[data-feed-post="nugget"]').first()
  await post.locator('[data-feed-reply]').click()
  await h.waitForTimeout(400)
  await h.keyboard.type('Still true a year on', { delay: 15 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1200)
  check('Reply adds a gloss under the post', (await post.locator('[data-feed-hanging]').innerText().catch(() => '')).includes('Still true a year on'))

  const end = h.locator('[data-feed-end]')
  await end.scrollIntoViewIfNeeded()
  check('the end says "That\'s all for today"', (await end.innerText()).includes("That's all for today"))
  check('the end says when the next set comes', /A new set in \d+ (hour|minute)/.test(await end.innerText()), await end.innerText())

  await h.reload()
  await h.waitForTimeout(2000)
  await go('feed')
  await h.waitForTimeout(800)
  const again = await ids()
  check('the same set after a reload', JSON.stringify(again) === JSON.stringify(first), `${again.length} vs ${first.length}`)

  for (const name of ['light', 'dark']) {
    await theme(name)
    await go('feed')
    await h.waitForTimeout(800)
    await h.screenshot({ path: `${SHOTS}/feed-${name}.png` })
    await h.locator('[data-feed-kind="quote"]').first().scrollIntoViewIfNeeded()
    await h.waitForTimeout(400)
    await h.screenshot({ path: `${SHOTS}/feed-${name}-quote.png` })
    await h.locator('[data-feed-picture]').first().scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {})
    await h.waitForTimeout(400)
    await h.screenshot({ path: `${SHOTS}/feed-${name}-picture.png` })
    await h.locator('[data-feed-end]').scrollIntoViewIfNeeded()
    await h.waitForTimeout(400)
    await h.screenshot({ path: `${SHOTS}/feed-${name}-end.png` })
  }
  // A quote has no title to press: the quote itself opens it.
  await go('feed')
  await h.waitForTimeout(1200)
  const quoteCard = h.locator('[data-feed-quote]').first()
  if (await quoteCard.count()) {
    await quoteCard.scrollIntoViewIfNeeded()
    await quoteCard.click({ position: { x: 40, y: 20 } })
    await h.waitForTimeout(1200)
    check('clicking a quote in the Feed opens it', await h.evaluate(() => !document.querySelector('[data-page="feed"]') || document.querySelectorAll('[data-pane]').length > 1 || !!document.querySelector('[data-note-open], .tiptap')), await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page') ?? ''))
  } else check('a quote is in the Feed to try', false)
  // "Private too": a reader who keeps half their gems private turns it on at the Feed's top; private ones come up with
  // their lock mark, never offered as a picture or to X; turned off, they are gone again. Off by default.
  await go('feed')
  await h.waitForTimeout(1200)
  const toggle = h.locator('[data-feed-private-too] [role="switch"]')
  // On a narrow window the page's line folds both switches into its ⋯ menu: turned there, as a person would.
  const flip = async () => {
    if (await toggle.isVisible()) return toggle.click()
    await h.locator('[data-page="feed"] [data-fit-more]').first().click(); await h.waitForTimeout(400)
    await h.locator('[role="menuitemcheckbox"]', { hasText: 'Private too' }).first().click()
    await h.keyboard.press('Escape')
  }
  check('“Private too” is beside “Pages too”, off to start', (await v('settings')).feedPrivate !== true && (await h.locator('[data-feed-pages] + [data-feed-private-too]').count()) === 1)
  for (const one of gems.filter((g) => !g.private).slice(0, Math.ceil(gems.length / 2))) await v('private', 'nuggets', one.id, true)
  await flip()
  await h.waitForTimeout(2000)
  const locked = h.locator('[data-feed-post][data-private]')
  const lockedCount = await locked.count()
  check('on, private gems come up with their lock mark', lockedCount > 0 && (await locked.first().locator('[data-feed-private]').count()) === 1, lockedCount)
  if (lockedCount) {
    await locked.first().locator('[data-feed-words], [data-feed-quote], [data-feed-title]').first().click({ button: 'right' })
    await h.waitForTimeout(500)
    const lines = await h.locator('[role="menu"]').last().textContent().catch(() => '')
    check('a private post is never offered as a picture or to Twitter', !!lines && !/Save as image|Share to Twitter/.test(lines), lines?.slice(0, 160))
    await h.keyboard.press('Escape')
  }
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/feed-private-too.png` })
  check('the choice is remembered (Settings has it too)', (await v('settings')).feedPrivate === true)
  await flip()
  await h.waitForTimeout(2000)
  check('off again, no private post is left', (await h.locator('[data-feed-post][data-private]').count()) === 0)
  check('no page errors', !errors.length, errors.join(' | '))
} catch (error) {
  check('ran to the end', false, error.message)
} finally {
  await close()
  done()
}
