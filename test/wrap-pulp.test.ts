// A reader opens Wrapped on a Mac without Apple Intelligence: the title page still opens on a pulp line, and every
// hand-written line keeps the rules a model's line must keep (no number, no feeling, more stays more, its own span).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PULP, pulpFor, whyDropped, type WrapPage } from '../src/main/wrap-lines.ts'

test('every pulp line passes the check a model line must pass, in a week and a month', () => {
  for (const span of ['week', 'month'] as const)
    for (const [lean, lines] of Object.entries(PULP[`intro:${span}`] ?? PULP.intro)) {
      const page: WrapPage = { page: 'intro', says: `You caught more than last ${span}.`, lean: lean === 'first' ? 'up' : (lean as WrapPage['lean']), names: [], span }
      for (const line of lines) assert.equal(whyDropped(line.replaceAll('{span}', span), page), null, `${lean}, ${span}: ${line}`)
    }
})

test('one story always opens on the same line, never naming the other span', () => {
  const page: WrapPage = { page: 'intro', says: 'You caught less than last month.', lean: 'down', names: [], span: 'month' }
  const line = pulpFor(page, 'month:2026-10')
  assert.equal(line, pulpFor(page, 'month:2026-10'))
  // A month's own lines, never the week's said over a month (the 18 Dec board).
  assert.ok(PULP['intro:month'].down.includes(line))
  assert.doesNotMatch(line, /week/)
})
