// An everyday reader on a web article picks a line and opens quick capture to keep it as a quote. The page names its
// author in its own data, so the box offers "The page names its author: Mary Oliver, on The Atlantic" with “Use it ⇥”;
// nothing is filled until they take it, and Tab fills Who said it and Where from. A page with no author named gets no
// offer (a site's name is not who said it), and a private window is never read. With Settings' “Keep the words you
// had picked” on, the words picked in that app stay on the note (its Details say “You had picked”); off, or from a
// private window, they are not kept. The Mac and the page are stood in for (site-block.ts's test layer reads
// globalThis.siteBlockFake, and globalThis.pageSaidFake holds the page's HTML): no browser, page or permission is touched.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=<dir>] node qa/box-who.mjs
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760 })
const { page, h, v, send, both, electron } = c
const shot = (name) => (process.env.QA_SHOTS ? both(join(process.env.QA_SHOTS, `box-who-${name}`), page) : undefined)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const OFFER = '[data-box-offers][data-offer="said"]'
const fake = (one) => electron.evaluate((_, f) => void (globalThis.siteBlockFake = f), one)
const pages = (all) => electron.evaluate((_, p) => void (globalThis.pageSaidFake = p), all)
const who = () => page.evaluate(() => document.querySelector('input[data-box-who]')?.value ?? '')
const where = () => page.evaluate(() => document.querySelector('input[data-box-where]')?.value ?? '')
const kept = (words) => h.evaluate((w) => window.api.captures.list().then((all) => all.find((one) => (one.label ?? '').includes(w))), words)
const ARTICLE = 'https://www.theatlantic.com/culture/2026/11/upstream/'
const BARE = 'https://example.org/quotes-of-the-day'
const author = `<html><head><title>Upstream | The Atlantic</title><meta property="og:site_name" content="The Atlantic">
  <script type="application/ld+json">{"@type":"NewsArticle","author":[{"@type":"Person","name":"Mary Oliver"}],"publisher":{"@type":"Organization","name":"The Atlantic"}}</script></head><body></body></html>`
const bare = '<html><head><title>Quotes of the day</title><meta name="author" content="Site Admin"></head><body></body></html>'
const safari = (url, title, more = {}) => ({ app: 'com.apple.Safari', name: 'Safari', title: '', url, page: title, ...more })

/** The box opened over `over`, the quote typed. Safari's page is allowed once (“Add the page”), as a first capture does. */
async function open(over, words) {
  await fake(over)
  await h.evaluate(() => window.api.showPrompt())
  await page.waitForSelector(EDITOR, { state: 'visible' })
  await page.click(EDITOR)
  await page.keyboard.type(words, { delay: 15 })
  await page.waitForTimeout(600)
  if (await page.$('[data-box-from-ask]')) {
    await page.click('[data-box-from-ask]')
    await page.waitForTimeout(600)
  }
}
const sendIt = async (words) => {
  await page.keyboard.press('Meta+Enter')
  await h.waitForFunction((w) => window.api.captures.list().then((all) => all.some((one) => (one.label ?? '').includes(w))), words, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(500)
}

try {
  await v('settings:set', { hintRate: 0, sounds: false, boxGlance: false })
  await pages({ [ARTICLE]: author, [BARE]: bare })

  // 1. The article names its author: offered, plainly said, and nothing filled yet.
  await open(safari(ARTICLE, 'Upstream | The Atlantic', { picked: 'Attention is the beginning of devotion.' }), '“Attention is the beginning of devotion.”')
  await page.waitForSelector(OFFER, { timeout: 6000 }).catch(() => {})
  const said = await page.$eval(OFFER, (one) => one.textContent.replace(/\s+/g, ' ').trim()).catch(() => '')
  check('the page’s own author is offered, saying where it was read', /The page names its author: Mary Oliver, on The Atlantic/.test(said), said)
  check('and Who and Where stay empty until taken', !(await who()) && !(await where()), JSON.stringify([await who(), await where()]))
  await shot('offer')
  // 2. Tab takes it, as every offer under the words is taken.
  await page.keyboard.press('Tab')
  await page.waitForTimeout(400)
  check('Tab fills Who said it and Where from', (await who()) === 'Mary Oliver' && (await where()) === 'The Atlantic', JSON.stringify([await who(), await where()]))
  check('and the offer goes', !(await page.$(OFFER)))
  await shot('taken')
  await sendIt('beginning of devotion')
  const one = await kept('beginning of devotion')
  check('the quote keeps who said it and where', one?.attribution === 'Mary Oliver' && one?.medium === 'The Atlantic', JSON.stringify({ who: one?.attribution, where: one?.medium }))
  check('with “Keep the words you had picked” off, the picked words are not kept', !one?.pickedText, String(one?.pickedText))

  // 3. A page that names no person (an admin account is not one): no offer at all.
  await open(safari(BARE, 'Quotes of the day'), '“Well begun is half done.”')
  await page.waitForTimeout(1200)
  check('a page with no author named offers nothing', !(await page.$(OFFER)))
  await page.keyboard.press('Meta+Enter')
  await page.waitForTimeout(800)

  // 4. The switch on: the picked words stay on the note, and the box says it will keep them.
  await v('settings:set', { captureSelection: true })
  await open(safari(ARTICLE, 'Upstream | The Atlantic', { picked: 'Instructions for living a life.' }), '“Pay attention. Be astonished.”')
  const chip = await page.$eval('[data-box-from]', (one) => one.textContent.replace(/\s+/g, ' ').trim()).catch(() => '')
  check('the box says it keeps the words you had picked', chip.includes('with the words you had picked'), chip)
  await sendIt('Be astonished')
  const two = await kept('Be astonished')
  check('the note keeps the words picked on the page', two?.pickedText === 'Instructions for living a life.', String(two?.pickedText))

  // 5. A private window: neither its page nor its words, and no author offer.
  await open(safari(ARTICLE, 'Upstream | The Atlantic', { private: true, picked: 'a private line' }), '“Tell about it.”')
  await page.waitForTimeout(1200)
  check('a private window: no author offer', !(await page.$(OFFER)))
  await sendIt('Tell about it')
  const three = await kept('Tell about it')
  check('and nothing of it is kept', !three?.pageUrl && !three?.pickedText, JSON.stringify({ url: three?.pageUrl, picked: three?.pickedText }))

  // 6. Details, in the main window: the words picked there.
  await send('capture', two.id)
  await h.waitForTimeout(1200)
  if (!(await h.getByText('You had picked', { exact: true }).count())) await h.getByText('Details', { exact: true }).first().click().catch(() => {})
  await h.waitForTimeout(800)
  const details = await h.evaluate(() => document.querySelector('[data-picked-text]')?.textContent ?? '')
  check('Details says “You had picked” with the words', details.includes('Instructions for living a life.'), details)
  if (process.env.QA_SHOTS) await both(join(process.env.QA_SHOTS, 'box-who-details'), h)
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
