// The Feed: opened from ⌘K, about twenty of your own posts picked once a day
// (the same after a reload), quotes signed by their author, a picture post,
// never a private note, Reply keeps a thought under the post, and it ends.
import { mkdirSync } from 'fs'
import { join } from 'path'
import { DatabaseSync } from 'node:sqlite'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const SHOTS = process.env.QA_SHOTS
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, go, errors, theme, close, electron } = s
const folder = await electron.evaluate(({ app }) => app.getPath('userData'))
/** The notes the book says the app has shown you, read beside the running app. */
const shownIds = () => {
  const db = new DatabaseSync(join(folder, 'haligtree.db'), { readOnly: true })
  try { return new Set(db.prepare('select id from shown_days').all().map((one) => one.id)) } finally { db.close() }
}
try {
  // One gem made private before the day's set is picked: it must never come up.
  const gems = (await v('gems')).filter((one) => !one.archivedAt)
  const secret = gems.find((one) => !one.private)
  if (secret) await v('private', 'captures', secret.id, true)
  const privateIds = new Set([...gems.filter((one) => one.private).map((one) => one.id), secret?.id].filter(Boolean))

  await go('home')
  // Home's newest card: its "…" opens the note's own grouped menu, the one a right click shows (islands, the kinds as
  // dots), whole in the window, never 21 bare lines run off its foot (the owner, 20 Dec: "it does not match any of our
  // recent work").
  await h.locator('[data-home-feature] [data-row-menu-button]').first().waitFor({ timeout: 8000 }).catch(() => {})
  await h.locator('[data-home-feature] [data-row-menu-button]').first().click().catch(() => {})
  await h.waitForTimeout(500)
  const noteMenu = await h.evaluate(() => {
    const menu = [...document.querySelectorAll('[role="menu"]')].at(-1)
    if (!menu) return null
    const box = menu.getBoundingClientRect()
    return { groups: menu.querySelectorAll('[data-menu-group]').length, rows: menu.querySelectorAll('[role^="menuitem"]').length, top: Math.round(box.top), bottom: Math.round(box.bottom), tall: innerHeight, broken: [...menu.querySelectorAll('[data-menu-hint]')].filter((one) => one.getClientRects().length > 1 || one.getBoundingClientRect().height > parseFloat(getComputedStyle(one).lineHeight) * 1.5).map((one) => one.textContent), scrolls: menu.scrollHeight > menu.clientHeight + 1 }
  })
  check('Home\'s newest card: its "…" opens the note\'s grouped menu, whole in the window, every hint under a row on one line (the owner, 20 Dec, "weve talked about this")', !!noteMenu && noteMenu.groups >= 1 && noteMenu.rows <= 12 && noteMenu.top >= 0 && noteMenu.bottom <= noteMenu.tall && noteMenu.broken.length === 0, JSON.stringify(noteMenu))
  await h.screenshot({ path: `${SHOTS}/home-card-menu.png` })
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  // Right-clicked on its own ground, the folder picker its menu asks for stands beside the card, never in the window's corner.
  const card = await h.locator('[data-home-feature]').first().boundingBox()
  await h.locator('[data-home-feature]').first().click({ button: 'right', position: { x: 300, y: 60 } })
  await h.waitForTimeout(400)
  await h.locator('[role="menuitem"]', { hasText: 'Move to folder' }).first().click()
  await h.waitForTimeout(600)
  const picker = await h.evaluate(() => { const box = document.querySelector('[data-folder-picker]')?.getBoundingClientRect(); return box ? { left: Math.round(box.left), top: Math.round(box.top) } : null })
  check('Home\'s newest card, right-clicked: “Move to folder in Writing…” opens its picker beside the card', !!picker && picker.left > card.x && picker.left < card.x + card.width && picker.top > card.y - 200, JSON.stringify({ card, picker }))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  await h.keyboard.press('Meta+k')
  await h.waitForTimeout(500)
  await h.keyboard.type('Feed', { delay: 30 })
  await h.waitForTimeout(500)
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1500)
  const onHome = shownIds()
  check('⌘K "Feed" opens the Feed', await h.locator('[data-page="feed"] [data-feed]').count() === 1)

  const ids = () => h.locator('[data-feed-post]:not([data-feed-post="insight"])').evaluateAll((all) => all.map((one) => `${one.dataset.feedPost}:${one.dataset.feedId}`))
  const first = await ids()
  check('15 to 25 posts', first.length >= 15 && first.length <= 25, first.length)
  // Shown to you is what stood on the screen, not the day's whole list: the post at the top, and none of the last five, far down the page.
  await h.waitForTimeout(1200)
  const noted = (keys) => keys.flatMap((key) => key.slice(key.indexOf(':') + 1).split('+').map((id) => id.slice(id.lastIndexOf(':') + 1)))
  const shownNow = shownIds()
  check('only the posts that were on the screen count as shown to you', noted(first.slice(0, 1)).every((id) => shownNow.has(id)) && noted(first.slice(-5)).every((id) => onHome.has(id) || !shownNow.has(id)), `${shownNow.size - onHome.size} of ${first.length}`)
  // No note twice in a day: a pair's two notes, a poll's or quiz card's, and each post's own, all different.
  const notes = first.flatMap((key) => key.slice(key.indexOf(':') + 1).split('+').map((id) => id.slice(id.lastIndexOf(':') + 1)))
  check('no note twice, a pair\'s notes counted too', new Set(notes).size === notes.length, `${notes.length} notes`)
  const kinds = await h.locator('[data-feed-post]').evaluateAll((all) => all.map((one) => one.dataset.feedKind === 'quote' ? 'quote' : one.dataset.feedPost))
  check('a mix of kinds', new Set(kinds).size >= 3, [...new Set(kinds)].join(', '))
  check('no private note', !first.some((key) => privateIds.has(key.slice(key.indexOf(':') + 1))), [...privateIds].length)
  // "Pages too" starts off: a plain note kept in Writing (at its top or in a folder) waits until it is turned on, while
  // the Inbox's notes come up as notes. A note marked to remember is a gem and comes up as one, wherever it is kept; a
  // passage and a question are gems' kin, never pages (main book-insights.ts `page`).
  const inWriting = new Set((await h.evaluate(() => window.api.captures.list())).filter((one) => one.status === 'filed' && !one.rememberedAt && !['passage', 'question'].includes(one.kind)).map((one) => one.id))
  check('“Pages too” off: no note kept in Writing comes up', inWriting.size > 0 && !first.some((key) => key.startsWith('capture:') && inWriting.has(key.slice(8))), `${inWriting.size} in Writing`)

  const quote = h.locator('[data-feed-kind="quote"]').filter({ has: h.locator('[data-feed-author]') }).first()
  const author = await quote.locator('[data-feed-author]').innerText().catch(() => '')
  // Named once, where a quote is signed, and that name opens their page: it stood over the words and under them (24 Dec).
  const named = await quote.evaluate((one, who) => one.innerText.split(who).length - 1, author)
  check('a quote card names its author once, under its words, and the name opens their page', !!author && named === 1 && await quote.locator('[data-feed-author] button[data-feed-source]').count() === 1, `${author}: ${named} times`)
  // Your own post carries no name: its avatar says it is yours, and it leads with what it is ("Gem · 28 Nov").
  check('a gem with no source names no one', await h.locator('[data-feed-gem]:not([data-feed-kind="quote"])').count() > 0 && await h.locator('[data-feed-gem]:not([data-feed-kind="quote"]) [data-feed-account]').count() === 0)
  // The day's picks are by shares of new and old, so a day may hold no picture: when one comes, it shows.
  if (await h.locator('[data-feed-picture]').count()) {
    const picture = h.locator('[data-feed-picture] img').first()
    await picture.scrollIntoViewIfNeeded().catch(() => {})
    await h.waitForTimeout(800)
    check('a picture post shows its picture', await picture.evaluate((img) => img.complete && img.naturalWidth > 0).catch(() => false))
  }

  // A link that comes up shows its card with its site named: only a post shared again had one (23 Dec).
  const bare = await h.$$eval('[data-feed-post][data-feed-kind="link"]', (all) => all.filter((one) => !(one.querySelector('[data-feed-site] span span:last-child')?.textContent ?? '').trim()).map((one) => one.textContent.slice(0, 80)))
  check('a link that comes up shows its card, its site named', !bare.length, bare.join(' | '))

  // Reply: the gloss line opens under the post, and the thought shows there at once.
  const post = h.locator('[data-feed-gem]').first()
  await post.locator('[data-feed-reply]').click()
  await h.waitForTimeout(400)
  await h.keyboard.type('Still true a year on', { delay: 15 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1200)
  check('Reply adds a gloss under the post', (await post.locator('[data-feed-hanging]').innerText().catch(() => '')).includes('Still true a year on'))

  const end = h.locator('[data-feed-end]')
  await end.scrollIntoViewIfNeeded()
  // Never both: “for today”, and then a promise of more later today (24 Dec).
  const more = await end.locator('[data-feed-insights-more]').count()
  check('the end says it is all for today, or for now while more is still to come', (await end.innerText()).includes(more ? "That's all for now" : "That's all for today"), await end.innerText())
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
  for (const one of gems.filter((g) => !g.private).slice(0, Math.ceil(gems.length / 2))) await v('private', 'captures', one.id, true)
  await flip()
  await h.waitForTimeout(2000)
  const locked = h.locator('[data-feed-post][data-private]')
  const lockedCount = await locked.count()
  check('on, private gems come up with their lock mark', lockedCount > 0 && (await locked.first().locator('[data-feed-private]').count()) === 1, lockedCount)
  if (lockedCount) {
    await locked.first().locator('[data-feed-words], [data-feed-quote], [data-feed-title]').first().click({ button: 'right' })
    await h.waitForTimeout(500)
    const lines = await h.locator('[role="menu"]').last().textContent().catch(() => '')
    check('a private post is never offered as a picture', !!lines && !/Share as picture/.test(lines), lines?.slice(0, 160))
    await h.keyboard.press('Escape')
  }
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/feed-private-too.png` })
  check('the choice is remembered (Settings has it too)', (await v('settings')).feedPrivate === true)
  await flip()
  await h.waitForTimeout(2000)
  check('off again, no private post is left', (await h.locator('[data-feed-post][data-private]').count()) === 0)
  // “What comes back…” to Settings and ⌘[: straight back to the Feed, never to a section of Settings not visited (the owner,
  // 16 Dec). Then a section picked there by hand is a step of its own.
  const onSection = () => h.locator('[data-page="settings"] [data-sections] [aria-current], [data-page="settings"] [data-sections] [aria-selected="true"]').first().innerText().catch(() => '')
  await h.evaluate(() => window.api.openInHome('view', 'settings', ':come-back'))
  await h.waitForTimeout(1500)
  check('“What comes back…” opens Settings on that section', /What comes back/.test(await onSection()), await onSection())
  await h.keyboard.press('Meta+[')
  await h.waitForTimeout(1200)
  check('⌘[ from there is the Feed again', await h.locator('[data-page="feed"]').count() === 1)
  await h.keyboard.press('Meta+]')
  await h.waitForTimeout(1200)
  await h.locator('[data-sections]').getByText('Writing', { exact: true }).first().click()
  await h.waitForTimeout(900)
  await h.keyboard.press('Meta+[')
  await h.waitForTimeout(900)
  check('a section picked by hand is a step: ⌘[ returns to the one before', /What comes back/.test(await onSection()), await onSection())
  await h.keyboard.press('Meta+[')
  await h.waitForTimeout(1200)
  // The Feed's questions wear the clasped hands, and every picture beside a post the one sepia.
  const toned = await h.locator('[data-page="feed"] :is(.mf-avatar-print, [data-feed-own-mark="picture"])').evaluateAll((all) => all.map((one) => getComputedStyle(one).filter))
  check('every face in the Feed is the same sepia', toned.length > 2 && new Set(toned).size === 1 && toned[0].includes('sepia'), [...new Set(toned)].join(' | '))
  const asks = h.locator('[data-feed-post="question"], [data-insight="stretch"]')
  check('a question wears the clasped hands', await asks.count() === 0 || await asks.first().locator('[data-feed-own-mark="picture"]').count() === 1, await asks.count())
  if (process.env.QA_SHOTS && await asks.count()) { await asks.first().scrollIntoViewIfNeeded(); await h.waitForTimeout(600); await h.screenshot({ path: `${process.env.QA_SHOTS}/feed-sepia.png` }) }
  check('no page errors', !errors.length, errors.join(' | '))
} catch (error) {
  check('ran to the end', false, error.message)
} finally {
  await close()
  done()
}
