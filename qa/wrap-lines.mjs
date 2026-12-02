// Wrapped's one line in the story's voice (main/wrap-lines.ts): the title page's line, how the month went against
// the last, said on this Mac in the pulp voice, never with a number (the pages say those). Someone opens their month,
// reads the title page, closes it and opens it again.
// With the Mac's model stood in (HALIGTREE_QA_CAPS=ai), the stand-in's rephrasing of the one page holds a number, so
// the check drops it and the title page shows a hand-written pulp line (PULP), never a blank, never the bare statement
// and never the stand-in's words. Without it (HALIGTREE_QA_CAPS=macos26, the default), a pulp line at once.
//   qa/run-one.sh out-x wrap-lines HALIGTREE_QA_CAPS=ai   (and again with HALIGTREE_QA_CAPS=macos26)
import { checks } from './harness.mjs'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { PULP } from '../src/main/wrap-lines.ts'
process.env.QA_ARGS ??= '--sandbox'
// Unset, the app reads this Mac itself, which may have Apple Intelligence: the run without it then tested nothing it says.
process.env.HALIGTREE_QA_CAPS ||= 'macos26'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const month = await h.evaluate(() => { const d = new Date(); if (d.getDate() < 7) d.setMonth(d.getMonth() - 1); return `month:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
const PLAIN = /^You caught (more than|less than|about as much as) last month\.$/
const BANK = new Set(Object.values(PULP.intro).flat().map((line) => line.replaceAll('{span}', 'month')))

// Opens the month's pages and reads the title page's line.
const epigraph = async () => {
  await h.evaluate((id) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: id })), month)
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await pastArrival(h)
  await wait(2400)
  const said = await h.locator('[data-wrap-lead]').first().innerText().catch(() => null)
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 })
  return said?.trim() ?? null
}

try {
  const first = await epigraph()
  const second = await epigraph()
  check('the title page carries one pulp line on how the month went against the last, not the bare statement', BANK.has(first ?? '') && !PLAIN.test(first ?? ''), String(first))
  check('…never a number in it, never the stand-in\'s words', !/\d/.test(first ?? '') && !/stand-in/.test(`${first} ${second}`), `${first} | ${second}`)
  check('opened again, the same line', first === second, `${first} | ${second}`)
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
