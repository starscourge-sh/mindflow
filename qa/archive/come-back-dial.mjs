// Someone whose Feed is all quotes and wants more of their own gems, and their pages too (item 174, the owner, 28 Nov:
// "dial up how often different kinds of resurfacing work and also pick and choose what gets to resurface"):
//   1. Settings, “What comes back to you”: one “What comes back” island, a row a kind, each with a switch, Rarely /
//      Sometimes / Often and "about N a week" from the book's own counts; the old scattered rows are gone.
//   2. Quotes to Rarely and Gems to Often: the counts beside them move the right way, at once.
//   3. Pages switched on here is the Feed's own “Pages too”, and the Feed is picked again under the dials.
//   4. The Feed's “What comes back…” (its header, or its ⋯ when narrow) lands on the island.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=<dir>] node qa/come-back-dial.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
h.setDefaultTimeout(10000)
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOTS
const week = (kind) => h.locator(`[data-back-week="${kind}"]`).innerText()
const a = (text) => Number(/about (\d+) a week/.exec(text)?.[1] ?? (/a month/.test(text) ? 0.5 : 0))
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await c.go('settings'); await h.click('[data-section="What comes back to you"]'); await wait(700)
  const island = h.locator('[data-group="What comes back"]')
  const text = await h.evaluate(() => document.body.innerText)
  check('one island, a row a kind, each with its count', (await island.locator('[data-back-week]').count()) === 8 && /about \d+ a (week|month)/.test(await island.innerText()), await island.innerText().catch(() => ''))
  check('the scattered rows are gone: no “Pages in the Feed”, “Captures that come back” or “Questions come back”', !/Pages in the Feed|Captures that come back|Questions come back/.test(text))
  if (shots) await h.screenshot({ path: `${shots}/come-back-island.png` })

  await wait(800)
  const quotesBefore = a(await week('quotes')), gemsBefore = a(await week('gems'))
  await island.locator('[data-setting-anchor="back:quotes"] button', { hasText: 'Rarely' }).click(); await wait(300)
  await island.locator('[data-setting-anchor="back:gems"] button', { hasText: 'Often' }).click(); await wait(800)
  const quotesAfter = a(await week('quotes')), gemsAfter = a(await week('gems'))
  const dials = (await v('settings')).comeBack
  check('Quotes to Rarely, Gems to Often: kept, and their weeks move the right way', dials?.quotes?.level === 'rarely' && dials?.gems?.level === 'often' && quotesAfter <= quotesBefore && gemsAfter >= gemsBefore,
    JSON.stringify({ quotesBefore, quotesAfter, gemsBefore, gemsAfter, dials }))
  if (shots) await h.screenshot({ path: `${shots}/come-back-dialled.png` })

  await island.locator('[data-setting-anchor="back:pages"] [role="switch"]').click(); await wait(400)
  await c.go('feed'); await wait(2500)
  const pagesToo = await h.locator('[data-feed-pages] [role="switch"]').getAttribute('aria-checked').catch(() => null)
  check('Pages on in Settings is the Feed’s own “Pages too”', pagesToo === 'true', pagesToo)

  await h.locator('button[data-feed-come-back]').click(); await wait(1200)
  check('the Feed’s “What comes back…” (behind ⋯ when the line is narrow) lands on the island', await h.locator('[data-group="What comes back"]').isVisible().catch(() => false))
} catch (error) { check('ran', false, error.stack) } finally { await c.close() }
done()
