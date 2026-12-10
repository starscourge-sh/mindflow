// Two highlights on one line in the web reader (asked 1 Nov): highlighting over words already highlighted in another
// colour made a second highlight, the two colours blended into brown on the page and the words listed twice.
// An everyday reader: highlights a sentence in yellow from the right-click menu, then changes their mind and
// highlights part of it, reaching past it, in blue. They see one highlight, blue, reaching to the new words, listed
// once, with the notice "Highlight extended"; ⌘Z-free: nothing else is asked of them. The page is a local copy served
// by the main process's fetch, as in qa/reader-tool-page.mjs: nothing goes out.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/reader-overlap.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SITE = 'https://93.184.216.34'
const HREF = `${SITE}/walks/`
const para = 'Walking without headphones, I notice more of the street than I ever did: the birds, a bus pulling away, two people arguing about bread outside the bakery on the corner.'
const page = `<!doctype html><html><head><title>On walking</title></head><body><article><h1>On walking</h1><p>${para}</p><p>${para.replace('bread', 'rain')}</p><p>${para.replace('bread', 'the time')}</p></article></body></html>`

const { check, done } = checks()
const c = await sandbox({ width: 1400, height: 900 })
const { h, v, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const notices = () => h.evaluate(() => [...document.querySelectorAll('[data-sonner-toast], [role=status]')].map((one) => one.textContent).join(' | '))
/** Picks the words from `from` to `to` (character places in the first paragraph) as a hand would, then right-clicks them. */
const pick = async (from, to) => {
  const box = await h.evaluate(([from, to]) => {
    const text = document.querySelector('.web-reader-body p')?.firstChild
    const range = document.createRange()
    range.setStart(text, from)
    range.setEnd(text, to)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    const r = range.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, [from, to])
  await wait(200)
  await h.mouse.click(box.x, box.y, { button: 'right' })
  await wait(300)
}
try {
  await electron.evaluate((_, [site, page]) => {
    globalThis.__realFetch ??= globalThis.fetch
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof URL ? input.href : (input?.url ?? input))
      if (!url.startsWith(site + '/')) return globalThis.__realFetch(input, init)
      return new URL(url).pathname === '/walks/' ? new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('', { status: 404 })
    }
  }, [SITE, page])
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  await h.evaluate((href) => window.dispatchEvent(new CustomEvent('haligtree:web', { detail: { href } })), HREF)
  await h.waitForSelector('.web-reader-body p', { timeout: 20000 }).catch(() => {})
  await wait(500)

  // "I notice more of the street" in yellow.
  const start = para.indexOf('I notice')
  await pick(start, start + 'I notice more of the street'.length)
  await h.locator('[data-peek="colour-yellow"]').click().catch(() => {})
  await wait(600)
  check('the first highlight is kept', (await v('pdf:highlights', HREF)).length === 1)

  // "of the street than I ever did" in blue: over part of it, reaching past it.
  const second = para.indexOf('of the street')
  await pick(second, second + 'of the street than I ever did'.length)
  await h.locator('[data-peek="colour-blue"]').click().catch(() => {})
  await wait(600)
  const marks = await v('pdf:highlights', HREF)
  check('still one highlight, never a second stacked on it', marks.length === 1, marks.length)
  check('it takes the new colour', marks[0]?.color === 'blue', marks[0]?.color)
  check('it reaches to the new words', /I notice more of the street than I ever did/.test(marks[0]?.quote ?? ''), marks[0]?.quote)
  check('the notice says what happened', /Highlight extended/.test(await notices()), await notices())

  // The list under the bar's highlighter names the words once.
  await h.locator('[data-marks-count]').locator('xpath=..').click().catch(() => {})
  await wait(400)
  check('listed once', await h.locator('.pdf-marks-list button:not(.pdf-gather)').count() === 1, await h.locator('.pdf-marks-list button:not(.pdf-gather)').count())
  // Drawn once: the yellow wash has no range left under the blue one.
  const washes = await h.evaluate(() => [...CSS.highlights.entries()].filter(([name]) => /-mark/.test(name)).map(([name, set]) => [name, set.size]))
  check('one colour drawn over the words', washes.filter(([, size]) => size > 0).length === 1, JSON.stringify(washes))
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await c.close()
}
done()
